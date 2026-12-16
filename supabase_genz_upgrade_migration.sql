-- ============================================================================
-- STOKE FITNESS APP — GEN Z PROGRESSION, SOCIAL PRIVACY & ANTI-CHEAT MIGRATION
-- Version: 20261216_genz_upgrade_v1.sql
--
-- Safe, Non-Destructive & Idempotent:
-- 1. Preserves all existing users, profiles, meals, workouts, runs, payments & RLS.
-- 2. Never wipes or alters existing user XP balances; future signups start at Level 1 (0 XP).
-- 3. Locks down user_xp & xp_ledger against client-side score manipulation.
-- 4. Provides privacy-first social RPCs (email, phone, biometrics, GPS never shared).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Keep internal signup trigger safe while strictly blocking anonymous API inserts
CREATE OR REPLACE FUNCTION public.enforce_auth_user_id()
RETURNS TRIGGER AS $$
BEGIN
    IF auth.uid() IS NOT NULL THEN
        NEW.user_id := auth.uid();
        RETURN NEW;
    END IF;
    IF current_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin') AND NEW.user_id IS NOT NULL THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Security Violation: Anonymous insert is prohibited on %', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 1. SAFE PROFILE EXTENSIONS (CUSTOM AVATAR & SOCIAL PRIVACY CONTROLS)
-- ============================================================================
ALTER TABLE IF EXISTS public.profiles
    ADD COLUMN IF NOT EXISTS avatar_config JSONB DEFAULT '{"character":"bolt","bg":"emerald","frame":"aura","accessory":"none"}'::jsonb,
    ADD COLUMN IF NOT EXISTS friend_code TEXT,
    ADD COLUMN IF NOT EXISTS is_discoverable BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS share_activity BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS share_streak BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS share_challenges BOOLEAN NOT NULL DEFAULT true;

-- Unique constraint/index on non-null friend_code
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_friend_code_unique
    ON public.profiles(UPPER(friend_code))
    WHERE friend_code IS NOT NULL;

CREATE OR REPLACE FUNCTION public.generate_stoke_friend_code()
RETURNS TEXT AS $$
DECLARE
    v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_code TEXT;
    v_i INT;
    v_attempts INT := 0;
BEGIN
    LOOP
        v_code := 'STK-';
        FOR v_i IN 1..4 LOOP
            v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
        END LOOP;
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE UPPER(friend_code) = v_code);
        v_attempts := v_attempts + 1;
        IF v_attempts > 25 THEN
            v_code := 'STK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
            EXIT;
        END IF;
    END LOOP;
    RETURN v_code;
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER;

-- Backfill friend_code safely for existing athletes without overwriting anything else
UPDATE public.profiles
SET friend_code = public.generate_stoke_friend_code()
WHERE friend_code IS NULL OR btrim(friend_code) = '';

CREATE OR REPLACE FUNCTION public.ensure_profile_friend_code()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.friend_code IS NULL OR btrim(NEW.friend_code) = '' THEN
        NEW.friend_code := public.generate_stoke_friend_code();
    ELSE
        NEW.friend_code := UPPER(btrim(NEW.friend_code));
    END IF;
    IF NEW.avatar_config IS NULL THEN
        NEW.avatar_config := '{"character":"bolt","bg":"emerald","frame":"aura","accessory":"none"}'::jsonb;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_ensure_profile_friend_code ON public.profiles;
CREATE TRIGGER trg_ensure_profile_friend_code
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.ensure_profile_friend_code();

-- ============================================================================
-- 2. LEVEL CALCULATION HELPER & ACHIEVEMENTS EXTENSIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.stoke_level_from_xp(p_xp INTEGER)
RETURNS TABLE(level INTEGER, next_level_xp INTEGER) AS $$
DECLARE
    v_thresholds INTEGER[] := ARRAY[0, 300, 650, 1050, 1500, 1900, 2200, 2400, 3000, 3700, 4500, 5400, 6400, 7500, 8800];
    v_xp INTEGER := GREATEST(0, COALESCE(p_xp, 0));
    v_lvl INTEGER := 1;
    v_idx INTEGER;
    v_next INTEGER := 300;
BEGIN
    FOR v_idx IN 1..array_length(v_thresholds, 1) LOOP
        IF v_xp >= v_thresholds[v_idx] THEN
            v_lvl := v_idx;
        END IF;
    END LOOP;

    IF v_lvl < array_length(v_thresholds, 1) THEN
        v_next := v_thresholds[v_lvl + 1];
    ELSE
        v_next := v_thresholds[array_length(v_thresholds, 1)] + ((v_lvl - array_length(v_thresholds, 1) + 1) * 1500);
    END IF;

    RETURN QUERY SELECT v_lvl, v_next;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

ALTER TABLE IF EXISTS public.achievements
    ADD COLUMN IF NOT EXISTS badge_id TEXT,
    ADD COLUMN IF NOT EXISTS xp_awarded INTEGER DEFAULT 150;

CREATE UNIQUE INDEX IF NOT EXISTS idx_achievements_user_badge_id
    ON public.achievements(user_id, badge_id)
    WHERE badge_id IS NOT NULL;

-- Fix sync_user_xp_fields so explicit 0 XP is never coerced back to 2450
CREATE OR REPLACE FUNCTION public.sync_user_xp_fields()
RETURNS TRIGGER AS $$
DECLARE
    v_lvl_row RECORD;
BEGIN
    IF NEW.xp IS NULL THEN
        NEW.xp := COALESCE(NEW.current_xp, 0);
    END IF;
    IF NEW.current_xp IS NULL THEN
        NEW.current_xp := COALESCE(NEW.xp, 0);
    END IF;
    SELECT * INTO v_lvl_row FROM public.stoke_level_from_xp(NEW.xp);
    NEW.level := v_lvl_row.level;
    NEW.current_level := v_lvl_row.level;
    NEW.next_level_xp := v_lvl_row.next_level_xp;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_user_xp_fields ON public.user_xp;
