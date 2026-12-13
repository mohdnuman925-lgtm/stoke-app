// Vercel / Node.js Serverless Function: Universal Multi-Model Vision AI Gateway
// Supports: Bedrock API Key (ABSK... / Bearer), Bedrock SigV4 (IAM), Anthropic Claude Direct (sk-ant...), Google Gemini (AIza...)
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

// Safe environment loader fallback
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Safe server-side environment loading
if (!process.env.GEMINI_API_KEY && !process.env.ANTHROPIC_API_KEY && !process.env.AWS_ACCESS_KEY_ID && !process.env.BEDROCK_API_KEY && !process.env.CLAUDE_API_KEY) {
  const envLocal = path.join(rootDir, '.env.local');
  const envMain = path.join(rootDir, '.env');
  if (fs.existsSync(envLocal)) {
    dotenv.config({ path: envLocal });
  } else if (fs.existsSync(envMain)) {
    dotenv.config({ path: envMain });
  }
}

const SUPABASE_URL = process.env.SUPABASE_URL || "https://aydyorwlixmwyavqbiko.supabase.co";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "sb_publishable_k0QaXfoF85EeZ_aZTdRMJA_QWrCZwwJ";

// Sliding-window rate limiting map: max 10 analysis requests per 60 seconds per user/IP
const analysisRateLimits = new Map();

function checkVisionRateLimit(identifier, maxLimit = 10, windowMs = 60000) {
  const now = Date.now();
  let record = analysisRateLimits.get(identifier);
  if (!record || now - record.startTime > windowMs) {
    record = { count: 1, startTime: now };
    analysisRateLimits.set(identifier, record);
    return { allowed: true, remaining: maxLimit - 1 };
  }
  record.count++;
  if (record.count > maxLimit) {
    const retryAfterSec = Math.ceil((record.startTime + windowMs - now) / 1000);
    return { allowed: false, remaining: 0, retryAfter: Math.max(1, retryAfterSec) };
  }
  return { allowed: true, remaining: maxLimit - record.count };
}

// Clean up stale rate limits every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of analysisRateLimits.entries()) {
    if (now - val.startTime > 120000) analysisRateLimits.delete(key);
  }
}, 300000);

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// ---------------------------------------------------------------------------
// AWS SigV4 SIGNING SUITE FOR AWS BEDROCK RUNTIME (IAM Credentials)
// ---------------------------------------------------------------------------
function hmac(key, str) {
  return crypto.createHmac('sha256', key).update(str, 'utf8').digest();
}

