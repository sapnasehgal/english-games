/*
 * The Teaching Cove — shared game toolkit (no libraries, no tracking).
 *
 *   Cove.sound.play("good" | "try" | "flip" | "win" | "wave" | "tap")
 *   Cove.sound.bindButton(buttonElement)   // mute button; choice remembered on this device
 *   Cove.Score  — the shared points scale (same in every game, see CLAUDE.md)
 *   Cove.popPoints(element, "+10")         // small floating points label
 *
 * Progress is kept in this browser (localStorage) until student login (Supabase) is added.
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});

  /* ---------------- Sound ---------------- */
  const SOUND_KEY = "cove-sound";
  let ctx = null;

  function audio() {
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, start, length, { type = "sine", volume = 0.06, slideTo } = {}) {
    const c = audio();
    if (!c) return;
    const t = c.currentTime + start;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  function whoosh() {
    const c = audio();
    if (!c) return;
    const length = 0.9;
    const buffer = c.createBuffer(1, c.sampleRate * length, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(300, c.currentTime);
    filter.frequency.linearRampToValueAtTime(1400, c.currentTime + 0.35);
    filter.frequency.linearRampToValueAtTime(250, c.currentTime + length);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, c.currentTime + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + length);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start();
  }

  const SOUNDS = {
    tap:  () => tone(520, 0, 0.06, { type: "triangle", volume: 0.04 }),
    flip: () => tone(440, 0, 0.09, { type: "triangle", volume: 0.05, slideTo: 660 }),
    good: () => { tone(660, 0, 0.14); tone(990, 0.09, 0.22); },
    try:  () => tone(330, 0, 0.22, { type: "sine", volume: 0.05, slideTo: 260 }), // gentle, not a buzzer
    wave: () => whoosh(),
    win:  () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, { volume: 0.06 })),
  };

  const sound = {
    get on() { return localStorage.getItem(SOUND_KEY) !== "off"; },
    set on(value) { localStorage.setItem(SOUND_KEY, value ? "on" : "off"); },
    unlock() { audio(); },
    play(name) {
      if (!this.on || !SOUNDS[name]) return;
      try { SOUNDS[name](); } catch (e) { /* sound is optional */ }
    },
    bindButton(button) {
      const ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
      const ICON_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/></svg>';
      const render = () => {
        button.innerHTML = this.on ? ICON_ON : ICON_OFF;
        button.setAttribute("aria-label", this.on ? "Turn sound off" : "Turn sound on");
        button.title = this.on ? "Sound on" : "Sound off";
      };
      button.addEventListener("click", () => {
        this.on = !this.on;
        render();
        if (this.on) { this.unlock(); this.play("tap"); }
      });
      render();
    },
  };
  Cove.sound = sound;

  /* ---------------- Points ----------------
   * Correct answer 10 (+5 if inside the speed window)
   * Streak: +5 for every 5 correct in a row
   * Finish round +20; perfect round +30 extra
   * First play of the day +10
   * Anti-grinding: after 3 rounds of a game in one day, round points count half
   */
  const PROGRESS_KEY = "cove-progress";
  const localDate = (d = new Date()) => (d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"))(d);
  Cove.localDate = localDate;
  const today = () => localDate();
  const readProgress = () => { try { return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {}; } catch (e) { return {}; } };

  class Score {
    constructor({ game, level, speedWindowMs = 10000, counts = true } = {}) {
      this.game = game;
      this.level = level;
      this.speedWindowMs = speedWindowMs;
      this.counts = counts; // false for Pass & Play (not saved to progress)
      this.total = 0;
      this.streak = 0;
      this.correctCount = 0;
      this.parts = { answers: 0, speed: 0, streak: 0 };
      this.startClock();
    }
    startClock() { this.askedAt = Date.now(); }
    /** Returns the points just earned and the labels to show. */
    correct() {
      let points = 10;
      const labels = ["+10"];
      this.parts.answers += 10;
      if (Date.now() - this.askedAt <= this.speedWindowMs) {
        points += 5; this.parts.speed += 5; labels.push("+5 speed");
      }
      this.streak += 1;
      this.correctCount += 1;
      if (this.streak % 5 === 0) {
        points += 5; this.parts.streak += 5; labels.push("+5 streak");
      }
      this.total += points;
      this.startClock();
      return { points, labels };
    }
    wrong() { this.streak = 0; }
    /** Ends the round. Returns a breakdown for the results screen. */
    // extras: e.g. [["1st place", 50]] for multiplayer; completed: false if the round was cut short
    finish({ perfect = false, extras = [], completed = true } = {}) {
      const rows = [
        ["Correct answers", this.parts.answers],
        ["Speed bonus", this.parts.speed],
        ["Streak bonus", this.parts.streak],
      ];
      if (completed) rows.push(["Round finished", 20]);
      if (perfect && completed) rows.push(["Perfect round", 30]);
      extras.forEach((r) => rows.push(r));

      let firstToday = false, roundsToday = 0;
      if (this.counts) {
        const p = readProgress();
        firstToday = p.lastPlay !== today();
        const g = (p[this.game] = p[this.game] || {});
        const lv = (g[this.level] = g[this.level] || { best: 0, total: 0 });
        lv.rounds = lv.rounds && lv.rounds.date === today() ? lv.rounds : { date: today(), count: 0 };
        lv.rounds.count += 1;
        roundsToday = Object.values(g).reduce((n, l) => n + (l.rounds && l.rounds.date === today() ? l.rounds.count : 0), 0);
        if (firstToday) rows.push(["First play today", 10]);

        let sum = rows.reduce((n, r) => n + r[1], 0);
        let halved = false;
        if (roundsToday > 3) { sum = Math.round(sum / 2); halved = true; }
        Cove.Leaderboard.record(this.level, sum);
        if (Cove.Auth && Cove.Auth.state.user) {
          Cove.Auth.saveLeaderboard(this.level, sum).catch(() => {});
          Cove.Auth.saveGameProgress(this.game, this.level, sum).catch(() => {});
        }
        lv.best = Math.max(lv.best, sum);
        lv.total += sum;
        p.lastPlay = today();
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
        return { rows, total: sum, halved, best: lv.best, roundsToday };
      }
      const sum = rows.reduce((n, r) => n + r[1], 0);
      return { rows, total: sum, halved: false, best: null, roundsToday: 0 };
    }
  }
  Cove.Score = Score;

  /** Renders a breakdown object as HTML for the results dialog. */
  Cove.breakdownHTML = function (b) {
    const rows = b.rows.filter((r) => r[1] > 0).map((r) => `<div><span>${r[0]}</span><b>+${r[1]}</b></div>`).join("");
    const half = b.halved ? '<div><span>Extra rounds today count half</span><b>½</b></div>' : "";
    return `<div class="breakdown">${rows}${half}<div class="total"><span>Total</span><b>${b.total}</b></div></div>`;
  };

  /* ---------------- Local leaderboard ----------------
   * Saved in this browser until Supabase login is added.
   * This is a private, device-only leaderboard: it shows one nickname and
   * never asks for email or full name.
   */
  const LEADERBOARD_KEY = "cove-leaderboard";
  const weekStart = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return localDate(d);
  };
  const readLeaderboard = () => { try { return JSON.parse(localStorage.getItem(LEADERBOARD_KEY)) || {}; } catch (e) { return {}; } };

  const Leaderboard = {
    getNickname() { return localStorage.getItem("cove-nickname") || "Explorer"; },
    setNickname(name) {
      const clean = String(name || "").trim().replace(/\s+/g, " ");
      if (clean) localStorage.setItem("cove-nickname", clean.slice(0, 16));
      return this.getNickname();
    },
    record(level, points) {
      if (!points || points <= 0) return;
      const board = readLeaderboard();
      board[level] = board[level] || { allTime: 0, weekKey: weekStart(), week: 0 };
      const row = board[level];
      if (row.weekKey !== weekStart()) { row.weekKey = weekStart(); row.week = 0; }
      row.allTime += points;
      row.week += points;
      localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(board));
    },
    get(level) {
      const board = readLeaderboard();
      const row = board[level] || { allTime: 0, weekKey: weekStart(), week: 0 };
      const weekly = row.weekKey === weekStart() ? row.week : 0;
      return { nickname: this.getNickname(), allTime: row.allTime || 0, week: weekly };
    }
  };
  Cove.Leaderboard = Leaderboard;

  /* ---------------- Little helpers ---------------- */
  Cove.popPoints = function (element, text, bonus = false) {
    const rect = element.getBoundingClientRect();
    const pop = document.createElement("div");
    pop.className = "points-pop" + (bonus ? " bonus" : "");
    pop.textContent = text;
    pop.style.left = rect.left + rect.width / 2 + "px";
    pop.style.top = rect.top + "px";
    document.body.appendChild(pop);
    setTimeout(() => pop.remove(), 1200);
  };

  Cove.shuffle = function (items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  // Logged-in students only play up to their profile level (Dr. Sapna's rule).
  // The profile level comes from the small copy cove-auth.js keeps on the device.
  const ALL_LEVELS = ["A2", "B1", "B2", "C1", "C2"];
  const maxLevel = () => { try { const c = JSON.parse(localStorage.getItem("cove-profile-cache")) || {}; return c.teacher ? null : c.level || null; } catch (e) { return null; } };
  Cove.level = {
    get() {
      const saved = localStorage.getItem("cove-level") || "A2";
      const max = maxLevel();
      return max && ALL_LEVELS.indexOf(saved) > ALL_LEVELS.indexOf(max) ? max : saved;
    },
    max: maxLevel,
    set(v) { localStorage.setItem("cove-level", v); },
  };

  // Students' own writing: switch off spelling/grammar helpers (Grammarly, LanguageTool, the browser's
  // own spellcheck and autocorrect) in every text box, so the work and the mistakes are really theirs.
  if (global.document) {
    const noHelpers = (el) => {
      if (el.dataset.coveNoHelpers) return;
      el.dataset.coveNoHelpers = "1";
      el.setAttribute("spellcheck", "false");
      el.setAttribute("autocorrect", "off");
      el.setAttribute("data-gramm", "false");
      el.setAttribute("data-gramm_editor", "false");
      el.setAttribute("data-enable-grammarly", "false");
      el.setAttribute("data-lt-active", "false");
    };
    const SEL = 'textarea, input:not([type]), input[type="text"], input[type="search"], [contenteditable=""], [contenteditable="true"]';
    const scan = (root) => {
      if (root.matches && root.matches(SEL)) noHelpers(root);
      if (root.querySelectorAll) root.querySelectorAll(SEL).forEach(noHelpers);
    };
    const start = () => {
      scan(document);
      new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && scan(n)))).observe(document.documentElement, { childList: true, subtree: true });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
    // Some helpers attach when a box is focused: make sure the box is marked first.
    document.addEventListener("focusin", (e) => { if (e.target.matches && e.target.matches(SEL)) noHelpers(e.target); }, true);
  }
})(typeof window !== "undefined" ? window : globalThis);
