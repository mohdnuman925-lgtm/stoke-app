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

  function MoodCheckinCard({ userId, compact = false, context = "daily", onAskBestie = null }) {
    const { useState, useEffect } = React;
    const [checkin, setCheckin] = useState(() => getTodayCheckin(userId));
    const [selectedMood, setSelectedMood] = useState(checkin?.mood || "focused");
    const [energy, setEnergy] = useState(checkin?.energy_level || 4);
    const [expanded, setExpanded] = useState(!checkin && !compact);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
      let cancelled = false;
      refreshTodayCheckin(userId).then((res) => {
        if (!cancelled && res) {
          setCheckin(res);
          setSelectedMood(res.mood);
          setEnergy(res.energy_level);
          setExpanded(false);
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

    const moodMeta = MOODS.find((m) => m.id === (checkin?.mood || selectedMood)) || MOODS[1];

    async function handleSave() {
      setSaving(true);
      const res = await submitCheckin({ userId, mood: selectedMood, energy, context });
      setSaving(false);
      if (res.success) {
        setCheckin(res.checkin);
        setExpanded(false);
      }
    }

    if (checkin && !expanded) {
      return React.createElement("div", {
        style: {
          background: "var(--surface-primary)",
          border: "1.5px solid var(--border-divider)",
          borderRadius: 20, padding: "14px 16px", marginBottom: 14,
          boxShadow: "0 6px 20px rgba(35, 117, 71, 0.06)"
        }
      },
      React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 } },
        React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 11, minWidth: 0 } },
          React.createElement("div", {
            style: {
              width: 42, height: 42, borderRadius: 14, flexShrink: 0,
              background: "linear-gradient(135deg, rgba(35,117,71,0.14), rgba(46,212,191,0.18))",
              border: "1px solid rgba(46,212,191,0.35)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 21
            }
          }, moodMeta.emoji),
          React.createElement("div", { style: { minWidth: 0 } },
            React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" } },
              React.createElement("span", { style: { fontSize: 13.5, fontWeight: 900, color: "var(--text-primary)" } }, `Vibe: ${moodMeta.label}`),
              React.createElement("span", { style: { fontSize: 10.5, fontWeight: 800, color: "#21865B", background: "rgba(33,134,91,0.14)", padding: "2px 7px", borderRadius: 999 } }, `Energy ${checkin.energy_level}/5 ⚡`)),
            React.createElement("div", { style: { fontSize: 11.5, color: "var(--text-secondary)", marginTop: 2 } }, moodMeta.tip))),
        React.createElement("div", { style: { display: "flex", gap: 6, flexShrink: 0 } },
          onAskBestie && React.createElement("button", {
            type: "button",
            onClick: () => onAskBestie(`I'm feeling ${moodMeta.label} today with ${checkin.energy_level}/5 energy. Adapt my workout or recovery vibe!`),
            style: { background: "rgba(35,117,71,0.12)", color: "#237547", border: "1px solid rgba(35,117,71,0.3)", borderRadius: 10, padding: "6px 10px", fontSize: 11, fontWeight: 800, cursor: "pointer" }
          }, "Ask Bestie"),
          React.createElement("button", {
            type: "button", onClick: () => setExpanded(true),
            style: { background: "var(--surface-secondary)", color: "var(--text-secondary)", border: "1px solid var(--border-divider)", borderRadius: 10, padding: "6px 9px", fontSize: 11, fontWeight: 700, cursor: "pointer" }
          }, "Update"))));
    }

    return React.createElement("div", {
      style: {
        background: "var(--surface-primary)",
        border: "1.5px solid rgba(46, 212, 191, 0.35)",
        borderRadius: 20, padding: "15px 16px", marginBottom: 14,
        boxShadow: "0 8px 24px rgba(35, 117, 71, 0.08)"
      }
    },
    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 } },
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 10.5, fontWeight: 900, color: "#21865B", letterSpacing: 0.8, textTransform: "uppercase" } }, "Vibe Check-In · +15 XP"),
        React.createElement("div", { style: { fontSize: 15, fontWeight: 900, color: "var(--text-primary)", marginTop: 1 } }, "How's your energy today?")),
      checkin && React.createElement("button", { type: "button", onClick: () => setExpanded(false), style: { background: "none", border: "none", color: "var(--text-secondary)", fontSize: 12, fontWeight: 700, cursor: "pointer" } }, "Cancel")),

    React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6, marginBottom: 12 } },
      MOODS.map((m) => {
        const active = selectedMood === m.id;
        return React.createElement("button", {
          key: m.id, type: "button",
          onClick: () => setSelectedMood(m.id),
          style: {
            padding: "8px 4px", borderRadius: 12, cursor: "pointer",
            background: active ? "rgba(35,117,71,0.18)" : "var(--surface-secondary)",
            border: `1.5px solid ${active ? "#237547" : "var(--border-divider)"}`,
            display: "flex", flexDirection: "column", alignItems: "center", gap: 3
          }
        },
        React.createElement("span", { style: { fontSize: 18 } }, m.emoji),
        React.createElement("span", { style: { fontSize: 9.5, fontWeight: 800, color: active ? "#237547" : "var(--text-secondary)", whiteSpace: "nowrap" } }, m.label));
      })),

    React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 } },
      React.createElement("span", { style: { fontSize: 11.5, fontWeight: 800, color: "var(--text-secondary)" } }, "Energy:"),
      React.createElement("div", { style: { display: "flex", gap: 6, flex: 1 } },
        [1, 2, 3, 4, 5].map((lvl) => React.createElement("button", {
          key: lvl, type: "button",
          onClick: () => setEnergy(lvl),
          style: {
            flex: 1, padding: "6px 0", borderRadius: 9, cursor: "pointer",
            background: lvl <= energy ? "linear-gradient(135deg, #237547, #2ED4BF)" : "var(--surface-secondary)",
            border: `1px solid ${lvl <= energy ? "#21865B" : "var(--border-divider)"}`,
            color: lvl <= energy ? "#FFFFFF" : "var(--text-secondary)",
            fontSize: 11.5, fontWeight: 900
          }
        }, `${lvl}⚡`)))),

    React.createElement("button", {
      type: "button", onClick: handleSave, disabled: saving,
      style: {
        width: "100%", background: "linear-gradient(135deg, #237547 0%, #1B5E36 100%)",
        color: "#FFFFFF", border: "none", borderRadius: 12, padding: "10px 0",
        fontSize: 13, fontWeight: 800, cursor: "pointer"
      }
    }, saving ? "Saving Vibe..." : (checkin ? "Update Check-In" : "Log Vibe (+15 XP)")));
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
