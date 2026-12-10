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
    { id: "london",   name: "London",   country: "United Kingdom", color: "#075384", ready: true },
    { id: "newyork",  name: "New York", country: "USA",            color: "#0E8FB3", ready: false },
    { id: "novascotia", name: "Nova Scotia", country: "Canada",   color: "#3EAA85", ready: false },
    { id: "seoul",    name: "Seoul",    country: "South Korea",    color: "#8E74C8", ready: false },
    { id: "singapore", name: "Singapore", country: "Southeast Asia", color: "#D99A1E", ready: false },
  ];
  Cove.LEVELS = LEVELS;
  Cove.PASS_MARK = PASS;

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };

  Cove.passport = {
    get(id, level) { const p = read(); return (p[id] && p[id][level]) || null; },
    stamp(id, level, pct) {
      if (pct < PASS) return false;
      const p = read();
      p[id] = p[id] || {};
      const old = p[id][level];
      p[id][level] = { pct: Math.max(pct, old ? old.pct : 0), date: old ? old.date : new Date().toISOString().slice(0, 10) };
      localStorage.setItem(KEY, JSON.stringify(p));
      return true;
    },
    count() { const p = read(); return Object.values(p).reduce((n, lv) => n + Object.keys(lv).length, 0); },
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
