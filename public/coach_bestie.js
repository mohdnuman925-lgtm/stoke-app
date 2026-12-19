/**
 * STOKE FITNESS — AI FITNESS BESTIE GATEWAY & CONTEXT ENRICHMENT
 * Bridges CoachScreen cleanly to POST /api/coach (Gemini AI) with graceful
 * local fallback and Bestie Mode / Pro Coach tone switching.
 */
(function (global) {
  "use strict";

  const PERSONA_STORAGE_KEY = "stoke_coach_persona_v1";

  function getPersona() {
    try {
      return localStorage.getItem(PERSONA_STORAGE_KEY) || "bestie";
    } catch {
      return "bestie";
    }
  }

  function setPersona(p) {
    const clean = p === "pro" ? "pro" : "bestie";
    try {
      localStorage.setItem(PERSONA_STORAGE_KEY, clean);
    } catch { }
    return clean;
  }

  function gatherBestieContext() {
    const uid = typeof global.dbGetCurrentUserId === "function" ? global.dbGetCurrentUserId() : null;
    const xpState = global.StokeProgression?.getStoredXpState(uid) || { level: 1, xp: 0 };
    const streakState = global.StokeProgression?.getCachedStreak(uid) || { current_streak: 0 };
    const checkin = global.StokeAvatarCheckin?.getTodayCheckin(uid) || null;
    return {
      level: xpState.level || 1,
      xp: xpState.xp || 0,
      streakDays: streakState.current_streak || 0,
      mood: checkin?.mood || null,
      energy: checkin?.energy_level || null
    };
  }

  function applyBestieVoice(localReply, athleteName, ctx, persona) {
    if (!localReply || persona === "pro") return localReply;
    const vibeIntro = ctx?.mood === "tired"
      ? `Hey ${athleteName} 🔋 — noticed your energy is ${ctx.energy || 2}/5 today, so let's keep things super sustainable & stress-free!`
      : ctx?.streakDays > 0
        ? `Let's go ${athleteName}! 🔥 You're on a **${ctx.streakDays}-day streak** (Level ${ctx.level}) — got your back on this:`
        : `Hey ${athleteName}! ⚡ Your AI Fitness Bestie is locked in with you — here's the move:`;

    const content = String(localReply.content || "");
    const prefixed = content.startsWith(vibeIntro) ? content : `${vibeIntro}\n\n${content}`;
    return {
      ...localReply,
      content: prefixed
    };
  }

  async function getCoachAccessToken() {
    try {
      if (typeof global.dbGetSession === "function") {
        const session = await global.dbGetSession();
        if (session && session.access_token && session.access_token !== "local-session-active") {
          return session.access_token;
        }
      }
      if (typeof global.getSupabaseClient === "function") {
        const sb = global.getSupabaseClient();
        if (sb && sb.auth && typeof sb.auth.getSession === "function") {
          const { data } = await sb.auth.getSession();
          if (data && data.session && data.session.access_token) {
            return data.session.access_token;
          }
        }
      }
    } catch { }
    return null;
  }

  async function requestCoachReply({ message, history = [], profile = {}, goals = {}, remaining = {}, persona = null, localGenerator = null }) {
    const activePersona = persona || getPersona();
    const ctx = gatherBestieContext();
    const athleteName = profile?.name ? profile.name.trim().split(" ")[0] : "Athlete";

    const accessToken = navigator.onLine ? await getCoachAccessToken() : null;
    if (navigator.onLine && accessToken) {
      try {
        const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 11000) : null;
        const resp = await fetch("/api/coach", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            message,
            history: (history || []).slice(-6).map((m) => ({ role: m.role, content: m.content || m.fullContent || "" })),
            profile,
            goals,
            remaining,
            persona: activePersona,
            contextExtras: ctx
          }),
          signal: controller ? controller.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (resp.ok) {
          const data = await resp.json();
          if (data && data.content) {
            const safeMeal = data.mealCard && typeof data.mealCard === "object" && data.mealCard.name ? data.mealCard : null;
            const safeWorkout = data.workoutCard && typeof data.workoutCard === "object" && data.workoutCard.title
              ? { ...data.workoutCard, exercises: Array.isArray(data.workoutCard.exercises) ? data.workoutCard.exercises : [] }
              : null;
            return {
              autoTitle: data.autoTitle || (activePersona === "bestie" ? "Bestie Chat" : "Coach Consultation"),
              content: data.content,
              mealCard: safeMeal,
              workoutCard: safeWorkout,
              suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
              source: data.source || "gemini_ai"
            };
          }
        }
      } catch (err) {
        console.warn("[StokeBestie] Falling back to offline engine:", err?.message || err);
      }
    }

    const baseLocal = typeof localGenerator === "function"
      ? localGenerator(message, history, {
          profile,
          athleteName,
          goals,
          remCal: remaining?.calories,
          remP: remaining?.protein,
          remC: remaining?.carbs,
          remF: remaining?.fat
        })
      : {
          autoTitle: "Fitness Bestie",
          content: "You've got this! Stay hydrated and hit your protein target today.",
          mealCard: null,
          workoutCard: null,
          suggestions: ["What should I eat with my remaining macros?", "Create today's workout"]
        };

    return applyBestieVoice(baseLocal, athleteName, ctx, activePersona);
  }

  global.StokeBestie = {
    getPersona,
    setPersona,
    gatherBestieContext,
    requestCoachReply
  };
})(typeof window !== "undefined" ? window : globalThis);
