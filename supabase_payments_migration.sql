-- ============================================================================
-- STOKE FITNESS APP — SECURE PAYMENTS & SUBSCRIPTIONS DATABASE MIGRATION
-- Run this script in your Supabase Project's SQL Editor (Dashboard -> SQL Editor)
-- Idempotent & production-hardened for Razorpay, Apple IAP & Google Play Billing
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. EXTEND PROFILES WITH SECURE SUBSCRIPTION ENTITLEMENT COLUMNS
-- ============================================================================
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_pro BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subscription_tier TEXT NOT NULL DEFAULT 'free';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subscription_status TEXT NOT NULL DEFAULT 'inactive';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subscription_provider TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS subscription_renews_at TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS lifetime_access BOOLEAN NOT NULL DEFAULT false;

-- ============================================================================
-- 2. TRIGGER: BLOCK CLIENT-SIDE SELF-UPGRADES OF SUBSCRIPTION COLUMNS
-- Even if an authenticated client tries to PATCH public.profiles with
-- { is_pro: true }, only backend service_role or Postgres admin can mutate them.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.protect_profile_subscription_columns()
RETURNS TRIGGER AS $$
DECLARE
    jwt_role TEXT;
BEGIN
    jwt_role := COALESCE(
        NULLIF(current_setting('request.jwt.claim.role', true), ''),
        NULLIF((current_setting('request.jwt.claims', true)::jsonb ->> 'role'), ''),
        ''
    );

    -- Allow Supabase service_role or SQL editor admin sessions
    IF jwt_role = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        NEW.is_pro := false;
        NEW.subscription_tier := 'free';
        NEW.subscription_status := 'inactive';
        NEW.subscription_provider := NULL;
        NEW.subscription_expires_at := NULL;
        NEW.subscription_renews_at := NULL;
        NEW.lifetime_access := false;
    ELSIF TG_OP = 'UPDATE' THEN
        NEW.is_pro := OLD.is_pro;
        NEW.subscription_tier := OLD.subscription_tier;
        NEW.subscription_status := OLD.subscription_status;
        NEW.subscription_provider := OLD.subscription_provider;
        NEW.subscription_expires_at := OLD.subscription_expires_at;
        NEW.subscription_renews_at := OLD.subscription_renews_at;
        NEW.lifetime_access := OLD.lifetime_access;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_profile_subscription_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_subscription_columns
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_subscription_columns();

-- ============================================================================
-- 3. PAYMENT ORDERS TABLE (Server-created before checkout opens)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payment_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL DEFAULT 'razorpay', -- 'razorpay' | 'google_play' | 'apple_iap'
    provider_order_id TEXT UNIQUE,
    idempotency_key TEXT NOT NULL,
    plan_id TEXT NOT NULL, -- 'pro_monthly' | 'pro_annual' | 'founder_lifetime'
    billing_type TEXT NOT NULL DEFAULT 'subscription', -- 'subscription' | 'one_time'
    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL DEFAULT 'created', -- 'created' | 'attempted' | 'paid' | 'failed' | 'cancelled' | 'expired'
    mode TEXT NOT NULL DEFAULT 'test', -- 'test' | 'live'
    receipt TEXT UNIQUE,
    failure_reason TEXT,
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_order_idempotency UNIQUE (user_id, idempotency_key)
);

