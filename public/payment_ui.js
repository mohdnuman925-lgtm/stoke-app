/**
 * STOKE FITNESS APP — SECURE MEMBERSHIP, CHECKOUT & BILLING HISTORY UI
 * Renders using precompiled React.createElement (no JSX build step required).
 * Enforces server-verified state only; never trusts client-side unlocks.
 */
(function (global) {
  'use strict';

  function e(type, props) {
    var ReactLib = global.React;
    var children = Array.prototype.slice.call(arguments, 2);
    return ReactLib.createElement.apply(ReactLib, [type, props].concat(children));
  }

  function applyServerSubscriptionToProfile(prevProfile, sub) {
    var base = prevProfile && typeof prevProfile === 'object' ? { ...prevProfile } : {};
    if (!sub || !sub.isPro) {
      return {
        ...base,
        isPro: false,
        subscriptionTier: 'free',
        subscriptionName: 'Free Plan',
        subscriptionStatus: (sub && sub.status) || 'inactive',
        subscriptionProvider: (sub && sub.provider) || null,
        subscriptionExpiresAt: (sub && sub.expiresAt) || null,
        subscriptionRenewsAt: null,
        lifetimeAccess: false,
        autoPayEnabled: false,
        latestPaymentId: null,
        canRefundLatest: false
      };
    }

    var expDisplay = sub.renewsAtDisplay ||
      (sub.isLifetime ? 'Lifetime VIP' : (sub.expiresAt ? formatDateShort(sub.expiresAt) : 'Active'));

    return {
      ...base,
      isPro: true,
      subscriptionTier: sub.planId || 'pro_monthly',
      subscriptionName: sub.planName || 'Pro Athlete',
      subscriptionStatus: sub.status || 'active',
      subscriptionProvider: sub.provider || 'razorpay',
      subscriptionExpiresAt: sub.expiresAt || null,
      subscriptionRenewsAt: expDisplay,
      lifetimeAccess: Boolean(sub.isLifetime),
      autoPayEnabled: Boolean(sub.autoRenew),
      latestPaymentId: sub.latestPaymentId || null,
      canRefundLatest: Boolean(sub.canRefundLatest)
    };
  }

  function syncProfileSubscription(setProfile, sub) {
    if (typeof setProfile !== 'function') return;
    setProfile(function (prev) {
      var next = applyServerSubscriptionToProfile(prev, sub);
      try {
        if (typeof global.localStorage !== 'undefined' && global.localStorage.getItem('stoke_authed') === 'true') {
          global.localStorage.setItem('stoke_profile', JSON.stringify(next));
        }
      } catch {}
      return next;
    });
  }

  function formatInrFromPaise(amountPaise) {
    var num = Number(amountPaise || 0) / 100;
    if (!isFinite(num) || num <= 0) return '₹0';
    return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: num % 1 === 0 ? 0 : 2 });
  }

  function formatDateShort(isoStr) {
    if (!isoStr) return '—';
    try {
      var d = new Date(isoStr);
      if (isNaN(d.getTime())) return String(isoStr);
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return String(isoStr);
    }
  }

  function formatDateTime(isoStr) {
    if (!isoStr) return '—';
    try {
      var d = new Date(isoStr);
      if (isNaN(d.getTime())) return String(isoStr);
      return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return String(isoStr);
    }
  }

  function getStatusStyle(status) {
    switch (String(status || '').toLowerCase()) {
      case 'captured':
      case 'active':
      case 'processed':
        return { bg: 'rgba(35, 117, 71, 0.16)', border: 'rgba(35, 117, 71, 0.4)', color: '#237547' };
      case 'cancelled':
        return { bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.4)', color: '#F59E0B' };
      case 'refunded':
        return { bg: 'rgba(139, 92, 246, 0.16)', border: 'rgba(139, 92, 246, 0.4)', color: '#8B5CF6' };
      case 'failed':
      case 'expired':
        return { bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.4)', color: '#EF4444' };
      default:
        return { bg: 'rgba(107, 114, 128, 0.15)', border: 'rgba(107, 114, 128, 0.35)', color: '#9CA3AF' };
    }
  }

  function StokeMembershipModal(props) {
    var ReactLib = global.React;
    var useState = ReactLib.useState;
    var useEffect = ReactLib.useEffect;

    var profile = props.profile || {};
    var setProfile = props.setProfile;
    var currentUser = props.currentUser;
    var triggerToast = props.triggerToast || function () {};
    var onClose = props.onClose || function () {};

    var payApi = global.StokePayments || null;
    var initialPlans = (payApi && payApi.DEFAULT_PLANS) || [];

    var _tab = useState('plans'); // 'plans' | 'history'
    var activeTab = _tab[0];
    var setActiveTab = _tab[1];

    var _flow = useState('idle'); // 'idle' | 'processing' | 'success' | 'failure' | 'cancelled'
    var flowState = _flow[0];
    var setFlowState = _flow[1];

    var _statusMsg = useState('');
    var statusMsg = _statusMsg[0];
    var setStatusMsg = _statusMsg[1];

    var _selectedPlan = useState(
      props.initialPlanId && props.initialPlanId !== 'free'
        ? props.initialPlanId
        : (profile.subscriptionTier && profile.subscriptionTier !== 'free' ? profile.subscriptionTier : 'pro_annual')
    );
    var selectedPlanId = _selectedPlan[0];
    var setSelectedPlanId = _selectedPlan[1];

    var _plans = useState(initialPlans);
    var plans = _plans[0];
    var setPlans = _plans[1];

    var _serverStatus = useState(null);
    var serverStatus = _serverStatus[0];
    var setServerStatus = _serverStatus[1];

    var _subStatus = useState(null);
    var subStatus = _subStatus[0];
    var setSubStatus = _subStatus[1];

    var _platform = useState({ channel: 'web', provider: 'razorpay', label: 'Razorpay India (UPI, Cards, NetBanking)' });
    var platform = _platform[0];
    var setPlatform = _platform[1];

    var _loadingStatus = useState(true);
    var loadingStatus = _loadingStatus[0];
    var setLoadingStatus = _loadingStatus[1];

    var _receipt = useState(null);
    var receiptData = _receipt[0];
    var setReceiptData = _receipt[1];

    var _failureInfo = useState(null);
    var failureInfo = _failureInfo[0];
    var setFailureInfo = _failureInfo[1];

    var _history = useState({ loading: false, transactions: [], refunds: [], error: null, requiresAuth: false });
    var historyState = _history[0];
    var setHistoryState = _history[1];

    var _refundTarget = useState(null);
    var refundTarget = _refundTarget[0];
    var setRefundTarget = _refundTarget[1];

    var _refundReason = useState('Customer requested refund');
    var refundReason = _refundReason[0];
    var setRefundReason = _refundReason[1];

    var _actionBusy = useState(false);
    var actionBusy = _actionBusy[0];
    var setActionBusy = _actionBusy[1];

    function refreshServerStatus() {
      if (!payApi) {
        setLoadingStatus(false);
        return;
      }
      setLoadingStatus(true);
      Promise.all([
        payApi.detectPaymentPlatform().catch(function () { return { channel: 'web', provider: 'razorpay', label: 'Razorpay India' }; }),
        payApi.fetchStatusAndPlans()
      ]).then(function (results) {
        var plat = results[0];
        var st = results[1];
        setPlatform(plat);
        setServerStatus(st);
        if (Array.isArray(st.plans) && st.plans.length > 0) {
          setPlans(st.plans);
        }
        if (st.success) {
          setSubStatus(st.subscription || null);
          syncProfileSubscription(setProfile, st.subscription || null);
        }
      }).finally(function () {
        setLoadingStatus(false);
      });
    }

    function refreshHistory() {
      if (!payApi) return;
      setHistoryState(function (prev) { return { ...prev, loading: true, error: null }; });
      payApi.fetchHistory().then(function (res) {
        setHistoryState({
          loading: false,
          transactions: Array.isArray(res.transactions) ? res.transactions : [],
          refunds: Array.isArray(res.refunds) ? res.refunds : [],
          error: res.success ? null : (res.error || 'Could not load transaction history.'),
          requiresAuth: Boolean(res.requiresAuth)
        });
        if (res.success && res.subscription !== undefined) {
          setSubStatus(res.subscription || null);
          syncProfileSubscription(setProfile, res.subscription || null);
        }
      }).catch(function (err) {
        setHistoryState({
          loading: false,
          transactions: [],
          refunds: [],
          error: err.message || 'Network error loading history.',
          requiresAuth: false
        });
      });
    }

    useEffect(function () {
      refreshServerStatus();
    }, [currentUser && currentUser.id]);

    useEffect(function () {
      if (activeTab === 'history') {
        refreshHistory();
      }
    }, [activeTab]);

    var selectedPlan = plans.find(function (p) { return p.id === selectedPlanId; }) || plans[1] || plans[0];
    var isCurrentlyPro = Boolean((subStatus && subStatus.isPro) || (!subStatus && profile.isPro));
    var effectiveSub = subStatus || {
      isPro: Boolean(profile.isPro),
      planId: profile.subscriptionTier || 'free',
      planName: profile.subscriptionName || 'Free Plan',
      status: profile.subscriptionStatus || 'inactive',
      provider: profile.subscriptionProvider || null,
      expiresAt: profile.subscriptionExpiresAt || null,
      renewsAtDisplay: profile.subscriptionRenewsAt || null,
      isLifetime: Boolean(profile.lifetimeAccess),
      autoRenew: Boolean(profile.autoPayEnabled),
      latestPaymentId: profile.latestPaymentId || null,
      canRefundLatest: Boolean(profile.canRefundLatest)
    };

    function handleStartCheckout(planToBuy) {
      var targetPlan = planToBuy || selectedPlan;
      if (!targetPlan || targetPlan.id === 'free') {
        triggerToast('You are viewing the included Free Plan.');
        return;
      }
      if (!payApi) {
        setFailureInfo({ code: 'CLIENT_MISSING', message: 'Payment client module not loaded.' });
        setFlowState('failure');
        return;
      }

      setFailureInfo(null);
      setReceiptData(null);
      setFlowState('processing');
      setStatusMsg('Creating secure order on STOKE backend...');

      var idempotencyKey = 'chk_' + targetPlan.id + '_' + Date.now();
      payApi.startCheckout({
        planId: targetPlan.id,
        idempotencyKey: idempotencyKey,
        profile: {
          name: profile.name,
          email: (currentUser && currentUser.email) || '',
          contact: (currentUser && currentUser.phone) || ''
        },
        onStatusChange: function (_stage, msg) {
          if (msg) setStatusMsg(msg);
        },
        onSuccess: function (res) {
          var sub = res.subscription || null;
          setSubStatus(sub);
          syncProfileSubscription(setProfile, sub);
          setReceiptData(res);
          setFlowState('success');
          triggerToast('Verified! ' + ((sub && sub.planName) || targetPlan.name) + ' unlocked.');
        },
        onCancel: function (cancelInfo) {
          setFailureInfo({
            code: 'CHECKOUT_CANCELLED',
            message: 'Checkout was closed before payment completion. No charge was applied and Pro was not activated.',
            orderId: cancelInfo && cancelInfo.orderId
          });
          setFlowState('cancelled');
        },
        onFailure: function (err) {
          setFailureInfo({
            code: (err && err.code) || 'PAYMENT_FAILED',
            message: (err && err.message) || 'Payment could not be verified.',
            orderId: err && err.orderId,
            paymentId: err && err.paymentId,
            requiresAuth: Boolean(err && err.requiresAuth)
          });
          setFlowState('failure');
        }
      });
    }

    function handleCancelSubscription() {
      if (!payApi) return;
      if (!global.confirm('Cancel auto-renewal for your subscription? Your Pro access remains active until ' + (effectiveSub.renewsAtDisplay || 'period expiry') + '.')) {
        return;
      }
      setActionBusy(true);
      payApi.cancelSubscription().then(function (res) {
        if (res.subscription) {
          setSubStatus(res.subscription);
          syncProfileSubscription(setProfile, res.subscription);
        }
        triggerToast('Auto-renewal cancelled. Access continues until period expiry.');
      }).catch(function (err) {
        triggerToast(err.message || 'Could not cancel subscription.');
      }).finally(function () {
        setActionBusy(false);
      });
    }

    function handleConfirmRefund() {
      if (!payApi || !refundTarget) return;
      var pid = refundTarget.provider_payment_id || refundTarget;
      setActionBusy(true);
      payApi.requestRefund({
        paymentId: pid,
        reason: refundReason || 'Customer requested refund'
      }).then(function (res) {
        setRefundTarget(null);
        if (res.subscription !== undefined) {
          setSubStatus(res.subscription || null);
          syncProfileSubscription(setProfile, res.subscription || null);
        }
        triggerToast('Refund processed and premium access revoked.');
        refreshHistory();
      }).catch(function (err) {
        triggerToast(err.message || 'Refund failed.');
      }).finally(function () {
        setActionBusy(false);
      });
    }

    function getPayCtaLabel(plan) {
      if (!plan || plan.id === 'free') return 'Free Plan Included';
      if (platform.channel === 'android_play') return 'Pay ' + plan.priceDisplay + ' via Google Play';
      if (platform.channel === 'ios_app') return 'Pay ' + plan.priceDisplay + ' via App Store IAP';
      return 'Pay ' + plan.priceDisplay + ' · UPI / Card / NetBanking';
    }

    // ─── RENDER PROCESSING SCREEN ───
    if (flowState === 'processing') {
      return e('div', { id: 'stoke-pay-processing', style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '24px 12px', textAlign: 'center' } },
        e('div', { style: { width: 48, height: 48, borderRadius: '50%', border: '3px solid rgba(35,117,71,0.2)', borderTopColor: '#237547', animation: 'spin3 0.8s linear infinite' } }),
        e('h3', { style: { margin: 0, fontSize: 18, fontWeight: 900, color: 'var(--text-primary)' } }, 'Secure Payment Verification'),
        e('p', { style: { margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 } }, statusMsg || 'Communicating securely with payment server...'),
        e('div', { style: { fontSize: 11, color: '#237547', background: 'rgba(35,117,71,0.1)', border: '1px solid rgba(35,117,71,0.25)', borderRadius: 10, padding: '8px 12px' } },
          'Premium features unlock strictly after cryptographic signature & provider confirmation.'
        )
      );
    }

    // ─── RENDER PAYMENT SUCCESS SCREEN ───
    if (flowState === 'success') {
      var tx = (receiptData && receiptData.transaction) || {};
      var verifiedSub = (receiptData && receiptData.subscription) || effectiveSub;
      return e('div', { id: 'stoke-pay-success', style: { display: 'flex', flexDirection: 'column', gap: 14, padding: '8px 0' } },
        e('div', { style: { textAlign: 'center', padding: '18px 14px', borderRadius: 18, background: 'rgba(35, 117, 71, 0.12)', border: '1.5px solid rgba(35, 117, 71, 0.45)' } },
          e('div', { style: { fontSize: 42, marginBottom: 6 } }, '👑'),
          e('div', { style: { fontSize: 10, fontWeight: 900, letterSpacing: 1.2, color: '#237547', textTransform: 'uppercase' } }, 'SERVER VERIFIED · PAYMENT CONFIRMED'),
          e('h3', { style: { margin: '6px 0 4px', fontSize: 20, fontWeight: 900, color: 'var(--text-primary)' } }, verifiedSub.planName || 'STOKE Pro Active'),
          e('div', { style: { fontSize: 12.5, color: 'var(--text-secondary)' } },
            verifiedSub.isLifetime ? 'Permanent Lifetime VIP Access unlocked' : ('Active until ' + (verifiedSub.renewsAtDisplay || formatDateShort(verifiedSub.expiresAt)))
          )
        ),
        e('div', { style: { background: 'var(--surface-secondary)', border: '1px solid var(--border-divider)', borderRadius: 14, padding: '14px', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 } },
          e('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            e('span', { style: { color: 'var(--text-secondary)' } }, 'Amount Paid'),
            e('strong', { style: { color: 'var(--text-primary)' } }, formatInrFromPaise(tx.amount_paise || 0))
          ),
          e('div', { style: { display: 'flex', justifyContent: 'space-between' } },
            e('span', { style: { color: 'var(--text-secondary)' } }, 'Payment Method'),
            e('strong', { style: { color: 'var(--text-primary)' } }, tx.method_summary || platform.provider)
          ),
          e('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 8 } },
            e('span', { style: { color: 'var(--text-secondary)' } }, 'Payment ID'),
            e('code', { style: { color: '#237547', fontSize: 11, wordBreak: 'break-all', textAlign: 'right' } }, tx.provider_payment_id || '—')
          ),
          tx.provider_order_id && e('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 8 } },
            e('span', { style: { color: 'var(--text-secondary)' } }, 'Order ID'),
            e('code', { style: { color: 'var(--text-secondary)', fontSize: 11, wordBreak: 'break-all', textAlign: 'right' } }, tx.provider_order_id)
          )
        ),
        e('button', {
          onClick: onClose,
          className: 's3-primary-btn mat-ripple'
        }, 'Continue to STOKE Pro'),
        e('button', {
          onClick: function () { setFlowState('idle'); setActiveTab('history'); },
          className: 's3-ghost-btn',
          style: { padding: '12px 0', fontSize: 13, fontWeight: 700 }
        }, 'View Receipt in Transaction History')
      );
    }

    // ─── RENDER FAILURE / CANCELLED SCREEN ───
    if (flowState === 'failure' || flowState === 'cancelled') {
      var isCancel = flowState === 'cancelled';
      var accent = isCancel ? '#F59E0B' : '#EF4444';
      var bgTint = isCancel ? 'rgba(245, 158, 11, 0.1)' : 'rgba(239, 68, 68, 0.1)';
      var borderTint = isCancel ? 'rgba(245, 158, 11, 0.4)' : 'rgba(239, 68, 68, 0.4)';

      return e('div', { id: isCancel ? 'stoke-pay-cancelled' : 'stoke-pay-failure', style: { display: 'flex', flexDirection: 'column', gap: 14, padding: '8px 0' } },
        e('div', { style: { textAlign: 'center', padding: '18px 14px', borderRadius: 18, background: bgTint, border: '1.5px solid ' + borderTint } },
          e('div', { style: { fontSize: 38, marginBottom: 6 } }, isCancel ? '⏸️' : '⚠️'),
          e('div', { style: { fontSize: 10, fontWeight: 900, letterSpacing: 1.2, color: accent, textTransform: 'uppercase' } }, (failureInfo && failureInfo.code) || (isCancel ? 'CANCELLED' : 'PAYMENT FAILED')),
          e('h3', { style: { margin: '6px 0 6px', fontSize: 19, fontWeight: 900, color: 'var(--text-primary)' } }, isCancel ? 'Checkout Cancelled' : 'Payment Not Completed'),
          e('p', { style: { margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 } }, (failureInfo && failureInfo.message) || 'Payment could not be completed.'),
          e('div', { style: { marginTop: 10, fontSize: 11, fontWeight: 700, color: accent } }, 'No charge applied · Premium features remain locked until confirmed.')
        ),
        failureInfo && (failureInfo.orderId || failureInfo.paymentId) && e('div', { style: { background: 'var(--surface-secondary)', border: '1px solid var(--border-divider)', borderRadius: 12, padding: '10px 12px', fontSize: 11, color: 'var(--text-secondary)' } },
          failureInfo.orderId && e('div', null, 'Reference Order: ', e('code', null, failureInfo.orderId)),
          failureInfo.paymentId && e('div', null, 'Reference Payment: ', e('code', null, failureInfo.paymentId))
        ),
        e('div', { style: { display: 'flex', gap: 10 } },
          e('button', {
            onClick: function () { setFlowState('idle'); },
            className: 's3-ghost-btn',
            style: { flex: 1, padding: '12px 0', fontSize: 13, fontWeight: 700 }
          }, 'Back to Plans'),
          e('button', {
            onClick: function () { handleStartCheckout(selectedPlan); },
            className: 's3-primary-btn mat-ripple',
            style: { flex: 1, padding: '12px 0' }
          }, 'Try Again')
        )
      );
    }

    // ─── MAIN TABS (MEMBERSHIP & PLANS / TRANSACTIONS & REFUNDS) ───
    return e('div', { id: 'stoke-membership-modal', style: { display: 'flex', flexDirection: 'column', gap: 14, padding: '2px 0' } },
      // Environment & Channel Strip
      e('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '8px 12px', borderRadius: 12, background: 'var(--surface-secondary)', border: '1px solid var(--border-divider)', fontSize: 11 } },
        e('span', { style: { fontWeight: 800, color: 'var(--text-primary)' } }, platform.label),
        e('span', {
          style: {
            fontSize: 9.5,
            fontWeight: 900,
            padding: '2px 8px',
            borderRadius: 999,
            background: (serverStatus && serverStatus.mode === 'live') ? 'rgba(35,117,71,0.2)' : 'rgba(245,158,11,0.18)',
            color: (serverStatus && serverStatus.mode === 'live') ? '#237547' : '#F59E0B',
            border: '1px solid ' + ((serverStatus && serverStatus.mode === 'live') ? 'rgba(35,117,71,0.4)' : 'rgba(245,158,11,0.4)')
          }
        }, (serverStatus && serverStatus.mode === 'live') ? 'LIVE BILLING' : 'SANDBOX / TEST MODE')
      ),

      // Top Segmented Tabs
      e('div', { style: { display: 'flex', gap: 6, background: 'var(--surface-secondary)', padding: 4, borderRadius: 12, border: '1px solid var(--border-divider)' } },
        e('button', {
          type: 'button',
          onClick: function () { setActiveTab('plans'); },
          style: {
            flex: 1, padding: '9px 10px', borderRadius: 9, border: 'none', cursor: 'pointer', fontSize: 12.5, fontWeight: 800,
            background: activeTab === 'plans' ? 'var(--btn-primary-bg)' : 'transparent',
            color: activeTab === 'plans' ? 'var(--btn-primary-text)' : 'var(--text-secondary)'
          }
        }, 'Membership & Plans'),
        e('button', {
          type: 'button',
          onClick: function () { setActiveTab('history'); },
          style: {
            flex: 1, padding: '9px 10px', borderRadius: 9, border: 'none', cursor: 'pointer', fontSize: 12.5, fontWeight: 800,
            background: activeTab === 'history' ? 'var(--btn-primary-bg)' : 'transparent',
            color: activeTab === 'history' ? 'var(--btn-primary-text)' : 'var(--text-secondary)'
          }
        }, 'Transactions & Refunds')
      ),

      // ─── TAB 1: PLANS & CURRENT ENTITLEMENT ───
      activeTab === 'plans' && e('div', { style: { display: 'flex', flexDirection: 'column', gap: 12 } },
        // Current Entitlement Card
        function () {
          var badgeStyle = getStatusStyle(effectiveSub.status);
          return e('div', { style: { background: isCurrentlyPro ? 'rgba(35,117,71,0.1)' : 'var(--surface-secondary)', border: '1.5px solid ' + (isCurrentlyPro ? 'rgba(35,117,71,0.45)' : 'var(--border-divider)'), borderRadius: 16, padding: '14px' } },
            e('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 } },
              e('div', { style: { fontSize: 14, fontWeight: 900, color: 'var(--text-primary)' } }, (isCurrentlyPro ? '👑 ' : '') + (effectiveSub.planName || 'Free Plan')),
              e('span', { style: { fontSize: 9.5, fontWeight: 900, padding: '2px 8px', borderRadius: 999, background: badgeStyle.bg, color: badgeStyle.color, border: '1px solid ' + badgeStyle.border, textTransform: 'uppercase' } }, effectiveSub.status || 'FREE')
            ),
            e('div', { style: { fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 } },
              isCurrentlyPro
                ? (effectiveSub.isLifetime
                    ? 'Permanent Lifetime VIP Access · No expiry · No recurring billing'
                    : ('Valid until: ' + (effectiveSub.renewsAtDisplay || formatDateShort(effectiveSub.expiresAt)) + (effectiveSub.status === 'cancelled' ? ' (Auto-renewal off)' : ' · Auto-renew ' + (effectiveSub.autoRenew ? 'on' : 'manual'))))
                : (effectiveSub.status === 'expired'
                    ? 'Your previous Pro subscription expired and your account returned to the Free Plan.'
                    : (effectiveSub.status === 'refunded'
                        ? 'Your latest payment was refunded and Pro features were revoked.'
                        : 'Unlock AI Camera Meal Scanner, Voice Macro Log, Fasting Radar & Hypertrophy Analytics.'))
            ),
            isCurrentlyPro && e('div', { style: { display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' } },
              effectiveSub.status === 'active' && !effectiveSub.isLifetime && e('button', {
                type: 'button',
                disabled: actionBusy,
                onClick: handleCancelSubscription,
                style: { background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.35)', color: '#EF4444', borderRadius: 10, padding: '7px 12px', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }
              }, 'Cancel Auto-Renewal'),
              effectiveSub.canRefundLatest && effectiveSub.latestPaymentId && e('button', {
                type: 'button',
                disabled: actionBusy,
                onClick: function () { setRefundTarget({ provider_payment_id: effectiveSub.latestPaymentId }); setActiveTab('history'); },
                style: { background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.35)', color: '#8B5CF6', borderRadius: 10, padding: '7px 12px', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }
              }, 'Request Refund')
            )
          );
        }(),

        // Gateway readiness notice when backend test keys not configured yet
        serverStatus && platform.channel === 'web' && !serverStatus.razorpayReady && !loadingStatus && e('div', { style: { background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: 12, padding: '10px 12px', fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.45 } },
          e('strong', { style: { color: '#F59E0B' } }, 'Backend Gateway Awaiting Sandbox Keys: '),
          'Razorpay test credentials are not configured on the backend yet. Checkout requests fail safely without granting access until configured.'
        ),

        // Auth requirement notice if demo/signed out
        (!currentUser || !currentUser.id || String(currentUser.id).indexOf('demo-') === 0) && e('div', { style: { background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 12, padding: '10px 12px', fontSize: 11.5, color: 'var(--text-secondary)' } },
          'Sign in with a verified Supabase email, phone OTP, or Google account before completing a payment. Demo sessions cannot hold real paid entitlements.'
        ),

        // Plan Cards (Free + Paid)
        e('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          plans.map(function (plan) {
            var isFree = plan.id === 'free';
            var isCurrentPlan = isFree ? !isCurrentlyPro : (isCurrentlyPro && effectiveSub.planId === plan.id);
            var sel = !isFree && selectedPlanId === plan.id;
            return e('div', {
              key: plan.id,
              onClick: isFree ? undefined : function () { setSelectedPlanId(plan.id); },
              style: {
                background: sel ? 'rgba(35, 117, 71, 0.14)' : 'var(--surface-primary)',
                border: sel ? '2px solid #237547' : '1.5px solid var(--border-divider)',
                borderRadius: 16,
                padding: '14px 16px',
                cursor: isFree ? 'default' : 'pointer',
                position: 'relative',
                transition: 'all 0.18s ease'
              }
            },
              plan.badge && e('span', {
                style: {
                  position: 'absolute', top: -9, right: 14,
                  background: isCurrentPlan ? '#237547' : (plan.badgeColor || '#237547'),
                  color: '#FFFFFF', fontSize: 9, fontWeight: 900, padding: '2px 8px', borderRadius: 6, letterSpacing: 0.4
                }
              }, isCurrentPlan ? 'CURRENT PLAN' : plan.badge),
              e('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 } },
                e('div', null,
                  e('div', { style: { fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' } }, plan.name),
                  e('div', { style: { fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 } }, plan.subtext)
                ),
                e('div', { style: { textAlign: 'right', flexShrink: 0 } },
                  e('div', { style: { fontSize: 20, fontWeight: 900, color: sel ? '#237547' : 'var(--text-primary)' } }, plan.priceDisplay),
                  e('div', { style: { fontSize: 10, color: 'var(--text-secondary)' } }, plan.period)
                )
              ),
              Array.isArray(plan.perks) && plan.perks.length > 0 && (sel || isFree) && e('div', { style: { marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border-divider)', display: 'flex', flexDirection: 'column', gap: 4 } },
                plan.perks.map(function (perk, idx) {
                  return e('div', { key: idx, style: { fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 } },
                    e('span', { style: { color: '#237547', fontWeight: 900 } }, '✓'),
                    e('span', null, perk)
                  );
                })
              )
            );
          })
        ),

        // Checkout CTA
        selectedPlan && selectedPlan.id !== 'free' && e('button', {
          type: 'button',
          id: 'stoke-pay-cta',
          onClick: function () { handleStartCheckout(selectedPlan); },
          className: 's3-primary-btn mat-ripple',
          style: { marginTop: 2 }
        }, getPayCtaLabel(selectedPlan)),

        platform.channel === 'web' && e('div', { style: { display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', fontSize: 11, color: 'var(--text-secondary)' } },
          e('span', null, '✓ UPI (GPay / PhonePe / Paytm)'),
          e('span', null, '•'),
          e('span', null, '✓ Debit / Credit Cards'),
          e('span', null, '•'),
          e('span', null, '✓ NetBanking India')
        ),

        e('div', { style: { textAlign: 'center', fontSize: 10.5, color: 'var(--text-secondary)' } },
          'Payments processed securely via Razorpay / StoreKit / Google Play · Card & UPI PINs are never stored by STOKE.'
        )
      ),

      // ─── TAB 2: TRANSACTION HISTORY & REFUNDS ───
      activeTab === 'history' && e('div', { id: 'stoke-pay-history', style: { display: 'flex', flexDirection: 'column', gap: 12 } },
        // Refund Confirmation Panel (if selected)
        refundTarget && e('div', { style: { background: 'rgba(139,92,246,0.1)', border: '1.5px solid rgba(139,92,246,0.45)', borderRadius: 14, padding: '14px', display: 'flex', flexDirection: 'column', gap: 10 } },
          e('div', { style: { fontSize: 13.5, fontWeight: 900, color: 'var(--text-primary)' } }, 'Confirm Payment Refund'),
          e('div', { style: { fontSize: 11.5, color: 'var(--text-secondary)' } }, 'Payment ID: ', e('code', null, refundTarget.provider_payment_id)),
          e('input', {
            type: 'text',
            value: refundReason,
            onChange: function (ev) { setRefundReason(ev.target.value); },
            placeholder: 'Reason for refund',
            style: { background: 'var(--surface-primary)', border: '1px solid var(--border-divider)', borderRadius: 10, padding: '9px 12px', color: 'var(--text-primary)', fontSize: 12.5, outline: 'none' }
          }),
          e('div', { style: { fontSize: 11, color: '#EF4444' } }, 'Refunding a transaction will immediately revoke Pro entitlement.'),
          e('div', { style: { display: 'flex', gap: 8 } },
            e('button', {
              type: 'button',
              onClick: function () { setRefundTarget(null); },
              className: 's3-ghost-btn',
              style: { flex: 1, padding: '9px 0', fontSize: 12 }
            }, 'Cancel'),
            e('button', {
              type: 'button',
              disabled: actionBusy,
              onClick: handleConfirmRefund,
              style: { flex: 1, background: '#8B5CF6', color: '#FFFFFF', border: 'none', borderRadius: 10, padding: '9px 0', fontSize: 12, fontWeight: 800, cursor: 'pointer' }
            }, actionBusy ? 'Processing...' : 'Confirm Refund')
          )
        ),

        historyState.loading && e('div', { style: { textAlign: 'center', padding: '24px 0', fontSize: 13, color: 'var(--text-secondary)' } }, 'Loading verified billing history...'),

        !historyState.loading && historyState.error && e('div', { style: { background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 12, padding: '12px', fontSize: 12, color: 'var(--text-secondary)' } },
          historyState.error
        ),

        !historyState.loading && !historyState.error && historyState.transactions.length === 0 && e('div', { style: { textAlign: 'center', padding: '26px 14px', background: 'var(--surface-secondary)', borderRadius: 14, border: '1px solid var(--border-divider)', fontSize: 12.5, color: 'var(--text-secondary)' } },
          'No payment transactions recorded yet.'
        ),

        !historyState.loading && historyState.transactions.length > 0 && e('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' } },
          historyState.transactions.map(function (tx, i) {
            var stStyle = getStatusStyle(tx.status);
            var canRefundTx = tx.status === 'captured' && tx.provider === 'razorpay' && tx.provider_payment_id;
            return e('div', { key: tx.id || tx.provider_payment_id || i, style: { background: 'var(--surface-secondary)', border: '1px solid var(--border-divider)', borderRadius: 14, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6 } },
              e('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 } },
                e('strong', { style: { fontSize: 13, color: 'var(--text-primary)' } }, tx.plan_id || 'Membership'),
                e('span', { style: { fontSize: 14, fontWeight: 900, color: 'var(--text-primary)' } }, formatInrFromPaise(tx.amount_paise))
              ),
              e('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 11 } },
                e('span', { style: { color: 'var(--text-secondary)' } }, (tx.method_summary || tx.payment_method || tx.provider) + ' · ' + formatDateTime(tx.created_at)),
                e('span', { style: { fontSize: 9.5, fontWeight: 900, padding: '2px 7px', borderRadius: 6, background: stStyle.bg, color: stStyle.color, border: '1px solid ' + stStyle.border, textTransform: 'uppercase' } }, tx.status)
              ),
              tx.provider_payment_id && e('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 2 } },
                e('code', { style: { fontSize: 10.5, color: 'var(--text-secondary)', wordBreak: 'break-all' } }, tx.provider_payment_id),
                canRefundTx && e('button', {
                  type: 'button',
                  onClick: function () { setRefundTarget(tx); },
                  style: { background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.35)', color: '#8B5CF6', borderRadius: 8, padding: '4px 10px', fontSize: 10.5, fontWeight: 800, cursor: 'pointer', flexShrink: 0 }
                }, 'Refund')
              )
            );
          })
        ),

        !historyState.loading && historyState.refunds.length > 0 && e('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 } },
          e('div', { style: { fontSize: 10.5, fontWeight: 900, color: 'var(--text-secondary)', letterSpacing: 1.2, textTransform: 'uppercase' } }, 'Refunds'),
          historyState.refunds.map(function (rf, idx) {
            return e('div', { key: rf.id || rf.provider_refund_id || idx, style: { background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 12, padding: '10px 12px', fontSize: 11.5 } },
              e('div', { style: { display: 'flex', justifyContent: 'space-between', fontWeight: 800, color: 'var(--text-primary)' } },
                e('span', null, 'Refund · ' + (rf.provider_refund_id || '')),
                e('span', { style: { color: '#8B5CF6' } }, formatInrFromPaise(rf.amount_paise))
              ),
              e('div', { style: { color: 'var(--text-secondary)', marginTop: 3 } }, (rf.reason || 'Refunded') + ' · ' + formatDateTime(rf.created_at))
            );
          })
        )
      )
    );
  }

  global.StokePaymentUI = {
    applyServerSubscriptionToProfile: applyServerSubscriptionToProfile,
    syncProfileSubscription: syncProfileSubscription,
    StokeMembershipModal: StokeMembershipModal,
    formatInrFromPaise: formatInrFromPaise
  };
})(typeof window !== 'undefined' ? window : globalThis);
