/*
 * The Cove passport: one stamp per place per level, earned with 80% or more
 * in that place's reading + listening lesson.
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
  ];
  Cove.LEVELS = LEVELS;
  Cove.PASS_MARK = PASS;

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
