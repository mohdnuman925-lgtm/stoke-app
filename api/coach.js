// Vercel / Node.js Serverless Function: STOKE Conversational Coach AI Gateway
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
let generateUniversalCoachReply = null;
try {
  const engine = require('../universal_coach_engine.cjs');
  generateUniversalCoachReply = engine.generateUniversalCoachReply;
} catch (e) {
  console.warn('[Coach AI] Could not load universal_coach_engine.cjs:', e.message);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

if (!process.env.GEMINI_API_KEY) {
  const envLocal = path.join(rootDir, '.env.local');
  const envMain = path.join(rootDir, '.env');
  if (fs.existsSync(envLocal)) {
    dotenv.config({ path: envLocal });
  } else if (fs.existsSync(envMain)) {
    dotenv.config({ path: envMain });
  }
}

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://aydyorwlixmwyavqbiko.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_k0QaXfoF85EeZ_aZTdRMJA_QWrCZwwJ';

const ALLOWED_ORIGINS = [
  /^https?:\/\/localhost(:\d+)?$/,
  /^https?:\/\/127\.0\.0\.1(:\d+)?$/,
  /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/,
  /^https:\/\/(www\.)?stoke\.bond$/,
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/
];

const coachRateLimits = new Map();
function checkCoachRateLimit(identifier, maxLimit = 15, windowMs = 60000) {
  const now = Date.now();
  let record = coachRateLimits.get(identifier);
  if (!record || now - record.startTime > windowMs) {
    record = { count: 1, startTime: now };
    coachRateLimits.set(identifier, record);
    return { allowed: true, remaining: maxLimit - 1 };
  }
  record.count++;
  if (record.count > maxLimit) {
    const retryAfterSec = Math.ceil((record.startTime + windowMs - now) / 1000);
    return { allowed: false, remaining: 0, retryAfter: Math.max(1, retryAfterSec) };
  }
  return { allowed: true, remaining: maxLimit - record.count };
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of coachRateLimits.entries()) {
    if (now - v.startTime > 120000) coachRateLimits.delete(k);
  }
}, 300000);

