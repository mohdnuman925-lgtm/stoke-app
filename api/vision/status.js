// Vercel / Node.js Serverless Function: Hardened Vision AI Status & Admin-Gated Diagnostic Check
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

if (!process.env.GEMINI_API_KEY && !process.env.ANTHROPIC_API_KEY && !process.env.AWS_ACCESS_KEY_ID && !process.env.BEDROCK_API_KEY && !process.env.CLAUDE_API_KEY) {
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

const diagRateLimits = new Map();
function checkDiagRateLimit(key, maxRequests = 5, windowMs = 60000) {
  const now = Date.now();
  let rec = diagRateLimits.get(key);
  if (!rec || now - rec.startTime > windowMs) {
    rec = { count: 1, startTime: now };
    diagRateLimits.set(key, rec);
    return { allowed: true, remaining: maxRequests - 1 };
  }
  rec.count++;
  if (rec.count > maxRequests) {
    return { allowed: false, remaining: 0, retryAfter: Math.max(1, Math.ceil((rec.startTime + windowMs - now) / 1000)) };
  }
  return { allowed: true, remaining: maxRequests - rec.count };
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of diagRateLimits.entries()) {
    if (now - v.startTime > 120000) diagRateLimits.delete(k);
  }
}, 300000);

function timingSafeMatch(expected, actual) {
  if (!expected || !actual || typeof expected !== 'string' || typeof actual !== 'string') return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

async function verifyAdminAccess(req) {
  const diagSecret = (process.env.VISION_DIAG_SECRET || '').trim();
  const headerSecret = String(req.headers?.['x-vision-diag-secret'] || '').trim();
  if (diagSecret && headerSecret && timingSafeMatch(diagSecret, headerSecret)) {
    return { ok: true, id: 'diag_secret_admin', via: 'secret' };
  }

  const authHeader = String(req.headers?.authorization || '');
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, errorCode: 'AUTH_REQUIRED', error: 'Authentication required for diagnostic checks.' };
  }
  const token = authHeader.slice(7).trim();
  if (!token || token === 'local-session-active' || token.length <= 20) {
    return { ok: false, status: 401, errorCode: 'AUTH_REQUIRED', error: 'Valid bearer session required.' };
  }

  try {
    const resp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`
      },
      signal: AbortSignal.timeout(5000)
    });
    if (!resp.ok) {
      return { ok: false, status: 401, errorCode: 'AUTH_INVALID', error: 'Invalid or expired authentication token.' };
    }
    const user = await resp.json();
    if (!user?.id) {
      return { ok: false, status: 401, errorCode: 'AUTH_INVALID', error: 'Unable to verify user identity.' };
    }

    const adminEmails = String(process.env.ADMIN_EMAILS || process.env.VISION_ADMIN_EMAILS || '')
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(Boolean);
    const adminIds = String(process.env.ADMIN_USER_IDS || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const roleClaim = String(user?.app_metadata?.role || user?.role || '').toLowerCase();
    const isAdminFlag = Boolean(user?.app_metadata?.is_admin === true || roleClaim === 'admin' || roleClaim === 'service_role');
    const matchesEmail = Boolean(user.email && adminEmails.includes(String(user.email).toLowerCase()));
    const matchesId = Boolean(adminIds.includes(String(user.id)));

    if (!isAdminFlag && !matchesEmail && !matchesId) {
      return {
        ok: false,
        status: 403,
        errorCode: 'ADMIN_REQUIRED',
        error: 'Admin privileges required to execute live AI diagnostic tests.'
      };
    }
    return { ok: true, id: user.id, via: 'supabase_admin' };
  } catch {
    return { ok: false, status: 401, errorCode: 'AUTH_VERIFY_FAILED', error: 'Could not verify authentication token.' };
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
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Vision-Diag-Secret');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).json({ error: 'Method Not Allowed. Use GET.' });
  }

  const clientIp = req.socket?.remoteAddress || req.headers?.['x-forwarded-for'] || '127.0.0.1';

  const rawSingleKey = (
    process.env.BEDROCK_API_KEY ||
    process.env.CLAUDE_API_KEY ||
    process.env.ANTHROPIC_API_KEY ||
    process.env.AI_API_KEY ||
    process.env.AWS_BEARER_TOKEN_BEDROCK ||
    ''
  ).trim();

  const awsAccessKey = (process.env.AWS_ACCESS_KEY_ID || process.env.AWS_BEDROCK_ACCESS_KEY || '').trim();
  const awsSecretKey = (process.env.AWS_SECRET_ACCESS_KEY || process.env.AWS_BEDROCK_SECRET_KEY || '').trim();
  const awsRegion = (process.env.AWS_REGION || process.env.AWS_BEDROCK_REGION || 'us-east-1').trim();

  const geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || ((rawSingleKey.startsWith('AIza') || rawSingleKey.startsWith('AQ.')) ? rawSingleKey : '')).trim();

  const isBedrockBearerKey = Boolean(rawSingleKey && (rawSingleKey.startsWith('ABSK') || rawSingleKey.startsWith('bedrock-') || process.env.BEDROCK_API_KEY || process.env.AWS_BEARER_TOKEN_BEDROCK));
  const isAnthropicDirectKey = Boolean(rawSingleKey && (rawSingleKey.startsWith('sk-ant-') || process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY) && !isBedrockBearerKey);
  const hasBedrockSigV4 = Boolean(awsAccessKey && awsSecretKey && awsAccessKey.length > 8 && awsSecretKey.length > 15);
  const hasGemini = Boolean(geminiKey && geminiKey.length > 10 && !geminiKey.includes('your_gemini_api_key'));
  const hasApiKey = Boolean(isBedrockBearerKey || isAnthropicDirectKey || hasBedrockSigV4 || hasGemini);

  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || '/api/vision/status', 'http://localhost');
  } catch {
    parsedUrl = { searchParams: new URLSearchParams() };
  }
  const testRequested = parsedUrl.searchParams.has('test') || parsedUrl.searchParams.has('diagnose');

  // Public status check: minimal health signal ONLY (never triggers AI calls, never leaks key prefixes or provider map)
  if (!testRequested) {
    const pubRate = checkDiagRateLimit(`status_${clientIp}`, 30, 60000);
    if (!pubRate.allowed) {
      res.setHeader('Retry-After', String(pubRate.retryAfter));
      return res.status(429).json({ status: 'rate_limited', error: 'Too many status checks.' });
    }
    return res.status(200).json({
      status: 'ok',
      ready: hasApiKey,
      service: 'STOKE Vision AI Gateway',
      timestamp: new Date().toISOString()
    });
  }

  // Diagnostic mode (?test=1 or ?diagnose=1): Strictly requires verified admin authentication + tight rate limit
  const adminCheck = await verifyAdminAccess(req);
  if (!adminCheck.ok) {
    return res.status(adminCheck.status).json({
      status: 'unauthorized',
      errorCode: adminCheck.errorCode,
      error: adminCheck.error
    });
  }

  const diagRate = checkDiagRateLimit(`diag_${adminCheck.id}_${clientIp}`, 5, 60000);
  if (!diagRate.allowed) {
    res.setHeader('Retry-After', String(diagRate.retryAfter));
    return res.status(429).json({
      status: 'rate_limited',
      error: `Diagnostic rate limit exceeded. Retry in ${diagRate.retryAfter}s.`
    });
  }

  let diagnosticResult = null;
  if (hasApiKey) {
    diagnosticResult = { attempts: [] };

    if (hasGemini) {
      for (const gm of ['gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.5-flash-lite']) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${gm}:generateContent?key=${encodeURIComponent(geminiKey)}`;
          const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: 'Reply JSON: {"ok":true}' }] }],
              generationConfig: { responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: 'MINIMAL' } }
            }),
            signal: AbortSignal.timeout(5000)
          });
          diagnosticResult.attempts.push({
            provider: 'gemini',
            model: gm,
            status: resp.status,
            ok: resp.ok
          });
          if (resp.ok) {
            diagnosticResult.successfulCall = { provider: 'gemini', model: gm };
            break;
          }
        } catch (err) {
          diagnosticResult.attempts.push({ provider: 'gemini', model: gm, ok: false, error: 'Request failed' });
        }
      }
    }

    if (!diagnosticResult.successfulCall && isBedrockBearerKey) {
      const testRegions = Array.from(new Set([awsRegion, 'us-east-1']));
      const testModels = [
        'us.anthropic.claude-haiku-4-5-20251001-v1:0',
        'us.anthropic.claude-sonnet-4-5-20250929-v1:0'
      ];

      for (const r of testRegions) {
        for (const m of testModels) {
          try {
            const url = `https://bedrock-runtime.${r}.amazonaws.com/model/${encodeURIComponent(m)}/invoke`;
            const payload = JSON.stringify({
              anthropic_version: 'bedrock-2023-05-31',
              max_tokens: 10,
              messages: [{ role: 'user', content: 'hi' }]
            });

            const resp = await fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${rawSingleKey}`
              },
              body: payload,
              signal: AbortSignal.timeout(4500)
            });

            diagnosticResult.attempts.push({
              provider: 'bedrock',
              model: m,
              status: resp.status,
              ok: resp.ok
            });

            if (resp.ok) {
              diagnosticResult.successfulCall = { provider: 'bedrock', model: m };
              break;
            }
          } catch {
            diagnosticResult.attempts.push({ provider: 'bedrock', model: m, ok: false, error: 'Request failed' });
          }
        }
        if (diagnosticResult.successfulCall) break;
      }
    }
  }

  return res.status(200).json({
    status: 'ok',
    ready: hasApiKey,
    diagnosticResult,
    service: 'STOKE Vision AI Gateway',
    timestamp: new Date().toISOString()
  });
}