-- ============================================================================
-- 4. PAYMENT TRANSACTIONS TABLE (Immutable Ledger — NEVER stores card/CVV/PIN)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payment_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    order_id UUID REFERENCES public.payment_orders(id) ON DELETE SET NULL,
    provider TEXT NOT NULL, -- 'razorpay' | 'google_play' | 'apple_iap'
    provider_order_id TEXT,
    provider_payment_id TEXT UNIQUE, -- Prevents duplicate unlock/credit for same payment
    plan_id TEXT NOT NULL,
    amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    payment_method TEXT, -- 'upi' | 'card' | 'netbanking' | 'wallet' | 'emi' | 'apple_iap' | 'google_play'
    method_summary TEXT, -- Safe non-sensitive label e.g. 'UPI', 'HDFC NetBanking', 'Card Network'
    status TEXT NOT NULL, -- 'created' | 'authorized' | 'captured' | 'failed' | 'cancelled' | 'refunded' | 'partially_refunded'
    signature_verified BOOLEAN NOT NULL DEFAULT false,
    verified_via TEXT, -- 'checkout_verify' | 'webhook' | 'apple_app_store_api' | 'google_play_api'
    mode TEXT NOT NULL DEFAULT 'test',
    error_code TEXT,
    error_description TEXT,
    refund_id TEXT,
    refund_amount_paise INTEGER NOT NULL DEFAULT 0,
    refunded_at TIMESTAMPTZ,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. SUBSCRIPTIONS TABLE (Canonical User Entitlement + Expiry)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
    plan_id TEXT NOT NULL DEFAULT 'free', -- 'free' | 'pro_monthly' | 'pro_annual' | 'founder_lifetime'
    plan_name TEXT NOT NULL DEFAULT 'Free Plan',
    billing_type TEXT NOT NULL DEFAULT 'free', -- 'free' | 'recurring' | 'one_time'
    provider TEXT, -- 'razorpay' | 'google_play' | 'apple_iap' | null
    provider_subscription_id TEXT,
    latest_order_id TEXT,
    latest_payment_id TEXT,
    status TEXT NOT NULL DEFAULT 'inactive', -- 'inactive' | 'active' | 'cancelled' | 'expired' | 'refunded'
    started_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    is_lifetime BOOLEAN NOT NULL DEFAULT false,
    auto_renew BOOLEAN NOT NULL DEFAULT false,
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. REFUNDS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payment_refunds (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    transaction_id UUID REFERENCES public.payment_transactions(id) ON DELETE SET NULL,
    provider TEXT NOT NULL,
    provider_payment_id TEXT NOT NULL,
    provider_refund_id TEXT UNIQUE,
    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    reason TEXT,
    status TEXT NOT NULL DEFAULT 'processed', -- 'pending' | 'processed' | 'failed'
    revoked_entitlement BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 7. WEBHOOK EVENTS TABLE (Idempotency & Replay Protection)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider TEXT NOT NULL,
    event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    provider_payment_id TEXT,
    provider_order_id TEXT,
    signature_valid BOOLEAN NOT NULL DEFAULT false,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    processed BOOLEAN NOT NULL DEFAULT false,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_webhook_event UNIQUE (provider, event_id)
);

-- ============================================================================
-- 8. INDEXES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON public.payment_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_orders_provider_id ON public.payment_orders(provider_order_id);
CREATE INDEX IF NOT EXISTS idx_payment_tx_user ON public.payment_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_tx_provider_id ON public.payment_transactions(provider_payment_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON public.subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_expiry ON public.subscriptions(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_payment_refunds_user ON public.payment_refunds(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_events_lookup ON public.payment_webhook_events(provider, event_id);

-- ============================================================================
-- 9. STRICT ROW LEVEL SECURITY (READ-ONLY FOR AUTHENTICATED CLIENTS, NO WRITES)
-- Clients CANNOT insert, update, or delete payment/subscription records!
-- ============================================================================
ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payment_orders FORCE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.payment_refunds FORCE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payment_orders_select_own" ON public.payment_orders;
CREATE POLICY "payment_orders_select_own"
    ON public.payment_orders FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "payment_transactions_select_own" ON public.payment_transactions;
CREATE POLICY "payment_transactions_select_own"
    ON public.payment_transactions FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "subscriptions_select_own" ON public.subscriptions;
CREATE POLICY "subscriptions_select_own"
    ON public.subscriptions FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "payment_refunds_select_own" ON public.payment_refunds;
CREATE POLICY "payment_refunds_select_own"
    ON public.payment_refunds FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

-- payment_webhook_events has NO authenticated/anon policies (backend service_role only)

-- ============================================================================
-- 10. SERVER-VERIFIED ENTITLEMENT CHECK FUNCTION
-- Automatically accounts for expiry timestamp!
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_user_subscription_active(p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    sub_rec RECORD;
BEGIN
    SELECT status, is_lifetime, expires_at
    INTO sub_rec
    FROM public.subscriptions
    WHERE user_id = p_user_id
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF sub_rec.status NOT IN ('active', 'cancelled') THEN
        RETURN false;
    END IF;

    IF sub_rec.is_lifetime THEN
        RETURN true;
    END IF;

    IF sub_rec.expires_at IS NOT NULL AND sub_rec.expires_at > NOW() THEN
        RETURN true;
    END IF;

    RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
