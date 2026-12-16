/**
 * STOKE FITNESS — CUSTOMIZABLE FITNESS AVATAR & MOOD / ENERGY CHECK-IN MODULE
 * Modular React UI (Mint / Emerald / Aqua Glassmorphism):
 *  - <StokeAvatar /> SVG badge renderer across Home, Profile, Squad, and Wrapped
 *  - <AvatarStudioModal /> persistent customization (saved to profiles.avatar_config)
 *  - <MoodCheckinCard /> daily / pre-workout mood & energy check-in (+15 verified XP/day)
 */
(function (global) {
  "use strict";

  const BG_PALETTES = [
    { id: "emerald", label: "Stoke Emerald", grad: ["#14532D", "#237547"], accent: "#6EE7B7" },
    { id: "aqua", label: "Deep Aqua", grad: ["#0F766E", "#2ED4BF"], accent: "#CCFBF1" },
    { id: "mint", label: "Fresh Mint", grad: ["#065F46", "#34D399"], accent: "#ECFDF5" },
    { id: "aurora", label: "Northern Glow", grad: ["#134E4A", "#2563EB"], accent: "#7DD3FC" },
    { id: "obsidian", label: "Midnight Volt", grad: ["#0F172A", "#1E293B"], accent: "#2ED4BF" },
    { id: "solar", label: "Golden Grind", grad: ["#1B5E36", "#D97706"], accent: "#FDE68A" }
  ];

  const CHARACTERS = [
    { id: "initial", label: "Monogram", icon: "A" },
    { id: "bolt", label: "Bolt", icon: "⚡" },
    { id: "flame", label: "Ignite", icon: "🔥" },
    { id: "sprint", label: "Strider", icon: "🏃" },
    { id: "lift", label: "Titan", icon: "🏋️" },
    { id: "zen", label: "Flow", icon: "🪷" },
    { id: "crown", label: "MVP", icon: "👑" },
    { id: "spark", label: "Aurora", icon: "✨" }
  ];

  const FRAMES = [
    { id: "none", label: "Clean", minLevel: 1, ring: "rgba(255,255,255,0.28)" },
    { id: "aura", label: "Mint Aura", minLevel: 1, ring: "#2ED4BF" },
    { id: "neon", label: "Emerald Pulse", minLevel: 2, ring: "#34D399" },
    { id: "champion", label: "Apex Halo", minLevel: 5, ring: "#FBBF24" }
  ];

  const ACCESSORIES = [
    { id: "none", label: "None", badge: "" },
    { id: "headband", label: "Sweatband", badge: "💪" },
    { id: "spark", label: "Sparkle", badge: "✨" },
    { id: "leaf", label: "Clean Fuel", badge: "🌿" },
    { id: "star", label: "All-Star", badge: "⭐" }
  ];

  const MOODS = [
    { id: "hyped", emoji: "🔥", label: "Hyped", tip: "High-output day — push an extra rep or sprint interval!" },
    { id: "focused", emoji: "🎯", label: "Locked In", tip: "Dialed mindset — lock in clean form and hit your protein target." },
    { id: "chill", emoji: "🌊", label: "Chill", tip: "Steady energy — smooth Zone 2 pace or controlled hypertrophy." },
    { id: "tired", emoji: "🔋", label: "Low Battery", tip: "Listen to your body — prioritize hydration, mobility, and recovery." },
    { id: "stressed", emoji: "🧠", label: "Heavy Head", tip: "Keep movement therapeutic — a brisk outdoor walk clears stress fast." }
  ];

  const DEFAULT_AVATAR = { character: "bolt", bg: "emerald", frame: "aura", accessory: "none" };

  function normalizeAvatarConfig(cfg) {
    if (!cfg || typeof cfg !== "object") return { ...DEFAULT_AVATAR };
    return {
      character: CHARACTERS.some((c) => c.id === cfg.character) ? cfg.character : DEFAULT_AVATAR.character,
      bg: BG_PALETTES.some((b) => b.id === cfg.bg) ? cfg.bg : DEFAULT_AVATAR.bg,
      frame: FRAMES.some((f) => f.id === cfg.frame) ? cfg.frame : DEFAULT_AVATAR.frame,
      accessory: ACCESSORIES.some((a) => a.id === cfg.accessory) ? cfg.accessory : DEFAULT_AVATAR.accessory
    };
  }

  function StokeAvatar({ config, name = "Athlete", size = 38, onClick = null, showEditDot = false }) {
    const c = normalizeAvatarConfig(config);
    const pal = BG_PALETTES.find((p) => p.id === c.bg) || BG_PALETTES[0];
    const frm = FRAMES.find((f) => f.id === c.frame) || FRAMES[1];
    const ch = CHARACTERS.find((x) => x.id === c.character) || CHARACTERS[0];
    const acc = ACCESSORIES.find((a) => a.id === c.accessory) || ACCESSORIES[0];
    const letter = (name && String(name).trim() ? String(name).trim().charAt(0) : "A").toUpperCase();
    const glyph = c.character === "initial" ? letter : ch.icon;

    return React.createElement("div", {
      onClick: onClick || undefined,
      role: onClick ? "button" : undefined,
      "aria-label": onClick ? "Customize Fitness Avatar" : `${name} Avatar`,
      style: {
        width: size,
        height: size,
        borderRadius: "50%",
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        cursor: onClick ? "pointer" : "default",
        background: `linear-gradient(135deg, ${pal.grad[0]} 0%, ${pal.grad[1]} 100%)`,
        border: c.frame === "none" ? `1.5px solid ${frm.ring}` : `2px solid ${frm.ring}`,
        boxShadow: c.frame !== "none" ? `0 0 ${Math.round(size * 0.35)}px ${frm.ring}55, var(--shadow-sm)` : "var(--shadow-sm)",
        color: "#FFFFFF",
        userSelect: "none",
        transition: "transform 0.18s ease"
      }
    },
    React.createElement("span", {
      style: {
        fontSize: c.character === "initial" ? Math.round(size * 0.44) : Math.round(size * 0.48),
        fontWeight: 900,
        lineHeight: 1,
        color: c.character === "initial" ? "#FFFFFF" : pal.accent
      }
    }, glyph),
    acc.badge && React.createElement("span", {
      style: {
        position: "absolute",
        top: -Math.round(size * 0.1),
        right: -Math.round(size * 0.1),
        fontSize: Math.max(10, Math.round(size * 0.32)),
        lineHeight: 1,
        filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.45))"
      }
    }, acc.badge),
    showEditDot && React.createElement("span", {
      style: {
        position: "absolute",
        bottom: -2,
        right: -2,
        width: Math.max(14, Math.round(size * 0.34)),
        height: Math.max(14, Math.round(size * 0.34)),
        borderRadius: "50%",
        background: "#237547",
        border: "1.5px solid #FFFFFF",
        color: "#FFFFFF",
        fontSize: Math.max(8, Math.round(size * 0.2)),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 800
      }
    }, "✎"));
  }

  function AvatarStudioModal({ isOpen, onClose, profile, setProfile, userLevel = 1 }) {
    const { useState, useEffect } = React;
    const [draft, setDraft] = useState(() => normalizeAvatarConfig(profile?.avatar_config));
    const [saving, setSaving] = useState(false);

    useEffect(() => {
      if (isOpen) {
        setDraft(normalizeAvatarConfig(profile?.avatar_config));
      }
    }, [isOpen, profile?.avatar_config]);

    if (!isOpen) return null;

    async function handleSaveAvatar() {
      setSaving(true);
      const nextProf = { ...(profile || {}), avatar_config: draft };
      if (typeof setProfile === "function") setProfile(nextProf);
      try {
        localStorage.setItem("stoke_profile", JSON.stringify(nextProf));
      } catch { }

      const uid = global.dbGetCurrentUserId ? global.dbGetCurrentUserId() : global.__CURRENT_STOKE_USER_ID;
      if (uid && typeof global.dbUpdateProfile === "function") {
        try {
          await global.dbUpdateProfile(uid, { avatar_config: draft });
        } catch { }
      }
      setSaving(false);
      if (global.StokeProgression) {
        global.StokeProgression.pushCelebration({
          type: "avatar",
          key: `avatar:${Date.now()}`,
          title: "Avatar Look Updated! ✨",
          subtitle: "Synced to your Athlete Card & Squad profile",
          icon: "🪪"
        });
      }
      onClose();
    }

    return React.createElement("div", {
      onClick: onClose,
      style: {
        position: "fixed", inset: 0, zIndex: 10800, background: "rgba(0,0,0,0.68)",
        backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16
      }
    },
    React.createElement("div", {
      onClick: (e) => e.stopPropagation(),
      style: {
        width: "100%", maxWidth: 430, maxHeight: "90vh", overflowY: "auto",
        background: "var(--surface-primary)", border: "1.5px solid var(--border-divider)",
        borderRadius: 26, padding: "22px 20px", boxShadow: "0 24px 60px rgba(0,0,0,0.3)"
      }
    },
    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 } },
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 10.5, fontWeight: 900, color: "#21865B", letterSpacing: 1.2, textTransform: "uppercase" } }, "Avatar Studio"),
        React.createElement("h3", { style: { margin: "2px 0 0", fontSize: 19, fontWeight: 900, color: "var(--text-primary)" } }, "Customize Your Vibe")),
      React.createElement("button", { type: "button", onClick: onClose, style: { width: 32, height: 32, borderRadius: "50%", background: "var(--surface-secondary)", border: "1px solid var(--border-divider)", color: "var(--text-primary)", cursor: "pointer" } }, "✕")),

    React.createElement("div", {
      style: {
        background: "linear-gradient(135deg, rgba(35,117,71,0.12) 0%, rgba(46,212,191,0.12) 100%)",
        border: "1px solid rgba(35,117,71,0.28)", borderRadius: 20, padding: "18px",
        display: "flex", flexDirection: "column", alignItems: "center", gap: 10, marginBottom: 18
      }
    },
    React.createElement(StokeAvatar, { config: draft, name: profile?.name || "Athlete", size: 84 }),
    React.createElement("div", { style: { fontSize: 14, fontWeight: 900, color: "var(--text-primary)" } }, profile?.name || "Athlete"),
    React.createElement("div", { style: { fontSize: 11, fontWeight: 700, color: "#21865B" } }, `Level ${userLevel} · Shown across Squad & Wrapped`)),

    // Style Picker
    React.createElement("div", { style: { marginBottom: 14 } },
      React.createElement("div", { style: { fontSize: 11, fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: 8 } }, "Core Icon"),
      React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 } },
        CHARACTERS.map((ch) => {
          const active = draft.character === ch.id;
          return React.createElement("button", {
            key: ch.id, type: "button",
            onClick: () => setDraft((d) => ({ ...d, character: ch.id })),
            style: {
              padding: "9px 4px", borderRadius: 12, cursor: "pointer",
              background: active ? "rgba(35,117,71,0.16)" : "var(--surface-secondary)",
              border: `1.5px solid ${active ? "#237547" : "var(--border-divider)"}`,
              color: "var(--text-primary)", display: "flex", flexDirection: "column", alignItems: "center", gap: 3
            }
          },
          React.createElement("span", { style: { fontSize: 18, fontWeight: 900 } }, ch.id === "initial" ? (profile?.name || "A").trim().charAt(0).toUpperCase() : ch.icon),
          React.createElement("span", { style: { fontSize: 10, fontWeight: 700, color: active ? "#237547" : "var(--text-secondary)" } }, ch.label));
        }))),

    // Background Gradient Picker
    React.createElement("div", { style: { marginBottom: 14 } },
      React.createElement("div", { style: { fontSize: 11, fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: 8 } }, "Aurora Aura Palette"),
      React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 } },
        BG_PALETTES.map((p) => {
          const active = draft.bg === p.id;
          return React.createElement("button", {
            key: p.id, type: "button",
            onClick: () => setDraft((d) => ({ ...d, bg: p.id })),
            style: {
              padding: "8px 8px", borderRadius: 12, cursor: "pointer",
              background: active ? "rgba(35,117,71,0.14)" : "var(--surface-secondary)",
              border: `1.5px solid ${active ? "#2ED4BF" : "var(--border-divider)"}`,
              display: "flex", alignItems: "center", gap: 7
            }
          },
          React.createElement("span", { style: { width: 18, height: 18, borderRadius: "50%", background: `linear-gradient(135deg, ${p.grad[0]}, ${p.grad[1]})`, flexShrink: 0 } }),
          React.createElement("span", { style: { fontSize: 10.5, fontWeight: 700, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.label));
        }))),

    // Frame Ring Picker
    React.createElement("div", { style: { marginBottom: 14 } },
      React.createElement("div", { style: { fontSize: 11, fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: 8 } }, "Border Aura"),
      React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 } },
        FRAMES.map((f) => {
          const unlocked = userLevel >= f.minLevel;
          const active = draft.frame === f.id;
          return React.createElement("button", {
            key: f.id, type: "button",
            disabled: !unlocked,
            onClick: () => unlocked && setDraft((d) => ({ ...d, frame: f.id })),
            style: {
              padding: "9px 10px", borderRadius: 12,
              cursor: unlocked ? "pointer" : "not-allowed",
              opacity: unlocked ? 1 : 0.55,
              background: active ? "rgba(35,117,71,0.15)" : "var(--surface-secondary)",
              border: `1.5px solid ${active ? f.ring : "var(--border-divider)"}`,
              color: "var(--text-primary)", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11.5, fontWeight: 800
            }
          },
          React.createElement("span", null, f.label),
          React.createElement("span", { style: { fontSize: 10, color: unlocked ? "#21865B" : "var(--text-secondary)" } }, unlocked ? (active ? "Active" : "Select") : `Lvl ${f.minLevel}`));
        }))),

    // Flair Accessory Picker
    React.createElement("div", { style: { marginBottom: 18 } },
      React.createElement("div", { style: { fontSize: 11, fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: 8 } }, "Flair Tag"),
      React.createElement("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" } },
        ACCESSORIES.map((a) => {
          const active = draft.accessory === a.id;
          return React.createElement("button", {
            key: a.id, type: "button",
            onClick: () => setDraft((d) => ({ ...d, accessory: a.id })),
            style: {
              padding: "7px 11px", borderRadius: 999, cursor: "pointer",
              background: active ? "#237547" : "var(--surface-secondary)",
              border: `1px solid ${active ? "#237547" : "var(--border-divider)"}`,
              color: active ? "#FFFFFF" : "var(--text-primary)", fontSize: 11.5, fontWeight: 700
            }
          }, a.badge ? `${a.badge} ${a.label}` : a.label);
        }))),

    React.createElement("button", {
      type: "button", onClick: handleSaveAvatar, disabled: saving,
      style: {
        width: "100%", background: "linear-gradient(135deg, #237547 0%, #21865B 100%)",
        color: "#FFFFFF", border: "none", borderRadius: 14, padding: "13px 0",
        fontSize: 14, fontWeight: 800, cursor: "pointer", boxShadow: "0 8px 22px rgba(35,117,71,0.28)"
      }
    }, saving ? "Saving..." : "Save Avatar Look ✨")));
  }

  /**
   * Mood & Energy Check-in Data Helpers
   */
  function getTodayKey() {
    if (typeof global.getLocalDateStr === "function") return global.getLocalDateStr();
    return new Date().toISOString().split("T")[0];
  }

  function getCheckinCacheKey(uid) {
    return `stoke_checkins_v1_${uid || "anon"}`;
  }

  function getTodayCheckin(uid) {
    const today = getTodayKey();
    try {
      const list = JSON.parse(localStorage.getItem(getCheckinCacheKey(uid)) || "[]");
      return list.find((c) => c.checkin_date === today) || null;
    } catch {
      return null;
    }
  }

  async function refreshTodayCheckin(uid) {
    const actualId = uid || (global.dbGetCurrentUserId ? global.dbGetCurrentUserId() : null);
    if (!actualId) return null;
    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    const today = getTodayKey();
    if (sb && navigator.onLine) {
      try {
        const { data } = await sb.from("workout_checkins")
          .select("*")
          .eq("user_id", actualId)
          .eq("checkin_date", today)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data) {
          saveLocalCheckin(actualId, data);
          return data;
        }
      } catch { }
    }
    return getTodayCheckin(actualId);
  }

  function saveLocalCheckin(uid, entry) {
    try {
      const key = getCheckinCacheKey(uid);
      const list = JSON.parse(localStorage.getItem(key) || "[]").filter((x) => x.checkin_date !== entry.checkin_date);
      list.unshift(entry);
      localStorage.setItem(key, JSON.stringify(list.slice(0, 30)));
    } catch { }
    try {
      global.dispatchEvent(new CustomEvent("stoke:checkin-updated", { detail: entry }));
    } catch { }
  }

  async function submitCheckin({ userId, mood, energy, soreness = 2, context = "daily", note = "" }) {
    const uid = userId || (global.dbGetCurrentUserId ? global.dbGetCurrentUserId() : null);
    const today = getTodayKey();
    if (!uid) return { success: false, error: "Sign in required" };

    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (sb && navigator.onLine) {
      try {
        const { data, error } = await sb.rpc("log_workout_checkin", {
          p_mood: mood,
          p_energy: energy,
          p_soreness: soreness,
          p_context: context,
          p_note: note || "",
          p_local_date: today
        });
        if (!error && data?.checkin) {
          saveLocalCheckin(uid, data.checkin);
          if (data.xp && data.xp.current_xp !== undefined && global.StokeProgression) {
            global.StokeProgression.persistLocalXpState(uid, data.xp.current_xp);
            if (data.xp.granted) {
              global.StokeProgression.pushCelebration({
                type: data.xp.leveled_up ? "level_up" : "xp",
                key: `checkin:${today}`,
                title: data.xp.leveled_up ? `Level ${data.xp.current_level} Unlocked!` : "+15 XP Vibe Check-In!",
                subtitle: "Mood & energy synced to Coach Bestie",
                icon: MOODS.find((m) => m.id === mood)?.emoji || "⚡",
                newLevel: data.xp.current_level
              });
            }
          }
          if (data.streak && global.StokeProgression) {
            await global.StokeProgression.refreshStreakState(uid);
          }
          return { success: true, checkin: data.checkin };
        }
      } catch { }
    }

    // Offline / pre-migration local fallback
    const entry = {
      id: "chk_" + Date.now(),
      user_id: uid,
      checkin_date: today,
      mood,
      energy_level: energy,
      soreness_level: soreness,
      context,
      note,
      created_at: new Date().toISOString()
    };
    saveLocalCheckin(uid, entry);
    if (global.StokeProgression) {
      await global.StokeProgression.awardVerifiedXp({
        userId: uid,
        actionKey: `checkin_${today}`,
        sourceType: "mood_checkin",
        amount: 15,
        metadata: { label: "Daily Vibe & Energy Check-In", mood, energy }
      });
      await global.StokeProgression.recordDailyStreakActivity(uid, today);
    }
    return { success: true, checkin: entry };
  }

  function MoodCheckinCard({ userId, compact = false, context = "daily", onAskBestie = null, profile = null, fitnessScore = null, onOpenAvatar = null }) {
    const { useState, useEffect } = React;
    const [checkin, setCheckin] = useState(() => getTodayCheckin(userId));
    const [selectedMood, setSelectedMood] = useState(checkin?.mood || "focused");
    const [energy, setEnergy] = useState(checkin?.energy_level || 4);
    const [expanded, setExpanded] = useState(!checkin && !compact);
    const [auraTint, setAuraTint] = useState(() => {
      try { return localStorage.getItem("stoke_body_aura_tint") || "natural"; } catch { return "natural"; }
    });
    const [saving, setSaving] = useState(false);

    useEffect(() => {
      let cancelled = false;
      refreshTodayCheckin(userId).then((res) => {
        if (!cancelled && res) {
          setCheckin(res);
          setSelectedMood(res.mood);
          setEnergy(res.energy_level);
          if (compact) setExpanded(false);
        }
      });
      const onUpd = (e) => {
        if (e?.detail && !cancelled) {
          setCheckin(e.detail);
          setSelectedMood(e.detail.mood);
          setEnergy(e.detail.energy_level);
        }
      };
      global.addEventListener("stoke:checkin-updated", onUpd);
      return () => {
        cancelled = true;
        global.removeEventListener("stoke:checkin-updated", onUpd);
      };
    }, [userId]);

    const activeMoodId = expanded ? selectedMood : (checkin?.mood || selectedMood);
    const moodMeta = MOODS.find((m) => m.id === activeMoodId) || MOODS[1];
    const activeEnergy = expanded ? energy : (checkin?.energy_level || energy);
    const readinessPct = checkin
      ? Math.min(100, Math.max(20, Math.round((checkin.energy_level * 20 + (Number(fitnessScore) || checkin.energy_level * 20)) / 2)))
      : activeEnergy * 20;

    async function handleSave(moodOverride = null, energyOverride = null) {
      const m = moodOverride || selectedMood;
      const e = energyOverride || energy;
      setSaving(true);
      const res = await submitCheckin({ userId, mood: m, energy: e, context });
      setSaving(false);
      if (res.success) {
        setCheckin(res.checkin);
        setExpanded(false);
      }
    }

    function cycleBodyColor() {
      const order = ["natural", "emerald", "aqua"];
      const next = order[(order.indexOf(auraTint) + 1) % order.length];
      setAuraTint(next);
      try { localStorage.setItem("stoke_body_aura_tint", next); } catch { }
    }

    // Compact collapsible card for WorkoutScreen
    if (compact) {
      if (checkin && !expanded) {
        return React.createElement("div", {
          style: {
            background: "var(--surface-primary)",
            border: "1.5px solid var(--border-divider)",
            borderRadius: 20, padding: "12px 14px", marginBottom: 14,
            boxShadow: "0 6px 20px rgba(35, 117, 71, 0.06)"
          }
        },
        React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 } },
          React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10, minWidth: 0 } },
            React.createElement("img", {
              src: "athlete_body_avatar.png", alt: "Athlete Avatar",
              style: { width: 34, height: 42, objectFit: "contain", flexShrink: 0, filter: "drop-shadow(0 2px 6px rgba(35,117,71,0.28))" }
            }),
            React.createElement("div", { style: { minWidth: 0 } },
              React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" } },
                React.createElement("span", { style: { fontSize: 13.5, fontWeight: 900, color: "var(--text-primary)" } }, `Vibe: ${moodMeta.label} ${moodMeta.emoji}`),
                React.createElement("span", { style: { fontSize: 10.5, fontWeight: 800, color: "#21865B", background: "rgba(33,134,91,0.14)", padding: "2px 7px", borderRadius: 999 } }, `Energy ${checkin.energy_level}/5 ⚡`)),
              React.createElement("div", { style: { fontSize: 11, color: "var(--text-secondary)", marginTop: 2 } }, moodMeta.tip))),
          React.createElement("button", {
            type: "button", onClick: () => setExpanded(true),
            style: { background: "var(--surface-secondary)", color: "var(--text-secondary)", border: "1px solid var(--border-divider)", borderRadius: 10, padding: "6px 9px", fontSize: 11, fontWeight: 700, cursor: "pointer", flexShrink: 0 }
          }, "Update")));
      }
    }

    // Hero Dribbble-inspired Feeling & 3D Muscular Athlete Avatar Card on Home (Mint / Emerald / Aqua)
    const auraBg = auraTint === "aqua"
      ? "radial-gradient(circle at 74% 48%, rgba(46, 212, 191, 0.36), rgba(33, 134, 91, 0.12) 60%, transparent 78%)"
      : auraTint === "emerald"
        ? "radial-gradient(circle at 74% 48%, rgba(52, 211, 153, 0.38), rgba(35, 117, 71, 0.14) 60%, transparent 78%)"
        : "radial-gradient(circle at 74% 48%, rgba(110, 231, 183, 0.28), rgba(46, 212, 191, 0.10) 60%, transparent 78%)";

    const imgFilter = auraTint === "aqua"
      ? "saturate(1.12) hue-rotate(-6deg) drop-shadow(0 10px 22px rgba(46, 212, 191, 0.35))"
      : auraTint === "emerald"
        ? "saturate(1.18) drop-shadow(0 10px 22px rgba(35, 117, 71, 0.42))"
        : "saturate(1.15) contrast(1.04) drop-shadow(0 10px 22px rgba(35, 117, 71, 0.26))";

    const statusLine = checkin
      ? (activeEnergy >= 4 ? `You're crushing it · ${moodMeta.label}` : activeEnergy === 3 ? `You're doing well · ${moodMeta.label}` : `Recover & recharge · ${moodMeta.label}`)
      : `Select energy · ${moodMeta.label}`;

    const totalTicks = 21;
    const activeTickIdx = Math.min(totalTicks - 1, Math.max(0, Math.round((readinessPct / 100) * (totalTicks - 1))));

    return React.createElement("div", {
      style: {
        background: "var(--surface-primary)",
        border: "1.5px solid rgba(46, 212, 191, 0.36)",
        borderRadius: 24,
        padding: "16px 15px 15px",
        marginBottom: 14,
        boxShadow: "0 10px 28px rgba(35, 117, 71, 0.10)",
        position: "relative",
        overflow: "hidden"
      }
    },
    // Soft Aurora Mint/Aqua Ambient Glow behind the 3D Athlete Figure
    React.createElement("div", {
      style: { position: "absolute", inset: 0, background: auraBg, pointerEvents: "none" }
    }),

    // Top Split: Headline + Mood Pills (Left) & Full-Color 3D Muscular Avatar (Right)
    React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 8,
        position: "relative",
        zIndex: 2
      }
    },
    React.createElement("div", { style: { flex: 1, minWidth: 0, paddingBottom: 10 } },
      React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 6 } },
        React.createElement("span", {
          style: {
            fontSize: 10, fontWeight: 900, letterSpacing: 0.7, textTransform: "uppercase",
            color: "#1B5E36", background: "rgba(110, 231, 183, 0.32)",
            border: "1px solid rgba(35, 117, 71, 0.25)", padding: "2px 8px", borderRadius: 999
          }
        }, checkin ? "Vibe Logged ✓" : "Daily Check-In · +15 XP"),
        React.createElement("button", {
          type: "button", onClick: cycleBodyColor, title: "Switch Avatar Aura Color",
          style: {
            background: "var(--surface-secondary)", border: "1px solid var(--border-divider)",
            borderRadius: 999, padding: "2px 8px", fontSize: 10, fontWeight: 800,
            color: "#21865B", cursor: "pointer"
          }
        }, `🎨 ${auraTint === "aqua" ? "Aqua" : auraTint === "emerald" ? "Emerald" : "Full Color"}`)),

      React.createElement("h3", {
        style: {
          margin: "0 0 10px", fontSize: 21, fontWeight: 900, lineHeight: 1.12,
          letterSpacing: -0.6, color: "var(--text-primary)"
        }
      }, "How are you feeling today?"),

      // 5 Mood Selector Pills
      React.createElement("div", { style: { display: "flex", flexWrap: "wrap", gap: 5 } },
        MOODS.map((m) => {
          const active = selectedMood === m.id;
          return React.createElement("button", {
            key: m.id, type: "button",
            onClick: () => { setSelectedMood(m.id); setExpanded(true); },
            style: {
              padding: "5px 8px", borderRadius: 999, cursor: "pointer",
              background: active ? "#237547" : "var(--surface-secondary)",
              border: `1px solid ${active ? "#237547" : "var(--border-divider)"}`,
              color: active ? "#FFFFFF" : "var(--text-primary)",
              fontSize: 10.5, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 3,
              transition: "all 0.15s ease"
            }
          },
          React.createElement("span", { style: { fontSize: 12 } }, m.emoji),
          React.createElement("span", null, m.label));
        }))),

    // Right: Crisp Transparent 3D Muscular Anatomy Figure
    React.createElement("div", {
      onClick: onOpenAvatar || cycleBodyColor,
      role: "button",
      "aria-label": "Athlete Muscle Avatar",
      style: {
        width: compact ? 86 : 136,
        flexShrink: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-end",
        marginBottom: -10,
        marginRight: -4,
        cursor: "pointer"
      }
    },
    React.createElement("img", {
      src: "athlete_body_avatar.png",
      alt: "Athletic Muscular Avatar",
      style: {
        width: "100%",
        height: "auto",
        maxHeight: 205,
        objectFit: "contain",
        filter: imgFilter,
        transition: "filter 0.25s ease",
        pointerEvents: "none"
      }
    }))),

    // Lower Dribbble Readiness & Energy Card (Harmonized Mint -> Emerald -> Aqua Gradient)
    React.createElement("div", {
      style: {
        position: "relative", zIndex: 3,
        background: "linear-gradient(135deg, #CCFBF1 0%, #86EFAC 45%, #34D399 100%)",
        borderRadius: 20, padding: "13px 14px",
        border: "1px solid rgba(255, 255, 255, 0.55)",
        boxShadow: "0 10px 24px rgba(35, 117, 71, 0.20)"
      }
    },
    // Banner Header: Circular Avatar + Status + White Percentage Pill
    React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 } },
      React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 9, minWidth: 0 } },
        React.createElement(StokeAvatar, {
          config: profile?.avatar_config,
          name: profile?.name || "Athlete",
          size: 36,
          onClick: onOpenAvatar || undefined
        }),
        React.createElement("div", { style: { minWidth: 0 } },
          React.createElement("div", { style: { fontSize: 13.5, fontWeight: 900, color: "#052E16", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, statusLine),
          React.createElement("div", { style: { fontSize: 10.5, fontWeight: 700, color: "#064E3B" } }, moodMeta.tip.split("—")[0].trim()))),
      React.createElement("span", {
        style: {
          background: "#FFFFFF", color: "#052E16", borderRadius: 999,
          padding: "5px 12px", fontSize: 12, fontWeight: 900, flexShrink: 0,
          boxShadow: "0 2px 8px rgba(5, 46, 22, 0.14)"
        }
      }, `${readinessPct}%`)),

    // Dribbble Acoustic/Rhythm Tick Marks
    React.createElement("div", {
      style: { display: "flex", alignItems: "center", justifyContent: "space-between", height: 24, marginBottom: 8, padding: "0 2px" }
    },
    Array.from({ length: totalTicks }).map((_, idx) => {
      const isCursor = idx === activeTickIdx;
      const isPassed = idx <= activeTickIdx;
      const waveH = isCursor ? 22 : (idx % 3 === 0 ? 17 : idx % 2 === 0 ? 12 : 8);
      return React.createElement("span", {
        key: idx,
        style: {
          width: isCursor ? 3 : 2,
          height: waveH,
          borderRadius: 999,
          background: isCursor ? "#042315" : (isPassed ? "rgba(5, 46, 22, 0.65)" : "rgba(5, 46, 22, 0.25)"),
          transition: "all 0.2s ease"
        }
      });
    })),

    // Interactive 1..5 Energy Progress Slider + Action Row
    React.createElement("div", {
      style: {
        height: 14, borderRadius: 999, background: "rgba(255, 255, 255, 0.68)",
        padding: 2, position: "relative", overflow: "hidden", marginBottom: 10
      }
    },
    React.createElement("div", {
      style: {
        height: "100%", width: `${activeEnergy * 20}%`,
        borderRadius: 999, background: "#052E16",
        transition: "width 0.25s ease"
      }
    })),

    React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, flexWrap: "wrap" } },
      React.createElement("div", { style: { display: "flex", gap: 4, flex: 1, minWidth: 160 } },
        [1, 2, 3, 4, 5].map((lvl) => {
          const active = lvl === activeEnergy;
          return React.createElement("button", {
            key: lvl, type: "button",
            onClick: () => { setEnergy(lvl); setExpanded(true); },
            style: {
              flex: 1, padding: "5px 0", borderRadius: 9, cursor: "pointer",
              background: active ? "#052E16" : "rgba(255, 255, 255, 0.62)",
              border: `1px solid ${active ? "#052E16" : "rgba(5, 46, 22, 0.16)"}`,
              color: active ? "#A7F3D0" : "#052E16",
              fontSize: 10.5, fontWeight: 900
            }
          }, `${lvl}⚡`);
        })),
      React.createElement("div", { style: { display: "flex", gap: 5 } },
        onAskBestie && React.createElement("button", {
          type: "button",
          onClick: () => onAskBestie(`I'm feeling ${moodMeta.label} today with ${activeEnergy}/5 energy. Adapt my workout or recovery vibe!`),
          style: {
            background: "#FFFFFF", color: "#052E16", border: "none",
            borderRadius: 10, padding: "6px 10px", fontSize: 11, fontWeight: 900, cursor: "pointer"
          }
        }, "Ask Bestie"),
        React.createElement("button", {
          type: "button", disabled: saving, onClick: () => handleSave(),
          style: {
            background: "#052E16", color: "#A7F3D0", border: "none",
            borderRadius: 10, padding: "6px 11px", fontSize: 11, fontWeight: 900, cursor: "pointer"
          }
        }, saving ? "..." : (checkin ? "Update Check-In" : "Log Vibe (+15 XP)"))))));
  }

  global.StokeAvatarCheckin = {
    BG_PALETTES,
    CHARACTERS,
    FRAMES,
    ACCESSORIES,
    MOODS,
    normalizeAvatarConfig,
    StokeAvatar,
    AvatarStudioModal,
    MoodCheckinCard,
    getTodayCheckin,
    refreshTodayCheckin,
    submitCheckin
  };
})(typeof window !== "undefined" ? window : globalThis);
