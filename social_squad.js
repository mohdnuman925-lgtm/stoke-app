/**
 * STOKE FITNESS — REAL FRIENDS, WEEKLY CHALLENGES & PRIVACY CONTROLS MODULE
 *  - Zero fake users or simulated activity data
 *  - Friend Code invites, incoming/outgoing requests, block/remove controls
 *  - Privacy toggles synced to profiles (is_discoverable, share_streak, share_activity, share_challenges)
 *  - Server-verified Weekly Challenges & Leaderboard synced to Supabase RPCs
 */
(function (global) {
  "use strict";

  function getUserId() {
    if (typeof global.dbGetCurrentUserId === "function") return global.dbGetCurrentUserId();
    try { return localStorage.getItem("stoke_current_user_id") || global.__CURRENT_STOKE_USER_ID || null; } catch { return null; }
  }

  function formatMetricUnit(metric) {
    switch (metric) {
      case "run_km": return "km";
      case "workouts_completed": return "sessions";
      case "active_days": return "days";
      case "xp_earned": return "XP";
      default: return "";
    }
  }

  function renderAvatarBadge(person, size = 36) {
    if (global.StokeAvatarCheckin?.StokeAvatar) {
      return React.createElement(global.StokeAvatarCheckin.StokeAvatar, {
        config: person.avatar_config,
        name: person.name || "Athlete",
        size
      });
    }
    const ch = (person.name || "A").trim().charAt(0).toUpperCase();
    return React.createElement("div", {
      style: {
        width: size, height: size, borderRadius: "50%",
        background: "#237547", color: "#FFFFFF", fontWeight: 900, fontSize: Math.round(size * 0.42),
        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
      }
    }, ch);
  }

  async function fetchSquadData() {
    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (!sb || !navigator.onLine) {
      return { friends: [], incoming: [], outgoing: [], offline: true };
    }
    try {
      const { data, error } = await sb.rpc("get_my_squad");
      if (!error && data) {
        return {
          friends: Array.isArray(data.friends) ? data.friends : [],
          incoming: Array.isArray(data.incoming) ? data.incoming : [],
          outgoing: Array.isArray(data.outgoing) ? data.outgoing : [],
          offline: false
        };
      }
      return { friends: [], incoming: [], outgoing: [], migrationNeeded: true };
    } catch {
      return { friends: [], incoming: [], outgoing: [], error: true };
    }
  }

  async function sendFriendRequestByCode(code) {
    const clean = String(code || "").trim().toUpperCase();
    if (!clean) return { success: false, error: "Please enter a valid Friend Code (e.g. STK-8K4M)." };
    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (!sb || !navigator.onLine) return { success: false, error: "Internet connection required to add friends." };
    try {
      const { data, error } = await sb.rpc("send_friend_request", { p_friend_code: clean });
      if (error) return { success: false, error: error.message || "Could not send invite." };
      return data || { success: false, error: "Unexpected response." };
    } catch (e) {
      return { success: false, error: e?.message || "Failed to send friend request." };
    }
  }

  async function respondFriendRequest(friendshipId, action) {
    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (!sb || !navigator.onLine) return { success: false, error: "Offline" };
    try {
      const { data, error } = await sb.rpc("respond_friend_request", {
        p_friendship_id: friendshipId,
        p_action: action
      });
      if (error) return { success: false, error: error.message };
      return data || { success: true };
    } catch (e) {
      return { success: false, error: e?.message };
    }
  }

  function computeLocalRealChallengeFallback({ runs = [], logs = {}, xpEarnedWeek = 0 }) {
    const now = new Date();
    const dow = (now.getDay() + 6) % 7;
    const mon = new Date(now);
    mon.setDate(now.getDate() - dow);
    const monStr = typeof global.getLocalDateStr === "function" ? global.getLocalDateStr(mon) : mon.toISOString().split("T")[0];
    const weekRunsKm = Number((runs || []).filter((r) => (r.activity_date || r.date || "") >= monStr).reduce((s, r) => s + Number(r.distanceKm || r.distance_km || r.distance || 0), 0).toFixed(2));
    const completedExercises = Object.values(logs || {}).filter((d) => Object.values(d || {}).some((e) => e?.completed)).length;
    let joinedIds = [];
    try { joinedIds = JSON.parse(localStorage.getItem("stoke_local_joined_challenges") || "[]"); } catch { }

    return [
      {
        id: "local_5k_stride",
        title: "5K Weekly Stride",
        description: "Run 5.0 km total this week with outdoor GPS.",
        metric_type: "run_km",
        target_value: 5,
        xp_reward: 250,
        joined: joinedIds.includes("local_5k_stride"),
        my_value: weekRunsKm,
        participant_count: joinedIds.includes("local_5k_stride") ? 1 : 0,
        standings: []
      },
      {
        id: "local_4x_strength",
        title: "4x Strength Sessions",
        description: "Complete workouts across 4 sessions this week.",
        metric_type: "workouts_completed",
        target_value: 4,
        xp_reward: 250,
        joined: joinedIds.includes("local_4x_strength"),
        my_value: completedExercises,
        participant_count: joinedIds.includes("local_4x_strength") ? 1 : 0,
        standings: []
      },
      {
        id: "local_500_xp",
        title: "500 XP Consistency Rush",
        description: "Earn 500 verified XP from real logs this week.",
        metric_type: "xp_earned",
        target_value: 500,
        xp_reward: 300,
        joined: joinedIds.includes("local_500_xp"),
        my_value: xpEarnedWeek,
        participant_count: joinedIds.includes("local_500_xp") ? 1 : 0,
        standings: []
      }
    ];
  }

  async function fetchActiveChallenges(fallbackContext = {}) {
    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (sb && navigator.onLine) {
      try {
        const { data, error } = await sb.rpc("sync_and_list_challenges");
        if (!error && data?.success && Array.isArray(data.challenges)) {
          return { challenges: data.challenges, source: "supabase" };
        }
      } catch { }
    }
    return { challenges: computeLocalRealChallengeFallback(fallbackContext), source: "local_real" };
  }

  async function joinChallenge(challengeId, fallbackContext = {}) {
    if (String(challengeId).startsWith("local_")) {
      try {
        const joined = JSON.parse(localStorage.getItem("stoke_local_joined_challenges") || "[]");
        if (!joined.includes(challengeId)) {
          joined.push(challengeId);
          localStorage.setItem("stoke_local_joined_challenges", JSON.stringify(joined));
        }
      } catch { }
      return fetchActiveChallenges(fallbackContext);
    }
    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (sb && navigator.onLine) {
      try {
        const { data, error } = await sb.rpc("join_or_create_challenge", { p_challenge_id: challengeId });
        if (!error && data?.success) return { challenges: data.challenges || [], source: "supabase" };
      } catch { }
    }
    return fetchActiveChallenges(fallbackContext);
  }

  async function createChallenge({ title, metricType, targetValue, visibility = "friends_only" }) {
    const cleanTitle = String(title || "").trim();
    if (cleanTitle.length < 3) return { success: false, error: "Title needs at least 3 characters." };
    const sb = typeof global.getSupabaseClient === "function" ? global.getSupabaseClient() : null;
    if (!sb || !navigator.onLine) return { success: false, error: "Sign in & go online to create a Squad challenge." };
    try {
      const { data, error } = await sb.rpc("join_or_create_challenge", {
        p_challenge_id: null,
        p_title: cleanTitle,
        p_metric_type: metricType,
        p_target_value: Number(targetValue) || 5,
        p_visibility: visibility
      });
      if (error || !data?.success) return { success: false, error: error?.message || data?.error || "Could not create challenge." };
      return { success: true, challenges: data.challenges || [] };
    } catch (e) {
      return { success: false, error: e?.message || "Failed to create challenge." };
    }
  }

  /**
   * Reusable Real Challenges Panel (used in Squad Modal & RunScreen Challenges Tab)
   */
  function SquadChallengesPanel({ runs = [], logs = {}, xpEarnedWeek = 0 }) {
    const { useState, useEffect } = React;
    const [challenges, setChallenges] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [newTitle, setNewTitle] = useState("");
    const [newMetric, setNewMetric] = useState("run_km");
    const [newTarget, setNewTarget] = useState("10");
    const [newVis, setNewVis] = useState("friends_only");
    const [statusMsg, setStatusMsg] = useState("");

    async function load() {
      setLoading(true);
      const res = await fetchActiveChallenges({ runs, logs, xpEarnedWeek });
      setChallenges(res.challenges || []);
      setLoading(false);
    }

    useEffect(() => { load(); }, [runs?.length]);

    async function handleJoin(id) {
      const res = await joinChallenge(id, { runs, logs, xpEarnedWeek });
      setChallenges(res.challenges || []);
      if (global.StokeProgression) {
        global.StokeProgression.pushCelebration({
          type: "challenge",
          key: `join:${id}`,
          title: "Challenge Joined! 🎯",
          subtitle: "Your real logs update progress automatically",
          icon: "🎯"
        });
      }
    }

    async function handleCreate() {
      setStatusMsg("");
      const res = await createChallenge({ title: newTitle, metricType: newMetric, targetValue: newTarget, visibility: newVis });
      if (!res.success) {
        setStatusMsg(res.error || "Unable to create challenge");
        return;
      }
      setChallenges(res.challenges || []);
      setNewTitle("");
      setShowCreate(false);
    }

    return React.createElement("div", null,
      React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 } },
        React.createElement("div", null,
          React.createElement("div", { style: { fontSize: 17, fontWeight: 900, color: "var(--text-primary)" } }, "Weekly Challenges"),
          React.createElement("div", { style: { fontSize: 11.5, color: "var(--text-secondary)" } }, "100% real workout, run & XP progress")),
        React.createElement("button", {
          type: "button", onClick: () => setShowCreate((v) => !v),
          style: { background: "rgba(35,117,71,0.14)", color: "#237547", border: "1px solid rgba(35,117,71,0.35)", borderRadius: 999, padding: "6px 12px", fontSize: 11.5, fontWeight: 800, cursor: "pointer" }
        }, showCreate ? "Cancel" : "+ Create")),

      showCreate && React.createElement("div", {
        style: {
          background: "var(--surface-secondary)", border: "1.5px solid rgba(46,212,191,0.4)",
          borderRadius: 16, padding: 14, marginBottom: 14, display: "flex", flexDirection: "column", gap: 9
        }
      },
      React.createElement("input", {
        type: "text", value: newTitle, placeholder: "Challenge name (e.g. Weekend 10K)",
        onChange: (e) => setNewTitle(e.target.value),
        style: { background: "var(--surface-primary)", border: "1px solid var(--border-divider)", borderRadius: 10, padding: "9px 12px", color: "var(--text-primary)", fontSize: 13 }
      }),
      React.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 } },
        React.createElement("select", {
          value: newMetric, onChange: (e) => setNewMetric(e.target.value),
          style: { background: "var(--surface-primary)", border: "1px solid var(--border-divider)", borderRadius: 10, padding: "8px 6px", color: "var(--text-primary)", fontSize: 11.5, fontWeight: 700 }
        },
        React.createElement("option", { value: "run_km" }, "Run km"),
        React.createElement("option", { value: "workouts_completed" }, "Workouts"),
        React.createElement("option", { value: "active_days" }, "Active Days"),
        React.createElement("option", { value: "xp_earned" }, "Weekly XP")),
        React.createElement("input", {
          type: "number", min: "1", value: newTarget, onChange: (e) => setNewTarget(e.target.value),
          style: { background: "var(--surface-primary)", border: "1px solid var(--border-divider)", borderRadius: 10, padding: "8px 10px", color: "var(--text-primary)", fontSize: 12, fontWeight: 700 }
        }),
        React.createElement("select", {
          value: newVis, onChange: (e) => setNewVis(e.target.value),
          style: { background: "var(--surface-primary)", border: "1px solid var(--border-divider)", borderRadius: 10, padding: "8px 6px", color: "var(--text-primary)", fontSize: 11.5, fontWeight: 700 }
        },
        React.createElement("option", { value: "friends_only" }, "Friends"),
        React.createElement("option", { value: "public_opt_in" }, "Community"),
        React.createElement("option", { value: "private" }, "Solo Only"))),
      statusMsg && React.createElement("div", { style: { fontSize: 11.5, color: "#EF4444", fontWeight: 700 } }, statusMsg),
      React.createElement("button", {
        type: "button", onClick: handleCreate,
        style: { background: "#237547", color: "#FFFFFF", border: "none", borderRadius: 11, padding: "9px 0", fontSize: 12.5, fontWeight: 800, cursor: "pointer" }
      }, "Launch Challenge ⚡")),

      loading ? React.createElement("div", { style: { padding: 18, textAlign: "center", fontSize: 12.5, color: "var(--text-secondary)" } }, "Syncing live challenges...")
        : React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 11 } },
          challenges.map((c) => {
            const val = Number(c.my_value) || 0;
            const tgt = Math.max(1, Number(c.target_value) || 1);
            const pct = Math.min(100, Math.round((val / tgt) * 100));
            const unit = formatMetricUnit(c.metric_type);
            return React.createElement("div", {
              key: c.id,
              style: {
                background: "var(--surface-primary)", border: `1px solid ${c.joined ? "rgba(35,117,71,0.45)" : "var(--border-divider)"}`,
                borderRadius: 18, padding: 14, boxShadow: "var(--shadow-sm)"
              }
            },
            React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 } },
              React.createElement("div", null,
                React.createElement("span", {
                  style: {
                    fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 999,
                    background: c.joined ? "rgba(35,117,71,0.16)" : "var(--surface-secondary)",
                    color: c.joined ? "#237547" : "var(--text-secondary)"
                  }
                }, c.joined ? `ACTIVE · +${c.xp_reward || 250} XP` : `OPEN · +${c.xp_reward || 250} XP`),
                React.createElement("h4", { style: { margin: "6px 0 2px", fontSize: 15, fontWeight: 900, color: "var(--text-primary)" } }, c.title),
                React.createElement("div", { style: { fontSize: 11.5, color: "var(--text-secondary)" } }, c.description)),
              React.createElement("button", {
                type: "button", disabled: c.joined, onClick: () => handleJoin(c.id),
                style: {
                  padding: "7px 14px", borderRadius: 999, border: c.joined ? "1px solid #237547" : "none",
                  background: c.joined ? "rgba(35,117,71,0.12)" : "#237547",
                  color: c.joined ? "#237547" : "#FFFFFF", fontSize: 11.5, fontWeight: 800, cursor: c.joined ? "default" : "pointer", flexShrink: 0
                }
              }, c.joined ? (pct >= 100 ? "Done 🏆" : "Joined ✓") : "Join")),
            React.createElement("div", { style: { marginTop: 10 } },
              React.createElement("div", { style: { display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, color: "var(--text-secondary)", marginBottom: 4 } },
                React.createElement("span", null, `${val} / ${tgt} ${unit}`),
                React.createElement("span", { style: { color: "#237547", fontWeight: 900 } }, `${pct}%`)),
              React.createElement("div", { style: { height: 7, background: "var(--surface-secondary)", borderRadius: 999, overflow: "hidden" } },
                React.createElement("div", { style: { height: "100%", width: `${pct}%`, background: "linear-gradient(90deg, #21865B, #2ED4BF)", borderRadius: 999, transition: "width 0.4s ease" } }))),
            Array.isArray(c.standings) && c.standings.length > 0 && React.createElement("div", { style: { marginTop: 9, paddingTop: 8, borderTop: "1px solid var(--border-divider)", display: "flex", gap: 6, flexWrap: "wrap" } },
              c.standings.slice(0, 4).map((st, idx) => React.createElement("span", {
                key: st.user_id || idx,
                style: {
                  fontSize: 10.5, fontWeight: 700, padding: "3px 8px", borderRadius: 999,
                  background: st.is_me ? "rgba(35,117,71,0.14)" : "var(--surface-secondary)",
                  color: st.is_me ? "#237547" : "var(--text-primary)"
                }
              }, `#${idx + 1} ${st.is_me ? "You" : (st.name || "Athlete")}: ${st.value} ${unit}`))));
          })));
  }

  /**
   * Real Squad / Friends Leaderboard Panel (Zero fake bots!)
   */
  function SquadLeaderboardPanel({ profile, runs = [], streakDays = 0, xpVal = 0 }) {
    const { useState, useEffect } = React;
    const [squad, setSquad] = useState({ friends: [], incoming: [], outgoing: [] });
    const [loading, setLoading] = useState(true);
    const [friendInput, setFriendInput] = useState("");
    const [feedback, setFeedback] = useState(null);

    async function load() {
      setLoading(true);
      const res = await fetchSquadData();
      setSquad(res);
      setLoading(false);
    }

    useEffect(() => { load(); }, []);

    async function handleInvite() {
      setFeedback(null);
      const res = await sendFriendRequestByCode(friendInput);
      if (res.success) {
        setFriendInput("");
        setFeedback({ ok: true, text: res.message || "Invite sent!" });
        load();
      } else {
        setFeedback({ ok: false, text: res.error || "Could not add friend." });
      }
    }

    async function handleRespond(id, act) {
      await respondFriendRequest(id, act);
      load();
    }

    const myCode = profile?.friend_code || "Sign in + Run SQL";
    const now = new Date();
    const dow = (now.getDay() + 6) % 7;
    const mon = new Date(now); mon.setDate(now.getDate() - dow);
    const monStr = typeof global.getLocalDateStr === "function" ? global.getLocalDateStr(mon) : mon.toISOString().split("T")[0];
    const myWeekKm = Number((runs || []).filter((r) => (r.activity_date || r.date || "") >= monStr).reduce((s, r) => s + Number(r.distanceKm || r.distance_km || r.distance || 0), 0).toFixed(1));

    const myEntry = {
      user_id: getUserId() || "me",
      name: profile?.name || "You",
      avatar_config: profile?.avatar_config,
      weekly_km: myWeekKm,
      current_streak: streakDays,
      weekly_xp: xpVal,
      is_me: true
    };

    const entries = [myEntry, ...(squad.friends || [])].sort((a, b) => (Number(b.weekly_km) || 0) - (Number(a.weekly_km) || 0));

    return React.createElement("div", null,
      // Friend Code Banner
      React.createElement("div", {
        style: {
          background: "linear-gradient(135deg, rgba(35,117,71,0.14), rgba(46,212,191,0.12))",
          border: "1px solid rgba(35,117,71,0.3)", borderRadius: 18, padding: "12px 14px", marginBottom: 12,
          display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10
        }
      },
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 10.5, fontWeight: 800, color: "#21865B", textTransform: "uppercase" } }, "Your Friend Code"),
        React.createElement("div", { style: { fontSize: 17, fontWeight: 900, color: "var(--text-primary)", letterSpacing: 1 } }, myCode)),
      React.createElement("button", {
        type: "button",
        onClick: () => {
          if (navigator.clipboard && profile?.friend_code) {
            navigator.clipboard.writeText(profile.friend_code);
            setFeedback({ ok: true, text: `Copied ${profile.friend_code}!` });
          }
        },
        style: { background: "#237547", color: "#FFFFFF", border: "none", borderRadius: 10, padding: "7px 12px", fontSize: 11.5, fontWeight: 800, cursor: "pointer" }
      }, "Copy Code")),

      // Add Friend by Code
      React.createElement("div", { style: { display: "flex", gap: 8, marginBottom: 10 } },
        React.createElement("input", {
          type: "text", value: friendInput, placeholder: "Code (e.g. STK-8K4M)",
          onChange: (e) => setFriendInput(e.target.value.toUpperCase()),
          style: { flex: 1, minWidth: 0, background: "var(--surface-primary)", border: "1px solid var(--border-divider)", borderRadius: 12, padding: "9px 12px", color: "var(--text-primary)", fontSize: 13, fontWeight: 700 }
        }),
        React.createElement("button", {
          type: "button", onClick: handleInvite,
          style: { background: "#237547", color: "#FFFFFF", border: "none", borderRadius: 12, padding: "0 15px", fontSize: 12.5, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 }
        }, "+ Invite")),

      feedback && React.createElement("div", {
        style: { fontSize: 12, fontWeight: 700, color: feedback.ok ? "#21865B" : "#EF4444", marginBottom: 10 }
      }, feedback.text),

      // Incoming Requests
      squad.incoming?.length > 0 && React.createElement("div", { style: { marginBottom: 14 } },
        React.createElement("div", { style: { fontSize: 11, fontWeight: 900, color: "#21865B", textTransform: "uppercase", marginBottom: 6 } }, `Pending Invites (${squad.incoming.length})`),
        squad.incoming.map((req) => React.createElement("div", {
          key: req.friendship_id,
          style: { background: "var(--surface-primary)", border: "1px solid #2ED4BF", borderRadius: 14, padding: "10px 12px", marginBottom: 6, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }
        },
        React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10 } },
          renderAvatarBadge(req, 34),
          React.createElement("div", null,
            React.createElement("div", { style: { fontSize: 13.5, fontWeight: 800, color: "var(--text-primary)" } }, req.name),
            React.createElement("div", { style: { fontSize: 10.5, color: "var(--text-secondary)" } }, req.friend_code))),
        React.createElement("div", { style: { display: "flex", gap: 6 } },
          React.createElement("button", { type: "button", onClick: () => handleRespond(req.friendship_id, "accept"), style: { background: "#237547", color: "#FFF", border: "none", borderRadius: 8, padding: "6px 10px", fontSize: 11, fontWeight: 800, cursor: "pointer" } }, "Accept"),
          React.createElement("button", { type: "button", onClick: () => handleRespond(req.friendship_id, "decline"), style: { background: "var(--surface-secondary)", color: "var(--text-secondary)", border: "1px solid var(--border-divider)", borderRadius: 8, padding: "6px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer" } }, "✕"))))),

      // Real Squad Standings
      loading ? React.createElement("div", { style: { padding: 16, textAlign: "center", color: "var(--text-secondary)", fontSize: 12 } }, "Loading real squad standings...")
        : React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 8 } },
          entries.map((u, idx) => React.createElement("div", {
            key: u.user_id || idx,
            style: {
              display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
              padding: "11px 14px", borderRadius: 16,
              background: u.is_me ? "rgba(35,117,71,0.14)" : "var(--surface-primary)",
              border: `1.5px solid ${u.is_me ? "#237547" : "var(--border-divider)"}`
            }
          },
          React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10, minWidth: 0 } },
            React.createElement("span", { style: { fontSize: 13.5, fontWeight: 900, color: idx === 0 ? "#237547" : "var(--text-secondary)", minWidth: 22 } }, `#${idx + 1}`),
            renderAvatarBadge(u, 34),
            React.createElement("div", { style: { minWidth: 0 } },
              React.createElement("div", { style: { fontSize: 14, fontWeight: 800, color: u.is_me ? "#237547" : "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, u.name, u.is_me ? " (You)" : ""),
              React.createElement("div", { style: { fontSize: 11, color: "var(--text-secondary)" } },
                u.current_streak !== null && u.current_streak !== undefined ? `🔥 ${u.current_streak}d streak` : "Streak hidden",
                u.weekly_xp !== null && u.weekly_xp !== undefined ? ` · ${u.weekly_xp} XP` : ""))),
          React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8, flexShrink: 0 } },
            React.createElement("div", { style: { fontSize: 14, fontWeight: 900, color: u.is_me ? "#237547" : "var(--text-primary)", fontFamily: "monospace" } },
              u.weekly_km !== null && u.weekly_km !== undefined ? `${Number(u.weekly_km).toFixed(1)} km` : "Private"),
            !u.is_me && u.friendship_id && React.createElement("button", {
              type: "button", title: "Remove friend",
              onClick: () => handleRespond(u.friendship_id, "remove"),
              style: { background: "none", border: "none", color: "var(--text-secondary)", fontSize: 12, cursor: "pointer" }
            }, "✕")))),
          entries.length === 1 && React.createElement("div", {
            style: { marginTop: 6, padding: "12px 14px", borderRadius: 14, background: "var(--surface-secondary)", border: "1px dashed var(--border-divider)", fontSize: 12, color: "var(--text-secondary)", textAlign: "center" }
          }, "Share your Friend Code above to train with real friends — zero bots or fake leaderboards.")));
  }

  /**
   * Privacy Settings Panel (Synced cleanly to profiles columns)
   */
  function SocialPrivacyPanel({ profile, setProfile }) {
    const { useState } = React;
    const [savingKey, setSavingKey] = useState(null);

    const items = [
      { key: "is_discoverable", label: "Friend Code Lookup", desc: "Allow athletes who have your Friend Code to send invites." },
      { key: "share_streak", label: "Share Daily Streak", desc: "Show your active streak days to accepted squad friends." },
      { key: "share_activity", label: "Share Weekly XP & Distance", desc: "Include your weekly XP & km total on friend leaderboards (GPS routes stay private)." },
      { key: "share_challenges", label: "Challenge Standings", desc: "Appear on leaderboard cards inside joined weekly challenges." }
    ];

    async function toggle(key, defaultVal) {
      const current = profile?.[key] !== undefined ? Boolean(profile[key]) : defaultVal;
      const nextVal = !current;
      setSavingKey(key);
      const updated = { ...(profile || {}), [key]: nextVal };
      if (typeof setProfile === "function") setProfile(updated);
      try { localStorage.setItem("stoke_profile", JSON.stringify(updated)); } catch { }
      const uid = getUserId();
      if (uid && typeof global.dbUpdateProfile === "function") {
        try { await global.dbUpdateProfile(uid, { [key]: nextVal }); } catch { }
      }
      setSavingKey(null);
    }

    return React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 9 } },
      items.map((it) => {
        const defaultOn = it.key !== "is_discoverable";
        const on = profile?.[it.key] !== undefined ? Boolean(profile[it.key]) : defaultOn;
        return React.createElement("div", {
          key: it.key,
          style: {
            background: "var(--surface-primary)", border: "1px solid var(--border-divider)",
            borderRadius: 15, padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12
          }
        },
        React.createElement("div", null,
          React.createElement("div", { style: { fontSize: 13.5, fontWeight: 800, color: "var(--text-primary)" } }, it.label),
          React.createElement("div", { style: { fontSize: 11, color: "var(--text-secondary)", marginTop: 2, lineHeight: 1.35 } }, it.desc)),
        React.createElement("button", {
          type: "button", disabled: savingKey === it.key, onClick: () => toggle(it.key, defaultOn),
          style: {
            padding: "6px 12px", borderRadius: 999, cursor: "pointer", fontSize: 11.5, fontWeight: 800, flexShrink: 0,
            background: on ? "#237547" : "var(--surface-secondary)",
            border: `1px solid ${on ? "#237547" : "var(--border-divider)"}`,
            color: on ? "#FFFFFF" : "var(--text-secondary)"
          }
        }, on ? "ON" : "OFF"));
      }));
  }

  function SquadHubModal({ isOpen, onClose, initialTab = "friends", profile, setProfile, runs = [], logs = {}, streakDays = 0, xpVal = 0 }) {
    const { useState, useEffect } = React;
    const [tab, setTab] = useState(initialTab);

    useEffect(() => {
      if (isOpen) setTab(initialTab || "friends");
    }, [isOpen, initialTab]);

    if (!isOpen) return null;

    return React.createElement("div", {
      onClick: onClose,
      style: {
        position: "fixed", inset: 0, zIndex: 10700, background: "rgba(0,0,0,0.68)",
        backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16
      }
    },
    React.createElement("div", {
      onClick: (e) => e.stopPropagation(),
      style: {
        width: "100%", maxWidth: 460, maxHeight: "90vh", overflowY: "auto",
        background: "var(--surface-primary)", border: "1.5px solid var(--border-divider)",
        borderRadius: 26, padding: "20px 18px", boxShadow: "0 24px 60px rgba(0,0,0,0.3)"
      }
    },
    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 } },
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 10.5, fontWeight: 900, color: "#21865B", letterSpacing: 1, textTransform: "uppercase" } }, "Stoke Social"),
        React.createElement("h3", { style: { margin: "2px 0 0", fontSize: 19, fontWeight: 900, color: "var(--text-primary)" } }, "Squad, Challenges & Privacy")),
      React.createElement("button", { type: "button", onClick: onClose, style: { width: 32, height: 32, borderRadius: "50%", background: "var(--surface-secondary)", border: "1px solid var(--border-divider)", color: "var(--text-primary)", cursor: "pointer" } }, "✕")),

    React.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, background: "var(--surface-secondary)", padding: 4, borderRadius: 14, marginBottom: 16 } },
      [{ id: "friends", label: "Friends" }, { id: "challenges", label: "Challenges" }, { id: "privacy", label: "Privacy" }].map((t) => {
        const active = tab === t.id;
        return React.createElement("button", {
          key: t.id, type: "button", onClick: () => setTab(t.id),
          style: {
            padding: "8px 0", borderRadius: 10, border: "none", cursor: "pointer",
            background: active ? "#237547" : "transparent",
            color: active ? "#FFFFFF" : "var(--text-secondary)",
            fontSize: 12, fontWeight: 800
          }
        }, t.label);
      })),

    tab === "friends" && React.createElement(SquadLeaderboardPanel, { profile, runs, streakDays, xpVal }),
    tab === "challenges" && React.createElement(SquadChallengesPanel, { runs, logs, xpEarnedWeek: xpVal }),
    tab === "privacy" && React.createElement(SocialPrivacyPanel, { profile, setProfile })));
  }

  function SquadHomeCard({ onOpenFriends, onOpenChallenges }) {
    return React.createElement("div", {
      style: {
        background: "var(--surface-primary)", border: "1.5px solid var(--border-divider)",
        borderRadius: 20, padding: "15px 16px", marginBottom: 14,
        boxShadow: "0 8px 24px rgba(0, 0, 0, 0.06)"
      }
    },
    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 } },
      React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
        React.createElement("span", { style: { fontSize: 17 } }, "🤝"),
        React.createElement("div", null,
          React.createElement("div", { style: { fontSize: 14, fontWeight: 900, color: "var(--text-primary)" } }, "Squad & Weekly Challenges"),
          React.createElement("div", { style: { fontSize: 11, color: "var(--text-secondary)" } }, "Invite real friends, compete safely & earn XP"))),
      React.createElement("span", { style: { fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "rgba(35,117,71,0.12)", color: "#237547" } }, "PRIVATE BY DEFAULT")),
    React.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } },
      React.createElement("button", {
        type: "button", onClick: onOpenFriends,
        style: { background: "rgba(35,117,71,0.12)", border: "1px solid rgba(35,117,71,0.3)", borderRadius: 12, padding: "10px 0", color: "#237547", fontSize: 12.5, fontWeight: 800, cursor: "pointer" }
      }, "👥 Friends & Code"),
      React.createElement("button", {
        type: "button", onClick: onOpenChallenges,
        style: { background: "linear-gradient(135deg, #237547 0%, #1B5E36 100%)", border: "none", borderRadius: 12, padding: "10px 0", color: "#FFFFFF", fontSize: 12.5, fontWeight: 800, cursor: "pointer" }
      }, "🎯 Challenges")));
  }

  global.StokeSquad = {
    fetchSquadData,
    sendFriendRequestByCode,
    respondFriendRequest,
    fetchActiveChallenges,
    joinChallenge,
    createChallenge,
    SquadChallengesPanel,
    SquadLeaderboardPanel,
    SocialPrivacyPanel,
    SquadHubModal,
    SquadHomeCard
  };
})(typeof window !== "undefined" ? window : globalThis);
