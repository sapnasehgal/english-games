/* Cove.Use (Jan 2, 2027; database update 25): active minutes, first scores and "started, not finished" for the tab "Numbers" on the Teacher page.
   Only for students who are logged in, and only if the database says so (my_access → measure). No outside service, nothing about the device.
   ACTIVE TIME: the time between two actions (tap, key, scroll, mouse) counts. If nothing happens for more than LIMIT, the page was just left open: then only 30 seconds count.
   Lessons call Cove.Use.start() when the activity is on the screen; passport.complete() and Cove.Score end it. Every visit has its own number, so sending it twice changes nothing. */
window.Cove = window.Cove || {};
(function () {
  "use strict";
  const KEY = "cove-visits", KINDS = ["read", "grammar", "writing", "speaking"], LIMIT = { stage: 420, cinema: 420 }, NORMAL = 240, LEFT_OPEN = 30;   // seconds; talks and trailers are longer, and nobody touches the screen
  const GAMES = ["tide-pools", "sandcastle-rescue", "city-race", "splash-dash", "lighthouse-mystery", "sound-stage", "deli-dash", "colour-change"];
  const PAGES = { "stage.html": "stage", "cinema.html": "cinema", "notebook.html": "notebook", "my-writing.html": "my-work" };
  let cur = null, last = 0, sending = false, off = false;
  const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const write = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-60))); } catch (e) { /* private window or full */ } };
  const state = () => (Cove.Auth && Cove.Auth.state) || {};
  // null = we don't know yet who is there; false = don't measure
  const who = () => { const s = state(); if (!s.checked) return null; return s.user && !s.isStaff && s.access && s.access.measure && !off ? s.user.id : false; };
  const id = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));
  const same = (a, b) => a.kind === b.kind && a.item === b.item && a.level === b.level && a.lesson === b.lesson;

  function tick() {   // something happened: add the time since the last action
    const now = Date.now();
    if (cur && last) { const gap = (now - last) / 1000; cur.ms += (gap <= (LIMIT[cur.kind] || NORMAL) ? gap : LEFT_OPEN) * 1000; cur.seconds = Math.round(cur.ms / 1000); }
    last = now;
  }
  function keep() {   // on this device first
    const me = who(); if (!cur || !me || (cur.seconds < 10 && !cur.finished)) return;
    const { ms, ...row } = cur, all = read(), i = all.findIndex((x) => x.visit === row.visit);
    row.uid = me; if (i >= 0) all[i] = row; else all.push(row); write(all);
  }
  async function send() {
    const me = who(); if (!me || sending) return;
    const mark = (x) => x.seconds + (x.finished ? "f" : ""), rows = read().filter((x) => x.uid === me && x.sent !== mark(x)); if (!rows.length) return;
    sending = true;
    try {
      await Cove.Auth.story("use_save", { p_visits: rows.map(({ uid, sent, ...x }) => x) });
      const ok = new Map(rows.map((x) => [x.visit, mark(x)]));
      write(read().map((x) => (ok.has(x.visit) ? { ...x, sent: ok.get(x.visit) } : x)).filter((x) => x.sent !== mark(x) || (cur && x.visit === cur.visit)));
      if (cur && ok.has(cur.visit)) cur.sent = ok.get(cur.visit);
    } catch (e) { if (/schema cache|use_save/i.test((e && e.message) || "")) off = true; /* no internet: next time */ }
    sending = false;
  }
  const save = () => { keep(); send(); };

  Cove.Use = {
    start({ kind, item, level, lesson = 1 }) {
      if (who() === false) return;
      const v = { kind, item: String(item), level, lesson: Number(lesson) || 1 };
      if (cur && !cur.finished && same(cur, v)) return;
      if (cur) { if (!cur.finished) tick(); save(); }
      cur = { visit: id(), day: Cove.localDate ? Cove.localDate() : new Date().toISOString().slice(0, 10), ...v, seconds: 0, ms: 0, score: null, finished: false };
      last = document.hidden ? 0 : Date.now();
    },
    done(score) {
      if (!cur || cur.finished) return;
      tick(); cur.finished = true; if (typeof score === "number" && isFinite(score)) cur.score = Math.max(0, Math.min(100, Math.round(score)));
      save();
    },
    // called by passport.complete() in cove-kit/passport.js and by Cove.Score
    activity(level, activity, pct) { const kind = String(activity).split("-")[0]; if (cur && cur.kind === kind) this.done(kind === "read" || kind === "grammar" ? pct : null); },
    game(name, level) { if (GAMES.includes(name)) this.start({ kind: "game", item: name, level }); },
    gameOver(name) { if (cur && cur.kind === "game" && cur.item === name) this.done(null); },
    _now() { return cur; },
  };

  ["pointerdown", "pointermove", "keydown", "scroll", "touchstart", "input"].forEach((e) => window.addEventListener(e, () => { if (cur && !cur.finished && !document.hidden && Date.now() - last > 1000) tick(); }, { passive: true, capture: true }));
  document.addEventListener("visibilitychange", () => { if (!cur || cur.finished) return; if (document.hidden) { tick(); last = 0; save(); } else last = Date.now(); });
  window.addEventListener("pagehide", () => { if (cur && !cur.finished && last) { tick(); last = 0; keep(); } });
  setInterval(keep, 15000); setInterval(save, 120000);

  const page = PAGES[location.pathname.split("/").pop()];
  let begun = false;
  const begin = () => { if (who() === false) { cur = null; return; } if (who() && !begun) { begun = true; if (page) Cove.Use.start({ kind: page, item: page, level: (Cove.level && Cove.level.get()) || "A2" }); send(); } };
  window.addEventListener("cove-auth", begin); begin();
})();