CREATE TRIGGER trg_sync_user_xp_fields
    BEFORE INSERT OR UPDATE ON public.user_xp
    FOR EACH ROW EXECUTE FUNCTION public.sync_user_xp_fields();

-- Future new signups start at Level 1 (0 XP) — existing accounts remain untouched
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (
        user_id, name, email, age, height, weight, fitness_goal,
        daily_calorie_goal, daily_protein_goal, daily_carbs_goal, daily_fat_goal,
        daily_fiber_goal, daily_water_goal, friend_code
    )
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'Athlete'),
        NEW.email,
        COALESCE((NEW.raw_user_meta_data->>'age')::integer, 25),
        COALESCE((NEW.raw_user_meta_data->>'height')::numeric, 175),
        COALESCE((NEW.raw_user_meta_data->>'weight')::numeric, 70),
        COALESCE(NEW.raw_user_meta_data->>'fitness_goal', 'maintain'),
        2400, 160, 240, 65, 30, 2.6,
        public.generate_stoke_friend_code()
    )
    ON CONFLICT (user_id) DO NOTHING;

    INSERT INTO public.user_xp (user_id, xp, current_xp, level, current_level, next_level_xp, fitness_score)
    VALUES (NEW.id, 0, 0, 1, 1, 300, 0)
    ON CONFLICT (user_id) DO NOTHING;

    INSERT INTO public.user_streaks (user_id, current_streak, longest_streak, last_active_date, streak_freezes)
    VALUES (NEW.id, 0, 0, NULL, 1)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- 3. ANTI-CHEAT XP LEDGER & AUTHORITATIVE XP / ACHIEVEMENT RPCS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.xp_ledger (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    action_key TEXT NOT NULL,
    source_type TEXT NOT NULL,
    xp_amount INTEGER NOT NULL CHECK (xp_amount > 0 AND xp_amount <= 500),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_user_xp_action UNIQUE (user_id, action_key)
);

CREATE INDEX IF NOT EXISTS idx_xp_ledger_user_created
    ON public.xp_ledger(user_id, created_at DESC);

ALTER TABLE public.xp_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_ledger FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "xp_ledger_select_own" ON public.xp_ledger;
CREATE POLICY "xp_ledger_select_own" ON public.xp_ledger
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

-- Lock down direct mutations on user_xp and xp_ledger to prevent score tampering
REVOKE INSERT, UPDATE, DELETE ON public.xp_ledger FROM authenticated, anon;

DROP TRIGGER IF EXISTS trg_enforce_user_xp_user_id ON public.user_xp;

DROP POLICY IF EXISTS "user_xp_select_policy" ON public.user_xp;
DROP POLICY IF EXISTS "user_xp_insert_policy" ON public.user_xp;
DROP POLICY IF EXISTS "user_xp_update_policy" ON public.user_xp;
DROP POLICY IF EXISTS "user_xp_delete_policy" ON public.user_xp;

CREATE POLICY "user_xp_select_policy" ON public.user_xp
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

REVOKE INSERT, UPDATE, DELETE ON public.user_xp FROM authenticated, anon;