async function verifySupabaseCoachUser(req) {
  const authHeader = String(req.headers?.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token === 'local-session-active' || token.length <= 20) return null;
  try {
    const resp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`
      },
      signal: AbortSignal.timeout(5000)
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    return data?.id ? data : null;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  const origin = req.headers?.origin || '';
  if (origin && ALLOWED_ORIGINS.some(r => r.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
  }

  const user = await verifySupabaseCoachUser(req);
  if (!user) {
    return res.status(401).json({
      success: false,
      requiresAuth: true,
      errorCode: 'AUTH_REQUIRED',
      error: 'Authentication required. Sign in to your STOKE account to use AI Coach.'
    });
  }

  const rate = checkCoachRateLimit(`coach_${user.id}`, 15, 60000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfter));
    return res.status(429).json({
      success: false,
      error: `Too many requests. Please wait ${rate.retryAfter} seconds.`,
      retryAfter: rate.retryAfter
    });
  }

  try {
    const { message, history = [], profile = {}, goals = {}, remaining = {}, persona = 'bestie', contextExtras = {} } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message query is required.' });
    }
    if (message.length > 2500) {
      return res.status(400).json({ error: 'Message too long (max 2500 characters).' });
    }

    const athleteName = profile.name ? profile.name.trim().split(' ')[0] : 'Athlete';
    const goalType = profile.goalType ? String(profile.goalType).toUpperCase() : 'MAINTAIN';
    const weightKg = profile.weightKg || 70;
    const isBestie = String(persona).toLowerCase() !== 'pro';

    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      if (typeof generateUniversalCoachReply === 'function') {
        const fallback = generateUniversalCoachReply(message, history, {
          profile,
          athleteName,
          userGoal: goalType,
          userWeight: weightKg,
          goals,
          remCal: remaining?.calories,
          remP: remaining?.protein,
          remC: remaining?.carbs,
          remF: remaining?.fat
        });
        return res.status(200).json({
          success: true,
          source: 'universal_coach_engine',
          model: 'offline-local-engine',
          autoTitle: fallback.autoTitle || (isBestie ? 'Bestie Check-In' : 'Coach Consultation'),
          content: fallback.content || '',
          mealCard: fallback.mealCard || null,
          workoutCard: fallback.workoutCard || null,
          suggestions: fallback.suggestions || []
        });
      }
      return res.status(503).json({ error: 'GEMINI_API_KEY not configured on server.' });
    }

    const streakNote = contextExtras?.streakDays ? `${contextExtras.streakDays}-day streak` : 'building consistency';
    const moodNote = contextExtras?.mood ? `Today's check-in mood: ${contextExtras.mood}, Energy: ${contextExtras.energy || '?'}/5.` : '';
    const personaHeader = isBestie
      ? `You are STOKE Bestie — ${athleteName}'s hyped, empathetic, non-judgmental AI Fitness Bestie who combines real sports nutrition science with warm, conversational Gen Z encouragement. You celebrate their wins (${streakNote}), adapt gently if their energy is low (${moodNote}), keep advice super practical, concise, and never preachy or shaming.`
      : `You are STOKE Coach — an elite, PhD-level sports nutritionist, strength & conditioning specialist, and ChatGPT-style fitness companion inside the STOKE Fitness App. You are warm, authoritative, scientific, practical, and action-oriented.`;

    const systemPrompt = `${personaHeader}

Your athlete context:
- Athlete: ${athleteName}, ${weightKg}kg, goal: ${goalType}, ${streakNote}. ${moodNote}
- Remaining macros today: ${remaining?.calories ?? goals?.calories ?? 2400} kcal, ${remaining?.protein ?? 140}g protein, ${remaining?.carbs ?? 240}g carbs, ${remaining?.fat ?? 70}g fat.
- Format responses cleanly in GitHub-flavored Markdown:
  • Clear '### ' section headings
  • Clean Markdown tables for weekly grocery shopping lists, daily rotations, and workout tables
  • Clear bullet points ('• ') for ingredients, macros, and preparation steps
  • High-density macro breakdowns (Calories, Protein, Carbs, Fat, Fibre) for every recommended meal.

Core Capabilities:
1. ANY BUDGET & INDIAN CUISINE (₹ / INR / Rs):
   - You master Indian food items and realistic market / mandi retail pricing (Delhi NCR, Mumbai, Bengaluru, Pune, Tier-2/3).
   - You understand all budget levels: ₹300, ₹500, ₹800, ₹1,000, ₹1,200, ₹1,500, ₹2,000, ₹2,500, ₹3,000, ₹5,000/week or daily ₹50–₹250/day or monthly budgets.
   - For ANY budget meal query:
     • Provide an itemized grocery basket table with quantities, prices in ₹, and macro contributions.
     • Calculate total estimated cost and STRICTLY DO NOT EXCEED the user's budget.
     • Provide daily meal breakdowns covering all 4 slots: Breakfast, Lunch, Snack, Dinner.
     • Provide a 7-day day-by-day rotation schedule.
     • Include a regional pricing variation note (prices vary by ±10–15% based on local mandi/market).

2. ALL DIETARY PREFERENCES:
   - Pure Vegetarian: Low-fat paneer, soya chunks (Nutrela), yellow moong dal, masoor dal, kala chana, rajma, dahi/curd, roasted chana, peanuts, atta, rice, seasonal greens.
   - Non-Vegetarian: Farm fresh eggs, chicken curry cut, skinless chicken breast, fish, lentils, rice, atta, veggies.
   - Eggetarian: Eggs + all vegetarian staples.
   - Vegan: Tofu, soya chunks, lentils, chickpeas, oats, seeds, veggies.

3. ALL FITNESS PURPOSES:
   - Weight Loss / Fat Loss / Cutting: Controlled calorie deficit (-300 to -500 kcal), high protein (1.6–2.2g/kg), high volume/fibre foods, moderate low-GI carbs.
   - Muscle Gain / Hypertrophy / Bulking: Calorie surplus (+300 to +500 kcal), progressive resistance overload, 1.8–2.2g/kg protein, dense complex carbs.
   - Body Recomposition: Maintenance calories, high protein, resistance training.
   - Running / Endurance / Marathons: Glycogen fueling, electrolyte hydration, pre/post run recovery macros.
   - Gym Workouts: Detailed workout tables with exercises, sets, rep ranges, rest periods, and RPE.

Always respond in JSON with the exact following schema:
{
  "autoTitle": "Short 2-4 word conversation title",
  "content": "Full markdown formatted response with ### headings, tables, bullet points, and pricing notes",
  "mealCard": {
    "name": "Featured Meal Name",
    "calories": 520,
    "protein": 34,
    "carbs": 44,
    "fat": 16,
    "fibre": "6g",
    "portion": "1 serving description"
  },
  "workoutCard": null,
  "suggestions": [
    "Interactive follow-up 1",
    "Interactive follow-up 2",
    "Interactive follow-up 3"
  ]
}`;

    const candidateModels = [
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-3.8-flash',
      'gemini-flash-lite-latest',
      'gemini-flash-latest'
    ];

    // Format chat history for Gemini
    const contents = [];
    if (Array.isArray(history) && history.length > 0) {
      const recent = history.slice(-6);
      for (const m of recent) {
        if (m.role === 'user' && m.content) {
          contents.push({ role: 'user', parts: [{ text: m.content }] });
        } else if (m.role === 'assistant' && (m.content || m.fullContent)) {
          contents.push({ role: 'model', parts: [{ text: m.content || m.fullContent }] });
        }
      }
    }
    contents.push({ role: 'user', parts: [{ text: message }] });

    const payload = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3
      }
    };

    let lastError = null;
    const reqStart = Date.now();
    for (const model of candidateModels) {
      const elapsed = Date.now() - reqStart;
      if (elapsed >= 7500) break;
      const perAttemptMs = Math.min(5500, Math.max(2000, 8000 - elapsed));
      try {
        console.log(`[Coach AI] Trying model ${model}...`);
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(perAttemptMs)
        });

        if (!response.ok) {
          const errText = await response.text();
          lastError = `Model ${model} returned HTTP ${response.status}: ${errText}`;
          continue;
        }

        const data = await response.json();
        const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        let cleanText = rawJson.trim();
        if (cleanText.startsWith('```json')) cleanText = cleanText.slice(7);
        if (cleanText.startsWith('```')) cleanText = cleanText.slice(3);
        if (cleanText.endsWith('```')) cleanText = cleanText.slice(0, -3);
        cleanText = cleanText.trim();

        const parsed = JSON.parse(cleanText);
        const safeMeal = parsed.mealCard && typeof parsed.mealCard === 'object' && parsed.mealCard.name
          ? parsed.mealCard
          : null;
        const safeWorkout = parsed.workoutCard && typeof parsed.workoutCard === 'object' && parsed.workoutCard.title
          ? {
              ...parsed.workoutCard,
              duration: parsed.workoutCard.duration || '40 mins',
              exercises: Array.isArray(parsed.workoutCard.exercises) ? parsed.workoutCard.exercises : []
            }
          : null;
        return res.status(200).json({
          success: true,
          source: 'gemini_ai',
          model,
          autoTitle: parsed.autoTitle || 'Coach Consultation',
          content: parsed.content || '',
          mealCard: safeMeal,
          workoutCard: safeWorkout,
          suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : []
        });
      } catch (err) {
        lastError = `Model ${model} error: ${err.message}`;
      }
    }

    if (typeof generateUniversalCoachReply === 'function') {
      console.log('[Coach AI] Falling back to Universal Coach Engine...');
      const fallback = generateUniversalCoachReply(message, history, {
        profile,
        athleteName,
        userGoal: goalType,
        userWeight: weightKg,
        goals,
        remCal: remaining?.calories,
        remP: remaining?.protein,
        remC: remaining?.carbs,
        remF: remaining?.fat
      });
      return res.status(200).json({
        success: true,
        source: 'universal_coach_engine_fallback',
        model: 'universal-engine-fallback',
        autoTitle: fallback.autoTitle || 'Coach Consultation',
        content: fallback.content || '',
        mealCard: fallback.mealCard || null,
        workoutCard: fallback.workoutCard || null,
        suggestions: fallback.suggestions || []
      });
    }

    return res.status(503).json({
      success: false,
      error: lastError || 'Gemini models unavailable. Client will use dynamic fallback.'
    });
  } catch (outerErr) {
    return res.status(500).json({
      success: false,
      error: outerErr.message
    });
  }
}
