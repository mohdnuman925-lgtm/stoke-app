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

  function moodToExpression(moodId) {
    switch (moodId) {
      case "hyped": return "grin";
      case "focused": return "locked_in";
      case "chill": return "smile";
      case "tired": return "zen";
      case "stressed": return "smirk";
      default: return null;
    }
  }

  const DEFAULT_AVATAR = {
    gender: "male",
    faceShape: "sculpted",
    skinTone: "golden",
    hairstyle: "taper_quiff",
    hairColor: "espresso",
    eyeShape: "sharp",
    eyeColor: "dark_brown",
    eyebrowStyle: "bold",
    noseStyle: "classic",
    lipStyle: "natural",
    facialHair: "stubble",
    expression: "smile",
    bodyAdjust: 0,
    bg: "emerald",
    frame: "aura",
    accessory: "none"
  };

  function normalizeAvatarConfig(cfg, fallbackGender) {
    const faceEng = global.StokeFaceAvatar;
    const faceNorm = faceEng
      ? faceEng.normalizeFaceConfig(cfg, fallbackGender)
      : { ...DEFAULT_AVATAR };
    const src = cfg && typeof cfg === "object" ? cfg : {};
    return {
      ...faceNorm,
      bg: BG_PALETTES.some((b) => b.id === src.bg) ? src.bg : DEFAULT_AVATAR.bg,
      frame: FRAMES.some((f) => f.id === src.frame) ? src.frame : DEFAULT_AVATAR.frame,
      accessory: ACCESSORIES.some((a) => a.id === src.accessory) ? src.accessory : DEFAULT_AVATAR.accessory
    };
  }

  function StokeBodyAvatar({ config, profile = {}, name = "Athlete", width = 122, height = 196, onClick = null, expressionOverride = null, showEditDot = false }) {
    const faceEng = global.StokeFaceAvatar;
    const genderHint = profile?.sex || profile?.gender;
    const c = normalizeAvatarConfig(config, genderHint);
    const pal = BG_PALETTES.find((p) => p.id === c.bg) || BG_PALETTES[0];
    const acc = ACCESSORIES.find((a) => a.id === c.accessory) || ACCESSORIES[0];
    const BodySvg = faceEng && faceEng.BodyAvatarSvg;
    const bodyProps = faceEng ? faceEng.computeBodyProportions(profile, c) : null;

    return React.createElement("div", {
      onClick: onClick || undefined,
      role: onClick ? "button" : undefined,
      "aria-label": onClick ? "Customize Body Avatar" : `${name} Body Avatar`,
      style: {
        width,
        height,
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        cursor: onClick ? "pointer" : "default",
        filter: `drop-shadow(0 8px 18px ${pal.grad[0]}44)`,
        userSelect: "none",
        transition: "transform 0.2s ease, width 0.3s ease"
      }
    },
    BodySvg
      ? React.createElement(BodySvg, {
          config: c,
          profile: profile,
          width: width,
          height: height,
          expressionOverride: expressionOverride,
          ariaLabel: `${name} Dynamic Body Avatar (${bodyProps ? `${bodyProps.gender}, ${bodyProps.heightCm}cm, ${bodyProps.weightKg}kg` : "athlete"})`
        })
      : React.createElement(StokeAvatar, { config: c, name, size: Math.min(width, 96), expressionOverride, genderHint }),
    acc.badge && React.createElement("span", {
      style: {
        position: "absolute",
        top: 2,
        right: 4,
        fontSize: Math.max(12, Math.round(width * 0.16)),
        lineHeight: 1,
        filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.35))",
        pointerEvents: "none"
      }
    }, acc.badge),
    showEditDot && React.createElement("span", {
      style: {
        position: "absolute",
        bottom: 6,
        right: 4,
        width: 22,
        height: 22,
        borderRadius: "50%",
        background: "linear-gradient(135deg, #237547 0%, #2ED4BF 100%)",
        border: "1.5px solid #FFFFFF",
        color: "#FFFFFF",
        fontSize: 11,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 900,
        boxShadow: "0 2px 6px rgba(0,0,0,0.28)"
      }
    }, "✎"));
  }

  function StokeAvatar({ config, name = "Athlete", size = 38, onClick = null, showEditDot = false, expressionOverride = null, genderHint = null }) {
    const c = normalizeAvatarConfig(config, genderHint);
    const pal = BG_PALETTES.find((p) => p.id === c.bg) || BG_PALETTES[0];
    const frm = FRAMES.find((f) => f.id === c.frame) || FRAMES[1];
    const acc = ACCESSORIES.find((a) => a.id === c.accessory) || ACCESSORIES[0];
    const FaceSvg = global.StokeFaceAvatar && global.StokeFaceAvatar.FaceAvatarSvg;
    const letter = (name && String(name).trim() ? String(name).trim().charAt(0) : "A").toUpperCase();

    return React.createElement("div", {
      onClick: onClick || undefined,
      role: onClick ? "button" : undefined,
      "aria-label": onClick ? "Customize Face Avatar" : `${name} Face Avatar`,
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
        background: `radial-gradient(circle at 32% 28%, ${pal.grad[1]} 0%, ${pal.grad[0]} 100%)`,
        border: c.frame === "none" ? `1.5px solid ${frm.ring}` : `${size >= 80 ? 3 : 2}px solid ${frm.ring}`,
        boxShadow: c.frame !== "none"
          ? `0 0 ${Math.round(size * 0.34)}px ${frm.ring}55, inset 0 2px 6px rgba(255,255,255,0.22), var(--shadow-sm)`
          : "inset 0 2px 6px rgba(255,255,255,0.22), var(--shadow-sm)",
        color: "#FFFFFF",
        userSelect: "none",
        transition: "transform 0.18s ease"
      }
    },
    React.createElement("div", {
      style: {
        width: "92%",
        height: "92%",
        borderRadius: "50%",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none"
      }
    },
    FaceSvg
      ? React.createElement(FaceSvg, {
          config: c,
          size: Math.round(size * 0.92),
          expressionOverride: expressionOverride,
          genderHint: genderHint,
          ariaLabel: `${name} 3D Face Avatar`
        })
      : React.createElement("span", { style: { fontSize: Math.round(size * 0.42), fontWeight: 900 } }, letter)),
    acc.badge && React.createElement("span", {
      style: {
        position: "absolute",
        top: -Math.round(size * 0.08),
        right: -Math.round(size * 0.08),
        fontSize: Math.max(10, Math.round(size * 0.28)),
        lineHeight: 1,
        filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.45))",
        pointerEvents: "none"
      }
    }, acc.badge),
    (showEditDot && size >= 52) && React.createElement("span", {
      style: {
        position: "absolute",
        bottom: -2,
        right: -2,
        width: Math.max(16, Math.round(size * 0.28)),
        height: Math.max(16, Math.round(size * 0.28)),
        borderRadius: "50%",
        background: "linear-gradient(135deg, #237547 0%, #2ED4BF 100%)",
        border: "1.5px solid #FFFFFF",
        color: "#FFFFFF",
        fontSize: Math.max(9, Math.round(size * 0.16)),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 900,
        boxShadow: "0 2px 6px rgba(0,0,0,0.28)"
      }
    }, "✎"));
  }

  function AvatarStudioModal({ isOpen, onClose, profile, setProfile, userLevel = 1 }) {
    const { useState, useEffect, useMemo } = React;
    const faceEng = global.StokeFaceAvatar;
    const profileGenderHint = profile?.sex || profile?.gender;
    const [draft, setDraft] = useState(() => normalizeAvatarConfig(profile?.avatar_config, profileGenderHint));
    const [activeCat, setActiveCat] = useState("body");
    const [previewMode, setPreviewMode] = useState("body");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
      if (isOpen) {
        setDraft(normalizeAvatarConfig(profile?.avatar_config, profileGenderHint));
        setActiveCat("body");
        setPreviewMode("body");
      }
    }, [isOpen, profile?.avatar_config, profileGenderHint]);

    const categories = useMemo(() => {
      const base = [
        { id: "body", label: "Body & Size", icon: "🧍" },
        { id: "face", label: "Face & Skin", icon: "🧑" },
        { id: "hair", label: "Hair", icon: "💇" },
        { id: "eyes", label: "Eyes & Brows", icon: "👀" },
        { id: "features", label: "Nose & Lips", icon: "👃" }
      ];
      if (draft.gender === "male") {
        base.push({ id: "beard", label: "Beard", icon: "🧔" });
      }
      base.push({ id: "mood", label: "Expression", icon: "😊" });
      base.push({ id: "aura", label: "Outfit & Aura", icon: "✨" });
      return base;
    }, [draft.gender]);

    useEffect(() => {
      if (draft.gender === "female" && activeCat === "beard") {
        setActiveCat("face");
      }
    }, [draft.gender, activeCat]);

    if (!isOpen) return null;

    function handleGenderSelect(nextGender) {
      setDraft((prev) => {
        const hairs = faceEng ? faceEng.HAIRSTYLES.filter((x) => x.gender === nextGender) : [];
        const currentHairMeta = faceEng ? faceEng.HAIRSTYLES.find((x) => x.id === prev.hairstyle) : null;
        const nextHair = (currentHairMeta && currentHairMeta.gender === nextGender)
          ? prev.hairstyle
          : (hairs[0]?.id || (nextGender === "female" ? "high_pony" : "taper_quiff"));
        return {
          ...prev,
          gender: nextGender,
          faceShape: prev.gender === nextGender ? prev.faceShape : (nextGender === "female" ? "heart" : "sculpted"),
          hairstyle: nextHair,
          eyebrowStyle: prev.gender === nextGender ? prev.eyebrowStyle : (nextGender === "female" ? "arched" : "bold"),
          lipStyle: prev.gender === nextGender ? prev.lipStyle : (nextGender === "female" ? "full" : "natural"),
          facialHair: nextGender === "male" ? (prev.facialHair && prev.facialHair !== "none" ? prev.facialHair : "stubble") : "none"
        };
      });
    }

    function handleRandomize() {
      if (!faceEng) return;
      const rnd = faceEng.randomizeFaceConfig(draft.gender);
      setDraft((prev) => ({
        ...prev,
        ...rnd
      }));
    }

    async function handleSaveAvatar() {
      setSaving(true);
      const cleanConfig = normalizeAvatarConfig(draft, profileGenderHint);
      const nextProf = { ...(profile || {}), avatar_config: cleanConfig };
      if (typeof setProfile === "function") setProfile(nextProf);
      try {
        localStorage.setItem("stoke_profile", JSON.stringify(nextProf));
      } catch { }

      const uid = global.dbGetCurrentUserId ? global.dbGetCurrentUserId() : global.__CURRENT_STOKE_USER_ID;
      if (uid && !/^(preview|athlete)-/.test(String(uid)) && typeof global.dbUpdateProfile === "function") {
        try {
          await global.dbUpdateProfile(uid, {
            ...nextProf,
            weight: Number(nextProf.weightKg || nextProf.weight) || 73,
            height: Number(nextProf.heightCm || nextProf.height) || 175,
            age: parseInt(nextProf.age, 10) || 25,
            gender: nextProf.sex || nextProf.gender || cleanConfig.gender || "male",
            avatar_config: cleanConfig
          });
        } catch { }
      }
      setSaving(false);
      if (global.StokeProgression) {
        global.StokeProgression.pushCelebration({
          type: "avatar",
          key: `avatar:${Date.now()}`,
          title: "Avatar Look Updated! ✨",
          subtitle: "Body & face synced to your Home Card & Profile",
          icon: cleanConfig.gender === "female" ? "👩" : "🧑"
        });
      }
      onClose();
    }

    const activePal = BG_PALETTES.find((p) => p.id === draft.bg) || BG_PALETTES[0];
    const previewProfile = { ...(profile || {}), sex: draft.gender, gender: draft.gender };
    const bodyStats = faceEng
      ? faceEng.computeBodyProportions(previewProfile, draft)
      : { heightCm: 175, weightKg: 73, buildLabel: "Balanced Build", bodyAdjust: 0 };
    const genderHairList = faceEng
      ? [
          ...faceEng.HAIRSTYLES.filter((x) => x.gender === draft.gender),
          ...faceEng.HAIRSTYLES.filter((x) => x.gender !== draft.gender)
        ]
      : [];

    function renderOptionPillRow(title, items, selectedId, onSelect, cols = 2) {
      return React.createElement("div", { style: { marginBottom: 14 } },
        React.createElement("div", { style: { fontSize: 11, fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 7 } }, title),
        React.createElement("div", { style: { display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 7 } },
          items.map((item) => {
            const active = selectedId === item.id;
            return React.createElement("button", {
              key: item.id, type: "button",
              onClick: () => onSelect(item.id),
              style: {
                padding: "9px 8px", borderRadius: 12, cursor: "pointer",
                background: active ? "rgba(35,117,71,0.16)" : "var(--surface-secondary)",
                border: `1.5px solid ${active ? "#237547" : "var(--border-divider)"}`,
                color: active ? "#21865B" : "var(--text-primary)",
                fontSize: 11.5, fontWeight: 800, textAlign: "center",
                whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"
              }
            }, item.badge ? `${item.badge} ${item.label}` : item.label);
          })));
    }

    function renderSwatchRow(title, items, selectedId, onSelect, colorKey = "base") {
      return React.createElement("div", { style: { marginBottom: 14 } },
        React.createElement("div", { style: { fontSize: 11, fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 } }, title),
        React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 7 } },
          items.map((item) => {
            const active = selectedId === item.id;
            const swatch = item[colorKey] || item.inner || "#2ED4BF";
            const rim = item.dark || item.shadow || item.outer || swatch;
            return React.createElement("button", {
              key: item.id, type: "button",
              onClick: () => onSelect(item.id),
              style: {
                padding: "8px 9px", borderRadius: 12, cursor: "pointer",
                background: active ? "rgba(46,212,191,0.14)" : "var(--surface-secondary)",
                border: `1.5px solid ${active ? "#2ED4BF" : "var(--border-divider)"}`,
                display: "flex", alignItems: "center", gap: 8, minWidth: 0
              }
            },
            React.createElement("span", {
              style: {
                width: 20, height: 20, borderRadius: "50%", flexShrink: 0,
                background: `radial-gradient(circle at 32% 30%, ${item.light || swatch}, ${swatch} 65%, ${rim})`,
                border: "1.5px solid rgba(255,255,255,0.65)",
                boxShadow: "0 2px 5px rgba(0,0,0,0.18)"
              }
            }),
            React.createElement("span", {
              style: {
                fontSize: 11, fontWeight: 700, color: "var(--text-primary)",
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"
              }
            }, item.label));
          })));
    }

    return React.createElement("div", {
      onClick: onClose,
      style: {
        position: "fixed", inset: 0, zIndex: 10800, background: "rgba(0,0,0,0.68)",
        backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 14
      }
    },
    React.createElement("div", {
      onClick: (e) => e.stopPropagation(),
      style: {
        width: "100%", maxWidth: 440, maxHeight: "91vh",
        background: "var(--surface-primary)", border: "1.5px solid var(--border-divider)",
        borderRadius: 26, boxShadow: "0 24px 60px rgba(0,0,0,0.34)",
        display: "flex", flexDirection: "column", overflow: "hidden"
      }
    },
    // Top Sticky Modal Header + Live Preview + Gender Bar
    React.createElement("div", {
      style: {
        padding: "16px 18px 12px",
        background: `linear-gradient(155deg, ${activePal.grad[0]}20 0%, rgba(46,212,191,0.12) 100%)`,
        borderBottom: "1px solid var(--border-divider)"
      }
    },
    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 } },
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 10, fontWeight: 900, color: "#21865B", letterSpacing: 1.2, textTransform: "uppercase" } }, "Dynamic Avatar Studio"),
        React.createElement("h3", { style: { margin: "2px 0 0", fontSize: 18.5, fontWeight: 900, color: "var(--text-primary)" } }, "Customize Your Vibe")),
      React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6 } },
        React.createElement("button", {
          type: "button", onClick: handleRandomize, title: "Randomize Face",
          style: {
            height: 30, padding: "0 10px", borderRadius: 999,
            background: "var(--surface-secondary)", border: "1px solid var(--border-divider)",
            color: "var(--text-primary)", fontSize: 11, fontWeight: 800, cursor: "pointer"
          }
        }, "🎲 Shuffle"),
        React.createElement("button", {
          type: "button", onClick: onClose, "aria-label": "Close Avatar Studio",
          style: { width: 30, height: 30, borderRadius: "50%", background: "var(--surface-secondary)", border: "1px solid var(--border-divider)", color: "var(--text-primary)", cursor: "pointer", fontWeight: 800 }
        }, "✕"))),

    // Centered Live Dynamic Body + Face Preview
    React.createElement("div", {
      style: {
        display: "flex", flexDirection: "column", alignItems: "center", gap: 6, marginBottom: 10
      }
    },
    React.createElement("div", {
      style: {
        display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", marginBottom: 2
      }
    },
    React.createElement("span", {
      style: {
        fontSize: 10, fontWeight: 800, color: "#1B5E36", background: "rgba(110, 231, 183, 0.30)",
        border: "1px solid rgba(35,117,71,0.22)", padding: "3px 8px", borderRadius: 999
      }
    }, `${bodyStats.heightCm} cm · ${bodyStats.weightKg} kg · ${bodyStats.buildLabel}`),
    React.createElement("div", {
      style: {
        display: "inline-flex", background: "var(--surface-secondary)", padding: 2, borderRadius: 999,
        border: "1px solid var(--border-divider)"
      }
    },
    [{ id: "body", l: "Full Body" }, { id: "face", l: "Face" }].map((pm) => {
      const act = previewMode === pm.id;
      return React.createElement("button", {
        key: pm.id, type: "button",
        onClick: () => setPreviewMode(pm.id),
        style: {
          padding: "3px 9px", borderRadius: 999, border: "none", cursor: "pointer",
          background: act ? "#237547" : "transparent",
          color: act ? "#FFFFFF" : "var(--text-secondary)",
          fontSize: 10, fontWeight: 800
        }
      }, pm.l);
    }))),

    previewMode === "body"
      ? React.createElement("div", {
          style: {
            height: 152, display: "flex", alignItems: "center", justifyContent: "center"
          }
        },
        React.createElement(StokeBodyAvatar, {
          config: draft,
          profile: previewProfile,
          name: profile?.name || "Athlete",
          width: 96,
          height: 150
        }))
      : React.createElement(StokeAvatar, { config: draft, name: profile?.name || "Athlete", size: 108, genderHint: draft.gender }),

    React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
      React.createElement("span", { style: { fontSize: 13.5, fontWeight: 900, color: "var(--text-primary)" } }, profile?.name || "Athlete"),
      React.createElement("span", { style: { fontSize: 10.5, fontWeight: 800, color: "#21865B", background: "rgba(46,212,191,0.18)", padding: "2px 8px", borderRadius: 999 } }, `Lvl ${userLevel}`))),

    // Gender Selection Bar (Male | Female)
    React.createElement("div", {
      role: "group",
      "aria-label": "Avatar Gender Selection",
      style: {
        display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6,
        background: "var(--surface-secondary)", padding: 4, borderRadius: 14,
        border: "1px solid var(--border-divider)", marginBottom: 10
      }
    },
    (faceEng ? faceEng.GENDERS : [{ id: "male", label: "Male", icon: "♂" }, { id: "female", label: "Female", icon: "♀" }]).map((g) => {
      const active = draft.gender === g.id;
      return React.createElement("button", {
        key: g.id, type: "button",
        onClick: () => handleGenderSelect(g.id),
        style: {
          padding: "7px 10px", borderRadius: 10, border: "none", cursor: "pointer",
          background: active ? "linear-gradient(135deg, #237547 0%, #21865B 100%)" : "transparent",
          color: active ? "#FFFFFF" : "var(--text-secondary)",
          fontSize: 12, fontWeight: 900,
          boxShadow: active ? "0 4px 12px rgba(35,117,71,0.28)" : "none",
          transition: "all 0.16s ease"
        }
      }, `${g.icon} ${g.label}`);
    })),

    // Category Tabs (Horizontal Scroll)
    React.createElement("div", {
      style: {
        display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2,
        scrollbarWidth: "none", msOverflowStyle: "none"
      }
    },
    categories.map((cat) => {
      const active = activeCat === cat.id;
      return React.createElement("button", {
        key: cat.id, type: "button",
        onClick: () => setActiveCat(cat.id),
        style: {
          padding: "5px 9px", borderRadius: 999, flexShrink: 0, cursor: "pointer",
          background: active ? "#052E16" : "var(--surface-secondary)",
          border: `1px solid ${active ? "#2ED4BF" : "var(--border-divider)"}`,
          color: active ? "#A7F3D0" : "var(--text-primary)",
          fontSize: 10.5, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 4
        }
      },
      React.createElement("span", null, cat.icon),
      React.createElement("span", null, cat.label));
    }))),

    // Scrollable Feature Options Body
    React.createElement("div", { style: { padding: "14px 18px 8px", overflowY: "auto", flex: 1 } },
    faceEng && activeCat === "body" && React.createElement(React.Fragment, null,
      React.createElement("div", {
        style: {
          background: "rgba(35, 117, 71, 0.08)",
          border: "1px solid rgba(46, 212, 191, 0.30)",
          borderRadius: 16,
          padding: "12px 14px",
          marginBottom: 14
        }
      },
      React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 } },
        React.createElement("div", { style: { fontSize: 12, fontWeight: 900, color: "var(--text-primary)" } }, "Fitness Profile Proportion Sync"),
        React.createElement("span", { style: { fontSize: 10.5, fontWeight: 800, color: "#21865B" } }, draft.bodyAdjust === 0 ? "Auto Synced" : "Manual Adjust")),
      React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginBottom: 8 } },
        [
          { k: "Height", v: `${bodyStats.heightCm} cm` },
          { k: "Weight", v: `${bodyStats.weightKg} kg` },
          { k: "Build Guide", v: bodyStats.buildLabel.replace(" Build", "") }
        ].map((st) => React.createElement("div", {
          key: st.k,
          style: {
            background: "var(--surface-primary)", border: "1px solid var(--border-divider)",
            borderRadius: 10, padding: "7px 8px", textAlign: "center"
          }
        },
        React.createElement("div", { style: { fontSize: 9.5, fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" } }, st.k),
        React.createElement("div", { style: { fontSize: 13, fontWeight: 900, color: "var(--text-primary)", marginTop: 2 } }, st.v)))),
      React.createElement("div", { style: { fontSize: 11, color: "var(--text-secondary)", lineHeight: 1.4 } },
        "Height & weight are used together as an approximate visual guide. Weight updates in Profile or Weight Telemetry resize your Home avatar smoothly.")),

      renderOptionPillRow("Manual Body Build Fine-Tune", faceEng.BODY_ADJUST_STEPS, draft.bodyAdjust ?? 0, (v) => { setDraft((d) => ({ ...d, bodyAdjust: v })); setPreviewMode("body"); }, 2)
    ),

    faceEng && activeCat === "face" && React.createElement(React.Fragment, null,
      renderOptionPillRow("Face Shape", faceEng.FACE_SHAPES, draft.faceShape, (v) => setDraft((d) => ({ ...d, faceShape: v })), 2),
      renderSwatchRow("Skin Tone", faceEng.SKIN_TONES, draft.skinTone, (v) => setDraft((d) => ({ ...d, skinTone: v })), "base")
    ),

    faceEng && activeCat === "hair" && React.createElement(React.Fragment, null,
      renderOptionPillRow("Hairstyle", genderHairList, draft.hairstyle, (v) => setDraft((d) => ({ ...d, hairstyle: v })), 2),
      renderSwatchRow("Hair Colour", faceEng.HAIR_COLORS, draft.hairColor, (v) => setDraft((d) => ({ ...d, hairColor: v })), "base")
    ),

    faceEng && activeCat === "eyes" && React.createElement(React.Fragment, null,
      renderOptionPillRow("Eye Shape", faceEng.EYE_SHAPES, draft.eyeShape, (v) => setDraft((d) => ({ ...d, eyeShape: v })), 2),
      renderSwatchRow("Eye Colour", faceEng.EYE_COLORS, draft.eyeColor, (v) => setDraft((d) => ({ ...d, eyeColor: v })), "inner"),
      renderOptionPillRow("Eyebrows", faceEng.EYEBROW_STYLES, draft.eyebrowStyle, (v) => setDraft((d) => ({ ...d, eyebrowStyle: v })), 2)
    ),

    faceEng && activeCat === "features" && React.createElement(React.Fragment, null,
      renderOptionPillRow("Nose Style", faceEng.NOSE_STYLES, draft.noseStyle, (v) => setDraft((d) => ({ ...d, noseStyle: v })), 2),
      renderOptionPillRow("Lips", faceEng.LIP_STYLES, draft.lipStyle, (v) => setDraft((d) => ({ ...d, lipStyle: v })), 2)
    ),

    faceEng && activeCat === "beard" && draft.gender === "male" && React.createElement(React.Fragment, null,
      renderOptionPillRow("Beard & Moustache", faceEng.FACIAL_HAIRS, draft.facialHair, (v) => setDraft((d) => ({ ...d, facialHair: v })), 2)
    ),

    faceEng && activeCat === "mood" && React.createElement(React.Fragment, null,
      renderOptionPillRow("Facial Expression", faceEng.EXPRESSIONS, draft.expression, (v) => setDraft((d) => ({ ...d, expression: v })), 2)
    ),

    activeCat === "aura" && React.createElement(React.Fragment, null,
      React.createElement("div", { style: { marginBottom: 14 } },
        React.createElement("div", { style: { fontSize: 11, fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: 8 } }, "Aurora Aura Palette"),
        React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 } },
          BG_PALETTES.map((p) => {
            const active = draft.bg === p.id;
            return React.createElement("button", {
              key: p.id, type: "button",
              onClick: () => setDraft((d) => ({ ...d, bg: p.id })),
              style: {
                padding: "8px 8px", borderRadius: 12, cursor: "pointer",
                background: active ? "rgba(35,117,71,0.14)" : "var(--surface-secondary)",
                border: `1.5px solid ${active ? "#2ED4BF" : "var(--border-divider)"}`,
                display: "flex", alignItems: "center", gap: 7, minWidth: 0
              }
            },
            React.createElement("span", { style: { width: 18, height: 18, borderRadius: "50%", background: `linear-gradient(135deg, ${p.grad[0]}, ${p.grad[1]})`, flexShrink: 0 } }),
            React.createElement("span", { style: { fontSize: 10.5, fontWeight: 700, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.label));
          }))),

      React.createElement("div", { style: { marginBottom: 14 } },
        React.createElement("div", { style: { fontSize: 11, fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: 8 } }, "Border Aura"),
        React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 } },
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

      React.createElement("div", { style: { marginBottom: 10 } },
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
          }))))),

    // Bottom Sticky Save Footer
    React.createElement("div", { style: { padding: "12px 18px 16px", borderTop: "1px solid var(--border-divider)", background: "var(--surface-primary)" } },
      React.createElement("button", {
        type: "button", onClick: handleSaveAvatar, disabled: saving,
        style: {
          width: "100%", background: "linear-gradient(135deg, #237547 0%, #21865B 100%)",
          color: "#FFFFFF", border: "none", borderRadius: 14, padding: "13px 0",
          fontSize: 14, fontWeight: 800, cursor: "pointer", boxShadow: "0 8px 22px rgba(35,117,71,0.28)"
        }
      }, saving ? "Saving..." : "Save Avatar Look ✨"))));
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
    const liveExpr = moodToExpression(activeMoodId);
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

    // Compact collapsible card for WorkoutScreen (Face Avatar only)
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
            React.createElement(StokeAvatar, {
              config: profile?.avatar_config,
              name: profile?.name || "Athlete",
              size: 40,
              expressionOverride: liveExpr,
              genderHint: profile?.gender,
              onClick: onOpenAvatar || undefined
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

    // Hero Feeling & Dynamic Height/Weight Body Avatar Card on Home (Mint / Emerald / Aqua)
    const auraBg = "radial-gradient(circle at 76% 44%, rgba(46, 212, 191, 0.30), rgba(52, 211, 153, 0.14) 55%, transparent 78%)";
    const faceEng = global.StokeFaceAvatar;
    const effectiveGenderHint = profile?.sex || profile?.gender;
    const homeBodyStats = faceEng ? faceEng.computeBodyProportions(profile, normalizeAvatarConfig(profile?.avatar_config, effectiveGenderHint)) : { heightCm: 175, weightKg: 73, buildLabel: "Balanced Build" };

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
    // Soft Aurora Mint/Aqua Ambient Glow behind the Dynamic Body Avatar
    React.createElement("div", {
      style: { position: "absolute", inset: 0, background: auraBg, pointerEvents: "none" }
    }),

    // Top Split: Headline + Mood Pills (Left) & Full Dynamic Height/Weight Body Avatar (Right)
    React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 6,
        position: "relative",
        zIndex: 2,
        marginBottom: 8
      }
    },
    React.createElement("div", { style: { flex: 1, minWidth: 0, paddingBottom: 8 } },
      React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", marginBottom: 6 } },
        React.createElement("span", {
          style: {
            fontSize: 10, fontWeight: 900, letterSpacing: 0.7, textTransform: "uppercase",
            color: "#1B5E36", background: "rgba(110, 231, 183, 0.32)",
            border: "1px solid rgba(35, 117, 71, 0.25)", padding: "2px 8px", borderRadius: 999
          }
        }, checkin ? "Vibe Logged ✓" : "Daily Check-In · +15 XP"),
        onOpenAvatar && React.createElement("button", {
          type: "button", onClick: onOpenAvatar, title: "Customize Avatar & Body Build",
          style: {
            background: "var(--surface-secondary)", border: "1px solid var(--border-divider)",
            borderRadius: 999, padding: "2px 8px", fontSize: 10, fontWeight: 800,
            color: "#21865B", cursor: "pointer"
          }
        }, "✨ Customize"),
        React.createElement("span", {
          style: {
            fontSize: 9.5, fontWeight: 800, color: "var(--text-secondary)",
            background: "var(--surface-secondary)", border: "1px solid var(--border-divider)",
            padding: "2px 7px", borderRadius: 999
          }
        }, `${homeBodyStats.heightCm}cm · ${homeBodyStats.weightKg}kg`)),

      React.createElement("h3", {
        style: {
          margin: "0 0 10px", fontSize: 20, fontWeight: 900, lineHeight: 1.14,
          letterSpacing: -0.5, color: "var(--text-primary)"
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

    // Right: Dynamic Height/Weight 3D Full Body + Custom Face Avatar
    React.createElement("div", {
      style: {
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-end",
        marginBottom: -12,
        marginRight: -6
      }
    },
    React.createElement(StokeBodyAvatar, {
      config: profile?.avatar_config,
      profile: profile || {},
      name: profile?.name || "Athlete",
      width: compact ? 88 : 124,
      height: compact ? 142 : 198,
      expressionOverride: liveExpr,
      showEditDot: Boolean(onOpenAvatar),
      onClick: onOpenAvatar || undefined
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
          expressionOverride: liveExpr,
          genderHint: effectiveGenderHint,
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
    StokeBodyAvatar,
    AvatarStudioModal,
    MoodCheckinCard,
    getTodayCheckin,
    refreshTodayCheckin,
    submitCheckin
  };
})(typeof window !== "undefined" ? window : globalThis);
