/*
 * The Teaching Cove: "track changes" for writing feedback.
 * Cove.diffHTML(original, corrected) compares the two texts word by word and returns HTML:
 *   <del class="tc-del">removed words</del>  (soft orange, crossed out: never red)
 *   <ins class="tc-ins">added words</ins>    (green, underlined)
 * Cove.diffCount(original, corrected) = how many changes there are.
 * Used by the Teacher page (live, while Dr. Sapna corrects) and by "My work" (students).
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // Words (with apostrophes and hyphens), single punctuation marks, and runs of spaces/new lines
  const TOKEN = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*|\s+|[^\s\p{L}\p{N}]/gu;
  const tokens = (t) => String(t || "").replace(/\r\n?/g, "\n").match(TOKEN) || [];

  // Longest common subsequence on tokens -> list of [type, text] with type "=", "-" or "+"
  function diff(a, b) {
    const A = tokens(a), B = tokens(b);
    // Same start and end are skipped (faster for long texts with few changes)
    let s = 0;
    while (s < A.length && s < B.length && A[s] === B[s]) s++;
    let e = 0;
    while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
    const a2 = A.slice(s, A.length - e), b2 = B.slice(s, B.length - e);
    const n = a2.length, m = b2.length;
    const L = new Uint32Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        L[i * (m + 1) + j] = a2[i] === b2[j] ? L[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(L[(i + 1) * (m + 1) + j], L[i * (m + 1) + j + 1]);
      }
    }
    const out = [];
    const push = (type, text) => { const last = out[out.length - 1]; if (last && last[0] === type) last[1] += text; else out.push([type, text]); };
    A.slice(0, s).forEach((t) => push("=", t));
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a2[i] === b2[j]) { push("=", a2[i]); i++; j++; }
      else if (L[(i + 1) * (m + 1) + j] >= L[i * (m + 1) + j + 1]) { push("-", a2[i]); i++; }
      else { push("+", b2[j]); j++; }
    }
    while (i < n) push("-", a2[i++]);
    while (j < m) push("+", b2[j++]);
    A.slice(A.length - e).forEach((t) => push("=", t));
    // A single space kept between two changes reads better as part of the change: "-old +new" not "-old = +new"
    for (let k = 1; k < out.length - 1; k++) {
      if (out[k][0] === "=" && /^ $/.test(out[k][1]) && out[k - 1][0] !== "=" && out[k + 1][0] !== "=") {
        out[k] = ["~", out[k][1]];
      }
    }
    const merged = [];
    out.forEach(([t, x]) => {
      if (t === "~") { merged.push(["-", x], ["+", x]); return; }
      merged.push([t, x]);
    });
    // Put all removed text before all added text inside each run of changes
    const res = [];
    for (let k = 0; k < merged.length;) {
      if (merged[k][0] === "=") { res.push(merged[k]); k++; continue; }
      let del = "", ins = "";
      while (k < merged.length && merged[k][0] !== "=") { if (merged[k][0] === "-") del += merged[k][1]; else ins += merged[k][1]; k++; }
      if (del === ins) { res.push(["=", del]); continue; }
      if (del) res.push(["-", del]);
      if (ins) res.push(["+", ins]);
    }
    return res;
  }

  function diffHTML(original, corrected) {
    if (corrected == null || corrected === original) return esc(original || "");
    return diff(original, corrected).map(([t, x]) => {
      if (t === "=") return esc(x);
      // Show new paragraphs as real line breaks, but mark them
      const shown = esc(x).replace(/\n/g, "¶\n");
      return t === "-" ? `<del class="tc-del">${shown}</del>` : `<ins class="tc-ins">${shown}</ins>`;
    }).join("");
  }
  function diffCount(original, corrected) {
    if (corrected == null || corrected === original) return 0;
    let n = 0, prev = "=";
    diff(original, corrected).forEach(([t]) => { if (t !== "=" && prev === "=") n++; prev = t; });
    return n;
  }

  // Colours for the changes (added once to the page)
  if (global.document && !document.getElementById("coveDiffStyle")) {
    const css = document.createElement("style");
    css.id = "coveDiffStyle";
    css.textContent = ".tc-del{background:#FFE6D1;color:#9A5B1E;text-decoration:line-through;text-decoration-thickness:2px;border-radius:3px;padding:0 1px}" +
      ".tc-ins{background:#D9F5E5;color:#0F6A3F;text-decoration:none;border-bottom:2px solid #3DBE7E;border-radius:3px;padding:0 1px;margin-left:2px;font-weight:700}" +
      ".tc-key{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;font-weight:800;color:var(--muted,#5b7380);margin:6px 0}";
    (document.head || document.documentElement).appendChild(css);
  }
  Cove.diff = diff;
  Cove.diffHTML = diffHTML;
  Cove.diffCount = diffCount;
  Cove.diffKeyHTML = '<div class="tc-key"><span><del class="tc-del">crossed out</del> = take this out</span><span><ins class="tc-ins">green</ins> = put this in</span></div>';
})(typeof window !== "undefined" ? window : globalThis);
