/*
 * The Teaching Cove — shared game toolkit (no libraries, no tracking).
 *
 *   Cove.sound.play("good" | "try" | "flip" | "win" | "wave" | "tap")
 *   Cove.sound.bindButton(buttonElement)   // mute button; choice remembered on this device
 *   Cove.Score  — the shared points scale (same in every game, see CLAUDE.md)
 *   Cove.popPoints(element, "+10")         // small floating points label
 *   Cove.langTag("ca")                     // "CA" in front of a translation: point at it or tap it, and a bubble says "Catalan"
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
      if (Cove.Use) Cove.Use.game(game, level);   // the numbers for the Teacher page (cove-numbers.js)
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
      if (Cove.Use) Cove.Use.gameOver(this.game);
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

  /* ES and CA in front of a translation (Dr. Sapna, Dec 26, 2026: outside Spain, students and parents don't know that CA is Catalan).
     Point at the letters, tap them or reach them with the keyboard, and a bubble names the language. */
  const LANGS = { es: ["ES", "Spanish (español)"], ca: ["CA", "Catalan (català)"] };
  let langTip = null;
  function sayLang(tag) {
    if (!langTip) { langTip = document.createElement("div"); langTip.className = "lang-tip"; langTip.setAttribute("aria-hidden", "true"); document.body.appendChild(langTip); }
    langTip.textContent = `${tag.textContent} = ${tag.dataset.tip}`; langTip.hidden = false;
    const r = tag.getBoundingClientRect(), w = langTip.offsetWidth, h = langTip.offsetHeight;
    langTip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, document.documentElement.clientWidth - w - 8)) + "px";
    langTip.style.top = (r.bottom + h + 12 < global.innerHeight ? r.bottom + 6 : r.top - h - 6) + "px";   // under the letters, so the word above stays readable
  }
  Cove.langTag = function (code) {
    if (!document.getElementById("cove-lang-style")) {
      const st = document.createElement("style"); st.id = "cove-lang-style";
      st.textContent = `.lang-tag { all: unset; box-sizing: border-box; display: inline-block; margin: -5px 1px -5px -3px; padding: 5px 3px; font: inherit; font-weight: 900; color: inherit; cursor: help; text-decoration: underline dotted 1.5px; text-underline-offset: 3px; }
        .lang-tag:focus-visible { outline: 2px solid var(--cove-blue, #1BBBE2); border-radius: 6px; }
        .lang-tip { position: fixed; z-index: 4100; max-width: min(260px, calc(100vw - 16px)); padding: 8px 13px; border-radius: 12px; border: 2px solid #fff; background: var(--deep-sea, #075384); color: #fff; font-size: 14px; font-weight: 800; line-height: 1.35; box-shadow: 0 8px 20px rgba(3, 34, 56, .3); pointer-events: none; }
        .lang-tip[hidden] { display: none; }`;
      document.head.appendChild(st);
      const at = (e) => e.target.closest && e.target.closest(".lang-tag"), hide = () => { if (langTip) langTip.hidden = true; };
      document.addEventListener("pointerover", (e) => { if (at(e)) sayLang(at(e)); });
      document.addEventListener("pointerout", (e) => { if (at(e) && e.pointerType === "mouse") hide(); });
      document.addEventListener("focusin", (e) => { if (at(e)) sayLang(at(e)); });
      document.addEventListener("focusout", (e) => { if (at(e)) hide(); });
      document.addEventListener("click", (e) => { if (at(e)) sayLang(at(e)); else hide(); });
      document.addEventListener("scroll", hide, true);
    }
    const [short, name] = LANGS[code];
    return `<button type="button" class="lang-tag" data-tip="${name}" aria-label="${name.split(" (")[0]}">${short}</button>`;
  };

  Cove.shuffle = function (items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  /* NEW QUESTIONS FIRST (Dec 24, Dr. Sapna): every game has about 60 questions per level = about six rounds.
     Cove.freshOrder(key, items): the ones this device hasn't shown yet first (in a random order), then the
     ones shown longest ago. Cove.markSeen(key, item): call it when a question is really on the screen.
     Remembered on this device only ("cove-seen"). Online rooms use the room's own order: same for everybody. */
  const SEEN_KEY = "cove-seen";
  const readSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch (e) { return {}; } };
  const sign = (x) => {
    const s = typeof x === "string" ? x : x.question || x.prompt || x.says || x.word || x.s || x.title || x.front + "=" + x.back;
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  };
  Cove.freshOrder = function (key, items) {
    const at = new Map((readSeen()[key] || []).map((k, i) => [k, i])), fresh = [], old = [];
    Cove.shuffle(items).forEach((x) => (at.has(sign(x)) ? old : fresh).push(x));
    old.sort((a, b) => at.get(sign(a)) - at.get(sign(b)));
    const half = Math.ceil(old.length / 2);   // mixed again in two halves, so the rounds are never the same twice
    return fresh.concat(Cove.shuffle(old.slice(0, half)), Cove.shuffle(old.slice(half)));
  };
  Cove.markSeen = function (key, items) {
    const all = readSeen(), now = [].concat(items).map(sign);
    all[key] = (all[key] || []).filter((k) => !now.includes(k)).concat(now).slice(-200);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(all)); } catch (e) { /* no memory on this device: the game still works */ }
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

  /* ---------------- Share with my family ----------------
     Cove.share({ svg | blob, width, height, filename, what })
     Opens a small box (with a 'ask a grown-up first' note): phones get 'Share now' (the device's share sheet:
     WhatsApp, Messages…, picture + a link to the free lessons); every device gets Save picture / Send on WhatsApp / Copy message.
     Nothing is uploaded or tracked: the picture is made in the browser. */
  const SITE_URL = (() => {
    try { const s = document.currentScript && document.currentScript.src; return s ? new URL("../", s).href.split("?")[0] : location.origin + "/"; }
    catch (e) { return ""; }
  })();
  Cove.SITE_URL = SITE_URL;
  Cove.shareMessage = (what) => `Look what I made on The Teaching Cove! ${what || ""}`.trim() +
    `\nTry the free English games and lessons (London and New York are free): ${SITE_URL}`;

  // An SVG string -> PNG blob (white background unless bg is null)
  Cove.svgToBlob = function (svgText, width, height, bg = "#ffffff") {
    return new Promise((resolve, reject) => {
      let text = svgText;
      if (!/^<svg[^>]*\sxmlns=/.test(text)) text = text.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
      text = text.replace(/^<svg([^>]*?)\swidth="[^"]*"/, "<svg$1").replace(/^<svg([^>]*?)\sheight="[^"]*"/, "<svg$1")
        .replace("<svg", `<svg width="${width}" height="${height}"`);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas"); c.width = width; c.height = height;
        const g = c.getContext("2d");
        if (bg) { g.fillStyle = bg; g.fillRect(0, 0, width, height); }
        g.drawImage(img, 0, 0, width, height);
        c.toBlob((b) => b ? resolve(b) : reject(new Error("no picture")), "image/png");
      };
      img.onerror = () => reject(new Error("no picture"));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
    });
  };

  Cove.downloadBlob = function (blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  function shareStyle() {
    if (document.getElementById("cove-share-style")) return;
    const st = document.createElement("style"); st.id = "cove-share-style";
    st.textContent = `
      .cove-share-bg { position: fixed; inset: 0; z-index: 3000; display: grid; place-items: center; padding: 16px; background: rgba(7,40,64,.55); }
      .cove-share { position: relative; width: min(440px, 100%); max-height: calc(100vh - 32px); overflow: auto; padding: 22px 20px 18px; border-radius: 22px; background: #fff; box-shadow: 0 18px 50px rgba(7,40,64,.35); text-align: center; font-family: inherit; }
      .cove-share h2 { margin: 0 0 6px; font-size: 22px; color: var(--deep-sea, #075384); }
      .cove-share img { display: block; max-width: 100%; max-height: 38vh; margin: 8px auto 10px; border-radius: 12px; box-shadow: 0 3px 12px rgba(7,83,132,.18); }
      .cove-share .steps { margin: 4px 0 12px; font-size: 14px; color: var(--muted, #4d6475); }
      .cove-share .row { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
      .cove-share .row a, .cove-share .row button { flex: 1 1 170px; }
      .cove-share .safe { margin: 12px 0 0; padding: 8px 10px; border-radius: 12px; background: #EAF8FC; font-size: 13px; color: var(--deep-sea, #075384); font-weight: 700; }
      .cove-share .x { position: absolute; top: 8px; right: 10px; border: 0; background: none; font-size: 22px; line-height: 1; cursor: pointer; color: #4d6475; padding: 6px; }
      .cove-share .done { min-height: 1.3em; margin: 8px 0 0; font-weight: 800; color: #1b6b43; font-size: 14px; }`;
    document.head.appendChild(st);
  }

  function shareBox(blob, filename, text, file) {
    shareStyle();
    const url = URL.createObjectURL(blob);
    const bg = document.createElement("div");
    bg.className = "cove-share-bg";
    bg.innerHTML = `<div class="cove-share" role="dialog" aria-modal="true" aria-label="Share with my family">
      <button class="x" type="button" aria-label="Close">✕</button>
      <h2>📤 Share with my family</h2>
      <img alt="Your picture" src="${url}">
      <p class="steps">${file ? "Tap “Share now” and choose WhatsApp (or any app)." : "1. Save the picture. &nbsp;2. Send it with the message on WhatsApp (or any app)."}</p>
      <div class="row">
        ${file ? `<button class="btn primary" type="button" data-native>📤 Share now</button>` : ""}
        <button class="btn ${file ? "ghost" : "primary"}" type="button" data-save>⬇️ Save picture</button>
        <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">💬 Send on WhatsApp</a>
        <button class="btn ghost" type="button" data-copy>📋 Copy message</button>
      </div>
      <p class="done" aria-live="polite"></p>
      <p class="safe">🛟 Ask a grown-up first, and only share with family and friends you know.</p>
    </div>`;
    document.body.appendChild(bg);
    const done = bg.querySelector(".done");
    const close = () => { bg.remove(); document.removeEventListener("keydown", esc, true); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    const esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    document.addEventListener("keydown", esc, true);
    bg.addEventListener("click", (e) => { if (e.target === bg) close(); });
    bg.querySelector(".x").onclick = close;
    bg.querySelector("[data-save]").onclick = () => { Cove.downloadBlob(blob, filename); done.textContent = "✓ Picture saved"; };
    bg.querySelector("[data-copy]").onclick = async () => {
      try { await navigator.clipboard.writeText(text); done.textContent = "✓ Message copied: paste it into your chat"; }
      catch (e) { prompt("Copy this message:", text); }
    };
    const native = bg.querySelector("[data-native]");
    if (native) native.onclick = async () => {
      try { await navigator.share({ files: [file], text }); done.textContent = "✓ Shared!"; }
      catch (e) { if (!e || e.name !== "AbortError") done.textContent = "Sharing didn't work here: save the picture instead."; }
    };
    (native || bg.querySelector("[data-save]")).focus();
  }

  Cove.share = async function ({ svg, blob, width = 1080, height = 1080, filename = "teaching-cove.png", what = "", bg = "#ffffff" } = {}) {
    const text = Cove.shareMessage(what);
    try { if (!blob) blob = await Cove.svgToBlob(svg, width, height, bg); }
    catch (e) { alert("Sorry, we couldn't make the picture on this device."); return; }
    let file = null;
    try {
      const f = new File([blob], filename, { type: "image/png" });
      const touch = global.matchMedia && global.matchMedia("(pointer: coarse)").matches;
      if (touch && navigator.canShare && navigator.canShare({ files: [f] })) file = f;
    } catch (e) { file = null; }
    shareBox(blob, filename, text, file);
  };

  /* ---------------- Confetti ----------------
     Cove.confetti(): a big celebration (two cannons from the bottom corners, then a shower from the top).
     Sharp on Retina screens, above every pop-up box. With "reduce motion" on: a short, gentle shower instead. */
  Cove.confetti = function () {
    if (!global.document) return;
    const calm = global.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const COLS = ["#1BBBE2", "#075384", "#A8E3F2", "#FFD84D", "#F5C64A", "#F2A65A", "#F28CB1", "#7CC36E", "#8E6CC9", "#FFFFFF", "#E2574C"];
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:4000";
    document.body.appendChild(c);
    const dpr = Math.min(global.devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    const g = c.getContext("2d"); g.scale(dpr, dpr);
    const size = Math.max(1, Math.min(W, H) / 700); // bigger pieces on bigger screens
    const bits = [];
    const add = (n, make) => { for (let i = 0; i < n; i++) bits.push(make(i)); };
    const piece = (x, y, vx, vy, delay) => ({
      x, y, vx, vy, delay, r: Math.random() * Math.PI * 2, vr: (Math.random() - .5) * .3,
      kind: Math.random() < .55 ? "rect" : Math.random() < .6 ? "ribbon" : Math.random() < .5 ? "circle" : "star",
      w: (10 + Math.random() * 10) * size, h: (6 + Math.random() * 8) * size,
      col: COLS[Math.floor(Math.random() * COLS.length)], wob: Math.random() * 10,
    });
    if (calm) add(70, () => piece(Math.random() * W, -20 - Math.random() * H * .3, (Math.random() - .5) * 1.5, 1 + Math.random() * 1.5, 0));
    else {
      // two cannons
      add(170, (i) => { const left = i % 2 === 0, sp = 14 + Math.random() * 14, ang = (left ? -60 : -120) + (Math.random() - .5) * 40;
        return piece(left ? -10 : W + 10, H * .95, Math.cos(ang * Math.PI / 180) * sp * (W / 1200 + .5), Math.sin(ang * Math.PI / 180) * sp * (H / 900 + .4), Math.random() * 250); });
      // a second, smaller burst
      add(90, (i) => { const left = i % 2 === 1, sp = 12 + Math.random() * 12, ang = (left ? -70 : -110) + (Math.random() - .5) * 40;
        return piece(left ? W * .2 : W * .8, H + 10, Math.cos(ang * Math.PI / 180) * sp, Math.sin(ang * Math.PI / 180) * sp * (H / 900 + .5), 600 + Math.random() * 300); });
      // shower from the top
      add(160, () => piece(Math.random() * W, -30 - Math.random() * H * .6, (Math.random() - .5) * 3, 2 + Math.random() * 3, 900 + Math.random() * 900));
    }
    const star = (r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * .45 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); };
    const start = performance.now(), LIFE = calm ? 3500 : 6500;
    (function frame(now) {
      const t = now - start;
      g.clearRect(0, 0, W, H);
      const fade = t > LIFE - 900 ? Math.max(0, (LIFE - t) / 900) : 1;
      g.globalAlpha = fade;
      bits.forEach((b) => {
        if (t < b.delay) return;
        b.vy += calm ? .02 : .32; b.vx *= .985; b.vy *= .992;
        if (b.vy > 4.5) b.vy = 4.5; // flutter down slowly, like paper
        b.wob += .12; b.x += b.vx + Math.sin(b.wob) * .8; b.y += b.vy; b.r += b.vr;
        if (b.y > H + 40) return;
        g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.col;
        if (b.col === "#FFFFFF") { g.strokeStyle = "rgba(7,83,132,.25)"; g.lineWidth = 1; }
        const flip = Math.abs(Math.cos(b.wob * .7));
        if (b.kind === "circle") { g.beginPath(); g.ellipse(0, 0, b.h * .7, b.h * .7 * flip + .5, 0, 0, Math.PI * 2); g.fill(); }
        else if (b.kind === "star") { g.scale(1, flip * .8 + .2); star(b.w * .6); }
        else if (b.kind === "ribbon") { g.fillRect(-b.w * .9, -b.h * .18, b.w * 1.8, b.h * .36 * (flip + .3)); }
        else { g.fillRect(-b.w / 2, -b.h / 2 * flip, b.w, b.h * flip + .5); if (b.col === "#FFFFFF") g.strokeRect(-b.w / 2, -b.h / 2 * flip, b.w, b.h * flip + .5); }
        g.restore();
      });
      if (t < LIFE) requestAnimationFrame(frame); else c.remove();
    })(start);
  };
})(typeof window !== "undefined" ? window : globalThis);
