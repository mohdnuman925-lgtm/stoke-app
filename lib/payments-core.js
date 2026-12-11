/**
 * STOKE FITNESS APP — HARDENED PAYMENT ENGINE CORE (BACKEND ONLY)
 * Supports:
 * - Razorpay Standard Checkout (India: UPI, Cards, NetBanking, Wallets) for Website
 * - Server-side Order Creation, Signature & Provider Capture Verification
 * - Razorpay Webhook Signature Verification & Idempotent Replay Protection
 * - Apple App Store Server API (StoreKit IAP) & Google Play Developer API Billing Verification
 * - Refunds, Cancellations, Transaction Ledger & Expiry Enforcement
 *
 * Security Invariants:
 * - NEVER exposes RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, or SUPABASE_SERVICE_ROLE_KEY
 * - NEVER trusts frontend-only success messages to unlock Pro
 * - NEVER stores raw card numbers, CVV, or UPI PIN anywhere
 * - Refuses live keys unless PAYMENT_MODE=live AND PAYMENT_ALLOW_LIVE=true
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadEnvSafe() {
  if (process.env.RAZORPAY_KEY_ID || process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  for (const envName of ['.env.local', '.env']) {
    const p = path.join(ROOT_DIR, envName);
    if (fs.existsSync(p)) {
      dotenv.config({ path: p });
    }
  }
}

loadEnvSafe();

// ---------------------------------------------------------------------------
// 1. SERVER-SIDE CANONICAL PAYMENT PLANS (Single Source of Truth)
// ---------------------------------------------------------------------------
export const PAYMENT_PLANS = {
  free: {
    id: 'free',
    name: 'Free Plan',
    badge: 'INCLUDED',
    badgeColor: '#6B7280',
    billingType: 'free',
    amountPaise: 0,
    currency: 'INR',
    priceDisplay: '₹0',
    period: 'forever',
    subtext: 'Essential workouts, manual diary & GPS runs',
    durationDays: 0,
    isLifetime: false,
    autoRenew: false,
    appleProductId: null,
    googleProductId: null,
    perks: [
      'Manual Nutrition & Hydration Diary',
      'Core Gym & Home Workout Splits',
      'Basic GPS Run Tracking & Map History'
    ]
  },
  pro_monthly: {
    id: 'pro_monthly',
    name: 'Pro Athlete (Monthly)',
    badge: 'FLEXIBLE PASS',
    badgeColor: '#237547',
    billingType: 'subscription',
    amountPaise: 9900,
    currency: 'INR',
    priceDisplay: '₹99',
    period: '/ month',
    subtext: 'Billed monthly · UPI, Cards, NetBanking · Cancel anytime',
    durationDays: 30,
    isLifetime: false,
    autoRenew: true,
    appleProductId: 'bond.stoke.app.pro.monthly',
    googleProductId: 'stoke_pro_monthly',
    perks: [
      'Unlimited Gemini AI Smart Camera Plate Scanner',
      'Natural AI Voice & Multilingual Macro Logger',
      'Cellular Autophagy & Ketosis Fasting Radar',
      'Live GPS Cadence, Splits & Heart Rate Zones',
      'Hypertrophy Architect & 1RM Progression Tracker'
    ]
  },
  pro_annual: {
    id: 'pro_annual',
    name: 'Pro Athlete (Annual)',
    badge: 'SAVE 33%',
    badgeColor: '#237547',
    billingType: 'subscription',
    amountPaise: 79900,
    currency: 'INR',
    priceDisplay: '₹799',
    period: '/ year',
    subtext: 'Only ₹66/mo · Billed annually · UPI, Cards, NetBanking',
    durationDays: 365,
    isLifetime: false,
    autoRenew: true,
    appleProductId: 'bond.stoke.app.pro.annual',
    googleProductId: 'stoke_pro_annual',
    perks: [
      'Unlimited Gemini AI Smart Camera Plate Scanner',
      'Natural AI Voice & Multilingual Macro Logger',
      'Cellular Autophagy & Ketosis Fasting Radar',
      'Live GPS Cadence, Splits & Heart Rate Zones',
      'Hypertrophy Architect & 1RM Progression Tracker',
      'Priority AI Coach & Multi-Device Cloud Sync'
    ]
  },
  founder_lifetime: {
    id: 'founder_lifetime',
    name: 'Founder Lifetime VIP Pass',
    badge: 'ONE-TIME PURCHASE',
    badgeColor: '#8B5CF6',
    billingType: 'one_time',
    amountPaise: 399900,
    currency: 'INR',
    priceDisplay: '₹3,999',
    period: 'one-time',
    subtext: 'Pay once · Permanent access · No renewals',
    durationDays: null,
    isLifetime: true,
    autoRenew: false,
    appleProductId: 'bond.stoke.app.founder.lifetime',
    googleProductId: 'stoke_founder_lifetime',
    perks: [
      'Permanent Lifetime Access to All Pro & Elite Features',
      'Zero Monthly or Annual Renewals Ever',
      'Exclusive Golden Founder Badge on Profile',
      'Early Access to Upcoming AI Kinematics & Wearables'
    ]
  }
};

export function getPaidPlan(planId) {
  const plan = PAYMENT_PLANS[planId];
  if (!plan || plan.id === 'free' || plan.amountPaise <= 0) return null;
  return plan;
}

// ---------------------------------------------------------------------------
// 2. ENVIRONMENT & SECURITY POLICY HELPERS
// ---------------------------------------------------------------------------
export function getPaymentConfig(env = process.env) {
  const mode = String(env.PAYMENT_MODE || 'test').toLowerCase() === 'live' ? 'live' : 'test';
  const allowLive = String(env.PAYMENT_ALLOW_LIVE || 'false').toLowerCase() === 'true';
  const keyId = String(env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = String(env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const supabaseUrl = String(env.SUPABASE_URL || 'https://aydyorwlixmwyavqbiko.supabase.co').trim();
  const supabaseAnonKey = String(env.SUPABASE_ANON_KEY || 'sb_publishable_k0QaXfoF85EeZ_aZTdRMJA_QWrCZwwJ').trim();
  const supabaseServiceRoleKey = String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  const keyIsLive = keyId.startsWith('rzp_live_');
  const keyIsTest = keyId.startsWith('rzp_test_');
  const liveBlocked = keyIsLive && (!allowLive || mode !== 'live');

  return {
    mode,
    allowLive,
    keyId,
    keySecret,
    webhookSecret,
    keyIsLive,
    keyIsTest,
    liveBlocked,
    razorpayConfigured: Boolean(keyId && keySecret && !liveBlocked && !keyId.includes('your_key_id')),
    webhookConfigured: Boolean(webhookSecret && !webhookSecret.includes('your_razorpay_webhook_secret')),
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
    supabaseAdminConfigured: Boolean(supabaseServiceRoleKey && !supabaseServiceRoleKey.includes('your_supabase_service_role_key')),
    androidPackageName: String(env.ANDROID_PACKAGE_NAME || 'bond.stoke.app').trim(),
    googlePlayConfigured: Boolean(env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON),
    appleBundleId: String(env.APPLE_BUNDLE_ID || 'bond.stoke.app').trim(),
    appleIapConfigured: Boolean(env.APPLE_IAP_ISSUER_ID && env.APPLE_IAP_KEY_ID && env.APPLE_IAP_PRIVATE_KEY)
  };
}

export function applyCors(req, res) {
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
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Razorpay-Signature, X-Idempotency-Key');
}

// Strip sensitive payment instrument data (PAN, CVV, UPI PIN) recursively
const SENSITIVE_KEYS = new Set([
  'card_number', 'cardnumber', 'pan', 'cvv', 'cvc', 'upi_pin', 'upipin',
  'pin', 'mpin', 'otp', 'expiry_month', 'expiry_year', 'security_code',
  'key_secret', 'webhook_secret', 'service_role_key'
]);

export function sanitizePaymentMetadata(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizePaymentMetadata);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const low = k.toLowerCase();
    if (SENSITIVE_KEYS.has(low)) continue;
    out[k] = typeof v === 'object' && v !== null ? sanitizePaymentMetadata(v) : v;
  }
  return out;
}

export function extractSafeMethodSummary(paymentObj = {}) {
  const method = String(paymentObj.method || '').toLowerCase() || 'unknown';
  let summary = method.toUpperCase();
  if (method === 'upi') {
    summary = paymentObj.acquirer_data?.upi_transaction_id ? 'UPI' : 'UPI Instant';
  } else if (method === 'card') {
    const net = paymentObj.card?.network || '';
    const cardType = paymentObj.card?.type ? ` ${paymentObj.card.type}` : '';
    summary = (`${net}${cardType} Card`).trim() || 'Card';
  } else if (method === 'netbanking') {
    summary = paymentObj.bank ? `${paymentObj.bank} NetBanking` : 'NetBanking';
  } else if (method === 'wallet') {
    summary = paymentObj.wallet ? `${paymentObj.wallet} Wallet` : 'Wallet';
  } else if (method === 'emi') {
    summary = 'EMI';
  }
  return { method, methodSummary: summary };
}

// ---------------------------------------------------------------------------
// 3. CRYPTOGRAPHIC VERIFICATION (TIMING-SAFE HMAC SHA-256)
// ---------------------------------------------------------------------------
export function timingSafeEqualHex(expectedHex, actualHex) {
  if (!expectedHex || !actualHex || typeof expectedHex !== 'string' || typeof actualHex !== 'string') {
    return false;
  }
  const cleanExp = expectedHex.trim().toLowerCase();
  const cleanAct = actualHex.trim().toLowerCase();
  if (cleanExp.length !== cleanAct.length || cleanExp.length === 0) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(cleanExp, 'hex'), Buffer.from(cleanAct, 'hex'));
  } catch {
    return false;
  }
}

export function computeRazorpayCheckoutSignature(orderId, paymentId, keySecret) {
  return crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`, 'utf8')
    .digest('hex');
}

export function verifyRazorpayCheckoutSignature({ orderId, paymentId, signature, keySecret }) {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  const expected = computeRazorpayCheckoutSignature(orderId, paymentId, keySecret);
  return timingSafeEqualHex(expected, signature);
}

export function computeRazorpayWebhookSignature(rawBody, webhookSecret) {
  return crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody, 'utf8')
    .digest('hex');
}

export function verifyRazorpayWebhookSignature(rawBody, signatureHeader, webhookSecret) {
  if (!rawBody || !signatureHeader || !webhookSecret) return false;
  const expected = computeRazorpayWebhookSignature(rawBody, webhookSecret);
  return timingSafeEqualHex(expected, signatureHeader);
}

// ---------------------------------------------------------------------------
// 4. SUPABASE AUTHENTICATED USER VERIFICATION
// ---------------------------------------------------------------------------
export async function verifySupabaseUser(req, deps = {}) {
  const cfg = getPaymentConfig(deps.env);
  const authHeader = req.headers?.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.substring(7).trim();
  if (!token || token === 'local-session-active' || token.length < 20) {
    return null;
  }
  if (typeof deps.verifyUserToken === 'function') {
    return await deps.verifyUserToken(token);
  }
  try {
    const fetchFn = deps.fetch || fetch;
    const resp = await fetchFn(`${cfg.supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${token}`
      },
      signal: AbortSignal.timeout(5000)
    });
    if (!resp.ok) return null;
    const userData = await resp.json();
    if (!userData?.id) return null;
    return {
      id: userData.id,
      email: userData.email || '',
      phone: userData.phone || '',
      name: userData.user_metadata?.full_name || userData.user_metadata?.name || 'Athlete'
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 5. SERVER-ONLY PERSISTENCE LAYER (SUPABASE SERVICE ROLE + LOCAL TEST FALLBACK)
// ---------------------------------------------------------------------------
const LOCAL_STORE_PATH = path.join(ROOT_DIR, 'scratch', '.payments_sandbox_store.json');

export function createLocalSandboxStore(filePath = LOCAL_STORE_PATH, memoryOnly = false) {
  let state = {
    orders: [],
    transactions: [],
    subscriptions: {},
    refunds: [],
    webhookEvents: []
  };

  function load() {
    if (memoryOnly) return;
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        state = {
          orders: Array.isArray(parsed.orders) ? parsed.orders : [],
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
          subscriptions: parsed.subscriptions || {},
          refunds: Array.isArray(parsed.refunds) ? parsed.refunds : [],
          webhookEvents: Array.isArray(parsed.webhookEvents) ? parsed.webhookEvents : []
        };
      }
    } catch {}
  }

  function save() {
    if (memoryOnly) return;
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(state, null, 2), 'utf8');
    } catch {}
  }

  load();

  return {
    kind: memoryOnly ? 'memory_sandbox' : 'file_sandbox',
    async findOrderByIdempotency(userId, idempotencyKey) {
      return state.orders.find(o => o.user_id === userId && o.idempotency_key === idempotencyKey) || null;
    },
    async findOrderByProviderId(providerOrderId) {
      return state.orders.find(o => o.provider_order_id === providerOrderId) || null;
    },
    async createOrder(order) {
      const rec = {
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...order
      };
      state.orders.unshift(rec);
      save();
      return rec;
    },
    async updateOrder(orderId, patch) {
      const idx = state.orders.findIndex(o => o.id === orderId || o.provider_order_id === orderId);
      if (idx === -1) return null;
      state.orders[idx] = { ...state.orders[idx], ...patch, updated_at: new Date().toISOString() };
      save();
      return state.orders[idx];
    },
    async findTransactionByProviderPaymentId(providerPaymentId) {
      return state.transactions.find(t => t.provider_payment_id === providerPaymentId) || null;
    },
    async createOrUpdateTransaction(tx) {
      const existingIdx = tx.provider_payment_id
        ? state.transactions.findIndex(t => t.provider_payment_id === tx.provider_payment_id)
        : -1;
      if (existingIdx !== -1) {
        state.transactions[existingIdx] = {
          ...state.transactions[existingIdx],
          ...tx,
          metadata: sanitizePaymentMetadata(tx.metadata || state.transactions[existingIdx].metadata || {}),
          updated_at: new Date().toISOString()
        };
        save();
        return state.transactions[existingIdx];
      }
      const rec = {
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...tx,
        metadata: sanitizePaymentMetadata(tx.metadata || {})
      };
      state.transactions.unshift(rec);
      save();
      return rec;
    },
    async listTransactions(userId) {
      return state.transactions.filter(t => t.user_id === userId);
    },
    async getSubscription(userId) {
      return state.subscriptions[userId] || null;
    },
    async upsertSubscription(userId, subPatch) {
      const prev = state.subscriptions[userId] || { user_id: userId, created_at: new Date().toISOString() };
      state.subscriptions[userId] = { ...prev, ...subPatch, user_id: userId, updated_at: new Date().toISOString() };
      save();
      return state.subscriptions[userId];
    },
    async createRefund(refund) {
      const existing = state.refunds.find(r => r.provider_refund_id === refund.provider_refund_id);
      if (existing) return existing;
      const rec = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...refund };
      state.refunds.unshift(rec);
      save();
      return rec;
    },
    async listRefunds(userId) {
      return state.refunds.filter(r => r.user_id === userId);
    },
    async findWebhookEvent(provider, eventId) {
      return state.webhookEvents.find(e => e.provider === provider && e.event_id === eventId) || null;
    },
    async recordWebhookEvent(evt) {
      const existingIdx = state.webhookEvents.findIndex(e => e.provider === evt.provider && e.event_id === evt.event_id);
      if (existingIdx !== -1) {
        state.webhookEvents[existingIdx] = { ...state.webhookEvents[existingIdx], ...evt };
        save();
        return state.webhookEvents[existingIdx];
      }
      const rec = {
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        ...evt,
        payload: sanitizePaymentMetadata(evt.payload || {})
      };
      state.webhookEvents.unshift(rec);
      save();
      return rec;
    }
  };
}

export function createSupabaseAdminStore(cfg, fetchFn = fetch) {
  const baseUrl = `${cfg.supabaseUrl.replace(/\/+$/, '')}/rest/v1`;
  const headers = {
    apikey: cfg.supabaseServiceRoleKey,
    Authorization: `Bearer ${cfg.supabaseServiceRoleKey}`,
    'Content-Type': 'application/json'
  };

  async function rest(pathAndQuery, options = {}) {
    const resp = await fetchFn(`${baseUrl}/${pathAndQuery}`, {
      ...options,
      headers: { ...headers, ...(options.headers || {}) },
      signal: AbortSignal.timeout(8000)
    });
    const text = await resp.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!resp.ok) {
      const msg = (data && (data.message || data.hint || data.error)) || `Supabase REST ${resp.status}`;
      const err = new Error(msg);
      err.status = resp.status;
      err.code = data?.code;
      throw err;
    }
    return data;
  }

  async function syncProfileEntitlement(userId, sub) {
    const active = isEntitlementActive(sub);
    const renewsAt = sub?.expires_at
      ? new Date(sub.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : (sub?.is_lifetime ? 'Lifetime VIP' : null);

    try {
      await rest(`profiles?user_id=eq.${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          is_pro: active,
          subscription_tier: active ? sub.plan_id : 'free',
          subscription_status: sub?.status || 'inactive',
          subscription_provider: sub?.provider || null,
          subscription_expires_at: sub?.expires_at || null,
          subscription_renews_at: renewsAt,
          lifetime_access: Boolean(active && sub?.is_lifetime),
          updated_at: new Date().toISOString()
        })
      });
    } catch (e) {
      console.warn('[Payments] Profile sync notice:', e.message);
    }
  }

  return {
    kind: 'supabase_admin',
    async findOrderByIdempotency(userId, idempotencyKey) {
      const rows = await rest(
        `payment_orders?user_id=eq.${encodeURIComponent(userId)}&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&limit=1`
      );
      return rows?.[0] || null;
    },
    async findOrderByProviderId(providerOrderId) {
      const rows = await rest(
        `payment_orders?provider_order_id=eq.${encodeURIComponent(providerOrderId)}&limit=1`
      );
      return rows?.[0] || null;
    },
    async createOrder(order) {
      const rows = await rest('payment_orders', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(order)
      });
      return rows?.[0];
    },
    async updateOrder(orderId, patch) {
      const field = String(orderId).startsWith('order_') ? 'provider_order_id' : 'id';
      const rows = await rest(`payment_orders?${field}=eq.${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() })
      });
      return rows?.[0] || null;
    },
    async findTransactionByProviderPaymentId(providerPaymentId) {
      const rows = await rest(
        `payment_transactions?provider_payment_id=eq.${encodeURIComponent(providerPaymentId)}&limit=1`
      );
      return rows?.[0] || null;
    },
    async createOrUpdateTransaction(tx) {
      const sanitized = { ...tx, metadata: sanitizePaymentMetadata(tx.metadata || {}), updated_at: new Date().toISOString() };
      const rows = await rest('payment_transactions?on_conflict=provider_payment_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(sanitized)
      });
      return rows?.[0];
    },
    async listTransactions(userId) {
      return await rest(
        `payment_transactions?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=50`
      ) || [];
    },
    async getSubscription(userId) {
      const rows = await rest(
        `subscriptions?user_id=eq.${encodeURIComponent(userId)}&limit=1`
      );
      return rows?.[0] || null;
    },
    async upsertSubscription(userId, subPatch) {
      const payload = { ...subPatch, user_id: userId, updated_at: new Date().toISOString() };
      const rows = await rest('subscriptions?on_conflict=user_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(payload)
      });
      const saved = rows?.[0] || payload;
      await syncProfileEntitlement(userId, saved);
      return saved;
    },
    async createRefund(refund) {
      const rows = await rest('payment_refunds?on_conflict=provider_refund_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(refund)
      });
      return rows?.[0];
    },
    async listRefunds(userId) {
      return await rest(
        `payment_refunds?user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=30`
      ) || [];
    },
    async findWebhookEvent(provider, eventId) {
      const rows = await rest(
        `payment_webhook_events?provider=eq.${encodeURIComponent(provider)}&event_id=eq.${encodeURIComponent(eventId)}&limit=1`
      );
      return rows?.[0] || null;
    },
    async recordWebhookEvent(evt) {
      const rows = await rest('payment_webhook_events?on_conflict=provider,event_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({ ...evt, payload: sanitizePaymentMetadata(evt.payload || {}) })
      });
      return rows?.[0];
    }
  };
}

let _defaultLocalStore = null;

export function getPaymentStore(deps = {}) {
  if (deps.store) return deps.store;
  const cfg = getPaymentConfig(deps.env);
  if (cfg.supabaseAdminConfigured) {
    return createSupabaseAdminStore(cfg, deps.fetch || fetch);
  }
  if (cfg.mode === 'live') {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required in live payment mode.');
  }
  if (!_defaultLocalStore) {
    const isVercel = Boolean(process.env.VERCEL);
    _defaultLocalStore = createLocalSandboxStore(LOCAL_STORE_PATH, isVercel);
  }
  return _defaultLocalStore;
}

// ---------------------------------------------------------------------------
// 6. RAZORPAY REST CLIENT (Orders, Payments Fetch/Capture, Refunds)
// ---------------------------------------------------------------------------
export async function razorpayApiRequest(endpoint, { method = 'GET', body = null, keyId, keySecret, fetchFn = fetch }) {
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const opts = {
    method,
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json'
    },
    signal: AbortSignal.timeout(10000)
  };
  if (body) {
    opts.body = JSON.stringify(body);
  }
  const resp = await fetchFn(`https://api.razorpay.com/v1${endpoint}`, opts);
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const desc = data?.error?.description || `Razorpay API error (${resp.status})`;
    const err = new Error(desc);
    err.status = resp.status;
    err.code = data?.error?.code || 'RAZORPAY_ERROR';
    throw err;
  }
  return data;
}

// ---------------------------------------------------------------------------
// 7. SUBSCRIPTION ENTITLEMENT & EXPIRY ENGINE
// ---------------------------------------------------------------------------
export function isEntitlementActive(sub, nowDate = new Date()) {
  if (!sub) return false;
  if (sub.status !== 'active' && sub.status !== 'cancelled') return false;
  if (sub.is_lifetime) return true;
  if (!sub.expires_at) return false;
  return new Date(sub.expires_at).getTime() > nowDate.getTime();
}

export function computeNewExpiry(currentSub, plan, nowDate = new Date()) {
  if (plan.isLifetime || plan.durationDays === null) {
    return null;
  }
  // If user is renewing an existing active non-lifetime subscription, extend from remaining time
  let baseTime = nowDate.getTime();
  if (currentSub && isEntitlementActive(currentSub, nowDate) && currentSub.expires_at) {
    const currentExp = new Date(currentSub.expires_at).getTime();
    if (currentExp > baseTime) baseTime = currentExp;
  }
  return new Date(baseTime + plan.durationDays * 86400000).toISOString();
}

export async function resolveAndSyncEntitlement(store, userId, nowDate = new Date()) {
  const sub = await store.getSubscription(userId);
  if (!sub) {
    return {
      isPro: false,
      planId: 'free',
      planName: PAYMENT_PLANS.free.name,
      billingType: 'free',
      provider: null,
      status: 'inactive',
      expiresAt: null,
      isLifetime: false,
      autoRenew: false,
      canRefundLatest: false
    };
  }

  // Enforce automatic expiry downgrade when expires_at has elapsed
  if ((sub.status === 'active' || sub.status === 'cancelled') && !sub.is_lifetime && sub.expires_at) {
    if (new Date(sub.expires_at).getTime() <= nowDate.getTime()) {
      const expired = await store.upsertSubscription(userId, {
        ...sub,
        status: 'expired',
        auto_renew: false
      });
      return {
        isPro: false,
        planId: 'free',
        planName: PAYMENT_PLANS.free.name,
        lastPaidPlanId: expired.plan_id,
        billingType: 'free',
        provider: expired.provider,
        status: 'expired',
        expiresAt: expired.expires_at,
        isLifetime: false,
        autoRenew: false,
        canRefundLatest: false
      };
    }
  }

  const active = isEntitlementActive(sub, nowDate);
  const planMeta = PAYMENT_PLANS[sub.plan_id] || PAYMENT_PLANS.free;
  return {
    isPro: active,
    planId: active ? sub.plan_id : 'free',
    planName: active ? (sub.plan_name || planMeta.name) : PAYMENT_PLANS.free.name,
    billingType: sub.billing_type || planMeta.billingType,
    provider: sub.provider || null,
    status: sub.status,
    startedAt: sub.started_at || null,
    expiresAt: sub.expires_at || null,
    renewsAtDisplay: sub.expires_at
      ? new Date(sub.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : (active && sub.is_lifetime ? 'Lifetime' : null),
    isLifetime: Boolean(active && sub.is_lifetime),
    autoRenew: Boolean(active && sub.auto_renew && sub.status === 'active'),
    latestPaymentId: sub.latest_payment_id || null,
    canRefundLatest: Boolean(active && sub.provider === 'razorpay' && sub.latest_payment_id)
  };
}

// ---------------------------------------------------------------------------
// 8. PAYMENT BUSINESS LOGIC HANDLERS
// ---------------------------------------------------------------------------
export async function handleCreateOrder({ user, body, deps = {} }) {
  const cfg = getPaymentConfig(deps.env);
  const store = getPaymentStore(deps);

  if (cfg.liveBlocked) {
    return {
      status: 403,
      body: {
        success: false,
        errorCode: 'LIVE_MODE_LOCKED',
        error: 'Live payment keys are blocked until PAYMENT_MODE=live and PAYMENT_ALLOW_LIVE=true.'
      }
    };
  }

  if (!cfg.razorpayConfigured && typeof deps.razorpayRequest !== 'function') {
    return {
      status: 503,
      body: {
        success: false,
        errorCode: 'GATEWAY_NOT_CONFIGURED',
        error: 'Razorpay credentials (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET) are not configured on the backend server.'
      }
    };
  }

  const plan = getPaidPlan(body?.planId);
  if (!plan) {
    return {
      status: 400,
      body: { success: false, errorCode: 'INVALID_PLAN', error: 'Selected payment plan is invalid or free.' }
    };
  }

  const idempotencyKey = String(body?.idempotencyKey || `${user.id}:${plan.id}:${Math.floor(Date.now() / 30000)}`).slice(0, 128);

  // Duplicate order creation protection: reuse active unpaid order for same idempotencyKey
  const existingOrder = await store.findOrderByIdempotency(user.id, idempotencyKey);
  if (existingOrder) {
    if (existingOrder.status === 'paid') {
      return {
        status: 409,
        body: {
          success: false,
          errorCode: 'DUPLICATE_ORDER_ALREADY_PAID',
          error: 'This checkout request has already been paid and processed.'
        }
      };
    }
    if (existingOrder.status === 'created' && existingOrder.provider_order_id) {
      return {
        status: 200,
        body: {
          success: true,
          reused: true,
          mode: cfg.mode,
          keyId: cfg.keyId,
          order: {
            id: existingOrder.id,
            providerOrderId: existingOrder.provider_order_id,
            planId: existingOrder.plan_id,
            planName: plan.name,
            amountPaise: existingOrder.amount_paise,
            currency: existingOrder.currency,
            receipt: existingOrder.receipt
          }
        }
      };
    }
  }

  const receipt = `stk_${plan.id.slice(0, 8)}_${Date.now().toString(36)}`.slice(0, 40);
  const rzReq = deps.razorpayRequest || ((ep, opts) => razorpayApiRequest(ep, {
    ...opts,
    keyId: cfg.keyId,
    keySecret: cfg.keySecret,
    fetchFn: deps.fetch || fetch
  }));

  const orderCurrency = plan.currency || 'INR';
  const rzOrder = await rzReq('/orders', {
    method: 'POST',
    body: {
      amount: plan.amountPaise,
      currency: orderCurrency,
      receipt,
      payment_capture: 1,
      notes: {
        user_id: user.id,
        plan_id: plan.id,
        billing_type: plan.billingType,
        mode: cfg.mode
      }
    }
  });

  const savedOrder = await store.createOrder({
    user_id: user.id,
    provider: 'razorpay',
    provider_order_id: rzOrder.id,
    idempotency_key: idempotencyKey,
    plan_id: plan.id,
    billing_type: plan.billingType,
    amount_paise: plan.amountPaise,
    currency: orderCurrency,
    status: 'created',
    mode: cfg.mode,
    receipt,
    notes: {
      plan_name: plan.name,
      user_email: user.email || ''
    }
  });

  return {
    status: 200,
    body: {
      success: true,
      mode: cfg.mode,
      keyId: cfg.keyId,
      order: {
        id: savedOrder.id,
        providerOrderId: rzOrder.id,
        planId: plan.id,
        planName: plan.name,
        amountPaise: plan.amountPaise,
        currency: orderCurrency,
        receipt
      },
      prefill: {
        name: user.name || 'Athlete',
        email: user.email || ''
      }
    }
  };
}

export async function grantEntitlementFromVerifiedPayment({
  store,
  userId,
  order,
  provider,
  providerOrderId,
  providerPaymentId,
  plan,
  amountPaise,
  currency,
  method,
  methodSummary,
  verifiedVia,
  mode,
  metadata = {}
}) {
  const now = new Date();
  const tx = await store.createOrUpdateTransaction({
    user_id: userId,
    order_id: order?.id || null,
    provider,
    provider_order_id: providerOrderId || null,
    provider_payment_id: providerPaymentId,
    plan_id: plan.id,
    amount_paise: amountPaise,
    currency: currency || 'INR',
    payment_method: method || 'unknown',
    method_summary: methodSummary || 'Verified Payment',
    status: 'captured',
    signature_verified: true,
    verified_via: verifiedVia,
    mode: mode || 'test',
    metadata: sanitizePaymentMetadata(metadata)
  });

  if (order) {
    await store.updateOrder(order.id, { status: 'paid' });
  }

  const currentSub = await store.getSubscription(userId);
  const newExpiry = computeNewExpiry(currentSub, plan, now);

  await store.upsertSubscription(userId, {
    plan_id: plan.id,
    plan_name: plan.name,
    billing_type: plan.billingType === 'one_time' ? 'one_time' : 'recurring',
    provider,
    latest_order_id: providerOrderId || null,
    latest_payment_id: providerPaymentId,
    status: 'active',
    started_at: now.toISOString(),
    expires_at: newExpiry,
    is_lifetime: Boolean(plan.isLifetime),
    auto_renew: Boolean(plan.autoRenew),
    cancelled_at: null
  });

  const subscription = await resolveAndSyncEntitlement(store, userId, now);
  return { transaction: tx, subscription };
}

export async function handleVerifyPayment({ user, body, deps = {} }) {
  const cfg = getPaymentConfig(deps.env);
  const store = getPaymentStore(deps);

  if (cfg.liveBlocked) {
    return {
      status: 403,
      body: { success: false, errorCode: 'LIVE_MODE_LOCKED', error: 'Live payment mode is locked.' }
    };
  }

  const razorpayOrderId = String(body?.razorpay_order_id || '').trim();
  const razorpayPaymentId = String(body?.razorpay_payment_id || '').trim();
  const razorpaySignature = String(body?.razorpay_signature || '').trim();

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return {
      status: 400,
      body: { success: false, errorCode: 'MISSING_FIELDS', error: 'Missing razorpay_order_id, razorpay_payment_id, or razorpay_signature.' }
    };
  }

  // 1. Check Duplicate / Cross-User Replay Protection BEFORE unlocking
  const existingTx = await store.findTransactionByProviderPaymentId(razorpayPaymentId);
  if (existingTx) {
    if (existingTx.user_id !== user.id) {
      return {
        status: 403,
        body: { success: false, errorCode: 'PAYMENT_OWNERSHIP_MISMATCH', error: 'This payment belongs to another account.' }
      };
    }
    if (existingTx.status === 'captured' && existingTx.signature_verified) {
      const subscription = await resolveAndSyncEntitlement(store, user.id);
      return {
        status: 200,
        body: {
          success: true,
          duplicate: true,
          alreadyProcessed: true,
          message: 'Payment already verified.',
          transaction: existingTx,
          subscription
        }
      };
    }
    if (existingTx.status === 'refunded') {
      return {
        status: 409,
        body: { success: false, errorCode: 'PAYMENT_REFUNDED', error: 'This payment has already been refunded.' }
      };
    }
  }

  // 2. Verify order ownership & existence on backend
  const order = await store.findOrderByProviderId(razorpayOrderId);
  if (!order) {
    return {
      status: 404,
      body: { success: false, errorCode: 'ORDER_NOT_FOUND', error: 'Order record was not created on the server.' }
    };
  }
  if (order.user_id !== user.id) {
    return {
      status: 403,
      body: { success: false, errorCode: 'ORDER_OWNERSHIP_MISMATCH', error: 'Order does not belong to authenticated user.' }
    };
  }

  const plan = getPaidPlan(order.plan_id);
  if (!plan) {
    return {
      status: 400,
      body: { success: false, errorCode: 'INVALID_PLAN', error: 'Invalid plan on order.' }
    };
  }

  // 3. Verify HMAC SHA-256 signature with backend secret
  const sigValid = verifyRazorpayCheckoutSignature({
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
    signature: razorpaySignature,
    keySecret: cfg.keySecret
  });

  if (!sigValid) {
    await store.createOrUpdateTransaction({
      user_id: user.id,
      order_id: order.id,
      provider: 'razorpay',
      provider_order_id: razorpayOrderId,
      provider_payment_id: razorpayPaymentId,
      plan_id: plan.id,
      amount_paise: order.amount_paise,
      currency: order.currency,
      status: 'failed',
      signature_verified: false,
      verified_via: 'checkout_verify',
      mode: cfg.mode,
      error_code: 'INVALID_SIGNATURE',
      error_description: 'Payment cryptographic signature check failed.'
    });
    return {
      status: 400,
      body: {
        success: false,
        errorCode: 'INVALID_SIGNATURE',
        error: 'Payment signature verification failed. Premium access was NOT granted.'
      }
    };
  }

  // 4. Cross-verify payment directly with Razorpay REST API (Never trust client alone)
  const rzReq = deps.razorpayRequest || ((ep, opts) => razorpayApiRequest(ep, {
    ...opts,
    keyId: cfg.keyId,
    keySecret: cfg.keySecret,
    fetchFn: deps.fetch || fetch
  }));

  let rzPayment = await rzReq(`/payments/${encodeURIComponent(razorpayPaymentId)}`, { method: 'GET' });

  const orderCurrency = String(order.currency || plan.currency || 'INR').toUpperCase();
  // Capture authorized payment if manual capture occurred
  if (rzPayment.status === 'authorized') {
    rzPayment = await rzReq(`/payments/${encodeURIComponent(razorpayPaymentId)}/capture`, {
      method: 'POST',
      body: { amount: order.amount_paise, currency: orderCurrency }
    });
  }

  const validStatus = rzPayment.status === 'captured';
  const validAmount = Number(rzPayment.amount) === Number(order.amount_paise);
  const validCurrency = String(rzPayment.currency || '').toUpperCase() === orderCurrency;
  const validOrderMatch = !rzPayment.order_id || rzPayment.order_id === razorpayOrderId;

  if (!validStatus || !validAmount || !validCurrency || !validOrderMatch) {
    await store.createOrUpdateTransaction({
      user_id: user.id,
      order_id: order.id,
      provider: 'razorpay',
      provider_order_id: razorpayOrderId,
      provider_payment_id: razorpayPaymentId,
      plan_id: plan.id,
      amount_paise: order.amount_paise,
      currency: order.currency,
      status: 'failed',
      signature_verified: true,
      verified_via: 'checkout_verify',
      mode: cfg.mode,
      error_code: 'PROVIDER_VALIDATION_FAILED',
      error_description: `Provider status=${rzPayment.status}, amount=${rzPayment.amount}`
    });
    await store.updateOrder(order.id, { status: 'failed', failure_reason: 'Provider verification mismatch' });
    return {
      status: 400,
      body: {
        success: false,
        errorCode: 'PROVIDER_VALIDATION_FAILED',
        error: 'Payment not captured or amount mismatch with Razorpay.'
      }
    };
  }

  const { method, methodSummary } = extractSafeMethodSummary(rzPayment);
  const result = await grantEntitlementFromVerifiedPayment({
    store,
    userId: user.id,
    order,
    provider: 'razorpay',
    providerOrderId: razorpayOrderId,
    providerPaymentId: razorpayPaymentId,
    plan,
    amountPaise: order.amount_paise,
    currency: order.currency,
    method,
    methodSummary,
    verifiedVia: 'checkout_verify',
    mode: cfg.mode,
    metadata: {
      receipt: order.receipt,
      vpa_domain: rzPayment.vpa && String(rzPayment.vpa).includes('@') ? '@' + String(rzPayment.vpa).split('@')[1] : undefined,
      bank: rzPayment.bank || undefined,
      wallet: rzPayment.wallet || undefined
    }
  });

  return {
    status: 200,
    body: {
      success: true,
      verified: true,
      mode: cfg.mode,
      transaction: result.transaction,
      subscription: result.subscription
    }
  };
}

export async function handleRecordFailure({ user, body, deps = {} }) {
  const cfg = getPaymentConfig(deps.env);
  const store = getPaymentStore(deps);

  const orderId = String(body?.razorpay_order_id || body?.orderId || '').trim();
  const paymentId = String(body?.razorpay_payment_id || `fail_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`).trim();
  const outcome = body?.cancelled ? 'cancelled' : 'failed';
  const order = orderId ? await store.findOrderByProviderId(orderId) : null;

  if (order && order.user_id !== user.id) {
    return { status: 403, body: { success: false, error: 'Order ownership mismatch.' } };
  }

  // Never downgrade or mark an already-paid order as failed!
  if (order && order.status === 'paid') {
    return {
      status: 409,
      body: { success: false, errorCode: 'ORDER_ALREADY_PAID', error: 'Cannot fail an already-paid order.' }
    };
  }

  const plan = getPaidPlan(order?.plan_id || body?.planId);
  if (order) {
    await store.updateOrder(order.id, {
      status: outcome,
      failure_reason: String(body?.description || body?.reason || outcome).slice(0, 200)
    });
  }

  const tx = await store.createOrUpdateTransaction({
    user_id: user.id,
    order_id: order?.id || null,
    provider: 'razorpay',
    provider_order_id: orderId || null,
    provider_payment_id: paymentId,
    plan_id: plan?.id || String(body?.planId || 'unknown'),
    amount_paise: order?.amount_paise || plan?.amountPaise || 0,
    currency: 'INR',
    payment_method: body?.method || 'unknown',
    method_summary: outcome === 'cancelled' ? 'Checkout Cancelled' : 'Payment Failed',
    status: outcome,
    signature_verified: false,
    verified_via: 'checkout_client_event',
    mode: cfg.mode,
    error_code: String(body?.code || (outcome === 'cancelled' ? 'USER_CANCELLED' : 'PAYMENT_FAILED')).slice(0, 80),
    error_description: String(body?.description || body?.reason || 'Payment was not completed.').slice(0, 240)
  });

  const subscription = await resolveAndSyncEntitlement(store, user.id);
  return {
    status: 200,
    body: {
      success: true,
      recorded: true,
      status: outcome,
      transaction: tx,
      subscription
    }
  };
}

export async function handleRazorpayWebhook({ rawBody, headers, deps = {} }) {
  const cfg = getPaymentConfig(deps.env);
  const store = getPaymentStore(deps);

  const signature = headers?.['x-razorpay-signature'] || headers?.['X-Razorpay-Signature'] || '';
  if (!cfg.webhookConfigured) {
    return {
      status: 503,
      body: { success: false, errorCode: 'WEBHOOK_SECRET_NOT_CONFIGURED', error: 'RAZORPAY_WEBHOOK_SECRET missing on backend.' }
    };
  }

  if (!verifyRazorpayWebhookSignature(rawBody, signature, cfg.webhookSecret)) {
    return {
      status: 400,
      body: { success: false, errorCode: 'INVALID_WEBHOOK_SIGNATURE', error: 'Webhook HMAC verification failed.' }
    };
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { status: 400, body: { success: false, error: 'Malformed JSON payload.' } };
  }

  const eventType = String(payload?.event || 'unknown');
  const eventId = String(
    headers?.['x-razorpay-event-id'] ||
    payload?.id ||
    crypto.createHash('sha256').update(rawBody).digest('hex')
  );

  // Idempotent webhook protection
  const existingEvt = await store.findWebhookEvent('razorpay', eventId);
  if (existingEvt && existingEvt.processed) {
    return {
      status: 200,
      body: { success: true, duplicate: true, eventId, eventType }
    };
  }

  const paymentEntity = payload?.payload?.payment?.entity || null;
  const refundEntity = payload?.payload?.refund?.entity || null;
  const orderEntity = payload?.payload?.order?.entity || null;

  const providerPaymentId = paymentEntity?.id || refundEntity?.payment_id || null;
  const providerOrderId = paymentEntity?.order_id || orderEntity?.id || null;

  await store.recordWebhookEvent({
    provider: 'razorpay',
    event_id: eventId,
    event_type: eventType,
    provider_payment_id: providerPaymentId,
    provider_order_id: providerOrderId,
    signature_valid: true,
    payload: { event: eventType, payment_id: providerPaymentId, order_id: providerOrderId },
    processed: false
  });

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const order = providerOrderId ? await store.findOrderByProviderId(providerOrderId) : null;
    const userId = order?.user_id || paymentEntity?.notes?.user_id || null;
    const plan = getPaidPlan(order?.plan_id || paymentEntity?.notes?.plan_id);
    if (userId && plan && providerPaymentId) {
      const existingTx = await store.findTransactionByProviderPaymentId(providerPaymentId);
      if (!existingTx || existingTx.status !== 'captured') {
        const { method, methodSummary } = extractSafeMethodSummary(paymentEntity || {});
        await grantEntitlementFromVerifiedPayment({
          store,
          userId,
          order,
          provider: 'razorpay',
          providerOrderId,
          providerPaymentId,
          plan,
          amountPaise: Number(paymentEntity?.amount || plan.amountPaise),
          currency: String(paymentEntity?.currency || 'INR').toUpperCase(),
          method,
          methodSummary,
          verifiedVia: 'webhook',
          mode: cfg.mode
        });
      }
    }
  } else if (eventType === 'payment.failed') {
    const order = providerOrderId ? await store.findOrderByProviderId(providerOrderId) : null;
    const userId = order?.user_id || paymentEntity?.notes?.user_id || null;
    if (order && order.status !== 'paid') {
      await store.updateOrder(order.id, {
        status: 'failed',
        failure_reason: paymentEntity?.error_description || 'Payment failed at gateway'
      });
    }
    if (userId && providerPaymentId) {
      await store.createOrUpdateTransaction({
        user_id: userId,
        order_id: order?.id || null,
        provider: 'razorpay',
        provider_order_id: providerOrderId,
        provider_payment_id: providerPaymentId,
        plan_id: order?.plan_id || paymentEntity?.notes?.plan_id || 'unknown',
        amount_paise: Number(paymentEntity?.amount || order?.amount_paise || 0),
        currency: 'INR',
        payment_method: paymentEntity?.method || 'unknown',
        method_summary: 'Payment Failed',
        status: 'failed',
        signature_verified: true,
        verified_via: 'webhook',
        mode: cfg.mode,
        error_code: paymentEntity?.error_code || 'GATEWAY_FAILED',
        error_description: paymentEntity?.error_description || 'Payment failed at gateway'
      });
    }
  } else if (eventType === 'refund.processed' || eventType === 'refund.created') {
    const targetPaymentId = refundEntity?.payment_id || providerPaymentId;
    const refundId = refundEntity?.id || `rfnd_wh_${Date.now()}`;
    const tx = targetPaymentId ? await store.findTransactionByProviderPaymentId(targetPaymentId) : null;
    if (tx) {
      const refundAmt = Number(refundEntity?.amount || tx.amount_paise);
      await applyRefundState(store, {
        userId: tx.user_id,
        tx,
        refundId,
        amountPaise: refundAmt,
        reason: refundEntity?.notes?.reason || 'Refund processed by Razorpay',
        status: eventType === 'refund.processed' ? 'processed' : 'pending'
      });
    }
  }

  await store.recordWebhookEvent({
    provider: 'razorpay',
    event_id: eventId,
    event_type: eventType,
    provider_payment_id: providerPaymentId,
    provider_order_id: providerOrderId,
    signature_valid: true,
    processed: true,
    processed_at: new Date().toISOString()
  });

  return {
    status: 200,
    body: { success: true, processed: true, eventId, eventType }
  };
}

export async function applyRefundState(store, { userId, tx, refundId, amountPaise, reason, status = 'processed' }) {
  const fullRefund = Number(amountPaise) >= Number(tx.amount_paise);
  const refundRecord = await store.createRefund({
    user_id: userId,
    transaction_id: tx.id || null,
    provider: tx.provider || 'razorpay',
    provider_payment_id: tx.provider_payment_id,
    provider_refund_id: refundId,
    amount_paise: amountPaise,
    currency: tx.currency || 'INR',
    reason: reason || 'Customer requested refund',
    status,
    revoked_entitlement: fullRefund
  });

  await store.createOrUpdateTransaction({
    ...tx,
    status: fullRefund ? 'refunded' : 'partially_refunded',
    refund_id: refundId,
    refund_amount_paise: amountPaise,
    refunded_at: new Date().toISOString()
  });

  if (fullRefund) {
    const currentSub = await store.getSubscription(userId);
    if (currentSub && currentSub.latest_payment_id === tx.provider_payment_id) {
      await store.upsertSubscription(userId, {
        ...currentSub,
        status: 'refunded',
        is_lifetime: false,
        auto_renew: false,
        expires_at: new Date().toISOString()
      });
    }
  }

  return refundRecord;
}

export async function handleRefundRequest({ user, body, deps = {} }) {
  const cfg = getPaymentConfig(deps.env);
  const store = getPaymentStore(deps);

  const paymentId = String(body?.paymentId || '').trim();
  const reason = String(body?.reason || 'User requested refund').slice(0, 200);
  if (!paymentId) {
    return { status: 400, body: { success: false, error: 'paymentId is required.' } };
  }

  const tx = await store.findTransactionByProviderPaymentId(paymentId);
  if (!tx) {
    return { status: 404, body: { success: false, errorCode: 'TRANSACTION_NOT_FOUND', error: 'Transaction not found.' } };
  }
  if (tx.user_id !== user.id) {
    return { status: 403, body: { success: false, errorCode: 'OWNERSHIP_MISMATCH', error: 'Unauthorized refund attempt.' } };
  }
  if (tx.status === 'refunded') {
    return { status: 409, body: { success: false, errorCode: 'ALREADY_REFUNDED', error: 'This payment has already been refunded.' } };
  }
  if (tx.status !== 'captured') {
    return { status: 400, body: { success: false, errorCode: 'NOT_REFUNDABLE', error: 'Only captured payments can be refunded.' } };
  }

  const refundAmountPaise = Number(body?.amountPaise) > 0 && Number(body.amountPaise) <= tx.amount_paise
    ? Number(body.amountPaise)
    : tx.amount_paise;

  if (!cfg.razorpayConfigured && typeof deps.razorpayRequest !== 'function') {
    return {
      status: 503,
      body: { success: false, errorCode: 'GATEWAY_NOT_CONFIGURED', error: 'Razorpay credentials missing on backend.' }
    };
  }

  const rzReq = deps.razorpayRequest || ((ep, opts) => razorpayApiRequest(ep, {
    ...opts,
    keyId: cfg.keyId,
    keySecret: cfg.keySecret,
    fetchFn: deps.fetch || fetch
  }));

  const rzRefund = await rzReq(`/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    body: {
      amount: refundAmountPaise,
      speed: 'normal',
      notes: { user_id: user.id, reason }
    }
  });

  const refundRecord = await applyRefundState(store, {
    userId: user.id,
    tx,
    refundId: rzRefund.id,
    amountPaise: Number(rzRefund.amount || refundAmountPaise),
    reason,
    status: rzRefund.status || 'processed'
  });

  const subscription = await resolveAndSyncEntitlement(store, user.id);
  return {
    status: 200,
    body: {
      success: true,
      refund: refundRecord,
      subscription
    }
  };
}

export async function handleCancelSubscription({ user, deps = {} }) {
  const store = getPaymentStore(deps);
  const sub = await store.getSubscription(user.id);
  if (!sub || sub.status !== 'active') {
    return {
      status: 400,
      body: { success: false, errorCode: 'NO_ACTIVE_SUBSCRIPTION', error: 'No active subscription found to cancel.' }
    };
  }
  if (sub.is_lifetime) {
    return {
      status: 400,
      body: { success: false, errorCode: 'LIFETIME_NOT_CANCELLABLE', error: 'Lifetime VIP Pass has no recurring billing to cancel.' }
    };
  }

  const updated = await store.upsertSubscription(user.id, {
    ...sub,
    status: 'cancelled',
    auto_renew: false,
    cancelled_at: new Date().toISOString()
  });

  const subscription = await resolveAndSyncEntitlement(store, user.id);
  return {
    status: 200,
    body: {
      success: true,
      message: 'Auto-renewal cancelled. Access remains active until period expiry.',
      rawStatus: updated.status,
      subscription
    }
  };
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function decodeJwtPayload(jws) {
  const parts = String(jws || '').split('.');
  if (parts.length < 2) return null;
  const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
}

export async function verifyGooglePlayDeveloperApi({ packageName, productId, purchaseToken, plan, serviceAccountJson, fetchFn = fetch }) {
  try {
    const sa = typeof serviceAccountJson === 'string' ? JSON.parse(serviceAccountJson) : serviceAccountJson;
    if (!sa?.client_email || !sa?.private_key) {
      return { valid: false, error: 'Invalid GOOGLE_PLAY_SERVICE_ACCOUNT_JSON format.' };
    }
    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = base64UrlEncode(JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600
    }));
    const unsigned = `${header}.${claims}`;
    const sig = base64UrlEncode(crypto.sign('RSA-SHA256', Buffer.from(unsigned), sa.private_key));
    const tokenResp = await fetchFn('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${unsigned}.${sig}`,
      signal: AbortSignal.timeout(8000)
    });
    const tokenData = await tokenResp.json();
    if (!tokenResp.ok || !tokenData.access_token) {
      return { valid: false, error: 'Failed to obtain Google Play OAuth token.' };
    }

    const endpoint = plan.billingType === 'one_time'
      ? `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`
      : `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;

    const gpResp = await fetchFn(endpoint, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(8000)
    });
    const gpData = await gpResp.json();
    if (!gpResp.ok) {
      return { valid: false, error: gpData?.error?.message || `Google Play API HTTP ${gpResp.status}` };
    }

    if (plan.billingType === 'one_time') {
      const valid = Number(gpData.purchaseState) === 0;
      return { valid, orderId: gpData.orderId || null, error: valid ? null : 'Google Play purchase not in purchased state.' };
    }
    const activeStates = new Set(['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD']);
    const valid = activeStates.has(gpData.subscriptionState);
    return { valid, orderId: gpData.latestOrderId || null, error: valid ? null : `Subscription state: ${gpData.subscriptionState}` };
  } catch (err) {
    return { valid: false, error: err.message || 'Google Play verification exception.' };
  }
}

export async function verifyAppleAppStoreServerApi({ bundleId, productId, transactionId, env = process.env, fetchFn = fetch }) {
  try {
    if (!transactionId) {
      return { valid: false, error: 'Apple StoreKit transactionId is required for App Store Server API verification.' };
    }
    const issuerId = String(env.APPLE_IAP_ISSUER_ID || '').trim();
    const keyId = String(env.APPLE_IAP_KEY_ID || '').trim();
    const privateKey = String(env.APPLE_IAP_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();

    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }));
    const claims = base64UrlEncode(JSON.stringify({
      iss: issuerId,
      iat: now,
      exp: now + 1800,
      aud: 'appstoreconnect-v1',
      bid: bundleId
    }));
    const unsigned = `${header}.${claims}`;
    const rawSig = crypto.sign('sha256', Buffer.from(unsigned), { key: privateKey, dsaEncoding: 'ieee-p1363' });
    const jwt = `${unsigned}.${base64UrlEncode(rawSig)}`;

    const host = String(env.PAYMENT_MODE || 'test').toLowerCase() === 'live'
      ? 'https://api.storekit.itunes.apple.com'
      : 'https://api.storekit-sandbox.itunes.apple.com';

    const resp = await fetchFn(`${host}/inApps/v1/transactions/${encodeURIComponent(transactionId)}`, {
      headers: { Authorization: `Bearer ${jwt}` },
      signal: AbortSignal.timeout(8000)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.signedTransactionInfo) {
      return { valid: false, error: data?.errorMessage || `App Store API HTTP ${resp.status}` };
    }
    const txPayload = decodeJwtPayload(data.signedTransactionInfo);
    if (!txPayload || txPayload.bundleId !== bundleId || (productId && txPayload.productId !== productId)) {
      return { valid: false, error: 'Apple transaction bundleId or productId mismatch.' };
    }
    if (txPayload.revocationDate) {
      return { valid: false, error: 'Apple transaction has been revoked/refunded.' };
    }
    return { valid: true, originalTransactionId: txPayload.originalTransactionId || null };
  } catch (err) {
    return { valid: false, error: err.message || 'Apple IAP verification exception.' };
  }
}

export async function handleVerifyNativePurchase({ user, body, deps = {} }) {
  const cfg = getPaymentConfig(deps.env);
  const store = getPaymentStore(deps);

  const platform = String(body?.platform || '').toLowerCase();
  const plan = getPaidPlan(body?.planId);
  if (!plan) {
    return { status: 400, body: { success: false, error: 'Invalid planId.' } };
  }

  if (platform === 'android') {
    const purchaseToken = String(body?.purchaseToken || '').trim();
    if (!purchaseToken) {
      return { status: 400, body: { success: false, error: 'Google Play purchaseToken is required.' } };
    }
    const existing = await store.findTransactionByProviderPaymentId(purchaseToken);
    if (existing && existing.status === 'captured') {
      if (existing.user_id !== user.id) {
        return { status: 403, body: { success: false, error: 'Purchase token belongs to another user.' } };
      }
      const subscription = await resolveAndSyncEntitlement(store, user.id);
      return { status: 200, body: { success: true, duplicate: true, transaction: existing, subscription } };
    }

    if (typeof deps.verifyGooglePlayToken !== 'function' && !cfg.googlePlayConfigured) {
      return {
        status: 503,
        body: {
          success: false,
          errorCode: 'GOOGLE_PLAY_NOT_CONFIGURED',
          error: 'Google Play Billing server verification requires GOOGLE_PLAY_SERVICE_ACCOUNT_JSON on backend.'
        }
      };
    }

    const gpResult = typeof deps.verifyGooglePlayToken === 'function'
      ? await deps.verifyGooglePlayToken({ packageName: cfg.androidPackageName, productId: plan.googleProductId, purchaseToken, plan })
      : await verifyGooglePlayDeveloperApi({
          packageName: cfg.androidPackageName,
          productId: plan.googleProductId,
          purchaseToken,
          plan,
          serviceAccountJson: (deps.env || process.env).GOOGLE_PLAY_SERVICE_ACCOUNT_JSON,
          fetchFn: deps.fetch || fetch
        });

    if (!gpResult?.valid) {
      return { status: 400, body: { success: false, errorCode: 'GOOGLE_PLAY_INVALID', error: gpResult?.error || 'Google Play verification failed.' } };
    }

    const res = await grantEntitlementFromVerifiedPayment({
      store,
      userId: user.id,
      order: null,
      provider: 'google_play',
      providerOrderId: gpResult.orderId || null,
      providerPaymentId: purchaseToken,
      plan,
      amountPaise: plan.amountPaise,
      currency: 'INR',
      method: 'google_play',
      methodSummary: 'Google Play Billing',
      verifiedVia: 'google_play_developer_api',
      mode: cfg.mode
    });
    return { status: 200, body: { success: true, verified: true, ...res } };
  }

  if (platform === 'ios') {
    const transactionId = String(body?.transactionId || '').trim();
    const receiptData = String(body?.receiptData || body?.signedTransactionInfo || '').trim();
    if (!transactionId && !receiptData) {
      return { status: 400, body: { success: false, error: 'Apple StoreKit transactionId or signed receipt is required.' } };
    }
    const paymentKey = transactionId || crypto.createHash('sha256').update(receiptData).digest('hex');
    const existing = await store.findTransactionByProviderPaymentId(paymentKey);
    if (existing && existing.status === 'captured') {
      if (existing.user_id !== user.id) {
        return { status: 403, body: { success: false, error: 'Apple transaction belongs to another user.' } };
      }
      const subscription = await resolveAndSyncEntitlement(store, user.id);
      return { status: 200, body: { success: true, duplicate: true, transaction: existing, subscription } };
    }

    if (typeof deps.verifyAppleTransaction !== 'function' && !cfg.appleIapConfigured) {
      return {
        status: 503,
        body: {
          success: false,
          errorCode: 'APPLE_IAP_NOT_CONFIGURED',
          error: 'Apple In-App Purchase verification requires APPLE_IAP_ISSUER_ID, APPLE_IAP_KEY_ID, and APPLE_IAP_PRIVATE_KEY.'
        }
      };
    }

    const appleResult = typeof deps.verifyAppleTransaction === 'function'
      ? await deps.verifyAppleTransaction({ bundleId: cfg.appleBundleId, productId: plan.appleProductId, transactionId, receiptData, plan })
      : await verifyAppleAppStoreServerApi({
          bundleId: cfg.appleBundleId,
          productId: plan.appleProductId,
          transactionId,
          env: deps.env || process.env,
          fetchFn: deps.fetch || fetch
        });

    if (!appleResult?.valid) {
      return { status: 400, body: { success: false, errorCode: 'APPLE_IAP_INVALID', error: appleResult?.error || 'Apple IAP verification failed.' } };
    }

    const res = await grantEntitlementFromVerifiedPayment({
      store,
      userId: user.id,
      order: null,
      provider: 'apple_iap',
      providerOrderId: appleResult.originalTransactionId || null,
      providerPaymentId: paymentKey,
      plan,
      amountPaise: plan.amountPaise,
      currency: 'INR',
      method: 'apple_iap',
      methodSummary: 'Apple App Store IAP',
      verifiedVia: 'apple_app_store_api',
      mode: cfg.mode
    });
    return { status: 200, body: { success: true, verified: true, ...res } };
  }

  return { status: 400, body: { success: false, error: 'Unsupported native platform. Use android or ios.' } };
}

export async function handleGetStatusAndPlans({ user, deps = {} }) {
  const cfg = getPaymentConfig(deps.env);
  const store = getPaymentStore(deps);
  const subscription = user ? await resolveAndSyncEntitlement(store, user.id) : null;

  return {
    status: 200,
    body: {
      success: true,
      mode: cfg.mode,
      liveAllowed: Boolean(cfg.allowLive && cfg.mode === 'live'),
      razorpayReady: cfg.razorpayConfigured,
      keyId: cfg.razorpayConfigured ? cfg.keyId : null,
      storageMode: store.kind,
      platforms: {
        web: { provider: 'razorpay', methods: ['upi', 'card', 'netbanking', 'wallet', 'emi'], ready: cfg.razorpayConfigured },
        android: { provider: 'google_play', packageName: cfg.androidPackageName, ready: cfg.googlePlayConfigured },
        ios: { provider: 'apple_iap', bundleId: cfg.appleBundleId, ready: cfg.appleIapConfigured }
      },
      plans: Object.values(PAYMENT_PLANS),
      subscription
    }
  };
}

export async function handleGetHistory({ user, deps = {} }) {
  const store = getPaymentStore(deps);
  const [transactions, refunds, subscription] = await Promise.all([
    store.listTransactions(user.id),
    store.listRefunds(user.id),
    resolveAndSyncEntitlement(store, user.id)
  ]);
  return {
    status: 200,
    body: {
      success: true,
      subscription,
      transactions,
      refunds
    }
  };
}
