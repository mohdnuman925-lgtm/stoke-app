/**
 * STOKE FITNESS APP — MULTI-PLATFORM CLIENT PAYMENT ORCHESTRATOR
 * Platforms:
 *  - Website (Desktop, iOS Safari/Chrome, Android Chrome, PWA): Razorpay Standard Checkout
 *  - Android App (Google Play TWA Digital Goods API / Android Native Bridge): Google Play Billing
 *  - iOS App (StoreKit Native Bridge / Capacitor iOS): Apple In-App Purchase (StoreKit)
 *
 * Security Rules:
 *  - ZERO secret keys in frontend code
 *  - NEVER unlocks premium on frontend checkout dismissal/callback without server /verify confirmation
 *  - Never collects or stores card numbers, CVV, or UPI PIN in app state/storage
 */
(function (global) {
  'use strict';

  const DEFAULT_PLANS = [
    {
      id: 'free',
      name: 'Free Plan',
      badge: 'INCLUDED',
      badgeColor: '#6B7280',
      billingType: 'free',
      amountPaise: 0,
      priceDisplay: '₹0',
      period: 'forever',
      subtext: 'Essential workouts, manual diary & GPS runs',
      durationDays: 0,
      isLifetime: false,
      perks: [
        'Manual Nutrition & Hydration Diary',
        'Core Gym & Home Workout Splits',
        'Basic GPS Run Tracking & Map History'
      ]
    },
    {
      id: 'pro_annual',
      name: 'Pro Athlete (Annual)',
      badge: 'SAVE 33%',
      badgeColor: '#237547',
      billingType: 'subscription',
      amountPaise: 79900,
      priceDisplay: '₹799',
      period: '/ year',
      subtext: 'Only ₹66/mo · Billed annually · UPI, Cards, NetBanking',
      durationDays: 365,
      isLifetime: false,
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
    {
      id: 'pro_monthly',
      name: 'Pro Athlete (Monthly)',
      badge: 'FLEXIBLE PASS',
      badgeColor: '#237547',
      billingType: 'subscription',
      amountPaise: 9900,
      priceDisplay: '₹99',
      period: '/ month',
      subtext: 'Billed monthly · UPI, Cards, NetBanking · Cancel anytime',
      durationDays: 30,
      isLifetime: false,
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
    {
      id: 'founder_lifetime',
      name: 'Founder Lifetime VIP Pass',
      badge: 'ONE-TIME PURCHASE',
      badgeColor: '#8B5CF6',
      billingType: 'one_time',
      amountPaise: 399900,
      priceDisplay: '₹3,999',
      period: 'one-time',
      subtext: 'Pay once · Permanent access · No renewals',
      durationDays: null,
      isLifetime: true,
      appleProductId: 'bond.stoke.app.founder.lifetime',
      googleProductId: 'stoke_founder_lifetime',
      perks: [
        'Permanent Lifetime Access to All Pro & Elite Features',
        'Zero Monthly or Annual Renewals Ever',
        'Exclusive Golden Founder Badge on Profile',
        'Early Access to Upcoming AI Kinematics & Wearables'
      ]
    }
  ];

  async function getAuthAccessToken() {
    try {
      if (typeof global.dbGetSession === 'function') {
        const session = await global.dbGetSession();
        if (session && session.access_token && session.access_token !== 'local-session-active') {
          return session.access_token;
        }
      }
      if (typeof global.getSupabaseClient === 'function') {
        const sb = global.getSupabaseClient();
        if (sb && sb.auth && typeof sb.auth.getSession === 'function') {
          const { data } = await sb.auth.getSession();
          if (data && data.session && data.session.access_token) {
            return data.session.access_token;
          }
        }
      }
    } catch {}
    return null;
  }

  async function apiRequest(url, options = {}) {
    const token = await getAuthAccessToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const resp = await fetch(url, {
      ...options,
      headers
    });
    const data = await resp.json().catch(() => ({}));
    return { ok: resp.ok, status: resp.status, data };
  }

  async function detectPaymentPlatform() {
    // 1. iOS Native App Store container (WKWebView / Capacitor iOS)
    if (
      (global.webkit && global.webkit.messageHandlers && global.webkit.messageHandlers.stokeIAP) ||
      (global.Capacitor && typeof global.Capacitor.getPlatform === 'function' && global.Capacitor.getPlatform() === 'ios' && global.Capacitor.isNativePlatform && global.Capacitor.isNativePlatform())
    ) {
      return {
        channel: 'ios_app',
        provider: 'apple_iap',
        label: 'Apple App Store In-App Purchase'
      };
    }

    // 2. Android Native Play Billing / TWA Digital Goods API
    if (global.AndroidBilling || (global.Capacitor && typeof global.Capacitor.getPlatform === 'function' && global.Capacitor.getPlatform() === 'android' && global.Capacitor.isNativePlatform && global.Capacitor.isNativePlatform())) {
      return {
        channel: 'android_play',
        provider: 'google_play',
        label: 'Google Play Billing'
      };
    }

    if (typeof global.getDigitalGoodsService === 'function') {
      try {
        const svc = await global.getDigitalGoodsService('https://play.google.com/billing');
        if (svc) {
          return {
            channel: 'android_play',
            provider: 'google_play',
            label: 'Google Play Billing (TWA)',
            digitalGoodsService: svc
          };
        }
      } catch {}
    }

    // 3. Website (Desktop / Mobile Safari / Android Chrome / Web PWA) -> Razorpay Standard Checkout
    return {
      channel: 'web',
      provider: 'razorpay',
      label: 'Razorpay India (UPI, Cards, NetBanking)'
    };
  }

  let _razorpayLoader = null;
  function loadRazorpaySdk() {
    if (typeof global.Razorpay === 'function') {
      return Promise.resolve(global.Razorpay);
    }
    if (_razorpayLoader) return _razorpayLoader;
    _razorpayLoader = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => {
        if (typeof global.Razorpay === 'function') {
          resolve(global.Razorpay);
        } else {
          reject(new Error('Razorpay Checkout SDK loaded but unavailable.'));
        }
      };
      script.onerror = () => {
        _razorpayLoader = null;
        reject(new Error('Failed to load Razorpay Checkout SDK. Check network connection.'));
      };
      document.head.appendChild(script);
    });
    return _razorpayLoader;
  }

  async function fetchStatusAndPlans() {
    const res = await apiRequest('/api/payments/status', { method: 'GET' });
    if (!res.ok) {
      return {
        success: false,
        plans: DEFAULT_PLANS,
        mode: 'test',
        razorpayReady: false,
        subscription: null,
        error: res.data?.error || 'Could not load payment status.'
      };
    }
    return res.data;
  }

  async function fetchHistory() {
    const res = await apiRequest('/api/payments/history', { method: 'GET' });
    if (!res.ok) {
      return {
        success: false,
        transactions: [],
        refunds: [],
        subscription: null,
        requiresAuth: Boolean(res.data?.requiresAuth),
        error: res.data?.error || 'Unable to load transaction history.'
      };
    }
    return res.data;
  }

  async function handleGooglePlayPurchase({ plan, digitalGoodsService }) {
    const sku = plan.googleProductId;
    if (!sku) throw new Error('Google Play SKU not configured for this plan.');

    let purchaseToken = null;
    if (global.AndroidBilling && typeof global.AndroidBilling.purchase === 'function') {
      const nativeRes = await global.AndroidBilling.purchase(sku);
      purchaseToken = nativeRes?.purchaseToken;
    } else if (digitalGoodsService && typeof global.PaymentRequest === 'function') {
      const details = await digitalGoodsService.getDetails([sku]);
      if (!details || !details.length) {
        throw new Error('Play Store SKU unavailable in this build.');
      }
      const req = new global.PaymentRequest(
        [{ supportedMethods: 'https://play.google.com/billing', data: { sku } }],
        { total: { label: plan.name, amount: { currency: 'INR', value: (plan.amountPaise / 100).toFixed(2) } } }
      );
      const paymentResponse = await req.show();
      purchaseToken = paymentResponse?.details?.purchaseToken;
      await paymentResponse.complete(purchaseToken ? 'success' : 'fail');
    }

    if (!purchaseToken) {
      throw new Error('Google Play Billing returned no purchase token.');
    }

    const verifyRes = await apiRequest('/api/payments/verify-native', {
      method: 'POST',
      body: JSON.stringify({
        platform: 'android',
        planId: plan.id,
        purchaseToken
      })
    });
    if (!verifyRes.ok || !verifyRes.data?.success) {
      throw new Error(verifyRes.data?.error || 'Google Play purchase verification failed.');
    }
    return verifyRes.data;
  }

  async function handleAppleIapPurchase({ plan }) {
    const sku = plan.appleProductId;
    if (!sku) throw new Error('Apple IAP Product ID not configured for this plan.');

    const nativeHandler = global.webkit?.messageHandlers?.stokeIAP;
    if (!nativeHandler) {
      throw new Error('Apple StoreKit bridge unavailable.');
    }

    const receiptResult = await new Promise((resolve, reject) => {
      const callbackId = 'stoke_iap_cb_' + Date.now();
      const timeout = setTimeout(() => {
        delete global[callbackId];
        reject(new Error('Apple StoreKit purchase timed out.'));
      }, 120000);
      global[callbackId] = (payload) => {
        clearTimeout(timeout);
        delete global[callbackId];
        if (payload && payload.error) reject(new Error(payload.error));
        else resolve(payload);
      };
      nativeHandler.postMessage({ action: 'purchase', productId: sku, callbackId });
    });

    const verifyRes = await apiRequest('/api/payments/verify-native', {
      method: 'POST',
      body: JSON.stringify({
        platform: 'ios',
        planId: plan.id,
        transactionId: receiptResult?.transactionId,
        receiptData: receiptResult?.receiptData || receiptResult?.signedTransactionInfo
      })
    });
    if (!verifyRes.ok || !verifyRes.data?.success) {
      throw new Error(verifyRes.data?.error || 'Apple IAP verification failed.');
    }
    return verifyRes.data;
  }

  async function startCheckout({ planId, idempotencyKey, profile = {}, onStatusChange, onSuccess, onFailure, onCancel }) {
    if (!planId || planId === 'free') {
      const err = new Error('Free Plan requires no payment.');
      if (onFailure) onFailure({ code: 'INVALID_PLAN', message: err.message });
      return { success: false, error: err.message };
    }

    const notify = (state, msg) => {
      if (typeof onStatusChange === 'function') onStatusChange(state, msg);
    };

    try {
      const platform = await detectPaymentPlatform();
      notify('creating_order', 'Connecting securely to payment server...');

      // Android Google Play Billing
      if (platform.channel === 'android_play') {
        const statusData = await fetchStatusAndPlans();
        const plan = (statusData.plans || DEFAULT_PLANS).find(p => p.id === planId);
        const result = await handleGooglePlayPurchase({ plan, digitalGoodsService: platform.digitalGoodsService });
        if (onSuccess) onSuccess(result);
        return result;
      }

      // iOS Apple In-App Purchase
      if (platform.channel === 'ios_app') {
        const statusData = await fetchStatusAndPlans();
        const plan = (statusData.plans || DEFAULT_PLANS).find(p => p.id === planId);
        const result = await handleAppleIapPurchase({ plan });
        if (onSuccess) onSuccess(result);
        return result;
      }

      // Website -> Razorpay Standard Checkout (UPI, Debit/Credit Cards, NetBanking, Wallets)
      const idemKey = idempotencyKey || `${planId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const orderRes = await apiRequest('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({ planId, idempotencyKey: idemKey })
      });

      if (!orderRes.ok || !orderRes.data?.success) {
        const errPayload = {
          code: orderRes.data?.errorCode || `HTTP_${orderRes.status}`,
          message: orderRes.data?.error || 'Unable to create payment order on server.',
          requiresAuth: Boolean(orderRes.data?.requiresAuth)
        };
        if (onFailure) onFailure(errPayload);
        return { success: false, ...errPayload };
      }

      const { keyId, order, prefill, mode } = orderRes.data;
      notify('loading_sdk', 'Opening Razorpay secure checkout...');
      const RazorpayCtor = await loadRazorpaySdk();

      return await new Promise((resolve) => {
        let settled = false;
        const rzp = new RazorpayCtor({
          key: keyId,
          amount: order.amountPaise,
          currency: order.currency || 'INR',
          name: 'STOKE Fitness',
          description: `${order.planName}${mode === 'test' ? ' (Test Mode)' : ''}`,
          order_id: order.providerOrderId,
          prefill: {
            name: prefill?.name || profile?.name || 'Athlete',
            email: prefill?.email || profile?.email || '',
            contact: prefill?.contact || profile?.phone || ''
          },
          notes: {
            plan_id: order.planId,
            mode: mode || 'test'
          },
          theme: {
            color: '#237547'
          },
          config: {
            display: {
              blocks: {
                upi: {
                  name: 'Pay via UPI (GPay, PhonePe, Paytm)',
                  instruments: [{ method: 'upi' }]
                },
                cards: {
                  name: 'Debit / Credit Cards',
                  instruments: [{ method: 'card' }]
                },
                banks: {
                  name: 'NetBanking & Wallets',
                  instruments: [{ method: 'netbanking' }, { method: 'wallet' }]
                }
              },
              sequence: ['block.upi', 'block.cards', 'block.banks'],
              preferences: { show_default_blocks: true }
            }
          },
          handler: async function (rzResponse) {
            settled = true;
            notify('verifying', 'Verifying payment signature with server & Razorpay...');
            try {
              const verifyRes = await apiRequest('/api/payments/verify', {
                method: 'POST',
                body: JSON.stringify({
                  razorpay_order_id: rzResponse.razorpay_order_id,
                  razorpay_payment_id: rzResponse.razorpay_payment_id,
                  razorpay_signature: rzResponse.razorpay_signature
                })
              });

              if (!verifyRes.ok || !verifyRes.data?.success) {
                const failData = {
                  code: verifyRes.data?.errorCode || 'VERIFICATION_FAILED',
                  message: verifyRes.data?.error || 'Server payment verification failed. Premium not activated.',
                  orderId: order.providerOrderId,
                  paymentId: rzResponse.razorpay_payment_id
                };
                if (onFailure) onFailure(failData);
                resolve({ success: false, ...failData });
                return;
              }

              if (onSuccess) onSuccess(verifyRes.data);
              resolve(verifyRes.data);
            } catch (vErr) {
              const errObj = {
                code: 'VERIFY_NETWORK_ERROR',
                message: vErr.message || 'Network error while verifying payment.',
                orderId: order.providerOrderId
              };
              if (onFailure) onFailure(errObj);
              resolve({ success: false, ...errObj });
            }
          },
          modal: {
            ondismiss: async function () {
              if (settled) return;
              settled = true;
              notify('cancelled', 'Checkout cancelled by user.');
              await apiRequest('/api/payments/record-failure', {
                method: 'POST',
                body: JSON.stringify({
                  razorpay_order_id: order.providerOrderId,
                  planId: order.planId,
                  cancelled: true,
                  code: 'CHECKOUT_DISMISSED',
                  description: 'Checkout closed before payment completion.'
                })
              }).catch(() => {});
              const cancelInfo = { cancelled: true, orderId: order.providerOrderId, planId: order.planId };
              if (onCancel) onCancel(cancelInfo);
              resolve({ success: false, ...cancelInfo });
            }
          }
        });

        rzp.on('payment.failed', async function (failResp) {
          if (settled) return;
          settled = true;
          const errMeta = failResp?.error || {};
          await apiRequest('/api/payments/record-failure', {
            method: 'POST',
            body: JSON.stringify({
              razorpay_order_id: errMeta.metadata?.order_id || order.providerOrderId,
              razorpay_payment_id: errMeta.metadata?.payment_id || null,
              planId: order.planId,
              cancelled: false,
              code: errMeta.code || 'RAZORPAY_PAYMENT_FAILED',
              description: errMeta.description || 'Payment failed at gateway.'
            })
          }).catch(() => {});

          const failPayload = {
            code: errMeta.code || 'PAYMENT_FAILED',
            message: errMeta.description || 'Payment could not be completed. No charge was applied.',
            reason: errMeta.reason || null,
            orderId: order.providerOrderId,
            paymentId: errMeta.metadata?.payment_id || null
          };
          if (onFailure) onFailure(failPayload);
          resolve({ success: false, ...failPayload });
        });

        rzp.open();
      });
    } catch (err) {
      const failPayload = {
        code: 'PAYMENT_CLIENT_ERROR',
        message: err.message || 'Payment initiation failed.'
      };
      if (onFailure) onFailure(failPayload);
      return { success: false, ...failPayload };
    }
  }

  async function cancelSubscription() {
    const res = await apiRequest('/api/payments/cancel', { method: 'POST', body: JSON.stringify({}) });
    if (!res.ok || !res.data?.success) {
      throw new Error(res.data?.error || 'Failed to cancel subscription.');
    }
    return res.data;
  }

  async function requestRefund({ paymentId, reason }) {
    const res = await apiRequest('/api/payments/refund', {
      method: 'POST',
      body: JSON.stringify({ paymentId, reason })
    });
    if (!res.ok || !res.data?.success) {
      throw new Error(res.data?.error || 'Refund request could not be completed.');
    }
    return res.data;
  }

  global.StokePayments = {
    DEFAULT_PLANS,
    detectPaymentPlatform,
    fetchStatusAndPlans,
    fetchHistory,
    loadRazorpaySdk,
    startCheckout,
    cancelSubscription,
    requestRefund
  };
})(typeof window !== 'undefined' ? window : globalThis);