function hash(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function getSignatureKey(key, dateStamp, regionName, serviceName) {
  const kDate = hmac('AWS4' + key, dateStamp);
  const kRegion = hmac(kDate, regionName);
  const kService = hmac(kRegion, serviceName);
  const kSigning = hmac(kService, 'aws4_request');
  return kSigning;
}

function signBedrockRequest({ accessKey, secretKey, sessionToken, region = 'us-east-1', modelId, payload }) {
  const method = 'POST';
  const service = 'bedrock';
  const host = `bedrock-runtime.${region}.amazonaws.com`;
  const endpoint = `https://${host}/model/${encodeURIComponent(modelId)}/invoke`;
  const canonicalUri = `/model/${encodeURIComponent(modelId)}/invoke`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.substring(0, 8);

  const payloadHash = hash(payload);

  const headersToSign = {
    'content-type': 'application/json',
    'host': host,
    'x-amz-date': amzDate
  };

  if (sessionToken) {
    headersToSign['x-amz-security-token'] = sessionToken;
  }

  const sortedKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedKeys.map(k => `${k}:${headersToSign[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    hash(canonicalRequest)
  ].join('\n');

  const signingKey = getSignatureKey(secretKey, dateStamp, region, service);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex');

  const authorizationHeader = `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const requestHeaders = {
    'Content-Type': 'application/json',
    'Host': host,
    'X-Amz-Date': amzDate,
    'Authorization': authorizationHeader
  };

  if (sessionToken) {
    requestHeaders['X-Amz-Security-Token'] = sessionToken;
  }

  return { endpoint, headers: requestHeaders };
}

export default async function handler(req, res) {
  // CORS configuration
  res.setHeader('Access-Control-Allow-Origin', '*');
  const origin = req.headers?.origin || '';
  const ALLOWED_ORIGINS = [
    /^https?:\/\/localhost(:\d+)?$/,
    /^https?:\/\/127\.0\.0\.1(:\d+)?$/,
    /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/,
    /^https:\/\/(www\.)?stoke\.bond$/,
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/
  ];
  if (origin && ALLOWED_ORIGINS.some(r => r.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const clientIp = req.socket?.remoteAddress || req.headers?.['x-forwarded-for'] || '127.0.0.1';

    // -------------------------------------------------------------------------
    // 1. AUTHENTICATION & IDENTITY VERIFICATION
    // -------------------------------------------------------------------------
    const authHeader = req.headers?.authorization || '';
    let userId = null;
    let userEmail = null;

    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      if (token && token !== 'local-session-active' && token.length > 20) {
        try {
          const userResp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
            headers: {
              'apikey': SUPABASE_ANON_KEY,
              'Authorization': `Bearer ${token}`
            },
            signal: AbortSignal.timeout(5000)
          });
          if (userResp.ok) {
            const userData = await userResp.json();
            if (userData?.id) {
              userId = userData.id;
              userEmail = userData.email;
            }
          }
        } catch (authErr) {
          console.warn('[Vision Auth] Token validation network notice:', authErr.message);
        }
      }
    }

    if (!userId) {
      return res.status(401).json({
        success: false,
        requiresAuth: true,
        error: 'Authentication required. Please sign in to your STOKE athlete account to use Vision AI food analysis.'
      });
    }

    // -------------------------------------------------------------------------
    // 2. RATE LIMITING
    // -------------------------------------------------------------------------
    const rateLimitKey = `user_${userId}`;
    const rateLimit = checkVisionRateLimit(rateLimitKey, 10, 60000);
    if (!rateLimit.allowed) {
      return res.status(429).json({
        success: false,
        error: `Vision AI rate limit exceeded. Please wait ${rateLimit.retryAfter} seconds before analyzing another meal.`,
        retryAfter: rateLimit.retryAfter
      });
    }

    // -------------------------------------------------------------------------
    // 3. PAYLOAD & IMAGE VALIDATION
    // -------------------------------------------------------------------------
    let bodyObj = req.body;
    if (typeof bodyObj === 'string') {
      try { bodyObj = JSON.parse(bodyObj); } catch { bodyObj = {}; }
    }
    const { scanId = `scan_${Date.now()}`, base64: rawBase64, imageBase64, mimeType = 'image/jpeg' } = bodyObj || {};
    let base64 = typeof rawBase64 === 'string' && rawBase64 ? rawBase64 : (typeof imageBase64 === 'string' ? imageBase64 : '');
    let effectiveMime = String(mimeType || 'image/jpeg');

    if (base64.startsWith('data:')) {
      const m = base64.match(/^data:([^;]+);base64,(.+)$/i);
      if (m) {
        effectiveMime = m[1];
        base64 = m[2];
      }
    }

    if (!base64 || typeof base64 !== 'string' || base64.trim() === '') {
      return res.status(400).json({
        success: false,
        scanId,
        error: 'No food image data received. Please provide a valid photo.'
      });
    }

    const cleanMime = effectiveMime.toLowerCase().trim() === 'image/jpg' ? 'image/jpeg' : effectiveMime.toLowerCase().trim();
    if (!ALLOWED_MIME_TYPES.has(cleanMime)) {
      return res.status(400).json({
        success: false,
        scanId,
        error: 'Unsupported image format. Please capture JPEG, PNG, or WebP images.'
      });
    }

    if (base64.length > 3.5 * 1024 * 1024) {
      return res.status(413).json({
        success: false,
        scanId,
        error: 'Photo is too large for AI processing. Please capture or choose a smaller photo under 3MB.'
      });
    }

    // -------------------------------------------------------------------------
    // 4. INTELLIGENT KEY DETECTION & SAFE JSON EXTRACTION
    // -------------------------------------------------------------------------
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
    const awsSessionToken = (process.env.AWS_SESSION_TOKEN || '').trim();

    const geminiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      ((rawSingleKey.startsWith('AIza') || rawSingleKey.startsWith('AQ.')) ? rawSingleKey : '')
    ).trim();

    const isBedrockBearerKey = Boolean(rawSingleKey && (rawSingleKey.startsWith('ABSK') || rawSingleKey.startsWith('bedrock-') || process.env.BEDROCK_API_KEY || process.env.AWS_BEARER_TOKEN_BEDROCK));
    const isAnthropicDirectKey = Boolean(
      (process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || rawSingleKey).trim().startsWith('sk-ant-') ||
      ((process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || '').trim().length > 10 && !isBedrockBearerKey && !geminiKey)
    );
    const hasBedrockSigV4 = Boolean(awsAccessKey && awsSecretKey && awsAccessKey.length > 8 && awsSecretKey.length > 15);
    const hasGemini = Boolean(geminiKey && geminiKey.length > 10 && !geminiKey.includes('your_gemini_api_key'));

    if (!isBedrockBearerKey && !isAnthropicDirectKey && !hasBedrockSigV4 && !hasGemini) {
      return res.status(500).json({
        success: false,
        scanId,
        requiresApiKey: true,
        configured: false,
        error: 'Vision AI key is not configured on the server. Set GEMINI_API_KEY, ANTHROPIC_API_KEY, or BEDROCK_API_KEY in environment variables.'
      });
    }

    const systemPrompt = `You are STOKE Vision AI, an expert food recognition and sports nutrition system.
Analyze this meal photo and identify every distinct food item visible on the plate or bowl (Indian, South Asian, and global dishes).
Respond with ONLY valid JSON adhering to this exact schema (no markdown code fences, no extra prose):
{
  "items": [
    {
      "name": "Food Name",
      "grams": 150,
      "calories": 250,
      "protein": 20,
      "carbs": 30,
      "fat": 5,
      "fiber": 3,
      "per100g": { "calories": 167, "protein": 13.3, "carbs": 20.0, "fat": 3.3, "fiber": 2.0 },
      "dietType": "veg",
      "confidence": 92
    }
  ],
  "disclaimer": "Nutritional values are estimates based on visual portion estimation."
}`;

    function parseAndNormalizeVisionJson(rawText) {
      if (!rawText || typeof rawText !== 'string') {
        throw new Error('Vision model returned an empty response.');
      }
      let cleaned = rawText.trim();
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const objMatch = cleaned.match(/\{[\s\S]*\}/);
      const arrMatch = !objMatch ? cleaned.match(/\[[\s\S]*\]/) : null;
      const jsonStr = objMatch ? objMatch[0] : (arrMatch ? arrMatch[0] : '');
      if (!jsonStr) {
        throw new Error('Vision model did not return structured JSON.');
      }
      const parsed = JSON.parse(jsonStr);
      const rawItems = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.items) ? parsed.items : []);
      const items = rawItems
        .filter(it => it && typeof it === 'object' && String(it.name || '').trim())
        .map(it => {
          const g = Math.max(1, Math.min(2500, Math.round(Number(it.grams) || 100)));
          const rawCal = Math.max(0, Number(it.calories));
          const rawP = Math.max(0, Number(it.protein));
          const rawC = Math.max(0, Number(it.carbs));
          const rawF = Math.max(0, Number(it.fat));
          const rawFib = Math.max(0, Number(it.fiber));
          const p100 = it.per100g && typeof it.per100g === 'object' ? {
            calories: Math.max(0, Math.round((Number(it.per100g.calories) || 0) * 10) / 10),
            protein: Math.max(0, Math.round((Number(it.per100g.protein) || 0) * 10) / 10),
            carbs: Math.max(0, Math.round((Number(it.per100g.carbs) || 0) * 10) / 10),
            fat: Math.max(0, Math.round((Number(it.per100g.fat) || 0) * 10) / 10),
            fiber: Math.max(0, Math.round((Number(it.per100g.fiber) || 0) * 10) / 10)
          } : {
            calories: Math.round(((isFinite(rawCal) ? rawCal : 120) / g * 100) * 10) / 10,
            protein: Math.round(((isFinite(rawP) ? rawP : 5) / g * 100) * 10) / 10,
            carbs: Math.round(((isFinite(rawC) ? rawC : 15) / g * 100) * 10) / 10,
            fat: Math.round(((isFinite(rawF) ? rawF : 3) / g * 100) * 10) / 10,
            fiber: Math.round(((isFinite(rawFib) ? rawFib : 1) / g * 100) * 10) / 10
          };
          const rawConf = Number(it.confidence);
          const normConf = !isFinite(rawConf) || rawConf <= 0 ? 85 : (rawConf <= 1 ? Math.round(rawConf * 100) : Math.min(99, Math.round(rawConf)));
          return {
            name: String(it.name).trim(),
            grams: g,
            calories: Math.round(p100.calories * g / 100),
            protein: Math.round((p100.protein * g / 100) * 10) / 10,
            carbs: Math.round((p100.carbs * g / 100) * 10) / 10,
            fat: Math.round((p100.fat * g / 100) * 10) / 10,
            fiber: Math.round((p100.fiber * g / 100) * 10) / 10,
            per100g: p100,
            dietType: String(it.dietType || '').toLowerCase().includes('non') ? 'nonveg' : 'veg',
            confidence: normConf,
            needsConfirmation: Boolean(it.needsConfirmation || normConf < 60)
          };
        });
      return {
        items,
        disclaimer: (!Array.isArray(parsed) && parsed.disclaimer) ? String(parsed.disclaimer) : 'Nutritional estimates based on visual volume estimation.'
      };
    }

    const providerErrors = [];

    // -------------------------------------------------------------------------
    // 5A. PRIMARY GOOGLE GEMINI PIPELINE (Fast multimodal JSON extraction)
    // -------------------------------------------------------------------------
    if (hasGemini) {
      const candidateModels = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
      const payload = {
        systemInstruction: {
          parts: [{ text: systemPrompt }]
        },
        contents: [
          {
            parts: [
              {
                inline_data: {
                  mime_type: cleanMime,
                  data: base64
                }
              },
              {
                text: 'Identify all visible food items on this plate and return structured JSON nutrition data.'
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: 'MINIMAL' }
        }
      };

      for (const model of candidateModels) {
        try {
          const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
          const response = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(8000)
          });

          if (!response.ok) {
            const errBody = await response.text();
            let parsedMsg = errBody.slice(0, 160);
            try {
              const parsed = JSON.parse(errBody);
              if (parsed.error?.message) parsedMsg = parsed.error.message;
            } catch { }
            providerErrors.push(`Gemini(${model}) HTTP ${response.status}: ${parsedMsg}`);
            if (response.status === 401 || response.status === 403) break;
            continue;
          }

          const data = await response.json();
          const parts = data?.candidates?.[0]?.content?.parts || [];
          const nonThoughtText = parts
            .filter(p => p && !p.thought && typeof p.text === 'string')
            .map(p => p.text)
            .join('\n') || parts.map(p => p?.text || '').join('\n');

          const normalized = parseAndNormalizeVisionJson(nonThoughtText);
          if (normalized.items.length === 0) {
            return res.status(422).json({
              success: false,
              scanId,
              error: 'No recognizable food items were detected in this photo. Try a clearer, well-lit meal photo or add items manually.',
              items: []
            });
          }

          return res.status(200).json({
            success: true,
            scanId,
            userId,
            items: normalized.items,
            disclaimer: normalized.disclaimer,
            source: 'stoke_backend_gemini',
            model
          });
        } catch (err) {
          providerErrors.push(`Gemini(${model}): ${err.message}`);
        }
      }
    }

    // -------------------------------------------------------------------------
    // 5B. ANTHROPIC CLAUDE DIRECT API FALLBACK
    // -------------------------------------------------------------------------
    const anthropicKey = (process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || (rawSingleKey.startsWith('sk-ant-') ? rawSingleKey : '')).trim();
    if (isAnthropicDirectKey && anthropicKey) {
      const claudeModels = ['claude-sonnet-4-5-20250929', 'claude-haiku-4-5-20251001', 'claude-3-7-sonnet-20250219'];
      for (const cModel of claudeModels) {
        try {
          const claudeResponse = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': anthropicKey,
              'anthropic-version': '2023-06-01'
            },
            body: JSON.stringify({
              model: cModel,
              max_tokens: 1200,
              system: systemPrompt,
              messages: [
                {
                  role: 'user',
                  content: [
                    { type: 'image', source: { type: 'base64', media_type: cleanMime, data: base64 } },
                    { type: 'text', text: 'Identify all visible foods and return structured JSON nutrition data.' }
                  ]
                }
              ]
            }),
            signal: AbortSignal.timeout(7000)
          });

          if (claudeResponse.ok) {
            const cData = await claudeResponse.json();
            const rawText = (cData.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
            const normalized = parseAndNormalizeVisionJson(rawText);
            if (normalized.items.length === 0) {
              return res.status(422).json({
                success: false,
                scanId,
                error: 'No recognizable food items were detected in this photo. Try a clearer photo or add items manually.',
                items: []
              });
            }
            return res.status(200).json({
              success: true,
              scanId,
              userId,
              items: normalized.items,
              disclaimer: normalized.disclaimer,
              source: 'stoke_backend_claude',
              model: cModel
            });
          } else {
            const errTxt = await claudeResponse.text();
            providerErrors.push(`Anthropic(${cModel}) HTTP ${claudeResponse.status}: ${errTxt.slice(0, 120)}`);
            if (claudeResponse.status === 401 || claudeResponse.status === 403) break;
          }
        } catch (claudeErr) {
          providerErrors.push(`Anthropic(${cModel}): ${claudeErr.message}`);
        }
      }
    }

    // -------------------------------------------------------------------------
    // 5C. AWS BEDROCK FALLBACK (Active Claude 3.7 / 4 / 4.5 models, fast fail)
    // -------------------------------------------------------------------------
    if (isBedrockBearerKey || hasBedrockSigV4) {
      const bedrockModels = [
        process.env.BEDROCK_MODEL_ID,
        'us.anthropic.claude-haiku-4-5-20251001-v1:0',
        'us.anthropic.claude-sonnet-4-5-20250929-v1:0',
        'us.anthropic.claude-3-7-sonnet-20250219-v1:0'
      ].filter(Boolean);

      const bedrockPayload = JSON.stringify({
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 1200,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: cleanMime, data: base64 }
              },
              {
                type: 'text',
                text: 'Identify all visible foods and return structured JSON nutrition data.'
              }
            ]
          }
        ]
      });

      const candidateRegions = Array.from(new Set([awsRegion, 'us-east-1']));
      for (const reg of candidateRegions) {
        for (const bModel of bedrockModels) {
          try {
            let endpoint;
            let reqHeaders;
            if (isBedrockBearerKey) {
              endpoint = `https://bedrock-runtime.${reg}.amazonaws.com/model/${encodeURIComponent(bModel)}/invoke`;
              reqHeaders = {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${rawSingleKey}`
              };
            } else {
              const signed = signBedrockRequest({
                accessKey: awsAccessKey,
                secretKey: awsSecretKey,
                sessionToken: awsSessionToken,
                region: reg,
                modelId: bModel,
                payload: bedrockPayload
              });
              endpoint = signed.endpoint;
              reqHeaders = signed.headers;
            }

            const bResponse = await fetch(endpoint, {
              method: 'POST',
              headers: reqHeaders,
              body: bedrockPayload,
              signal: AbortSignal.timeout(5000)
            });

            if (bResponse.ok) {
              const bData = await bResponse.json();
              const rawText = (bData.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
              const normalized = parseAndNormalizeVisionJson(rawText);
              if (normalized.items.length === 0) {
                return res.status(422).json({
                  success: false,
                  scanId,
                  error: 'No recognizable food items were detected in this photo. Try a clearer photo or add items manually.',
                  items: []
                });
              }
              return res.status(200).json({
                success: true,
                scanId,
                userId,
                items: normalized.items,
                disclaimer: normalized.disclaimer,
                source: isBedrockBearerKey ? 'stoke_backend_aws_bedrock_apikey' : 'stoke_backend_aws_bedrock_sigv4',
                model: bModel,
                region: reg
              });
            } else {
              const errBody = await bResponse.text();
              providerErrors.push(`Bedrock(${bModel}/${reg}) HTTP ${bResponse.status}: ${errBody.slice(0, 120)}`);
              if (bResponse.status === 401 || bResponse.status === 403) break;
            }
          } catch (bErr) {
            providerErrors.push(`Bedrock(${bModel}/${reg}): ${bErr.message}`);
          }
        }
      }
    }

    return res.status(502).json({
      success: false,
      scanId,
      error: `Vision AI analysis failed: ${providerErrors[0] || 'No configured Vision AI provider returned a valid response.'}`,
      details: providerErrors.slice(0, 4),
      items: []
    });
  } catch (globalErr) {
    return res.status(500).json({
      success: false,
      error: 'Internal Vision AI gateway error.'
    });
  }
}

