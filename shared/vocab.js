/*
 * The vocabulary notebook (Dec 24, 2026, Dr. Sapna). Used by lessons/index.html and notebook.html.
 *
 * When a logged-in student finishes a "Listen & read" page (any score), the words in that text's glossary
 * go into their notebook. Lessons finished before the notebook existed count too (✓ ticks and stamps).
 * The words are read from the lesson files, so nothing has to be updated when a lesson changes.
 *
 *   Cove.Vocab.addLesson(place, level, n, glossary) -> { total, added }   records a finished lesson
 *   Cove.Vocab.words(level, { all })                -> Promise<[word…]>   the student's words (all = teacher view)
 *   Cove.Vocab.makeQuiz(words, pool)                -> [question…]        up to 10 questions
 *   Cove.Vocab.record(results)                      -> saves a quiz: [{ key, right }]
 *   Cove.Vocab.forGame({ level, key, count, not, rng, fits }) -> Promise<[{ word, meaning, es, ca, place }]>   lesson words for a game
 *   Cove.Vocab.sync()                               -> Promise<"account" | "device" | "none">
 *
 * Saved as { uid, lessons: { "london|A2|1": date }, words: { "A2|capital": { r, w, s, d } } }
 *   r / w = right / wrong answers so far, s = strength 0–3 (3 = known), d = last practised.
 * On the device: localStorage "cove-vocab". In the account: table vocab_notebooks (update 17).
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const KEY = "cove-vocab";
  const KNOWN = 3, PASS = 80, QUIZ_SIZE = 10, MIN_WORDS = 4;

  const auth = () => (Cove.Auth && Cove.Auth.state) || {};
  const uid = () => (auth().user && auth().user.id) || null;
  const empty = () => ({ uid: uid(), lessons: {}, words: {} });

  function read() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* start again */ }
    if (!d || typeof d !== "object" || d.uid !== uid()) return empty();   // another student used this device
    d.lessons = d.lessons || {}; d.words = d.words || {};
    return d;
  }
  function write(d) { d.uid = uid(); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* full or blocked: the account copy still works */ } }

  // Two copies (this device + the account) become one: nothing learned on either is lost
  function merge(a, b) {
    const out = { uid: uid(), lessons: Object.assign({}, a.lessons || {}), words: Object.assign({}, a.words || {}) };
    Object.entries(b.lessons || {}).forEach(([k, d]) => { if (!out.lessons[k] || d < out.lessons[k]) out.lessons[k] = d; });
    Object.entries(b.words || {}).forEach(([k, w]) => {
      const o = out.words[k];
      const n = (x) => (x.r || 0) + (x.w || 0);
      if (!o || n(w) > n(o) || (n(w) === n(o) && (w.d || "") > (o.d || ""))) out.words[k] = w;
    });
    return out;
  }
  const same = (a, b) => JSON.stringify([a.lessons, a.words]) === JSON.stringify([b.lessons || {}, b.words || {}]);

  async function sync() {
    if (!uid() || auth().isTeacher || !Cove.Auth.getVocab) return "none";
    try {
      const got = await Cove.Auth.getVocab();
      if (got.missing) return "device";   // update 17 not run yet
      const all = merge(read(), got.data || {});
      write(all);
      if (!got.data || !same(all, got.data)) await Cove.Auth.saveVocab({ lessons: all.lessons, words: all.words });
      return "account";
    } catch (e) { return "device"; }
  }

  function addLesson(place, level, n, glossary) {
    if (!uid() || auth().isTeacher) return null;
    const before = new Set(doneLessons(level).map((l) => l.id));
    const id = [place, level, n || 1].join("|");
    const d = read();
    if (!d.lessons[id]) { d.lessons[id] = Cove.localDate(); write(d); }
    sync();
    return { total: (glossary || []).length, added: !before.has(id) };
  }

  // The lessons whose words are in the notebook, oldest first
  function doneLessons(level) {
    const d = read().lessons, out = [];
    (Cove.PLACES || []).forEach((p) => {
      const ticks = Cove.passport.done(p.id, level), stamp = Cove.passport.get(p.id, level);
      for (let n = 1; n <= Cove.lessonsFor(p.id); n++) {
        const id = [p.id, level, n].join("|");
        const tick = ticks[n > 1 ? "read-" + n : "read"];
        const date = d[id] || (tick && tick.date) || (n === 1 && stamp && stamp.date) || null;
        if (d[id] || tick || (n === 1 && stamp)) out.push({ id, place: p.id, level, n, date: date || "" });
      }
    });
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }
  const allLessons = (level) => (Cove.PLACES || []).filter((p) => p.ready)
    .flatMap((p) => Array.from({ length: Cove.lessonsFor(p.id) }, (_, i) => ({ id: [p.id, level, i + 1].join("|"), place: p.id, level, n: i + 1, date: "" })));

  /* ---------- The words, with a sentence from the text ---------- */
  const files = new Map();
  function loadLesson(l) {
    const f = "lessons/content/" + l.place + "/" + l.level.toLowerCase() + (l.n > 1 ? "-" + l.n : "") + ".json";
    if (!files.has(f)) files.set(f, Cove.loadContent(f).catch((e) => { files.delete(f); throw e; }));
    return files.get(f);
  }

  const plain = (t) => String(t).replace(/^> /, "").replace(/\[\d\]/g, "").replace(/\s*\[…\]\s*/g, " … ").replace(/\*([^*\n]+?)\*/g, "$1").replace(/\s+/g, " ").trim();
  function sentences(text) {
    const out = [], end = /[.!?…]+["”’')\]]*\s+(?=["“‘'(\[]?[\p{Lu}\d])/gu;
    let from = 0;
    for (let m; (m = end.exec(text));) {
      const so_far = text.slice(from, m.index + 1);
      if (/(?:^|[\s("“])(?:Mr|Mrs|Ms|Dr|St|No|Prof|Capt|Sgt|Lt|Col|vs|c|\p{Lu})\.$/u.test(so_far) || /\b(?:a\.m|p\.m|e\.g|i\.e|U\.S|U\.K)\.$/.test(so_far)) continue;
      out.push(text.slice(from, m.index + m[0].length).trim()); from = m.index + m[0].length;
    }
    out.push(text.slice(from).trim());
    return out.filter(Boolean);
  }
  // Long sentences are cut at commas so that the word keeps its nearest words
  function shorten(s, at, len, max) {
    if (s.length <= max) return { s, at };
    const cuts = [0, ...[...s.matchAll(/[,;:—–]\s+/g)].map((m) => m.index + m[0].length), s.length];
    let best = null;
    cuts.forEach((a) => cuts.forEach((b) => {
      if (a <= at && b >= at + len && b - a <= max && b - a >= 40 && (!best || b - a > best[1] - best[0])) best = [a, b];
    }));
    if (!best) {   // no commas: whole words around it
      let a = Math.max(0, at - Math.round((max - len) / 2)), b = Math.min(s.length, a + max);
      a = Math.max(0, b - max);
      if (a) a = s.indexOf(" ", a) + 1;
      if (b < s.length) b = s.lastIndexOf(" ", b);
      best = [Math.min(a, at), Math.max(b, at + len)];
    }
    const [a, b] = best, head = a ? "… " : "";
    return { s: head + s.slice(a, b).trim().replace(b < s.length ? /[,;:—–]$/ : /$^/, "") + (b < s.length ? " …" : ""), at: at - a + head.length };
  }
  // The same rule as the reading page: the exact word, then with a capital letter, then with a simple ending
  function example(word, paragraphs) {
    const w = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const forms = [[w, "u"], [w, "iu"], [w.replace(/y$/, "(?:y|ie)") + "(?:s|es|d|ed|ing)?", "iu"]];
    const list = paragraphs.map(plain);
    for (const [form, flags] of forms) {
      const re = new RegExp("(^|[^\\p{L}])(" + form + ")(?!\\p{L})", flags);
      for (const p of list) for (const full of sentences(p)) {
        const m = full.match(re);
        if (!m) continue;
        const { s, at } = shorten(full, m.index + m[1].length, m[2].length, 190);
        return { before: s.slice(0, at), hit: s.slice(at, at + m[2].length), after: s.slice(at + m[2].length), exact: m[2].toLowerCase() === word.toLowerCase() };
      }
    }
    return null;
  }

  async function words(level, { all = false } = {}) {
    const lessons = all ? allLessons(level) : doneLessons(level);
    const loaded = await Promise.all(lessons.map((l) => loadLesson(l).then((d) => ({ l, d }), () => null)));
    const map = new Map(), saved = read().words;
    loaded.filter(Boolean).forEach(({ l, d }) => {
      const R = d.reading || {};
      (R.glossary || []).forEach((g) => {
        const key = level + "|" + g.word.toLowerCase();
        const from = { place: l.place, n: l.n, title: d.title, date: l.date };
        if (map.has(key)) { map.get(key).from.push(from); return; }   // the same word in two lessons = one entry
        map.set(key, { key, level, word: g.word, meaning: g.meaning, es: g.es, ca: g.ca, from: [from], example: example(g.word, R.paragraphs || []), lang: R.accent || "en-GB", gender: R.gender, p: saved[key] || null });
      });
    });
    const list = [...map.values()];
    list.failed = loaded.filter((x) => !x).length;
    return list;
  }
  /* ---------- Lesson words for the games (Dec 31, 2026): Henry's Sandcastle Rescue and Tess's Tide Pools ----------
     First words from the student's own finished lessons; with too few of those, words from the free lessons in London and New York.
     rng = an online room: only free lessons, in the room's order, so that everybody gets the same words.
     not = words that are in the game already; fits(w) = the game's own rule (length…); key = for Cove.freshOrder. */
  const soon = (promise, ms) => Promise.race([promise, new Promise((ok) => setTimeout(() => ok(null), ms))]);
  async function freeWords(level) {
    const list = ["london", "newyork"].flatMap((place) => ["", "-2"].map((n) => ({ place, f: "lessons/content/" + place + "/" + level.toLowerCase() + n + ".json" })));
    return (await Promise.all(list.map(async ({ place, f }) => (await Cove.loadContent(f)).reading.glossary.map((g) => ({ ...g, place }))))).flat();
  }
  function usable(list, not, fits) {   // no word twice, and no meaning that gives the word away
    const used = new Set(not.map((w) => w.toLowerCase()));
    return list.filter((w) => {
      const word = w.word.toLowerCase(), stem = word.slice(0, Math.max(4, word.length - 3)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (used.has(word) || new RegExp("\\b" + stem, "i").test(w.meaning) || !fits(w)) return false;
      used.add(word); return true;
    });
  }
  async function forGame({ level, key, count, not = [], rng = null, fits = () => true }) {
    if (rng) return Cove.Room.shuffle(usable(await freeWords(level), not, fits), rng).slice(0, count);
    let own = [];
    try { own = usable(((await soon(Cove.Vocab.words(level, { all: !!auth().isTeacher }), 2500)) || []).map((w) => ({ ...w, place: w.from[0].place })), not, fits); } catch (e) { /* the free lessons below */ }
    own = Cove.freshOrder(key, own).slice(0, count);
    if (own.length === count) return own;
    try { return own.concat(Cove.freshOrder(key, usable((await soon(freeWords(level), 2500)) || [], not.concat(own.map((w) => w.word)), fits))).slice(0, count); } catch (e) { return own; }   // slow internet: the game starts without them
  }

  const strength = (w) => (w.p ? w.p.s || 0 : 0);
  const status = (w) => (!w.p ? "new" : strength(w) >= KNOWN ? "known" : "learning");

  /* ---------- The quiz ---------- */
  // Words with meanings so close that two answers could be right: never offered together
  const CLOSE = [
    ["harbours", "port"], ["province", "territory"],
    ["injured", "crushed", "damage"], ["gunpowder", "explosives"], ["enslaved", "slavery"], ["scholars", "expert", "professional"], ["symbol", "represents"], ["curve", "crooked"], ["border", "barrier"], ["independent", "sovereignty"],
    ["archaeologists", "archaeological"], ["shelter", "sanctuary", "nursery"], ["remarkable", "eye-catching"], ["demolished", "gave way"], ["embankments", "fortifications", "dam"], ["chokepoint", "channels"],
    ["notorious", "notoriously"], ["engineered", "deliberately"], ["awkward", "dilemma"], ["neglect", "indifference"], ["scrap", "traces", "footprint"], ["modest", "humbler", "stripped down"], ["density", "concentrated"], ["reclamation", "rehabilitated"], ["at stake", "stake"], ["descended", "ancestor"],
    ["obliging", "obligingly"], ["impudent", "brazenly", "nerve", "conspicuously"], ["abounded", "overrun", "surfeit"], ["sulky", "melancholy"], ["soporific", "tiresome"], ["haggard", "scrawny"], ["crumpled", "tangled"], ["occasioned", "renders"]
  ];
  const close = (a, b) => { const x = a.word.toLowerCase(), y = b.word.toLowerCase(); return x === y || a.meaning === b.meaning || CLOSE.some((g) => g.includes(x) && g.includes(y)); };
  // Rough word class from the meaning, so that the options look alike
  const kind = (w) => { const m = w.meaning.replace(/^\([^)]*\)\s*/, ""); return /^to /.test(m) ? "verb" : /^(an?|the|people|places|someone|something|things|times|money|land|water|walls)\b/i.test(m) ? "noun" : "other"; };
  const shuffle = (a) => (Cove.shuffle ? Cove.shuffle(a) : a.slice().sort(() => Math.random() - 0.5));

  function others(w, pool, n) {
    const ok = shuffle(pool.filter((x) => !close(w, x)));
    const picked = [];
    [ok.filter((x) => kind(x) === kind(w)), ok].forEach((list) => list.forEach((x) => { if (picked.length < n && !picked.includes(x) && picked.every((y) => y.meaning !== x.meaning)) picked.push(x); }));
    return picked;
  }
  const canType = (w) => /^\p{L}[\p{L}-]{2,13}$/u.test(w.word);

  function question(w, type, pool) {
    const q = { type, w, key: w.key };
    if (type === "type") return q;
    const wrong = others(w, pool, 3);
    if (wrong.length < 2) return canType(w) ? { type: "type", w, key: w.key } : null;
    q.options = shuffle([w, ...wrong]).map((x) => ({ text: type === "word" ? x.meaning : x.word, ok: x === w }));
    return q;
  }
  // ask = the words to ask about (at least 4); pool = the words the wrong answers come from
  function makeQuiz(ask, pool = ask, size = QUIZ_SIZE) {
    if (ask.length < MIN_WORDS) return [];
    const days = (w) => (w.p && w.p.d ? Math.min(14, Math.max(0, (Date.now() - new Date(w.p.d + "T12:00")) / 864e5)) : 0);
    const need = (w) => Math.random() + (!w.p ? 1 : [1.2, 0.8, 0.5, 0.1][strength(w)] + days(w) / 25);
    const chosen = ask.map((w) => [need(w), w]).sort((a, b) => b[0] - a[0]).slice(0, size).map((x) => x[1]);
    let typed = 0;
    const ladder = (w, again) => {
      const gap = w.example && w.example.exact, s = strength(w) + (again ? 1 : 0);
      if (s >= 2 && canType(w) && typed < 4) { typed++; return "type"; }
      if (s >= 1) return gap ? "gap" : again ? "word" : "meaning";
      return Math.random() < 0.5 ? "word" : "meaning";
    };
    const out = shuffle(chosen).map((w) => question(w, ladder(w), pool));
    if (out.length < size) {   // a small notebook: each word a second time, in another way
      const used = new Map(out.filter(Boolean).map((q) => [q.w, q.type]));
      let extra = shuffle(chosen).map((w) => { let t = ladder(w, true); if (t === used.get(w)) t = canType(w) ? "type" : t === "word" ? "meaning" : "word"; return question(w, t, pool); });
      const last = out[out.length - 1];
      if (last && extra[0] && extra[0].w === last.w) extra.push(extra.shift());   // not the same word twice in a row
      out.push(...extra.slice(0, size - out.length));
    }
    return out.filter(Boolean);
  }

  // Typing: capital letters, spaces and British / American spelling don't matter
  const spell = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`´]/g, "'").replace(/[\s-]+/g, " ").trim().replace(/mould/g, "mold").replace(/our/g, "or").replace(/is(e|ed|es|ing|ation)\b/g, "iz$1");
  function distance(a, b) {   // how many letters are different
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  // "right", "nearly" (one letter wrong: try again) or "wrong"
  const checkSpelling = (typed, word) => { const a = spell(typed), b = spell(word); return a === b ? "right" : b.length >= 5 && distance(a, b) === 1 ? "nearly" : "wrong"; };

  // After a quiz: a word gets one shell stronger if every answer about it was right, one weaker if not
  function record(results) {
    const d = read(), byWord = new Map();
    results.forEach(({ key, right }) => { const x = byWord.get(key) || { r: 0, w: 0 }; right ? x.r++ : x.w++; byWord.set(key, x); });
    byWord.forEach((x, key) => {
      const o = d.words[key] || { r: 0, w: 0, s: 0 };
      d.words[key] = { r: (o.r || 0) + x.r, w: (o.w || 0) + x.w, s: Math.max(0, Math.min(KNOWN, (o.s || 0) + (x.w ? -1 : 1))), d: Cove.localDate() };
    });
    if (uid() && !auth().isTeacher) { write(d); return sync(); }
    return Promise.resolve("none");
  }

  Cove.Vocab = { KEY, KNOWN, PASS, QUIZ_SIZE, MIN_WORDS, addLesson, doneLessons, allLessons, words, forGame, strength, status, makeQuiz, checkSpelling, record, sync, _test: { example, sentences, merge, close, others, kind, question, canType, CLOSE } };
})(typeof window !== "undefined" ? window : globalThis);
