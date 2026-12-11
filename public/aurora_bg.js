/**
 * STOKE FITNESS APP — THEME-MATCHED AURORA & STARFIELD AMBIENT ENGINE
 * - Adapts automatically to Light (#248A3D / #34C759 / #21865B / #F2F2F7) and
 *   Dark (#237547 / #D9FF72 / #30D158 / #7041B5 / #000000) Stoke themes.
 * - Combines GPU-composited radial gradient waves (transform3d) with a
 *   battery-friendly capped-DPR (~30fps) HTML5 Canvas aurora ribbon + particle/star field.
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
      { baseY: 0.24, amp: 0.065, freq: 1.75, speed: 0.22, thickness: 0.28, c1: 'rgba(35, 117, 71, 0.26)', c2: 'rgba(48, 209, 88, 0.14)', c3: 'rgba(217, 255, 114, 0.00)' },
      { baseY: 0.42, amp: 0.055, freq: 2.25, speed: -0.17, thickness: 0.24, c1: 'rgba(217, 255, 114, 0.11)', c2: 'rgba(33, 134, 91, 0.16)', c3: 'rgba(35, 117, 71, 0.00)' },
      { baseY: 0.72, amp: 0.05, freq: 1.45, speed: 0.14, thickness: 0.26, c1: 'rgba(112, 65, 181, 0.17)', c2: 'rgba(35, 117, 71, 0.12)', c3: 'rgba(0, 0, 0, 0.00)' }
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
      { baseY: 0.20, amp: 0.055, freq: 1.65, speed: 0.19, thickness: 0.26, c1: 'rgba(36, 138, 61, 0.12)', c2: 'rgba(52, 199, 89, 0.09)', c3: 'rgba(242, 242, 247, 0.00)' },
      { baseY: 0.44, amp: 0.045, freq: 2.1, speed: -0.15, thickness: 0.22, c1: 'rgba(33, 134, 91, 0.10)', c2: 'rgba(0, 122, 255, 0.055)', c3: 'rgba(242, 242, 247, 0.00)' },
      { baseY: 0.76, amp: 0.045, freq: 1.4, speed: 0.13, thickness: 0.24, c1: 'rgba(175, 82, 222, 0.065)', c2: 'rgba(52, 199, 89, 0.075)', c3: 'rgba(242, 242, 247, 0.00)' }
    ],
    starColors: [
      '36, 138, 61',
      '33, 134, 91',
      '52, 199, 89',
      '0, 122, 255'
    ],
    particleAlphaScale: 0.62
  };

  var CSS_TEXT = [
    'body::before, body::after {',
    '  display: none !important;',
    '  content: none !important;',
    '}',
    '#stoke-aurora-root {',
    '  position: fixed;',
    '  inset: 0;',
    '  z-index: 0;',
    '  pointer-events: none;',
    '  overflow: hidden;',
    '  background: var(--bg-app);',
    '  contain: strict;',
    '}',
    '#stoke-aurora-canvas {',
    '  position: absolute;',
    '  inset: 0;',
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
    '  left: -14vw;',
    '  width: clamp(320px, 68vw, 760px);',
    '  height: clamp(320px, 68vw, 760px);',
    '  background: radial-gradient(circle at 42% 42%, rgba(35, 117, 71, 0.34) 0%, rgba(48, 209, 88, 0.14) 36%, transparent 70%);',
    '  animation: stokeAuroraDriftA 22s ease-in-out infinite alternate;',
    '}',
    '.stoke-aurora-orb-2 {',
    '  top: 22vh;',
    '  right: -18vw;',
    '  width: clamp(300px, 62vw, 720px);',
    '  height: clamp(300px, 62vw, 720px);',
    '  background: radial-gradient(circle at 52% 48%, rgba(217, 255, 114, 0.16) 0%, rgba(33, 134, 91, 0.14) 38%, transparent 72%);',
    '  animation: stokeAuroraDriftB 28s ease-in-out infinite alternate;',
    '}',
    '.stoke-aurora-orb-3 {',
    '  bottom: -20vh;',
    '  left: 12vw;',
    '  width: clamp(320px, 70vw, 780px);',
    '  height: clamp(320px, 70vw, 780px);',
    '  background: radial-gradient(circle at 50% 50%, rgba(112, 65, 181, 0.22) 0%, rgba(35, 117, 71, 0.12) 42%, transparent 72%);',
    '  animation: stokeAuroraDriftC 26s ease-in-out infinite alternate;',
    '}',
    'html[data-theme="light"] .stoke-aurora-orb-1 {',
    '  background: radial-gradient(circle at 42% 42%, rgba(36, 138, 61, 0.17) 0%, rgba(52, 199, 89, 0.09) 42%, transparent 72%);',
    '}',
    'html[data-theme="light"] .stoke-aurora-orb-2 {',
    '  background: radial-gradient(circle at 52% 48%, rgba(52, 199, 89, 0.14) 0%, rgba(0, 122, 255, 0.06) 44%, transparent 72%);',
    '}',
    'html[data-theme="light"] .stoke-aurora-orb-3 {',
    '  background: radial-gradient(circle at 50% 50%, rgba(175, 82, 222, 0.085) 0%, rgba(36, 138, 61, 0.08) 44%, transparent 72%);',
    '}',
    '@keyframes stokeAuroraDriftA {',
    '  0%   { transform: translate3d(0, 0, 0) scale(1); }',
    '  50%  { transform: translate3d(7vw, 6vh, 0) scale(1.08); }',
    '  100% { transform: translate3d(13vw, 11vh, 0) scale(1.15); }',
    '}',
    '@keyframes stokeAuroraDriftB {',
    '  0%   { transform: translate3d(0, 0, 0) scale(1.04); }',
    '  50%  { transform: translate3d(-8vw, 5vh, 0) scale(0.96); }',
    '  100% { transform: translate3d(-14vw, -6vh, 0) scale(1.12); }',
    '}',
    '@keyframes stokeAuroraDriftC {',
    '  0%   { transform: translate3d(0, 0, 0) scale(1); }',
    '  50%  { transform: translate3d(-6vw, -7vh, 0) scale(1.10); }',
    '  100% { transform: translate3d(8vw, -12vh, 0) scale(1.04); }',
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
    if (doc.getElementById(STYLE_ID)) return;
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
    var starCount = isCompact ? 22 : 38;
    var moteCount = isCompact ? 12 : 22;

    var stars = [];
    for (var i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h * 0.88,
        r: 0.65 + Math.random() * 1.45,
        baseAlpha: 0.22 + Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.7 + Math.random() * 1.3,
        driftX: (Math.random() - 0.5) * 4.5,
        driftY: -2.0 - Math.random() * 4.0,
        colorIdx: i % 4
      });
    }

    var motes = [];
    for (var j = 0; j < moteCount; j++) {
      motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.8 + Math.random() * 2.8,
        baseAlpha: 0.14 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        swayFreq: 0.4 + Math.random() * 0.6,
        swayAmp: 8 + Math.random() * 16,
        speedY: 7 + Math.random() * 11,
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
    if (state.reducedMotion) {
      drawFrame(0);
    }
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
      var offset = Math.sin(nx + t * wave.speed) * ampPx * 0.68
        + Math.cos(nx * 0.62 - t * wave.speed * 0.72) * ampPx * 0.32;
      var spread = bandHalf * (0.78 + 0.22 * Math.sin(nx * 0.5 + t * 0.25));
      var ty = centerY + offset - spread;
      var by = centerY + offset + spread;
      if (ty < minY) minY = ty;
      if (by > maxY) maxY = by;
      topPts.push([x, ty]);
      botPts.push([x, by]);
    }

    var grad = ctx.createLinearGradient(0, minY, 0, maxY);
    grad.addColorStop(0, wave.c3);
    grad.addColorStop(0.28, wave.c2);
    grad.addColorStop(0.5, wave.c1);
    grad.addColorStop(0.72, wave.c2);
    grad.addColorStop(1, wave.c3);

    ctx.beginPath();
    ctx.moveTo(topPts[0][0], topPts[0][1]);
    for (var a = 1; a < topPts.length; a++) {
      var prev = topPts[a - 1];
      var curr = topPts[a];
      var mx = (prev[0] + curr[0]) * 0.5;
      var my = (prev[1] + curr[1]) * 0.5;
      ctx.quadraticCurveTo(prev[0], prev[1], mx, my);
    }
    var lastTop = topPts[topPts.length - 1];
    ctx.lineTo(lastTop[0], lastTop[1]);

    var lastBot = botPts[botPts.length - 1];
    ctx.lineTo(lastBot[0], lastBot[1]);
    for (var b = botPts.length - 2; b >= 0; b--) {
      var prevB = botPts[b + 1];
      var currB = botPts[b];
      var mxb = (prevB[0] + currB[0]) * 0.5;
      var myb = (prevB[1] + currB[1]) * 0.5;
      ctx.quadraticCurveTo(prevB[0], prevB[1], mxb, myb);
    }
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }

  function drawFrame(dtSeconds) {
    var ctx = state.ctx;
    if (!ctx) return;
    var w = state.width;
    var h = state.height;
    var pal = state.palette;

    ctx.clearRect(0, 0, w, h);

    // 1. Subtle screen blending on dark theme; clean normal alpha on light theme
    ctx.save();
    ctx.globalCompositeOperation = pal.isDark ? 'screen' : 'source-over';
    for (var i = 0; i < pal.waves.length; i++) {
      drawAuroraRibbon(ctx, w, h, state.simTime, pal.waves[i]);
    }
    ctx.restore();

    // 2. Twinkling stars & light dust
    var colors = pal.starColors;
    var alphaScale = pal.particleAlphaScale;

    for (var s = 0; s < state.stars.length; s++) {
      var st = state.stars[s];
      if (!state.reducedMotion && dtSeconds > 0) {
        st.x += st.driftX * dtSeconds;
        st.y += st.driftY * dtSeconds;
        if (st.y < -8) {
          st.y = h + 6;
          st.x = Math.random() * w;
        }
        if (st.x < -8) st.x = w + 6;
        else if (st.x > w + 8) st.x = -6;
      }

      var twinkle = 0.55 + 0.45 * Math.sin(state.simTime * st.twinkleSpeed + st.phase);
      var edgeFade = Math.min(1, st.y / (h * 0.08), (h - st.y) / (h * 0.12));
      var alpha = Math.max(0.04, st.baseAlpha * twinkle * Math.max(0, edgeFade) * alphaScale);
      var rgb = colors[st.colorIdx % colors.length];

      // Subtle glow halo on larger stars
      if (st.r > 1.3) {
        ctx.fillStyle = 'rgba(' + rgb + ', ' + (alpha * 0.24).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r * 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(' + rgb + ', ' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Soft floating ambient bokeh motes
    for (var m = 0; m < state.motes.length; m++) {
      var mt = state.motes[m];
      if (!state.reducedMotion && dtSeconds > 0) {
        mt.y -= mt.speedY * dtSeconds;
        mt.x += Math.sin(state.simTime * mt.swayFreq + mt.phase) * mt.swayAmp * dtSeconds;
        if (mt.y < -12) {
          mt.y = h + 12;
          mt.x = Math.random() * w;
        }
      }

      var mFade = Math.min(1, mt.y / (h * 0.15), (h - mt.y) / (h * 0.15));
      var mAlpha = mt.baseAlpha * Math.max(0, mFade) * alphaScale;
      if (mAlpha <= 0.01) continue;

      var mRgb = colors[mt.colorIdx % colors.length];
      var mGrad = ctx.createRadialGradient(mt.x, mt.y, 0, mt.x, mt.y, mt.r * 3.2);
      mGrad.addColorStop(0, 'rgba(' + mRgb + ', ' + (mAlpha * 0.9).toFixed(3) + ')');
      mGrad.addColorStop(0.45, 'rgba(' + mRgb + ', ' + (mAlpha * 0.35).toFixed(3) + ')');
      mGrad.addColorStop(1, 'rgba(' + mRgb + ', 0)');

      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(mt.x, mt.y, mt.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function tick(now) {
    if (state.paused || state.reducedMotion) {
      state.rafId = null;
      return;
    }
    state.rafId = global.requestAnimationFrame(tick);

    // Throttle smoothly to ~30fps to save mobile battery & GPU cycles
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
    if (state.reducedMotion || state.paused) {
      drawFrame(0);
    }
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
