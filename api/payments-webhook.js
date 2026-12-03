/**
 * Vercel Serverless Function: /api/payments/webhook
 * Receives Razorpay asynchronous webhooks with raw body HMAC-SHA256 verification.
 */

import { applyCors, handleRazorpayWebhook } from '../lib/payments-core.js';

export const config = {
  api: {
    bodyParser: false
  }
};

async function readRawBody(req) {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (typeof req.body === 'string') return req.body;
  return await new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > 1024 * 1024) {
        reject(new Error('Webhook payload exceeds 1MB limit'));
        return;
      }
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export default async function handler(req, res, deps = {}) {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed. Use POST.' });
  }

  try {
    const rawBody = await readRawBody(req);
    const result = await handleRazorpayWebhook({
      rawBody,
      headers: req.headers || {},
      deps
    });
    return res.status(result.status).json(result.body);
  } catch (err) {
    console.error('[Razorpay Webhook]', err.message);
    return res.status(500).json({
      success: false,
      error: err.message || 'Webhook processing error.'
    });
  }
}
