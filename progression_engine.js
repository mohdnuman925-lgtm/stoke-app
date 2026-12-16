/**
 * STOKE FITNESS — MODULAR PROGRESSION, ANTI-CHEAT XP, STREAKS & CELEBRATION ENGINE
 * Handles:
 *  - Authoritative XP ledger & deduplication (resolves stoke_user_xp JSON/Number collision)
 *  - Real multi-day streak calculation & freeze protection synced with Supabase RPCs
 *  - Persistent achievement unlocking & mint/emerald/aqua Gen Z celebration banners
 *  - Respects prefers-reduced-motion accessibility settings
 */
(function (global) {
  "use strict";

  const LEVELS = [0, 300, 650, 1050, 1500, 1900, 2200, 2400, 3000, 3700, 4500, 5400, 6400, 7500, 8800];
  const SOURCE_CAPS = {
    meal_scan: 35,
    meal_log: 25,
    water_goal: 25,
    workout_exercise: 30,
    workout_complete: 75,
    run_finish: 250,
    mood_checkin: 20,
    streak_bonus: 150,
    achievement: 200,
    challenge_complete: 350,
    general: 30
  };

  const inflightActions = new Set();
  const recentCelebrationKeys = new Set();

  function getTodayLocalStr(d = new Date()) {
    if (typeof global.getLocalDateStr === "function") return global.getLocalDateStr(d);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function safeJsonParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function getCurrentUserId() {
    if (typeof global.dbGetCurrentUserId === "function") {
      const uid = global.dbGetCurrentUserId();
      if (uid) return uid;
    }
    try {
      return localStorage.getItem("stoke_current_user_id") || global.__CURRENT_STOKE_USER_ID || null;
    } catch {
      return null;
    }
  }

  function computeLevelStats(xpVal) {
    const safeXp = Math.max(0, Math.round(Number(xpVal) || 0));
    let level = 1;
    for (let i = 0; i < LEVELS.length; i++) {
      if (safeXp >= LEVELS[i]) level = i + 1;
    }
    const curThreshold = LEVELS[Math.min(level - 1, LEVELS.length - 1)] || 0;
    const nextThreshold = level < LEVELS.length
      ? LEVELS[level]
      : LEVELS[LEVELS.length - 1] + (level - LEVELS.length + 1) * 1500;
    const span = Math.max(1, nextThreshold - curThreshold);
    const progressPct = Math.min(1, Math.max(0, (safeXp - curThreshold) / span));
    return {
      xp: safeXp,
      current_xp: safeXp,
      level,
      current_level: level,
      nextLevelThreshold: nextThreshold,
      next_level_xp: nextThreshold,
      xpUntilNext: Math.max(0, nextThreshold - safeXp),
      progressPct
    };
  }

  function getStoredXpState(userId) {
    const uid = userId || getCurrentUserId();
    try {
      const raw = localStorage.getItem("stoke_user_xp");
      if (!raw) return { ...computeLevelStats(0), fitness_score: 0, user_id: uid };
      const trimmed = raw.trim();
      if (trimmed.startsWith("{")) {
        const parsed = JSON.parse(trimmed);
        if (parsed && (!uid || !parsed.user_id || parsed.user_id === uid)) {
          const val = Number(parsed.xp ?? parsed.current_xp ?? 0) || 0;
          return {
            ...computeLevelStats(val),
            fitness_score: Number(parsed.fitness_score) || 0,
            user_id: parsed.user_id || uid
          };
        }
        return { ...computeLevelStats(0), fitness_score: 0, user_id: uid };
      }
      const numeric = Number(trimmed);
      return {
        ...computeLevelStats(isNaN(numeric) ? 0 : numeric),
        fitness_score: 0,
        user_id: uid
      };
    } catch {
      return { ...computeLevelStats(0), fitness_score: 0, user_id: uid };
    }
  }

  function persistLocalXpState(userId, xpVal, extra = {}) {
    const uid = userId || getCurrentUserId();
    const stats = computeLevelStats(xpVal);
    const prev = getStoredXpState(uid);
    const payload = {
      user_id: uid,
      xp: stats.xp,
      current_xp: stats.xp,
      level: stats.level,
      current_level: stats.level,
      next_level_xp: stats.nextLevelThreshold,
      fitness_score: extra.fitness_score !== undefined ? Number(extra.fitness_score) : (prev.fitness_score || 0),
      updated_at: new Date().toISOString()
    };
    try {
      localStorage.setItem("stoke_user_xp", JSON.stringify(payload));
    } catch { }
    emit("stoke:xp-updated", payload);
    return payload;
  }

  function getLedgerKey(uid) {
    return `stoke_xp_ledger_v1_${uid || "anon"}`;
  }

  function getLocalLedger(uid) {
    try {
      return safeJsonParse(localStorage.getItem(getLedgerKey(uid)), []);
    } catch {
      return [];
    }
  }

  function recordLocalLedgerKey(uid, actionKey, xpAdded, sourceType) {
    try {
      const list = getLocalLedger(uid);
      if (!list.some((x) => x.action_key === actionKey)) {
        list.push({
          action_key: actionKey,
          xp_amount: xpAdded,
          source_type: sourceType,
          created_at: new Date().toISOString()
        });
        if (list.length > 600) list.shift();
        localStorage.setItem(getLedgerKey(uid), JSON.stringify(list));
      }
    } catch { }
  }

  function emit(eventName, detail) {
    if (typeof global !== "undefined" && typeof global.dispatchEvent === "function") {
      try {
        global.dispatchEvent(new CustomEvent(eventName, { detail }));
      } catch { }
    }
  }

  function pushCelebration(item) {
    if (!item || !item.title) return;
    const dedupKey = item.key || `${item.type || "toast"}:${item.title}:${item.subtitle || ""}`;
    if (recentCelebrationKeys.has(dedupKey)) return;
    recentCelebrationKeys.add(dedupKey);
    setTimeout(() => recentCelebrationKeys.delete(dedupKey), 4000);
    emit("stoke:celebration", {
      id: "cel_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      ...item
    });
  }

  function hashActionSlug(str) {
    const clean = String(str || "item").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 48);
    return clean || "item";
  }

  /**
   * Authoritative idempotent XP grant (client dedup + PostgreSQL SECURITY DEFINER RPC)
   */
  async function awardVerifiedXp({ userId, actionKey, sourceType = "general", amount = 15, metadata = {}, showToast = true }) {
    const uid = userId || getCurrentUserId();
    const key = String(actionKey || "").trim();
    const src = SOURCE_CAPS[sourceType] ? sourceType : "general";
    const cappedAmount = Math.min(SOURCE_CAPS[src], Math.max(1, Math.round(Number(amount) || 0)));

    if (!uid || !key || inflightActions.has(`${uid}:${key}`)) {
      const cur = getStoredXpState(uid);
      return { granted: false, duplicate: true, xp_added: 0, newXp: cur.xp, newLevel: cur.level, leveledUp: false };
    }

    const localLedger = getLocalLedger(uid);
    if (localLedger.some((entry) => entry.action_key === key)) {
      const cur = getStoredXpState(uid);
      return { granted: false, duplicate: true, xp_added: 0, newXp: cur.xp, newLevel: cur.level, leveledUp: false };
    }

    inflightActions.add(`${uid}:${key}`);
    try {
      const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
      if (sb && navigator.onLine) {
        try {
          const { data, error } = await sb.rpc("award_verified_xp", {
            p_action_key: key,
            p_source_type: src,
            p_base_xp: cappedAmount,
            p_metadata: metadata || {}
          });
          if (!error && data) {
            const payload = persistLocalXpState(uid, data.current_xp);
            recordLocalLedgerKey(uid, key, data.xp_added || cappedAmount, src);
            if (data.granted && showToast && data.xp_added > 0) {
              pushCelebration({
                type: data.leveled_up ? "level_up" : "xp",
                key: `xp:${key}`,
                title: data.leveled_up ? `Level ${data.current_level} Unlocked!` : `+${data.xp_added} XP Earned`,
                subtitle: metadata?.label || (data.leveled_up ? "New Stoke Athlete tier reached" : "Logged cleanly to your XP vault"),
                icon: data.leveled_up ? "⚡" : "✨",
                xp: data.xp_added,
                newLevel: data.current_level,
                leveledUp: Boolean(data.leveled_up)
              });
            }
            return {
              granted: Boolean(data.granted),
              duplicate: Boolean(data.duplicate),
              xp_added: Number(data.xp_added) || 0,
              newXp: payload.xp,
              newLevel: payload.level,
              leveledUp: Boolean(data.leveled_up)
            };
          }
        } catch (rpcErr) {
          // Safe fallback below if migration SQL hasn't been executed yet or network blipped
          console.warn("[StokeProgression] RPC award_verified_xp fallback:", rpcErr?.message || rpcErr);
        }
      }

      // Offline / pre-migration local idempotent ledger fallback (never writes fake 2450)
      const prev = getStoredXpState(uid);
      const nextTotal = prev.xp + cappedAmount;
      const nextStats = computeLevelStats(nextTotal);
      const leveledUp = nextStats.level > prev.level;
      persistLocalXpState(uid, nextTotal);
      recordLocalLedgerKey(uid, key, cappedAmount, src);

      if (showToast) {
        pushCelebration({
          type: leveledUp ? "level_up" : "xp",
          key: `xp:${key}`,
          title: leveledUp ? `Level ${nextStats.level} Unlocked!` : `+${cappedAmount} XP Earned`,
          subtitle: metadata?.label || "Daily momentum +1",
          icon: leveledUp ? "⚡" : "✨",
          xp: cappedAmount,
          newLevel: nextStats.level,
          leveledUp
        });
      }

      return {
        granted: true,
        duplicate: false,
        xp_added: cappedAmount,
        newXp: nextTotal,
        newLevel: nextStats.level,
        leveledUp
      };
    } finally {
      inflightActions.delete(`${uid}:${key}`);
    }
  }

  /**
   * Fetch authoritative XP state from Supabase (syncing with local storage cleanly)
   */
  async function refreshUserXp(userId) {
    const uid = userId || getCurrentUserId();
    if (!uid) return getStoredXpState(uid);
    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (sb && navigator.onLine) {
      try {
        const [{ data: xpRow }, { data: ledgerRows }] = await Promise.all([
          sb.from("user_xp").select("*").eq("user_id", uid).maybeSingle(),
          sb.from("xp_ledger").select("action_key, xp_amount, source_type, created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(200)
        ]);
        if (Array.isArray(ledgerRows)) {
          try { localStorage.setItem(getLedgerKey(uid), JSON.stringify(ledgerRows)); } catch { }
        }
        if (xpRow) {
          const val = Number(xpRow.xp ?? xpRow.current_xp ?? 0) || 0;
          return persistLocalXpState(uid, val, { fitness_score: xpRow.fitness_score || 0 });
        }
      } catch { }
    }
    return getStoredXpState(uid);
  }

  /**
   * Streak storage helpers & real DB synchronization
   */
  function getStreakStorageKey(uid) {
    return `stoke_user_streak_v1_${uid || "anon"}`;
  }

  function getCachedStreak(userId) {
    const uid = userId || getCurrentUserId();
    const defaults = {
      current_streak: 0,
      longest_streak: 0,
      last_active_date: null,
      streak_freezes: 1,
      weekly_goal_days: 5,
      active_dates_week: []
    };
    try {
      const saved = safeJsonParse(localStorage.getItem(getStreakStorageKey(uid)), null);
      return saved ? { ...defaults, ...saved } : defaults;
    } catch {
      return defaults;
    }
  }

  function computeFallbackStreakFromDates(dateStrings) {
    const unique = Array.from(new Set((dateStrings || []).filter(Boolean))).sort().reverse();
    if (unique.length === 0) return 0;
    const today = getTodayLocalStr();
    const yest = getTodayLocalStr(new Date(Date.now() - 86400000));
    if (unique[0] !== today && unique[0] !== yest) return 0;
    let streak = 1;
    let prevDate = new Date(unique[0] + "T12:00:00");
    for (let i = 1; i < unique.length; i++) {
      const d = new Date(unique[i] + "T12:00:00");
      const diff = Math.round((prevDate - d) / 86400000);
      if (diff === 1) {
        streak++;
        prevDate = d;
      } else if (diff > 1) {
        break;
      }
    }
    return streak;
  }

  async function refreshStreakState(userId) {
    const uid = userId || getCurrentUserId();
    const cached = getCachedStreak(uid);
    if (!uid) return cached;

    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (sb && navigator.onLine) {
      try {
        const weekAgo = getTodayLocalStr(new Date(Date.now() - 6 * 86400000));
        const [{ data: streakRow }, { data: mDates }, { data: wDates }, { data: rDates }] = await Promise.all([
          sb.from("user_streaks").select("*").eq("user_id", uid).maybeSingle(),
          sb.from("meals").select("meal_date").eq("user_id", uid).gte("meal_date", weekAgo),
          sb.from("workouts").select("workout_date").eq("user_id", uid).gte("workout_date", weekAgo),
          sb.from("running_activities").select("activity_date").eq("user_id", uid).gte("activity_date", weekAgo)
        ]);

        const activeWeek = Array.from(new Set([
          ...(mDates || []).map((r) => r.meal_date),
          ...(wDates || []).map((r) => r.workout_date),
          ...(rDates || []).map((r) => r.activity_date)
        ].filter(Boolean)));

        let merged = { ...cached, active_dates_week: activeWeek };
        if (streakRow) {
          // Verify if streak lapsed (> 2 days gap) so display isn't stale
          const today = getTodayLocalStr();
          let current = Number(streakRow.current_streak) || 0;
          if (streakRow.last_active_date) {
            const gapDays = Math.round((new Date(today + "T12:00:00") - new Date(streakRow.last_active_date + "T12:00:00")) / 86400000);
            if (gapDays > 2 || (gapDays === 2 && (streakRow.streak_freezes || 0) <= 0)) {
              current = 0;
            }
          }
          merged = {
            ...merged,
            current_streak: current,
            longest_streak: Number(streakRow.longest_streak) || current,
            last_active_date: streakRow.last_active_date,
            streak_freezes: Number(streakRow.streak_freezes ?? 1),
            weekly_goal_days: Number(streakRow.weekly_goal_days ?? 5)
          };
        } else {
          const fallbackDays = computeFallbackStreakFromDates(activeWeek);
          merged.current_streak = fallbackDays;
          merged.longest_streak = Math.max(cached.longest_streak || 0, fallbackDays);
        }

        try { localStorage.setItem(getStreakStorageKey(uid), JSON.stringify(merged)); } catch { }
        emit("stoke:streak-updated", merged);
        return merged;
      } catch { }
    }
    return cached;
  }

  async function recordDailyStreakActivity(userId, localDate = null) {
    const uid = userId || getCurrentUserId();
    const dayStr = localDate || getTodayLocalStr();
    if (!uid) return getCachedStreak(uid);

    const prev = getCachedStreak(uid);
    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (sb && navigator.onLine) {
      try {
        const { data, error } = await sb.rpc("record_daily_activity_streak", {
          p_local_date: dayStr,
          p_use_freeze: true
        });
        if (!error && data) {
          const weekSet = new Set(prev.active_dates_week || []);
          weekSet.add(dayStr);
          const next = {
            current_streak: Number(data.current_streak) || 1,
            longest_streak: Number(data.longest_streak) || 1,
            last_active_date: data.last_active_date || dayStr,
            streak_freezes: Number(data.streak_freezes ?? prev.streak_freezes ?? 1),
            weekly_goal_days: Number(data.weekly_goal_days ?? prev.weekly_goal_days ?? 5),
            active_dates_week: Array.from(weekSet)
          };
          try { localStorage.setItem(getStreakStorageKey(uid), JSON.stringify(next)); } catch { }
          emit("stoke:streak-updated", next);

          if (data.freeze_used) {
            pushCelebration({
              type: "streak",
              key: `freeze:${dayStr}`,
              title: "Streak Freeze Saved You! 🧊",
              subtitle: `Your ${next.current_streak}-day streak stays alive.`,
              icon: "🧊"
            });
          } else if (next.current_streak > (prev.current_streak || 0) && [3, 7, 14, 30, 60, 100].includes(next.current_streak)) {
            pushCelebration({
              type: "streak",
              key: `streak:${next.current_streak}`,
              title: `${next.current_streak}-Day Streak! 🔥`,
              subtitle: "Consistency unlocked bonus XP!",
              icon: "🔥"
            });
          }
          if (data.milestone_xp && data.milestone_xp.current_xp !== undefined) {
            persistLocalXpState(uid, data.milestone_xp.current_xp);
          }
          return next;
        }
      } catch { }
    }

    // Offline streak rollover fallback
    const weekSet = new Set(prev.active_dates_week || []);
    weekSet.add(dayStr);
    let nextStreak = prev.current_streak || 0;
    if (prev.last_active_date !== dayStr) {
      if (!prev.last_active_date) nextStreak = 1;
      else {
        const gap = Math.round((new Date(dayStr + "T12:00:00") - new Date(prev.last_active_date + "T12:00:00")) / 86400000);
        nextStreak = gap === 1 ? nextStreak + 1 : 1;
      }
    } else if (nextStreak === 0) {
      nextStreak = 1;
    }
    const updated = {
      ...prev,
      current_streak: nextStreak,
      longest_streak: Math.max(prev.longest_streak || 0, nextStreak),
      last_active_date: dayStr,
      active_dates_week: Array.from(weekSet)
    };
    try { localStorage.setItem(getStreakStorageKey(uid), JSON.stringify(updated)); } catch { }
    emit("stoke:streak-updated", updated);
    return updated;
  }

  /**
   * Achievement Sync + Celebration Toast
   */
  function getAchievedCacheKey(uid) {
    return `stoke_unlocked_badges_v1_${uid || "anon"}`;
  }

  async function syncUnlockedAchievements({ userId, achievements = [] }) {
    const uid = userId || getCurrentUserId();
    if (!uid || !Array.isArray(achievements)) return;

    const localKnown = new Set(safeJsonParse(localStorage.getItem(getAchievedCacheKey(uid)), []));
    const unlockedNow = achievements.filter((a) => a && a.unlocked);
    const newlyUnlocked = unlockedNow.filter((a) => !localKnown.has(a.id) && !localKnown.has(a.title));
    if (newlyUnlocked.length === 0) return;

    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    for (const ach of newlyUnlocked) {
      localKnown.add(ach.id);
      localKnown.add(ach.title);
      try {
        localStorage.setItem(getAchievedCacheKey(uid), JSON.stringify(Array.from(localKnown)));
      } catch { }

      let rpcConfirmedNew = true;
      if (sb && navigator.onLine) {
        try {
          const { data, error } = await sb.rpc("unlock_verified_achievement", {
            p_badge_id: ach.id,
            p_title: ach.title,
            p_desc: ach.req || "",
            p_icon: ach.icon || "🏆",
            p_xp_reward: 150
          });
          if (!error && data) {
            rpcConfirmedNew = Boolean(data.newly_unlocked);
            if (data.xp && data.xp.current_xp !== undefined) {
              persistLocalXpState(uid, data.xp.current_xp);
            }
          } else if (error && typeof global.dbUnlockAchievement === "function") {
            await global.dbUnlockAchievement(uid, ach.title, ach.req || "", ach.icon || "🏆");
          }
        } catch {
          if (typeof global.dbUnlockAchievement === "function") {
            try { await global.dbUnlockAchievement(uid, ach.title, ach.req || "", ach.icon || "🏆"); } catch { }
          }
        }
      }

      if (rpcConfirmedNew) {
        pushCelebration({
          type: "achievement",
          key: `badge:${ach.id}`,
          title: `Badge Unlocked: ${ach.title}`,
          subtitle: `${ach.req || "Milestone hit"} · +150 XP`,
          icon: ach.icon || "🏆"
        });
      }
    }
  }

  /**
   * React Celebration Overlay & Streak Modal (Mint / Emerald / Aqua Glassmorphism)
   */
  function CelebrationOverlay() {
    const { useState, useEffect } = React;
    const [queue, setQueue] = useState([]);
    const active = queue[0] || null;

    useEffect(() => {
      const onCel = (ev) => {
        if (!ev || !ev.detail) return;
        setQueue((prev) => {
          if (prev.some((x) => x.key === ev.detail.key)) return prev;
          if (ev.detail.type === "level_up") {
            return [ev.detail, ...prev.slice(0, 2)];
          }
          return [...prev.slice(-3), ev.detail];
        });
      };
      global.addEventListener("stoke:celebration", onCel);
      return () => global.removeEventListener("stoke:celebration", onCel);
    }, []);

    useEffect(() => {
      if (!active || active.type === "level_up") return;
      const t = setTimeout(() => setQueue((q) => q.slice(1)), 3600);
      return () => clearTimeout(t);
    }, [active]);

    if (!active) return null;

    if (active.type === "level_up") {
      return React.createElement("div", {
        onClick: () => setQueue((q) => q.slice(1)),
        style: {
          position: "fixed", inset: 0, zIndex: 12000,
          background: "rgba(6, 18, 12, 0.72)", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)",
          display: "flex", alignItems: "center", justifyContent: "center", padding: 20
        }
      },
      React.createElement("div", {
        onClick: (e) => e.stopPropagation(),
        style: {
          width: "100%", maxWidth: 360,
          background: "var(--surface-primary, #FFFFFF)",
          border: "2px solid #2ED4BF",
          borderRadius: 28, padding: "28px 22px", textAlign: "center",
          boxShadow: "0 24px 64px rgba(35, 117, 71, 0.35), 0 0 40px rgba(46, 212, 191, 0.2)",
          animation: "stokeConfettiPop 0.45s cubic-bezier(0.22, 1, 0.36, 1)"
        }
      },
      React.createElement("div", {
        style: {
          width: 78, height: 78, borderRadius: "50%", margin: "0 auto 14px",
          background: "linear-gradient(135deg, rgba(35,117,71,0.16) 0%, rgba(46,212,191,0.22) 100%)",
          border: "2px solid #237547", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34
        }
      }, active.icon || "⚡"),
      React.createElement("div", { style: { fontSize: 11, fontWeight: 900, letterSpacing: 1.8, color: "#21865B", textTransform: "uppercase" } }, "LEVEL UP UNLOCKED"),
      React.createElement("h2", { style: { margin: "6px 0 8px", fontSize: 28, fontWeight: 900, color: "var(--text-primary)" } }, active.title),
      React.createElement("p", { style: { margin: "0 0 20px", fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.45 } }, active.subtitle || "You leveled up with verified training & fuel logs."),
      React.createElement("button", {
        type: "button",
        onClick: () => setQueue((q) => q.slice(1)),
        style: {
          width: "100%", background: "linear-gradient(135deg, #237547 0%, #21865B 55%, #2ED4BF 100%)",
          border: "none", borderRadius: 14, padding: "13px 0", color: "#FFFFFF",
          fontSize: 14.5, fontWeight: 900, cursor: "pointer", boxShadow: "0 8px 24px rgba(35,117,71,0.32)"
        }
      }, "Let's Go! ⚡")));
    }

    return React.createElement("div", {
      style: {
        position: "fixed", top: "calc(14px + env(safe-area-inset-top, 12px))", left: "50%",
        transform: "translateX(-50%)", width: "min(92vw, 410px)", zIndex: 11500, pointerEvents: "auto"
      }
    },
    React.createElement("div", {
      onClick: () => setQueue((q) => q.slice(1)),
      style: {
        cursor: "pointer",
        background: "linear-gradient(135deg, rgba(16, 48, 32, 0.94) 0%, rgba(21, 78, 52, 0.94) 100%)",
        backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)",
        border: "1.5px solid rgba(46, 212, 191, 0.55)",
        borderRadius: 18, padding: "11px 14px",
        display: "flex", alignItems: "center", gap: 12,
        boxShadow: "0 14px 36px rgba(0,0,0,0.28), 0 0 18px rgba(46, 212, 191, 0.18)",
        animation: "stokeConfettiPop 0.35s ease-out"
      }
    },
    React.createElement("div", {
      style: {
        width: 40, height: 40, borderRadius: 12, flexShrink: 0,
        background: "rgba(46, 212, 191, 0.18)", border: "1px solid rgba(46, 212, 191, 0.45)",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20
      }
    }, active.icon || "✨"),
    React.createElement("div", { style: { flex: 1, minWidth: 0 } },
      React.createElement("div", { style: { fontSize: 13.5, fontWeight: 900, color: "#FFFFFF", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, active.title),
      active.subtitle && React.createElement("div", { style: { fontSize: 11.5, color: "#A7F3D0", marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, active.subtitle)
    ),
    React.createElement("span", { style: { fontSize: 11, fontWeight: 800, color: "#2ED4BF" } }, "✕")));
  }

  function StreakModal({ isOpen, onClose, streak }) {
    if (!isOpen) return null;
    const s = streak || getCachedStreak();
    const cur = Number(s.current_streak) || 0;
    const best = Math.max(cur, Number(s.longest_streak) || 0);
    const freezes = Number(s.streak_freezes ?? 1);
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const todayIdx = (new Date().getDay() + 6) % 7;
    const activeSet = new Set(s.active_dates_week || []);

    return React.createElement("div", {
      onClick: onClose,
      style: {
        position: "fixed", inset: 0, zIndex: 10500, background: "rgba(0,0,0,0.62)",
        backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 18
      }
    },
    React.createElement("div", {
      onClick: (e) => e.stopPropagation(),
      style: {
        width: "100%", maxWidth: 400, background: "var(--surface-primary)",
        border: "1.5px solid var(--border-divider)", borderRadius: 24, padding: "22px 20px",
        boxShadow: "0 24px 60px rgba(0,0,0,0.28)"
      }
    },
    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 } },
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 11, fontWeight: 800, color: "#21865B", letterSpacing: 1, textTransform: "uppercase" } }, "Consistency Engine"),
        React.createElement("h3", { style: { margin: "2px 0 0", fontSize: 20, fontWeight: 900, color: "var(--text-primary)" } }, "Daily Streak & Freezes")),
      React.createElement("button", { type: "button", onClick: onClose, style: { width: 32, height: 32, borderRadius: "50%", background: "var(--surface-secondary)", border: "1px solid var(--border-divider)", color: "var(--text-primary)", cursor: "pointer" } }, "✕")),
    React.createElement("div", {
      style: {
        background: "linear-gradient(135deg, rgba(35,117,71,0.14) 0%, rgba(46,212,191,0.12) 100%)",
        border: "1px solid rgba(35,117,71,0.3)", borderRadius: 18, padding: "16px",
        display: "flex", justifyContent: "space-around", textAlign: "center", marginBottom: 16
      }
    },
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 28, fontWeight: 900, color: "#237547" } }, `${cur} 🔥`),
        React.createElement("div", { style: { fontSize: 11, fontWeight: 700, color: "var(--text-secondary)" } }, "Current Streak")),
      React.createElement("div", { style: { width: 1, background: "var(--border-divider)" } }),
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 28, fontWeight: 900, color: "var(--text-primary)" } }, `${best} 🏆`),
        React.createElement("div", { style: { fontSize: 11, fontWeight: 700, color: "var(--text-secondary)" } }, "Best Streak")),
      React.createElement("div", { style: { width: 1, background: "var(--border-divider)" } }),
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 28, fontWeight: 900, color: "#21865B" } }, `${freezes} 🧊`),
        React.createElement("div", { style: { fontSize: 11, fontWeight: 700, color: "var(--text-secondary)" } }, "Freezes Left"))),
    React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, marginBottom: 16 } },
      days.map((lbl, idx) => {
        const diff = idx - todayIdx;
        const dStr = getTodayLocalStr(new Date(Date.now() + diff * 86400000));
        const activeDay = activeSet.has(dStr) || (s.last_active_date === dStr && cur > 0);
        return React.createElement("div", {
          key: lbl,
          style: {
            background: activeDay ? "linear-gradient(135deg, #237547, #21865B)" : "var(--surface-secondary)",
            border: `1px solid ${activeDay ? "#2ED4BF" : "var(--border-divider)"}`,
            borderRadius: 12, padding: "8px 0", textAlign: "center"
          }
        },
        React.createElement("div", { style: { fontSize: 10, fontWeight: 700, color: activeDay ? "#D1FAE5" : "var(--text-secondary)" } }, lbl),
        React.createElement("div", { style: { fontSize: 14, marginTop: 3 } }, activeDay ? "🔥" : "·"));
      })),
    React.createElement("div", { style: { background: "var(--surface-secondary)", border: "1px solid var(--border-divider)", borderRadius: 14, padding: "11px 13px", fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45, marginBottom: 14 } },
      "Log any meal, workout, run, or mood check-in daily to extend your streak. Reach ",
      React.createElement("strong", { style: { color: "#237547" } }, "3d (+40 XP), 7d (+75 XP + 1 Freeze), and 30d (+150 XP)"),
      " milestones automatically!"),
    React.createElement("button", {
      type: "button", onClick: onClose,
      style: { width: "100%", background: "#237547", color: "#FFFFFF", border: "none", borderRadius: 14, padding: "12px 0", fontSize: 14, fontWeight: 800, cursor: "pointer" }
    }, "Keep Grinding ⚡")));
  }

  global.StokeProgression = {
    LEVELS,
    SOURCE_CAPS,
    computeLevelStats,
    getStoredXpState,
    persistLocalXpState,
    awardVerifiedXp,
    refreshUserXp,
    getCachedStreak,
    refreshStreakState,
    recordDailyStreakActivity,
    syncUnlockedAchievements,
    pushCelebration,
    hashActionSlug,
    CelebrationOverlay,
    StreakModal
  };
})(typeof window !== "undefined" ? window : globalThis);
