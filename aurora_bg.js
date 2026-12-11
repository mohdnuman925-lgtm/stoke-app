/**
 * STOKE FITNESS APP — THEME-MATCHED AURORA & STARFIELD AMBIENT ENGINE
 * - Adapts automatically to Light (#248A3D / #34C759 / #21865B / #EAF6EE) and
 *   Dark (#237547 / #D9FF72 / #30D158 / #7041B5 / #000000) Stoke themes.
 * - Combines GPU-composited Aurora light curtains (transform3d) with a
 *   battery-friendly capped-DPR (~30fps) HTML5 Canvas wave + star/particle field.
 * - Respects prefers-reduced-motion and pauses automatically when hidden.
 */
(function (global) {
  'use strict';

  var ROOT_ID = 'stoke-aurora-root';
  var STYLE_ID = 'stoke-aurora-styles';
  var CANVAS_ID = 'stoke-aurora-canvas';

  var DARK_THEME = {
    isDark: true,
    waves: [
      { baseY: 0.22, amp: 0.095, freq: 1.65, speed: 0.36, thickness: 0.34, cEdge: 'rgba(35, 117, 71, 0)', cMid: 'rgba(35, 117, 71, 0.34)', cCore: 'rgba(48, 209, 88, 0.42)' },
      { baseY: 0.46, amp: 0.085, freq: 2.15, speed: -0.28, thickness: 0.30, cEdge: 'rgba(217, 255, 114, 0)', cMid: 'rgba(33, 134, 91, 0.28)', cCore: 'rgba(217, 255, 114, 0.22)' },
      { baseY: 0.74, amp: 0.080, freq: 1.45, speed: 0.24, thickness: 0.32, cEdge: 'rgba(112, 65, 181, 0)', cMid: 'rgba(112, 65, 181, 0.26)', cCore: 'rgba(48, 209, 88, 0.20)' }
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
      { baseY: 0.20, amp: 0.090, freq: 1.60, speed: 0.34, thickness: 0.34, cEdge: 'rgba(36, 138, 61, 0)', cMid: 'rgba(36, 138, 61, 0.19)', cCore: 'rgba(52, 199, 89, 0.28)' },
      { baseY: 0.48, amp: 0.080, freq: 2.05, speed: -0.26, thickness: 0.30, cEdge: 'rgba(33, 134, 91, 0)', cMid: 'rgba(33, 134, 91, 0.16)', cCore: 'rgba(16, 185, 129, 0.22)' },
      { baseY: 0.76, amp: 0.075, freq: 1.38, speed: 0.22, thickness: 0.30, cEdge: 'rgba(0, 122, 255, 0)', cMid: 'rgba(0, 122, 255, 0.11)', cCore: 'rgba(175, 82, 222, 0.14)' }
    ],
    starColors: [
      '36, 138, 61',
      '13, 148, 136',
      '255, 255, 255',
      '0, 122, 255'
    ],
    particleAlphaScale: 0.92
  };

  var CSS_TEXT = [
    'html[data-theme="light"] {',
    '  --surface-primary: rgba(255, 255, 255, 0.78);',
    '  --glass-bg: rgba(255, 255, 255, 0.76);',
    '}',
    'html[data-theme="dark"] {',
    '  --surface-primary: rgba(20, 24, 22, 0.70);',
    '  --glass-bg: rgba(20, 24, 22, 0.70);',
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
    '  background: linear-gradient(155deg, #DCF3E5 0%, #EEF4FA 48%, #DFF4EC 100%);',
    '}',
    'html[data-theme="dark"] #stoke-aurora-root {',
    '  background: radial-gradient(ellipse at 50% -10%, #0B2D1E 0%, #04110B 48%, #000000 100%);',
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
    /* Sweeping Aurora Ribbon 1 — Emerald / Mint */
    '.stoke-aurora-orb-1 {',
    '  top: -20vh;',
    '  left: -20vw;',
    '  width: clamp(360px, 85vw, 960px);',
    '  height: clamp(280px, 58vh, 640px);',
    '  background: radial-gradient(ellipse at 45% 45%, rgba(36, 138, 61, 0.36) 0%, rgba(52, 199, 89, 0.22) 40%, transparent 72%);',
    '  animation: stokeAuroraDriftA 16s ease-in-out infinite alternate;',
    '}',
    /* Sweeping Aurora Ribbon 2 — Jade / Volt / Sky */
    '.stoke-aurora-orb-2 {',
    '  top: 16vh;',
    '  right: -22vw;',
    '  width: clamp(340px, 82vw, 920px);',
    '  height: clamp(280px, 56vh, 620px);',
    '  background: radial-gradient(ellipse at 52% 48%, rgba(52, 199, 89, 0.30) 0%, rgba(0, 122, 255, 0.15) 44%, transparent 74%);',
    '  animation: stokeAuroraDriftB 20s ease-in-out infinite alternate;',
    '}',
    /* Sweeping Aurora Ribbon 3 — Bottom Ambient Glow */
    '.stoke-aurora-orb-3 {',
    '  bottom: -22vh;',
    '  left: -6vw;',
    '  width: clamp(360px, 88vw, 960px);',
    '  height: clamp(280px, 56vh, 620px);',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(175, 82, 222, 0.16) 0%, rgba(33, 134, 91, 0.22) 42%, transparent 74%);',
    '  animation: stokeAuroraDriftC 22s ease-in-out infinite alternate;',
    '}',
    'html[data-theme="dark"] .stoke-aurora-orb-1 {',
    '  background: radial-gradient(ellipse at 45% 45%, rgba(35, 117, 71, 0.58) 0%, rgba(48, 209, 88, 0.28) 40%, transparent 72%);',
    '}',
    'html[data-theme="dark"] .stoke-aurora-orb-2 {',
    '  background: radial-gradient(ellipse at 52% 48%, rgba(217, 255, 114, 0.26) 0%, rgba(33, 134, 91, 0.30) 42%, transparent 74%);',
    '}',
    'html[data-theme="dark"] .stoke-aurora-orb-3 {',
    '  background: radial-gradient(ellipse at 50% 50%, rgba(112, 65, 181, 0.34) 0%, rgba(35, 117, 71, 0.22) 44%, transparent 74%);',
    '}',
    '@keyframes stokeAuroraDriftA {',
    '  0%   { transform: translate3d(-4vw, -3vh, 0) rotate(-8deg) scale(1); }',
    '  50%  { transform: translate3d(10vw, 7vh, 0) rotate(6deg) scale(1.10); }',
    '  100% { transform: translate3d(20vw, 13vh, 0) rotate(14deg) scale(1.18); }',
    '}',
    '@keyframes stokeAuroraDriftB {',
    '  0%   { transform: translate3d(4vw, 0, 0) rotate(8deg) scale(1.06); }',
    '  50%  { transform: translate3d(-12vw, 8vh, 0) rotate(-6deg) scale(0.98); }',
    '  100% { transform: translate3d(-22vw, -7vh, 0) rotate(-14deg) scale(1.14); }',
    '}',
    '@keyframes stokeAuroraDriftC {',
    '  0%   { transform: translate3d(0, 0, 0) rotate(4deg) scale(1); }',
    '  50%  { transform: translate3d(-9vw, -9vh, 0) rotate(-5deg) scale(1.12); }',
    '  100% { transform: translate3d(12vw, -16vh, 0) rotate(8deg) scale(1.06); }',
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
    simTime: 0,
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
    var starCount = isCompact ? 28 : 48;
    var moteCount = isCompact ? 16 : 28;

    var stars = [];
    for (var i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.0 + Math.random() * 1.9,
        sparkle: i % 5 === 0,
        baseAlpha: 0.36 + Math.random() * 0.54,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.0 + Math.random() * 1.8,
        driftX: (Math.random() - 0.5) * 8,
        driftY: -5 - Math.random() * 8,
        colorIdx: i % 4
      });
    }

    var motes = [];
    for (var j = 0; j < moteCount; j++) {
      motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 2.2 + Math.random() * 3.2,
        baseAlpha: 0.22 + Math.random() * 0.26,
        phase: Math.random() * Math.PI * 2,
        swayFreq: 0.5 + Math.random() * 0.7,
        swayAmp: 12 + Math.random() * 20,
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

  function drawAuroraRibbon(ctx, w, h, t, wave) {
    var centerY = wave.baseY * h;
    var ampPx = wave.amp * h;
    var bandHalf = wave.thickness * h * 0.5;
    var steps = w < 600 ? 12 : 18;
    var dx = w / steps;

    var topPts = [];
    var botPts = [];
    var minY = h;
    var maxY = 0;

    for (var i = 0; i <= steps; i++) {
      var x = i * dx;
      var nx = (x / w) * Math.PI * wave.freq;
      var offset = Math.sin(nx + t * wave.speed) * ampPx * 0.66
        + Math.cos(nx * 0.62 - t * wave.speed * 0.75) * ampPx * 0.34;
      var spread = bandHalf * (0.72 + 0.28 * Math.sin(nx * 0.55 + t * 0.35));
      var ty = centerY + offset - spread;
      var by = centerY + offset + spread;
      if (ty < minY) minY = ty;
      if (by > maxY) maxY = by;
      topPts.push([x, ty]);
      botPts.push([x, by]);
    }

    var grad = ctx.createLinearGradient(0, minY, 0, maxY);
    grad.addColorStop(0, wave.cEdge);
    grad.addColorStop(0.28, wave.cMid);
    grad.addColorStop(0.5, wave.cCore);
    grad.addColorStop(0.72, wave.cMid);
    grad.addColorStop(1, wave.cEdge);

    ctx.beginPath();
    ctx.moveTo(topPts[0][0], topPts[0][1]);
    for (var a = 1; a < topPts.length; a++) {
      var prev = topPts[a - 1];
      var curr = topPts[a];
      ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + curr[0]) * 0.5, (prev[1] + curr[1]) * 0.5);
    }
    var lastTop = topPts[topPts.length - 1];
    ctx.lineTo(lastTop[0], lastTop[1]);

    var lastBot = botPts[botPts.length - 1];
    ctx.lineTo(lastBot[0], lastBot[1]);
    for (var b = botPts.length - 2; b >= 0; b--) {
      var prevB = botPts[b + 1];
      var currB = botPts[b];
      ctx.quadraticCurveTo(prevB[0], prevB[1], (prevB[0] + currB[0]) * 0.5, (prevB[1] + currB[1]) * 0.5);
    }
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }

  function drawSparkleStar(ctx, x, y, radius, rgb, alpha) {
    var arm = radius * 3.1;
    var core = radius * 0.65;
    ctx.fillStyle = 'rgba(' + rgb + ', ' + alpha.toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(x, y - arm);
    ctx.quadraticCurveTo(x + core * 0.4, y - core * 0.4, x + arm, y);
    ctx.quadraticCurveTo(x + core * 0.4, y + core * 0.4, x, y + arm);
    ctx.quadraticCurveTo(x - core * 0.4, y + core * 0.4, x - arm, y);
    ctx.quadraticCurveTo(x - core * 0.4, y - core * 0.4, x, y - arm);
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

    // 1. Flowing Aurora Light Waves
    ctx.save();
    ctx.globalCompositeOperation = pal.isDark ? 'screen' : 'source-over';
    for (var i = 0; i < pal.waves.length; i++) {
      drawAuroraRibbon(ctx, w, h, state.simTime, pal.waves[i]);
    }
    ctx.restore();

    // 2. Twinkling Starfield & 4-Point Sparkle Stars
    var colors = pal.starColors;
    var alphaScale = pal.particleAlphaScale;

    for (var s = 0; s < state.stars.length; s++) {
      var st = state.stars[s];
      if (!state.reducedMotion && dtSeconds > 0) {
        st.x += st.driftX * dtSeconds;
        st.y += st.driftY * dtSeconds;
        if (st.y < -10) {
          st.y = h + 8;
          st.x = Math.random() * w;
        }
        if (st.x < -10) st.x = w + 8;
        else if (st.x > w + 10) st.x = -8;
      }

      var twinkle = 0.48 + 0.52 * Math.sin(state.simTime * st.twinkleSpeed + st.phase);
      var edgeFade = Math.min(1, (st.y + 12) / (h * 0.12), (h - st.y + 12) / (h * 0.12));
      var alpha = Math.max(0.08, st.baseAlpha * twinkle * Math.max(0, edgeFade) * alphaScale);
      var rgb = colors[st.colorIdx % colors.length];

      // Ambient halo
      ctx.fillStyle = 'rgba(' + rgb + ', ' + (alpha * 0.25).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r * 2.6, 0, Math.PI * 2);
      ctx.fill();

      if (st.sparkle) {
        drawSparkleStar(ctx, st.x, st.y, st.r, rgb, Math.min(0.95, alpha * 1.1));
      } else {
        ctx.fillStyle = 'rgba(' + rgb + ', ' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Soft Drifting Luminous Bokeh Motes
    for (var m = 0; m < state.motes.length; m++) {
      var mt = state.motes[m];
      if (!state.reducedMotion && dtSeconds > 0) {
        mt.y -= mt.speedY * dtSeconds;
        mt.x += Math.sin(state.simTime * mt.swayFreq + mt.phase) * mt.swayAmp * dtSeconds;
        if (mt.y < -14) {
          mt.y = h + 14;
          mt.x = Math.random() * w;
        }
      }

      var mFade = Math.min(1, (mt.y + 16) / (h * 0.14), (h - mt.y + 16) / (h * 0.14));
      var mAlpha = mt.baseAlpha * Math.max(0, mFade) * alphaScale;
      if (mAlpha <= 0.015) continue;

      var mRgb = colors[mt.colorIdx % colors.length];
      var mGrad = ctx.createRadialGradient(mt.x, mt.y, 0, mt.x, mt.y, mt.r * 3.4);
      mGrad.addColorStop(0, 'rgba(' + mRgb + ', ' + (mAlpha * 0.95).toFixed(3) + ')');
      mGrad.addColorStop(0.45, 'rgba(' + mRgb + ', ' + (mAlpha * 0.38).toFixed(3) + ')');
      mGrad.addColorStop(1, 'rgba(' + mRgb + ', 0)');

      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(mt.x, mt.y, mt.r * 3.4, 0, Math.PI * 2);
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
