/**
 * Vercel Serverless Function: /api/payments/:action
 * Handles: status, create-order, verify, record-failure, history, cancel, refund, verify-native
 */

import {
  applyCors,
  verifySupabaseUser,
  handleCreateOrder,
  handleVerifyPayment,
  handleRecordFailure,
  handleRefundRequest,
  handleCancelSubscription,
  handleVerifyNativePurchase,
  handleGetStatusAndPlans,
  handleGetHistory
} from '../lib/payments-core.js';

function resolveAction(req) {
  if (req.query?.action) return String(req.query.action).toLowerCase().trim();
  const urlPath = String(req.url || '').split('?')[0];
  const m = urlPath.match(/\/api\/payments\/([a-z0-9-]+)/i);
  if (m) return m[1].toLowerCase();
  const qIndex = String(req.url || '').indexOf('?');
  if (qIndex !== -1) {
    const params = new URLSearchParams(String(req.url).slice(qIndex + 1));
    if (params.get('action')) return params.get('action').toLowerCase().trim();
  }
  return 'status';
}

export default async function handler(req, res, deps = {}) {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const action = resolveAction(req);

  try {
    // Publicly inspectable plan catalog / readiness (no secrets, user entitlement returned only if authenticated)
    if (action === 'status') {
      if (req.method !== 'GET') {
        return res.status(405).json({ success: false, error: 'Use GET for /api/payments/status.' });
      }
      const user = await verifySupabaseUser(req, deps);
      const result = await handleGetStatusAndPlans({ user, deps });
      return res.status(result.status).json(result.body);
    }

    // All transactional routes strictly require a verified Supabase Auth JWT user
    const user = await verifySupabaseUser(req, deps);
    if (!user) {
      return res.status(401).json({
        success: false,
        requiresAuth: true,
        errorCode: 'AUTH_REQUIRED',
        error: 'Authentication required. Sign in to access payment operations.'
      });
    }

    if (action === 'history') {
      if (req.method !== 'GET') {
        return res.status(405).json({ success: false, error: 'Use GET for /api/payments/history.' });
      }
      const result = await handleGetHistory({ user, deps });
      return res.status(result.status).json(result.body);
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ success: false, error: `Method ${req.method} not allowed. Use POST.` });
    }

    const body = req.body || {};

    switch (action) {
      case 'create-order': {
        const result = await handleCreateOrder({ user, body, deps });
        return res.status(result.status).json(result.body);
      }
      case 'verify': {
        const result = await handleVerifyPayment({ user, body, deps });
        return res.status(result.status).json(result.body);
      }
      case 'record-failure': {
        const result = await handleRecordFailure({ user, body, deps });
        return res.status(result.status).json(result.body);
      }
      case 'cancel': {
        const result = await handleCancelSubscription({ user, deps });
        return res.status(result.status).json(result.body);
      }
      case 'refund': {
        const result = await handleRefundRequest({ user, body, deps });
        return res.status(result.status).json(result.body);
      }
      case 'verify-native': {
        const result = await handleVerifyNativePurchase({ user, body, deps });
        return res.status(result.status).json(result.body);
      }
      default:
        return res.status(404).json({ success: false, error: `Unknown payments endpoint: ${action}` });
    }
  } catch (err) {
    console.error(`[Payments API:${action}]`, err.message);
    return res.status(err.status || 500).json({
      success: false,
      errorCode: err.code || 'INTERNAL_PAYMENT_ERROR',
      error: err.message || 'Payment service error.'
    });
  }
}
