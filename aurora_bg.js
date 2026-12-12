/**
 * STOKE FITNESS APP — MINT, EMERALD, AQUA & SKY-BLUE AURORA AMBIENT ENGINE
 * - Palette: Mint green, Soft emerald green, Light aqua, Pale sky blue,
 *   Subtle turquoise, and White glowing highlights (adapted cleanly for both
 *   Light translucent glass and Dark OLED/emerald modes).
 * - Animation layers:
 *   1. Continuous smooth horizontal flowing Aurora waves + color phase drift
 *   2. Soft green & blue Aurora vertical shimmer curtains
 *   3. Subtle diagonal light reflections & white glowing crest highlights
 *   4. Floating glowing bokeh particles & 4-point twinkling sparkle stars
 *   5. Seamless edge fading & continuous orbital CSS glow orbs (zero jumps)
 * - Performance: GPU-composited layers, capped DPR (<= 1.25 mobile / <= 1.5 desktop),
 *   ~30fps loop, auto-pause on hidden tab, full prefers-reduced-motion support.
 */
(function (global) {
  'use strict';

  var ROOT_ID = 'stoke-aurora-root';
  var STYLE_ID = 'stoke-aurora-styles';
  var CANVAS_ID = 'stoke-aurora-canvas';

  // Seamless cyclic wave stops (first stop == last stop for continuous phase scrolling)
  var LIGHT_THEME = {
    isDark: false,
    waves: [
      {
        baseY: 0.19,
        amp: 0.082,
        freq: 1.45,
        speed: 0.72,
        flowSpeed: 0.048,
        phase: 0.25,
        thickness: 0.27,
        alpha: 0.90,
        highlightAlpha: 0.42,
        stops: [
          [0.00, 'rgba(110, 231, 183, 0.72)'], // Mint green
          [0.25, 'rgba(52, 211, 153, 0.76)'],  // Soft emerald green
          [0.50, 'rgba(103, 232, 249, 0.74)'], // Light aqua
          [0.75, 'rgba(147, 197, 253, 0.68)'], // Pale sky blue
          [1.00, 'rgba(110, 231, 183, 0.72)']  // Seamless wrap
        ],
        rayColor: '52, 211, 153'
      },
      {
        baseY: 0.44,
        amp: 0.088,
        freq: 1.82,
        speed: -0.58,
        flowSpeed: -0.040,
        phase: 1.75,
        thickness: 0.25,
        alpha: 0.80,
        highlightAlpha: 0.36,
        stops: [
          [0.00, 'rgba(165, 243, 252, 0.72)'], // Light aqua
          [0.28, 'rgba(45, 212, 191, 0.72)'],  // Subtle turquoise
          [0.56, 'rgba(186, 230, 253, 0.70)'], // Pale sky blue
          [0.82, 'rgba(110, 240, 194, 0.74)'], // Mint green
          [1.00, 'rgba(165, 243, 252, 0.72)']
        ],
        rayColor: '45, 212, 191'
      },
      {
        baseY: 0.68,
        amp: 0.078,
        freq: 1.38,
        speed: 0.52,
        flowSpeed: 0.035,
        phase: 3.10,
        thickness: 0.26,
        alpha: 0.76,
        highlightAlpha: 0.32,
        stops: [
          [0.00, 'rgba(35, 168, 110, 0.66)'],  // Soft emerald green
          [0.26, 'rgba(94, 234, 212, 0.72)'],  // Subtle turquoise
          [0.55, 'rgba(125, 211, 252, 0.68)'], // Pale sky blue
          [0.80, 'rgba(167, 243, 208, 0.72)'], // Mint green
          [1.00, 'rgba(35, 168, 110, 0.66)']
        ],
        rayColor: '103, 232, 249'
      },
      {
        baseY: 0.86,
        amp: 0.062,
        freq: 1.25,
        speed: -0.44,
        flowSpeed: -0.028,
        phase: 4.40,
        thickness: 0.22,
        alpha: 0.64,
        highlightAlpha: 0.28,
        stops: [
          [0.00, 'rgba(186, 230, 253, 0.66)'], // Pale sky blue
          [0.32, 'rgba(123, 241, 198, 0.68)'], // Mint green
          [0.64, 'rgba(103, 232, 249, 0.68)'], // Light aqua
          [1.00, 'rgba(186, 230, 253, 0.66)']
        ],
        rayColor: '125, 211, 252'
      }
    ],
    starColors: [
      '255, 255, 255',   // White glowing highlights
      '16, 185, 129',    // Soft emerald
      '45, 212, 191',    // Subtle turquoise
      '56, 189, 248'     // Sky blue
    ],
    moteColors: [
      '255, 255, 255',   // White luminous glow
      '110, 231, 183',   // Mint green
      '103, 232, 249',   // Light aqua
      '147, 197, 253'    // Pale sky blue
    ],
    reflectionColorA: '255, 255, 255',
    reflectionColorB: '165, 243, 252',
    particleAlphaScale: 0.96
  };

  var DARK_THEME = {
    isDark: true,
    waves: [
      {
        baseY: 0.20,
        amp: 0.084,
        freq: 1.48,
        speed: 0.76,
        flowSpeed: 0.050,
        phase: 0.30,
        thickness: 0.28,
        alpha: 0.90,
        highlightAlpha: 0.36,
        stops: [
          [0.00, 'rgba(52, 211, 153, 0.88)'],  // Soft emerald
          [0.25, 'rgba(110, 240, 194, 0.85)'], // Mint green
          [0.52, 'rgba(45, 212, 191, 0.86)'],  // Subtle turquoise
          [0.78, 'rgba(103, 232, 249, 0.82)'], // Light aqua
          [1.00, 'rgba(52, 211, 153, 0.88)']
        ],
        rayColor: '52, 211, 153'
      },
      {
        baseY: 0.47,
        amp: 0.090,
        freq: 1.84,
        speed: -0.60,
        flowSpeed: -0.042,
        phase: 1.85,
        thickness: 0.25,
        alpha: 0.80,
        highlightAlpha: 0.30,
        stops: [
          [0.00, 'rgba(103, 232, 249, 0.84)'], // Light aqua
          [0.30, 'rgba(125, 211, 252, 0.78)'], // Pale sky blue
          [0.62, 'rgba(35, 168, 110, 0.88)'],  // Soft emerald
          [0.84, 'rgba(94, 234, 212, 0.84)'],  // Subtle turquoise
          [1.00, 'rgba(103, 232, 249, 0.84)']
        ],
        rayColor: '103, 232, 249'
      },
      {
        baseY: 0.74,
        amp: 0.076,
        freq: 1.36,
        speed: 0.54,
        flowSpeed: 0.036,
        phase: 3.25,
        thickness: 0.26,
        alpha: 0.74,
        highlightAlpha: 0.26,
        stops: [
          [0.00, 'rgba(45, 212, 191, 0.82)'],  // Subtle turquoise
          [0.34, 'rgba(147, 197, 253, 0.76)'], // Pale sky blue
          [0.68, 'rgba(110, 231, 183, 0.82)'], // Mint green
          [1.00, 'rgba(45, 212, 191, 0.82)']
        ],
        rayColor: '125, 211, 252'
      }
    ],
    starColors: [
      '255, 255, 255',
      '167, 243, 208',
      '103, 232, 249',
      '186, 230, 253'
    ],
    moteColors: [
      '255, 255, 255',
      '110, 231, 183',
      '45, 212, 191',
      '125, 211, 252'
    ],
    reflectionColorA: '255, 255, 255',
    reflectionColorB: '103, 232, 249',
    particleAlphaScale: 0.98
  };

  var CSS_TEXT = [
    'html[data-theme="light"] {',
    '  --surface-primary: rgba(255, 255, 255, 0.78);',
    '  --glass-bg: rgba(255, 255, 255, 0.76);',
    '  --bottom-bar-bg: rgba(255, 255, 255, 0.82);',
    '}',
    'html[data-theme="dark"] {',
    '  --surface-primary: rgba(12, 22, 22, 0.72);',
    '  --glass-bg: rgba(12, 22, 22, 0.70);',
    '  --bottom-bar-bg: rgba(10, 20, 20, 0.84);',
    '}',
    'body::before, body::after {',
    '  display: none !important;',
    '  content: none !important;',
    '}',
    '#stoke-aurora-root {',
    '  position: fixed;',
    '  top: 0;',
    '  left: 0;',
    '  right: 0;',
    '  bottom: 0;',
    '  width: 100%;',
    '  height: 100%;',
    '  z-index: 0;',
    '  pointer-events: none;',
    '  overflow: hidden;',
    '  background: linear-gradient(155deg, #D9FAEC 0%, #E7F6FE 36%, #D7F5F0 68%, #EBF7FD 100%);',
    '}',
    'html[data-theme="dark"] #stoke-aurora-root {',
    '  background: radial-gradient(ellipse at 50% -10%, #0D3C34 0%, #052222 48%, #020E10 100%);',
    '}',
    '#stoke-aurora-canvas {',
    '  position: absolute;',
    '  top: 0;',
    '  left: 0;',
    '  width: 100%;',
    '  height: 100%;',
    '  display: block;',
    '  pointer-events: none;',
    '}',
    '.stoke-aurora-orb {',
    '  position: absolute;',
    '  border-radius: 50%;',
    '  pointer-events: none;',
    '  will-change: transform;',
    '  transform: translate3d(0, 0, 0);',
    '}',
    /* Soft Emerald & Mint Green Aurora Glow */
    '.stoke-aurora-orb-1 {',
    '  top: -18vh;',
    '  left: -14vw;',
    '  width: clamp(360px, 86vw, 960px);',
    '  height: clamp(280px, 56vh, 620px);',
    '  background: radial-gradient(ellipse at 48% 48%, rgba(52, 211, 153, 0.32) 0%, rgba(110, 231, 183, 0.24) 34%, rgba(255, 255, 255, 0.14) 56%, transparent 74%);',
    '  animation: stokeAuroraOrbitA 26s linear infinite;',
    '}',
    /* Light Aqua & Pale Sky Blue Aurora Glow */
    '.stoke-aurora-orb-2 {',
    '  top: 10vh;',
    '  right: -18vw;',
    '  width: clamp(360px, 84vw, 940px);',
    '  height: clamp(280px, 54vh, 600px);',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(103, 232, 249, 0.32) 0%, rgba(147, 197, 253, 0.24) 38%, rgba(45, 212, 191, 0.12) 58%, transparent 74%);',
    '  animation: stokeAuroraOrbitB 30s linear infinite;',
    '}',
    /* Subtle Turquoise & Mint Lower Glow */
    '.stoke-aurora-orb-3 {',
    '  bottom: -18vh;',
    '  left: -6vw;',
    '  width: clamp(380px, 90vw, 980px);',
    '  height: clamp(280px, 52vh, 580px);',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(45, 212, 191, 0.26) 0%, rgba(167, 243, 208, 0.24) 36%, rgba(186, 230, 253, 0.14) 58%, transparent 74%);',
    '  animation: stokeAuroraOrbitC 34s linear infinite;',
    '}',
    /* Soft White Glowing Highlight Bloom */
    '.stoke-aurora-orb-4 {',
    '  top: -8vh;',
    '  left: 22vw;',
    '  width: clamp(280px, 64vw, 720px);',
    '  height: clamp(220px, 42vh, 480px);',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(255, 255, 255, 0.42) 0%, rgba(165, 243, 252, 0.18) 44%, transparent 72%);',
    '  animation: stokeAuroraOrbitD 24s linear infinite;',
    '}',
    'html[data-theme="dark"] .stoke-aurora-orb-1 {',
    '  background: radial-gradient(ellipse at 48% 48%, rgba(35, 168, 110, 0.42) 0%, rgba(110, 231, 183, 0.22) 38%, rgba(45, 212, 191, 0.10) 58%, transparent 74%);',
    '}',
    'html[data-theme="dark"] .stoke-aurora-orb-2 {',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(103, 232, 249, 0.28) 0%, rgba(125, 211, 252, 0.20) 40%, rgba(45, 212, 191, 0.10) 58%, transparent 74%);',
    '}',
    'html[data-theme="dark"] .stoke-aurora-orb-3 {',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(45, 212, 191, 0.26) 0%, rgba(52, 211, 153, 0.20) 40%, rgba(147, 197, 253, 0.08) 58%, transparent 74%);',
    '}',
    'html[data-theme="dark"] .stoke-aurora-orb-4 {',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(255, 255, 255, 0.14) 0%, rgba(165, 243, 252, 0.12) 44%, transparent 72%);',
    '}',
    /* Closed seamless 0% -> 100% circular/elliptical keyframes (zero jump or pause) */
    '@keyframes stokeAuroraOrbitA {',
    '  0%   { transform: translate3d(0vw, 0vh, 0) scale(1); }',
    '  25%  { transform: translate3d(10vw, 5vh, 0) scale(1.06); }',
    '  50%  { transform: translate3d(16vw, 10vh, 0) scale(1.02); }',
    '  75%  { transform: translate3d(6vw, 5vh, 0) scale(0.97); }',
    '  100% { transform: translate3d(0vw, 0vh, 0) scale(1); }',
    '}',
    '@keyframes stokeAuroraOrbitB {',
    '  0%   { transform: translate3d(0vw, 0vh, 0) scale(1.02); }',
    '  25%  { transform: translate3d(-11vw, 6vh, 0) scale(0.97); }',
    '  50%  { transform: translate3d(-18vw, -4vh, 0) scale(1.06); }',
    '  75%  { transform: translate3d(-8vw, -7vh, 0) scale(1.04); }',
    '  100% { transform: translate3d(0vw, 0vh, 0) scale(1.02); }',
    '}',
    '@keyframes stokeAuroraOrbitC {',
    '  0%   { transform: translate3d(0vw, 0vh, 0) scale(1); }',
    '  25%  { transform: translate3d(8vw, -6vh, 0) scale(1.05); }',
    '  50%  { transform: translate3d(14vw, -10vh, 0) scale(1.08); }',
    '  75%  { transform: translate3d(5vw, -4vh, 0) scale(1.03); }',
    '  100% { transform: translate3d(0vw, 0vh, 0) scale(1); }',
    '}',
    '@keyframes stokeAuroraOrbitD {',
    '  0%   { transform: translate3d(0vw, 0vh, 0) scale(1); }',
    '  25%  { transform: translate3d(-7vw, 4vh, 0) scale(1.07); }',
    '  50%  { transform: translate3d(5vw, 7vh, 0) scale(1.02); }',
    '  75%  { transform: translate3d(8vw, 2vh, 0) scale(0.96); }',
    '  100% { transform: translate3d(0vw, 0vh, 0) scale(1); }',
    '}',
    '@media (prefers-reduced-motion: reduce) {',
    '  .stoke-aurora-orb {',
    '    animation: none !important;',
    '  }',
    '}'
  ].join('\n');

  var state = {
    initialized: false,
    canvas: null,
    ctx: null,
    width: 0,
    height: 0,
    dpr: 1,
    rafId: null,
    lastFrameTime: 0,
    simTime: 3.2,
    paused: false,
    reducedMotion: false,
    stars: [],
    motes: [],
    palette: LIGHT_THEME
  };

  function getActivePalette() {
    try {
      var attr = global.document && global.document.documentElement
        ? global.document.documentElement.getAttribute('data-theme')
        : 'light';
      return attr === 'dark' ? DARK_THEME : LIGHT_THEME;
    } catch {
      return LIGHT_THEME;
    }
  }

  function injectStyles() {
    var doc = global.document;
    if (!doc || !doc.head) return;
    var existing = doc.getElementById(STYLE_ID);
    if (existing) {
      existing.textContent = CSS_TEXT;
      return;
    }
    var style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS_TEXT;
    doc.head.appendChild(style);
  }

  function mountDomLayer() {
    var doc = global.document;
    if (!doc || !doc.body) return null;
    var existing = doc.getElementById(ROOT_ID);
    if (existing) {
      if (!existing.querySelector('.stoke-aurora-orb-4')) {
        var extraOrb = doc.createElement('div');
        extraOrb.className = 'stoke-aurora-orb stoke-aurora-orb-4';
        var existingCanvas = doc.getElementById(CANVAS_ID);
        existing.insertBefore(extraOrb, existingCanvas || null);
      }
      return doc.getElementById(CANVAS_ID);
    }

    var root = doc.createElement('div');
    root.id = ROOT_ID;
    root.setAttribute('aria-hidden', 'true');

    var orb1 = doc.createElement('div');
    orb1.className = 'stoke-aurora-orb stoke-aurora-orb-1';
    var orb2 = doc.createElement('div');
    orb2.className = 'stoke-aurora-orb stoke-aurora-orb-2';
    var orb3 = doc.createElement('div');
    orb3.className = 'stoke-aurora-orb stoke-aurora-orb-3';
    var orb4 = doc.createElement('div');
    orb4.className = 'stoke-aurora-orb stoke-aurora-orb-4';

    var canvas = doc.createElement('canvas');
    canvas.id = CANVAS_ID;

    root.appendChild(orb1);
    root.appendChild(orb2);
    root.appendChild(orb3);
    root.appendChild(orb4);
    root.appendChild(canvas);

    doc.body.insertBefore(root, doc.body.firstChild);
    return canvas;
  }

  function createParticles() {
    var w = state.width || 390;
    var h = state.height || 844;
    var isCompact = w < 640;
    var starCount = isCompact ? 28 : 48;
    var moteCount = isCompact ? 18 : 28;

    var stars = [];
    for (var i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.15 + Math.random() * 1.9,
        sparkle: i % 3 === 0,
        baseAlpha: 0.44 + Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.3 + Math.random() * 1.9,
        driftX: 6 + Math.random() * 12,
        driftY: -6 - Math.random() * 10,
        colorIdx: i % 4
      });
    }

    var motes = [];
    for (var j = 0; j < moteCount; j++) {
      motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 2.4 + Math.random() * 3.8,
        baseAlpha: 0.28 + Math.random() * 0.30,
        phase: Math.random() * Math.PI * 2,
        swayFreq: 0.65 + Math.random() * 0.75,
        swayAmp: 14 + Math.random() * 20,
        speedX: 8 + Math.random() * 10,
        speedY: 12 + Math.random() * 16,
        colorIdx: j % 4
      });
    }

    state.stars = stars;
    state.motes = motes;
  }

  function resizeCanvas() {
    if (!state.canvas) return;
    var w = Math.max(global.innerWidth || 390, 320);
    var h = Math.max(global.innerHeight || 844, 480);
    var isCompact = w < 640;
    var dprCap = isCompact ? 1.25 : 1.5;
    var dpr = Math.min(global.devicePixelRatio || 1, dprCap);

    var changed = w !== state.width || h !== state.height || dpr !== state.dpr;
    if (!changed) return;

    state.width = w;
    state.height = h;
    state.dpr = dpr;
    state.canvas.width = Math.round(w * dpr);
    state.canvas.height = Math.round(h * dpr);
    if (state.ctx) {
      state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    createParticles();
    drawFrame(0);
  }

  function traceSpinePath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
      var my = (pts[i][1] + pts[i + 1][1]) * 0.5;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    var last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
  }

  function buildSeamlessHorizontalGradient(ctx, w, t, wave) {
    // Periodic tiled gradient across 2 * w shifted continuously by wave.flowSpeed
    var span = w * 2;
    var shiftNorm = ((t * wave.flowSpeed) % 1 + 1) % 1;
    var startX = -shiftNorm * w;
    var grad = ctx.createLinearGradient(startX, 0, startX + span, 0);
    var stops = wave.stops;
    // Tile symmetric loop across [0..0.5] and [0.5..1.0] so scrolling never jumps
    for (var rep = 0; rep < 2; rep++) {
      var baseOffset = rep * 0.5;
      for (var s = 0; s < stops.length; s++) {
        var pos = baseOffset + stops[s][0] * 0.5;
        if (rep === 1 && s === 0) continue;
        grad.addColorStop(Math.min(1, pos), stops[s][1]);
      }
    }
    return grad;
  }

  function drawAuroraWave(ctx, w, h, t, wave, isDark) {
    var centerY = wave.baseY * h + Math.sin(t * 0.22 + wave.phase) * (h * 0.015);
    var ampPx = wave.amp * h;
    var bandPx = wave.thickness * h;
    var steps = w < 600 ? 16 : 24;
    var bleed = 54;

    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var x = -bleed + (i / steps) * (w + bleed * 2);
      var nx = (x / w) * Math.PI * wave.freq;
      // Traveling horizontal wave harmonics
      var yOffset = Math.sin(nx - t * wave.speed + wave.phase) * ampPx * 0.64
        + Math.cos(nx * 0.72 + t * wave.speed * 0.65 + wave.phase * 0.6) * ampPx * 0.36;
      pts.push([x, centerY + yOffset]);
    }

    var grad = buildSeamlessHorizontalGradient(ctx, w, t, wave);

    // 1. Soft 2D-feathered vertical Aurora shimmer rays rising along the wave crest
    var rayCols = w < 600 ? 8 : 13;
    var rayRadius = (w / rayCols) * 0.90;
    for (var r = 0; r < rayCols; r++) {
      var rx = (r + 0.5) * (w / rayCols);
      var rnx = (rx / w) * Math.PI * wave.freq;
      var ry = centerY
        + Math.sin(rnx - t * wave.speed + wave.phase) * ampPx * 0.64
        + Math.cos(rnx * 0.72 + t * wave.speed * 0.65 + wave.phase * 0.6) * ampPx * 0.36;
      var shimmer = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(r * 1.15 - t * 1.05 + wave.phase), 2);
      var stretchY = (bandPx * (0.58 + 0.24 * Math.sin(r * 0.9 + t * 0.68))) / Math.max(rayRadius, 1);
      var ryMid = ry - bandPx * 0.16;
      var rayAlpha = shimmer * (isDark ? 0.14 : 0.10) * wave.alpha;

      var rayGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rayRadius);
      rayGrad.addColorStop(0, 'rgba(' + wave.rayColor + ', ' + rayAlpha.toFixed(3) + ')');
      rayGrad.addColorStop(0.48, 'rgba(' + wave.rayColor + ', ' + (rayAlpha * 0.45).toFixed(3) + ')');
      rayGrad.addColorStop(1, 'rgba(' + wave.rayColor + ', 0)');

      ctx.save();
      ctx.translate(rx, ryMid);
      ctx.scale(1, Math.max(1.1, stretchY));
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rayRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Multi-pass Gaussian silk aurora ribbons (rounded joins prevent hard edges)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = grad;

    var passes = [
      { width: bandPx * 1.38, alpha: (isDark ? 0.055 : 0.065) * wave.alpha },
      { width: bandPx * 0.96, alpha: (isDark ? 0.095 : 0.110) * wave.alpha },
      { width: bandPx * 0.58, alpha: (isDark ? 0.150 : 0.160) * wave.alpha },
      { width: bandPx * 0.28, alpha: (isDark ? 0.210 : 0.190) * wave.alpha },
      { width: Math.max(4, h * 0.016), alpha: (isDark ? 0.250 : 0.200) * wave.alpha }
    ];

    traceSpinePath(ctx, pts);
    for (var p = 0; p < passes.length; p++) {
      ctx.globalAlpha = passes[p].alpha;
      ctx.lineWidth = passes[p].width;
      ctx.stroke();
    }

    // 3. White glowing highlight spine along the wave ridge
    var crestShift = 0.5 + 0.5 * Math.sin(t * 0.45 + wave.phase);
    var whiteHighlight = ctx.createLinearGradient(0, 0, w, 0);
    whiteHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    whiteHighlight.addColorStop(Math.max(0.08, crestShift - 0.15), 'rgba(255, 255, 255, 0.24)');
    whiteHighlight.addColorStop(crestShift, 'rgba(255, 255, 255, 0.65)');
    whiteHighlight.addColorStop(Math.min(0.92, crestShift + 0.15), 'rgba(255, 255, 255, 0.24)');
    whiteHighlight.addColorStop(1, 'rgba(255, 255, 255, 0.08)');

    ctx.strokeStyle = whiteHighlight;
    ctx.globalAlpha = (wave.highlightAlpha || 0.34) * (isDark ? 0.65 : 1.0);
    ctx.lineWidth = Math.max(2, h * 0.008);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawLightReflections(ctx, w, h, t, pal) {
    // Gentle diagonal light reflections gliding smoothly across the Aurora sky
    ctx.save();
    ctx.globalCompositeOperation = pal.isDark ? 'screen' : 'source-over';
    for (var k = 0; k < 2; k++) {
      var drift = 0.5 + 0.5 * Math.sin(t * (0.24 + k * 0.09) + k * 2.1);
      var beamX = w * (0.14 + drift * 0.72);
      var beamW = Math.max(120, w * (0.26 - k * 0.04));
      var alpha = (pal.isDark ? 0.09 : 0.17) * (0.65 + 0.35 * Math.sin(t * 0.4 + k));
      var reflGrad = ctx.createLinearGradient(beamX - beamW, 0, beamX + beamW, h);
      reflGrad.addColorStop(0, 'rgba(' + pal.reflectionColorA + ', 0)');
      reflGrad.addColorStop(0.42, 'rgba(' + pal.reflectionColorB + ', ' + (alpha * 0.55).toFixed(3) + ')');
      reflGrad.addColorStop(0.52, 'rgba(' + pal.reflectionColorA + ', ' + alpha.toFixed(3) + ')');
      reflGrad.addColorStop(0.65, 'rgba(' + pal.reflectionColorB + ', ' + (alpha * 0.45).toFixed(3) + ')');
      reflGrad.addColorStop(1, 'rgba(' + pal.reflectionColorA + ', 0)');

      ctx.fillStyle = reflGrad;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  function drawSparkleStar(ctx, x, y, radius, rgb, alpha) {
    var arm = radius * 3.5;
    var core = radius * 0.62;
    ctx.fillStyle = 'rgba(' + rgb + ', ' + alpha.toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(x, y - arm);
    ctx.quadraticCurveTo(x + core * 0.38, y - core * 0.38, x + arm, y);
    ctx.quadraticCurveTo(x + core * 0.38, y + core * 0.38, x, y + arm);
    ctx.quadraticCurveTo(x - core * 0.38, y + core * 0.38, x - arm, y);
    ctx.quadraticCurveTo(x - core * 0.38, y - core * 0.38, x, y - arm);
    ctx.closePath();
    ctx.fill();
  }

  function computeEdgeFade(x, y, w, h, pad) {
    var fx = Math.min(1, Math.max(0, (x + pad) / (w * 0.12)), Math.max(0, (w - x + pad) / (w * 0.12)));
    var fy = Math.min(1, Math.max(0, (y + pad) / (h * 0.12)), Math.max(0, (h - y + pad) / (h * 0.12)));
    return Math.min(fx, fy);
  }

  function drawFrame(dtSeconds) {
    var ctx = state.ctx;
    if (!ctx) return;
    var w = state.width;
    var h = state.height;
    var pal = state.palette;

    ctx.clearRect(0, 0, w, h);

    // 1. Flowing Horizontal Aurora Waves, Curtains & White Crest Highlights
    ctx.save();
    ctx.globalCompositeOperation = pal.isDark ? 'screen' : 'source-over';
    for (var i = 0; i < pal.waves.length; i++) {
      drawAuroraWave(ctx, w, h, state.simTime, pal.waves[i], pal.isDark);
    }
    ctx.restore();

    // 2. Soft Specular Aurora Light Reflections
    drawLightReflections(ctx, w, h, state.simTime, pal);

    // 3. Subtle Twinkling Stars & 4-Point White Sparkle Highlights
    var sColors = pal.starColors;
    var mColors = pal.moteColors;
    var alphaScale = pal.particleAlphaScale;

    for (var s = 0; s < state.stars.length; s++) {
      var st = state.stars[s];
      if (!state.reducedMotion && dtSeconds > 0) {
        st.x += st.driftX * dtSeconds;
        st.y += st.driftY * dtSeconds;
        if (st.y < -14) {
          st.y = h + 14;
          st.x = Math.random() * w;
        }
        if (st.x > w + 14) {
          st.x = -14;
        } else if (st.x < -14) {
          st.x = w + 14;
        }
      }

      var twinkle = 0.42 + 0.58 * Math.sin(state.simTime * st.twinkleSpeed + st.phase);
      var edgeFade = computeEdgeFade(st.x, st.y, w, h, 14);
      var alpha = st.baseAlpha * twinkle * edgeFade * alphaScale;
      if (alpha <= 0.015) continue;

      var rgb = sColors[st.colorIdx % sColors.length];
      var haloGrad = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, st.r * 3.4);
      haloGrad.addColorStop(0, 'rgba(' + rgb + ', ' + (alpha * 0.46).toFixed(3) + ')');
      haloGrad.addColorStop(1, 'rgba(' + rgb + ', 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r * 3.4, 0, Math.PI * 2);
      ctx.fill();

      if (st.sparkle) {
        drawSparkleStar(ctx, st.x, st.y, st.r, '255, 255, 255', Math.min(0.95, alpha * 1.15));
      } else {
        ctx.fillStyle = 'rgba(' + rgb + ', ' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Floating Glowing Bokeh Particles
    for (var m = 0; m < state.motes.length; m++) {
      var mt = state.motes[m];
      if (!state.reducedMotion && dtSeconds > 0) {
        mt.y -= mt.speedY * dtSeconds;
        mt.x += (mt.speedX + Math.sin(state.simTime * mt.swayFreq + mt.phase) * mt.swayAmp) * dtSeconds;
        if (mt.y < -18) {
          mt.y = h + 18;
          mt.x = Math.random() * w;
        }
        if (mt.x > w + 18) {
          mt.x = -18;
        } else if (mt.x < -18) {
          mt.x = w + 18;
        }
      }

      var mFade = computeEdgeFade(mt.x, mt.y, w, h, 18);
      var mPulse = 0.72 + 0.28 * Math.sin(state.simTime * 1.2 + mt.phase);
      var mAlpha = mt.baseAlpha * mFade * mPulse * alphaScale;
      if (mAlpha <= 0.015) continue;

      var mRgb = mColors[mt.colorIdx % mColors.length];
      var mGrad = ctx.createRadialGradient(mt.x, mt.y, 0, mt.x, mt.y, mt.r * 3.6);
      mGrad.addColorStop(0, 'rgba(255, 255, 255, ' + Math.min(0.92, mAlpha * 0.95).toFixed(3) + ')');
      mGrad.addColorStop(0.32, 'rgba(' + mRgb + ', ' + (mAlpha * 0.76).toFixed(3) + ')');
      mGrad.addColorStop(1, 'rgba(' + mRgb + ', 0)');

      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(mt.x, mt.y, mt.r * 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function tick(now) {
    if (state.paused || state.reducedMotion) {
      state.rafId = null;
      return;
    }
    state.rafId = global.requestAnimationFrame(tick);

    // ~30fps cap keeps battery & CPU low on mobile devices
    if (state.lastFrameTime && (now - state.lastFrameTime) < 32) {
      return;
    }
    var dt = state.lastFrameTime ? Math.min(0.045, (now - state.lastFrameTime) / 1000) : 0.032;
    state.lastFrameTime = now;
    state.simTime += dt;

    drawFrame(dt);
  }

  function startLoop() {
    if (state.paused || state.reducedMotion) {
      drawFrame(0);
      return;
    }
    if (state.rafId === null) {
      state.lastFrameTime = 0;
      state.rafId = global.requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (state.rafId !== null) {
      global.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    state.lastFrameTime = 0;
  }

  function refreshTheme() {
    state.palette = getActivePalette();
    drawFrame(0);
  }

  function init() {
    if (state.initialized) return;
    if (!global.document || !global.document.body) return;

    injectStyles();
    var canvas = mountDomLayer();
    if (!canvas) return;

    state.canvas = canvas;
    state.ctx = canvas.getContext('2d', { alpha: true });
    if (!state.ctx) return;

    state.initialized = true;
    state.palette = getActivePalette();

    var motionMq = typeof global.matchMedia === 'function'
      ? global.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    state.reducedMotion = Boolean(motionMq && motionMq.matches);

    resizeCanvas();

    var resizeTimer = null;
    global.addEventListener('resize', function () {
      if (resizeTimer) global.clearTimeout(resizeTimer);
      resizeTimer = global.setTimeout(resizeCanvas, 120);
    }, { passive: true });

    global.addEventListener('stoke-theme-change', refreshTheme);

    if (typeof global.MutationObserver === 'function' && global.document.documentElement) {
      var obs = new global.MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          if (mutations[i].attributeName === 'data-theme') {
            refreshTheme();
            break;
          }
        }
      });
      obs.observe(global.document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    global.document.addEventListener('visibilitychange', function () {
      if (global.document.hidden) {
        state.paused = true;
        stopLoop();
      } else {
        state.paused = false;
        startLoop();
      }
    });

    if (motionMq) {
      var onMotionChange = function (e) {
        state.reducedMotion = Boolean(e && e.matches);
        if (state.reducedMotion) {
          stopLoop();
          drawFrame(0);
        } else {
          startLoop();
        }
      };
      if (typeof motionMq.addEventListener === 'function') {
        motionMq.addEventListener('change', onMotionChange);
      } else if (typeof motionMq.addListener === 'function') {
        motionMq.addListener(onMotionChange);
      }
    }

    startLoop();
  }

  global.StokeAurora = {
    init: init,
    refreshTheme: refreshTheme,
    pause: function () { state.paused = true; stopLoop(); },
    resume: function () { state.paused = false; startLoop(); },
    getStats: function () {
      return {
        initialized: state.initialized,
        theme: state.palette.isDark ? 'dark' : 'light',
        waveCount: state.palette.waves.length,
        starCount: state.stars.length,
        moteCount: state.motes.length,
        reducedMotion: state.reducedMotion,
        paused: state.paused,
        width: state.width,
        height: state.height,
        dpr: state.dpr
      };
    }
  };

  if (global.document) {
    if (global.document.body) {
      init();
    } else if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
