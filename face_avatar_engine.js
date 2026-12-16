(function (global) {
  "use strict";

  const React = global.React;
  const h = React ? React.createElement : null;

  let _uidCounter = 1;
  function useStableId(prefix) {
    if (React && typeof React.useId === "function") {
      return prefix + "_" + React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
    }
    const ref = React && React.useRef ? React.useRef(null) : null;
    if (ref) {
      if (!ref.current) ref.current = prefix + "_" + (_uidCounter++);
      return ref.current;
    }
    return prefix + "_" + (_uidCounter++);
  }

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  const GENDERS = [
    { id: "male", label: "Male", icon: "♂" },
    { id: "female", label: "Female", icon: "♀" }
  ];

  const FACE_SHAPES = [
    { id: "oval", label: "Balanced Oval", path: "M30,45 C30,22 90,22 90,45 C90,71 81,91 60,94 C39,91 30,71 30,45 Z", jawY: 94 },
    { id: "sculpted", label: "Sculpted Jaw", path: "M29,44 C29,21 91,21 91,44 L87,74 L72,92 C65,95 55,95 48,92 L33,74 Z", jawY: 94 },
    { id: "round", label: "Soft Round", path: "M27,49 C27,23 93,23 93,49 C93,76 80,93 60,93 C40,93 27,76 27,49 Z", jawY: 93 },
    { id: "heart", label: "Heart Taper", path: "M28,44 C28,22 92,22 92,44 C91,68 74,90 60,94 C46,90 29,68 28,44 Z", jawY: 94 },
    { id: "square", label: "Athletic Square", path: "M29,44 C29,22 91,22 91,44 C91,68 89,82 77,91 C67,95 53,95 43,91 C31,82 29,68 29,44 Z", jawY: 94 }
  ];

  const SKIN_TONES = [
    { id: "fair", label: "Fair Ivory", base: "#FDE2CE", light: "#FFF3EA", shadow: "#DFA98C", blush: "#F48FB1", lipDefault: "#D97A7E" },
    { id: "warm_light", label: "Warm Peach", base: "#F6C9A5", light: "#FFE5CE", shadow: "#CD936B", blush: "#EF7B7B", lipDefault: "#C8676A" },
    { id: "golden", label: "Golden Wheat", base: "#E6AD7D", light: "#F8CAA1", shadow: "#B5784B", blush: "#E56B6F", lipDefault: "#B75657" },
    { id: "olive", label: "Sunlit Olive", base: "#CE9362", light: "#E5AF80", shadow: "#9A6138", blush: "#D9665F", lipDefault: "#A44C4B" },
    { id: "brown", label: "Rich Caramel", base: "#A96B43", light: "#C5865C", shadow: "#744224", blush: "#C55852", lipDefault: "#893D3E" },
    { id: "deep", label: "Deep Espresso", base: "#6F4128", light: "#8B573A", shadow: "#442212", blush: "#A44643", lipDefault: "#67292C" }
  ];

  const HAIR_COLORS = [
    { id: "jet", label: "Jet Black", base: "#1B1D24", light: "#3C4252", dark: "#0D0E12" },
    { id: "espresso", label: "Espresso", base: "#3B261B", light: "#5D3E2E", dark: "#22140D" },
    { id: "chestnut", label: "Chestnut", base: "#6B3C26", light: "#8F563A", dark: "#462314" },
    { id: "honey", label: "Honey Blonde", base: "#C99446", light: "#E5B970", dark: "#8C6122" },
    { id: "copper", label: "Auburn Glow", base: "#A64628", light: "#CA6442", dark: "#702914" },
    { id: "platinum", label: "Ice Silver", base: "#CBD5E1", light: "#F1F5F9", dark: "#94A3B8" },
    { id: "mint_volt", label: "Stoke Mint", base: "#0D9488", light: "#2DD4BF", dark: "#065F46" }
  ];

  const HAIRSTYLES = [
    { id: "taper_quiff", label: "Textured Quiff", gender: "male" },
    { id: "clean_fade", label: "Tight Fade", gender: "male" },
    { id: "curly_crop", label: "Curly Crown", gender: "male" },
    { id: "slick_flow", label: "Slick Flow", gender: "male" },
    { id: "buzz_lineup", label: "Sharp Buzz", gender: "male" },
    { id: "side_sweep", label: "Side Part", gender: "male" },
    { id: "high_pony", label: "High Pony", gender: "female" },
    { id: "long_waves", label: "Sleek Waves", gender: "female" },
    { id: "sleek_bob", label: "Glass Bob", gender: "female" },
    { id: "space_buns", label: "Power Buns", gender: "female" },
    { id: "curtain_flow", label: "Curtain Layers", gender: "female" },
    { id: "curly_halo", label: "Curly Volume", gender: "female" }
  ];

  const EYE_SHAPES = [
    { id: "almond", label: "Almond", rx: 6.2, ry: 4.1, tilt: -4 },
    { id: "wide", label: "Bright Wide", rx: 6.4, ry: 5.1, tilt: 0 },
    { id: "sharp", label: "Focused Sharp", rx: 6.5, ry: 3.3, tilt: -7 },
    { id: "relaxed", label: "Chill Soft", rx: 6.0, ry: 3.8, tilt: 3 }
  ];

  const EYE_COLORS = [
    { id: "dark_brown", label: "Deep Brown", outer: "#2F1B12", inner: "#633B27" },
    { id: "hazel", label: "Amber Hazel", outer: "#593E18", inner: "#A67C2E" },
    { id: "emerald", label: "Emerald", outer: "#0E4F3D", inner: "#22C58B" },
    { id: "ocean", label: "Ocean Blue", outer: "#1D4E89", inner: "#4CA3DD" },
    { id: "slate", label: "Steel Grey", outer: "#334155", inner: "#94A3B8" }
  ];

  const EYEBROW_STYLES = [
    { id: "natural", label: "Natural" },
    { id: "arched", label: "High Arch" },
    { id: "bold", label: "Bold Thick" },
    { id: "slit", label: "Athletic Slit" }
  ];

  const NOSE_STYLES = [
    { id: "classic", label: "Classic" },
    { id: "button", label: "Soft Button" },
    { id: "sculpted", label: "Defined Bridge" },
    { id: "broad", label: "Strong Athletic" }
  ];

  const LIP_STYLES = [
    { id: "natural", label: "Natural" },
    { id: "full", label: "Full Soft" },
    { id: "defined", label: "Cupid Bow" },
    { id: "tinted", label: "Berry Gloss" }
  ];

  const FACIAL_HAIRS = [
    { id: "none", label: "Clean Shave" },
    { id: "stubble", label: "Designer Stubble" },
    { id: "mustache", label: "Classic Stache" },
    { id: "goatee", label: "Sharp Goatee" },
    { id: "trimmed_beard", label: "Boxed Beard" },
    { id: "full_beard", label: "Full Beard" }
  ];

  const EXPRESSIONS = [
    { id: "smile", label: "Happy Smile", badge: "😊" },
    { id: "grin", label: "Hype Grin", badge: "😁" },
    { id: "smirk", label: "Confident Smirk", badge: "😏" },
    { id: "locked_in", label: "Locked In", badge: "😤" },
    { id: "zen", label: "Zen Calm", badge: "😌" },
    { id: "wink", label: "Playful Wink", badge: "😉" }
  ];

  const BODY_ADJUST_STEPS = [
    { id: -2, label: "Slimmer (-2)" },
    { id: -1, label: "Leaner (-1)" },
    { id: 0, label: "Auto Sync (0)" },
    { id: 1, label: "Broader (+1)" },
    { id: 2, label: "Fuller (+2)" }
  ];

  const OUTFIT_PALETTES = {
    emerald: { top1: "#22C55E", top2: "#166534", trim: "#A7F3D0", short1: "#0F3F26", short2: "#052012", shoe: "#ECFDF5", accent: "#2ED4BF" },
    aqua: { top1: "#2DD4BF", top2: "#0F766E", trim: "#CCFBF1", short1: "#134E4A", short2: "#082F2C", shoe: "#F0FDFA", accent: "#6EE7B7" },
    mint: { top1: "#34D399", top2: "#065F46", trim: "#D1FAE5", short1: "#064E3B", short2: "#022C22", shoe: "#FFFFFF", accent: "#2ED4BF" },
    aurora: { top1: "#38BDF8", top2: "#0F766E", trim: "#E0F2FE", short1: "#1E293B", short2: "#0F172A", shoe: "#F8FAFC", accent: "#34D399" },
    obsidian: { top1: "#334155", top2: "#0F172A", trim: "#2ED4BF", short1: "#1E293B", short2: "#020617", shoe: "#E2E8F0", accent: "#2ED4BF" },
    solar: { top1: "#10B981", top2: "#047857", trim: "#FDE68A", short1: "#1F2937", short2: "#111827", shoe: "#FFFBEB", accent: "#F59E0B" }
  };

  function findOption(list, id, fallbackIdx) {
    const found = list.find((item) => item.id === id);
    return found || list[fallbackIdx || 0];
  }

  function resolveGenderFromProfile(cfgGender, fallbackGender) {
    if (cfgGender === "female" || cfgGender === "male") return cfgGender;
    const raw = String(fallbackGender || "").toLowerCase().trim();
    if (raw === "female" || raw.startsWith("f")) return "female";
    if (raw === "male" || raw.startsWith("m")) return "male";
    return "male";
  }

  function computeBodyProportions(profile, cfg) {
    const p = profile && typeof profile === "object" ? profile : {};
    const c = cfg && typeof cfg === "object" ? cfg : {};
    const gender = resolveGenderFromProfile(c.gender, p.sex || p.gender);

    const rawWeight = Number(p.weightKg ?? p.weight);
    const weightKg = Number.isFinite(rawWeight) && rawWeight > 0 ? clamp(rawWeight, 35, 220) : 73;

    const rawHeight = Number(p.heightCm ?? p.height);
    const heightCm = Number.isFinite(rawHeight) && rawHeight > 0 ? clamp(rawHeight, 130, 220) : 175;

    const heightM = heightCm / 100;
    const bmi = weightKg / (heightM * heightM);

    // Height+Weight driven continuous ratio [0..1] (BMI ~16.5 -> 0.0, ~23.8 / 73kg@175cm -> ~0.365, ~36.5+ -> 1.0)
    const rawMassRatio = clamp((bmi - 16.5) / 20.0, 0, 1);

    const rawAdjust = Number(c.bodyAdjust);
    const bodyAdjust = Number.isFinite(rawAdjust) ? clamp(Math.round(rawAdjust), -2, 2) : 0;

    // Combine biometric index with optional manual user adjustment
    const sizeFactor = clamp(rawMassRatio + bodyAdjust * 0.14, 0, 1);

    // Height scale gently modulates leg/torso height within safe frame bounds
    const heightScale = clamp(0.94 + ((heightCm - 150) / 50) * 0.10, 0.92, 1.06);

    const isFemale = gender === "female";
    const shoulderHalfW = isFemale ? (18.5 + sizeFactor * 11.5) : (22.0 + sizeFactor * 14.5);
    const chestHalfW = isFemale ? (17.5 + sizeFactor * 13.0) : (20.2 + sizeFactor * 15.0);
    const waistHalfW = isFemale ? (11.5 + sizeFactor * 17.5) : (13.6 + sizeFactor * 19.6);
    const hipHalfW = isFemale ? (17.6 + sizeFactor * 16.8) : (15.2 + sizeFactor * 16.4);
    const neckHalfW = (isFemale ? 5.3 : 6.2) + sizeFactor * 3.6;
    const armStrokeW = (isFemale ? 6.6 : 7.4) + sizeFactor * 5.6;
    const thighHalfW = (isFemale ? 7.2 : 7.4) + sizeFactor * 6.0;
    const calfHalfW = (isFemale ? 4.9 : 5.5) + sizeFactor * 3.8;
    const legSpread = (isFemale ? 8.8 : 9.4) + sizeFactor * 5.6;
    const cheekScaleX = 1.0 + Math.max(0, sizeFactor - 0.35) * 0.06;

    // Neutral, non-judgmental visual guide tag
    let buildLabel = "Balanced Build";
    if (sizeFactor < 0.22) buildLabel = "Lean Build";
    else if (sizeFactor < 0.35) buildLabel = "Trim Build";
    else if (sizeFactor < 0.52) buildLabel = "Balanced Build";
    else if (sizeFactor < 0.72) buildLabel = "Broad Build";
    else buildLabel = "Full Build";

    return {
      gender,
      weightKg: Number(weightKg.toFixed(1)),
      heightCm: Math.round(heightCm),
      bmi: Number(bmi.toFixed(1)),
      rawMassRatio,
      bodyAdjust,
      sizeFactor,
      heightScale,
      shoulderHalfW,
      chestHalfW,
      waistHalfW,
      hipHalfW,
      neckHalfW,
      armStrokeW,
      thighHalfW,
      calfHalfW,
      legSpread,
      cheekScaleX,
      buildLabel
    };
  }

  function normalizeFaceConfig(cfg, fallbackGender) {
    const src = cfg && typeof cfg === "object" ? cfg : {};
    const inferredGender = resolveGenderFromProfile(src.gender, fallbackGender);

    const genderHair = HAIRSTYLES.filter((hItem) => hItem.gender === inferredGender);
    const defaultHairId = inferredGender === "female" ? "high_pony" : "taper_quiff";
    const hairValid = HAIRSTYLES.some((hItem) => hItem.id === src.hairstyle);
    const selectedHair = hairValid ? src.hairstyle : (genderHair[0]?.id || defaultHairId);

    const facialHairValid = FACIAL_HAIRS.some((f) => f.id === src.facialHair);
    const facialHair = inferredGender === "male"
      ? (facialHairValid ? src.facialHair : "stubble")
      : "none";

    const rawBodyAdj = Number(src.bodyAdjust);

    return {
      gender: inferredGender,
      faceShape: FACE_SHAPES.some((s) => s.id === src.faceShape) ? src.faceShape : (inferredGender === "male" ? "sculpted" : "heart"),
      skinTone: SKIN_TONES.some((s) => s.id === src.skinTone) ? src.skinTone : "golden",
      hairstyle: selectedHair,
      hairColor: HAIR_COLORS.some((c) => c.id === src.hairColor) ? src.hairColor : "espresso",
      eyeShape: EYE_SHAPES.some((e) => e.id === src.eyeShape) ? src.eyeShape : (inferredGender === "female" ? "almond" : "sharp"),
      eyeColor: EYE_COLORS.some((c) => c.id === src.eyeColor) ? src.eyeColor : "dark_brown",
      eyebrowStyle: EYEBROW_STYLES.some((b) => b.id === src.eyebrowStyle) ? src.eyebrowStyle : (inferredGender === "male" ? "bold" : "arched"),
      noseStyle: NOSE_STYLES.some((n) => n.id === src.noseStyle) ? src.noseStyle : (inferredGender === "male" ? "classic" : "button"),
      lipStyle: LIP_STYLES.some((l) => l.id === src.lipStyle) ? src.lipStyle : (inferredGender === "female" ? "full" : "natural"),
      facialHair: facialHair,
      expression: EXPRESSIONS.some((x) => x.id === src.expression) ? src.expression : "smile",
      bodyAdjust: Number.isFinite(rawBodyAdj) ? clamp(Math.round(rawBodyAdj), -2, 2) : 0
    };
  }

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)].id;
  }

  function randomizeFaceConfig(gender) {
    const g = gender === "female" ? "female" : "male";
    const matchingHair = HAIRSTYLES.filter((hItem) => hItem.gender === g);
    return {
      gender: g,
      faceShape: pickRandom(FACE_SHAPES),
      skinTone: pickRandom(SKIN_TONES),
      hairstyle: pickRandom(matchingHair),
      hairColor: pickRandom(HAIR_COLORS),
      eyeShape: pickRandom(EYE_SHAPES),
      eyeColor: pickRandom(EYE_COLORS),
      eyebrowStyle: pickRandom(EYEBROW_STYLES),
      noseStyle: pickRandom(NOSE_STYLES),
      lipStyle: pickRandom(LIP_STYLES),
      facialHair: g === "male" ? pickRandom(FACIAL_HAIRS) : "none",
      expression: pickRandom(EXPRESSIONS)
    };
  }

  function renderBackHair(hairstyleId, uid, hair, fullBody) {
    const fill = `url(#hairGrad_${uid})`;
    const dark = hair.dark;
    const waveBottom = fullBody ? 132 : 116;
    switch (hairstyleId) {
      case "high_pony":
        return h("g", null,
          h("path", { d: "M55,14 C75,4 97,18 98,50 C99,70 93,86 86,93 C84,78 86,58 79,40 C73,26 62,22 55,14 Z", fill: dark }),
          h("path", { d: "M58,13 C78,8 95,22 95,48 C95,66 90,80 85,87 C85,68 82,42 71,27 Z", fill: fill }),
          h("ellipse", { cx: 68, cy: 17, rx: 6, ry: 4.5, fill: "#2ED4BF", stroke: "#0F766E", strokeWidth: 1.2 })
        );
      case "long_waves":
        return h("g", null,
          h("path", { d: `M22,42 C17,68 15,${waveBottom - 16} 24,${waveBottom} L96,${waveBottom} C105,${waveBottom - 16} 103,68 98,42 C95,18 79,10 60,10 C41,10 25,18 22,42 Z`, fill: dark }),
          h("path", { d: `M25,44 C20,68 19,${waveBottom - 18} 28,${waveBottom - 2} L92,${waveBottom - 2} C101,${waveBottom - 18} 100,68 95,44 C91,20 77,13 60,13 C43,13 29,20 25,44 Z`, fill: fill })
        );
      case "sleek_bob":
        return h("path", {
          d: "M22,44 C20,68 23,88 33,96 L87,96 C97,88 100,68 98,44 C95,18 80,12 60,12 C40,12 25,18 22,44 Z",
          fill: fill
        });
      case "space_buns":
        return h("g", null,
          h("circle", { cx: 26, cy: 23, r: 12.5, fill: dark }),
          h("circle", { cx: 26, cy: 22, r: 11.2, fill: fill }),
          h("circle", { cx: 94, cy: 23, r: 12.5, fill: dark }),
          h("circle", { cx: 94, cy: 22, r: 11.2, fill: fill }),
          h("path", { d: "M27,46 C27,20 93,20 93,46 L92,65 L28,65 Z", fill: fill })
        );
      case "curtain_flow":
        return h("path", {
          d: "M23,44 C19,70 21,95 30,108 L90,108 C99,95 101,70 97,44 C94,18 78,12 60,12 C42,12 26,18 23,44 Z",
          fill: fill
        });
      case "curly_halo":
        return h("g", { fill: fill },
          h("circle", { cx: 26, cy: 40, r: 13 }),
          h("circle", { cx: 34, cy: 24, r: 14 }),
          h("circle", { cx: 52, cy: 17, r: 15 }),
          h("circle", { cx: 70, cy: 17, r: 15 }),
          h("circle", { cx: 86, cy: 25, r: 14 }),
          h("circle", { cx: 94, cy: 41, r: 13 }),
          h("circle", { cx: 24, cy: 58, r: 12 }),
          h("circle", { cx: 96, cy: 58, r: 12 }),
          h("circle", { cx: 28, cy: 76, r: 11 }),
          h("circle", { cx: 92, cy: 76, r: 11 })
        );
      case "curly_crop":
        return h("g", { fill: fill },
          h("circle", { cx: 36, cy: 25, r: 11 }),
          h("circle", { cx: 52, cy: 19, r: 12 }),
          h("circle", { cx: 69, cy: 19, r: 12 }),
          h("circle", { cx: 84, cy: 26, r: 11 })
        );
      default:
        return h("path", {
          d: "M28,48 C28,22 92,22 92,48 L91,62 L29,62 Z",
          fill: dark
        });
    }
  }

  function renderFrontHair(hairstyleId, uid, hair) {
    const fill = `url(#hairGrad_${uid})`;
    const hi = hair.light;
    const dark = hair.dark;

    switch (hairstyleId) {
      case "taper_quiff":
        return h("g", null,
          h("path", { d: "M29,46 C27,31 33,19 49,15 C64,12 81,16 88,28 C92,35 91,42 90,47 C86,36 78,31 65,31 C53,31 44,35 33,40 Z", fill: fill }),
          h("path", { d: "M42,20 C54,15 71,16 80,23 C69,21 56,22 45,27 Z", fill: hi, opacity: 0.55 }),
          h("path", { d: "M29,44 C31,37 33,34 34,47 L30,50 Z", fill: dark, opacity: 0.7 }),
          h("path", { d: "M91,44 C89,37 87,34 86,47 L90,50 Z", fill: dark, opacity: 0.7 })
        );
      case "clean_fade":
        return h("g", null,
          h("path", { d: "M30,45 C30,24 44,18 60,18 C76,18 90,24 90,45 C87,35 79,30 60,30 C41,30 33,35 30,45 Z", fill: fill }),
          h("path", { d: "M38,26 C48,22 72,22 82,26 C72,24 48,24 38,26 Z", fill: hi, opacity: 0.45 })
        );
      case "curly_crop":
        return h("g", null,
          h("path", { d: "M29,45 C29,28 39,18 60,18 C81,18 91,28 91,45 C84,35 76,31 60,31 C44,31 36,35 29,45 Z", fill: dark }),
          h("g", { fill: fill },
            h("circle", { cx: 36, cy: 32, r: 8.5 }),
            h("circle", { cx: 48, cy: 27, r: 9.5 }),
            h("circle", { cx: 61, cy: 25, r: 10 }),
            h("circle", { cx: 74, cy: 27, r: 9.2 }),
            h("circle", { cx: 84, cy: 33, r: 8.2 })
          ),
          h("circle", { cx: 56, cy: 22, r: 4, fill: hi, opacity: 0.35 }),
          h("circle", { cx: 69, cy: 23, r: 3.5, fill: hi, opacity: 0.3 })
        );
      case "slick_flow":
        return h("g", null,
          h("path", { d: "M28,46 C27,25 40,14 61,15 C81,15 92,25 92,46 C87,34 75,28 58,28 C44,28 34,34 28,46 Z", fill: fill }),
          h("path", { d: "M38,23 C50,17 72,18 82,26 C71,22 52,22 40,29 Z", fill: hi, opacity: 0.5 })
        );
      case "buzz_lineup":
        return h("path", {
          d: "M30,44 C30,24 43,19 60,19 C77,19 90,24 90,44 C88,34 83,31 76,30 L44,30 C37,31 32,34 30,44 Z",
          fill: fill,
          opacity: 0.92
        });
      case "side_sweep":
        return h("g", null,
          h("path", { d: "M29,47 C27,24 43,14 62,15 C80,16 92,26 91,47 C86,36 74,31 61,32 C50,33 41,37 33,39 Z", fill: fill }),
          h("path", { d: "M35,28 C46,20 67,19 80,26 C66,24 48,27 38,34 Z", fill: hi, opacity: 0.48 })
        );
      case "high_pony":
      case "space_buns":
        return h("g", null,
          h("path", { d: "M29,48 C29,22 45,17 60,17 C75,17 91,22 91,48 C87,36 77,29 60,30 C43,29 33,36 29,48 Z", fill: fill }),
          h("path", { d: "M42,22 C52,18 68,18 78,22 C68,21 52,21 42,22 Z", fill: hi, opacity: 0.45 })
        );
      case "long_waves":
      case "sleek_bob":
        return h("g", null,
          h("path", { d: "M27,50 C27,22 43,14 60,14 C77,14 93,22 93,50 C88,36 75,27 60,26 C45,27 32,36 27,50 Z", fill: fill }),
          h("path", { d: "M38,24 C49,17 68,17 82,24 C70,21 50,21 38,24 Z", fill: hi, opacity: 0.45 })
        );
      case "curtain_flow":
        return h("g", null,
          h("path", { d: "M28,51 C27,23 44,14 60,15 C76,14 93,23 92,51 C85,37 70,29 60,26 C50,29 35,37 28,51 Z", fill: fill }),
          h("path", { d: "M60,24 C53,33 44,44 33,52 C37,40 46,30 60,24 Z", fill: hi, opacity: 0.35 }),
          h("path", { d: "M60,24 C67,33 76,44 87,52 C83,40 74,30 60,24 Z", fill: hi, opacity: 0.35 })
        );
      case "curly_halo":
        return h("g", null,
          h("circle", { cx: 36, cy: 31, r: 9, fill: fill }),
          h("circle", { cx: 50, cy: 25, r: 10.5, fill: fill }),
          h("circle", { cx: 64, cy: 24, r: 10.5, fill: fill }),
          h("circle", { cx: 78, cy: 27, r: 9.5, fill: fill }),
          h("circle", { cx: 87, cy: 34, r: 8.5, fill: fill }),
          h("circle", { cx: 58, cy: 21, r: 4.5, fill: hi, opacity: 0.3 })
        );
      default:
        return null;
    }
  }

  function renderEyebrow(side, eyebrowId, expressionId, gender, hairDark) {
    const cx = side === "left" ? 44 : 76;
    const isRight = side === "right";
    let yShift = 0;
    let tilt = 0;
    if (expressionId === "locked_in") {
      yShift = 1.6;
      tilt = isRight ? -9 : 9;
    } else if (expressionId === "smirk") {
      yShift = isRight ? -1.4 : 0.6;
      tilt = isRight ? -6 : 2;
    } else if (expressionId === "wink" && isRight) {
      yShift = 1.2;
    }

    const baseWidth = eyebrowId === "bold" ? 3.5 : eyebrowId === "arched" ? 2.4 : 2.9;
    let d = "";
    if (eyebrowId === "arched") {
      d = isRight ? "M68,45 Q76,40.5 84,45.5" : "M36,45.5 Q44,40.5 52,45";
    } else if (eyebrowId === "bold") {
      d = isRight ? "M67,45.5 Q76,42.5 85,45" : "M35,45 Q44,42.5 53,45.5";
    } else if (eyebrowId === "slit") {
      if (isRight) {
        return h("g", { transform: `translate(0, ${yShift}) rotate(${tilt} ${cx} 45)` },
          h("path", { d: "M68,45 Q73,42.5 76.5,43", stroke: hairDark, strokeWidth: 3.1, strokeLinecap: "round", fill: "none" }),
          h("path", { d: "M79.5,43.4 L84.5,45", stroke: hairDark, strokeWidth: 2.9, strokeLinecap: "round", fill: "none" })
        );
      }
      d = "M35.5,45 Q44,42 52,45";
    } else {
      d = isRight
        ? (gender === "female" ? "M68,45 Q76,41.5 84,45" : "M68,45.2 Q76,42.2 84.5,45")
        : (gender === "female" ? "M36,45 Q44,41.5 52,45" : "M35.5,45 Q44,42.2 52,45.2");
    }

    return h("path", {
      d,
      transform: `translate(0, ${yShift}) rotate(${tilt} ${cx} 45)`,
      stroke: hairDark,
      strokeWidth: baseWidth,
      strokeLinecap: "round",
      fill: "none"
    });
  }

  function renderEye(side, eyeShape, eyeColor, expressionId, uid, gender, skinShadow) {
    const isRight = side === "right";
    const cx = isRight ? 75.5 : 44.5;
    const cy = 54.5;

    if (expressionId === "zen") {
      return h("g", null,
        h("path", {
          d: `M${cx - 6},${cy + 0.5} Q${cx},${cy + 4} ${cx + 6},${cy + 0.5}`,
          stroke: "#2C1D16",
          strokeWidth: 2.1,
          strokeLinecap: "round",
          fill: "none"
        }),
        gender === "female" && h("path", {
          d: `M${cx + (isRight ? 4 : -4)},${cy + 1} L${cx + (isRight ? 7.2 : -7.2)},${cy + 2.4}`,
          stroke: "#2C1D16",
          strokeWidth: 1.4,
          strokeLinecap: "round"
        })
      );
    }

    if (expressionId === "wink" && isRight) {
      return h("path", {
        d: `M${cx - 6},${cy + 1.5} Q${cx},${cy - 3.2} ${cx + 6},${cy + 1.5}`,
        stroke: "#2C1D16",
        strokeWidth: 2.3,
        strokeLinecap: "round",
        fill: "none"
      });
    }

    const ry = expressionId === "locked_in" ? Math.max(2.9, eyeShape.ry - 0.8) : eyeShape.ry;
    const rx = eyeShape.rx;
    const tilt = isRight ? -eyeShape.tilt : eyeShape.tilt;
    const irisGradId = `iris_${uid}_${side}`;

    return h("g", { transform: `rotate(${tilt} ${cx} ${cy})` },
      h("path", {
        d: `M${cx - rx},${cy - ry - 1.5} Q${cx},${cy - ry - 3.2} ${cx + rx},${cy - ry - 1.5}`,
        stroke: skinShadow,
        strokeWidth: 0.9,
        fill: "none",
        opacity: 0.65
      }),
      h("ellipse", { cx, cy, rx, ry, fill: "#FFFFFF" }),
      h("path", {
        d: `M${cx - rx},${cy} A${rx},${ry} 0 0,1 ${cx + rx},${cy} Q${cx},${cy - ry * 0.45} ${cx - rx},${cy} Z`,
        fill: "#DCE6F2",
        opacity: 0.55
      }),
      h("circle", { cx: cx + (isRight ? -0.3 : 0.3), cy: cy + 0.2, r: Math.min(ry * 0.88, 3.6), fill: `url(#${irisGradId})` }),
      h("circle", { cx: cx + (isRight ? -0.3 : 0.3), cy: cy + 0.2, r: Math.min(ry * 0.45, 1.85), fill: "#0F172A" }),
      h("circle", { cx: cx - 1.1, cy: cy - 1.1, r: 1.05, fill: "#FFFFFF" }),
      h("circle", { cx: cx + 1.1, cy: cy + 1.0, r: 0.5, fill: "#FFFFFF", opacity: 0.8 }),
      h("path", {
        d: `M${cx - rx - 0.3},${cy - 0.2} Q${cx},${cy - ry - 1.6} ${cx + rx + 0.3},${cy - 0.2}`,
        stroke: "#1B1615",
        strokeWidth: gender === "female" ? 2.2 : 1.7,
        strokeLinecap: "round",
        fill: "none"
      }),
      gender === "female" && h("path", {
        d: `M${cx + (isRight ? rx - 0.5 : -rx + 0.5)},${cy - 0.8} L${cx + (isRight ? rx + 2.4 : -rx - 2.4)},${cy - 2.6}`,
        stroke: "#1B1615",
        strokeWidth: 1.5,
        strokeLinecap: "round"
      })
    );
  }

  function renderNose(noseId, skin) {
    const sh = skin.shadow;
    const hi = skin.light;
    switch (noseId) {
      case "button":
        return h("g", null,
          h("path", { d: "M56.8,65.8 Q60,68.6 63.2,65.8", stroke: sh, strokeWidth: 1.6, strokeLinecap: "round", fill: "none" }),
          h("ellipse", { cx: 60, cy: 64.5, rx: 1.6, ry: 1.1, fill: hi, opacity: 0.65 })
        );
      case "sculpted":
        return h("g", null,
          h("path", { d: "M60.2,52 L61.5,64.8 Q60,67.5 56.5,66.2", stroke: sh, strokeWidth: 1.65, strokeLinecap: "round", fill: "none" }),
          h("path", { d: "M59.2,52.5 L59.4,63.2", stroke: hi, strokeWidth: 1.2, strokeLinecap: "round", opacity: 0.65 })
        );
      case "broad":
        return h("g", null,
          h("path", { d: "M55,65.5 Q60,69.3 65,65.5", stroke: sh, strokeWidth: 1.85, strokeLinecap: "round", fill: "none" }),
          h("circle", { cx: 56.8, cy: 65.8, r: 0.9, fill: sh, opacity: 0.7 }),
          h("circle", { cx: 63.2, cy: 65.8, r: 0.9, fill: sh, opacity: 0.7 }),
          h("ellipse", { cx: 60, cy: 63.5, rx: 1.8, ry: 1.4, fill: hi, opacity: 0.55 })
        );
      default:
        return h("g", null,
          h("path", { d: "M59.5,54 C60.5,58 61.5,62 61.2,64.8 C61,66.8 58,67.2 56.8,65.8", stroke: sh, strokeWidth: 1.6, strokeLinecap: "round", fill: "none" }),
          h("ellipse", { cx: 59.5, cy: 63.8, rx: 1.3, ry: 1.0, fill: hi, opacity: 0.55 })
        );
    }
  }

  function renderLipsAndExpression(lipStyleId, expressionId, gender, skin) {
    let lipBase = skin.lipDefault;
    let strokeW = 1.9;
    if (lipStyleId === "tinted") lipBase = "#C93B62";
    else if (lipStyleId === "full") strokeW = 2.6;
    else if (lipStyleId === "defined") lipBase = "#B84B59";

    if (expressionId === "grin") {
      return h("g", null,
        h("path", { d: "M48,74.5 Q60,76.8 72,74.5 Q70.5,85 60,85.2 Q49.5,85 48,74.5 Z", fill: "#FFFFFF", stroke: lipBase, strokeWidth: 1.5, strokeLinejoin: "round" }),
        h("path", { d: "M53,82 Q60,80.2 67,82 Q64,84.8 60,84.8 Q56,84.8 53,82 Z", fill: "#F472B6", opacity: 0.75 }),
        h("path", { d: "M50,75.8 Q60,77.6 70,75.8", stroke: "#E2E8F0", strokeWidth: 0.7, fill: "none" })
      );
    }

    if (expressionId === "smirk") {
      return h("g", null,
        h("path", { d: "M51.5,77.5 Q62,79.5 70.5,74.2", stroke: lipBase, strokeWidth: strokeW + 0.3, strokeLinecap: "round", fill: "none" }),
        h("path", { d: "M57,80.2 Q63,80.6 66,79", stroke: skin.shadow, strokeWidth: 1.1, strokeLinecap: "round", fill: "none", opacity: 0.6 })
      );
    }

    if (expressionId === "locked_in") {
      return h("g", null,
        h("path", { d: "M51.5,77.2 Q60,75.8 68.5,77.2", stroke: lipBase, strokeWidth: strokeW + 0.2, strokeLinecap: "round", fill: "none" }),
        h("path", { d: "M55,80.4 Q60,81.4 65,80.4", stroke: skin.shadow, strokeWidth: 1.1, strokeLinecap: "round", fill: "none", opacity: 0.65 })
      );
    }

    if (expressionId === "zen") {
      return h("path", {
        d: "M52,76.5 Q60,80.2 68,76.5",
        stroke: lipBase,
        strokeWidth: strokeW,
        strokeLinecap: "round",
        fill: "none"
      });
    }

    const topCurve = lipStyleId === "defined"
      ? "M50.5,75.8 Q56,74.2 60,75.6 Q64,74.2 69.5,75.8"
      : "M50.5,75.8 Q60,78.5 69.5,75.8";

    return h("g", null,
      (lipStyleId === "full" || lipStyleId === "tinted" || gender === "female") && h("path", {
        d: "M51,76.2 Q60,84 69,76.2 Q64,75 60,75.8 Q56,75 51,76.2 Z",
        fill: lipBase,
        opacity: 0.88
      }),
      h("path", {
        d: topCurve,
        stroke: lipBase,
        strokeWidth: strokeW,
        strokeLinecap: "round",
        fill: "none"
      }),
      h("path", {
        d: "M51.5,76 Q60,82.4 68.5,76",
        stroke: "#7F2730",
        strokeWidth: 1.25,
        strokeLinecap: "round",
        fill: "none",
        opacity: 0.85
      }),
      (lipStyleId === "tinted" || lipStyleId === "full") && h("ellipse", {
        cx: 60,
        cy: 79.6,
        rx: 3.4,
        ry: 0.85,
        fill: "#FFFFFF",
        opacity: 0.42
      })
    );
  }

  function renderFacialHair(facialHairId, hair) {
    if (!facialHairId || facialHairId === "none") return null;
    const fill = hair.dark;
    const mid = hair.base;
    switch (facialHairId) {
      case "stubble":
        return h("path", {
          d: "M33,66 C34,82 46,93.5 60,94.5 C74,93.5 86,82 87,66 L83,74 C76,84 68,89 60,89 C52,89 44,84 37,74 Z",
          fill: mid,
          opacity: 0.22
        });
      case "mustache":
        return h("path", {
          d: "M47,72.2 C51,68.4 57.5,69.2 60,71.0 C62.5,69.2 69,68.4 73,72.2 C69,73.4 64,72.4 60,72.9 C56,72.4 51,73.4 47,72.2 Z",
          fill: fill
        });
      case "goatee":
        return h("g", { fill: fill },
          h("path", { d: "M49,72.2 C52.5,69.0 57.5,69.6 60,71.2 C62.5,69.6 67.5,69.0 71,72.2 C68,73.2 63.5,72.5 60,72.9 C56.5,72.5 52,73.2 49,72.2 Z" }),
          h("path", { d: "M49,82 C52,85 56,86.5 60,86.5 C64,86.5 68,85 71,82 C70,89.5 66,94.5 60,95 C54,94.5 50,89.5 49,82 Z" })
        );
      case "trimmed_beard":
        return h("g", null,
          h("path", { d: "M31.5,58 C31.5,81 44,94.5 60,95.5 C76,94.5 88.5,81 88.5,58 L85.2,63 C82,78 73,85.5 60,85.5 C47,85.5 38,78 34.8,63 Z", fill: fill, opacity: 0.92 }),
          h("path", { d: "M48,72.0 C52,68.4 57.5,69.2 60,70.9 C62.5,69.2 68,68.4 72,72.0 C68,73.1 63.5,72.3 60,72.7 C56.5,72.3 52,73.1 48,72.0 Z", fill: fill })
        );
      case "full_beard":
        return h("g", null,
          h("path", { d: "M30,54 C29,81 42,98 60,99.5 C78,98 91,81 90,54 L85.5,60 C82.5,74 73,81.5 60,81.5 C47,81.5 37.5,74 34.5,60 Z", fill: fill }),
          h("path", { d: "M47,71.8 C51.5,67.8 57.5,68.8 60,70.6 C62.5,68.8 68.5,67.8 73,71.8 C69,73.4 63.8,72.2 60,72.7 C56.2,72.2 51,73.4 47,71.8 Z", fill: mid }),
          h("path", { d: "M46,85 Q60,90 74,85", stroke: mid, strokeWidth: 2, strokeLinecap: "round", fill: "none", opacity: 0.35 })
        );
      default:
        return null;
    }
  }

  function buildCommonDefs(uid, skin, hair, eyeColor, outfitPal) {
    return h("defs", null,
      h("radialGradient", { id: `skinGrad_${uid}`, cx: "38%", cy: "32%", r: "68%" },
        h("stop", { offset: "0%", stopColor: skin.light }),
        h("stop", { offset: "58%", stopColor: skin.base }),
        h("stop", { offset: "100%", stopColor: skin.shadow })
      ),
      h("linearGradient", { id: `neckGrad_${uid}`, x1: "0%", y1: "0%", x2: "0%", y2: "100%" },
        h("stop", { offset: "0%", stopColor: skin.shadow }),
        h("stop", { offset: "45%", stopColor: skin.base }),
        h("stop", { offset: "100%", stopColor: skin.shadow })
      ),
      h("linearGradient", { id: `limbGrad_${uid}`, x1: "25%", y1: "0%", x2: "85%", y2: "100%" },
        h("stop", { offset: "0%", stopColor: skin.light }),
        h("stop", { offset: "52%", stopColor: skin.base }),
        h("stop", { offset: "100%", stopColor: skin.shadow })
      ),
      h("linearGradient", { id: `hairGrad_${uid}`, x1: "25%", y1: "0%", x2: "85%", y2: "100%" },
        h("stop", { offset: "0%", stopColor: hair.light }),
        h("stop", { offset: "48%", stopColor: hair.base }),
        h("stop", { offset: "100%", stopColor: hair.dark })
      ),
      h("radialGradient", { id: `iris_${uid}_left`, cx: "45%", cy: "40%", r: "60%" },
        h("stop", { offset: "0%", stopColor: eyeColor.inner }),
        h("stop", { offset: "100%", stopColor: eyeColor.outer })
      ),
      h("radialGradient", { id: `iris_${uid}_right`, cx: "45%", cy: "40%", r: "60%" },
        h("stop", { offset: "0%", stopColor: eyeColor.inner }),
        h("stop", { offset: "100%", stopColor: eyeColor.outer })
      ),
      h("radialGradient", { id: `cheek_${uid}`, cx: "50%", cy: "50%", r: "50%" },
        h("stop", { offset: "0%", stopColor: skin.blush, stopOpacity: 0.36 }),
        h("stop", { offset: "100%", stopColor: skin.blush, stopOpacity: 0 })
      ),
      outfitPal && h("linearGradient", { id: `topGrad_${uid}`, x1: "20%", y1: "0%", x2: "85%", y2: "100%" },
        h("stop", { offset: "0%", stopColor: outfitPal.top1 }),
        h("stop", { offset: "100%", stopColor: outfitPal.top2 })
      ),
      outfitPal && h("linearGradient", { id: `shortGrad_${uid}`, x1: "15%", y1: "0%", x2: "85%", y2: "100%" },
        h("stop", { offset: "0%", stopColor: outfitPal.short1 }),
        h("stop", { offset: "100%", stopColor: outfitPal.short2 })
      ),
      h("clipPath", { id: `portraitClip_${uid}` },
        h("circle", { cx: 60, cy: 60, r: 58 })
      )
    );
  }

  function renderHeadForeground(cfg, expr, uid, faceShape, skin, hair, eyeShape, eyeColor) {
    return h("g", null,
      h("g", null,
        h("ellipse", { cx: 28.5, cy: 58, rx: 4.5, ry: 7.4, fill: skin.base }),
        h("path", { d: "M27.4,54 C26,56.5 26.2,60 28.2,61.6", stroke: skin.shadow, strokeWidth: 1.35, strokeLinecap: "round", fill: "none" }),
        h("ellipse", { cx: 91.5, cy: 58, rx: 4.5, ry: 7.4, fill: skin.base }),
        h("path", { d: "M92.6,54 C94,56.5 93.8,60 91.8,61.6", stroke: skin.shadow, strokeWidth: 1.35, strokeLinecap: "round", fill: "none" })
      ),
      h("path", { d: faceShape.path, fill: `url(#skinGrad_${uid})` }),
      h("ellipse", { cx: 52, cy: 36, rx: 14, ry: 6, fill: skin.light, opacity: 0.32 }),
      h("ellipse", { cx: 38.5, cy: 65, rx: 8.5, ry: 5.5, fill: `url(#cheek_${uid})` }),
      h("ellipse", { cx: 81.5, cy: 65, rx: 8.5, ry: 5.5, fill: `url(#cheek_${uid})` }),
      h("path", { d: "M31,42 C34,30 46,26 60,26 C74,26 86,30 89,42 C82,34 72,32 60,32 C48,32 38,34 31,42 Z", fill: skin.shadow, opacity: 0.16 }),
      cfg.gender === "male" && renderFacialHair(cfg.facialHair, hair),
      renderEye("left", eyeShape, eyeColor, expr, uid, cfg.gender, skin.shadow),
      renderEye("right", eyeShape, eyeColor, expr, uid, cfg.gender, skin.shadow),
      renderEyebrow("left", cfg.eyebrowStyle, expr, cfg.gender, hair.dark),
      renderEyebrow("right", cfg.eyebrowStyle, expr, cfg.gender, hair.dark),
      renderNose(cfg.noseStyle, skin),
      renderLipsAndExpression(cfg.lipStyle, expr, cfg.gender, skin),
      renderFrontHair(cfg.hairstyle, uid, hair)
    );
  }

  // Face-only circular portrait (for small 28-40px header, Squad & Wrapped chips)
  function FaceAvatarSvg(props) {
    if (!h) return null;
    const size = props.size || 72;
    const cfg = normalizeFaceConfig(props.config, props.genderHint);
    const expr = props.expressionOverride && EXPRESSIONS.some((e) => e.id === props.expressionOverride)
      ? props.expressionOverride
      : cfg.expression;

    const uid = useStableId("sf");
    const faceShape = findOption(FACE_SHAPES, cfg.faceShape, 0);
    const skin = findOption(SKIN_TONES, cfg.skinTone, 2);
    const hair = findOption(HAIR_COLORS, cfg.hairColor, 1);
    const eyeShape = findOption(EYE_SHAPES, cfg.eyeShape, 0);
    const eyeColor = findOption(EYE_COLORS, cfg.eyeColor, 0);

    return h("svg", {
      width: size,
      height: size,
      viewBox: "0 0 120 120",
      "aria-label": props.ariaLabel || "Stoke 3D Face Avatar",
      style: { display: "block", width: "100%", height: "100%", overflow: "visible" }
    },
      buildCommonDefs(uid, skin, hair, eyeColor, null),
      h("g", { clipPath: `url(#portraitClip_${uid})` },
        renderBackHair(cfg.hairstyle, uid, hair, false),
        h("path", {
          d: cfg.gender === "male"
            ? "M46.5,84 L73.5,84 L76.5,120 L43.5,120 Z"
            : "M48.5,84 L71.5,84 L73.5,120 L46.5,120 Z",
          fill: `url(#neckGrad_${uid})`
        }),
        h("path", {
          d: "M47,85 Q60,98 73,85 L73,94 Q60,104 47,94 Z",
          fill: skin.shadow,
          opacity: 0.45
        }),
        renderHeadForeground(cfg, expr, uid, faceShape, skin, hair, eyeShape, eyeColor)
      )
    );
  }

  // Full Dynamic Body + Customized Face Avatar (used on Home Page & Customize Your Vibe)
  function BodyAvatarSvg(props) {
    if (!h) return null;
    const width = props.width || 138;
    const height = props.height || 226;
    const profile = props.profile || {};
    const cfg = normalizeFaceConfig(props.config, profile.sex || profile.gender);
    const expr = props.expressionOverride && EXPRESSIONS.some((e) => e.id === props.expressionOverride)
      ? props.expressionOverride
      : cfg.expression;

    const uid = useStableId("sb");
    const faceShape = findOption(FACE_SHAPES, cfg.faceShape, 0);
    const skin = findOption(SKIN_TONES, cfg.skinTone, 2);
    const hair = findOption(HAIR_COLORS, cfg.hairColor, 1);
    const eyeShape = findOption(EYE_SHAPES, cfg.eyeShape, 0);
    const eyeColor = findOption(EYE_COLORS, cfg.eyeColor, 0);
    const paletteKey = (props.config && OUTFIT_PALETTES[props.config.bg]) ? props.config.bg : "emerald";
    const outfit = OUTFIT_PALETTES[paletteKey];

    const body = computeBodyProportions(profile, cfg);
    const isFemale = body.gender === "female";
    const cx = 90;

    // Gradual body anchor geometry centered around cx = 90
    const hs = body.heightScale;
    const yHeadTop = 10 + (1 - hs) * 14;
    const headScale = 0.68;
    const headTx = cx - 60 * headScale * body.cheekScaleX;
    const yNeckTop = yHeadTop + 56;
    const yShoulder = yNeckTop + 16;
    const yChest = yShoulder + 22;
    const yWaist = yChest + 27 * hs;
    const yHip = yWaist + 22 * hs;
    const yShortEnd = yHip + (isFemale ? 27 : 31) * hs;
    const yKnee = yShortEnd + 24 * hs;
    const yAnkle = yKnee + 26 * hs;
    const yShoeBottom = yAnkle + 11;

    const armXTopL = cx - body.shoulderHalfW + 3;
    const armXTopR = cx + body.shoulderHalfW - 3;
    const elbowX_L = cx - Math.max(body.waistHalfW, body.chestHalfW) - body.armStrokeW * 0.85 - 5;
    const elbowX_R = cx + Math.max(body.waistHalfW, body.chestHalfW) + body.armStrokeW * 0.85 + 5;
    const handX_L = cx - body.hipHalfW - body.armStrokeW * 0.9 - 6;
    const handX_R = cx + body.hipHalfW + body.armStrokeW * 0.9 + 6;
    const yElbow = yShoulder + 32 * hs;
    const yHand = yHip + 6;

    const legX_L = cx - body.legSpread;
    const legX_R = cx + body.legSpread;

    const topPath = isFemale
      ? `M${cx - body.neckHalfW - 2},${yShoulder - 1}
         Q${cx},${yShoulder + 10} ${cx + body.neckHalfW + 2},${yShoulder - 1}
         Q${cx + body.shoulderHalfW - 3},${yShoulder} ${cx + body.shoulderHalfW},${yShoulder + 11}
         Q${cx + body.chestHalfW},${yChest} ${cx + body.waistHalfW},${yWaist}
         Q${cx + body.hipHalfW + 1},${yHip - 4} ${cx + body.hipHalfW},${yHip + 2}
         Q${cx},${yHip + 6} ${cx - body.hipHalfW},${yHip + 2}
         Q${cx - body.hipHalfW - 1},${yHip - 4} ${cx - body.waistHalfW},${yWaist}
         Q${cx - body.chestHalfW},${yChest} ${cx - body.shoulderHalfW},${yShoulder + 11}
         Q${cx - body.shoulderHalfW + 3},${yShoulder} ${cx - body.neckHalfW - 2},${yShoulder - 1} Z`
      : `M${cx - body.neckHalfW - 3},${yShoulder - 2}
         Q${cx},${yShoulder + 10} ${cx + body.neckHalfW + 3},${yShoulder - 2}
         Q${cx + body.shoulderHalfW - 2},${yShoulder} ${cx + body.shoulderHalfW},${yShoulder + 12}
         Q${cx + body.chestHalfW},${yChest} ${cx + body.waistHalfW},${yWaist}
         Q${cx + body.hipHalfW},${yHip - 3} ${cx + body.hipHalfW},${yHip + 3}
         L${cx - body.hipHalfW},${yHip + 3}
         Q${cx - body.hipHalfW},${yHip - 3} ${cx - body.waistHalfW},${yWaist}
         Q${cx - body.chestHalfW},${yChest} ${cx - body.shoulderHalfW},${yShoulder + 12}
         Q${cx - body.shoulderHalfW + 2},${yShoulder} ${cx - body.neckHalfW - 3},${yShoulder - 2} Z`;

    const shortsPath = `
      M${cx - body.hipHalfW - 0.5},${yHip - 1}
      L${cx + body.hipHalfW + 0.5},${yHip - 1}
      Q${cx + body.hipHalfW + 3},${yHip + 14} ${legX_R + body.thighHalfW + 1.5},${yShortEnd}
      L${legX_R - body.thighHalfW + 1},${yShortEnd + 2}
      L${cx},${yHip + 15}
      L${legX_L + body.thighHalfW - 1},${yShortEnd + 2}
      L${legX_L - body.thighHalfW - 1.5},${yShortEnd}
      Q${cx - body.hipHalfW - 3},${yHip + 14} ${cx - body.hipHalfW - 0.5},${yHip - 1} Z
    `;

    function renderLeg(legCx, isRightLeg) {
      const sign = isRightLeg ? 1 : -1;
      const topW = body.thighHalfW;
      const kneeW = Math.max(4.6, body.thighHalfW * 0.72);
      const calfW = body.calfHalfW;
      const ankW = Math.max(3.8, body.calfHalfW * 0.65);

      const legD = `
        M${legCx - topW},${yShortEnd - 4}
        L${legCx + topW},${yShortEnd - 4}
        Q${legCx + kneeW + 1},${yKnee} ${legCx + calfW},${yKnee + 8}
        Q${legCx + calfW},${yAnkle - 8} ${legCx + ankW},${yAnkle}
        L${legCx - ankW},${yAnkle}
        Q${legCx - calfW},${yAnkle - 8} ${legCx - calfW},${yKnee + 8}
        Q${legCx - kneeW - 1},${yKnee} ${legCx - topW},${yShortEnd - 4} Z
      `;

      // Athletic sock + crisp 3D sneaker
      return h("g", null,
        h("path", { d: legD, fill: `url(#limbGrad_${uid})` }),
        // Subtle knee definition
        h("path", {
          d: `M${legCx - 3},${yKnee + 1} Q${legCx},${yKnee + 3} ${legCx + 3},${yKnee + 1}`,
          stroke: skin.shadow,
          strokeWidth: 1.1,
          fill: "none",
          opacity: 0.55
        }),
        // Crew sock collar
        h("path", {
          d: `M${legCx - ankW - 0.5},${yAnkle - 5} L${legCx + ankW + 0.5},${yAnkle - 5} L${legCx + ankW + 0.8},${yAnkle + 2} L${legCx - ankW - 0.8},${yAnkle + 2} Z`,
          fill: "#FFFFFF"
        }),
        h("line", {
          x1: legCx - ankW, y1: yAnkle - 3, x2: legCx + ankW, y2: yAnkle - 3,
          stroke: outfit.top1, strokeWidth: 1.4
        }),
        // Running Shoe
        h("path", {
          d: `M${legCx - ankW - 2},${yAnkle + 1}
              Q${legCx},${yAnkle - 1} ${legCx + sign * 4 + (sign > 0 ? ankW + 4 : -ankW - 4)},${yAnkle + 4}
              Q${legCx + sign * 11},${yShoeBottom - 2} ${legCx + sign * 8},${yShoeBottom}
              L${legCx - sign * 6},${yShoeBottom}
              Q${legCx - sign * 8},${yShoeBottom - 2} ${legCx - ankW - 2},${yAnkle + 1} Z`,
          fill: outfit.top2
        }),
        // White shoe midsole + highlight
        h("rect", {
          x: Math.min(legCx - 7, legCx + sign * 9) - 1,
          y: yShoeBottom - 3.2,
          width: 17,
          height: 3.4,
          rx: 1.7,
          fill: outfit.shoe
        }),
        h("line", {
          x1: legCx - 3, y1: yAnkle + 3.5, x2: legCx + sign * 4, y2: yAnkle + 4.8,
          stroke: outfit.trim, strokeWidth: 1.4, strokeLinecap: "round"
        })
      );
    }

    function renderArm(topX, elbowX, handX, isRightArm) {
      const sign = isRightArm ? 1 : -1;
      const upperW = body.armStrokeW * 1.06;
      const foreW = body.armStrokeW * 0.84;
      const sleeveEndX = topX + (elbowX - topX) * 0.45;
      const sleeveEndY = yShoulder + (yElbow - yShoulder) * 0.45;
      const midX = elbowX + sign * 1.8;
      return h("g", null,
        // Upper arm (subtle bicep thickness scaling with weight/build)
        h("path", {
          d: `M${topX},${yShoulder + 6} Q${(topX + midX) / 2 + sign * 1.5},${(yShoulder + yElbow) / 2} ${midX},${yElbow}`,
          stroke: `url(#limbGrad_${uid})`,
          strokeWidth: upperW,
          strokeLinecap: "round",
          fill: "none"
        }),
        // Tapered forearm angling cleanly toward hand
        h("path", {
          d: `M${midX},${yElbow} Q${(midX + handX) / 2},${(yElbow + yHand) / 2} ${handX},${yHand}`,
          stroke: `url(#limbGrad_${uid})`,
          strokeWidth: foreW,
          strokeLinecap: "round",
          fill: "none"
        }),
        // Fitted shirt sleeve covering shoulder cap
        h("path", {
          d: `M${topX},${yShoulder + 6} L${sleeveEndX},${sleeveEndY}`,
          stroke: `url(#topGrad_${uid})`,
          strokeWidth: upperW + 2.4,
          strokeLinecap: "round",
          fill: "none"
        }),
        // Sleeve trim stripe
        h("line", {
          x1: sleeveEndX - sign * 2.5, y1: sleeveEndY + 2, x2: sleeveEndX + sign * 2.5, y2: sleeveEndY - 2,
          stroke: outfit.trim, strokeWidth: 1.5, strokeLinecap: "round", opacity: 0.75
        }),
        // Stylized 3D hand
        h("circle", {
          cx: handX,
          cy: yHand + 1.5,
          r: Math.max(4.4, foreW * 0.62),
          fill: skin.base,
          stroke: skin.shadow,
          strokeWidth: 0.85
        })
      );
    }

    const backHairGroup = h("g", {
      transform: `translate(${headTx}, ${yHeadTop}) scale(${headScale * body.cheekScaleX}, ${headScale})`
    }, renderBackHair(cfg.hairstyle, uid, hair, true));

    const frontHeadGroup = h("g", {
      transform: `translate(${headTx}, ${yHeadTop}) scale(${headScale * body.cheekScaleX}, ${headScale})`
    }, renderHeadForeground(cfg, expr, uid, faceShape, skin, hair, eyeShape, eyeColor));

    return h("svg", {
      width,
      height,
      viewBox: "0 0 180 280",
      "aria-label": props.ariaLabel || `Stoke Dynamic Body Avatar (${body.gender}, ${body.heightCm}cm, ${body.weightKg}kg)`,
      "data-weight-kg": body.weightKg,
      "data-height-cm": body.heightCm,
      "data-size-factor": Number(body.sizeFactor.toFixed(3)),
      "data-avatar-gender": body.gender,
      style: {
        display: "block",
        width: "100%",
        height: "100%",
        overflow: "visible",
        transition: "all 0.35s ease"
      }
    },
      buildCommonDefs(uid, skin, hair, eyeColor, outfit),
      // Soft ambient ground shadow scaling proportionally with body stance
      h("ellipse", {
        cx,
        cy: yShoeBottom + 2,
        rx: 26 + body.sizeFactor * 16,
        ry: 5.5,
        fill: "rgba(5, 46, 22, 0.22)"
      }),
      // Back hair behind shoulders & neck
      backHairGroup,
      // Legs & Shoes
      renderLeg(legX_L, false),
      renderLeg(legX_R, true),
      // Arms behind/beside torso
      renderArm(armXTopL, elbowX_L, handX_L, false),
      renderArm(armXTopR, elbowX_R, handX_R, true),
      // Neck bridging head to upper torso
      h("path", {
        d: `M${cx - body.neckHalfW},${yNeckTop - 3} L${cx + body.neckHalfW},${yNeckTop - 3} L${cx + body.neckHalfW + 3},${yShoulder + 6} L${cx - body.neckHalfW - 3},${yShoulder + 6} Z`,
        fill: `url(#neckGrad_${uid})`
      }),
      // Shorts / Bottoms
      h("path", { d: shortsPath, fill: `url(#shortGrad_${uid})` }),
      // Torso Athletic Shirt
      h("path", { d: topPath, fill: `url(#topGrad_${uid})` }),
      // Subtle 3D shirt vertical highlight & collarbone shadow
      h("ellipse", {
        cx: cx - body.chestHalfW * 0.2,
        cy: yChest + 8,
        rx: body.chestHalfW * 0.48,
        ry: 18,
        fill: "#FFFFFF",
        opacity: 0.14
      }),
      // Collar trim + Shorts waistband accent
      h("path", {
        d: `M${cx - body.neckHalfW - 2.5},${yShoulder - 1} Q${cx},${yShoulder + 10.5} ${cx + body.neckHalfW + 2.5},${yShoulder - 1}`,
        stroke: outfit.trim,
        strokeWidth: 2,
        fill: "none",
        opacity: 0.9
      }),
      h("rect", {
        x: cx - body.hipHalfW - 0.5,
        y: yHip - 2,
        width: (body.hipHalfW + 0.5) * 2,
        height: 4.5,
        rx: 2,
        fill: outfit.accent,
        opacity: 0.85
      }),
      // Subtle Stoke lightning crest on chest
      h("polygon", {
        points: `${cx + 1},${yChest - 5} ${cx - 4.5},${yChest + 2.5} ${cx - 0.3},${yChest + 2.5} ${cx - 1.5},${yChest + 9.5} ${cx + 4.5},${yChest + 1.5} ${cx + 0.3},${yChest + 1.5}`,
        fill: outfit.trim,
        opacity: 0.92
      }),
      // Lower torso contour line for realism across build changes
      body.sizeFactor > 0.52 && h("path", {
        d: `M${cx - body.waistHalfW * 0.55},${yWaist + 7} Q${cx},${yWaist + 12} ${cx + body.waistHalfW * 0.55},${yWaist + 7}`,
        stroke: "rgba(0,0,0,0.16)",
        strokeWidth: 1.4,
        strokeLinecap: "round",
        fill: "none"
      }),
      // Head & Custom Face Foreground
      frontHeadGroup
    );
  }

  global.StokeFaceAvatar = {
    GENDERS: GENDERS,
    FACE_SHAPES: FACE_SHAPES,
    SKIN_TONES: SKIN_TONES,
    HAIRSTYLES: HAIRSTYLES,
    HAIR_COLORS: HAIR_COLORS,
    EYE_SHAPES: EYE_SHAPES,
    EYE_COLORS: EYE_COLORS,
    EYEBROW_STYLES: EYEBROW_STYLES,
    NOSE_STYLES: NOSE_STYLES,
    LIP_STYLES: LIP_STYLES,
    FACIAL_HAIRS: FACIAL_HAIRS,
    EXPRESSIONS: EXPRESSIONS,
    BODY_ADJUST_STEPS: BODY_ADJUST_STEPS,
    resolveGenderFromProfile: resolveGenderFromProfile,
    computeBodyProportions: computeBodyProportions,
    normalizeFaceConfig: normalizeFaceConfig,
    randomizeFaceConfig: randomizeFaceConfig,
    FaceAvatarSvg: FaceAvatarSvg,
    BodyAvatarSvg: BodyAvatarSvg
  };
})(window);
