/* ============================================================
   RC Car Race Timer — all logic lives here.
   No dependencies. Runs are persisted in localStorage so the
   leaderboard survives page refreshes and browser restarts.
   ============================================================ */
(() => {
  "use strict";

  const STORAGE_KEY = "rcTimerRuns.v1";

  // ---------- DOM references ----------
  const $ = (id) => document.getElementById(id);

  const racerNameInput = $("racerName");
  const baseScoreInput = $("baseScore");
  const runCard = $("runCard");
  const liveBadge = $("liveBadge");
  const timerDisplay = $("timerDisplay");
  const liveScoreEl = $("liveScore");
  const chipsEl = $("adjustmentLog");

  const startBtn = $("startBtn");
  const stopBtn = $("stopBtn");
  const gateBtn = $("gateBtn");
  const godBtn = $("godBtn");
  const extraBtn = $("extraBtn");
  const undoBtn = $("undoBtn");

  const boardBody = $("leaderboardBody");
  const emptyStateEl = $("emptyState");
  const runCountEl = $("runCount");
  const clearBtn = $("clearBtn");
  const sortChips = Array.from(document.querySelectorAll(".sort-controls .btn-chip"));

  // ---------- Constants ----------
  const ADJUSTMENTS = {
    gate: { label: "Hit Gate", points: -5 },
    god: { label: "Hand of God", points: -10 },
    extra: { label: "Completed Extra Credit", points: +10 },
  };

  const MEDALS = ["🥇", "🥈", "🥉"];

  // ---------- State ----------
  let runs = loadRuns();   // finished run records
  let currentRun = null;   // active run while the timer is running
  let tickHandle = null;
  let sortMode = "time";   // "time" | "score" | "recent"

  // ---------- Persistence ----------
  function loadRuns() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.error("Could not read saved runs:", err);
      return [];
    }
  }

  function saveRuns() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
    } catch (err) {
      console.error("Could not save runs:", err);
      alert("Warning: could not save to this browser's storage — the leaderboard may be lost on refresh.");
    }
  }

  // ---------- Formatting helpers ----------
  function formatTime(ms) {
    ms = Math.max(0, Math.round(ms));
    const cs = Math.floor(ms / 10) % 100;
    const totalS = Math.floor(ms / 1000);
    const s = totalS % 60;
    const m = Math.floor(totalS / 60) % 60;
    const h = Math.floor(totalS / 3600);
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0
      ? `${h}:${pad(m)}:${pad(s)}.${pad(cs)}`
      : `${m}:${pad(s)}.${pad(cs)}`;
  }

  function formatDate(ts) {
    const d = new Date(ts);
    return (
      d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
      ", " +
      d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    );
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  // ---------- Run lifecycle ----------
  function startRun() {
    if (currentRun && currentRun.running) return;

    const name = racerNameInput.value.trim() || "Unnamed Racer";
    const parsedBase = parseInt(baseScoreInput.value, 10);

    currentRun = {
      id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      name,
      baseScore: Number.isFinite(parsedBase) ? parsedBase : 0,
      startedAt: Date.now(),
      running: true,
      adjustments: [],
    };

    chipsEl.innerHTML = "";
    updateRunUi();
    renderChips();
    updateLiveScore();

    // Time is always computed from real timestamps, so the recorded
    // time stays accurate even if the browser throttles this tab.
    tickHandle = setInterval(tick, 33);
    tick();
  }

  function tick() {
    if (!currentRun || !currentRun.running) return;
    timerDisplay.textContent = formatTime(Date.now() - currentRun.startedAt);
  }

  function stopAndRecord() {
    if (!currentRun || !currentRun.running) return;

    const timeMs = Date.now() - currentRun.startedAt;
    clearInterval(tickHandle);
    tickHandle = null;
    currentRun.running = false;

    timerDisplay.textContent = formatTime(timeMs);

    runs.push({
      id: currentRun.id,
      name: currentRun.name,
      baseScore: currentRun.baseScore,
      timeMs,
      gates: countOf("gate"),
      gods: countOf("god"),
      extras: countOf("extra"),
      points: netAdjustmentPoints(),
      score: currentRun.baseScore + netAdjustmentPoints(),
      recordedAt: Date.now(),
    });

    saveRuns();
    renderLeaderboard(true);
    resetForNextRacer();
  }

  function resetForNextRacer() {
    currentRun = null;
    racerNameInput.value = "";
    baseScoreInput.value = "";
    chipsEl.innerHTML = "";
    timerDisplay.textContent = "0:00.00";
    updateLiveScore(true);
    updateRunUi();
    racerNameInput.focus();
  }

  function countOf(type) {
    if (!currentRun) return 0;
    return currentRun.adjustments.filter((a) => a.type === type).length;
  }

  function netAdjustmentPoints() {
    if (!currentRun) return 0;
    return currentRun.adjustments.reduce((sum, a) => sum + a.points, 0);
  }

  // ---------- Penalties & bonuses ----------
  function applyAdjustment(type) {
    if (!currentRun || !currentRun.running) return;
    const def = ADJUSTMENTS[type];
    if (!def) return;
    currentRun.adjustments.push({ type, points: def.points });
    renderChips();
    updateLiveScore();
    updateRunUi(); // refreshes the Undo button state
  }

  function undoLastAdjustment() {
    if (!currentRun || !currentRun.running) return;
    currentRun.adjustments.pop();
    renderChips();
    updateLiveScore();
    updateRunUi();
  }

  function renderChips() {
    chipsEl.innerHTML = "";
    if (!currentRun) return;
    for (const adj of currentRun.adjustments) {
      const def = ADJUSTMENTS[adj.type];
      const li = document.createElement("li");
      li.className = "chip " + (adj.points < 0 ? "neg" : "pos");
      li.textContent = `${def.label} (${adj.points > 0 ? "+" : ""}${adj.points})`;
      chipsEl.appendChild(li);
    }
  }

  function updateLiveScore(reset) {
    if (reset || !currentRun) {
      liveScoreEl.textContent = "0";
      liveScoreEl.classList.remove("pos", "neg");
      return;
    }
    const total = currentRun.baseScore + netAdjustmentPoints();
    liveScoreEl.textContent = String(total);
    liveScoreEl.classList.toggle("pos", total > 0);
    liveScoreEl.classList.toggle("neg", total < 0);
  }

  // ---------- UI state ----------
  function updateRunUi() {
    const running = !!(currentRun && currentRun.running);
    startBtn.disabled = running;
    stopBtn.disabled = !running;
    gateBtn.disabled = !running;
    godBtn.disabled = !running;
    extraBtn.disabled = !running;
    undoBtn.disabled = !(running && currentRun.adjustments.length > 0);
    liveBadge.classList.toggle("visible", running);
    runCard.classList.toggle("running", running);
  }

  // ---------- Leaderboard ----------
  function sortedRuns() {
    const list = [...runs];
    if (sortMode === "time") {
      list.sort((a, b) => a.timeMs - b.timeMs || a.recordedAt - b.recordedAt);
    } else if (sortMode === "score") {
      list.sort((a, b) => b.score - a.score || a.timeMs - b.timeMs);
    } else {
      list.sort((a, b) => b.recordedAt - a.recordedAt);
    }
    return list;
  }

  function renderLeaderboard(highlightLatest) {
    const list = sortedRuns();
    boardBody.innerHTML = "";

    emptyStateEl.style.display = list.length ? "none" : "";
    runCountEl.textContent = list.length
      ? `${list.length} run${list.length === 1 ? "" : "s"} recorded`
      : "";

    const latestId = highlightLatest && runs.length ? runs[runs.length - 1].id : null;

    list.forEach((run, index) => {
      const tr = document.createElement("tr");
      if (run.id === latestId) tr.classList.add("row-new");

      const rank = MEDALS[index] || String(index + 1);
      tr.innerHTML = `
        <td class="rank">${rank}</td>
        <td>${escapeHtml(run.name)}</td>
        <td class="run-time">${formatTime(run.timeMs)}</td>
        <td>${run.gates}</td>
        <td>${run.gods}</td>
        <td>${run.extras}</td>
        <td><strong>${run.score}</strong></td>
        <td class="recorded">${formatDate(run.recordedAt)}</td>
        <td><button type="button" class="row-delete" data-id="${escapeHtml(run.id)}" title="Delete this run" aria-label="Delete run by ${escapeHtml(run.name)}">✕</button></td>`;

      boardBody.appendChild(tr);
    });
  }

  function deleteRun(id) {
    const index = runs.findIndex((r) => r.id === id);
    if (index === -1) return;
    const run = runs[index];
    if (!confirm(`Delete ${run.name}'s run (${formatTime(run.timeMs)}, score ${run.score})?`)) return;
    runs.splice(index, 1);
    saveRuns();
    renderLeaderboard(false);
  }

  function clearAllRuns() {
    if (!runs.length) return;
    if (!confirm(`Delete ALL ${runs.length} recorded runs? This cannot be undone.`)) return;
    runs = [];
    saveRuns();
    renderLeaderboard(false);
  }

  // ---------- Event wiring ----------
  startBtn.addEventListener("click", startRun);
  stopBtn.addEventListener("click", stopAndRecord);
  gateBtn.addEventListener("click", () => applyAdjustment("gate"));
  godBtn.addEventListener("click", () => applyAdjustment("god"));
  extraBtn.addEventListener("click", () => applyAdjustment("extra"));
  undoBtn.addEventListener("click", undoLastAdjustment);
  clearBtn.addEventListener("click", clearAllRuns);

  boardBody.addEventListener("click", (event) => {
    const btn = event.target.closest(".row-delete");
    if (btn) deleteRun(btn.dataset.id);
  });

  sortChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      sortMode = chip.dataset.sort;
      sortChips.forEach((c) => c.classList.toggle("active", c === chip));
      renderLeaderboard(false);
    });
  });

  // Pressing Enter in the name field starts the run (when idle).
  racerNameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (!(currentRun && currentRun.running)) startRun();
    }
  });

  // ---------- Init ----------
  updateRunUi();
  renderLeaderboard(false);
})();
