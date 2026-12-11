/**
 * STOKE FITNESS APP — THEME-MATCHED AURORA & STARFIELD AMBIENT ENGINE
 * - Adapts automatically to Light (#248A3D / #34C759 / #2ED4BF / #3678F5) and
 *   Dark (#237547 / #D9FF72 / #30D158 / #7041B5 / #000000) Stoke themes.
 * - Renders silk multi-pass feathered Aurora waves, vertical light curtains,
 *   4-point twinkling sparkle stars, and drifting luminous stardust particles
 *   over GPU-composited transform3d ambient layers (~30fps, capped DPR <= 1.5).
 * - Respects prefers-reduced-motion and pauses automatically when tab is hidden.
 */
(function (global) {
  'use strict';

  var ROOT_ID = 'stoke-aurora-root';
  var STYLE_ID = 'stoke-aurora-styles';
  var CANVAS_ID = 'stoke-aurora-canvas';

  var DARK_THEME = {
    isDark: true,
    waves: [
      {
        baseY: 0.22,
        amp: 0.085,
        freq: 1.55,
        speed: 0.92,
        phase: 0.4,
        thickness: 0.28,
        alpha: 0.92,
        stops: [
          [0, 'rgba(35, 117, 71, 0.95)'],
          [0.34, 'rgba(48, 209, 88, 0.95)'],
          [0.68, 'rgba(217, 255, 114, 0.90)'],
          [1, 'rgba(46, 212, 191, 0.92)']
        ],
        rayColor: '48, 209, 88'
      },
      {
        baseY: 0.49,
        amp: 0.095,
        freq: 1.95,
        speed: -0.74,
        phase: 1.9,
        thickness: 0.25,
        alpha: 0.78,
        stops: [
          [0, 'rgba(217, 255, 114, 0.85)'],
          [0.38, 'rgba(33, 134, 91, 0.92)'],
          [0.72, 'rgba(112, 65, 181, 0.92)'],
          [1, 'rgba(48, 209, 88, 0.88)']
        ],
        rayColor: '217, 255, 114'
      },
      {
        baseY: 0.77,
        amp: 0.080,
        freq: 1.35,
        speed: 0.64,
        phase: 3.1,
        thickness: 0.26,
        alpha: 0.76,
        stops: [
          [0, 'rgba(112, 65, 181, 0.92)'],
          [0.45, 'rgba(35, 117, 71, 0.95)'],
          [0.80, 'rgba(46, 212, 191, 0.88)'],
          [1, 'rgba(191, 90, 242, 0.85)']
        ],
        rayColor: '191, 90, 242'
      }
    ],
    starColors: [
      '255, 255, 255',
      '217, 255, 114',
      '48, 209, 88',
      '191, 90, 242'
    ],
    particleAlphaScale: 1.0
  };

  var LIGHT_THEME = {
    isDark: false,
    waves: [
      {
        baseY: 0.20,
        amp: 0.085,
        freq: 1.50,
        speed: 0.88,
        phase: 0.3,
        thickness: 0.28,
        alpha: 0.88,
        stops: [
          [0, 'rgba(36, 138, 61, 0.75)'],
          [0.36, 'rgba(52, 199, 89, 0.78)'],
          [0.72, 'rgba(46, 212, 191, 0.72)'],
          [1, 'rgba(54, 120, 245, 0.68)']
        ],
        rayColor: '36, 138, 61'
      },
      {
        baseY: 0.48,
        amp: 0.090,
        freq: 1.88,
        speed: -0.70,
        phase: 2.1,
        thickness: 0.25,
        alpha: 0.76,
        stops: [
          [0, 'rgba(46, 212, 191, 0.72)'],
          [0.42, 'rgba(33, 134, 91, 0.74)'],
          [0.75, 'rgba(54, 120, 245, 0.66)'],
          [1, 'rgba(52, 199, 89, 0.72)']
        ],
        rayColor: '16, 185, 129'
      },
      {
        baseY: 0.76,
        amp: 0.075,
        freq: 1.32,
        speed: 0.60,
        phase: 3.4,
        thickness: 0.26,
        alpha: 0.70,
        stops: [
          [0, 'rgba(54, 120, 245, 0.64)'],
          [0.46, 'rgba(36, 138, 61, 0.70)'],
          [0.82, 'rgba(139, 92, 246, 0.56)'],
          [1, 'rgba(46, 212, 191, 0.66)']
        ],
        rayColor: '54, 120, 245'
      }
    ],
    starColors: [
      '22, 128, 61',
      '13, 148, 136',
      '255, 255, 255',
      '37, 99, 235'
    ],
    particleAlphaScale: 0.96
  };

  var CSS_TEXT = [
    'html[data-theme="light"] {',
    '  --surface-primary: rgba(255, 255, 255, 0.72);',
    '  --glass-bg: rgba(255, 255, 255, 0.70);',
    '  --bottom-bar-bg: rgba(255, 255, 255, 0.80);',
    '}',
    'html[data-theme="dark"] {',
    '  --surface-primary: rgba(18, 23, 20, 0.66);',
    '  --glass-bg: rgba(18, 23, 20, 0.66);',
    '  --bottom-bar-bg: rgba(16, 20, 18, 0.82);',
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
    '  background: linear-gradient(155deg, #CDEFD9 0%, #E7F2FA 46%, #D7F4E9 100%);',
    '}',
    'html[data-theme="dark"] #stoke-aurora-root {',
    '  background: radial-gradient(ellipse at 50% -10%, #0A2E1E 0%, #04130C 48%, #000000 100%);',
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
    '.stoke-aurora-orb-1 {',
    '  top: -18vh;',
    '  left: -18vw;',
    '  width: clamp(380px, 88vw, 980px);',
    '  height: clamp(280px, 56vh, 620px);',
    '  background: radial-gradient(ellipse at 48% 48%, rgba(36, 138, 61, 0.34) 0%, rgba(52, 199, 89, 0.20) 34%, rgba(46, 212, 191, 0.08) 56%, transparent 72%);',
    '  animation: stokeAuroraDriftA 11s ease-in-out infinite alternate;',
    '}',
    '.stoke-aurora-orb-2 {',
    '  top: 18vh;',
    '  right: -20vw;',
    '  width: clamp(360px, 84vw, 940px);',
    '  height: clamp(280px, 54vh, 600px);',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(46, 212, 191, 0.28) 0%, rgba(54, 120, 245, 0.16) 38%, rgba(52, 199, 89, 0.07) 58%, transparent 73%);',
    '  animation: stokeAuroraDriftB 13s ease-in-out infinite alternate;',
    '}',
    '.stoke-aurora-orb-3 {',
    '  bottom: -20vh;',
    '  left: -8vw;',
    '  width: clamp(380px, 90vw, 980px);',
    '  height: clamp(280px, 54vh, 600px);',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(139, 92, 246, 0.16) 0%, rgba(36, 138, 61, 0.22) 38%, rgba(46, 212, 191, 0.08) 58%, transparent 73%);',
    '  animation: stokeAuroraDriftC 15s ease-in-out infinite alternate;',
    '}',
    'html[data-theme="dark"] .stoke-aurora-orb-1 {',
    '  background: radial-gradient(ellipse at 48% 48%, rgba(35, 117, 71, 0.56) 0%, rgba(48, 209, 88, 0.28) 36%, rgba(217, 255, 114, 0.08) 56%, transparent 72%);',
    '}',
    'html[data-theme="dark"] .stoke-aurora-orb-2 {',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(217, 255, 114, 0.24) 0%, rgba(33, 134, 91, 0.30) 38%, rgba(46, 212, 191, 0.10) 58%, transparent 73%);',
    '}',
    'html[data-theme="dark"] .stoke-aurora-orb-3 {',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(112, 65, 181, 0.36) 0%, rgba(35, 117, 71, 0.22) 40%, rgba(191, 90, 242, 0.08) 58%, transparent 73%);',
    '}',
    '@keyframes stokeAuroraDriftA {',
    '  0%   { transform: translate3d(-5vw, -3vh, 0) rotate(-8deg) scale(1); }',
    '  50%  { transform: translate3d(12vw, 7vh, 0) rotate(6deg) scale(1.10); }',
    '  100% { transform: translate3d(22vw, 13vh, 0) rotate(14deg) scale(1.16); }',
    '}',
    '@keyframes stokeAuroraDriftB {',
    '  0%   { transform: translate3d(5vw, 0, 0) rotate(8deg) scale(1.06); }',
    '  50%  { transform: translate3d(-12vw, 9vh, 0) rotate(-6deg) scale(0.98); }',
    '  100% { transform: translate3d(-24vw, -8vh, 0) rotate(-14deg) scale(1.14); }',
    '}',
    '@keyframes stokeAuroraDriftC {',
    '  0%   { transform: translate3d(0, 0, 0) rotate(4deg) scale(1); }',
    '  50%  { transform: translate3d(-10vw, -9vh, 0) rotate(-5deg) scale(1.12); }',
    '  100% { transform: translate3d(14vw, -16vh, 0) rotate(8deg) scale(1.06); }',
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
    simTime: 2.4,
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

    var canvas = doc.createElement('canvas');
    canvas.id = CANVAS_ID;

    root.appendChild(orb1);
    root.appendChild(orb2);
    root.appendChild(orb3);
    root.appendChild(canvas);

    doc.body.insertBefore(root, doc.body.firstChild);
    return canvas;
  }

  function createParticles() {
    var w = state.width || 390;
    var h = state.height || 844;
    var isCompact = w < 640;
    var starCount = isCompact ? 34 : 56;
    var moteCount = isCompact ? 20 : 32;

    var stars = [];
    for (var i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.2 + Math.random() * 2.1,
        sparkle: i % 4 === 0,
        baseAlpha: 0.46 + Math.random() * 0.50,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.4 + Math.random() * 2.1,
        driftX: (Math.random() - 0.5) * 14,
        driftY: -8 - Math.random() * 12,
        colorIdx: i % 4
      });
    }

    var motes = [];
    for (var j = 0; j < moteCount; j++) {
      motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 2.6 + Math.random() * 3.8,
        baseAlpha: 0.28 + Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2,
        swayFreq: 0.7 + Math.random() * 0.8,
        swayAmp: 16 + Math.random() * 24,
        speedY: 16 + Math.random() * 20,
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
    var dpr = Math.min(global.devicePixelRatio || 1, 1.5);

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

  function drawAuroraWave(ctx, w, h, t, wave, isDark) {
    var centerY = wave.baseY * h;
    var ampPx = wave.amp * h;
    var bandPx = wave.thickness * h;
    var steps = w < 600 ? 16 : 24;
    var dx = w / steps;
    var bleed = 48;

    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var x = -bleed + (i / steps) * (w + bleed * 2);
      var nx = (x / w) * Math.PI * wave.freq;
      var yOffset = Math.sin(nx + t * wave.speed + wave.phase) * ampPx * 0.64
        + Math.cos(nx * 0.68 - t * wave.speed * 0.72 + wave.phase * 0.5) * ampPx * 0.36;
      pts.push([x, centerY + yOffset]);
    }

    var grad = ctx.createLinearGradient(0, 0, w, 0);
    for (var s = 0; s < wave.stops.length; s++) {
      grad.addColorStop(wave.stops[s][0], wave.stops[s][1]);
    }

    // Soft 2D-feathered vertical Aurora shimmer rays rising off the wave ridge
    var rayCols = w < 600 ? 9 : 14;
    var rayRadius = (w / rayCols) * 0.92;
    for (var r = 0; r < rayCols; r++) {
      var rx = (r + 0.5) * (w / rayCols);
      var rnx = (rx / w) * Math.PI * wave.freq;
      var ry = centerY
        + Math.sin(rnx + t * wave.speed + wave.phase) * ampPx * 0.64
        + Math.cos(rnx * 0.68 - t * wave.speed * 0.72 + wave.phase * 0.5) * ampPx * 0.36;
      var shimmer = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(r * 1.15 + t * 1.18 + wave.phase), 2);
      var stretchY = (bandPx * (0.55 + 0.25 * Math.sin(r * 0.9 - t * 0.75))) / Math.max(rayRadius, 1);
      var ryMid = ry - bandPx * 0.16;
      var rayAlpha = shimmer * (isDark ? 0.14 : 0.09) * wave.alpha;
      var rayGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rayRadius);
      rayGrad.addColorStop(0, 'rgba(' + wave.rayColor + ', ' + rayAlpha.toFixed(3) + ')');
      rayGrad.addColorStop(0.48, 'rgba(' + wave.rayColor + ', ' + (rayAlpha * 0.45).toFixed(3) + ')');
      rayGrad.addColorStop(1, 'rgba(' + wave.rayColor + ', 0)');

      ctx.save();
      ctx.translate(rx, ryMid);
      ctx.scale(1, Math.max(1.1, stretchY));
      ctx.globalAlpha = 1;
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rayRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Multi-pass Gaussian silk strokes: round lineCap guarantees zero sharp corners anywhere
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = grad;

    var passes = [
      { width: bandPx * 0.96, alpha: (isDark ? 0.14 : 0.13) * wave.alpha },
      { width: bandPx * 0.50, alpha: (isDark ? 0.22 : 0.18) * wave.alpha },
      { width: bandPx * 0.20, alpha: (isDark ? 0.30 : 0.22) * wave.alpha },
      { width: Math.max(3, h * 0.012), alpha: (isDark ? 0.34 : 0.24) * wave.alpha }
    ];

    traceSpinePath(ctx, pts);
    for (var p = 0; p < passes.length; p++) {
      ctx.globalAlpha = passes[p].alpha;
      ctx.lineWidth = passes[p].width;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    void dx;
  }

  function drawSparkleStar(ctx, x, y, radius, rgb, alpha) {
    var arm = radius * 3.4;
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

  function drawFrame(dtSeconds) {
    var ctx = state.ctx;
    if (!ctx) return;
    var w = state.width;
    var h = state.height;
    var pal = state.palette;

    ctx.clearRect(0, 0, w, h);

    // 1. Flowing Silk Aurora Waves & Vertical Light Curtains
    ctx.save();
    ctx.globalCompositeOperation = pal.isDark ? 'screen' : 'source-over';
    for (var i = 0; i < pal.waves.length; i++) {
      drawAuroraWave(ctx, w, h, state.simTime, pal.waves[i], pal.isDark);
    }
    ctx.restore();

    // 2. Twinkling Starfield & 4-Point Diamond Sparkle Stars
    var colors = pal.starColors;
    var alphaScale = pal.particleAlphaScale;

    for (var s = 0; s < state.stars.length; s++) {
      var st = state.stars[s];
      if (!state.reducedMotion && dtSeconds > 0) {
        st.x += st.driftX * dtSeconds;
        st.y += st.driftY * dtSeconds;
        if (st.y < -12) {
          st.y = h + 10;
          st.x = Math.random() * w;
        }
        if (st.x < -12) st.x = w + 10;
        else if (st.x > w + 12) st.x = -10;
      }

      var twinkle = 0.40 + 0.60 * Math.sin(state.simTime * st.twinkleSpeed + st.phase);
      var edgeFade = Math.min(1, (st.y + 12) / (h * 0.10), (h - st.y + 12) / (h * 0.10));
      var alpha = Math.max(0.10, st.baseAlpha * twinkle * Math.max(0, edgeFade) * alphaScale);
      var rgb = colors[st.colorIdx % colors.length];

      // Ambient glow halo
      var haloGrad = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, st.r * 3.4);
      haloGrad.addColorStop(0, 'rgba(' + rgb + ', ' + (alpha * 0.42).toFixed(3) + ')');
      haloGrad.addColorStop(1, 'rgba(' + rgb + ', 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r * 3.4, 0, Math.PI * 2);
      ctx.fill();

      if (st.sparkle) {
        drawSparkleStar(ctx, st.x, st.y, st.r, pal.isDark ? rgb : '255, 255, 255', Math.min(0.96, alpha * 1.15));
      } else {
        ctx.fillStyle = 'rgba(' + rgb + ', ' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Soft Drifting Luminous Bokeh Stardust Motes
    for (var m = 0; m < state.motes.length; m++) {
      var mt = state.motes[m];
      if (!state.reducedMotion && dtSeconds > 0) {
        mt.y -= mt.speedY * dtSeconds;
        mt.x += Math.sin(state.simTime * mt.swayFreq + mt.phase) * mt.swayAmp * dtSeconds;
        if (mt.y < -16) {
          mt.y = h + 16;
          mt.x = Math.random() * w;
        }
      }

      var mFade = Math.min(1, (mt.y + 18) / (h * 0.12), (h - mt.y + 18) / (h * 0.12));
      var mAlpha = mt.baseAlpha * Math.max(0, mFade) * alphaScale;
      if (mAlpha <= 0.015) continue;

      var mRgb = colors[mt.colorIdx % colors.length];
      var mGrad = ctx.createRadialGradient(mt.x, mt.y, 0, mt.x, mt.y, mt.r * 3.6);
      mGrad.addColorStop(0, 'rgba(' + mRgb + ', ' + (mAlpha * 0.96).toFixed(3) + ')');
      mGrad.addColorStop(0.45, 'rgba(' + mRgb + ', ' + (mAlpha * 0.42).toFixed(3) + ')');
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

    if (state.lastFrameTime && (now - state.lastFrameTime) < 31) {
      return;
    }
    var dt = state.lastFrameTime ? Math.min(0.08, (now - state.lastFrameTime) / 1000) : 0.032;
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
    if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
