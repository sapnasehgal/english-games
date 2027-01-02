/*
 * The Cove passport: one stamp per place per level.
 * Dec 13 rule (Dr. Sapna, "option A"): the stamp needs EVERY activity that exists for that
 * place and level: Listen & read (80%+), Grammar (80%+) and Writing (finished).
 * Places without grammar/writing yet only need Listen & read. When grammar/writing are added
 * for a place, add its id to EXTRA_ACTIVITIES below. Stamps already earned are kept.
 *
 *   Cove.passport.complete(id, level, activity, pct) -> records an activity ("read", "grammar",
 *        "writing"), gives the stamp when everything is done; returns { passed, stamped, missing }
 *   Cove.passport.required(id) / done(id, level) / missing(id, level)
 *
 *   Cove.PLACES                       -> the places students can explore
 *   Cove.passport.stamp(id, level, pct)  -> saves the stamp if pct >= 80; returns true if earned
 *   Cove.passport.get(id, level)      -> { pct, date } or null
 *   Cove.passport.count()             -> total stamps
 *   Cove.stampSVG(place, level, date) -> level stamp (round ink stamp with the flag)
 *   Cove.flagStampSVG(place, date, {locked, levels}) -> country stamp (postal stamp with a landmark)
 *   Cove.stageTicketSVG({ id, place, level, title, by, mic, stamp }) -> theatre ticket for The Cove Stage
 *   Cove.cinemaTicketSVG({ id, place, level, title, year, rating, tv, used }) -> ticket for The Cove Cinema; Cove.cinemaTicket(place, level) = the one for that city and level
 *   Cove.flagSVG(placeId, x, y, w, h) -> drawn flag (no emoji)
 *
 * Stamps are kept in this browser (localStorage) until student login (Supabase) is added.
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const KEY = "cove-passport";
  const PASS = 80;
  const LEVELS = ["A2", "B1", "B2", "C1", "C2"];

  Cove.PLACES = [
    { id: "london",   name: "London",   country: "United Kingdom", flag: "🇬🇧", color: "#075384", ready: true },
    { id: "newyork",  name: "New York", country: "USA",            flag: "🇺🇸", color: "#0E8FB3", ready: true },
    { id: "novascotia", name: "Halifax", country: "Nova Scotia, Canada",   flag: "🇨🇦", color: "#3EAA85", ready: true },
    { id: "seoul",    name: "Seoul",    country: "South Korea",    flag: "🇰🇷", color: "#8E74C8", ready: true },
    { id: "singapore", name: "Singapore", country: "Singapore", color: "#D99A1E", flag: "🇸🇬", ready: true },
    { id: "malta",    name: "Malta",    country: "Malta",          flag: "🇲🇹", color: "#C95C54", ready: true },
    { id: "gibraltar", name: "Gibraltar", country: "Gibraltar", color: "#6E9B63", flag: "🇬🇮", ready: true },
    { id: "jamaica",  name: "Kingston", country: "Jamaica",        flag: "🇯🇲", color: "#1E9E5A", ready: true },
  ];
  /* CINEMA SOUVENIRS (Dec 25, 2026, Dr. Sapna): YouTube doesn't allow a trailer to be the prize (nobody may have to pay or finish
     something to watch a video), so the prize for a Cove Cinema ticket is ours: the show, the quiz and, with the FIRST ticket of
     every level in any city, a souvenir for the student's avatar. The trailers are open to everybody on videos.html.
     Drawings: SOUVENIRS in shared/avatar-maker.js (same ids). Saved with the avatar: custom.souvenirs = ["popcorn", …] */
  Cove.SOUVENIRS = [
    { id: "popcorn", level: "A2", name: "Popcorn", some: "popcorn" },
    { id: "drink", level: "B1", name: "Fizzy drink", some: "a fizzy drink" },
    { id: "sunglasses", level: "B2", name: "Star sunglasses", some: "star sunglasses" },
    { id: "camera", level: "C1", name: "Film camera", some: "a film camera" },
    { id: "award", level: "C2", name: "Film award", some: "a film award" },
  ];
  /* THE COVE STAGE (Dec 25, 2026, Dr. Sapna): short talks, funny or uplifting, for level B1 and up (the shows: shared/stage-talks.json).
     The same YouTube rules as for the cinema: every talk is open to everybody on videos.html, and nobody gets anything for watching one.
     A THEATRE TICKET = a finished Speaking activity (any lesson) at that place and level; "cove" = the opening shows, open to everybody from that level on.
     (Until Dec 26 it was a "stage pass", and the code still says pass. Dr. Sapna: "Shouldn't it be a ticket?" Yes: the audience has tickets, a pass is for people who work behind the stage.)
     The prize for the student's avatar comes with their OWN one-minute talk on the stage: the first one at each level.
     An own talk is saved like a stamp (place "stage:london", level "B1"), so it syncs through passport_stamps, like the country stamps. */
  Cove.STAGE_SHOWS = { cove: ["B1", "B2", "C1", "C2"], london: ["B1", "B2", "C1", "C2"], newyork: ["B1", "B2", "C1", "C2"], novascotia: ["B1", "B2", "C1", "C2"], seoul: ["B1", "B2", "C1", "C2"], singapore: ["B1", "B2", "C1", "C2"], malta: ["B1", "B2", "C1", "C2"], gibraltar: ["B1", "B2", "C1", "C2"], jamaica: ["B1", "B2", "C1", "C2"] };
  Cove.STAGE_PRIZES = [
    { id: "microphone", level: "B1", name: "Microphone", some: "a microphone" },
    { id: "flowers", level: "B2", name: "Flowers", some: "a bunch of flowers" },
    { id: "tophat", level: "C1", name: "Top hat", some: "a top hat" },
    { id: "curtains", level: "C2", name: "Your own stage", some: "your own stage" },
  ];
  // Places that have Grammar and Writing activities (all four levels). Keep this up to date!
  const EXTRA_ACTIVITIES = {
    london: ["grammar", "writing", "speaking"],
    newyork: ["grammar", "writing", "speaking"],
    jamaica: ["grammar", "writing", "speaking"],
    novascotia: ["grammar", "writing", "speaking"],
    seoul: ["grammar", "writing", "speaking"],
    singapore: ["grammar", "writing", "speaking"],
    malta: ["grammar", "writing", "speaking"],
    gibraltar: ["grammar", "writing", "speaking"]
  };
  const ACT_KEY = "cove-activities";
  Cove.ACTIVITY_NAMES = { read: "🎧 Listen & read", grammar: "✏️ Grammar", writing: "📝 Writing", speaking: "🎤 Speaking" };
  Cove.ACTIVITY_PAGES = { read: "index.html", grammar: "grammar.html", writing: "writing.html", speaking: "speaking.html" };
  /* LESSON 2+ (Dec 23, Dr. Sapna): more lessons per place and level. ?lesson=2 on every lesson page;
     files <level>-2.json, grammar-<level>-2.json, writing-<level>-2.json, speaking-<level>-2.json;
     sources.json keys "read-2", "grammar-2"…; progress = activity "read-2" etc. Lesson 2+ gives
     points, ✓ ticks and a writing card, but NO stamp. Add a place here once ALL its levels are built. */
  Cove.LESSON_COUNT = { london: 2, newyork: 2, novascotia: 2, seoul: 2, singapore: 2, malta: 2, gibraltar: 2, jamaica: 2 };
  /* HIDDEN LESSONS (Dec 24, Dr. Sapna; Lesson 4: Dec 31): Lessons 3 and 4 are built, but open for students one city at a time.
     Logged-in teachers already see it, with a 👀. To open a city: change its number in LESSON_COUNT to 3. */
  Cove.LESSON_READY = { london: 4, newyork: 4, novascotia: 4, seoul: 4, singapore: 4, malta: 4, gibraltar: 4, jamaica: 4 };
  /* THE POEM (Dec 25, 2026; Dr. Sapna: "Have kids write a poem?"): one extra writing activity at every level, in New York, where Amanda Gorman read
     "An Ode We Owe" at the United Nations, and in London (Dec 26), a guided one with the step "Sound": rhythm, rhyme and other effects. It uses the writing page and everything behind it (My work, feedback, card, Story Wall), without a stamp.
     Inside, it has the lesson number 9: writing-<level>-9.json, sources "writing-9", activity "writing-9", notes.lesson 9. For MEMBERS, like Lesson 3 (Dr. Sapna).
     The finished poem can be performed on The Cove Stage (open mic: stage.html?poem=<level>&place=<place>). */
  Cove.POEM = 9;
  Cove.POEM_PLACES = ["newyork", "london"];
  Cove.hasPoem = (id) => Cove.POEM_PLACES.includes(id);
  Cove.poemStage = (id) => (id === "newyork" ? "poem" : "poem-" + id);   // a performed poem is saved as "stage:poem" (New York) or "stage:poem-london"
  Cove.poemPlace = (stage) => Cove.POEM_PLACES.find((id) => Cove.poemStage(id) === stage) || null;
  Cove.lessonName = (n) => (n === Cove.POEM ? "Poem" : "Lesson " + n);
  const teacherHere = () => { try { return !!(JSON.parse(localStorage.getItem("cove-profile-cache")) || {}).teacher; } catch (e) { return false; } };
  Cove.lessonHidden = (id, n) => n !== Cove.POEM && n > (Cove.LESSON_COUNT[id] || 1);
  // In the free cities, visitors see a 🔒 on the lessons for members (FREE.lessons in cove-auth.js).
  // A free account, or a pass that has ended (update 19), sees it on every lesson that isn't free.
  const notMember = () => { const a = Cove.Auth.state; return !!((a.user || Cove.Auth.cachedProfile()) && !a.isTeacher && a.access && a.access.member === false); };
  Cove.lessonLocked = (id, n) => {
    const link = "lessons/index.html?place=" + id;
    if (!Cove.isFreePage || Cove.isFreePage(link + (n > 1 ? "&lesson=" + n : ""))) return false;
    if (Cove.Auth.state.user || Cove.Auth.cachedProfile()) return notMember();
    return n > 1 && Cove.isFreePage(link);
  };
  Cove.lessonMark = (id, n) => (Cove.lessonHidden(id, n) ? " 👀" : Cove.lessonLocked(id, n) ? " 🔒" : "");
  Cove.lessonNote = (id, n) => (Cove.lessonHidden(id, n) ? `Only teachers can see Lesson ${n}. Students can't open it yet.` : Cove.lessonLocked(id, n) ? `${n === Cove.POEM ? "Writing a poem" : "Lesson " + n} is for members${notMember() ? "" : ": log in to open it"}.` : "");
  Cove.lessonsFor = (id) => Math.max(Cove.LESSON_COUNT[id] || 1, teacherHere() ? Cove.LESSON_READY[id] || 1 : 1);
  Cove.lessonNo = function () {
    const q = new URLSearchParams(global.location ? global.location.search : ""), id = q.get("place");
    const n = parseInt(q.get("lesson"), 10) || 1;
    if (n === Cove.POEM) return Cove.hasPoem(id) && /\/writing(\.html)?$/.test(global.location.pathname) ? n : 1;
    return n >= 1 && n <= (id ? Cove.lessonsFor(id) : 9) ? n : 1;   // a hidden lesson opens Lesson 1 for students
  };
  Cove.lessonSuffix = (n) => (n > 1 ? "-" + n : "");
  Cove.lessonQuery = (n) => (n > 1 ? "&lesson=" + n : "");
  Cove.theatre = (id) => (id === "newyork" ? "theater" : "theatre");   // American spelling in New York
  // The Cove Stage comes after Speaking (Dec 26, Dr. Sapna: "when are students going to use it?"): 🎫 = the ticket is ready, ✓ = own talk given.
  // Only where this city has a show at this level. The stage needs a login, so visitors see a 🔒.
  Cove.stageMark = (id, level) => {
    const s = Cove.stage, a = Cove.Auth, inside = !!(a && (a.state.user || a.cachedProfile()));
    if (!s.has(id, level)) return null;
    if (teacherHere() || (a && a.state.isStaff)) return { state: "teacher", mark: "", note: "Teachers can open every show" };
    if (!inside) return { state: "login", mark: " 🔒", note: "The Cove Stage is for students with a login" };
    return s.talk(id, level) ? { state: "done", mark: " ✓", note: "You have given your talk here" }
      : s.pass(id, level) ? { state: "pass", mark: " 🎫", note: `Your ${Cove.theatre(id)} ticket is ready!` } : { state: "no", mark: "", note: `Finish Speaking, and you get your ${Cove.theatre(id)} ticket` };
  };
  // One line for a city card on the map: the show at the student's level, or the nearest one below (visitors and teachers always see a show)
  Cove.stageRowHTML = (id, level) => {
    const upTo = LEVELS.slice(0, LEVELS.indexOf(level) + 1).reverse().find((l) => Cove.stage.has(id, l)), lv = upTo || LEVELS.find((l) => Cove.stage.has(id, l)), s = lv && Cove.stageMark(id, lv);
    if (!s || (!upTo && s.state !== "login" && s.state !== "teacher")) return "";
    const show = `stage.html?place=${id}&level=${lv}`, link = (href, text) => `<a href="${href}" title="${s.note}">${text}</a>`;
    return `<div class="acts lesson-n stage-line"><span class="ln">🎭 The Cove Stage${s.mark === " 🔒" ? s.mark : ""}</span>${
      s.state === "done" ? link(show, `Your ${lv} talk <b class="tick">✓</b>`) : s.state === "pass" ? link(show, `🎫 Your ${lv} ${Cove.theatre(id)} ticket is ready!`)
      : s.state === "no" ? link(`lessons/speaking.html?place=${id}&level=${lv}`, `Finish 🎤 Speaking ${lv} to get the ticket`) : link(show, `The ${lv} show`)}</div>`;
  };
  // Activity links for the top of a lesson page (relative to lessons/). Speaking only where it exists.
  // With more than one lesson at this place: Lesson 1 / Lesson 2 tabs first.
  Cove.activityLinksHTML = function (id, level, here, n) {
    n = n || 1;
    const list = ["read", "grammar", "writing"].concat((EXTRA_ACTIVITIES[id] || []).includes("speaking") ? ["speaking"] : []);
    const count = Cove.lessonsFor(id);
    const mark = (k) => Cove.lessonMark(id, k), note = (k) => (Cove.lessonNote(id, k) ? ` title="${Cove.lessonNote(id, k)}"` : "");
    const tabs = count > 1 ? Array.from({ length: count }, (_, i) => i + 1).map((k) => k === n
      ? `<a class="here lesson-tab" href="#" style="background:${"#0E8FB3"}"${note(k)}>📘 Lesson ${k}${mark(k)}</a>`
      : `<a class="lesson-tab" href="${Cove.ACTIVITY_PAGES[here] || "index.html"}?place=${id}&level=${level}${Cove.lessonQuery(k)}" style="border:2px solid #0E8FB3"${note(k)}>📘 Lesson ${k}${mark(k)}</a>`).join("")
      + (Cove.hasPoem(id) ? (n === Cove.POEM ? `<a class="here lesson-tab" href="#" style="background:#0E8FB3"${note(Cove.POEM)}>📜 Poem${mark(Cove.POEM)}</a>` : `<a class="lesson-tab" href="writing.html?place=${id}&level=${level}&lesson=${Cove.POEM}" style="border:2px solid #0E8FB3"${note(Cove.POEM)}>📜 Poem${mark(Cove.POEM)}</a>`) : "")
      + (Cove.lessonHidden(id, n) ? `<span class="only-teachers" style="flex-basis:100%;font-size:14px;font-weight:700">👀 ${Cove.lessonNote(id, n)}</span>` : `<span style="flex-basis:100%;height:0"></span>`) : "";
    if (n === Cove.POEM) return tabs;   // a poem is only for writing
    return tabs + list.map((k) => k === here
      ? `<a class="here" href="#">${Cove.ACTIVITY_NAMES[k].replace("&", "&amp;")}</a>`
      : `<a href="${Cove.ACTIVITY_PAGES[k]}?place=${id}&level=${level}${Cove.lessonQuery(n)}">${Cove.ACTIVITY_NAMES[k].replace("&", "&amp;")}</a>`).join("")
      + ((s) => (s ? `<a class="stage-tab" href="../stage.html?place=${id}&level=${level}" title="${s.note}">🎭 The Cove Stage${s.mark}</a>` : ""))(Cove.stageMark(id, level));
  };
  Cove.hasActivity = (id, activity) => activity === "read" || (EXTRA_ACTIVITIES[id] || []).includes(activity);
  Cove.LEVELS = LEVELS;
  Cove.PASS_MARK = PASS;

  const readActs = () => { try { return JSON.parse(localStorage.getItem(ACT_KEY)) || {}; } catch (e) { return {}; } };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const normalizeLevel = (level) => LEVELS.includes(String(level || '').toUpperCase()) ? String(level).toUpperCase() : Cove.level.get();

  Cove.stage = {
    has: (id, level) => (Cove.poemPlace(id) ? LEVELS.includes(level) : (Cove.STAGE_SHOWS[id] || []).includes(level)),   // "poem" = the open mic: the student's own poem
    pass(id, level) { return this.has(id, level) && (id === "cove" || Object.keys(Cove.passport.done(id, level)).some((k) => /^speaking(-\d)?$/.test(k))); },
    talk: (id, level) => Cove.passport.get("stage:" + id, level),   // the student's own talk after this show: { date } or null
    prizes() {
      const p = read(), top = Math.max(-1, ...Object.keys(Cove.STAGE_SHOWS).concat(Cove.POEM_PLACES.map(Cove.poemStage)).flatMap((id) => Object.keys(p["stage:" + id] || {}).map((l) => LEVELS.indexOf(l))));
      return Cove.STAGE_PRIZES.filter((s) => LEVELS.indexOf(s.level) <= top);
    },
    giveTalk(id, level) {   // returns the prizes that are new
      const before = this.prizes().length, auth = Cove.Auth;
      if (!this.has(id, level) || (auth && auth.state.isStaff)) return [];
      if (!this.talk(id, level)) {
        Cove.passport.stamp("stage:" + id, level, 100);
        if (auth && auth.state.user && auth.saveStamp) auth.saveStamp("stage:" + id, level, 100).catch(() => {});
      }
      return this.prizes().slice(before);
    },
  };

  Cove.passport = {
    get(id, level) { const p = read(); return (p[id] && p[id][level]) || null; },
    availableLevels(targetLevel) {
      const target = normalizeLevel(targetLevel);
      const end = LEVELS.indexOf(target);
      return end >= 0 ? LEVELS.slice(0, end + 1) : ["A2"];
    },
    stamp(id, level, pct, targetLevel) {
      if (pct < PASS) return false;
      const p = read();
      p[id] = p[id] || {};
      const old = p[id][level];
      p[id][level] = { pct: Math.max(pct, old ? old.pct : 0), date: old ? old.date : Cove.localDate() };
      localStorage.setItem(KEY, JSON.stringify(p));
      return true;
    },
    // The country stamp comes with a city's A2 stamp and is KEPT for good. It goes up ONE LEVEL AT A TIME (Dec 24, Dr. Sapna):
    // each next level finished there (B1, then B2…) = an UPGRADED stamp and a new Cove Cinema ticket. (Before, it needed every
    // level up to the student's own level at once.) No gaps: C1 counts only when A2, B1 and B2 are done too.
    // Each step is saved as a stamp row "country:<id>" with level = the top level of the range,
    // so it syncs through the passport_stamps table (no new table).
    countryRecords(id) {
      const rec = read()["country:" + id] || {};
      return LEVELS.filter((l) => rec[l]).map((l) => ({ top: l, date: rec[l].date }));
    },
    recordCountry(id) {
      const p = read(), place = p[id] || {}, country = Object.assign({}, p["country:" + id]), added = [];
      let date = "";
      for (const level of LEVELS) {
        if (!place[level]) break;
        if ((place[level].date || "") > date) date = place[level].date;   // the day the last of these levels was finished
        if (!country[level]) { country[level] = { pct: 100, date: date || Cove.localDate() }; added.push(level); }
      }
      if (!added.length) return;
      p["country:" + id] = country;
      localStorage.setItem(KEY, JSON.stringify(p));
      const auth = Cove.Auth;
      if (auth && auth.state && auth.state.user && auth.saveStamp && !auth.state.isStaff)
        added.forEach((level) => auth.saveStamp("country:" + id, level, 100, country[level].date).catch(() => {}));
    },
    // The best country stamp so far: { date, top, levels: "A2–B2", times } or null
    countryComplete(id) {
      this.recordCountry(id);
      const recs = this.countryRecords(id);
      if (!recs.length) return null;
      const best = recs[recs.length - 1];
      return { date: best.date, top: best.top, levels: best.top === "A2" ? "A2" : "A2–" + best.top, times: recs.length };
    },
    // Cinema souvenirs: every level for which the student has a country stamp (or an upgrade), in any city
    souvenirs() {
      Cove.PLACES.forEach((pl) => this.recordCountry(pl.id));
      const top = Math.max(-1, ...Cove.PLACES.map((pl) => Math.max(-1, ...this.countryRecords(pl.id).map((r) => LEVELS.indexOf(r.top)))));
      return Cove.SOUVENIRS.filter((s) => LEVELS.indexOf(s.level) <= top);
    },
    // Advanced Explorer (Dec 23, Dr. Sapna): the first B2 / C1 / C2 round stamp anywhere gives a new
    // passport cover: B2 Sapphire "Advanced Explorer", C1 Platinum, C2 Diamond (never gold!).
    tier() {
      const p = read();
      let best = -1;
      Cove.PLACES.forEach((pl) => LEVELS.forEach((l, i) => { if (p[pl.id] && p[pl.id][l] && i > best) best = i; }));
      return best >= 4 ? "C2" : best === 3 ? "C1" : best === 2 ? "B2" : null;
    },
    required(id) { return ["read"].concat(EXTRA_ACTIVITIES[id] || []); },
    done(id, level) { const a = readActs(); return (a[id] && a[id][level]) || {}; },
    missing(id, level) { const d = this.done(id, level); return this.required(id).filter((k) => !d[k]); },
    // Record a finished activity. Grammar and Listen & read need 80%; writing counts when finished.
    complete(id, level, activity, pct) {
      const hadPass = Cove.stage.pass(id, level), result = this.record(id, level, activity, pct);
      result.stagePass = !hadPass && Cove.stage.pass(id, level);
      return result;
    },
    record(id, level, activity, pct) {
      if (Cove.Use) Cove.Use.activity(level, activity, pct);   // the numbers for the Teacher page
      const base = String(activity).split("-")[0];
      const passed = base === "writing" || base === "speaking" || pct >= PASS;
      if (base !== activity) {   // Lesson 2+: points and ✓ ticks, no stamp
        if (passed) {
          const a = readActs();
          a[id] = a[id] || {}; a[id][level] = a[id][level] || {};
          const old = a[id][level][activity];
          a[id][level][activity] = { pct: Math.max(pct || 0, old ? old.pct : 0), date: old ? old.date : Cove.localDate() };
          localStorage.setItem(ACT_KEY, JSON.stringify(a));
          const auth = Cove.Auth;
          if (auth && auth.state && auth.state.user && auth.saveActivity) auth.saveActivity(id, level, activity, pct || 0).catch(() => {});
        }
        return { passed, stamped: false, already: false, missing: [], lesson: Number(activity.split("-")[1]) };
      }
      const result = { passed, stamped: false, already: !!this.get(id, level), missing: [] };
      if (passed) {
        const a = readActs();
        a[id] = a[id] || {}; a[id][level] = a[id][level] || {};
        const old = a[id][level][activity];
        a[id][level][activity] = { pct: Math.max(pct || 0, old ? old.pct : 0), date: old ? old.date : Cove.localDate() };
        localStorage.setItem(ACT_KEY, JSON.stringify(a));
        const auth = Cove.Auth;
        if (auth && auth.state && auth.state.user && auth.saveActivity) auth.saveActivity(id, level, activity, pct || 0).catch(() => {});
      }
      result.missing = this.missing(id, level);
      if (!result.already && !result.missing.length) {
        result.countryBefore = this.countryRecords(id).length;
        result.souvenirsBefore = this.souvenirs().length;
        result.tierBefore = this.tier();
        const readPct = (this.done(id, level).read || {}).pct || PASS;
        this.stamp(id, level, readPct);
        result.stamped = true;
        const auth = Cove.Auth;
        if (auth && auth.state && auth.state.user) auth.saveStamp(id, level, readPct).catch(() => {});
      }
      return result;
    },
    count(targetLevel) {
      const p = read();
      const available = this.availableLevels(targetLevel);
      let total = 0;
      Cove.PLACES.forEach((place) => {
        available.forEach((level) => { if (p[place.id] && p[place.id][level]) total++; });
        if (this.countryComplete(place.id)) total++;
      });
      return total;
    },
  };

  /* What to show after an activity: the new stamp, or which activities are still needed.
     Links are relative to the lessons/ folder. */
  Cove.stampStatusHTML = (place, level, result, targetLevel) => statusHTML(place, level, result, targetLevel) +
    (result.stagePass && Cove.Auth && Cove.Auth.state.user ? `<div class="stamp-status stage-pass"><div style="max-width:344px;margin:4px auto 14px;filter:drop-shadow(0 7px 10px rgba(3,34,56,.2))">${Cove.stageTicketSVG({ id: `${place.id}-${level}`, place: place.id, level, title: "Tonight in " + place.name, by: "a guest star, and then you!" })}</div>
      <p>🎭 Your talk also won you a <b>${Cove.theatre(place.id)} ticket</b>: the ${place.name} ${level} show is open for you on The Cove Stage! Play the quiz, then step into the spotlight yourself. Your minute on stage is worth <b>50 points</b>, and your first time at each level wins you a prize for your avatar.</p><p><a class="btn ghost" href="../stage.html?place=${place.id}&level=${level}">Go to the show</a></p></div>` : "");
  const statusHTML = function (place, level, result, targetLevel) {
    if (result.lesson) {
      if (!result.passed) return "";
      if (result.lesson === Cove.POEM) return `<div class="stamp-status"><p><b>📜 Your poem ✓</b></p><p class="note">Poems give you points (your stamps come from Lesson 1). A final copy unlocks a new collector card!</p></div>`;
      const n = result.lesson, done = Cove.passport.done(place.id, level);
      const acts = Cove.passport.required(place.id);
      const left = acts.filter((k) => !done[k + "-" + n]);
      return `<div class="stamp-status"><p><b>📘 Lesson ${n}: ${acts.filter((k) => done[k + "-" + n]).map((k) => Cove.ACTIVITY_NAMES[k] + " ✓").join(" · ")}</b></p>
        ${left.length ? `<p>Still to do in Lesson ${n}:</p><p class="row" style="justify-content:center">${left.map((k) => `<a class="btn ghost" href="${Cove.ACTIVITY_PAGES[k]}?place=${place.id}&level=${level}&lesson=${n}">${Cove.ACTIVITY_NAMES[k]}</a>`).join("")}</p>` : `<p>🎉 You finished every activity in ${place.name} Lesson ${n} (${level})!</p>`}
        <p class="note">Lesson ${n} gives you points and ✓ ticks (your stamps come from Lesson 1).${acts.includes("writing") ? " A final copy of your writing unlocks a new collector card!" : ""}</p></div>`;
    }
    const q = `?place=${place.id}&level=${level}`;
    const stampBox = (svg, w) => `<div class="big-stamp land" style="width:${w}px;margin:6px auto 10px">${svg}</div>`;
    if (result.stamped) {
      const saved = Cove.passport.get(place.id, level) || {};
      const before = result.countryBefore || 0;
      const flag = Cove.passport.countryComplete(place.id);
      const newFlag = flag && flag.times > before;
      const tier = Cove.passport.tier();
      const newTier = tier && tier === level && (result.tierBefore || null) !== tier;
      const TIER = Cove.PASSPORT_TIERS[tier] || {};
      const gifts = Cove.passport.souvenirs().slice(result.souvenirsBefore), tickets = flag ? flag.times - before : 0,   // B1 finished before A2: two steps at once
        steps = flag ? Cove.LEVELS.slice(Math.max(0, Cove.LEVELS.indexOf(flag.top) - tickets + 1), Cove.LEVELS.indexOf(flag.top) + 1) : [];
      return `<div class="stamp-status">${stampBox(Cove.stampSVG(place, level, saved.date), 170)}
        <h2>You earned the ${place.name} ${level} stamp!</h2>
        ${newFlag ? `${stampBox(Cove.flagStampSVG(place, flag.date, { levels: flag.levels, times: flag.times, top: flag.top }), 170)}<h2>${flag.times > 1 ? `Your ${Cove.stampCountry(place)} country stamp is UPGRADED!` : `You earned the ${Cove.stampCountry(place)} country stamp!`}</h2>
          ${Cove.Auth && Cove.Auth.state.user ? `<p>🎟️ It comes with ${tickets > 1 ? tickets + " new tickets" : "a new ticket"} for <a href="../cinema.html" style="color:var(--deep-sea);font-weight:900">The Cove Cinema</a>!</p>${steps.map((l) => `<div class="new-ticket" style="max-width:344px;margin:4px auto 14px;filter:drop-shadow(0 7px 10px rgba(3,34,56,.2))">${Cove.cinemaTicket(place.id, l)}</div>`).join("")}${gifts.length ? `<p>🎁 You also won ${gifts.length > 1 ? "souvenirs" : "a souvenir"} for your avatar: <b>${gifts.map((g) => g.some).join(" and ")}</b>! <a href="../profile.html#souvenirs" style="color:var(--deep-sea);font-weight:900">Put ${gifts.length > 1 ? "them" : "it"} on</a></p>` : ""}` : ""}` : ""}
        ${newTier ? `<p class="tier-news" style="margin:8px auto;max-width:460px;padding:10px 14px;border-radius:16px;background:${TIER.bg};color:#fff;font-weight:800">🛂 ${TIER.news}</p>` : ""}
        <p><a class="btn primary" href="../passport.html">See my passport</a></p></div>`;
    }
    if (result.already) return `<p class="stamp-status note">🛂 You already have the ${place.name} ${level} stamp.</p>`;
    if (!result.passed) return "";
    const done = Cove.passport.required(place.id).filter((k) => !result.missing.includes(k));
    return `<div class="stamp-status"><p><b>${done.map((k) => Cove.ACTIVITY_NAMES[k] + " ✓").join(" · ")}</b></p>
      <p>To earn the ${place.name} ${level} passport stamp, also finish:</p>
      <p class="row" style="justify-content:center">${result.missing.map((k) => `<a class="btn ghost" href="${Cove.ACTIVITY_PAGES[k]}${q}">${Cove.ACTIVITY_NAMES[k]}</a>`).join("")}</p>
      <p class="note">${result.missing.some((k) => k === "read" || k === "grammar") ? "Grammar and Listen &amp; read need 80% or more. " : ""}${result.missing.includes("writing") ? "Writing counts when you finish all five steps. " : ""}${result.missing.includes("speaking") ? "Speaking counts when you finish your practice talk." : ""}</p></div>`;
  };

  /* 📚 Sources box at the bottom of every lesson activity (lessons/*.html).
     Sources live in lessons/content/<place>/sources.json:
       { "accessed": "14 December 2026", "levels": { "A2": { "read": [ {who,title,url}, … ], "grammar": […], "writing": ["original", …], "speaking": […] } } }
     "original" = the model text was written for The Teaching Cove. Use ORIGINAL sources (museums, official sites,
     government, UNESCO, encyclopedias), never Wikipedia. The first source is shown; the rest open under "more sources". */
  /* Cambridge exam labels (Dec 18, 2026). Each level = one Cambridge English Qualification.
     A writing task gets an exam part ONLY where it really matches that exam's task (checked against the
     Cambridge handbooks: A2 Key P6 message / P7 story; B1 Preliminary P1 email, P2 article or story;
     B2 First P1 essay, P2 article/email/letter/report/review; C1 Advanced P1 essay, P2 email/letter/proposal/report/review;
     C2 Proficiency P1 essay on two texts, P2 article/letter/report/review). Otherwise: "Writing at <exam> level". */
  Cove.EXAMS = { A2: "A2 Key", B1: "B1 Preliminary", B2: "B2 First", C1: "C1 Advanced", C2: "C2 Proficiency" };
  const EXAM_WRITING = {
    london: { A2: "Writing Part 7 (story)", B1: "Writing Part 2 (story)" },
    "london-2": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (article)", B2: "Writing Part 1 (essay)", C1: "Writing Part 2 (report)", C2: "Writing Part 2 (review)" },
    newyork: { B1: "Writing Part 2 (article)", B2: "Writing Part 2 (article)", C1: "Writing Part 1 (essay)", C2: "Writing Part 2 (article)" },
    "newyork-2": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (story)", B2: "Writing Part 2 (review)", C1: "Writing Part 2 (proposal)", C2: "Writing Part 2 (letter)" },
    novascotia: { C2: "Writing Part 2 (article)" },
    "novascotia-2": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (article)", B2: "Writing Part 2 (report)", C1: "Writing Part 2 (letter)", C2: "Writing Part 2 (report)" },
    "seoul-2": { A2: "Writing Part 6 (email)", B1: "Writing Part 1 (email)", B2: "Writing Part 2 (letter)", C1: "Writing Part 1 (essay)", C2: "Writing Part 2 (article)" },
    "singapore-2": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (story)", B2: "Writing Part 1 (essay)", C1: "Writing Part 2 (review)", C2: "Writing Part 2 (review)" },
    "malta-2": { A2: "Writing Part 7 (story)", B1: "Writing Part 1 (email)", B2: "Writing Part 2 (article)", C1: "Writing Part 2 (letter)", C2: "Writing Part 2 (letter)" },
    "gibraltar-2": { A2: "Writing Part 7 (story)", B1: "Writing Part 2 (story)", B2: "Writing Part 2 (email)", C1: "Writing Part 1 (essay)" },
    // Lesson 3 (Dec 24). No label where the exam has no such task (comic scene, spoof letter, B2 story, C1 article or profile)
    "london-3": { A2: "Writing Part 7 (story)", B1: "Writing Part 1 (email)", B2: "Writing Part 2 (article)", C1: "Writing Part 1 (essay)" },
    "newyork-3": { A2: "Writing Part 7 (story)", B1: "Writing Part 1 (email)", B2: "Writing Part 1 (essay)", C2: "Writing Part 2 (report)" },
    "novascotia-3": { A2: "Writing Part 7 (story)", B1: "Writing Part 2 (article)", B2: "Writing Part 2 (letter)", C1: "Writing Part 2 (review)" },
    "seoul-3": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (article)", B2: "Writing Part 1 (essay)", C1: "Writing Part 2 (review)", C2: "Writing Part 2 (review)" },
    "singapore-3": { A2: "Writing Part 7 (story)", B1: "Writing Part 2 (article)", B2: "Writing Part 2 (letter)", C1: "Writing Part 2 (report)" },
    "malta-3": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (story)", C1: "Writing Part 1 (essay)", C2: "Writing Part 1 (essay)" },
    "gibraltar-3": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (article)", B2: "Writing Part 2 (report)", C1: "Writing Part 2 (proposal)", C2: "Writing Part 2 (article)" },
    "jamaica-3": { A2: "Writing Part 6 (email)", B1: "Writing Part 1 (email)", C2: "Writing Part 2 (article)" },
    "jamaica-2": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (article)", B2: "Writing Part 2 (report)", C1: "Writing Part 2 (proposal)", C2: "Writing Part 2 (article)" },
    // Lesson 4 (Dec 31). No label where the exam has no such task (B2 story, C1 article or guide, C2 email, story, diary, speech or memoir)
    "london-4": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (article)", C2: "Writing Part 2 (letter)" },
    "newyork-4": { A2: "Writing Part 7 (story)", B1: "Writing Part 1 (email)", B2: "Writing Part 2 (review)", C1: "Writing Part 2 (report)" },
    "novascotia-4": { A2: "Writing Part 6 (email)", B1: "Writing Part 1 (email)", B2: "Writing Part 2 (letter)", C1: "Writing Part 2 (report)", C2: "Writing Part 2 (letter)" },
    "seoul-4": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (article)", B2: "Writing Part 2 (article)", C2: "Writing Part 2 (letter)" },
    "singapore-4": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (article)", B2: "Writing Part 1 (essay)", C1: "Writing Part 2 (report)" },
    "malta-4": { A2: "Writing Part 7 (story)", B1: "Writing Part 2 (story)", B2: "Writing Part 2 (letter)", C1: "Writing Part 2 (proposal)" },
    "gibraltar-4": { A2: "Writing Part 7 (story)", B1: "Writing Part 1 (email)", C1: "Writing Part 2 (letter)" },
    "jamaica-4": { A2: "Writing Part 6 (email)", B1: "Writing Part 2 (story)", B2: "Writing Part 2 (article)" },
    seoul: { B1: "Writing Part 2 (article)", B2: "Writing Part 2 (article)", C1: "Writing Part 1 (essay)" },
    singapore: { B1: "Writing Part 1 (email)", B2: "Writing Part 2 (article)", C1: "Writing Part 1 (essay)" },
    malta: { B2: "Writing Part 1 (essay)", C1: "Writing Part 1 (essay)" },
    gibraltar: { B2: "Writing Part 2 (article)", C1: "Writing Part 1 (essay)" },
    jamaica: { B2: "Writing Part 2 (article)", C2: "Writing Part 2 (article)" },
  };
  // Shown as "Good practice for: …" so students (and native-speaker children) don't think it IS the exam
  Cove.examLabel = function (placeId, level, activity) {
    const suf = String(activity).includes("-") ? "-" + String(activity).split("-")[1] : "";
    if (suf === "-" + Cove.POEM) return "";   // no exam asks for a poem
    activity = String(activity).split("-")[0];
    if (suf) placeId = placeId + suf;   // EXAM_WRITING["london-2"] for Lesson 2 writing tasks
    const exam = Cove.EXAMS[level];
    if (!exam) return "";
    const g = `Good practice for: Cambridge ${exam}`;
    if (activity === "read") return `${g} (Reading and Listening)`;
    if (activity === "grammar") return `${g} (Grammar)`;
    if (activity === "writing") { const part = (EXAM_WRITING[placeId] || {})[level]; return part ? `${g} · ${part}` : `${g} (Writing)`; }
    if (activity === "speaking") return level === "A2" ? `${g} (Speaking)` : `${g} (Speaking: the long turn)`;
    return "";
  };
  // The chip opens a small explanation on hover, keyboard focus or tap (a title tooltip doesn't work on phones)
  Cove.showExamTag = function (placeId, level, activity) {
    const text = Cove.examLabel(placeId, level, activity);
    const after = document.getElementById("sub") || document.getElementById("title");
    if (!after) return;
    if (!document.getElementById("examTagStyle")) {
      const st = document.createElement("style"); st.id = "examTagStyle";
      st.textContent = `
        #examTag { position: relative; display: inline-flex; align-items: center; gap: 6px; margin: 2px 0 10px; padding: 4px 12px; border-radius: 999px; background: #EAF8FC; color: var(--deep-sea, #075384); font-size: 13px; font-weight: 800; cursor: help; outline: none; }
        #examTag:focus-visible { box-shadow: 0 0 0 3px var(--cove-blue, #1BBBE2); }
        #examTag .i { display: inline-grid; place-items: center; width: 17px; height: 17px; border-radius: 50%; background: var(--deep-sea, #075384); color: #fff; font-size: 11px; font-style: normal; font-weight: 900; }
        #examTag .tip { display: none; position: absolute; z-index: 50; left: 0; top: calc(100% + 8px); width: min(340px, 80vw); padding: 12px 14px; border-radius: 14px; background: #fff; color: #23384a; box-shadow: 0 10px 28px rgba(7,40,64,.22); font-size: 14px; font-weight: 600; line-height: 1.5; cursor: auto; }
        #examTag .tip::before { content: ""; position: absolute; left: 22px; top: -7px; border: 7px solid transparent; border-top: 0; border-bottom-color: #fff; }
        #examTag .tip a { color: var(--deep-sea, #075384); font-weight: 900; }
        #examTag:hover .tip, #examTag:focus-within .tip, #examTag.open .tip { display: block; }`;
      document.head.appendChild(st);
    }
    let tag = document.getElementById("examTag");
    if (!tag) {
      tag = document.createElement("p");
      tag.id = "examTag"; tag.tabIndex = 0;
      after.insertAdjacentElement("afterend", tag);
      tag.addEventListener("click", (e) => { if (!e.target.closest("a")) tag.classList.toggle("open"); });
      document.addEventListener("click", (e) => { if (!tag.contains(e.target)) tag.classList.remove("open"); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") tag.classList.remove("open"); });
    }
    tag.hidden = !text;
    const test = (Cove.SITE_URL || "../") + "level-test.html";
    tag.innerHTML = `🎓 <span>${text}</span> <i class="i" aria-hidden="true">i</i>
      <span class="tip" role="note"><b>What are Cambridge exams?</b><br>They are official English tests that people take all over the world, at five levels: A2 Key, B1 Preliminary, B2 First, C1 Advanced and C2 Proficiency. This activity practises the same skills, at the same level, so it's good practice if you ever take one.<br><a href="${test}">Not sure of your level? Take the free level test →</a></span>`;
  };

  Cove.showSources = async function (placeId, level, activity) {
    const lesson = document.querySelector(".lesson");
    if (!lesson) return;
    Cove.showExamTag(placeId, level, activity);
    let box = document.getElementById("sourcesCard");
    if (!box) {
      box = document.createElement("section");
      box.id = "sourcesCard"; box.className = "card";
      box.style.cssText = "font-size:14px;line-height:1.55";
      lesson.appendChild(box);
    }
    box.hidden = true;
    let data;
    try { const r = await fetch(`content/${placeId}/sources.json`); if (!r.ok) return; data = await r.json(); } catch (e) { return; }
    const list = ((data.levels || {})[level] || {})[activity] || [];
    const orig = list.includes("original");
    const refs = list.filter((x) => x && x.url);
    if (!refs.length && !orig) return;
    const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    // Harvard-style reference: Who (n.d.) Title. Available at: URL (Accessed: date).
    const cite = (x) => `${esc(x.who)} (${esc(x.year || "n.d.")}) <i>${esc(x.title)}</i>. Available at: <a href="${esc(x.url)}" target="_blank" rel="noopener" style="color:var(--deep-sea);word-break:break-all">${esc(x.url)}</a> (Accessed: ${esc(x.accessed || data.accessed || "")}).`;
    const base = String(activity).split("-")[0];
    const intro = base === "read"
      ? (list.includes("quoted")
        ? "The texts were written for The Teaching Cove. Short quotations from books, films or reviews are used only to discuss and review them; they belong to their authors. Sources:"
        : list.includes("translated")
        ? "The texts were written for The Teaching Cove. The quoted extracts come from a classic story (public domain), translated into English by The Teaching Cove. Sources:"
        : list.includes("excerpt")
        ? "The texts were written for The Teaching Cove, except the quoted extract from a classic book (public domain, copied exactly). Sources:"
        : "The listening and reading texts were written for The Teaching Cove. The facts in them come from:")
      : base === "grammar"
        ? "Grammar explanations were written for The Teaching Cove, based on:"
        : (orig ? "The model text was written for The Teaching Cove (it is original)." + (list.includes("excerpt") ? " The quoted old lines are in the public domain." : list.includes("quoted") ? " The short quotations belong to their author; they're only here so that we can talk about them." : "") + (refs.length ? " Facts and grammar come from:" : "") : "Sources:");
    const [first, ...more] = refs;
    box.innerHTML = `<p class="part-label" style="margin:0 0 4px">📚 Sources</p>
      <p style="margin:0 0 8px;color:var(--muted)">${intro}</p>
      ${first ? `<p style="margin:0">${cite(first)}</p>` : ""}
      ${more.length ? `<details style="margin-top:8px"><summary style="cursor:pointer;color:var(--deep-sea);font-weight:900">+ ${more.length} more source${more.length > 1 ? "s" : ""}</summary><ul style="margin:8px 0 0;padding-left:20px">${more.map((x) => `<li style="margin:6px 0">${cite(x)}</li>`).join("")}</ul></details>` : ""}
      <p style="margin:10px 0 0;color:var(--muted);font-size:13px">💡 Good writers always say where their information comes from. Try it in your own writing!</p>`;
    box.hidden = false;
  };

  /* ---------- The video player (Dec 26): one for Cove Cinema, The Cove Stage, the lessons and videos.html ----------
     v = { youtube: video id, start, end (seconds) }. Nothing covers the player while it's there (YouTube's rule).
     When the video is over, over() takes it away. Otherwise YouTube suggests more videos of the same channel, and nobody has checked those for children. */
  Cove.player = function (v, title, over) {
    const YT = "https://www.youtube-nocookie.com", f = document.createElement("iframe");
    f.src = `${YT}/embed/${v.youtube}?autoplay=1&rel=0&modestbranding=1${v.start ? "&start=" + v.start : ""}${v.end ? "&end=" + v.end : ""}&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
    f.title = title;
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";
    const stop = () => global.removeEventListener("message", hear);
    const hear = (e) => {
      if (!f.isConnected) return stop();
      if (e.source !== f.contentWindow) return;
      let d; try { d = JSON.parse(e.data); } catch (x) { return; }
      const state = d && (d.event === "onStateChange" ? d.info : d.event === "infoDelivery" && d.info ? d.info.playerState : null);
      if (state === 0) { stop(); if (over) over(); }
    };
    global.addEventListener("message", hear);
    f.addEventListener("load", () => { try { f.contentWindow.postMessage('{"event":"listening","id":"cove","channel":"widget"}', YT); } catch (e) { /* then the player simply stays */ } });
    return f;
  };

  /* ---------- Trailer clips (Dec 23, Dr. Sapna) ----------
     Lesson JSON may have "clips": [{ title, youtube (video id), channel, rating, task, kind }]. kind: none = trailer, "clip" = a scene, "poem" = a poet reads.
     Only OFFICIAL trailers (the studio's own channel), checked: embeddable + age rating.
     Nothing loads from YouTube until the student presses play (privacy-enhanced youtube-nocookie). */
  Cove.showClips = function (clips) {
    const lesson = document.querySelector(".lesson");
    if (!lesson) return;
    lesson.querySelectorAll(".clip-card").forEach((c) => c.remove());
    if (!Array.isArray(clips) || !clips.length) return;
    const esc = (t) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const after = lesson.querySelector(".intro") || lesson.firstElementChild;
    clips.slice().reverse().forEach((c) => {
      if (!/^[\w-]{11}$/.test(c.youtube || "")) return;
      const [what, word, from] = { clip: ["a film clip", "clip", "Licensed clip"], poem: ["a poet", "poem", "Official video"] }[c.kind] || ["the trailer", "trailer", "Official trailer"];
      const box = document.createElement("section");
      box.className = "card clip-card";
      box.innerHTML = `<p class="part-label" style="margin:0 0 4px">🎬 Watch ${what}</p>
        <h2 style="margin:0 0 6px;font-size:20px">${esc(c.title)}</h2>
        ${c.task ? `<p style="margin:0 0 12px">${esc(c.task)}</p>` : ""}
        <div class="clip-frame" style="position:relative;aspect-ratio:16/9;max-width:720px;border-radius:16px;overflow:hidden;background:linear-gradient(135deg,#075384,#1BBBE2)">
          <button type="button" class="clip-play" aria-label="Play the ${word}: ${esc(c.title)}" style="position:absolute;inset:0;width:100%;border:0;background:none;cursor:pointer;color:#fff;font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px">
            <span style="width:78px;height:78px;border-radius:50%;background:rgba(255,255,255,.95);display:flex;align-items:center;justify-content:center;box-shadow:0 6px 20px rgba(0,0,0,.25)"><svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="#075384"/></svg></span>
            <span style="font-weight:900;font-size:17px">Play the ${word}</span>
          </button>
        </div>
        <p style="margin:8px 0 0;color:var(--muted);font-size:13px">${from} from ${esc(c.channel)} on YouTube${c.rating ? ` · ${esc(c.rating)}` : ""}. The video only loads when you press play. <a href="https://www.youtube.com/watch?v=${c.youtube}" target="_blank" rel="noopener" style="color:var(--deep-sea)">Open on YouTube</a></p>`;
      const frame = box.querySelector(".clip-frame"), button = box.querySelector(".clip-play");
      button.addEventListener("click", () => {
        const f = Cove.player(c, c.title || word, () => frame.replaceChildren(button));   // the video is over: back to the play button
        f.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0";
        frame.replaceChildren(f);
      });
      after.insertAdjacentElement("afterend", box);
    });
  };

  /* ---------- Flags (drawn, not emoji: Windows shows emoji flags as letters) ---------- */
  const FLAGS = {
    london: `<rect width="30" height="20" fill="#012169"/><path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" stroke-width="1.4"/><path d="M15 0V20M0 10H30" stroke="#fff" stroke-width="6"/><path d="M15 0V20M0 10H30" stroke="#C8102E" stroke-width="3.4"/>`,
    newyork: `<rect width="30" height="20" fill="#fff"/>${[0, 2, 4, 6, 8, 10, 12].map((i) => `<rect y="${(i * 20 / 13).toFixed(2)}" width="30" height="${(20 / 13).toFixed(2)}" fill="#B22234"/>`).join("")}<rect width="12.5" height="10.77" fill="#3C3B6E"/>${[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => `<circle cx="${1.6 + c * 2.3 + (r % 2) * 1.1}" cy="${1.5 + r * 2.5}" r=".55" fill="#fff"/>`).join("")).join("")}`,
    novascotia: `<rect width="30" height="20" fill="#fff"/><rect width="7.5" height="20" fill="#D52B1E"/><rect x="22.5" width="7.5" height="20" fill="#D52B1E"/><path fill="#D52B1E" d="M15 3.2L16.2 5.6L17.6 5L17.1 8.3L19 6.8L19.5 7.9L21.3 7.6L20.7 9.5L21.7 10L18.6 12.6L19 13.7L15.4 13.3L15.4 16.4L14.6 16.4L14.6 13.3L11 13.7L11.4 12.6L8.3 10L9.3 9.5L8.7 7.6L10.5 7.9L11 6.8L12.9 8.3L12.4 5L13.8 5.6Z"/>`,
    seoul: `<rect width="30" height="20" fill="#fff"/><g transform="rotate(33.7 15 10)"><circle cx="15" cy="10" r="5" fill="#0047A0"/><path fill="#CD2E3A" d="M10 10a5 5 0 0 1 10 0a2.5 2.5 0 0 1 -5 0a2.5 2.5 0 0 0 -5 0Z"/></g>${[[5.2, 4.2, 33.7], [24.8, 15.8, 33.7], [24.8, 4.2, -33.7], [5.2, 15.8, -33.7]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a + 90})" fill="#000"><rect x="-2.2" y="-1.9" width="4.4" height=".8"/><rect x="-2.2" y="-.4" width="4.4" height=".8"/><rect x="-2.2" y="1.1" width="4.4" height=".8"/></g>`).join("")}`,
    singapore: `<rect width="30" height="20" fill="#fff"/><rect width="30" height="10" fill="#EF3340"/><circle cx="6.2" cy="5" r="3.3" fill="#fff"/><circle cx="7.5" cy="5" r="3.1" fill="#EF3340"/>${[0, 1, 2, 3, 4].map((k) => { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; return `<circle cx="${(9.6 + 1.6 * Math.cos(a)).toFixed(2)}" cy="${(5 + 1.6 * Math.sin(a)).toFixed(2)}" r=".5" fill="#fff"/>`; }).join("")}`,
    malta: `<rect width="30" height="20" fill="#fff"/><rect x="15" width="15" height="20" fill="#CF142B"/><rect x="1.6" y="1.6" width="4.6" height="4.6" fill="#C9C9C9" stroke="#CF142B" stroke-width=".45"/><path d="M3.9 2.3V5.5M2.3 3.9H5.5" stroke="#9A9A9A" stroke-width="1"/>`,
    gibraltar: `<rect width="30" height="20" fill="#fff"/><rect y="13.4" width="30" height="6.6" fill="#DA000C"/><g fill="#DA000C"><rect x="10.6" y="6.4" width="8.8" height="5.6"/><rect x="13.5" y="2.4" width="3" height="4.4"/><rect x="10.4" y="3.8" width="2.6" height="3"/><rect x="17" y="3.8" width="2.6" height="3"/></g><rect x="14.3" y="8.6" width="1.4" height="3.4" fill="#000"/><g fill="#F9DD16"><circle cx="11.6" cy="16.6" r="1.4"/><rect x="12.4" y="16.1" width="6.4" height="1"/><rect x="17.2" y="16.9" width=".9" height="1.6"/></g>`,
    jamaica: `<rect width="30" height="20" fill="#FED100"/><path fill="#009B3A" d="M3 0H27L15 8ZM3 20H27L15 12Z"/><path fill="#000" d="M0 2V18L12 10ZM30 2V18L18 10Z"/>`,
  };
  Cove.flagSVG = (id, x, y, w, h) => FLAGS[id] ? `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 30 20" preserveAspectRatio="none" overflow="hidden">${FLAGS[id]}<rect width="30" height="20" fill="none" stroke="rgba(0,0,0,.25)" stroke-width=".8"/></svg>` : "";

  /* ---------- Postal stamp pictures: one landmark per place (picture area 102 x 104) ---------- */
  const sky = (u, top, bottom) => `<linearGradient id="${u}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
  const sea = (y, c, light) => `<rect y="${y}" width="102" height="${104 - y}" fill="${c}"/>${[0, 1, 2].map((k) => `<path d="M${6 + k * 31} ${y + 6 + k * 4}h14M${20 + k * 27} ${y + 12 + k * 3}h10" stroke="${light}" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>`).join("")}`;
  const SCENES = {
    london: (u) => `<defs>${sky(u, "#8FCBEF", "#FBE2BE")}</defs><rect width="102" height="104" fill="url(#${u}sky)"/>
      <circle cx="24" cy="26" r="9" fill="#FFF3D6" opacity=".9"/>
      <g fill="#D6B47C"><rect x="2" y="56" width="56" height="28"/>${[6, 16, 26, 36, 46].map((x) => `<path d="M${x} 56l3-8l3 8z"/>`).join("")}</g>
      <g stroke="#B8955E" stroke-width="1">${[8, 14, 20, 26, 32, 38, 44, 50].map((x) => `<path d="M${x} 60v18"/>`).join("")}</g>
      <rect x="57" y="34" width="18" height="50" fill="#D9B272"/><g stroke="#B58E52" stroke-width="1"><path d="M61 40v42M66 40v42M71 40v42"/></g>
      <rect x="55" y="20" width="22" height="16" fill="#CFA766"/><circle cx="66" cy="28" r="6.2" fill="#FFF8E6" stroke="#5A4630" stroke-width="1.2"/><path d="M66 28V24M66 28l2.6 1.4" stroke="#3A2E22" stroke-width="1" stroke-linecap="round"/>
      <path d="M55 20L66 3L77 20Z" fill="#6E8A7C"/><path d="M66 3V-1" stroke="#6E8A7C" stroke-width="1.2"/><path d="M55 20h22" stroke="#B58E52" stroke-width="1.5"/>
      ${sea(84, "#4C8DB8", "#CFE8F5")}
      <path d="M0 80H102V85H0Z" fill="#6C7F8E"/><path d="M8 85a6 5 0 0 1 12 0M30 85a6 5 0 0 1 12 0M52 85a6 5 0 0 1 12 0M74 85a6 5 0 0 1 12 0" fill="#4C8DB8"/>
      <rect x="18" y="68" width="22" height="12" rx="2.5" fill="#D7263D"/><path d="M20 71h18M20 75h18" stroke="#FFE3A8" stroke-width="1.6"/><circle cx="23" cy="80" r="1.8" fill="#222"/><circle cx="35" cy="80" r="1.8" fill="#222"/>`,
    newyork: (u) => `<defs>${sky(u, "#9FD6F2", "#FFD9A6")}</defs><rect width="102" height="104" fill="url(#${u}sky)"/>
      <g fill="#9DB7CC">${[[62, 46, 8], [71, 34, 7], [79, 50, 9], [89, 40, 8], [96, 54, 6], [4, 56, 8], [13, 48, 6]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${86 - y}"/>`).join("")}<path d="M74.5 34V24l-1 -4l-1 4v10Z"/></g>
      <path d="M38 86L40 70H62L64 86Z" fill="#CDBB9C"/><rect x="42" y="64" width="18" height="6" fill="#BFAA88"/><path d="M44 74h14M44 79h14" stroke="#B19D7C" stroke-width="1"/>
      <path d="M44 64L47.5 40Q51 35 54.5 40L58 64Z" fill="#5FB3A1"/><path d="M48 46l4 16M51 44l2 18" stroke="#4A9A88" stroke-width="1"/>
      <path d="M54 40L58 18" stroke="#5FB3A1" stroke-width="3.6" stroke-linecap="round"/><rect x="56.3" y="14" width="3.6" height="3" fill="#4A9A88"/><path d="M58.1 14c-2.5-2.5-1.2-5.5 0-7.5c1.2 2 2.5 5 0 7.5Z" fill="#F7B733"/>
      <circle cx="51" cy="33" r="3.6" fill="#5FB3A1"/><g stroke="#5FB3A1" stroke-width="1.3" stroke-linecap="round"><path d="M51 29.5V26M48.4 30.4L46.4 27.6M53.6 30.4L55.6 27.6M47 32.4L44 31.4M55 32.4L58 31.4"/></g>
      <rect x="42.6" y="44" width="4.6" height="8" rx="1" fill="#4A9A88" transform="rotate(-12 45 48)"/>
      ${sea(86, "#3C8DBA", "#CFEAF6")}`,
    novascotia: (u) => `<defs>${sky(u, "#BFE8F8", "#FFF3DE")}</defs><rect width="102" height="104" fill="url(#${u}sky)"/>
      <path d="M70 48q3-3 6 0q3-3 6 0M16 30q2.5-2.5 5 0q2.5-2.5 5 0" fill="none" stroke="#5E6B75" stroke-width="1.2" stroke-linecap="round"/>
      ${sea(80, "#4FA3C7", "#E3F4FB")}
      <path d="M0 104V86Q10 76 24 80Q34 70 50 76Q66 68 80 78Q92 74 102 82V104Z" fill="#9AA3A8"/><path d="M8 92Q20 84 34 90M56 86Q70 80 84 88" fill="none" stroke="#B9C1C5" stroke-width="2" stroke-linecap="round"/>
      <path d="M44 78L47 36H57L60 78Z" fill="#FFFFFF" stroke="#D3DAE0" stroke-width="1"/><path d="M45.2 62H58.8M45.8 50H58.2" stroke="#E2E7EB" stroke-width="1"/>
      <rect x="49.6" y="68" width="4.8" height="10" rx="2" fill="#C0392B"/><rect x="50.6" y="44" width="2.8" height="4" fill="#9DB5C4"/>
      <rect x="44" y="34.4" width="16" height="2.6" fill="#C0392B"/><rect x="46.5" y="26" width="11" height="8.4" fill="#FCE38A"/><path d="M50.2 26v8.4M53.8 26v8.4" stroke="#7A6A3A" stroke-width=".8"/>
      <path d="M44.5 26L52 16.5L59.5 26Z" fill="#C0392B"/><circle cx="52" cy="15.6" r="1.2" fill="#C0392B"/>
      <path d="M58 30L80 24M58 31L80 37" stroke="#FFF7C2" stroke-width="2.4" opacity=".55" stroke-linecap="round"/>`,
    seoul: (u) => `<defs>${sky(u, "#CFE6F8", "#F8D6E3")}</defs><rect width="102" height="104" fill="url(#${u}sky)"/>
      <path d="M0 58Q18 30 36 44Q52 22 70 40Q84 28 102 46V70H0Z" fill="#8FB59B"/><path d="M0 64Q24 48 46 58Q70 46 102 58V72H0Z" fill="#77A285"/>
      <path d="M83 34V18" stroke="#6F7F8F" stroke-width="1.4"/><rect x="80.6" y="15" width="4.8" height="4" rx="1.6" fill="#6F7F8F"/><path d="M83 15V9" stroke="#6F7F8F" stroke-width=".8"/>
      <g fill="#F4A6C1">${[[8, 70], [12, 66], [16, 71], [92, 68], [88, 72], [96, 73]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4"/>`).join("")}</g>
      <rect x="8" y="70" width="86" height="18" fill="#CFC6B8"/><g fill="#5A4A42">${[22, 46, 70].map((x) => `<path d="M${x} 88V80a5 5 0 0 1 10 0V88Z"/>`).join("")}</g><path d="M8 75h86" stroke="#BDB3A4" stroke-width="1"/>
      <rect x="32" y="36" width="38" height="14" fill="#B5463C"/><rect x="32" y="40" width="38" height="2" fill="#3E8E7E"/>
      <path d="M20 38Q24 42 30 41Q51 44 72 41Q78 42 82 38L74 31Q51 33 28 31Z" fill="#4A4A58"/><path d="M28 31Q51 33 74 31" stroke="#6A6A78" stroke-width="1.4" fill="none"/>
      <rect x="20" y="56" width="62" height="14" fill="#B5463C"/><g fill="#7E2C25">${[26, 38, 50, 62, 74].map((x) => `<rect x="${x}" y="58" width="2.4" height="12"/>`).join("")}</g><rect x="20" y="55" width="62" height="3" fill="#3E8E7E"/>
      <path d="M3 50Q8 56 16 55Q51 59 86 55Q94 56 99 50L86 45Q51 48 16 45Z" fill="#4A4A58"/><path d="M16 45Q51 48 86 45" stroke="#6A6A78" stroke-width="1.6" fill="none"/>
      ${sea(88, "#B9AFA0", "#D8D0C2")}`,
    singapore: (u) => `<defs>${sky(u, "#B8A9E6", "#FFD3A1")}</defs><rect width="102" height="104" fill="url(#${u}sky)"/>
      <circle cx="30" cy="40" r="10" fill="#FFE7B8" opacity=".85"/>
      <g fill="#E7ECF2" stroke="#B9C3CF" stroke-width=".8"><path d="M52 84L54 42H60L60 84Z"/><path d="M65 84L66 42H72L73 84Z"/><path d="M78 84L78 42H84L86 84Z"/></g>
      <path d="M48 38H91L90 42H49Z" fill="#CBD5E0" stroke="#9EAABB" stroke-width=".8"/><path d="M84 38q4-3 7 0" fill="#8FBF7F"/>
      <g fill="#7FAF6E"><circle cx="94" cy="72" r="4"/><path d="M93.4 84V75h1.2V84Z" fill="#6B8F5A"/></g>
      ${sea(84, "#3E8EB5", "#D4EEF8")}
      ${[[12, 50, 9, "#9B6FC7"], [26, 40, 11, "#3FA7A0"], [40, 56, 8, "#E0779F"]].map(([x, y, w, c]) => `<path d="M${x - 1.6} 84L${x - 1} ${y + 4}H${x + 1}L${x + 1.6} 84Z" fill="#6E7F86"/><path d="M${x - 1} ${y + 4}L${x - w} ${y}H${x + w}L${x + 1} ${y + 4}Z" fill="#7C8C92"/><ellipse cx="${x}" cy="${y}" rx="${w}" ry="2.4" fill="${c}"/><path d="M${x - 0.6} ${y + 8}L${x - 3} ${y + 2}M${x + 0.6} ${y + 8}L${x + 3} ${y + 2}" stroke="${c}" stroke-width="1" opacity=".8"/>`).join("")}
      <path d="M18 46.5Q26 44 32 41" stroke="#B7C3C9" stroke-width="1" fill="none"/>`,
    malta: (u) => `<defs>${sky(u, "#9FD8F4", "#FFF0D2")}</defs><rect width="102" height="104" fill="url(#${u}sky)"/>
      <g fill="#E8C78F"><rect x="4" y="48" width="14" height="22"/><rect x="18" y="52" width="16" height="18"/><rect x="58" y="50" width="12" height="20"/><rect x="74" y="46" width="22" height="24"/></g>
      <g fill="#C79F62">${[[7, 52], [11, 52], [21, 56], [27, 56], [61, 54], [77, 50], [83, 50], [89, 50]].map(([x, y]) => `<rect x="${x}" y="${y}" width="2.4" height="3.4"/>`).join("")}</g>
      <rect x="34" y="44" width="22" height="26" fill="#E2BC80"/><path d="M33 44a12 12 0 0 1 24 0Z" fill="#C99A5C"/><rect x="43" y="26" width="4" height="6" fill="#C99A5C"/><path d="M45 26V22" stroke="#C99A5C" stroke-width="1"/>
      <path d="M66 50V24L68 14L70 24V50Z" fill="#DDB77B"/><rect x="64.5" y="34" width="7" height="16" fill="#E2BC80"/>
      <path d="M0 70L102 70L102 80L0 80Z" fill="#D7B279"/><path d="M0 70L8 80M22 70L28 80M50 70L54 80M76 70L82 80" stroke="#C49E64" stroke-width="1"/>
      ${sea(80, "#1F6FA6", "#BFE3F5")}
      <path d="M22 85Q48 94 80 85L83 78H19Z" fill="#F2C230"/><path d="M20.5 81.5H81.5" stroke="#2A6FB5" stroke-width="2.6"/><path d="M22 85Q48 92 80 85" stroke="#D7263D" stroke-width="1.6" fill="none"/>
      <path d="M19 78L16 70M83 78L86 70" stroke="#D7263D" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="74" cy="79.8" rx="2.6" ry="1.4" fill="#fff"/><circle cx="74" cy="79.8" r=".9" fill="#222"/>`,
    gibraltar: (u) => `<defs>${sky(u, "#A9DCF5", "#FFF0D6")}</defs><rect width="102" height="104" fill="url(#${u}sky)"/>
      ${sea(78, "#3E93C2", "#D2EDF8")}
      <path d="M0 84L6 70Q26 36 56 14L63 16Q76 40 102 64L102 84Z" fill="#CFC8B8"/><path d="M56 14L63 16Q76 40 102 64V72Q78 50 60 22Z" fill="#B8B09E"/>
      <g fill="#8BAA74" opacity=".9"><ellipse cx="30" cy="54" rx="9" ry="4"/><ellipse cx="46" cy="38" rx="7" ry="3.4"/><ellipse cx="20" cy="68" rx="10" ry="4"/><ellipse cx="74" cy="52" rx="6" ry="3"/></g>
      <g fill="#FFFFFF" stroke="#D5CFC2" stroke-width=".6">${[[4, 76], [11, 74], [18, 77], [25, 75]].map(([x, y]) => `<rect x="${x}" y="${y}" width="6" height="${84 - y}"/>`).join("")}</g>
      <rect x="58" y="92" width="44" height="12" fill="#DCD2BF"/><path d="M58 96H102M68 92v4M80 96v8M92 92v4" stroke="#C5B9A2" stroke-width=".8"/>
      <ellipse cx="82" cy="85" rx="7.4" ry="8" fill="#9A7656"/><path d="M76 90q-5 1-6 5" stroke="#9A7656" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <circle cx="82" cy="73" r="5.6" fill="#A8825F"/><ellipse cx="82" cy="74.4" rx="3.4" ry="3.4" fill="#E8C3A7"/><circle cx="80.8" cy="73.4" r=".7" fill="#2A1E15"/><circle cx="83.2" cy="73.4" r=".7" fill="#2A1E15"/><path d="M81 76.2q1 .7 2 0" stroke="#7A5440" stroke-width=".6" fill="none"/>`,
    jamaica: (u) => `<defs>${sky(u, "#FF9F6E", "#FFE4A8")}</defs><rect width="102" height="104" fill="url(#${u}sky)"/>
      <circle cx="62" cy="46" r="13" fill="#FFF0C2" opacity=".9"/>
      <path d="M0 56Q16 34 34 46Q52 26 72 44Q86 34 102 48V66H0Z" fill="#6E88C2"/><path d="M0 62Q26 48 50 58Q74 46 102 58V68H0Z" fill="#5370AA"/>
      ${sea(66, "#2BA3C9", "#D8F3FA")}
      <path d="M0 104V88Q40 80 102 90V104Z" fill="#F1D9A6"/>
      <path d="M22 98Q20 78 30 58" stroke="#8A6A44" stroke-width="3" fill="none" stroke-linecap="round"/>
      <g fill="#2E8B57"><path d="M30 58Q18 52 8 60Q20 56 30 60Z"/><path d="M30 58Q40 48 52 54Q40 54 30 60Z"/><path d="M30 58Q26 44 16 42Q26 48 29 60Z"/><path d="M30 58Q38 44 48 44Q38 50 31 60Z"/><path d="M30 58Q24 64 20 74Q26 64 31 60Z"/></g>
      <circle cx="31" cy="61" r="1.8" fill="#7A5230"/>
      <path d="M74 78q4-2 8 0" stroke="#FFFFFF" stroke-width="1.2" fill="none"/><path d="M70 72L84 74L76 77Z" fill="#FFFFFF" opacity=".95"/><path d="M77 61V74" stroke="#7A5230" stroke-width="1"/>`,
  };

  // The country stamp shows only the country ("Nova Scotia, Canada" -> "Canada").
  // Later (Dr. Sapna): more places in one country (e.g. Canada, USA) may each give their own country stamp.
  Cove.stampCountry = (place) => place.country.split(", ").pop();

  /* The country stamp: a perforated postal stamp with a landmark picture.
     opts.locked = faded preview (not earned yet); opts.levels = e.g. "A2–B2". */
  // The landmark picture alone (102 x 104), e.g. for the colouring postcard reward
  Cove.sceneSVG = (id, u) => (SCENES[id] || SCENES.london)(u || "sc" + Math.random().toString(36).slice(2, 7));
  /* Advanced passports + upgraded country stamps (Dec 23, Dr. Sapna: platinum and diamond (shiny white), NEVER gold or rose gold).
     Foil colour = the top level of the stamp's range: B1 sea glass, B2 sapphire, C1 platinum, C2 diamond. */
  Cove.FOILS = {
    A2: ["#D8E1E8", "#F4F7FA", "#AEBBC6", "#E9EFF4"],
    B1: ["#7FC8BC", "#E2F6F1", "#3E9C8E", "#B5E3DA"],
    B2: ["#2F6EB5", "#9CCBF2", "#1D4D8A", "#6FA7DE"],
    C1: ["#CFD3D6", "#FBFBF9", "#A3AAB0", "#E6E7E5"],
    C2: ["#DDE8F2", "#FFFFFF", "#8EA3B8", "#F2E8F8"],
  };
  Cove.PASSPORT_TIERS = {
    B2: { name: "Advanced Explorer", metal: "Sapphire", bg: "linear-gradient(135deg,#1D4D8A,#2F6EB5 45%,#6FA7DE 70%,#1D4D8A)", ink: "#DDEFFF",
          news: "You are now an ADVANCED EXPLORER! Your passport has a new sapphire cover." },
    C1: { name: "Platinum Explorer", metal: "Platinum", bg: "linear-gradient(135deg,#7F878E,#C9CDD1 35%,#F4F4F2 50%,#B5BBC0 65%,#7F878E)", ink: "#26323C",
          news: "You are now a PLATINUM EXPLORER! Your passport has a new platinum cover." },
    C2: { name: "Diamond Explorer", metal: "Diamond",
          bg: "radial-gradient(circle at 14% 28%,#fff 0 1.5px,transparent 3px),radial-gradient(circle at 78% 22%,#fff 0 2px,transparent 4px),radial-gradient(circle at 62% 78%,#fff 0 1.5px,transparent 3px),radial-gradient(circle at 90% 64%,#fff 0 1px,transparent 2.5px),linear-gradient(135deg,#C9D5E0,#F7FAFD 22%,#FFFFFF 34%,#E4F1FB 44%,#FBF1FA 52%,#EAF9F4 60%,#FFFFFF 70%,#DDE7F0 84%,#B9C7D4)",
          ink: "#1F3347", news: "You are now a DIAMOND EXPLORER! Your passport has a new sparkling diamond cover." },
  };
  Cove.flagStampSVG = function (place, date, opts = {}) {
    const u = "p" + Math.random().toString(36).slice(2, 8);
    const c = place.color;
    const when = date ? new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase() : "";
    const holes = [];
    for (let x = 6; x <= 114; x += 9) holes.push(`<circle cx="${x}" cy="0" r="3.3"/><circle cx="${x}" cy="150" r="3.3"/>`);
    for (let y = 6; y <= 144; y += 9) holes.push(`<circle cx="0" cy="${y}" r="3.3"/><circle cx="120" cy="${y}" r="3.3"/>`);
    const name = Cove.stampCountry(place).toUpperCase();
    const size = Math.min(11, 150 / name.length);
    const scene = (SCENES[place.id] || SCENES.london)(u);
    const up = !opts.locked && (opts.times || 1) > 1;   // earned more than once = upgraded
    const foil = Cove.FOILS[opts.top] || Cove.FOILS.B1;
    const stars = up ? Array.from({ length: Math.min(4, opts.times) }, (_, i) => `<path transform="translate(${14 + i * 8} 108) scale(.55)" d="M6 0l1.8 4 4.2.4-3.2 2.8 1 4.2L6 9.2 2.2 11.4l1-4.2L0 4.4 4.2 4z" fill="${foil[2]}" stroke="#fff" stroke-width=".8"/>`).join("") : "";
    return `<svg viewBox="-4 -4 128 158" class="stamp-art postal${opts.locked ? " locked" : ""}${up ? " upgraded" : ""}" role="img" aria-label="${Cove.stampCountry(place)} country stamp${opts.locked ? " (not earned yet)" : ""}">
      <defs>
        <mask id="${u}m"><rect x="-4" y="-4" width="128" height="158" fill="#fff"/><g fill="#000">${holes.join("")}</g></mask>
        <clipPath id="${u}c"><rect x="0" y="0" width="102" height="104" rx="1.5"/></clipPath>
        <filter id="${u}s" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.6" flood-color="#2b3a4a" flood-opacity=".28"/></filter>
      </defs>
      ${up ? `<linearGradient id="${u}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${foil[0]}"/><stop offset=".42" stop-color="${foil[1]}"/><stop offset=".58" stop-color="${foil[3]}"/><stop offset="1" stop-color="${foil[2]}"/></linearGradient>` : ""}
      <g filter="url(#${u}s)"><rect width="120" height="150" fill="${up ? `url(#${u}f)` : "#FFFDF6"}" mask="url(#${u}m)"/></g>
      ${up ? `<rect x="7.5" y="7.5" width="105" height="135" fill="#FFFDF6" stroke="${foil[2]}" stroke-width=".9"/>` : ""}
      <rect x="6.5" y="6.5" width="107" height="137" fill="none" stroke="${c}" stroke-width="1" opacity=".55"/>
      <g transform="translate(9 9)" clip-path="url(#${u}c)">${scene}</g>
      <rect x="9" y="9" width="102" height="104" fill="none" stroke="rgba(0,0,0,.18)" stroke-width=".8"/>
      <rect x="13" y="13" width="17" height="11.6" fill="#fff" rx="1"/>${Cove.flagSVG(place.id, 14, 14, 15, 9.6)}
      <text x="60" y="127" text-anchor="middle" font-family="'Fredoka Variable', Fredoka, Nunito, sans-serif" font-size="${size.toFixed(1)}" font-weight="700" letter-spacing=".6" fill="${c}">${name}</text>
      <text x="60" y="138" text-anchor="middle" font-family="inherit" font-size="5" font-weight="800" letter-spacing=".5" fill="#8A7A66">THE TEACHING COVE${opts.levels ? " · " + opts.levels : ""}</text>
      ${up ? `${stars}<g transform="rotate(-8 90 104)"><rect x="62" y="98" width="56" height="11" rx="2" fill="${foil[2]}" stroke="#fff" stroke-width=".7"/><text x="90" y="105.5" text-anchor="middle" font-family="inherit" font-size="5.2" font-weight="900" letter-spacing=".3" fill="#fff">UPGRADED ×${opts.times}</text></g>` : ""}
      ${when ? `<g opacity=".6" fill="none" stroke="#24364A" transform="rotate(-14 98 22)">
        <circle cx="98" cy="22" r="14" stroke-width="1.3"/><circle cx="98" cy="22" r="10.8" stroke-width=".6"/>
        <text x="98" y="20.6" text-anchor="middle" font-family="inherit" font-size="4.3" font-weight="900" fill="#24364A" stroke="none">${place.name.toUpperCase().slice(0, 11)}</text>
        <text x="98" y="26.4" text-anchor="middle" font-family="inherit" font-size="3.3" font-weight="800" fill="#24364A" stroke="none">${when}</text></g>` : ""}
    </svg>`;
  };

  /* A round ink stamp with the place name around the edge. */
  Cove.stampSVG = function (place, level, date) {
    const uid = "s" + Math.random().toString(36).slice(2, 8);
    const c = place.color;
    const when = date ? new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase() : "";
    return `<svg viewBox="0 0 120 120" class="stamp-art" role="img" aria-label="${place.name} ${level} stamp">
      <defs><path id="${uid}" d="M60 60 m-41 0 a41 41 0 1 1 82 0 a41 41 0 1 1 -82 0"/></defs>
      <g fill="none" stroke="${c}" opacity=".92">
        <circle cx="60" cy="60" r="54" stroke-width="4"/>
        <circle cx="60" cy="60" r="47" stroke-width="1.5" stroke-dasharray="3 3"/>
        <circle cx="60" cy="60" r="31" stroke-width="2"/>
      </g>
      <text font-family="inherit" font-size="11.5" font-weight="900" letter-spacing="2.4" fill="${c}">
        <textPath href="#${uid}" startOffset="25%" text-anchor="middle">${place.name.toUpperCase()}</textPath>
      </text>
      <text font-family="inherit" font-size="8" font-weight="800" letter-spacing="1.5" fill="${c}" opacity=".85">
        <textPath href="#${uid}" startOffset="75%" text-anchor="middle">THE TEACHING COVE</textPath>
      </text>
      ${Cove.flagSVG(place.id, 50, 33, 20, 13.3)}
      <text x="60" y="67" text-anchor="middle" font-family="inherit" font-size="18" font-weight="900" fill="${c}">${level}</text>
      ${when ? `<text x="60" y="77" text-anchor="middle" font-family="inherit" font-size="6.5" font-weight="800" fill="${c}">${when}</text>` : ""}
    </svg>`;
  };

  /* THEATRE TICKETS for The Cove Stage (Dec 26, 2026, Dr. Sapna: "Can you make the graphic more realistic? Shouldn't it be a ticket instead of a stage pass?").
     Yes: the audience has tickets, and a backstage pass is for people who may go behind the stage. In the code, a ticket is still called "pass" (Cove.stage.pass).
     Cove.stageTicketSVG({ id, place, level, title, by, mic, stamp: ["YOU SPOKE HERE", "DEC 20, 2026"] }): place "cove" = an opening show, mic = the student's own poem (open mic).
     Row, seat, barcode and number come from the id, so a ticket always looks the same. The foil strip has the colours of the level, like the country stamps. */
  {
    const BODY = "Nunito Variable, Nunito, sans-serif", SHOW = "Fredoka Variable, Fredoka, sans-serif", TYPE = "ui-monospace, Menlo, Consolas, 'Courier New', monospace";
    const esc = (t) => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    // About how wide a text is, in em (up to 5% less than in the real fonts): good enough to choose size and line breaks, also before the fonts are there
    const wide = (t) => [...String(t)].reduce((n, c) => n + (/[iljI.,'’!|:;]/.test(c) ? .28 : /[ftr ()]/.test(c) ? .36 : c === "W" ? 1.1 : /[mwM]/.test(c) ? .84 : /[A-Z]/.test(c) ? .66 : .56), 0);
    // The best way to break a text into n lines: lines of about the same length, and no "a" or "the" alone at the end of a line
    const split = (words, n) => n === 1 ? [[words.join(" ")]] : words.slice(0, words.length - n + 1).flatMap((_, i) => split(words.slice(i + 1), n - 1).map((rest) => [words.slice(0, i + 1).join(" "), ...rest]));
    const cost = (l) => Math.max(...l.map(wide)) + l.slice(0, -1).reduce((n, x) => n + (/(^| )(a|an|the|to|of|in|at|for|my|&)$/i.test(x) ? 1.5 : /[,:]$/.test(x) ? -.8 : 0), 0);
    const fit = (text, width, sizes) => {
      const words = String(text).split(" "); let last = null;
      for (const [size, n] of sizes) { if (n > words.length) continue; const l = split(words, n).sort((a, b) => cost(a) - cost(b))[0]; last = { size, l }; if (l.every((x) => wide(x) * size <= width)) return last; }
      return { l: last.l, size: +(width / Math.max(...last.l.map(wide))).toFixed(1) };   // a very long name: smaller letters
    };
    const hash = (t) => [...String(t)].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
    const H = 156, HOLES = Array.from({ length: 19 }, (_, k) => 6 + k * 8);   // the holes where the stub tears off
    const MAIN = "M7 0H270" + HOLES.map((y) => `V${y - 1.9}a1.9 1.9 0 0 0 0 3.8`).join("") + `V${H}H7A7 7 0 0 0 0 ${H - 7}V7A7 7 0 0 0 7 0z`;
    const STUB = `M270 0H337A7 7 0 0 0 344 7V${H - 7}A7 7 0 0 0 337 ${H}H270` + HOLES.slice().reverse().map((y) => `V${y + 1.9}a1.9 1.9 0 0 0 0-3.8`).join("") + "V0z";
    const WAVES = Array.from({ length: 11 }, (_, k) => { let d = ""; for (let x = 84; x <= 346; x += 5) d += (d ? "L" : "M") + x + " " + (92 + Math.sin(x / 23 + k * .31) * (31 - k * 2.3) + (k - 5) * 5).toFixed(1); return d; }).join("");   // fine lines, as on real tickets
    const CURTAIN = '<path d="M0 0H27C27 46 20 79 8 101C14 116 18 135 19 156H0z" fill="#1F4E79"/><path d="M4 0C5 42 5 75 3 100C5 118 6 137 6 156H0V0z" fill="#143656"/><path d="M12 0C13 42 10 77 5 100L8 101C17 79 19 42 19 0z" fill="#2F659A"/><path d="M22 0C22 42 16 79 7.500 100.500L8 101C20 79 27 46 27 0z" fill="#17406A"/><path d="M9 104C12 121 13 137 13 156H10C10 137 8 118 6 104z" fill="#2F659A"/><path d="M0 97C4 95 8 96 11 99.500C8 104 4 106 0 105z" fill="#A9C8E4"/><path d="M0 101H10" stroke="#5F87AE" stroke-width=".8"/>';
    const PLANKS = '<path d="M0 118H78V156H0z" fill="#C49A73"/><path d="M31 118L6 156M36 118L25 156M42 118L53 156M47 118L72 156M24 118L-14 156M54 118L92 156" stroke="#9A724F" stroke-width=".9"/><path d="M0 118H78" stroke="#8A6545" stroke-width="1.200"/><ellipse cx="39" cy="134" rx="27" ry="8" fill="#fff" opacity=".42"/>';
    const MIC = '<ellipse cx="39" cy="135.500" rx="12" ry="3.400" fill="#22303A"/><ellipse cx="39" cy="134.300" rx="10.500" ry="2.600" fill="#5B6B76"/><path d="M39 134V83" stroke="#5B6B76" stroke-width="2.800"/><path d="M38.300 133V84" stroke="#E9F0F3" stroke-width=".9"/><path d="M34 84.500H44L42 90H36z" fill="#3C4A54"/><rect x="28.500" y="52" width="21" height="33" rx="9.500" fill="url(#IDm)" stroke="#3C4A54"/><path d="M32.500 58V70M35.700 55.500V70M42.300 55.500V70M45.500 58V70M32.500 75V79.500M35.700 75V81.500M42.300 75V81.500M45.500 75V79.500" stroke="#2B3841" stroke-width="1.500" stroke-linecap="round"/><rect x="37.400" y="52.500" width="3.200" height="32" fill="#F6FAFB" opacity=".9"/><path d="M28.700 72.500H49.300" stroke="#3C4A54" stroke-width="2.200"/><path d="M29 72.100H49" stroke="#E3EBEF" stroke-width=".7"/><path d="M31 60C31 56 33.500 54 36 53.600" stroke="#fff" stroke-width="1.200" fill="none" stroke-linecap="round"/>';
    const VALANCE = '<path d="M0 0H78V16C74 24 65 24 58.500 16.500C52 24 45 24 39 16.500C33 24 26 24 19.500 16.500C13 24 4 24 0 16z" fill="#285B8C"/><path d="M0 16C4 24 13 24 19.500 16.500C26 24 33 24 39 16.500C45 24 52 24 58.500 16.500C65 24 74 24 78 16" fill="none" stroke="#A9C8E4" stroke-width="1.600"/><path d="M19.500 0V16M39 0V16M58.500 0V16" stroke="#17406A" stroke-width="1.200"/>';
    const EDGE = (x, y) => `<rect x="${x}" y="${y}" width="16.500" height="11" fill="none" stroke="#0D2740" stroke-opacity=".28" stroke-width=".6"/>`;   // a hairline around the flag: Malta's and Singapore's white halves would be lost on light paper
    Cove.stageTicketSVG = function (o) {
      const u = "tk" + Math.random().toString(36).slice(2, 8), foil = Cove.FOILS[o.level] || Cove.FOILS.B1, h = hash(o.id || o.title), W = 171, X = 95, cove = o.place === "cove", place = Cove.PLACES.find((p) => p.id === o.place);
      const by = fit(o.by, 162, [[13, 1], [12, 1], [11.5, 2], [10.5, 2]]), t = fit(o.title, W, by.l.length > 1 ? [[17, 1], [16, 2], [15, 2], [13, 3]] : [[19, 1], [18, 2], [17, 2], [16, 2], [15, 2], [15, 3], [14, 3], [13, 3]]);
      const lh = t.size * 1.09, gap = 2.5 + by.size, high = t.size * .72 + (t.l.length - 1) * lh + gap + (by.l.length - 1) * 12.5, top = 46 + (112 - 46 - high) / 2 + t.size * .72, end = top + (t.l.length - 1) * lh;   // in the middle, between the city and the boxes
      const text = (l, y0, step) => l.map((x, i) => `<text x="${X}" y="${(y0 + i * step).toFixed(1)}">${esc(x)}</text>`).join("");
      const cells = o.mic ? [["ENTRANCE", "STAGE DOOR", 0], ["LEVEL", o.level, 119]] : [["ROW", "ABCDEFGHJKLM"[h % 12], 0], ["SEAT", 1 + (h >>> 5) % 28, 50], ["LEVEL", o.level, 112]];
      const boxes = `<rect width="${W}" height="31" rx="2.500" fill="#fff" fill-opacity=".72" stroke="#1F4E79" stroke-opacity=".5" stroke-width=".9"/>` + cells.map(([k, v, x]) => (x ? `<path d="M${x} 0V31" stroke="#1F4E79" stroke-opacity=".38" stroke-width=".9"/>` : "") + `<text x="${x + 7}" y="10.700" font-family="${BODY}" font-weight="800" font-size="7.500" letter-spacing=".8" fill="#476471">${k}</text><text x="${x + 6.5}" y="26" font-family="${TYPE}" font-weight="700" font-size="15" fill="#16262F">${v}</text>`).join("");
      const ink = o.stamp && `<g transform="translate(${W / 2} 14.500) rotate(-4)" stroke="#1F7A60"><rect x="-83" y="-17.500" width="166" height="35" rx="5" fill="#F4FBF8" fill-opacity=".9" stroke-width="2.200"/><rect x="-79.500" y="-14" width="159" height="28" rx="3" fill="none" stroke-width=".8"/><g stroke="none" fill="#1F7A60" text-anchor="middle" font-family="${BODY}" font-weight="900"><text y="-1.500" font-size="12.500" letter-spacing=".7">✓ ${esc(o.stamp[0])}</text><text y="10.500" font-size="10.500" letter-spacing=".6">${esc(o.stamp[1])}</text></g></g>`;
      let bars = "", b = 34, r = h; while (b < H - 13) { r = Math.imul(r ^ (r >>> 13), 0x5bd1e995) >>> 0; const w = 1 + r % 3 * .9; bars += `<rect x="305" y="${b.toFixed(1)}" width="21" height="${Math.min(w, H - 12 - b).toFixed(1)}"/>`; b += w + 1.1 + (r >>> 7) % 3 * .8; }
      const paper = (d, inside) => `<path d="${d}" fill="url(#${u}p)"/><g clip-path="url(#${u}${d === MAIN ? "c" : "d"})"><path d="${WAVES}" fill="none" stroke="#6FBFE0" stroke-opacity=".32" stroke-width=".6"/>${inside}<path d="${d}" fill="url(#${u}g)"/></g><path d="${d}" fill="none" stroke="#0D2740" stroke-opacity=".24" stroke-width=".7"/>`;
      const grad = (id, stops, more = 'x2="1" y2="1"') => `<linearGradient id="${u}${id}" ${more}>${stops.map(([at, c, a]) => `<stop offset="${at}" stop-color="${c}"${a == null ? "" : ` stop-opacity="${a}"`}/>`).join("")}</linearGradient>`;
      return `<svg viewBox="0 0 344 158" class="tk" aria-hidden="true" focusable="false"><defs>${grad("p", [[0, "#FFFEFB"], [.6, "#FDFBF5"], [1, "#F7F3E9"]])}${grad("g", [[0, "#fff", .2], [.3, "#fff", 0], [.62, "#fff", .08], [1, "#032238", .06]])}${grad("f", [[0, foil[0]], [.2, foil[1]], [.38, foil[2]], [.55, foil[3]], [.7, foil[1]], [.86, foil[2]], [1, foil[0]]], 'x2=".6" y2="1"')}${grad("m", [[0, "#7E8E99"], [.25, "#F3F7F9"], [.55, "#A9B7C0"], [.8, "#DDE6EB"], [1, "#5F6F7A"]], 'x2="1"')}${grad("l", [[0, "#fff", .95], [1, "#fff", .18]], 'x2="0" y2="1"')}
        <radialGradient id="${u}w" gradientUnits="userSpaceOnUse" cx="39" cy="82" r="80"><stop offset="0" stop-color="#fff"/><stop offset=".34" stop-color="#D9EFF9"/><stop offset="1" stop-color="#5FA9CC"/></radialGradient><clipPath id="${u}c"><path d="${MAIN}"/></clipPath><clipPath id="${u}d"><path d="${STUB}"/></clipPath></defs>
        <g class="tk-main"><rect x="7" y="${H - .4}" width="263" height="1.700" fill="#AFC1CB"/>${paper(MAIN, `<svg width="78" height="${H}" overflow="hidden"><rect width="78" height="${H}" fill="url(#${u}w)"/><path d="M34-4H44L68 130H10z" fill="url(#${u}l)"/>${PLANKS}${MIC.replace("IDm", u + "m")}${CURTAIN}<g transform="matrix(-1 0 0 1 78 0)">${CURTAIN}</g>${VALANCE}</svg>
          <rect x="78" width="7" height="${H}" fill="url(#${u}f)"/><path d="${Array.from({ length: 28 }, (_, k) => `M78 ${k * 6 + 4}l7-6`).join("")}" stroke="#fff" stroke-opacity=".5" stroke-width=".7"/><rect x="85" width="186" height="24" fill="#1F4E79"/><text x="${X}" y="16.300" font-family="${SHOW}" font-weight="600" font-size="13" letter-spacing="1.900" fill="#fff">${o.mic ? "OPEN MIC NIGHT" : "THE COVE STAGE"}</text>
          ${cove ? "" : Cove.flagSVG(o.place, X, 32, 16.5, 11) + EDGE(X, 32)}<text x="${X + (cove ? 0 : 22)}" y="41.300" font-family="${BODY}" font-weight="900" font-size="11" letter-spacing=".9" fill="#476471">${cove ? "OPENING SHOW" : esc(place.name.toUpperCase())}</text>
          <g font-family="${SHOW}" font-weight="600" font-size="${t.size}" fill="#103646">${text(t.l, top, lh)}</g><g font-family="${BODY}" font-weight="800" font-size="${by.size}" fill="#3A5764">${text(by.l, end + gap, 12.5)}</g><g transform="translate(${X} 116)">${ink || boxes}</g>`)}</g>
        <g class="tk-stub"><rect x="270" y="${H - .4}" width="67" height="1.700" fill="#AFC1CB"/>${paper(STUB, `<rect x="269" width="76" height="24" fill="#1F4E79"/><text x="308" y="17" text-anchor="middle" font-family="${SHOW}" font-weight="600" font-size="14.500" letter-spacing=".5" fill="#fff">${o.level}</text><text transform="translate(294 ${H / 2 + 12}) rotate(-90)" text-anchor="middle" font-family="${SHOW}" font-weight="600" font-size="${o.mic ? 14.5 : 16}" letter-spacing="1.500" fill="#103646">${o.mic ? "PERFORMER" : "ADMIT ONE"}</text><g fill="#223039">${bars}</g><text transform="translate(336 ${H / 2 + 11}) rotate(-90)" text-anchor="middle" font-family="${TYPE}" font-weight="600" font-size="7.500" letter-spacing="1.200" fill="#3A5764">No. ${100000 + h % 899999}</text>`)}</g></svg>`;
    };
    /* CINEMA TICKETS for The Cove Cinema (Dec 26, 2026, Dr. Sapna: "upgrading the cinema tickets look"): the same paper, stub and barcode as a theatre ticket,
       but a blue one: the city on the big screen, the audience and a box of popcorn, a film strip in the colours of the level, and the age rating.
       Cove.cinemaTicketSVG({ id, place, level, title, year, rating, tv, used: "2026-12-26" }); kind = other words instead of "Film · 2001". Cove.CINEMA_FILMS = [id, title, year, age rating, 1 = TV series] for A2 to C2:
       a short copy of shared/cinema-films.json for pages that don't load the whole list (cinema-test compares them). */
    Cove.CINEMA_FILMS = {
      london: [["paddington", "Paddington & Paddington 2", "2014 / 2017", "PG"], ["potter", "Harry Potter and the Philosopher's Stone", "2001", "PG"], ["enola", "Enola Holmes", "2020", "12"], ["sherlock", "Sherlock Holmes", "2009", "12A"], ["ladyvan", "The Lady in the Van", "2015", "12A"]],
      newyork: [["elf", "Elf", "2003", "PG"], ["museum", "Night at the Museum", "2006", "PG"], ["spiderverse", "Spider-Man: Into the Spider-Verse", "2018", "PG"], ["heights", "In the Heights", "2021", "PG"], ["innocence", "The Age of Innocence", "1993", "12A"]],
      novascotia: [["turningred", "Turning Red", "2022", "PG"], ["anne", "Anne of Green Gables", "1985", "U", 1], ["titanic", "Titanic", "1997", "12"], ["maudie", "Maudie", "2016", "12A"], ["washington", "Washington Black", "2025", "TV-14", 1]],
      seoul: [["kpop", "KPop Demon Hunters", "2025", "PG"], ["starlight", "Lost in Starlight", "2025", "PG"], ["ultron", "Avengers: Age of Ultron", "2015", "12A"], ["xokitty", "XO, Kitty", "2023", "12", 1], ["parasite", "Parasite", "2019", "15"]],
      singapore: [["planetearth", "Planet Earth II: Singapore", "2016", "PG", 1], ["wildcity", "Wild City", "2015", "", 1], ["cra", "Crazy Rich Asians", "2018", "12A"], ["pirates", "Pirates of the Caribbean: At World's End", "2007", "12A"], ["shirkers", "Shirkers", "2018", "12"]],
      malta: [["popeye", "Popeye", "1980", "U"], ["montecristo", "The Count of Monte Cristo", "2002", "PG"], ["jwd", "Jurassic World Dominion", "2022", "12A"], ["orient", "Murder on the Orient Express", "2017", "12A"], ["gladiator", "Gladiator", "2000", "15"]],
      gibraltar: [["monkeys", "Monkey Kingdom", "2015", "PG"], ["daylights", "The Living Daylights", "1987", "PG"], ["britainsun", "Gibraltar: Britain in the Sun", "2013-2014", "", 1], ["neanderthals", "Secrets of the Neanderthals", "2024", "PG"], ["mincemeat", "Operation Mincemeat", "2021", "12A"]],
      jamaica: [["coolrunnings", "Cool Runnings", "1993", "PG"], ["drno", "Dr. No", "1962", "PG"], ["marley", "Bob Marley: One Love", "2024", "12A"], ["bolt", "I Am Bolt", "2016", "PG"], ["notime", "No Time to Die", "2021", "12A"]] };
    const SCALLOP = Array.from({ length: 13 }, (_, k) => 6 + k * 12);   // the wavy short sides
    const CMAIN = "M0 0H270" + HOLES.map((y) => `V${y - 1.9}a1.9 1.9 0 0 0 0 3.8`).join("") + `V${H}H0` + SCALLOP.slice().reverse().map((y) => `V${y + 3.4}a3.4 3.4 0 0 0 0-6.8`).join("") + "V0z";
    const CSTUB = "M270 0H344" + SCALLOP.map((y) => `V${y - 3.4}a3.4 3.4 0 0 0 0 6.8`).join("") + `V${H}H270` + HOLES.slice().reverse().map((y) => `V${y + 1.9}a1.9 1.9 0 0 0 0-3.8`).join("") + "V0z";
    const seat = (x, y, w, c) => `<path d="M${x} ${y + w}V${y + w * .3}Q${x} ${y} ${x + w * .3} ${y}H${x + w * .7}Q${x + w} ${y} ${x + w} ${y + w * .3}V${y + w}z" fill="${c}"/><path d="M${x + w * .14} ${y + w * .2}Q${x + w * .5} ${y - w * .02} ${x + w * .86} ${y + w * .2}" stroke="#BFEAFA" stroke-opacity=".75" stroke-width="${(w * .06).toFixed(2)}" fill="none" stroke-linecap="round"/>`;
    const row = (n, x, y, w, c) => Array.from({ length: n }, (_, k) => seat(+(x + k * w * 1.1).toFixed(1), y, w, c)).join("");
    const FANS = '<g fill="#06202F"><path d="M10 104C8 95 13 88.500 20.500 88.500S32 94 31 102C31 108 27 112 21 112S11 110 10 104z"/><path d="M49.500 103C48.500 95 53.500 89.500 60 89.500S70.500 95 70 103C69.500 109 65.500 112 60 112S50 109 49.500 103z"/><path d="M58 90.500C57 86.500 58 84 60.500 82C60 84.500 60.500 86 62.500 84.500C61.800 86.800 62.500 88.500 63 90.500z"/></g><path d="M11.500 97.500C12.500 92.500 16 89 20.500 89S29 91.500 30.500 96.500M50.500 97.500C52 92.500 55.500 90 60 90S68 92.500 69.500 97.500" stroke="#9ADDF3" stroke-opacity=".85" stroke-width=".9" fill="none" stroke-linecap="round"/>';
    const POPCORN = '<g><ellipse cx="39" cy="155" rx="20" ry="3" fill="#031420" opacity=".5"/><path d="M22 116H56L52.500 156H25.500z" fill="#fff"/><path d="M28.800 116H35.600L36.300 156H30.900zM42.400 116H49.200L47.100 156H41.700z" fill="#1BA9D0"/><path d="M22 116H25L28 156H25.500zM53 116H56L52.500 156H50z" fill="#0A6A9C" opacity=".22"/><path d="M21 114.500H57V119H21z" fill="#0A6A9C"/><g fill="#FFFDF4" stroke="#CDBf9A" stroke-width=".7"><circle cx="26.500" cy="112" r="4.600"/><circle cx="34" cy="113" r="4.400"/><circle cx="43" cy="112.500" r="4.700"/><circle cx="51" cy="112.500" r="4.500"/><circle cx="30.500" cy="107" r="4.500"/><circle cx="39" cy="106.500" r="5"/><circle cx="47.300" cy="107" r="4.400"/><circle cx="35.500" cy="101.500" r="4"/><circle cx="43.500" cy="102" r="3.900"/></g><path d="M28 106.500q1.500-1.500 3 0M37 105q2-1.600 3.600.4M45.500 106.500q1.500-1.400 3 .2M24.500 111.500q1.500-1.300 3 .1M41.500 112q1.500-1.400 3 .1" stroke="#CDBF9A" stroke-width=".8" fill="none" stroke-linecap="round"/></g>';
    const REEL = '<g fill="none" stroke="#1BA9D0" stroke-opacity=".17"><circle cx="231" cy="73" r="45" stroke-width="2.500"/><circle cx="231" cy="73" r="6" stroke-width="2"/>' + [0, 72, 144, 216, 288].map((a) => `<circle cx="${(231 + 25 * Math.sin(a * Math.PI / 180)).toFixed(1)}" cy="${(73 - 25 * Math.cos(a * Math.PI / 180)).toFixed(1)}" r="11" stroke-width="2"/>`).join("") + "</g>";
    Cove.cinemaTicketSVG = function (o) {
      const u = "ck" + Math.random().toString(36).slice(2, 8), foil = Cove.FOILS[o.level] || Cove.FOILS.B1, h = hash(o.id || o.title), X = 99, W = 164, place = Cove.PLACES.find((p) => p.id === o.place);
      const t = fit(o.title, W, [[19, 1], [18, 2], [17, 2], [16, 2], [15, 2], [15, 3], [14, 3], [13, 3]]), lh = t.size * 1.09, gap = 16.5, high = t.size * .72 + (t.l.length - 1) * lh + gap, top = 47 + (111 - 47 - high) / 2 + t.size * .72, end = top + (t.l.length - 1) * lh;
      const kind = o.kind || `${o.tv ? "TV series" : o.place === "newyork" ? "Movie" : "Film"} · ${o.year}`, day = /^\d{4}-\d\d-\d\d/.test(o.used) ? new Date(o.used.slice(0, 10) + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase() : "";
      const cells = o.rating ? [["SCREEN", 1 + (h >>> 9) % 8, 0], ["ROW", "ABCDEFGHJKLM"[h % 12], 45], ["SEAT", 1 + (h >>> 5) % 28, 78], ["RATED", o.rating, 116]] : [["SCREEN", 1 + (h >>> 9) % 8, 0], ["ROW", "ABCDEFGHJKLM"[h % 12], 60], ["SEAT", 1 + (h >>> 5) % 28, 110]];
      const boxes = `<rect width="${W}" height="31" rx="2.500" fill="#fff" fill-opacity=".8" stroke="#0A6A9C" stroke-opacity=".55" stroke-width=".9"/>` + cells.map(([k, v, x]) => (x ? `<path d="M${x} 0V31" stroke="#0A6A9C" stroke-opacity=".4" stroke-width=".9"/>` : "") + `<text x="${x + 6}" y="10.700" font-family="${BODY}" font-weight="800" font-size="7.500" letter-spacing=".6" fill="#3F6478">${k}</text><text x="${x + 5.5}" y="26" font-family="${TYPE}" font-weight="700" font-size="${String(v).length > 4 ? 12.5 : 15}" fill="#16262F">${esc(v)}</text>`).join("");
      const ink = o.used && `<g transform="translate(${W / 2} 14.500) rotate(-4)" stroke="#1F7A60"><rect x="-70" y="-17.500" width="140" height="35" rx="5" fill="#F4FBF8" fill-opacity=".92" stroke-width="2.200"/><rect x="-66.500" y="-14" width="133" height="28" rx="3" fill="none" stroke-width=".8"/><g stroke="none" fill="#1F7A60" text-anchor="middle" font-family="${BODY}" font-weight="900"><text y="${day ? -1.5 : 5}" font-size="12.500" letter-spacing="1.200">✓ USED</text>${day ? `<text y="10.500" font-size="10.500" letter-spacing=".6">${day}</text>` : ""}</g></g>`;
      let bars = "", b = 34, r = h; while (b < H - 13) { r = Math.imul(r ^ (r >>> 13), 0x5bd1e995) >>> 0; const w = 1 + r % 3 * .9; bars += `<rect x="305" y="${b.toFixed(1)}" width="21" height="${Math.min(w, H - 12 - b).toFixed(1)}"/>`; b += w + 1.1 + (r >>> 7) % 3 * .8; }
      const grad = (id, stops, more = 'x2="1" y2="1"') => `<linearGradient id="${u}${id}" ${more}>${stops.map(([at, c, a]) => `<stop offset="${at}" stop-color="${c}"${a == null ? "" : ` stop-opacity="${a}"`}/>`).join("")}</linearGradient>`;
      const paper = (d, inside) => `<path d="${d}" fill="url(#${u}p)"/><g clip-path="url(#${u}${d === CMAIN ? "c" : "d"})">${inside}<path d="${d}" fill="url(#${u}g)"/></g><path d="${d}" fill="none" stroke="#0D2740" stroke-opacity=".26" stroke-width=".7"/>`;
      const bulbs = (from, to) => { let s = ""; for (let x = from; x <= to; x += 6.2) s += `<circle cx="${x.toFixed(1)}" cy="24" r="1.500"/>`; return `<g fill="#fff" stroke="#8FD8EF" stroke-width=".7">${s}</g>`; };
      const HALL = `<rect width="78" height="${H}" fill="url(#${u}h)"/><path d="M8 63L-14 ${H}H92L70 63z" fill="url(#${u}l)"/><path d="M5.500 24.500Q39 20 72.500 24.500V63.500Q39 68 5.500 63.500z" fill="#031420"/><g clip-path="url(#${u}s)"><rect x="6" y="20" width="66" height="48" fill="#DFF5FD"/><svg x="8" y="23" width="62" height="43" viewBox="0 0 102 104" preserveAspectRatio="xMidYMid slice">${Cove.sceneSVG(o.place, u + "x")}</svg></g><path d="M8 26.500Q39 22.300 70 26.500V61.500Q39 65.700 8 61.500z" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="1"/>${row(8, 2, 75, 8.6, "#125C80")}${row(6, -1, 86, 12.6, "#14709A")}${FANS}${row(4, -4, 103, 20.5, "#1787B6")}${row(3, -8, 128, 30, "#1BA3D6")}${POPCORN}`;
      return `<svg viewBox="0 0 344 158" class="tk" aria-hidden="true" focusable="false"><defs>${grad("p", [[0, "#FCFEFF"], [.6, "#F1F9FD"], [1, "#E1F1F8"]])}${grad("g", [[0, "#fff", .2], [.3, "#fff", 0], [.62, "#fff", .08], [1, "#032238", .06]])}${grad("f", [[0, foil[0]], [.2, foil[1]], [.38, foil[2]], [.55, foil[3]], [.7, foil[1]], [.86, foil[2]], [1, foil[0]]], 'x2=".6" y2="1"')}${grad("b", [[0, "#075384"], [1, "#0A77A8"]], 'x2="1"')}${grad("h", [[0, "#06253A"], [.45, "#0B4262"], [1, "#052033"]], 'x2="0" y2="1"')}${grad("l", [[0, "#E9FAFF", .55], [1, "#E9FAFF", 0]], 'x2="0" y2="1"')}
        <clipPath id="${u}c"><path d="${CMAIN}"/></clipPath><clipPath id="${u}d"><path d="${CSTUB}"/></clipPath><clipPath id="${u}s"><path d="M8 26.500Q39 22.300 70 26.500V61.500Q39 65.700 8 61.500z"/></clipPath></defs>
        <g class="tk-main"><rect x="1" y="${H - .4}" width="269" height="1.700" fill="#A3BCC9"/>${paper(CMAIN, `${REEL}<svg width="78" height="${H}" overflow="hidden">${HALL}</svg>
          <rect x="78" width="12" height="${H}" fill="url(#${u}f)"/><path d="M78 0V${H}M90 0V${H}" stroke="#0D2740" stroke-opacity=".3" stroke-width=".6"/><g fill="#0D2B3F" fill-opacity=".82">${Array.from({ length: 16 }, (_, k) => `<rect x="81.200" y="${(2.6 + k * 9.9).toFixed(1)}" width="5.600" height="4.900" rx="1.300"/>`).join("")}</g>
          <rect x="90" width="181" height="24" fill="url(#${u}b)"/>${bulbs(94, 268)}<text x="${X}" y="16" font-family="${SHOW}" font-weight="600" font-size="13" letter-spacing="1.700" fill="#fff">THE COVE CINEMA</text>
          ${Cove.flagSVG(o.place, X, 33, 16.5, 11)}${EDGE(X, 33)}<text x="${X + 22}" y="42.300" font-family="${BODY}" font-weight="900" font-size="11" letter-spacing=".9" fill="#3F6478">${esc(place.name.toUpperCase())}</text>
          <g font-family="${SHOW}" font-weight="600" font-size="${t.size}" fill="#0B3A5A">${t.l.map((x, i) => `<text x="${X}" y="${(top + i * lh).toFixed(1)}">${esc(x)}</text>`).join("")}</g><text x="${X}" y="${(end + gap).toFixed(1)}" font-family="${BODY}" font-weight="800" font-size="12.500" fill="#345B6E">${esc(kind)}</text><g transform="translate(${X} 116)">${ink || boxes}</g>`)}</g>
        <g class="tk-stub"><rect x="270" y="${H - .4}" width="73" height="1.700" fill="#A3BCC9"/>${paper(CSTUB, `<rect x="269" width="76" height="24" fill="url(#${u}b)"/>${bulbs(275, 341)}<text x="307" y="17" text-anchor="middle" font-family="${SHOW}" font-weight="600" font-size="14.500" letter-spacing=".5" fill="#fff">${o.level}</text><text transform="translate(294 ${H / 2 + 12}) rotate(-90)" text-anchor="middle" font-family="${SHOW}" font-weight="600" font-size="16" letter-spacing="1.500" fill="#0B3A5A">ADMIT ONE</text><g fill="#1D3442">${bars}</g><text transform="translate(336 ${H / 2 + 11}) rotate(-90)" text-anchor="middle" font-family="${TYPE}" font-weight="600" font-size="7.500" letter-spacing="1.200" fill="#345B6E">No. ${100000 + h % 899999}</text>`)}</g></svg>`;
    };
    // The ticket for a city and level: Cove.cinemaTicket("london", "B1")
    Cove.cinemaTicket = function (place, level, used) {
      const f = (Cove.CINEMA_FILMS[place] || [])[Cove.LEVELS.indexOf(level)];
      return f ? Cove.cinemaTicketSVG({ id: f[0], place, level, title: f[1], year: f[2], rating: f[3], tv: f[4], used }) : "";
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
