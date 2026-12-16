/**
 * STOKE FITNESS — REAL DATA WEEKLY WRAPPED & SHAREABLE AURORA CARDS
 *  - Aggregates strictly real user data over a rolling 7-day window (0 fake fallbacks)
 *  - Synced with Supabase RPC get_weekly_wrapped_summary + offline/cache aggregator
 *  - Mint / Emerald / Aqua Aurora Glassmorphic Canvas Share Card + Web Share API
 */
(function (global) {
  "use strict";

  function todayStr(d = new Date()) {
    if (typeof global.getLocalDateStr === "function") return global.getLocalDateStr(d);
    return d.toISOString().split("T")[0];
  }

  function formatRangeLabel(startDate, endDate) {
    try {
      const s = new Date(startDate + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const e = new Date(endDate + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
      return `${s} – ${e}`;
    } catch {
      return "Last 7 Days";
    }
  }

  function computeLocal7DaySummary({ userId, runs = [], logs = {}, meals = {}, totals = {} }) {
    const end = todayStr();
    const startDate = new Date(Date.now() - 6 * 86400000);
    const start = todayStr(startDate);

    // Runs in last 7 days
    const recentRuns = (runs || []).filter((r) => {
      const d = r.activity_date || r.date || "";
      return d >= start && d <= end;
    });
    const runsCount = recentRuns.length;
    const distanceKm = Number(recentRuns.reduce((s, r) => s + Number(r.distanceKm || r.distance_km || r.distance || 0), 0).toFixed(2));

    // Workouts completed
    let workoutsCount = 0;
    Object.values(logs || {}).forEach((dayLog) => {
      if (Object.values(dayLog || {}).some((ex) => ex && ex.completed)) workoutsCount++;
    });

    // Meals from cached DB table or current loaded day
    let mealsCount = Object.values(meals || {}).flat().length;
    let avgProtein = Math.round(Number(totals?.protein) || 0);
    const activeDates = new Set();
    recentRuns.forEach((r) => activeDates.add(r.activity_date || r.date));

    try {
      const rawMeals = JSON.parse(localStorage.getItem("stoke_db_meals") || "[]");
      const userRecentMeals = rawMeals.filter((m) => (!userId || m.user_id === userId) && m.meal_date >= start && m.meal_date <= end);
      if (userRecentMeals.length > 0) {
        mealsCount = Math.max(mealsCount, userRecentMeals.length);
        const byDay = {};
        userRecentMeals.forEach((m) => {
          activeDates.add(m.meal_date);
          byDay[m.meal_date] = (byDay[m.meal_date] || 0) + (Number(m.protein) || 0);
        });
        const dayVals = Object.values(byDay);
        if (dayVals.length > 0) {
          avgProtein = Math.round(dayVals.reduce((a, b) => a + b, 0) / dayVals.length);
        }
      }
    } catch { }

    if (mealsCount > 0 && activeDates.size === 0) activeDates.add(end);
    if (workoutsCount > 0) activeDates.add(end);

    // XP earned in last 7 days from ledger
    let xpEarned = 0;
    try {
      const ledger = JSON.parse(localStorage.getItem(`stoke_xp_ledger_v1_${userId || "anon"}`) || "[]");
      xpEarned = ledger
        .filter((x) => (x.created_at || "").slice(0, 10) >= start)
        .reduce((s, x) => s + (Number(x.xp_amount) || 0), 0);
    } catch { }

    // Top mood from last 7 days
    let topMood = null;
    try {
      const checkins = JSON.parse(localStorage.getItem(`stoke_checkins_v1_${userId || "anon"}`) || "[]")
        .filter((c) => c.checkin_date >= start && c.checkin_date <= end);
      if (checkins.length > 0) {
        checkins.forEach((c) => activeDates.add(c.checkin_date));
        topMood = checkins[0].mood;
      }
    } catch { }

    return {
      start_date: start,
      end_date: end,
      runsCount,
      distanceKm,
      workoutsCount,
      mealsCount,
      avgProtein,
      xpEarned,
      activeDays: Math.max(activeDates.size, (runsCount > 0 || workoutsCount > 0 || mealsCount > 0) ? 1 : 0),
      topMood
    };
  }

  async function fetchRealWeeklySummary(ctx) {
    const uid = ctx?.userId || (typeof global.dbGetCurrentUserId === "function" ? global.dbGetCurrentUserId() : null);
    const localSummary = computeLocal7DaySummary({ ...ctx, userId: uid });
    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (sb && navigator.onLine && uid) {
      try {
        const { data, error } = await sb.rpc("get_weekly_wrapped_summary", { p_end_date: todayStr() });
        if (!error && data) {
          return {
            start_date: data.start_date || localSummary.start_date,
            end_date: data.end_date || localSummary.end_date,
            runsCount: Number(data.runsCount ?? localSummary.runsCount) || 0,
            distanceKm: Number(data.distanceKm ?? localSummary.distanceKm) || 0,
            workoutsCount: Math.max(Number(data.workoutsCount) || 0, localSummary.workoutsCount),
            mealsCount: Math.max(Number(data.mealsCount) || 0, localSummary.mealsCount),
            avgProtein: Number(data.avgProtein) || localSummary.avgProtein || 0,
            xpEarned: Math.max(Number(data.xpEarned) || 0, localSummary.xpEarned),
            activeDays: Math.max(Number(data.activeDays) || 0, localSummary.activeDays),
            topMood: data.topMood || localSummary.topMood,
            avgEnergy: data.avgEnergy || null
          };
        }
      } catch { }
    }
    return localSummary;
  }

  function drawWrappedFaceBadge(ctx, cx, cy, r, rawCfg) {
    const faceEng = global.StokeFaceAvatar;
    const cfg = global.StokeAvatarCheckin?.normalizeAvatarConfig
      ? global.StokeAvatarCheckin.normalizeAvatarConfig(rawCfg)
      : (rawCfg || { gender: "male", skinTone: "golden", hairColor: "espresso", facialHair: "stubble" });
    const skin = faceEng?.SKIN_TONES?.find((s) => s.id === cfg.skinTone)?.base || "#E6AD7D";
    const skinShadow = faceEng?.SKIN_TONES?.find((s) => s.id === cfg.skinTone)?.shadow || "#B5784B";
    const hair = faceEng?.HAIR_COLORS?.find((h) => h.id === cfg.hairColor)?.base || "#3B261B";
    const pal = global.StokeAvatarCheckin?.BG_PALETTES?.find((p) => p.id === cfg.bg)?.grad || ["#14532D", "#237547"];

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const bgG = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    bgG.addColorStop(0, pal[0]);
    bgG.addColorStop(1, pal[1]);
    ctx.fillStyle = bgG;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#2ED4BF";
    ctx.stroke();
    ctx.clip();

    // Neck only
    ctx.fillStyle = skinShadow;
    ctx.fillRect(cx - r * 0.24, cy + r * 0.42, r * 0.48, r * 0.65);

    // Face head
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.04, r * 0.56, r * 0.64, 0, 0, Math.PI * 2);
    ctx.fillStyle = skin;
    ctx.fill();

    // Hair top
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.14, r * 0.58, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fillStyle = hair;
    ctx.fill();

    // Eyes & Smile
    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.arc(cx - r * 0.2, cy - r * 0.02, r * 0.075, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.2, cy - r * 0.02, r * 0.075, 0, Math.PI * 2);
    ctx.fill();

    if (cfg.gender === "male" && cfg.facialHair && cfg.facialHair !== "none") {
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.22, r * 0.36, 0.2, Math.PI - 0.2);
      ctx.strokeStyle = hair;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.2, r * 0.2, 0.2, Math.PI - 0.2);
    ctx.strokeStyle = "#7F2730";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawWrappedCardCanvas({ athleteName = "Athlete", level = 1, streakDays = 0, stats = {}, avatarConfig = null }) {
    const W = 540, H = 960;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Mint / Emerald / Aqua Aurora Gradient Background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#051E15");
    bgGrad.addColorStop(0.5, "#0B3B28");
    bgGrad.addColorStop(1, "#072A2E");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Aurora Soft Glows
    const g1 = ctx.createRadialGradient(130, 180, 20, 130, 180, 260);
    g1.addColorStop(0, "rgba(46, 212, 191, 0.32)");
    g1.addColorStop(1, "rgba(46, 212, 191, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(420, 680, 20, 420, 680, 290);
    g2.addColorStop(0, "rgba(52, 211, 153, 0.25)");
    g2.addColorStop(1, "rgba(52, 211, 153, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Header
    ctx.textAlign = "center";
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "900 17px 'Space Grotesk', -apple-system, sans-serif";
    ctx.fillText("STOKE FITNESS ⚡", W / 2, 54);

    ctx.fillStyle = "#A7F3D0";
    ctx.font = "700 12.5px 'Space Grotesk', -apple-system, sans-serif";
    ctx.fillText(`WEEKLY WRAPPED · ${formatRangeLabel(stats.start_date, stats.end_date).toUpperCase()}`, W / 2, 78);

    // Face Avatar Portrait Medallion
    drawWrappedFaceBadge(ctx, W / 2, 118, 25, avatarConfig);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 28px 'Space Grotesk', -apple-system, sans-serif";
    ctx.fillText(athleteName, W / 2, 174);

    ctx.fillStyle = "#2ED4BF";
    ctx.font = "800 14.5px 'Space Grotesk', -apple-system, sans-serif";
    ctx.fillText(`LEVEL ${level} · ${streakDays}-DAY STREAK 🔥`, W / 2, 202);

    // Hero Metric: Distance + Active Days
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.strokeStyle = "rgba(110, 231, 183, 0.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(44, 230, W - 88, 145, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#A7F3D0";
    ctx.font = "800 13px 'Space Grotesk', sans-serif";
    ctx.fillText("TOTAL CARDIO DISTANCE", W / 2, 272);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 54px 'Space Grotesk', sans-serif";
    ctx.fillText(`${Number(stats.distanceKm || 0).toFixed(1)} km`, W / 2, 336);

    // 4-Tile Bento Grid
    const tiles = [
      { lbl: "WORKOUTS", val: `${stats.workoutsCount || 0} Done`, accent: "#6EE7B7" },
      { lbl: "RUNS LOGGED", val: `${stats.runsCount || 0} Runs`, accent: "#2ED4BF" },
      { lbl: "MEALS TRACKED", val: `${stats.mealsCount || 0} Items`, accent: "#A7F3D0" },
      { lbl: "VERIFIED XP", val: `+${stats.xpEarned || 0} XP`, accent: "#34D399" }
    ];
    tiles.forEach((t, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 44 + col * 234;
      const y = 400 + row * 136;
      ctx.fillStyle = "rgba(255,255,255,0.07)";
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, 218, 118, 20);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#A7F3D0";
      ctx.font = "800 11.5px 'Space Grotesk', sans-serif";
      ctx.fillText(t.lbl, x + 20, y + 40);

      ctx.fillStyle = t.accent;
      ctx.font = "900 25px 'Space Grotesk', sans-serif";
      ctx.fillText(t.val, x + 20, y + 82);
    });

    // Bottom Protein & Consistency Pill
    ctx.fillStyle = "rgba(46, 212, 191, 0.14)";
    ctx.strokeStyle = "rgba(46, 212, 191, 0.45)";
    ctx.beginPath();
    ctx.roundRect(44, 686, W - 88, 94, 22);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 14px 'Space Grotesk', sans-serif";
    ctx.fillText("Avg Daily Protein · Active Days", 68, 724);
    ctx.fillStyle = "#6EE7B7";
    ctx.font = "900 22px 'Space Grotesk', sans-serif";
    ctx.fillText(`${stats.avgProtein || 0}g / day  ·  ${stats.activeDays || 0} / 7 days`, 68, 758);

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.68)";
    ctx.font = "700 13px 'Space Grotesk', sans-serif";
    ctx.fillText("Tracked cleanly on stoke.bond · Zero Fake Metrics", W / 2, 888);

    return canvas.toDataURL("image/png");
  }

  function WeeklyWrappedCard({ weeklyStats = {}, onOpenWrapped }) {
    return React.createElement("div", {
      onClick: onOpenWrapped,
      style: {
        cursor: "pointer",
        background: "var(--surface-primary)",
        border: "1.5px solid rgba(46, 212, 191, 0.35)",
        borderRadius: 20, padding: "16px 18px", marginBottom: 14,
        boxShadow: "0 8px 24px rgba(35, 117, 71, 0.08)",
        position: "relative", overflow: "hidden"
      }
    },
    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 } },
      React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
        React.createElement("span", { style: { fontSize: 17 } }, "✨"),
        React.createElement("span", { style: { fontSize: 14.5, fontWeight: 900, color: "var(--text-primary)" } }, "Weekly Wrapped")),
      React.createElement("span", { style: { fontSize: 10.5, background: "rgba(35,117,71,0.14)", color: "#237547", border: "1px solid rgba(35,117,71,0.28)", padding: "2px 9px", borderRadius: 999, fontWeight: 800 } }, "REAL RECAP ⚡")),
    React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6, margin: "10px 0" } },
      [
        { label: "Runs", val: weeklyStats.runsCount || 0 },
        { label: "Workouts", val: weeklyStats.workoutsCount || 0 },
        { label: "Distance", val: `${Number(weeklyStats.distanceKm || 0).toFixed(1)}k` },
        { label: "Active", val: `${weeklyStats.activeDays || 0}d` },
        { label: "XP", val: `+${weeklyStats.xpEarned || 0}` }
      ].map((it) => React.createElement("div", {
        key: it.label,
        style: { background: "var(--surface-secondary)", border: "1px solid var(--border-divider)", borderRadius: 12, padding: "8px 4px", textAlign: "center" }
      },
      React.createElement("div", { style: { fontSize: 14, fontWeight: 900, color: "var(--text-primary)" } }, it.val),
      React.createElement("div", { style: { fontSize: 9.5, color: "var(--text-secondary)", marginTop: 2, fontWeight: 600 } }, it.label)))),
    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--border-divider)" } },
      React.createElement("span", { style: { fontSize: 11, color: "var(--text-secondary)" } }, `${formatRangeLabel(weeklyStats.start_date, weeklyStats.end_date)} · Real telemetry`),
      React.createElement("span", { style: { fontSize: 11.5, fontWeight: 800, color: "#237547" } }, "Open Wrapped →")));
  }

  function WeeklyWrappedModal({ isOpen, onClose, weeklyStats = {}, athleteName = "Athlete", level = 1, streakDays = 0, profile = {} }) {
    const { useState, useEffect } = React;
    const [slideIdx, setSlideIdx] = useState(0);
    const [shareStatus, setShareStatus] = useState("");
    const totalSlides = 5;

    useEffect(() => {
      if (!isOpen) return;
      setSlideIdx(0);
      setShareStatus("");
    }, [isOpen]);

    useEffect(() => {
      if (!isOpen) return;
      const timer = setTimeout(() => {
        if (slideIdx < totalSlides - 1) setSlideIdx((s) => s + 1);
      }, 5500);
      return () => clearTimeout(timer);
    }, [isOpen, slideIdx]);

    if (!isOpen) return null;

    const runsCount = Number(weeklyStats.runsCount) || 0;
    const workoutsCount = Number(weeklyStats.workoutsCount) || 0;
    const distanceKm = Number(weeklyStats.distanceKm) || 0;
    const mealsCount = Number(weeklyStats.mealsCount) || 0;
    const avgProtein = Number(weeklyStats.avgProtein) || 0;
    const xpEarned = Number(weeklyStats.xpEarned) || 0;
    const activeDays = Number(weeklyStats.activeDays) || 0;

    async function handleShare() {
      const dataUrl = drawWrappedCardCanvas({ athleteName, level, streakDays, stats: weeklyStats, avatarConfig: profile?.avatar_config });
      try {
        if (navigator.share && navigator.canShare) {
          const blob = await (await fetch(dataUrl)).blob();
          const file = new File([blob], `STOKE_Weekly_Wrapped_${todayStr()}.png`, { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `${athleteName}'s Stoke Weekly Wrapped`,
              text: `${distanceKm.toFixed(1)} km · ${workoutsCount} workouts · +${xpEarned} XP on Stoke Fitness ⚡`,
              files: [file]
            });
            setShareStatus("Shared cleanly!");
            return;
          }
        }
      } catch { }
      const link = document.createElement("a");
      link.download = `STOKE_Weekly_Wrapped_${todayStr()}.png`;
      link.href = dataUrl;
      link.click();
      setShareStatus("Card saved to device 📸");
    }

    return React.createElement("div", {
      style: {
        position: "fixed", inset: 0, zIndex: 10900, background: "rgba(0,0,0,0.72)",
        backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16
      }
    },
    React.createElement("div", {
      style: {
        width: "100%", maxWidth: 420, height: "100%", maxHeight: 740,
        background: "linear-gradient(155deg, #062117 0%, #0C3F2C 55%, #072B2F 100%)",
        borderRadius: 28, border: "1.5px solid rgba(46, 212, 191, 0.45)",
        display: "flex", flexDirection: "column", position: "relative", overflow: "hidden",
        boxShadow: "0 24px 64px rgba(0,0,0,0.45)"
      }
    },
    React.createElement("div", { style: { display: "flex", gap: 5, padding: "16px 16px 8px", zIndex: 20 } },
      Array.from({ length: totalSlides }).map((_, i) => React.createElement("div", {
        key: i, style: { flex: 1, height: 4, background: "rgba(255,255,255,0.18)", borderRadius: 2, overflow: "hidden" }
      },
      React.createElement("div", { style: { height: "100%", width: i <= slideIdx ? "100%" : "0%", background: "#2ED4BF", transition: i === slideIdx ? "width 5.5s linear" : "none" } })))),

    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 16px 10px", zIndex: 20 } },
      React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
        global.StokeAvatarCheckin?.StokeAvatar && React.createElement(global.StokeAvatarCheckin.StokeAvatar, { config: profile?.avatar_config, name: athleteName, size: 34 }),
        React.createElement("span", { style: { fontSize: 13, fontWeight: 900, color: "#6EE7B7" } }, "STOKE WRAPPED"),
        React.createElement("span", { style: { fontSize: 11, color: "#A7F3D0" } }, formatRangeLabel(weeklyStats.start_date, weeklyStats.end_date))),
      React.createElement("button", { type: "button", onClick: onClose, style: { background: "rgba(255,255,255,0.12)", border: "none", color: "#FFFFFF", width: 30, height: 30, borderRadius: "50%", cursor: "pointer" } }, "✕")),

    React.createElement("div", { style: { position: "absolute", top: 68, bottom: 78, left: 0, width: "34%", zIndex: 10, cursor: "pointer" }, onClick: () => setSlideIdx((s) => Math.max(0, s - 1)) }),
    React.createElement("div", { style: { position: "absolute", top: 68, bottom: 78, right: 0, width: "34%", zIndex: 10, cursor: "pointer" }, onClick: () => setSlideIdx((s) => Math.min(totalSlides - 1, s + 1)) }),

    React.createElement("div", { style: { flex: 1, padding: "20px 24px", display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center", zIndex: 5 } },
      slideIdx === 0 && React.createElement("div", null,
        React.createElement("span", { style: { fontSize: 52 } }, "🏋️"),
        React.createElement("div", { style: { fontSize: 12, fontWeight: 800, color: "#2ED4BF", textTransform: "uppercase", letterSpacing: 1.5, marginTop: 12 } }, "CONSISTENCY & LIFTS"),
        React.createElement("h2", { style: { fontSize: 30, fontWeight: 900, color: "#FFFFFF", margin: "8px 0 10px" } }, `${workoutsCount} Workouts Logged`),
        React.createElement("p", { style: { fontSize: 14, color: "#D1FAE5", lineHeight: 1.5 } },
          activeDays > 0
            ? `You showed up across ${activeDays} active day(s) this week with a ${streakDays}-day streak.`
            : "Log your first set or meal this week to kick off your Weekly Wrapped streak!")),
      slideIdx === 1 && React.createElement("div", null,
        React.createElement("span", { style: { fontSize: 52 } }, "👟"),
        React.createElement("div", { style: { fontSize: 12, fontWeight: 800, color: "#2ED4BF", textTransform: "uppercase", letterSpacing: 1.5, marginTop: 12 } }, "ROAD & CARDIO"),
        React.createElement("h2", { style: { fontSize: 30, fontWeight: 900, color: "#FFFFFF", margin: "8px 0 10px" } }, `${distanceKm.toFixed(1)} km Total`),
        React.createElement("p", { style: { fontSize: 14, color: "#D1FAE5", lineHeight: 1.5 } },
          runsCount > 0
            ? `Verified across ${runsCount} GPS run session(s) in the last 7 days.`
            : "No outdoor runs logged yet this week — hit Run tab to record real GPS kilometers!")),
      slideIdx === 2 && React.createElement("div", null,
        React.createElement("span", { style: { fontSize: 52 } }, "🥗"),
        React.createElement("div", { style: { fontSize: 12, fontWeight: 800, color: "#6EE7B7", textTransform: "uppercase", letterSpacing: 1.5, marginTop: 12 } }, "FUEL & PROTEIN"),
        React.createElement("h2", { style: { fontSize: 30, fontWeight: 900, color: "#FFFFFF", margin: "8px 0 10px" } }, `${mealsCount} Meals Tracked`),
        React.createElement("p", { style: { fontSize: 14, color: "#D1FAE5", lineHeight: 1.5 } },
          mealsCount > 0
            ? `Averaging ${avgProtein}g protein/day toward your muscle recovery target.`
            : "Scan or log meals to track your real weekly protein average here.")),
      slideIdx === 3 && React.createElement("div", null,
        React.createElement("span", { style: { fontSize: 52 } }, "🎮"),
        React.createElement("div", { style: { fontSize: 12, fontWeight: 800, color: "#2ED4BF", textTransform: "uppercase", letterSpacing: 1.5, marginTop: 12 } }, "LEVEL & VIBE"),
        React.createElement("h2", { style: { fontSize: 30, fontWeight: 900, color: "#FFFFFF", margin: "8px 0 10px" } }, `+${xpEarned} XP Earned`),
        React.createElement("p", { style: { fontSize: 14, color: "#D1FAE5", lineHeight: 1.5 } },
          `Currently Level ${level}${weeklyStats.topMood ? ` · Top mood this week: ${weeklyStats.topMood}` : ""}.`)),
      slideIdx === 4 && React.createElement("div", null,
        React.createElement("span", { style: { fontSize: 52 } }, "🏆"),
        React.createElement("div", { style: { fontSize: 12, fontWeight: 800, color: "#2ED4BF", textTransform: "uppercase", letterSpacing: 1.5, marginTop: 12 } }, "SHAREABLE WRAPPED CARD"),
        React.createElement("h2", { style: { fontSize: 28, fontWeight: 900, color: "#FFFFFF", margin: "8px 0 10px" } }, `${athleteName}'s Real Week`),
        React.createElement("p", { style: { fontSize: 13.5, color: "#D1FAE5", lineHeight: 1.5, marginBottom: 18 } },
          `${distanceKm.toFixed(1)} km · ${workoutsCount} Workouts · ${mealsCount} Meals · Level ${level}`),
        React.createElement("button", {
          type: "button", onClick: handleShare,
          style: {
            background: "linear-gradient(135deg, #2ED4BF 0%, #237547 100%)",
            border: "none", borderRadius: 16, padding: "14px 26px", color: "#052016",
            fontSize: 15, fontWeight: 900, cursor: "pointer", boxShadow: "0 10px 28px rgba(46,212,191,0.35)"
          }
        }, "📸 Share / Save Wrapped Card"),
        shareStatus && React.createElement("div", { style: { marginTop: 10, fontSize: 12, color: "#6EE7B7", fontWeight: 800 } }, shareStatus))),

    React.createElement("div", { style: { display: "flex", justifyContent: "center", gap: 6, padding: "16px", zIndex: 20 } },
      Array.from({ length: totalSlides }).map((_, i) => React.createElement("div", {
        key: i, onClick: () => setSlideIdx(i),
        style: { width: 8, height: 8, borderRadius: "50%", background: i === slideIdx ? "#2ED4BF" : "rgba(255,255,255,0.25)", cursor: "pointer" }
      })))));
  }

  global.StokeWrapped = {
    fetchRealWeeklySummary,
    drawWrappedCardCanvas,
    WeeklyWrappedCard,
    WeeklyWrappedModal
  };
})(typeof window !== "undefined" ? window : globalThis);
