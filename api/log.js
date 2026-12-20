// Vercel / Node.js Serverless Function: Hardened Client Logging Gateway
const ALLOWED_ORIGINS = [
  /^https?:\/\/localhost(:\d+)?$/,
  /^https?:\/\/127\.0\.0\.1(:\d+)?$/,
  /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/,
  /^https:\/\/(www\.)?stoke\.bond$/,
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/
];

const rateLimitMap = new Map();

function checkRateLimit(key, maxRequests = 10, windowMs = 60000) {
  const now = Date.now();
  let record = rateLimitMap.get(key);
  if (!record || now - record.resetTime > windowMs) {
    record = { count: 1, resetTime: now };
    rateLimitMap.set(key, record);
    return { allowed: true, remaining: maxRequests - 1 };
  }
  record.count++;
  if (record.count > maxRequests) {
    return { allowed: false, remaining: 0, retryAfter: Math.ceil((record.resetTime + windowMs - now) / 1000) };
  }
  return { allowed: true, remaining: maxRequests - record.count };
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateLimitMap.entries()) {
    if (now - v.resetTime > 120000) rateLimitMap.delete(k);
  }
}, 300000);

function isAllowedOrigin(origin) {
  if (!origin) return true; // Same-origin fetch without Origin header or server health probe
  return ALLOWED_ORIGINS.some((rx) => rx.test(origin));
}

export default async function handler(req, res) {
  const origin = req.headers?.origin || '';
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    if (origin && !isAllowedOrigin(origin)) {
      return res.status(403).json({ error: 'Origin not allowed' });
    }
    return res.status(200).end();
  }

  if (origin && !isAllowedOrigin(origin)) {
    return res.status(403).json({ error: 'Origin not allowed' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const contentType = String(req.headers?.['content-type'] || '').toLowerCase();
  if (contentType && !contentType.includes('application/json') && !contentType.includes('text/plain')) {
    return res.status(415).json({ error: 'Unsupported Content-Type' });
  }

  const forwarded = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  const clientIp = forwarded || req.socket?.remoteAddress || '127.0.0.1';
  const ua = String(req.headers?.['user-agent'] || '').slice(0, 64);
  const rate = checkRateLimit(`log_${clientIp}_${ua}`, 10, 60000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfter));
    return res.status(429).json({ error: 'Rate limit exceeded' });
  }

  try {
    let parsed = req.body;
    let bodyStr = '';
    if (typeof parsed === 'string') {
      bodyStr = parsed;
      if (bodyStr.length > 2048) {
        return res.status(413).json({ error: 'Payload exceeds 2KB limit' });
      }
      try { parsed = JSON.parse(bodyStr); } catch { parsed = { message: bodyStr }; }
    } else if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      bodyStr = JSON.stringify(parsed);
    } else {
      return res.status(400).json({ error: 'Invalid JSON log object' });
    }

    if (bodyStr.length > 2048) {
      return res.status(413).json({ error: 'Payload exceeds 2KB limit' });
    }

    // Strict field validation & control-char stripping
    const cleanField = (v, maxLen = 250) =>
      String(v || '').replace(/[\r\n\x00-\x1F\x7F]/g, ' ').trim().slice(0, maxLen);

    const sanitizedEntry = {
      level: ['info', 'warn', 'error'].includes(String(parsed.level || '').toLowerCase())
        ? String(parsed.level).toLowerCase()
        : 'info',
      title: cleanField(parsed.title, 120),
      message: cleanField(parsed.message || parsed.error, 400),
      path: cleanField(parsed.path, 120)
    };

    if (!sanitizedEntry.title && !sanitizedEntry.message) {
      return res.status(400).json({ error: 'Empty log payload' });
    }

    return res.status(200).json({ status: 'ok' });
  } catch {
    return res.status(500).json({ error: 'Failed to process log' });
  }
}
