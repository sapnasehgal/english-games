/*
 * Nickname filter: blocks swear words and slurs in English, Spanish, Catalan and French.
 *
 * Usage:  const r = checkNickname("Núria_22");  // { ok: true } or { ok: false, reason: "..." }
 *
 * This runs in the browser for instant feedback. The same rules must ALSO be
 * enforced in the database (Supabase), because browser code can be bypassed.
 * Dr. Sapna can always rename a student from the teacher page.
 *
 * How it catches disguises: lowercases, removes accents, turns 0/1/3/4/5/7/@/$
 * into letters, ignores symbols/spaces between letters ("p.u.t.a"), and allows
 * stretched letters ("fuuuck", "merrrde").
 */
(function (global) {
  "use strict";

  // Blocked anywhere inside the nickname, even when joined to other words ("xXputaXx").
  const ANYWHERE = [
    // English
    "fuck", "fuk", "fck", "fvck", "shit", "cunt", "bitch", "bastard", "wanker", "whore",
    "slut", "pussy", "nigg", "retard", "twat", "bollock", "asshole", "arsehole",
    "dildo", "porn", "penis", "vagina", "hitler", "nazi", "motherf", "jackass", "dumbass",
    // Spanish
    "puta", "puto", "joder", "jodete", "polla", "verga", "mierda", "cabron", "gilipolla",
    "pendejo", "culero", "maricon", "zorra", "chinga", "mamon", "cojon", "follar", "imbecil",
    "subnormal", "hijodeputa", "malnacido",
    // Catalan
    "merda", "collons", "malparit", "gilipolles", "fotut",
    // French
    "merde", "putain", "salope", "connard", "connasse", "encule", "couille",
    "batard", "tapette", "branleur", "foutre", "fdp", "ntm",
  ];

  // Blocked only as a whole word, because they hide inside innocent words
  // ("class", "culture", "Dickens", "peacock", "grape", "Penélope", "unique", "computer").
  const WHOLE_WORD = [
    // English
    "ass", "arse", "dick", "cock", "rape", "fag", "fags", "tits", "boob", "boobs", "sex", "kys", "hdp",
    // Spanish / Catalan
    "cono", "pene", "culo", "pinche", "capullo", "cago", "marica", "idiota",
    "cony", "cul", "cabro", "fotre", "cagar", "pixa",
    // French
    "con", "conne", "bite", "pd", "chier", "pute", "putes", "pede", "nique", "niquer",
  ];

  // Innocent words that contain an ANYWHERE word; ignored before checking.
  const ALLOWED = [
    "computadora", "pollastr", "disputa", "imputa", "amputa", "vergara", "scunthorpe", "penistone", "nazir",
  ];

  const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s", "!": "i", "|": "l" };

  function toLetters(s) {
    s = s.toLowerCase().replace(/l·l/g, "ll").normalize("NFD").replace(/[̀-ͯ]/g, "");
    return s.replace(/[0134578@$!|]/g, (c) => LEET[c]);
  }

  // "polla" -> /p+o+l{2,}a+/  : allows "pollla" but NOT "pola" (so "Polanco" is fine)
  function pattern(word) {
    return toLetters(word).replace(/(.)\1*/g, (run, ch) => (run.length > 1 ? `${ch}{${run.length},}` : `${ch}+`));
  }
  const ANY_RE = ANYWHERE.map((w) => new RegExp(pattern(w)));
  const WHOLE_RE = WHOLE_WORD.map((w) => new RegExp(`^${pattern(w)}$`));
  const ALLOWED_RE = ALLOWED.map((w) => new RegExp(pattern(w), "g"));

  function checkNickname(raw) {
    const name = (raw || "").trim();
    if (name.length < 3) return { ok: false, reason: "Your nickname needs at least 3 characters." };
    if (name.length > 16) return { ok: false, reason: "Your nickname can be 16 characters at most." };
    if (/@/.test(name)) return { ok: false, reason: "Please don't use your email as a nickname." };
    if (!/^[\p{L}\p{N} _.·-]+$/u.test(name))
      return { ok: false, reason: "Use letters, numbers, spaces, - _ or . only." };

    // Whole words: split on spaces/symbols and on camelCase ("BigAss" -> big, ass)
    const words = name.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2").split(/[^\p{L}\p{N}·]+/u).filter(Boolean);
    for (const w of words) {
      const t = toLetters(w);
      if (WHOLE_RE.some((re) => re.test(t))) return blocked();
    }

    // Anywhere: glue everything together so "p.u.t.a" and "f u c k" are caught too
    let joined = toLetters(name).replace(/[^a-z]/g, "");
    for (const re of ALLOWED_RE) joined = joined.replace(re, "_");
    if (ANY_RE.some((re) => re.test(joined))) return blocked();
    return { ok: true };
  }

  /* Longer text (profile blurb). Checks word by word, so "this hit" is not read as "shit",
   * but s p a c e d letters are still joined. Also keeps contact details out (minors). */
  function checkText(raw, max) {
    const text = (raw || "").trim();
    max = max || 300;
    if (text.length > max) return { ok: false, reason: `Please use ${max} characters or fewer.` };
    if (/@|https?:|www\.|\.com\b|\.es\b|\.cat\b/i.test(text)) return { ok: false, reason: "Please don't share emails, links or social media here." };
    if (/(\d[\s.-]?){7,}/.test(text)) return { ok: false, reason: "Please don't share phone numbers here." };
    const tokens = text.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2").split(/[^\p{L}\p{N}·@$!|]+/u).filter(Boolean);
    const words = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].length === 1) { let run = ""; while (i < tokens.length && tokens[i].length === 1) run += tokens[i++]; i--; words.push(run); }
      else words.push(tokens[i]);
    }
    for (const w of words) {
      const t = toLetters(w);
      if (WHOLE_RE.some((re) => re.test(t))) return blockedText();
      let joined = t.replace(/[^a-z]/g, "");
      for (const re of ALLOWED_RE) joined = joined.replace(re, "_");
      if (ANY_RE.some((re) => re.test(joined))) return blockedText();
    }
    return { ok: true };
  }
  function blockedText() {
    return { ok: false, reason: "Some words in your text aren't allowed. Please change them." };
  }

  function blocked() {
    return { ok: false, reason: "That nickname isn't allowed. Please choose a different one." };
  }

  global.checkNickname = checkNickname;
  global.checkText = checkText;
  if (typeof module !== "undefined") module.exports = { checkNickname, checkText };
})(typeof window !== "undefined" ? window : globalThis);
