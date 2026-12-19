/**
 * STOKE FITNESS — REAL-TIME 3D ANATOMICAL UPPER-BODY ENGINE (Three.js + Morph Targets)
 * Renders a realistic studio-lit 3D human upper-body figure (head, neck, shoulders, chest,
 * abdomen/stomach, and both arms/hands from waist up) with live GPU morph targets driven by
 * the user's saved database weight & gender:
 *   - 45–55 kg: Slim body
 *   - 56–65 kg: Lean body
 *   - 66–75 kg: Average/fit body
 *   - 76–85 kg: Slightly bulky body
 *   - 86–95 kg: Heavy/broad body
 *   - 96–105 kg: Large/heavy body
 *   - 106–120 kg: Extra-large body
 */
(function (global) {
  "use strict";

  const React = global.React;

  const WEIGHT_TIERS = [
    { id: "slim", min: 0, max: 55.9, label: "Slim", badge: "45–55 kg · Slim Build" },
    { id: "lean", min: 56, max: 65.9, label: "Lean", badge: "56–65 kg · Lean Build" },
    { id: "fit", min: 66, max: 75.9, label: "Average / Fit", badge: "66–75 kg · Athletic Fit" },
    { id: "bulky", min: 76, max: 85.9, label: "Slightly Bulky", badge: "76–85 kg · Broad Build" },
    { id: "heavy", min: 86, max: 95.9, label: "Heavy / Broad", badge: "86–95 kg · Heavy Build" },
    { id: "large", min: 96, max: 105.9, label: "Large / Heavy", badge: "96–105 kg · Large Body" },
    { id: "xlarge", min: 106, max: 999, label: "Extra-Large", badge: "106–120 kg · Extra-Large" }
  ];

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function gauss(x, center, width) {
    const d = (x - center) / width;
    return Math.exp(-d * d);
  }

  function resolveGender(profile, overrideGender) {
    const raw = overrideGender || (profile && (profile.sex || profile.gender || profile.avatar_config?.gender)) || "male";
    const s = String(raw).toLowerCase().trim();
    if (s === "female" || s.startsWith("f")) return "female";
    return "male";
  }

  function getWeightTier(weightKg) {
    const w = clamp(Number(weightKg) || 70, 35, 200);
    return WEIGHT_TIERS.find((t) => w >= t.min && w <= t.max) || WEIGHT_TIERS[2];
  }

  /**
   * Computes continuous morph-target weights & proportional parameters from saved weightKg & gender.
   * Morph targets ordering in BufferGeometry:
   *   [0] slim (50 kg)
   *   [1] bulky (85 kg)
   *   [2] heavy (100 kg)
   *   [3] xlarge (115 kg)
   *   [4] female (anatomical gender silhouette)
   */
  function computeMorphInfluences(weightKg, gender) {
    const w = clamp(Number(weightKg) || 70, 42, 130);
    const isFemale = resolveGender(null, gender) === "female";

    // Anchors:
    //  45..50 kg -> slim = 1.0..1.15
    //  60 kg     -> slim = 0.45 (lean halfway to 70kg fit base)
    //  70 kg     -> base (all size morphs = 0.0)
    //  85 kg     -> bulky = 1.0
    //  92 kg     -> bulky = 0.45, heavy = 0.55
    // 100 kg     -> heavy = 1.0
    // 115+ kg    -> xlarge = 1.0..1.12
    let slim = 0, bulky = 0, heavy = 0, xlarge = 0;

    if (w <= 70) {
      if (w <= 50) {
        slim = 1.0 + clamp((50 - w) / 15, 0, 0.25);
      } else {
        // Gradual curve from 50kg (slim=1) through 60kg (lean ~0.48) to 70kg (fit=0)
        const t = (70 - w) / 20; // 1 at 50, 0.5 at 60, 0 at 70
        slim = t * 0.92 + Math.pow(t, 1.5) * 0.08;
      }
    } else if (w <= 85) {
      const t = (w - 70) / 15; // 0 at 70, 1 at 85
      bulky = smoothstep(0, 1, t);
    } else if (w <= 100) {
      const t = (w - 85) / 15; // 0 at 85, 1 at 100
      bulky = 1 - smoothstep(0, 1, t);
      heavy = smoothstep(0, 1, t);
    } else {
      const t = clamp((w - 100) / 15, 0, 1.15); // 0 at 100, 1 at 115
      heavy = Math.max(0, 1 - smoothstep(0, 1, t));
      xlarge = smoothstep(0, 1, t);
      if (w > 115) {
        xlarge = 1.0 + clamp((w - 115) / 20, 0, 0.15);
      }
    }

    // Subcutaneous softening ratio [0..1] blends muscle striations into heavier natural body volume
    const adiposity = clamp((w - 68) / 42, 0, 1);

    return {
      weightKg: Number(w.toFixed(1)),
      gender: isFemale ? "female" : "male",
      tier: getWeightTier(w),
      adiposity,
      influences: [slim, bulky, heavy, xlarge, isFemale ? 1.0 : 0.0]
    };
  }

  /**
   * Presets defining true anatomical sculpture differences per weight & gender.
   */
  function getSculptPreset(key) {
    switch (key) {
      case "slim": // ~50 kg slender
        return {
          neckR: 0.128,
          shoulderW: 0.45,
          chestW: 0.37,
          chestDepthF: 0.22,
          pecRelief: 0.032,
          waistW: 0.25,
          hipW: 0.29,
          stomachF: 0.15,
          bellyBulge: 0.0,
          flankAdd: -0.02,
          abRelief: 0.024,
          backDepth: 0.21,
          armScale: 0.76,
          armSpread: 0.28,
          shoulderX: 0.43,
          femaleMix: 0
        };
      case "bulky": // ~85 kg slightly bulky broad
        return {
          neckR: 0.188,
          shoulderW: 0.61,
          chestW: 0.53,
          chestDepthF: 0.32,
          pecRelief: 0.062,
          waistW: 0.42,
          hipW: 0.43,
          stomachF: 0.27,
          bellyBulge: 0.09,
          flankAdd: 0.05,
          abRelief: 0.010,
          backDepth: 0.28,
          armScale: 1.26,
          armSpread: 0.38,
          shoulderX: 0.56,
          femaleMix: 0
        };
      case "heavy": // ~100 kg visibly large heavy body
        return {
          neckR: 0.215,
          shoulderW: 0.65,
          chestW: 0.58,
          chestDepthF: 0.35,
          pecRelief: 0.045,
          waistW: 0.54,
          hipW: 0.54,
          stomachF: 0.36,
          bellyBulge: 0.24,
          flankAdd: 0.13,
          abRelief: 0.0,
          backDepth: 0.31,
          armScale: 1.44,
          armSpread: 0.44,
          shoulderX: 0.60,
          femaleMix: 0
        };
      case "xlarge": // ~115 kg extra-large heavy body
        return {
          neckR: 0.242,
          shoulderW: 0.70,
          chestW: 0.65,
          chestDepthF: 0.39,
          pecRelief: 0.032,
          waistW: 0.64,
          hipW: 0.63,
          stomachF: 0.44,
          bellyBulge: 0.35,
          flankAdd: 0.20,
          abRelief: 0.0,
          backDepth: 0.34,
          armScale: 1.62,
          armSpread: 0.48,
          shoulderX: 0.64,
          femaleMix: 0
        };
      case "female": // Base ~70kg female silhouette delta relative to fit male base
        return {
          neckR: 0.138,
          shoulderW: 0.46,
          chestW: 0.41,
          chestDepthF: 0.26,
          pecRelief: 0.075,
          waistW: 0.30,
          hipW: 0.42,
          stomachF: 0.20,
          bellyBulge: 0.02,
          flankAdd: 0.02,
          abRelief: 0.015,
          backDepth: 0.23,
          armScale: 0.84,
          armSpread: 0.28,
          shoulderX: 0.44,
          femaleMix: 1.0
        };
      default: // "fit" ~70 kg balanced muscular athletic male base
        return {
          neckR: 0.160,
          shoulderW: 0.57,
          chestW: 0.47,
          chestDepthF: 0.28,
          pecRelief: 0.068,
          waistW: 0.33,
          hipW: 0.36,
          stomachF: 0.20,
          bellyBulge: 0.0,
          flankAdd: 0.0,
          abRelief: 0.036,
          backDepth: 0.25,
          armScale: 1.06,
          armSpread: 0.34,
          shoulderX: 0.52,
          femaleMix: 0
        };
    }
  }

  /**
   * Evaluates one vertex on the unified anatomical pelvis+abdomen+chest+shoulders+neck mesh.
   * u in [0..1] (around circumference, PI/2 = front +Z), v in [0..1] (bottom pelvis to upper neck).
   */
  function evalTorsoVertex(u, v, p) {
    const theta = u * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const isFront = Math.max(0, sinT);
    const isBack = Math.max(0, -sinT);

    // Height y maps from -1.06 (lower abdomen/pelvis) to +0.98 (upper neck inside head base)
    const y = -1.06 + v * 2.04;

    // Lateral width envelope rx(v)
    let rx = p.hipW;
    if (v < 0.20) {
      rx = p.hipW * (1 - smoothstep(0.0, 0.20, v)) + (p.waistW + p.flankAdd * 0.5) * smoothstep(0.0, 0.20, v);
    } else if (v < 0.46) {
      const k = smoothstep(0.20, 0.46, v);
      rx = (p.waistW + p.flankAdd * 0.5) * (1 - k) + p.chestW * k;
    } else if (v < 0.74) {
      const k = smoothstep(0.46, 0.74, v);
      rx = p.chestW * (1 - k) + p.shoulderW * k;
    } else if (v < 0.85) {
      const k = smoothstep(0.74, 0.85, v);
      rx = p.shoulderW * (1 - k) + (p.neckR * 1.16) * k;
    } else {
      const k = smoothstep(0.85, 1.0, v);
      rx = (p.neckR * 1.16) * (1 - k) + p.neckR * k;
    }

    // Soft lateral flank love-handles around lower waist when heavier
    rx += p.flankAdd * gauss(v, 0.24, 0.16);

    // Trapezius neck slope fullness
    if (v >= 0.72 && v <= 0.88) {
      const trap = gauss(v, 0.80, 0.05) * Math.pow(Math.abs(cosT), 1.35);
      rx += trap * 0.055 * p.armScale;
    }

    // Front & Back Z depth envelope
    let rzFront = p.stomachF;
    if (v < 0.45) {
      const k = smoothstep(0.05, 0.45, v);
      rzFront = (p.stomachF + p.bellyBulge * gauss(v, 0.22, 0.18)) * (1 - k * 0.35) + p.chestDepthF * (k * 0.35);
      // Dominant rounded protruding belly/stomach centered around abdomen v = 0.24
      rzFront += p.bellyBulge * gauss(v, 0.24, 0.17);
    } else if (v < 0.80) {
      const k = smoothstep(0.45, 0.78, v);
      const bellyTail = p.bellyBulge * gauss(v, 0.24, 0.17);
      rzFront = p.stomachF * (1 - k) + p.chestDepthF * k + bellyTail * 0.35;
    } else {
      const k = smoothstep(0.80, 0.91, v);
      rzFront = p.chestDepthF * (1 - k) + (p.neckR * 0.94) * k;
    }

    let rzBack = p.backDepth;
    if (v < 0.42) {
      rzBack = p.backDepth * 0.86 + p.bellyBulge * 0.25 * gauss(v, 0.22, 0.20);
    } else if (v < 0.80) {
      rzBack = p.backDepth * (0.86 + 0.24 * smoothstep(0.42, 0.74, v));
    } else {
      const k = smoothstep(0.80, 0.91, v);
      rzBack = p.backDepth * 1.1 * (1 - k) + (p.neckR * 0.94) * k;
    }

    let x = rx * cosT;
    let z = sinT >= 0 ? rzFront * sinT : rzBack * sinT;

    // Anatomical bilateral contours
    // 1. Pectorals / Bust contours on Front chest (v = 0.50 .. 0.74)
    if (isFront > 0.05) {
      const chestBand = p.femaleMix > 0.5
        ? gauss(v, 0.57, 0.075) // Rounded female bust height
        : (smoothstep(0.50, 0.56, v) * (1 - smoothstep(0.71, 0.77, v)));
      const sideMound = Math.pow(Math.sin(clamp(Math.abs(cosT), 0, 0.92) * Math.PI * 1.05), 1.3);
      const centerGroove = gauss(cosT, 0, 0.14);
      z += chestBand * sideMound * p.pecRelief * isFront;
      // Sternum central depression
      z -= gauss(v, 0.63, 0.11) * centerGroove * 0.025 * isFront * (1 - p.bellyBulge * 1.6);

      // Clavicle & suprasternal notch dip around v = 0.78
      z -= gauss(v, 0.81, 0.035) * gauss(cosT, 0, 0.18) * 0.026 * isFront;
      z += gauss(v, 0.77, 0.02) * smoothstep(0.15, 0.65, Math.abs(cosT)) * 0.015 * isFront;

      // Abdominal muscle relief (6-pack columns & tendinous lines ONLY on lean/fit, smoothing out completely for heavy)
      if (p.abRelief > 0.002 && v > 0.08 && v < 0.50) {
        const abRegion = Math.sin(clamp((v - 0.08) / 0.42, 0, 1) * Math.PI);
        const abColumns = Math.sin(clamp(Math.abs(cosT) / 0.45, 0, 1) * Math.PI) * smoothstep(0.52, 0.10, Math.abs(cosT));
        const segments = 0.65 + 0.35 * Math.cos((v - 0.28) * Math.PI * 8.5);
        z += abRegion * abColumns * segments * p.abRelief * isFront;
        // Linea alba vertical furrow
        z -= abRegion * gauss(cosT, 0, 0.065) * p.abRelief * 0.65 * isFront;
      }

      // Belly dome roundness (smooth convex anterior forward arc peaking mid-front)
      if (p.bellyBulge > 0.01 && v > 0.04 && v < 0.54) {
        const dome = Math.pow(isFront, 1.35) * gauss(v, 0.25, 0.16);
        z += dome * p.bellyBulge * 0.52;
      }
    }

    // 2. Spinal groove along Back (v = 0.10 .. 0.78)
    if (isBack > 0.25 && v > 0.08 && v < 0.82) {
      z += gauss(cosT, 0, 0.16) * 0.028 * isBack * (1 - p.bellyBulge * 1.4);
    }

    return [x, y, z];
  }

  /**
   * Generates seamless parametric Torso + Neck BufferGeometry WITH Morph Targets
   */
  function createTorsoGeometry(THREE) {
    const U = 64;
    const V = 56;
    const basePreset = getSculptPreset("fit");
    const morphKeys = ["slim", "bulky", "heavy", "xlarge", "female"];
    const morphPresets = morphKeys.map(getSculptPreset);

    const posArray = [];
    const uvArray = [];
    const morphArrays = morphKeys.map(() => []);

    for (let iv = 0; iv <= V; iv++) {
      const v = iv / V;
      for (let iu = 0; iu <= U; iu++) {
        const u = iu / U;
        const [bx, by, bz] = evalTorsoVertex(u, v, basePreset);
        posArray.push(bx, by, bz);
        uvArray.push(u, v);

        for (let m = 0; m < morphPresets.length; m++) {
          const [mx, my, mz] = evalTorsoVertex(u, v, morphPresets[m]);
          morphArrays[m].push(mx, my, mz);
        }
      }
    }

    const indices = [];
    const stride = U + 1;
    for (let iv = 0; iv < V; iv++) {
      for (let iu = 0; iu < U; iu++) {
        const a = iv * stride + iu;
        const b = (iv + 1) * stride + iu;
        const c = (iv + 1) * stride + (iu + 1);
        const d = iv * stride + (iu + 1);
        // Outward winding verified: (b-a) x (d-a) points outward
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    // Close bottom waist cap cleanly so tilted view shows solid underside
    const centerIdx = posArray.length / 3;
    posArray.push(0, -1.06, 0);
    uvArray.push(0.5, 0);
    for (let m = 0; m < morphPresets.length; m++) {
      morphArrays[m].push(0, -1.06, 0);
    }
    for (let iu = 0; iu < U; iu++) {
      indices.push(centerIdx, iu, iu + 1);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute(posArray, 3));
    geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvArray, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    geom.morphAttributes.position = [];
    geom.morphAttributes.normal = [];
    for (let m = 0; m < morphArrays.length; m++) {
      const mPos = new THREE.Float32BufferAttribute(morphArrays[m], 3, false);
      geom.morphAttributes.position.push(mPos);
      const tmp = new THREE.BufferGeometry();
      tmp.setAttribute("position", mPos);
      tmp.setIndex(indices);
      tmp.computeVertexNormals();
      geom.morphAttributes.normal.push(tmp.getAttribute("normal"));
    }
    return geom;
  }

  /**
   * Evaluates one vertex on Left (+1/-1 side) Sculpted Arm + Shoulder Cap + Hand.
   * u in [0..1], t in [0..1] (0 = shoulder socket, 1 = fingertips).
   */
  function evalArmVertex(u, t, sideSign, p) {
    const theta = u * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const shoulderY = 0.56;
    const armLen = 1.52;
    const y = shoulderY - t * armLen;

    // Slight natural elbow curve forward + clean shoulder root tuck inside torso
    const swayX = sideSign * (
      p.shoulderX - 0.11 +
      smoothstep(0.0, 0.22, t) * (0.06 + p.armSpread * 0.45) +
      smoothstep(0.22, 0.90, t) * (p.armSpread * 0.58)
    );
    const bendZ = 0.03 * Math.sin(t * Math.PI) + smoothstep(0.45, 0.95, t) * 0.08;

    // Radius profile along arm: rounded deltoid cap -> bicep -> elbow -> forearm -> wrist -> flattened hand
    let radX = 0.11;
    let radZ = 0.11;
    const s = p.armScale;
    const heavyArmPad = Math.max(0, s - 1.0) * 0.35;

    if (t < 0.06) {
      // Smooth rounded socket tuck inside chest/shoulder
      const k = smoothstep(0, 0.06, t);
      radX = (0.04 + 0.115 * k) * Math.sqrt(s);
      radZ = (0.04 + 0.12 * k) * Math.sqrt(s);
    } else if (t < 0.22) {
      // Deltoid cap
      const d = gauss(t, 0.14, 0.09);
      radX = (0.112 + 0.025 * d) * (0.75 + 0.25 * s);
      radZ = (0.116 + 0.025 * d) * (0.75 + 0.25 * s);
    } else if (t < 0.48) {
      // Bicep & Tricep belly
      const bi = gauss(t, 0.35, 0.11);
      radX = (0.092 + 0.016 * bi + heavyArmPad * 0.05) * (0.72 + 0.28 * s);
      radZ = (0.098 + 0.022 * bi + heavyArmPad * 0.05) * (0.72 + 0.28 * s);
    } else if (t < 0.56) {
      // Elbow transition
      const k = smoothstep(0.48, 0.56, t);
      const rUp = 0.092 * (0.72 + 0.28 * s);
      const rElb = 0.076 * (0.76 + 0.24 * s);
      radX = rUp * (1 - k) + rElb * k;
      radZ = radX * 1.02;
    } else if (t < 0.80) {
      // Forearm taper
      const k = smoothstep(0.56, 0.80, t);
      const fBulge = gauss(t, 0.62, 0.08);
      const baseR = (0.082 + 0.012 * fBulge) * (0.74 + 0.26 * s) * (1 - k * 0.38);
      radX = baseR;
      radZ = baseR * 1.05;
    } else if (t < 0.86) {
      // Wrist
      radX = 0.048 * (0.80 + 0.20 * s);
      radZ = 0.056 * (0.80 + 0.20 * s);
    } else {
      // Anatomically sculpted hand paddle (narrower lateral width, deeper front-back palm, rounded fingertips)
      const hT = (t - 0.86) / 0.14;
      const tipTaper = Math.sqrt(Math.max(0.001, 1 - Math.pow(hT, 1.8)));
      radX = 0.036 * (0.84 + 0.16 * s) * tipTaper;
      radZ = (0.072 + 0.012 * Math.sin(hT * Math.PI)) * (0.84 + 0.16 * s) * tipTaper;
    }

    const x = swayX + radX * cosT;
    const z = bendZ + radZ * sinT;
    return [x, y, z];
  }

  function createArmGeometry(THREE, sideSign) {
    const U = 28;
    const T = 48;
    const basePreset = getSculptPreset("fit");
    const morphKeys = ["slim", "bulky", "heavy", "xlarge", "female"];
    const morphPresets = morphKeys.map(getSculptPreset);

    const posArray = [];
    const uvArray = [];
    const morphArrays = morphKeys.map(() => []);

    for (let it = 0; it <= T; it++) {
      const t = it / T;
      for (let iu = 0; iu <= U; iu++) {
        const u = iu / U;
        const [bx, by, bz] = evalArmVertex(u, t, sideSign, basePreset);
        posArray.push(bx, by, bz);
        uvArray.push(u, 1 - t);

        for (let m = 0; m < morphPresets.length; m++) {
          const [mx, my, mz] = evalArmVertex(u, t, sideSign, morphPresets[m]);
          morphArrays[m].push(mx, my, mz);
        }
      }
    }

    // Notice t increases DOWNWARD (-y), so (+t) is -y while (+u) is +theta -> flip quad winding vs torso for outward normals!
    const indices = [];
    const stride = U + 1;
    for (let it = 0; it < T; it++) {
      for (let iu = 0; iu < U; iu++) {
        const a = it * stride + iu;
        const b = (it + 1) * stride + iu;
        const c = (it + 1) * stride + (iu + 1);
        const d = it * stride + (iu + 1);
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute(posArray, 3));
    geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvArray, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    geom.morphAttributes.position = [];
    geom.morphAttributes.normal = [];
    for (let m = 0; m < morphArrays.length; m++) {
      const mPos = new THREE.Float32BufferAttribute(morphArrays[m], 3, false);
      geom.morphAttributes.position.push(mPos);
      const tmp = new THREE.BufferGeometry();
      tmp.setAttribute("position", mPos);
      tmp.setIndex(indices);
      tmp.computeVertexNormals();
      geom.morphAttributes.normal.push(tmp.getAttribute("normal"));
    }
    return geom;
  }

  /**
   * Sculpted matte-white mannequin head with brow ridge, nose bridge, cheekbones, ears & male/female jaw.
   */
  function evalHeadVertex(u, v, isFemale) {
    const theta = u * Math.PI * 2;
    const phi = v * Math.PI; // 0 = crown top (+y), PI = base into neck
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    // Head spans y = +0.88 to +1.42 (centered at y = 1.15)
    const centerY = 1.15;
    let rx = (isFemale ? 0.195 : 0.215) * sinP;
    let ry = 0.270 * cosP;
    let rz = (isFemale ? 0.235 : 0.250) * sinP;

    // Taper lower half into sculpted chin & jaw rather than balloon sphere
    const lowerRatio = smoothstep(0.46, 0.92, v);
    const jawNarrow = isFemale ? 0.42 : 0.28;
    rx *= (1 - lowerRatio * jawNarrow);
    rz *= (1 - lowerRatio * 0.24);

    // Front facial sculpt details (+z = sinT > 0)
    const isFront = Math.max(0, sinT);
    const faceCenterX = gauss(cosT, 0, 0.16);
    const eyeSocket = gauss(Math.abs(cosT), 0.34, 0.15) * gauss(v, 0.50, 0.08);

    let x = rx * cosT;
    let y = centerY + ry;
    let z = rz * sinT;

    if (sinT > 0) {
      // Forehead & brow ridge (v ~ 0.42)
      z += gauss(v, 0.42, 0.06) * gauss(cosT, 0, 0.45) * 0.018 * isFront;
      // Subtle hollowed eye sockets
      z -= eyeSocket * 0.022 * isFront;
      // Sculpted nose bridge & tip (v = 0.48..0.67)
      const noseProfile = smoothstep(0.46, 0.63, v) * (1 - smoothstep(0.64, 0.72, v));
      z += noseProfile * faceCenterX * (isFemale ? 0.052 : 0.062);
      // Cheekbone definition
      z += gauss(Math.abs(cosT), 0.44, 0.18) * gauss(v, 0.62, 0.09) * 0.018;
      // Subtle lips/chin step
      z += gauss(v, 0.76, 0.04) * faceCenterX * 0.014;
      z += gauss(v, 0.87, 0.06) * faceCenterX * (isFemale ? 0.016 : 0.024);
    } else {
      // Back cranium curvature
      z -= gauss(v, 0.42, 0.24) * 0.03 * Math.max(0, -sinT);
    }

    // Bilateral subtle sculpted ears
    const earMask = gauss(Math.abs(cosT), 0.96, 0.09) * gauss(v, 0.56, 0.10) * gauss(sinT, -0.05, 0.22);
    x += Math.sign(cosT) * earMask * 0.028;

    return [x, y, z];
  }

  function createHeadGeometry(THREE) {
    const U = 52;
    const V = 44;
    const posArray = [];
    const femArray = [];
    const uvArray = [];

    for (let iv = 0; iv <= V; iv++) {
      const v = iv / V;
      for (let iu = 0; iu <= U; iu++) {
        const u = iu / U;
        const [mx, my, mz] = evalHeadVertex(u, v, false);
        const [fx, fy, fz] = evalHeadVertex(u, v, true);
        posArray.push(mx, my, mz);
        femArray.push(fx, fy, fz);
        uvArray.push(u, 1 - v);
      }
    }

    const indices = [];
    const stride = U + 1;
    for (let iv = 0; iv < V; iv++) {
      for (let iu = 0; iu < U; iu++) {
        const a = iv * stride + iu;
        const b = (iv + 1) * stride + iu;
        const c = (iv + 1) * stride + (iu + 1);
        const d = iv * stride + (iu + 1);
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute(posArray, 3));
    geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvArray, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const baseNorm = geom.getAttribute("normal");
    const fGeom = new THREE.BufferGeometry();
    const fPosAttr = new THREE.Float32BufferAttribute(femArray, 3, false);
    fGeom.setAttribute("position", fPosAttr);
    fGeom.setIndex(indices);
    fGeom.computeVertexNormals();

    const zeroPos = () => new THREE.Float32BufferAttribute(posArray.slice(), 3, false);
    const zeroNorm = () => new THREE.Float32BufferAttribute(baseNorm.array.slice(), 3, false);

    geom.morphAttributes.position = [zeroPos(), zeroPos(), zeroPos(), zeroPos(), fPosAttr];
    geom.morphAttributes.normal = [zeroNorm(), zeroNorm(), zeroNorm(), zeroNorm(), fGeom.getAttribute("normal")];
    return geom;
  }

  /**
   * Procedural 512x512 studio anatomical texture & bump map synced smoothly to adiposity & gender.
   */
  const _texCache = new Map();
  function getBodyTextureSet(THREE, gender, weightKg) {
    const wBucket = Math.round(clamp(weightKg, 40, 125) / 5) * 5;
    const cacheKey = `body_${gender}_${wBucket}`;
    if (_texCache.has(cacheKey)) return _texCache.get(cacheKey);

    const W = 512, H = 512;
    const diffCanvas = document.createElement("canvas");
    diffCanvas.width = W;
    diffCanvas.height = H;
    const ctx = diffCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = W;
    bumpCanvas.height = H;
    const bctx = bumpCanvas.getContext("2d");

    const adiposity = clamp((wBucket - 68) / 42, 0, 1);
    const muscleVis = clamp(1 - adiposity * 0.85, 0.08, 1);

    // Rich anatomical terracotta coral base (lean/fit) -> warm sand-terracotta (heavy/large)
    const r = Math.round(174 + adiposity * 22);
    const g = Math.round(74 + adiposity * 42);
    const b = Math.round(58 + adiposity * 36);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, 0, W, H);

    bctx.fillStyle = "rgb(128, 128, 128)";
    bctx.fillRect(0, 0, W, H);

    // Lateral/back depth shading
    const wrapG = ctx.createLinearGradient(0, 0, W, 0);
    wrapG.addColorStop(0, "rgba(74, 24, 18, 0.24)");
    wrapG.addColorStop(0.25, "rgba(255, 224, 210, 0.05)");
    wrapG.addColorStop(0.55, "rgba(74, 24, 18, 0.18)");
    wrapG.addColorStop(0.75, "rgba(56, 18, 14, 0.24)");
    wrapG.addColorStop(1, "rgba(74, 24, 18, 0.24)");
    ctx.fillStyle = wrapG;
    ctx.fillRect(0, 0, W, H);

    // Front center is u = 0.25 -> x = W * 0.25
    const frontX = W * 0.25;
    const fasciaAlpha = clamp(0.68 * (1 - adiposity * 0.78), 0.08, 0.70);
    const fiberAlpha = clamp(0.46 * (1 - adiposity * 0.82), 0.04, 0.48);

    // Neck sternocleidomastoid V-muscles (v = 0.80..1.0 -> y = 0..0.20)
    for (const side of [-1, 1]) {
      ctx.strokeStyle = `rgba(110, 36, 26, ${fiberAlpha * 0.85})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(frontX + side * 6, H * 0.18);
      ctx.quadraticCurveTo(frontX + side * 16, H * 0.10, frontX + side * 34, H * 0.01);
      ctx.stroke();

      ctx.strokeStyle = `rgba(242, 232, 224, ${fasciaAlpha * 0.65})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(frontX + side * 10, H * 0.18);
      ctx.quadraticCurveTo(frontX + side * 20, H * 0.10, frontX + side * 38, H * 0.01);
      ctx.stroke();
    }

    // Clavicle & suprasternal ivory fascia arch
    const clavG = ctx.createRadialGradient(frontX, H * 0.21, 8, frontX, H * 0.21, 95);
    clavG.addColorStop(0, `rgba(245, 236, 228, ${fasciaAlpha * 0.9})`);
    clavG.addColorStop(0.55, `rgba(240, 228, 220, ${fasciaAlpha * 0.35})`);
    clavG.addColorStop(1, "rgba(240, 228, 220, 0)");
    ctx.fillStyle = clavG;
    ctx.fillRect(frontX - 110, H * 0.12, 220, H * 0.16);

    // Sculpted Pectoral muscle plates + inferior shadow line + radiating fibers
    ctx.lineCap = "round";
    bctx.lineCap = "round";
    for (const side of [-1, 1]) {
      // Deep inferior pectoral border shadow
      ctx.strokeStyle = `rgba(88, 26, 18, ${muscleVis * 0.55})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(frontX + side * 10, H * 0.43);
      ctx.quadraticCurveTo(frontX + side * 56, H * 0.45, frontX + side * 98, H * 0.34);
      ctx.stroke();

      bctx.strokeStyle = `rgba(76, 76, 76, ${muscleVis * 0.7})`;
      bctx.lineWidth = 5;
      bctx.beginPath();
      ctx.moveTo(frontX + side * 10, H * 0.43);
      ctx.quadraticCurveTo(frontX + side * 56, H * 0.45, frontX + side * 98, H * 0.34);
      bctx.stroke();

      // Radiating pectoral muscle striations
      for (let i = 0; i < 16; i++) {
        const frac = i / 15;
        const startY = H * (0.26 + frac * 0.17);
        const endY = H * (0.23 + frac * 0.11);
        const startX = frontX + side * 10;
        const endX = frontX + side * (88 + frac * 12);
        const ctrlX = frontX + side * 52;
        const ctrlY = startY + 5;

        ctx.strokeStyle = i % 2 === 0 ? `rgba(104, 34, 24, ${fiberAlpha})` : `rgba(238, 210, 198, ${fiberAlpha * 0.6})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.stroke();

        bctx.strokeStyle = i % 2 === 0 ? `rgba(102, 102, 102, ${fiberAlpha * 1.4})` : `rgba(164, 164, 164, ${fiberAlpha * 1.15})`;
        bctx.lineWidth = 2.0;
        bctx.beginPath();
        bctx.moveTo(startX, startY);
        bctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        bctx.stroke();
      }
    }

    // Serratus anterior & external oblique diagonal ribs (only visible under 85 kg)
    if (adiposity < 0.6) {
      const obAlpha = (1 - adiposity / 0.6) * 0.55;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const sy = H * (0.47 + i * 0.044);
          ctx.strokeStyle = `rgba(96, 30, 22, ${obAlpha * 0.72})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(frontX + side * 54, sy + 14);
          ctx.quadraticCurveTo(frontX + side * 90, sy + 5, frontX + side * 122, sy - 16);
          ctx.stroke();

          ctx.strokeStyle = `rgba(242, 228, 220, ${obAlpha * 0.36})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(frontX + side * 54, sy + 11);
          ctx.quadraticCurveTo(frontX + side * 90, sy + 2, frontX + side * 122, sy - 19);
          ctx.stroke();
        }
      }
    }

    // Sternum + Linea Alba central ivory fascia
    const lineaG = ctx.createLinearGradient(frontX - 24, 0, frontX + 24, 0);
    lineaG.addColorStop(0, "rgba(244, 234, 226, 0)");
    lineaG.addColorStop(0.5, `rgba(245, 236, 228, ${fasciaAlpha * 0.85})`);
    lineaG.addColorStop(1, "rgba(244, 234, 226, 0)");
    ctx.fillStyle = lineaG;
    ctx.fillRect(frontX - 24, H * 0.22, 48, H * 0.66);

    // Sculpted 6-pack / 8-pack rectus abdominis blocks (crisp under 80 kg, fades cleanly above)
    if (adiposity < 0.55) {
      const abFade = (1 - adiposity / 0.55) * 0.62;
      const rows = [H * 0.48, H * 0.57, H * 0.66, H * 0.75, H * 0.84];
      for (let rIdx = 0; rIdx < rows.length - 1; rIdx++) {
        const y0 = rows[rIdx] + 3;
        const y1 = rows[rIdx + 1] - 3;
        for (const side of [-1, 1]) {
          const bx = frontX + side * 24;
          const bG = ctx.createRadialGradient(bx, (y0 + y1) / 2, 4, bx, (y0 + y1) / 2, 26);
          bG.addColorStop(0, `rgba(218, 124, 102, ${abFade * 0.55})`);
          bG.addColorStop(0.7, `rgba(164, 68, 52, ${abFade * 0.25})`);
          bG.addColorStop(1, `rgba(98, 30, 22, ${abFade * 0.45})`);
          ctx.fillStyle = bG;
          ctx.fillRect(side < 0 ? frontX - 44 : frontX + 6, y0, 38, y1 - y0);
        }
      }
      // Ivory tendinous intersections
      ctx.strokeStyle = `rgba(245, 236, 228, ${abFade * 0.82})`;
      ctx.lineWidth = 3.2;
      [H * 0.57, H * 0.66, H * 0.75].forEach((rowY) => {
        ctx.beginPath();
        ctx.moveTo(frontX - 44, rowY);
        ctx.quadraticCurveTo(frontX, rowY + 4, frontX + 44, rowY);
        ctx.stroke();

        bctx.strokeStyle = `rgba(82, 82, 82, ${abFade * 1.4})`;
        bctx.lineWidth = 4;
        bctx.beginPath();
        bctx.moveTo(frontX - 44, rowY);
        bctx.quadraticCurveTo(frontX, rowY + 4, frontX + 44, rowY);
        bctx.stroke();
      });
      // Outer linea semilunaris shadow
      ctx.strokeStyle = `rgba(96, 30, 22, ${abFade * 0.85})`;
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(frontX + side * 46, H * 0.47);
        ctx.quadraticCurveTo(frontX + side * 48, H * 0.66, frontX + side * 36, H * 0.85);
        ctx.stroke();
      }
    }

    // Tasteful Stoke Emerald Sports Top Band for Female model (only on Torso!)
    if (gender === "female") {
      const bandTop = H * 0.30;
      const bandH = H * 0.22;
      const spG = ctx.createLinearGradient(0, bandTop, 0, bandTop + bandH);
      spG.addColorStop(0, "#14532D");
      spG.addColorStop(0.5, "#1F6F43");
      spG.addColorStop(1, "#0B3B22");
      ctx.fillStyle = spG;
      ctx.fillRect(0, bandTop, W, bandH);

      ctx.fillStyle = "#2ED4BF";
      ctx.fillRect(0, bandTop, W, 5);
      ctx.fillRect(0, bandTop + bandH - 5, W, 5);

      bctx.fillStyle = "rgb(148, 148, 148)";
      bctx.fillRect(0, bandTop, W, bandH);
    }

    const diffuse = new THREE.CanvasTexture(diffCanvas);
    diffuse.wrapS = THREE.RepeatWrapping;
    diffuse.needsUpdate = true;

    const bump = new THREE.CanvasTexture(bumpCanvas);
    bump.wrapS = THREE.RepeatWrapping;
    bump.needsUpdate = true;

    const out = { diffuse, bump };
    _texCache.set(cacheKey, out);
    return out;
  }

  /**
   * Dedicated Arm anatomical muscle texture (deltoid striations, bicep/tricep, forearm flexors, wrist fascia)
   */
  function getArmTextureSet(THREE, gender, weightKg) {
    const wBucket = Math.round(clamp(weightKg, 40, 125) / 5) * 5;
    const cacheKey = `arm_${gender}_${wBucket}`;
    if (_texCache.has(cacheKey)) return _texCache.get(cacheKey);

    const W = 256, H = 512;
    const diffCanvas = document.createElement("canvas");
    diffCanvas.width = W;
    diffCanvas.height = H;
    const ctx = diffCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = W;
    bumpCanvas.height = H;
    const bctx = bumpCanvas.getContext("2d");

    const adiposity = clamp((wBucket - 68) / 42, 0, 1);
    const fiberAlpha = clamp(0.44 * (1 - adiposity * 0.80), 0.04, 0.46);

    const r = Math.round(174 + adiposity * 22);
    const g = Math.round(74 + adiposity * 42);
    const b = Math.round(58 + adiposity * 36);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = "rgb(128, 128, 128)";
    bctx.fillRect(0, 0, W, H);

    // Vertical deltoid, bicep & forearm muscle striations (uv.y = 1-t: top 0..0.25 is deltoid, 0.25..0.52 bicep, 0.52..0.84 forearm, 0.84..1.0 hand)
    for (let i = 0; i < 18; i++) {
      const x = (i / 17) * W;
      ctx.strokeStyle = i % 2 === 0 ? `rgba(104, 34, 24, ${fiberAlpha})` : `rgba(238, 210, 198, ${fiberAlpha * 0.55})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x, H * 0.02);
      ctx.quadraticCurveTo(x + Math.sin(i) * 8, H * 0.45, x, H * 0.84);
      ctx.stroke();

      bctx.strokeStyle = i % 2 === 0 ? `rgba(104, 104, 104, ${fiberAlpha * 1.3})` : `rgba(160, 160, 160, ${fiberAlpha})`;
      bctx.lineWidth = 2.0;
      bctx.beginPath();
      bctx.moveTo(x, H * 0.02);
      bctx.quadraticCurveTo(x + Math.sin(i) * 8, H * 0.45, x, H * 0.84);
      bctx.stroke();
    }

    // Deltoid-bicep groove & elbow/wrist ivory tendon fascia
    [H * 0.22, H * 0.52, H * 0.84].forEach((bandY, idx) => {
      const gBand = ctx.createLinearGradient(0, bandY - 14, 0, bandY + 14);
      gBand.addColorStop(0, "rgba(244, 234, 226, 0)");
      gBand.addColorStop(0.5, idx === 2 ? "rgba(244, 234, 226, 0.65)" : `rgba(100, 32, 22, ${fiberAlpha * 0.85})`);
      gBand.addColorStop(1, "rgba(244, 234, 226, 0)");
      ctx.fillStyle = gBand;
      ctx.fillRect(0, bandY - 14, W, 28);
    });

    // Ivory hand/wrist wrap at bottom
    const handG = ctx.createLinearGradient(0, H * 0.84, 0, H);
    handG.addColorStop(0, "rgba(220, 185, 172, 0.35)");
    handG.addColorStop(1, "rgba(238, 226, 218, 0.75)");
    ctx.fillStyle = handG;
    ctx.fillRect(0, H * 0.84, W, H * 0.16);

    const diffuse = new THREE.CanvasTexture(diffCanvas);
    diffuse.wrapS = THREE.RepeatWrapping;
    diffuse.needsUpdate = true;

    const bump = new THREE.CanvasTexture(bumpCanvas);
    bump.wrapS = THREE.RepeatWrapping;
    bump.needsUpdate = true;

    const out = { diffuse, bump };
    _texCache.set(cacheKey, out);
    return out;
  }

  /**
   * Anatomical Head & Face texture matching the Dribbble reference (sculpted facial muscles, brows, eyes, nose, lips)
   */
  function getHeadTextureSet(THREE, gender, weightKg) {
    const wBucket = Math.round(clamp(weightKg, 40, 125) / 10) * 10;
    const cacheKey = `head_${gender}_${wBucket}`;
    if (_texCache.has(cacheKey)) return _texCache.get(cacheKey);

    const W = 512, H = 512;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    const adiposity = clamp((wBucket - 68) / 42, 0, 1);
    const frontX = W * 0.25; // u = 0.25 is +Z face center!

    // Match warm anatomical terracotta-clay head tone from Dribbble reference
    const r = Math.round(182 + adiposity * 18);
    const g = Math.round(108 + adiposity * 30);
    const b = Math.round(92 + adiposity * 28);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, 0, W, H);

    // Cranium & temple shading
    const skullG = ctx.createRadialGradient(frontX, H * 0.50, 20, frontX, H * 0.50, 140);
    skullG.addColorStop(0, "rgba(235, 198, 182, 0.30)");
    skullG.addColorStop(0.65, "rgba(165, 86, 72, 0.15)");
    skullG.addColorStop(1, "rgba(95, 36, 28, 0.30)");
    ctx.fillStyle = skullG;
    ctx.fillRect(0, 0, W, H);

    // Forehead frontalis & brow ridge muscle fibers (v ~ 0.35..0.46 -> uv.y = 1-v -> canvas y = 0.35..0.46)
    ctx.strokeStyle = "rgba(110, 40, 30, 0.30)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const yy = H * (0.28 + i * 0.025);
      ctx.beginPath();
      ctx.moveTo(frontX - 42, yy);
      ctx.quadraticCurveTo(frontX, yy - 6, frontX + 42, yy);
      ctx.stroke();
    }

    // Eye sockets & sculpted eyelids (y ~ 0.50)
    for (const side of [-1, 1]) {
      const ex = frontX + side * 24;
      const ey = H * 0.50;
      const sockG = ctx.createRadialGradient(ex, ey, 2, ex, ey, 18);
      sockG.addColorStop(0, "rgba(82, 28, 22, 0.65)");
      sockG.addColorStop(0.6, "rgba(128, 52, 42, 0.35)");
      sockG.addColorStop(1, "rgba(182, 108, 92, 0)");
      ctx.fillStyle = sockG;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Brow ridge highlight above eye
      ctx.strokeStyle = "rgba(240, 218, 206, 0.55)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - 15, ey - 11);
      ctx.quadraticCurveTo(ex, ey - 15, ex + 15, ey - 11);
      ctx.stroke();

      // Sculpted eyelid crease
      ctx.strokeStyle = "rgba(65, 22, 18, 0.72)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ex - 10, ey + 1);
      ctx.quadraticCurveTo(ex, ey + 4, ex + 10, ey + 1);
      ctx.stroke();
    }

    // Nose bridge highlight & nostrils (y = 0.48..0.64)
    ctx.strokeStyle = "rgba(242, 224, 214, 0.65)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(frontX, H * 0.48);
    ctx.lineTo(frontX, H * 0.63);
    ctx.stroke();

    ctx.fillStyle = "rgba(86, 30, 24, 0.55)";
    ctx.beginPath();
    ctx.ellipse(frontX - 6, H * 0.64, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(frontX + 6, H * 0.64, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cheek zygomatic muscle fibers + jawline
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = "rgba(122, 46, 36, 0.28)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(frontX + side * 14, H * (0.64 + i * 0.025));
        ctx.quadraticCurveTo(frontX + side * 34, H * (0.62 + i * 0.02), frontX + side * 52, H * (0.56 + i * 0.02));
        ctx.stroke();
      }
    }

    // Lips / mouth shadow (y = 0.74)
    ctx.strokeStyle = "rgba(92, 32, 26, 0.68)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(frontX - 15, H * 0.74);
    ctx.quadraticCurveTo(frontX, H * 0.755, frontX + 15, H * 0.74);
    ctx.stroke();

    // Chin highlight
    const chinG = ctx.createRadialGradient(frontX, H * 0.84, 2, frontX, H * 0.84, 18);
    chinG.addColorStop(0, "rgba(240, 222, 212, 0.50)");
    chinG.addColorStop(1, "rgba(240, 222, 212, 0)");
    ctx.fillStyle = chinG;
    ctx.beginPath();
    ctx.arc(frontX, H * 0.84, 18, 0, Math.PI * 2);
    ctx.fill();

    const diffuse = new THREE.CanvasTexture(canvas);
    diffuse.wrapS = THREE.RepeatWrapping;
    diffuse.needsUpdate = true;
    const out = { diffuse };
    _texCache.set(cacheKey, out);
    return out;
  }

  /**
   * 2D Canvas safety fallback if a browser blocks WebGL completely
   */
  function drawFallbackCanvas(canvas, width, height, morphInfo) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = width * 2;
    canvas.height = height * 2;
    ctx.scale(2, 2);
    ctx.clearRect(0, 0, width, height);

    const w = morphInfo.weightKg;
    const f = clamp((w - 45) / 75, 0, 1);
    const isFemale = morphInfo.gender === "female";
    const cx = width / 2;
    const sh = (isFemale ? 28 : 34) + f * 26;
    const wa = (isFemale ? 20 : 25) + f * 32;

    // Head
    ctx.fillStyle = "#ECEFF1";
    ctx.beginPath();
    ctx.ellipse(cx, height * 0.16, isFemale ? 15 : 17, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso & Shoulders
    ctx.fillStyle = "#C9725C";
    ctx.beginPath();
    ctx.moveTo(cx - 10, height * 0.25);
    ctx.lineTo(cx + 10, height * 0.25);
    ctx.quadraticCurveTo(cx + sh, height * 0.34, cx + wa, height * 0.88);
    ctx.lineTo(cx - wa, height * 0.88);
    ctx.quadraticCurveTo(cx - sh, height * 0.34, cx - 10, height * 0.25);
    ctx.fill();
  }

  /**
   * Reusable React Component mounting an interactive Three.js 3D Upper-Body Morph-Target Viewer
   */
  function Body3DAvatarCanvas({ weightKg = 70, gender = "male", auraAccent = "#2ED4BF", width = 156, height = 236, onClick = null, showEditDot = false }) {
    const { useEffect, useRef, useMemo } = React;
    const hostRef = useRef(null);
    const stateRef = useRef(null);

    const resolvedGender = resolveGender(null, gender);
    const morphInfo = useMemo(() => computeMorphInfluences(weightKg, resolvedGender), [weightKg, resolvedGender]);

    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;

      const THREE = global.THREE;
      if (!THREE) {
        const fb = document.createElement("canvas");
        fb.style.width = "100%";
        fb.style.height = "100%";
        host.innerHTML = "";
        host.appendChild(fb);
        drawFallbackCanvas(fb, width, height, morphInfo);
        return;
      }

      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
      } catch (e) {
        const fb = document.createElement("canvas");
        fb.style.width = "100%";
        fb.style.height = "100%";
        host.innerHTML = "";
        host.appendChild(fb);
        drawFallbackCanvas(fb, width, height, morphInfo);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      renderer.setClearColor(0x000000, 0);
      if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;

      const domEl = renderer.domElement;
      domEl.style.width = "100%";
      domEl.style.height = "100%";
      domEl.style.display = "block";
      host.innerHTML = "";
      host.appendChild(domEl);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(31, width / height, 0.1, 20);
      camera.position.set(0, 0.24, 4.95);
      camera.lookAt(0, 0.20, 0);

      // Studio 3-point sculptural lighting without center glare
      const hemi = new THREE.HemisphereLight(0xfffaf6, 0x164e34, 0.52);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff2e6, 0.85);
      keyLight.position.set(-2.8, 2.4, 2.0);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xdffbf4, 0.25);
      fillLight.position.set(2.4, 0.4, 1.8);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0x2ed4bf, 0.45);
      rimLight.position.set(1.8, 2.4, -2.8);
      scene.add(rimLight);

      const rootGroup = new THREE.Group();
      scene.add(rootGroup);

      const initTex = getBodyTextureSet(THREE, resolvedGender, morphInfo.weightKg);
      const initArmTex = getArmTextureSet(THREE, resolvedGender, morphInfo.weightKg);
      const initHeadTex = getHeadTextureSet(THREE, resolvedGender, morphInfo.weightKg);

      const bodyMat = new THREE.MeshStandardMaterial({
        map: initTex.diffuse,
        bumpMap: initTex.bump,
        bumpScale: 0.024,
        roughness: 0.66,
        metalness: 0.02,
        morphTargets: true,
        morphNormals: true
      });

      const armMat = new THREE.MeshStandardMaterial({
        map: initArmTex.diffuse,
        bumpMap: initArmTex.bump,
        bumpScale: 0.020,
        roughness: 0.66,
        metalness: 0.02,
        morphTargets: true,
        morphNormals: true
      });

      const headMat = new THREE.MeshStandardMaterial({
        map: initHeadTex.diffuse,
        roughness: 0.60,
        metalness: 0.02,
        morphTargets: true,
        morphNormals: true
      });

      const torsoMesh = new THREE.Mesh(createTorsoGeometry(THREE), bodyMat);
      const armLMesh = new THREE.Mesh(createArmGeometry(THREE, -1), armMat);
      const armRMesh = new THREE.Mesh(createArmGeometry(THREE, +1), armMat);
      const headMesh = new THREE.Mesh(createHeadGeometry(THREE), headMat);

      rootGroup.add(torsoMesh, armLMesh, armRMesh, headMesh);

      const meshes = [torsoMesh, armLMesh, armRMesh, headMesh];
      const currentInf = morphInfo.influences.slice();
      meshes.forEach((m) => {
        for (let i = 0; i < currentInf.length; i++) m.morphTargetInfluences[i] = currentInf[i];
      });

      // Interactive pointer tilt / subtle drag inspection
      let dragActive = false;
      let startX = 0;
      let userYaw = 0;
      let targetYaw = 0;

      const onDown = (e) => {
        dragActive = true;
        startX = (e.touches ? e.touches[0].clientX : e.clientX) || 0;
      };
      const onMove = (e) => {
        if (!dragActive) return;
        const x = (e.touches ? e.touches[0].clientX : e.clientX) || 0;
        targetYaw = clamp((x - startX) * 0.012, -0.55, 0.55);
      };
      const onUp = () => {
        dragActive = false;
        targetYaw = 0;
      };

      domEl.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);

      stateRef.current = {
        THREE,
        bodyMat,
        armMat,
        headMat,
        meshes,
        rimLight,
        targetInf: morphInfo.influences.slice(),
        currentInf,
        lastGender: resolvedGender,
        lastWeight: morphInfo.weightKg
      };

      let animId = 0;
      const clock = new THREE.Clock();

      function animate() {
        animId = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        const st = stateRef.current;
        if (!st) return;

        // Smooth real-time morph target transition whenever weight or gender updates
        let changed = false;
        for (let i = 0; i < st.targetInf.length; i++) {
          const diff = st.targetInf[i] - st.currentInf[i];
          if (Math.abs(diff) > 0.001) {
            st.currentInf[i] += diff * 0.16;
            changed = true;
          } else {
            st.currentInf[i] = st.targetInf[i];
          }
        }
        st.meshes.forEach((m) => {
          for (let i = 0; i < st.currentInf.length; i++) {
            m.morphTargetInfluences[i] = st.currentInf[i];
          }
        });

        // Subtle lifelike breathing motion + gentle idle studio pose + spring drag yaw
        userYaw += (targetYaw - userYaw) * 0.1;
        rootGroup.rotation.y = userYaw + Math.sin(t * 0.9) * 0.055;
        rootGroup.position.y = Math.sin(t * 1.8) * 0.012;

        renderer.render(scene, camera);
      }
      animate();

      return () => {
        cancelAnimationFrame(animId);
        domEl.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        meshes.forEach((m) => m.geometry?.dispose());
        bodyMat.dispose();
        armMat.dispose();
        headMat.dispose();
        renderer.dispose();
        stateRef.current = null;
      };
    }, [width, height]);

    // Live updates on weight, gender, or aura rim color without tearing down WebGL context
    useEffect(() => {
      const st = stateRef.current;
      if (!st) return;
      st.targetInf = morphInfo.influences.slice();
      if (st.lastGender !== morphInfo.gender || Math.abs(st.lastWeight - morphInfo.weightKg) >= 2) {
        const tex = getBodyTextureSet(st.THREE, morphInfo.gender, morphInfo.weightKg);
        const armTex = getArmTextureSet(st.THREE, morphInfo.gender, morphInfo.weightKg);
        const headTex = getHeadTextureSet(st.THREE, morphInfo.gender, morphInfo.weightKg);
        st.bodyMat.map = tex.diffuse;
        st.bodyMat.bumpMap = tex.bump;
        st.bodyMat.bumpScale = clamp(0.024 * (1 - morphInfo.adiposity * 0.70), 0.005, 0.025);
        st.bodyMat.roughness = clamp(0.60 + morphInfo.adiposity * 0.12, 0.56, 0.72);
        st.bodyMat.needsUpdate = true;

        if (st.armMat) {
          st.armMat.map = armTex.diffuse;
          st.armMat.bumpMap = armTex.bump;
          st.armMat.needsUpdate = true;
        }
        if (st.headMat) {
          st.headMat.map = headTex.diffuse;
          st.headMat.needsUpdate = true;
        }

        st.lastGender = morphInfo.gender;
        st.lastWeight = morphInfo.weightKg;
      }
      if (auraAccent && st.rimLight?.color) {
        try { st.rimLight.color.set(auraAccent); } catch { }
      }
    }, [morphInfo, auraAccent]);

    return React.createElement("div", {
      onClick: onClick || undefined,
      role: onClick ? "button" : undefined,
      "aria-label": onClick ? `Customize 3D Body Avatar (${morphInfo.gender}, ${morphInfo.weightKg}kg, ${morphInfo.tier.label})` : `3D Body Avatar (${morphInfo.gender}, ${morphInfo.weightKg}kg)`,
      "data-weight-kg": morphInfo.weightKg,
      "data-weight-tier": morphInfo.tier.id,
      "data-avatar-gender": morphInfo.gender,
      "data-morph-influences": morphInfo.influences.map((x) => Number(x.toFixed(3))).join(","),
      "data-adiposity": Number(morphInfo.adiposity.toFixed(3)),
      style: {
        width,
        height,
        position: "relative",
        flexShrink: 0,
        cursor: onClick ? "pointer" : "grab",
        filter: `drop-shadow(0 12px 24px ${auraAccent}33)`,
        userSelect: "none",
        touchAction: "pan-y"
      }
    },
    React.createElement("div", {
      ref: hostRef,
      style: { width: "100%", height: "100%" }
    }),
    showEditDot && React.createElement("span", {
      style: {
        position: "absolute",
        bottom: 10,
        right: 8,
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
        boxShadow: "0 2px 8px rgba(0,0,0,0.3)"
      }
    }, "✎"));
  }

  global.StokeBody3D = {
    WEIGHT_TIERS,
    resolveGender,
    getWeightTier,
    computeMorphInfluences,
    Body3DAvatarCanvas,
    _internal: { getSculptPreset, evalTorsoVertex, evalArmVertex, evalHeadVertex }
  };
})(typeof window !== "undefined" ? window : globalThis);
