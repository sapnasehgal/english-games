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
 *   Cove.stampSVG(place, level, date) -> stamp artwork
 *
 * Stamps are kept in this browser (localStorage) until student login (Supabase) is added.
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const KEY = "cove-passport";
  const PASS = 80;
  const LEVELS = ["A2", "B1", "B2", "C1"];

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
  // Places that have Grammar and Writing activities (all four levels). Keep this up to date!
  const EXTRA_ACTIVITIES = {
    london: ["grammar", "writing", "speaking"],
    newyork: ["grammar", "writing", "speaking"],
    jamaica: ["grammar", "writing", "speaking"],
    novascotia: ["grammar", "writing", "speaking"]
  };
  const ACT_KEY = "cove-activities";
  Cove.ACTIVITY_NAMES = { read: "🎧 Listen & read", grammar: "✏️ Grammar", writing: "📝 Writing", speaking: "🎤 Speaking" };
  Cove.ACTIVITY_PAGES = { read: "index.html", grammar: "grammar.html", writing: "writing.html", speaking: "speaking.html" };
  // Activity links for the top of a lesson page (relative to lessons/). Speaking only where it exists.
  Cove.activityLinksHTML = function (id, level, here) {
    const list = ["read", "grammar", "writing"].concat((EXTRA_ACTIVITIES[id] || []).includes("speaking") ? ["speaking"] : []);
    return list.map((k) => k === here
      ? `<a class="here" href="#">${Cove.ACTIVITY_NAMES[k].replace("&", "&amp;")}</a>`
      : `<a href="${Cove.ACTIVITY_PAGES[k]}?place=${id}&level=${level}">${Cove.ACTIVITY_NAMES[k].replace("&", "&amp;")}</a>`).join("");
  };
  Cove.hasActivity = (id, activity) => activity === "read" || (EXTRA_ACTIVITIES[id] || []).includes(activity);
  Cove.LEVELS = LEVELS;
  Cove.PASS_MARK = PASS;

  const readActs = () => { try { return JSON.parse(localStorage.getItem(ACT_KEY)) || {}; } catch (e) { return {}; } };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const normalizeLevel = (level) => LEVELS.includes(String(level || '').toUpperCase()) ? String(level).toUpperCase() : Cove.level.get();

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
    // The country stamp: earned when every level from A2 up to the student's
    // level has a stamp. Worked out fresh each time, so it disappears when the
    // level goes up and comes back once the new level is done too.
    // Its date = the day the last of those level stamps was earned.
    countryComplete(id, targetLevel) {
      const place = read()[id] || {};
      const needed = this.availableLevels(targetLevel);
      if (!needed.every((l) => place[l])) return null;
      return { date: needed.map((l) => place[l].date || "").sort().pop() };
    },
    required(id) { return ["read"].concat(EXTRA_ACTIVITIES[id] || []); },
    done(id, level) { const a = readActs(); return (a[id] && a[id][level]) || {}; },
    missing(id, level) { const d = this.done(id, level); return this.required(id).filter((k) => !d[k]); },
    // Record a finished activity. Grammar and Listen & read need 80%; writing counts when finished.
    complete(id, level, activity, pct) {
      const passed = activity === "writing" || activity === "speaking" || pct >= PASS;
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
        if (this.countryComplete(place.id, targetLevel)) total++;
      });
      return total;
    },
  };

  /* What to show after an activity: the new stamp, or which activities are still needed.
     Links are relative to the lessons/ folder. */
  Cove.stampStatusHTML = function (place, level, result, targetLevel) {
    const q = `?place=${place.id}&level=${level}`;
    const stampBox = (svg, w) => `<div class="big-stamp land" style="width:${w}px;margin:6px auto 10px">${svg}</div>`;
    if (result.stamped) {
      const saved = Cove.passport.get(place.id, level) || {};
      const flag = Cove.passport.countryComplete(place.id, targetLevel);
      return `<div class="stamp-status">${stampBox(Cove.stampSVG(place, level, saved.date), 170)}
        <h2>You earned the ${place.name} ${level} stamp!</h2>
        ${flag ? `${stampBox(Cove.flagStampSVG(place, flag.date), 140)}<h2>You earned the ${place.flag} ${place.country} flag stamp!</h2>` : ""}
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

  Cove.flagStampSVG = function (place, date) {
    const uid = "f" + Math.random().toString(36).slice(2, 8);
    const c = place.color;
    const when = date ? new Date(date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toUpperCase() : "";
    return `<svg viewBox="0 0 120 120" class="stamp-art" role="img" aria-label="${place.country} flag stamp">
      <defs><path id="${uid}" d="M60 60 m-41 0 a41 41 0 1 1 82 0 a41 41 0 1 1 -82 0"/></defs>
      <g fill="none" stroke="${c}" opacity=".92"><circle cx="60" cy="60" r="54" stroke-width="4"/><circle cx="60" cy="60" r="47" stroke-width="1.5" stroke-dasharray="3 3"/><circle cx="60" cy="60" r="31" stroke-width="2"/></g>
      <text font-family="inherit" font-size="10.5" font-weight="900" letter-spacing="1.8" fill="${c}"><textPath href="#${uid}" startOffset="25%" text-anchor="middle">${place.country.toUpperCase()}</textPath></text>
      <text x="60" y="64" text-anchor="middle" font-family="Arial, sans-serif" font-size="34">${place.flag}</text>
      ${when ? `<text x="60" y="82" text-anchor="middle" font-family="inherit" font-size="6.5" font-weight="800" fill="${c}">${when}</text>` : ""}
      <text x="60" y="96" text-anchor="middle" font-family="inherit" font-size="7" font-weight="900" letter-spacing="1" fill="${c}">COUNTRY COMPLETE</text>
    </svg>`;
  };

  /* A round ink stamp with the place name around the edge. */
  Cove.stampSVG = function (place, level, date) {
    const uid = "s" + Math.random().toString(36).slice(2, 8);
    const c = place.color;
    const when = date ? new Date(date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toUpperCase() : "";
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
      <text x="60" y="66" text-anchor="middle" font-family="inherit" font-size="22" font-weight="900" fill="${c}">${level}</text>
      ${when ? `<text x="60" y="80" text-anchor="middle" font-family="inherit" font-size="6.5" font-weight="800" fill="${c}">${when}</text>` : ""}
    </svg>`;
  };
})(typeof window !== "undefined" ? window : globalThis);