-- Authoritative server-side XP award RPC
CREATE OR REPLACE FUNCTION public.award_verified_xp(
    p_action_key TEXT,
    p_source_type TEXT,
    p_base_xp INTEGER,
    p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_key TEXT := btrim(COALESCE(p_action_key, ''));
    v_src TEXT := lower(btrim(COALESCE(p_source_type, 'general')));
    v_cap INTEGER := 50;
    v_grant INTEGER;
    v_inserted BOOLEAN := false;
    v_old_xp INTEGER := 0;
    v_old_lvl INTEGER := 1;
    v_new_xp INTEGER := 0;
    v_lvl_row RECORD;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required to award XP';
    END IF;
    IF length(v_key) < 3 OR length(v_key) > 160 THEN
        RAISE EXCEPTION 'Invalid XP action_key';
    END IF;

    -- Server-side authoritative caps per action category
    v_cap := CASE v_src
        WHEN 'meal_scan' THEN 35
        WHEN 'meal_log' THEN 25
        WHEN 'water_goal' THEN 25
        WHEN 'workout_exercise' THEN 30
        WHEN 'workout_complete' THEN 75
        WHEN 'run_finish' THEN 250
        WHEN 'mood_checkin' THEN 20
        WHEN 'streak_bonus' THEN 150
        WHEN 'achievement' THEN 200
        WHEN 'challenge_complete' THEN 350
        ELSE 30
    END;

    v_grant := LEAST(v_cap, GREATEST(1, COALESCE(p_base_xp, 0)));

    -- Ensure user_xp row exists
    INSERT INTO public.user_xp (user_id, xp, current_xp, level, current_level, next_level_xp, fitness_score)
    VALUES (v_uid, 0, 0, 1, 1, 300, 0)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT COALESCE(xp, current_xp, 0), COALESCE(level, current_level, 1)
    INTO v_old_xp, v_old_lvl
    FROM public.user_xp
    WHERE user_id = v_uid
    FOR UPDATE;

    -- Idempotent ledger insert (prevents duplicate clicks / retries / replay)
    INSERT INTO public.xp_ledger (user_id, action_key, source_type, xp_amount, metadata)
    VALUES (v_uid, v_key, v_src, v_grant, COALESCE(p_metadata, '{}'::jsonb))
    ON CONFLICT (user_id, action_key) DO NOTHING
    RETURNING true INTO v_inserted;

    IF NOT COALESCE(v_inserted, false) THEN
        SELECT * INTO v_lvl_row FROM public.stoke_level_from_xp(v_old_xp);
        RETURN jsonb_build_object(
            'granted', false,
            'duplicate', true,
            'xp_added', 0,
            'current_xp', v_old_xp,
            'current_level', v_lvl_row.level,
            'next_level_xp', v_lvl_row.next_level_xp,
            'leveled_up', false
        );
    END IF;

    v_new_xp := v_old_xp + v_grant;
    SELECT * INTO v_lvl_row FROM public.stoke_level_from_xp(v_new_xp);

    UPDATE public.user_xp
    SET xp = v_new_xp,
        current_xp = v_new_xp,
        level = v_lvl_row.level,
        current_level = v_lvl_row.level,
        next_level_xp = v_lvl_row.next_level_xp,
        updated_at = NOW()
    WHERE user_id = v_uid;

    RETURN jsonb_build_object(
        'granted', true,
        'duplicate', false,
        'xp_added', v_grant,
        'current_xp', v_new_xp,
        'current_level', v_lvl_row.level,
        'next_level_xp', v_lvl_row.next_level_xp,
        'leveled_up', (v_lvl_row.level > v_old_lvl)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.award_verified_xp(TEXT, TEXT, INTEGER, JSONB) TO authenticated;

-- Update fitness score cleanly without allowing xp tampering
CREATE OR REPLACE FUNCTION public.update_verified_fitness_score(p_score INTEGER)
RETURNS INTEGER AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_clamped INTEGER := LEAST(100, GREATEST(0, COALESCE(p_score, 0)));
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    INSERT INTO public.user_xp (user_id, xp, current_xp, level, current_level, next_level_xp, fitness_score)
    VALUES (v_uid, 0, 0, 1, 1, 300, v_clamped)
    ON CONFLICT (user_id) DO UPDATE
        SET fitness_score = v_clamped,
            updated_at = NOW();
    RETURN v_clamped;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.update_verified_fitness_score(INTEGER) TO authenticated;

-- Permanent idempotent achievement unlock + bonus XP
CREATE OR REPLACE FUNCTION public.unlock_verified_achievement(
    p_badge_id TEXT,
    p_title TEXT,
    p_desc TEXT DEFAULT '',
    p_icon TEXT DEFAULT '🏆',
    p_xp_reward INTEGER DEFAULT 150
)
RETURNS JSONB AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_badge TEXT := btrim(COALESCE(p_badge_id, ''));
    v_title TEXT := btrim(COALESCE(p_title, 'Achievement'));
    v_exists BOOLEAN := false;
    v_xp_res JSONB := '{}'::jsonb;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    IF v_badge = '' THEN
        RAISE EXCEPTION 'badge_id required';
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.achievements
        WHERE user_id = v_uid AND (badge_id = v_badge OR achievement_name = v_title OR badge_name = v_title)
    ) INTO v_exists;

    IF v_exists THEN
        RETURN jsonb_build_object('newly_unlocked', false, 'badge_id', v_badge, 'title', v_title);
    END IF;

    INSERT INTO public.achievements (user_id, badge_id, achievement_name, badge_name, badge_description, icon, xp_awarded)
    VALUES (v_uid, v_badge, v_title, v_title, COALESCE(p_desc, ''), COALESCE(p_icon, '🏆'), LEAST(200, GREATEST(0, COALESCE(p_xp_reward, 150))))
    ON CONFLICT (user_id, achievement_name) DO NOTHING;

    v_xp_res := public.award_verified_xp(
        'badge_' || v_badge,
        'achievement',
        LEAST(200, GREATEST(25, COALESCE(p_xp_reward, 150))),
        jsonb_build_object('badge_id', v_badge, 'title', v_title)
    );

    RETURN jsonb_build_object(
        'newly_unlocked', true,
        'badge_id', v_badge,
        'title', v_title,
        'icon', COALESCE(p_icon, '🏆'),
        'xp', v_xp_res
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.unlock_verified_achievement(TEXT, TEXT, TEXT, TEXT, INTEGER) TO authenticated;

-- ============================================================================
-- 4. DAILY STREAKS TABLE & SERVER-BOUNDED ROLLOVER RPC
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_streaks (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
    longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
    last_active_date DATE,
    streak_freezes INTEGER NOT NULL DEFAULT 1 CHECK (streak_freezes >= 0 AND streak_freezes <= 5),
    weekly_goal_days INTEGER NOT NULL DEFAULT 5 CHECK (weekly_goal_days BETWEEN 3 AND 7),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_streaks FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_streaks_select_own" ON public.user_streaks;
CREATE POLICY "user_streaks_select_own" ON public.user_streaks
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_streaks_update_goal_own" ON public.user_streaks;
CREATE POLICY "user_streaks_update_goal_own" ON public.user_streaks
    FOR UPDATE TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.record_daily_activity_streak(
    p_local_date DATE DEFAULT CURRENT_DATE,
    p_use_freeze BOOLEAN DEFAULT true
)
RETURNS JSONB AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_day DATE := COALESCE(p_local_date, CURRENT_DATE);
    v_rec public.user_streaks%ROWTYPE;
    v_gap INTEGER;
    v_new_streak INTEGER;
    v_new_longest INTEGER;
    v_freezes INTEGER;
    v_freeze_used BOOLEAN := false;
    v_milestone_xp JSONB := NULL;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    -- Anti-cheat: only allow local calendar date within [-1, +1] days of UTC server date
    IF v_day < (CURRENT_DATE - 1) OR v_day > (CURRENT_DATE + 1) THEN
        v_day := CURRENT_DATE;
    END IF;

    INSERT INTO public.user_streaks (user_id, current_streak, longest_streak, last_active_date, streak_freezes)
    VALUES (v_uid, 0, 0, NULL, 1)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT * INTO v_rec FROM public.user_streaks WHERE user_id = v_uid FOR UPDATE;
    v_freezes := v_rec.streak_freezes;

    IF v_rec.last_active_date IS NULL THEN
        v_new_streak := 1;
    ELSIF v_rec.last_active_date = v_day OR v_rec.last_active_date > v_day THEN
        -- Already counted today
        v_new_streak := GREATEST(1, v_rec.current_streak);
    ELSE
        v_gap := v_day - v_rec.last_active_date;
        IF v_gap = 1 THEN
            v_new_streak := v_rec.current_streak + 1;
        ELSIF v_gap = 2 AND p_use_freeze AND v_freezes > 0 AND v_rec.current_streak > 0 THEN
            v_new_streak := v_rec.current_streak + 1;
            v_freezes := v_freezes - 1;
            v_freeze_used := true;
        ELSE
            v_new_streak := 1;
        END IF;
    END IF;

    -- Earn a streak freeze every 7-day milestone (capped at 3)
    IF v_rec.last_active_date IS DISTINCT FROM v_day AND v_new_streak > 0 AND (v_new_streak % 7 = 0) THEN
        v_freezes := LEAST(3, v_freezes + 1);
    END IF;

    v_new_longest := GREATEST(v_rec.longest_streak, v_new_streak);

    UPDATE public.user_streaks
    SET current_streak = v_new_streak,
        longest_streak = v_new_longest,
        last_active_date = CASE WHEN v_rec.last_active_date IS NULL OR v_day > v_rec.last_active_date THEN v_day ELSE v_rec.last_active_date END,
        streak_freezes = v_freezes,
        updated_at = NOW()
    WHERE user_id = v_uid;

    -- Streak milestone XP bonuses (idempotent)
    IF v_new_streak IN (3, 7, 14, 30, 60, 100) THEN
        v_milestone_xp := public.award_verified_xp(
            'streak_milestone_' || v_new_streak::text,
            'streak_bonus',
            CASE WHEN v_new_streak >= 30 THEN 150 WHEN v_new_streak >= 7 THEN 75 ELSE 40 END,
            jsonb_build_object('streak', v_new_streak)
        );
    END IF;

    RETURN jsonb_build_object(
        'current_streak', v_new_streak,
        'longest_streak', v_new_longest,
        'last_active_date', GREATEST(COALESCE(v_rec.last_active_date, v_day), v_day),
        'streak_freezes', v_freezes,
        'freeze_used', v_freeze_used,
        'weekly_goal_days', v_rec.weekly_goal_days,
        'milestone_xp', v_milestone_xp
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.record_daily_activity_streak(DATE, BOOLEAN) TO authenticated;

-- ============================================================================
-- 5. WORKOUT MOOD & ENERGY CHECK-INS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.workout_checkins (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    checkin_date DATE NOT NULL DEFAULT CURRENT_DATE,
    context TEXT NOT NULL DEFAULT 'daily' CHECK (context IN ('daily', 'pre_workout', 'post_workout', 'pre_run')),
    mood TEXT NOT NULL CHECK (mood IN ('hyped', 'focused', 'chill', 'tired', 'stressed')),
    energy_level SMALLINT NOT NULL CHECK (energy_level BETWEEN 1 AND 5),
    soreness_level SMALLINT DEFAULT 2 CHECK (soreness_level BETWEEN 1 AND 5),
    note TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_checkins_user_date
    ON public.workout_checkins(user_id, checkin_date DESC, created_at DESC);

ALTER TABLE public.workout_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_checkins FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "workout_checkins_select_own" ON public.workout_checkins;
CREATE POLICY "workout_checkins_select_own" ON public.workout_checkins
    FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "workout_checkins_insert_own" ON public.workout_checkins;
CREATE POLICY "workout_checkins_insert_own" ON public.workout_checkins
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "workout_checkins_delete_own" ON public.workout_checkins;
CREATE POLICY "workout_checkins_delete_own" ON public.workout_checkins
    FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.log_workout_checkin(
    p_mood TEXT,
    p_energy INTEGER,
    p_soreness INTEGER DEFAULT 2,
    p_context TEXT DEFAULT 'daily',
    p_note TEXT DEFAULT '',
    p_local_date DATE DEFAULT CURRENT_DATE
)
RETURNS JSONB AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_day DATE := COALESCE(p_local_date, CURRENT_DATE);
    v_checkin public.workout_checkins%ROWTYPE;
    v_xp JSONB;
    v_streak JSONB;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    IF v_day < (CURRENT_DATE - 1) OR v_day > (CURRENT_DATE + 1) THEN
        v_day := CURRENT_DATE;
    END IF;

    INSERT INTO public.workout_checkins (user_id, checkin_date, context, mood, energy_level, soreness_level, note)
    VALUES (
        v_uid,
        v_day,
        CASE WHEN p_context IN ('daily', 'pre_workout', 'post_workout', 'pre_run') THEN p_context ELSE 'daily' END,
        CASE WHEN p_mood IN ('hyped', 'focused', 'chill', 'tired', 'stressed') THEN p_mood ELSE 'focused' END,
        LEAST(5, GREATEST(1, COALESCE(p_energy, 3))),
        LEAST(5, GREATEST(1, COALESCE(p_soreness, 2))),
        left(COALESCE(p_note, ''), 240)
    )
    RETURNING * INTO v_checkin;

    v_xp := public.award_verified_xp('checkin_' || v_day::text, 'mood_checkin', 15, jsonb_build_object('mood', v_checkin.mood, 'energy', v_checkin.energy_level));
    v_streak := public.record_daily_activity_streak(v_day, true);

    RETURN jsonb_build_object(
        'checkin', to_jsonb(v_checkin),
        'xp', v_xp,
        'streak', v_streak
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.log_workout_checkin(TEXT, INTEGER, INTEGER, TEXT, TEXT, DATE) TO authenticated;

-- ============================================================================
-- 6. FRIENDSHIPS & PRIVACY-SAFE SQUAD SOCIAL RPCS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.friendships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    requester_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    addressee_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_not_self_friend CHECK (requester_id <> addressee_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_friendships_pair_unique
    ON public.friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));

CREATE INDEX IF NOT EXISTS idx_friendships_participants
    ON public.friendships(requester_id, addressee_id, status);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "friendships_select_participant" ON public.friendships;
CREATE POLICY "friendships_select_participant" ON public.friendships
    FOR SELECT TO authenticated
    USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

DROP POLICY IF EXISTS "friendships_delete_participant" ON public.friendships;
CREATE POLICY "friendships_delete_participant" ON public.friendships
    FOR DELETE TO authenticated
    USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

CREATE OR REPLACE FUNCTION public.send_friend_request(p_friend_code TEXT)
RETURNS JSONB AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_code TEXT := UPPER(btrim(COALESCE(p_friend_code, '')));
    v_target RECORD;
    v_existing public.friendships%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    IF v_code = '' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Enter a valid friend code (e.g. STK-8K4M).');
    END IF;

    SELECT user_id, name, avatar_config, friend_code, is_discoverable
    INTO v_target
    FROM public.profiles
    WHERE UPPER(friend_code) = v_code
    LIMIT 1;

    IF v_target.user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No athlete found with that friend code.');
    END IF;

    IF v_target.user_id = v_uid THEN
        RETURN jsonb_build_object('success', false, 'error', 'You cannot add yourself.');
    END IF;

    SELECT * INTO v_existing
    FROM public.friendships
    WHERE LEAST(requester_id, addressee_id) = LEAST(v_uid, v_target.user_id)
      AND GREATEST(requester_id, addressee_id) = GREATEST(v_uid, v_target.user_id)
    LIMIT 1;

    IF v_existing.id IS NOT NULL THEN
        IF v_existing.status = 'blocked' THEN
            RETURN jsonb_build_object('success', false, 'error', 'Unable to connect with this athlete.');
        ELSIF v_existing.status = 'accepted' THEN
            RETURN jsonb_build_object('success', true, 'status', 'accepted', 'message', 'Already in your squad!');
        ELSIF v_existing.addressee_id = v_uid THEN
            -- Mutual invite auto-accepts
            UPDATE public.friendships SET status = 'accepted', updated_at = NOW() WHERE id = v_existing.id;
            RETURN jsonb_build_object('success', true, 'status', 'accepted', 'message', 'Friend request accepted!');
        ELSE
            RETURN jsonb_build_object('success', true, 'status', 'pending', 'message', 'Request already pending.');
        END IF;
    END IF;

    INSERT INTO public.friendships (requester_id, addressee_id, status)
    VALUES (v_uid, v_target.user_id, 'pending');

    RETURN jsonb_build_object(
        'success', true,
        'status', 'pending',
        'friend', jsonb_build_object('name', v_target.name, 'friend_code', v_target.friend_code, 'avatar_config', v_target.avatar_config)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.send_friend_request(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.respond_friend_request(p_friendship_id UUID, p_action TEXT)
RETURNS JSONB AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_row public.friendships%ROWTYPE;
    v_act TEXT := lower(COALESCE(p_action, ''));
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT * INTO v_row FROM public.friendships WHERE id = p_friendship_id;
    IF v_row.id IS NULL OR (v_row.requester_id <> v_uid AND v_row.addressee_id <> v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Request not found.');
    END IF;

    IF v_act = 'accept' THEN
        IF v_row.addressee_id <> v_uid THEN
            RETURN jsonb_build_object('success', false, 'error', 'Only the recipient can accept.');
        END IF;
        UPDATE public.friendships SET status = 'accepted', updated_at = NOW() WHERE id = v_row.id;
    ELSIF v_act IN ('decline', 'remove') THEN
        DELETE FROM public.friendships WHERE id = v_row.id;
    ELSIF v_act = 'block' THEN
        UPDATE public.friendships
        SET requester_id = v_uid,
            addressee_id = CASE WHEN v_row.requester_id = v_uid THEN v_row.addressee_id ELSE v_row.requester_id END,
            status = 'blocked',
            updated_at = NOW()
        WHERE id = v_row.id;
    ELSE
        RETURN jsonb_build_object('success', false, 'error', 'Unsupported action.');
    END IF;

    RETURN jsonb_build_object('success', true, 'action', v_act);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.respond_friend_request(UUID, TEXT) TO authenticated;

-- Privacy-safe friend list & weekly XP/streak summary (no email, phone, biometrics, or GPS)
CREATE OR REPLACE FUNCTION public.get_my_squad()
RETURNS JSONB AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_friends JSONB;
    v_incoming JSONB;
    v_outgoing JSONB;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_friends
    FROM (
        SELECT
            f.id AS friendship_id,
            p.user_id,
            p.name,
            p.friend_code,
            p.avatar_config,
            COALESCE(ux.level, ux.current_level, 1) AS level,
            CASE WHEN p.share_streak THEN COALESCE(us.current_streak, 0) ELSE NULL END AS current_streak,
            CASE WHEN p.share_activity THEN COALESCE((
                SELECT SUM(xl.xp_amount) FROM public.xp_ledger xl
                WHERE xl.user_id = p.user_id AND xl.created_at >= (NOW() - INTERVAL '7 days')
            ), 0) ELSE NULL END AS weekly_xp,
            CASE WHEN p.share_activity THEN COALESCE((
                SELECT ROUND(SUM(r.distance_km)::numeric, 2) FROM public.running_activities r
                WHERE r.user_id = p.user_id AND r.activity_date >= (CURRENT_DATE - 6)
            ), 0) ELSE NULL END AS weekly_km,
            p.share_streak,
            p.share_activity
        FROM public.friendships f
        JOIN public.profiles p ON p.user_id = CASE WHEN f.requester_id = v_uid THEN f.addressee_id ELSE f.requester_id END
        LEFT JOIN public.user_xp ux ON ux.user_id = p.user_id
        LEFT JOIN public.user_streaks us ON us.user_id = p.user_id
        WHERE f.status = 'accepted' AND (f.requester_id = v_uid OR f.addressee_id = v_uid)
        ORDER BY weekly_xp DESC NULLS LAST, p.name ASC
    ) t;

    SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_incoming
    FROM (
        SELECT f.id AS friendship_id, p.name, p.friend_code, p.avatar_config, f.created_at
        FROM public.friendships f
        JOIN public.profiles p ON p.user_id = f.requester_id
        WHERE f.addressee_id = v_uid AND f.status = 'pending'
        ORDER BY f.created_at DESC
    ) t;

    SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_outgoing
    FROM (
        SELECT f.id AS friendship_id, p.name, p.friend_code, p.avatar_config, f.created_at
        FROM public.friendships f
        JOIN public.profiles p ON p.user_id = f.addressee_id
        WHERE f.requester_id = v_uid AND f.status = 'pending'
        ORDER BY f.created_at DESC
    ) t;

    RETURN jsonb_build_object(
        'friends', v_friends,
        'incoming', v_incoming,
        'outgoing', v_outgoing
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.get_my_squad() TO authenticated;

-- ============================================================================
-- 7. WEEKLY CHALLENGES & REAL ACTIVITY PROGRESS AGGREGATION
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.weekly_challenges (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    creator_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    slug TEXT UNIQUE,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    metric_type TEXT NOT NULL CHECK (metric_type IN ('run_km', 'workouts_completed', 'active_days', 'xp_earned')),
    target_value NUMERIC NOT NULL CHECK (target_value > 0),
    xp_reward INTEGER NOT NULL DEFAULT 250 CHECK (xp_reward BETWEEN 50 AND 350),
    starts_on DATE NOT NULL DEFAULT date_trunc('week', CURRENT_DATE)::date,
    ends_on DATE NOT NULL DEFAULT (date_trunc('week', CURRENT_DATE)::date + 6),
    visibility TEXT NOT NULL DEFAULT 'friends_only' CHECK (visibility IN ('public_opt_in', 'friends_only', 'private')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.challenge_participants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    challenge_id UUID NOT NULL REFERENCES public.weekly_challenges(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    current_value NUMERIC NOT NULL DEFAULT 0,
    completed_at TIMESTAMPTZ,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_challenge_user UNIQUE (challenge_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_challenge_participants_user
    ON public.challenge_participants(user_id, challenge_id);

ALTER TABLE public.weekly_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_participants FORCE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_in_challenge(p_challenge_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.challenge_participants
        WHERE challenge_id = p_challenge_id AND user_id = p_user_id
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.user_shares_challenges(p_user_id UUID)
RETURNS BOOLEAN AS $$
    SELECT COALESCE((SELECT share_challenges FROM public.profiles WHERE user_id = p_user_id), false);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

DROP POLICY IF EXISTS "weekly_challenges_select_visible" ON public.weekly_challenges;
CREATE POLICY "weekly_challenges_select_visible" ON public.weekly_challenges
    FOR SELECT TO authenticated
    USING (
        visibility = 'public_opt_in'
        OR creator_id = auth.uid()
        OR public.is_in_challenge(weekly_challenges.id, auth.uid())
        OR (
            visibility = 'friends_only' AND EXISTS (
                SELECT 1 FROM public.friendships f
                WHERE f.status = 'accepted'
                  AND ((f.requester_id = auth.uid() AND f.addressee_id = weekly_challenges.creator_id)
                    OR (f.addressee_id = auth.uid() AND f.requester_id = weekly_challenges.creator_id))
            )
        )
    );

DROP POLICY IF EXISTS "weekly_challenges_insert_own" ON public.weekly_challenges;
CREATE POLICY "weekly_challenges_insert_own" ON public.weekly_challenges
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "challenge_participants_select_visible" ON public.challenge_participants;
CREATE POLICY "challenge_participants_select_visible" ON public.challenge_participants
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR (
            public.is_in_challenge(challenge_participants.challenge_id, auth.uid())
            AND public.user_shares_challenges(challenge_participants.user_id)
        )
    );

REVOKE INSERT, UPDATE, DELETE ON public.challenge_participants FROM authenticated, anon;

-- Seed clean system challenge templates (no fake participant records!)
INSERT INTO public.weekly_challenges (slug, title, description, metric_type, target_value, xp_reward, starts_on, ends_on, visibility)
VALUES
    ('weekly_5k_squad', '5K Weekly Stride', 'Run 5.0 km total this week with outdoor GPS.', 'run_km', 5, 250, date_trunc('week', CURRENT_DATE)::date, (date_trunc('week', CURRENT_DATE)::date + 6), 'public_opt_in'),
    ('weekly_15k_endurance', '15K Squad Push', 'Log 15.0 km across runs this week.', 'run_km', 15, 350, date_trunc('week', CURRENT_DATE)::date, (date_trunc('week', CURRENT_DATE)::date + 6), 'public_opt_in'),
    ('weekly_4x_workouts', '4x Strength Sessions', 'Complete workouts across 4 separate days this week.', 'workouts_completed', 4, 250, date_trunc('week', CURRENT_DATE)::date, (date_trunc('week', CURRENT_DATE)::date + 6), 'public_opt_in'),
    ('weekly_500_xp', '500 XP Consistency Rush', 'Earn 500 verified XP from real logs this week.', 'xp_earned', 500, 300, date_trunc('week', CURRENT_DATE)::date, (date_trunc('week', CURRENT_DATE)::date + 6), 'public_opt_in')
ON CONFLICT (slug) DO NOTHING;

CREATE OR REPLACE FUNCTION public.join_or_create_challenge(
    p_challenge_id UUID DEFAULT NULL,
    p_title TEXT DEFAULT NULL,
    p_metric_type TEXT DEFAULT 'run_km',
    p_target_value NUMERIC DEFAULT 5,
    p_visibility TEXT DEFAULT 'friends_only'
)
RETURNS JSONB AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_cid UUID := p_challenge_id;
    v_title TEXT := left(btrim(COALESCE(p_title, '')), 60);
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF v_cid IS NULL THEN
        IF length(v_title) < 3 THEN
            RETURN jsonb_build_object('success', false, 'error', 'Challenge title must be at least 3 characters.');
        END IF;
        INSERT INTO public.weekly_challenges (creator_id, title, description, metric_type, target_value, xp_reward, starts_on, ends_on, visibility)
        VALUES (
            v_uid,
            v_title,
            'Custom Squad Weekly Challenge',
            CASE WHEN p_metric_type IN ('run_km', 'workouts_completed', 'active_days', 'xp_earned') THEN p_metric_type ELSE 'run_km' END,
            GREATEST(1, COALESCE(p_target_value, 5)),
            250,
            date_trunc('week', CURRENT_DATE)::date,
            (date_trunc('week', CURRENT_DATE)::date + 6),
            CASE WHEN p_visibility IN ('public_opt_in', 'friends_only', 'private') THEN p_visibility ELSE 'friends_only' END
        )
        RETURNING id INTO v_cid;
    END IF;

    INSERT INTO public.challenge_participants (challenge_id, user_id, current_value)
    VALUES (v_cid, v_uid, 0)
    ON CONFLICT (challenge_id, user_id) DO NOTHING;

    RETURN public.sync_and_list_challenges();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Computes real challenge progress strictly from verified DB tables (never trusts client score)
CREATE OR REPLACE FUNCTION public.sync_and_list_challenges()
RETURNS JSONB AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_part RECORD;
    v_val NUMERIC;
    v_rows JSONB;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    -- Refresh current user's progress on all joined active challenges
    FOR v_part IN
        SELECT cp.id AS pid, wc.*
        FROM public.challenge_participants cp
        JOIN public.weekly_challenges wc ON wc.id = cp.challenge_id
        WHERE cp.user_id = v_uid
    LOOP
        IF v_part.metric_type = 'run_km' THEN
            SELECT COALESCE(SUM(distance_km), 0) INTO v_val
            FROM public.running_activities
            WHERE user_id = v_uid AND activity_date BETWEEN v_part.starts_on AND v_part.ends_on;
        ELSIF v_part.metric_type = 'workouts_completed' THEN
            SELECT COUNT(DISTINCT workout_date) INTO v_val
            FROM public.workouts
            WHERE user_id = v_uid AND workout_date BETWEEN v_part.starts_on AND v_part.ends_on;
        ELSIF v_part.metric_type = 'active_days' THEN
            SELECT COUNT(DISTINCT d) INTO v_val FROM (
                SELECT workout_date AS d FROM public.workouts WHERE user_id = v_uid AND workout_date BETWEEN v_part.starts_on AND v_part.ends_on
                UNION
                SELECT activity_date AS d FROM public.running_activities WHERE user_id = v_uid AND activity_date BETWEEN v_part.starts_on AND v_part.ends_on
                UNION
                SELECT meal_date AS d FROM public.meals WHERE user_id = v_uid AND meal_date BETWEEN v_part.starts_on AND v_part.ends_on
            ) sub;
        ELSE
            SELECT COALESCE(SUM(xp_amount), 0) INTO v_val
            FROM public.xp_ledger
            WHERE user_id = v_uid AND created_at::date BETWEEN v_part.starts_on AND v_part.ends_on;
        END IF;

        v_val := ROUND(COALESCE(v_val, 0)::numeric, 2);

        UPDATE public.challenge_participants
        SET current_value = v_val,
            completed_at = CASE WHEN completed_at IS NULL AND v_val >= v_part.target_value THEN NOW() ELSE completed_at END
        WHERE id = v_part.pid;

        IF v_val >= v_part.target_value THEN
            PERFORM public.award_verified_xp(
                'challenge_' || v_part.id::text,
                'challenge_complete',
                v_part.xp_reward,
                jsonb_build_object('challenge_id', v_part.id, 'title', v_part.title)
            );
        END IF;
    END LOOP;

    SELECT COALESCE(jsonb_agg(row_to_json(c)), '[]'::jsonb) INTO v_rows
    FROM (
        SELECT
            wc.id,
            wc.slug,
            wc.title,
            wc.description,
            wc.metric_type,
            wc.target_value,
            wc.xp_reward,
            wc.starts_on,
            wc.ends_on,
            wc.visibility,
            (wc.creator_id = v_uid) AS is_creator,
            EXISTS (SELECT 1 FROM public.challenge_participants me WHERE me.challenge_id = wc.id AND me.user_id = v_uid) AS joined,
            COALESCE((SELECT me.current_value FROM public.challenge_participants me WHERE me.challenge_id = wc.id AND me.user_id = v_uid), 0) AS my_value,
            (SELECT me.completed_at FROM public.challenge_participants me WHERE me.challenge_id = wc.id AND me.user_id = v_uid) AS my_completed_at,
            (SELECT COUNT(*) FROM public.challenge_participants cp WHERE cp.challenge_id = wc.id) AS participant_count,
            COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                    'user_id', cp.user_id,
                    'name', p.name,
                    'avatar_config', p.avatar_config,
                    'value', cp.current_value,
                    'completed', (cp.completed_at IS NOT NULL),
                    'is_me', (cp.user_id = v_uid)
                ) ORDER BY cp.current_value DESC)
                FROM public.challenge_participants cp
                JOIN public.profiles p ON p.user_id = cp.user_id
                WHERE cp.challenge_id = wc.id
                  AND (cp.user_id = v_uid OR p.share_challenges = true)
            ), '[]'::jsonb) AS standings
        FROM public.weekly_challenges wc
        WHERE wc.ends_on >= (CURRENT_DATE - 7)
          AND (
              wc.visibility = 'public_opt_in'
              OR wc.creator_id = v_uid
              OR EXISTS (SELECT 1 FROM public.challenge_participants me WHERE me.challenge_id = wc.id AND me.user_id = v_uid)
              OR (wc.visibility = 'friends_only' AND EXISTS (
                  SELECT 1 FROM public.friendships f
                  WHERE f.status = 'accepted'
                    AND ((f.requester_id = v_uid AND f.addressee_id = wc.creator_id)
                      OR (f.addressee_id = v_uid AND f.requester_id = wc.creator_id))
              ))
          )
        ORDER BY wc.created_at DESC
    ) c;

    RETURN jsonb_build_object('success', true, 'challenges', v_rows);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.join_or_create_challenge(UUID, TEXT, TEXT, NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sync_and_list_challenges() TO authenticated;

-- ============================================================================
-- 8. REAL 7-DAY WEEKLY WRAPPED SUMMARY RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_weekly_wrapped_summary(p_end_date DATE DEFAULT CURRENT_DATE)
RETURNS JSONB AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_end DATE := LEAST(CURRENT_DATE + 1, COALESCE(p_end_date, CURRENT_DATE));
    v_start DATE := v_end - 6;
    v_runs_count INT := 0;
    v_run_km NUMERIC := 0;
    v_workouts_count INT := 0;
    v_meals_count INT := 0;
    v_avg_protein NUMERIC := 0;
    v_avg_calories NUMERIC := 0;
    v_xp_earned INT := 0;
    v_active_days INT := 0;
    v_top_mood TEXT := NULL;
    v_avg_energy NUMERIC := NULL;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT COUNT(*), COALESCE(ROUND(SUM(distance_km)::numeric, 2), 0)
    INTO v_runs_count, v_run_km
    FROM public.running_activities
    WHERE user_id = v_uid AND activity_date BETWEEN v_start AND v_end;

    SELECT COUNT(DISTINCT (workout_date::text || ':' || COALESCE(day_name, workout_name)))
    INTO v_workouts_count
    FROM public.workouts
    WHERE user_id = v_uid AND workout_date BETWEEN v_start AND v_end;

    SELECT COUNT(*)
    INTO v_meals_count
    FROM public.meals
    WHERE user_id = v_uid AND meal_date BETWEEN v_start AND v_end;

    SELECT COALESCE(ROUND(AVG(day_protein)), 0), COALESCE(ROUND(AVG(day_cals)), 0)
    INTO v_avg_protein, v_avg_calories
    FROM (
        SELECT meal_date, SUM(protein) AS day_protein, SUM(calories) AS day_cals
        FROM public.meals
        WHERE user_id = v_uid AND meal_date BETWEEN v_start AND v_end
        GROUP BY meal_date
    ) d;

    SELECT COALESCE(SUM(xp_amount), 0)
    INTO v_xp_earned
    FROM public.xp_ledger
    WHERE user_id = v_uid AND created_at::date BETWEEN v_start AND v_end;

    SELECT COUNT(DISTINCT d)
    INTO v_active_days
    FROM (
        SELECT meal_date AS d FROM public.meals WHERE user_id = v_uid AND meal_date BETWEEN v_start AND v_end
        UNION
        SELECT workout_date AS d FROM public.workouts WHERE user_id = v_uid AND workout_date BETWEEN v_start AND v_end
        UNION
        SELECT activity_date AS d FROM public.running_activities WHERE user_id = v_uid AND activity_date BETWEEN v_start AND v_end
        UNION
        SELECT checkin_date AS d FROM public.workout_checkins WHERE user_id = v_uid AND checkin_date BETWEEN v_start AND v_end
    ) act;

    SELECT mood INTO v_top_mood
    FROM public.workout_checkins
    WHERE user_id = v_uid AND checkin_date BETWEEN v_start AND v_end
    GROUP BY mood
    ORDER BY COUNT(*) DESC
    LIMIT 1;

    SELECT ROUND(AVG(energy_level)::numeric, 1) INTO v_avg_energy
    FROM public.workout_checkins
    WHERE user_id = v_uid AND checkin_date BETWEEN v_start AND v_end;

    RETURN jsonb_build_object(
        'start_date', v_start,
        'end_date', v_end,
        'runsCount', v_runs_count,
        'distanceKm', v_run_km,
        'workoutsCount', v_workouts_count,
        'mealsCount', v_meals_count,
        'avgProtein', v_avg_protein,
        'avgCalories', v_avg_calories,
        'xpEarned', v_xp_earned,
        'activeDays', v_active_days,
        'topMood', v_top_mood,
        'avgEnergy', v_avg_energy
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.get_weekly_wrapped_summary(DATE) TO authenticated;

-- Extend atomic account deletion (DPDP / Apple Guideline compliance) for new social/progression tables
CREATE OR REPLACE FUNCTION public.delete_user_account()
RETURNS json AS $$
DECLARE
    uid uuid;
BEGIN
    uid := auth.uid();
    IF uid IS NULL THEN
        RAISE EXCEPTION 'Security Violation: Cannot delete account without authenticated session';
    END IF;

    DELETE FROM public.xp_ledger WHERE user_id = uid;
    DELETE FROM public.user_streaks WHERE user_id = uid;
    DELETE FROM public.workout_checkins WHERE user_id = uid;
    DELETE FROM public.friendships WHERE requester_id = uid OR addressee_id = uid;
    DELETE FROM public.challenge_participants WHERE user_id = uid;
    DELETE FROM public.weekly_challenges WHERE creator_id = uid;
    DELETE FROM public.exercise_logs WHERE user_id = uid;
    DELETE FROM public.workouts WHERE user_id = uid;
    DELETE FROM public.meals WHERE user_id = uid;
    DELETE FROM public.water_logs WHERE user_id = uid;
    DELETE FROM public.running_activities WHERE user_id = uid;
    DELETE FROM public.daily_progress WHERE user_id = uid;
    DELETE FROM public.achievements WHERE user_id = uid;
    DELETE FROM public.user_xp WHERE user_id = uid;
    DELETE FROM public.profiles WHERE user_id = uid;

    RETURN json_build_object('success', true, 'user_id', uid);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.delete_user_account() TO authenticated;
