/**
 * STOKE FITNESS — REAL-TIME 3D ANATOMICAL UPPER-BODY ENGINE (Three.js + Sculpted Relief Morph Targets)
 * Projects high-resolution anatomical studio imagery onto a 72x112 3D sculpted relief mesh
 * with 5 GPU morph targets driven by the user's saved database weight & gender:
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

    let slim = 0, bulky = 0, heavy = 0, xlarge = 0;

    if (w <= 70) {
      if (w <= 50) {
        slim = 1.0 + clamp((50 - w) / 15, 0, 0.25);
      } else {
        const t = (70 - w) / 20;
        slim = t * 0.92 + Math.pow(t, 1.5) * 0.08;
      }
    } else if (w <= 85) {
      bulky = smoothstep(0, 1, (w - 70) / 15);
    } else if (w <= 100) {
      const t = (w - 85) / 15;
      bulky = 1 - smoothstep(0, 1, t);
      heavy = smoothstep(0, 1, t);
    } else {
      const t = clamp((w - 100) / 15, 0, 1.15);
      heavy = Math.max(0, 1 - smoothstep(0, 1, t));
      xlarge = smoothstep(0, 1, t);
      if (w > 115) {
        xlarge = 1.0 + clamp((w - 115) / 20, 0, 0.15);
      }
    }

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
   * Sculpt presets defining 3D vertex morph deformations relative to 70kg fit base.
   * Head region stays locked at 1.0 so facial proportions never distort.
   */
  function getSculptPreset(key) {
    switch (key) {
      case "slim": // ~50 kg slender
        return {
          shoulderX: -0.14,
          chestX: -0.16,
          waistX: -0.22,
          armOutX: -0.10,
          armThick: -0.12,
          chestZ: -0.05,
          bellyZ: -0.04,
          bustZ: 0,
          femaleMix: 0
        };
      case "bulky": // ~85 kg slightly bulky broad
        return {
          shoulderX: 0.12,
          chestX: 0.15,
          waistX: 0.22,
          armOutX: 0.11,
          armThick: 0.14,
          chestZ: 0.06,
          bellyZ: 0.14,
          bustZ: 0,
          femaleMix: 0
        };
      case "heavy": // ~100 kg visibly large heavy body
        return {
          shoulderX: 0.18,
          chestX: 0.26,
          waistX: 0.42,
          armOutX: 0.20,
          armThick: 0.22,
          chestZ: 0.10,
          bellyZ: 0.30,
          bustZ: 0,
          femaleMix: 0
        };
      case "xlarge": // ~115 kg extra-large heavy body
        return {
          shoulderX: 0.24,
          chestX: 0.36,
          waistX: 0.58,
          armOutX: 0.28,
          armThick: 0.30,
          chestZ: 0.14,
          bellyZ: 0.44,
          bustZ: 0,
          femaleMix: 0
        };
      case "female": // Female hourglass proportions
        return {
          shoulderX: -0.12,
          chestX: -0.08,
          waistX: -0.18,
          armOutX: -0.09,
          armThick: -0.12,
          chestZ: 0.02,
          bellyZ: -0.02,
          bustZ: 0.11,
          femaleMix: 1.0
        };
      default: // "fit" ~70 kg base
        return {
          shoulderX: 0,
          chestX: 0,
          waistX: 0,
          armOutX: 0,
          armThick: 0,
          chestZ: 0,
          bellyZ: 0,
          bustZ: 0,
          femaleMix: 0
        };
    }
  }

  /**
   * Evaluates one vertex on the 72x112 3D Anatomical Relief Mesh.
   * u in [0..1] (left to right), v in [0..1] (bottom waist/hands to top of head).
   */
  function evalReliefVertex(u, v, p) {
    const baseW = 1.66;
    const baseH = 2.62;
    const dx = u - 0.5;
    const absDx = Math.abs(dx);
    const signX = dx >= 0 ? 1 : -1;

    let x = dx * baseW;
    let y = (v - 0.46) * baseH;

    // Anatomical zone masks
    const bodyMask = 1 - smoothstep(0.68, 0.74, v); // 0 on head, 1 below neck base
    const torsoCoreMask = (1 - smoothstep(0.18, 0.29, absDx)) * bodyMask;
    const armZoneMask = smoothstep(0.24, 0.32, absDx) * (1 - smoothstep(0.65, 0.72, v));

    const waistBand = gauss(v, 0.30, 0.18) * bodyMask;
    const chestBand = gauss(v, 0.55, 0.12) * bodyMask;
    const shoulderBand = gauss(v, 0.61, 0.09) * bodyMask;

    // 1. Base 3D Anatomical Depth Relief z(u, v)
    let z = 0;
    // Head cranium & facial relief (v = 0.73..0.98, absDx < 0.15)
    const headMask = smoothstep(0.70, 0.76, v) * (1 - smoothstep(0.10, 0.18, absDx));
    const headOval = Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.855) / 0.13, 2) - Math.pow(absDx / 0.13, 2)));
    z += headMask * headOval * 0.24;
    // Subtle nose bridge relief
    z += gauss(v, 0.84, 0.03) * gauss(dx, 0, 0.02) * 0.04;

    // Neck cylinder
    const neckMask = gauss(v, 0.70, 0.05) * (1 - smoothstep(0.06, 0.13, absDx));
    z += neckMask * 0.14;

    // Chest pectorals / bust
    const pecLateral = gauss(absDx, 0.11, 0.08);
    z += chestBand * (0.14 + 0.06 * pecLateral) * torsoCoreMask;
    // Bust extra forward projection for female
    z += gauss(v, 0.54, 0.06) * pecLateral * p.bustZ * torsoCoreMask;

    // Abdomen & stomach depth
    const absDome = Math.cos(clamp(absDx / 0.24, 0, 1) * Math.PI * 0.5);
    z += waistBand * (0.12 + p.bellyZ * Math.pow(absDome, 1.25)) * torsoCoreMask;
    z += chestBand * p.chestZ * absDome * torsoCoreMask;

    // Arms & deltoids cylindrical depth
    const armCenter = 0.35 + (0.62 - v) * 0.08;
    const armCyl = Math.max(0, 1 - Math.pow((absDx - armCenter) / 0.12, 2));
    z += armZoneMask * Math.sqrt(armCyl) * 0.13;

    // 2. Lateral Weight & Gender Morphing (NEVER stretches head!)
    // Torso width morph (waist + chest + shoulders)
    const torsoLateralDelta = (
      waistBand * p.waistX * 0.55 +
      chestBand * p.chestX * 0.50 +
      shoulderBand * p.shoulderX * 0.35
    ) * torsoCoreMask;
    x += signX * torsoLateralDelta * (absDx / 0.24);

    // Arms shift outward as torso broadens + thicken/slim arms independently
    const armShift = (p.armOutX * 0.34 + p.waistX * 0.12 * gauss(v, 0.32, 0.24)) * armZoneMask;
    const armThickness = ((absDx - 0.34) * p.armThick * 0.35) * armZoneMask;
    x += signX * (armShift + armThickness);

    // Subtle shoulder slope polish for female vs male
    if (p.femaleMix > 0.01) {
      y -= p.femaleMix * gauss(v, 0.62, 0.06) * smoothstep(0.10, 0.28, absDx) * 0.035;
    }

    return [x, y, z];
  }

  function createReliefGeometry(THREE) {
    const U = 72;
    const V = 112;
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
        const [bx, by, bz] = evalReliefVertex(u, v, basePreset);
        posArray.push(bx, by, bz);
        uvArray.push(u, v);

        for (let m = 0; m < morphPresets.length; m++) {
          const [mx, my, mz] = evalReliefVertex(u, v, morphPresets[m]);
          morphArrays[m].push(mx, my, mz);
        }
      }
    }

    const indices = [];
    const stride = U + 1;
    for (let iv = 0; iv < V; iv++) {
      for (let iu = 0; iu < U; iu++) {
        const a = iv * stride + iu;
        const b = iv * stride + (iu + 1);
        const c = (iv + 1) * stride + iu;
        const d = (iv + 1) * stride + (iu + 1);
        indices.push(a, b, c);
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

  // Load high-res anatomical base image once
  let _baseImg = null;
  let _baseImgPromise = null;
  function loadBaseAnatomicalImage() {
    if (_baseImg && _baseImg.complete && _baseImg.naturalWidth > 0) {
      return Promise.resolve(_baseImg);
    }
    if (_baseImgPromise) return _baseImgPromise;
    _baseImgPromise = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        _baseImg = img;
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = "athlete_body_avatar.png?v=1";
    });
    return _baseImgPromise;
  }

  const _texCache = new Map();
  function getCompositeReliefTexture(THREE, baseImg, gender, weightKg) {
    const wBucket = Math.round(clamp(weightKg, 40, 125) / 5) * 5;
    const cacheKey = `rel_${gender}_${wBucket}_${baseImg ? "img" : "fb"}`;
    if (_texCache.has(cacheKey)) return _texCache.get(cacheKey);

    const W = 480, H = 760;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    const adiposity = clamp((wBucket - 72) / 38, 0, 1);

    if (baseImg) {
      ctx.drawImage(baseImg, 0, 0, W, H);
    } else {
      ctx.fillStyle = "#C45D47";
      ctx.fillRect(W * 0.2, H * 0.25, W * 0.6, H * 0.7);
    }

    // Soften 6-pack abs smoothly into realistic fuller torso/belly composition at 85..115 kg
    if (adiposity > 0.08 && baseImg) {
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      const bellyG = ctx.createRadialGradient(W * 0.50, H * 0.66, 18, W * 0.50, H * 0.66, W * 0.26);
      bellyG.addColorStop(0, `rgba(210, 146, 126, ${(adiposity * 0.88).toFixed(3)})`);
      bellyG.addColorStop(0.65, `rgba(198, 128, 108, ${(adiposity * 0.62).toFixed(3)})`);
      bellyG.addColorStop(1, "rgba(198, 128, 108, 0)");
      ctx.fillStyle = bellyG;
      ctx.fillRect(W * 0.24, H * 0.44, W * 0.52, H * 0.46);
      ctx.restore();
    }

    // Tasteful Stoke Emerald & Neon-Mint Sports Top for Female (torso chest only, never arms)
    if (gender === "female" && baseImg) {
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      const topY = H * 0.355;
      const botY = H * 0.485;
      const spG = ctx.createLinearGradient(0, topY, 0, botY);
      spG.addColorStop(0, "#14532D");
      spG.addColorStop(0.5, "#1F6F43");
      spG.addColorStop(1, "#0B3B22");
      ctx.fillStyle = spG;
      // Confined strictly to torso width (x = 0.275..0.725)
      ctx.beginPath();
      ctx.moveTo(W * 0.275, topY);
      ctx.lineTo(W * 0.725, topY);
      ctx.lineTo(W * 0.695, botY);
      ctx.lineTo(W * 0.305, botY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#2ED4BF";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(W * 0.275, topY + 2);
      ctx.lineTo(W * 0.725, topY + 2);
      ctx.moveTo(W * 0.305, botY - 2);
      ctx.lineTo(W * 0.695, botY - 2);
      ctx.stroke();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    _texCache.set(cacheKey, tex);
    return tex;
  }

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

    ctx.fillStyle = "#ECEFF1";
    ctx.beginPath();
    ctx.ellipse(cx, height * 0.16, isFemale ? 15 : 17, 21, 0, 0, Math.PI * 2);
    ctx.fill();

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
   * Reusable React Component mounting an interactive Three.js 3D Sculpted Relief Viewer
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
      camera.position.set(0, 0.14, 4.75);
      camera.lookAt(0, 0.12, 0);

      // Studio lighting preserving photorealistic anatomical texture contrast
      const hemi = new THREE.HemisphereLight(0xffffff, 0x164e34, 0.88);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff8f2, 0.52);
      keyLight.position.set(-2.2, 2.2, 3.2);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x2ed4bf, 0.35);
      rimLight.position.set(1.8, 2.0, -2.5);
      scene.add(rimLight);

      const rootGroup = new THREE.Group();
      scene.add(rootGroup);

      const initTex = getCompositeReliefTexture(THREE, _baseImg, resolvedGender, morphInfo.weightKg);

      const bodyMat = new THREE.MeshStandardMaterial({
        map: initTex,
        transparent: true,
        alphaTest: 0.08,
        roughness: 0.72,
        metalness: 0.02,
        side: THREE.DoubleSide,
        morphTargets: true,
        morphNormals: true
      });

      const reliefMesh = new THREE.Mesh(createReliefGeometry(THREE), bodyMat);
      rootGroup.add(reliefMesh);

      const currentInf = morphInfo.influences.slice();
      for (let i = 0; i < currentInf.length; i++) {
        reliefMesh.morphTargetInfluences[i] = currentInf[i];
      }

      let disposed = false;
      loadBaseAnatomicalImage().then((img) => {
        if (disposed || !img || !stateRef.current) return;
        const st = stateRef.current;
        st.bodyMat.map = getCompositeReliefTexture(st.THREE, img, st.lastGender, st.lastWeight);
        st.bodyMat.needsUpdate = true;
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
        targetYaw = clamp((x - startX) * 0.008, -0.28, 0.28);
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
        reliefMesh,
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

        for (let i = 0; i < st.targetInf.length; i++) {
          const diff = st.targetInf[i] - st.currentInf[i];
          if (Math.abs(diff) > 0.001) {
            st.currentInf[i] += diff * 0.18;
          } else {
            st.currentInf[i] = st.targetInf[i];
          }
          st.reliefMesh.morphTargetInfluences[i] = st.currentInf[i];
        }

        // Subtle lifelike 3D breathing + gentle studio angle
        userYaw += (targetYaw - userYaw) * 0.1;
        rootGroup.rotation.y = userYaw + Math.sin(t * 0.9) * 0.06;
        rootGroup.position.y = Math.sin(t * 1.8) * 0.012;

        renderer.render(scene, camera);
      }
      animate();

      return () => {
        disposed = true;
        cancelAnimationFrame(animId);
        domEl.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        reliefMesh.geometry?.dispose();
        bodyMat.dispose();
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
        st.bodyMat.map = getCompositeReliefTexture(st.THREE, _baseImg, morphInfo.gender, morphInfo.weightKg);
        st.bodyMat.needsUpdate = true;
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
      showEditDot && React.createElement("div", {
        style: {
          position: "absolute",
          right: 4,
          bottom: 4,
          width: 24,
          height: 24,
          borderRadius: 12,
          background: "#0B663E",
          border: "2px solid #FFFFFF",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 11,
          color: "#FFFFFF",
          boxShadow: "0 3px 8px rgba(0,0,0,0.28)"
        }
      }, "✎")
    );
  }

  global.StokeBody3D = {
    WEIGHT_TIERS,
    resolveGender,
    getWeightTier,
    computeMorphInfluences,
    Body3DAvatarCanvas
  };
})(window);
