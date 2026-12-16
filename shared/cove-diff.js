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

  // marks = [{ start, end, n }] in the corrected text: highlighted words with a numbered comment
  function diffHTML(original, corrected, marks) {
    const same = corrected == null || corrected === original;
    const segs = same ? [["=", original || ""]] : diff(original, corrected);
    marks = (marks || []).filter((m) => m && m.end > m.start);
    let pos = 0; // position in the corrected text
    const markAt = (i) => marks.find((m) => i >= m.start && i < m.end);
    // Split a run of corrected text where comments start and end
    const withMarks = (text, wrap) => {
      let out = "", k = 0;
      while (k < text.length) {
        const m = markAt(pos + k);
        let j = k + 1;
        while (j < text.length && markAt(pos + j) === m) j++;
        const piece = wrap(esc(text.slice(k, j)));
        out += m ? `<mark class="tc-c" data-c="${m.n}">${piece}</mark>${pos + j === m.end ? `<sup class="tc-cn">${m.n}</sup>` : ""}` : piece;
        k = j;
      }
      pos += text.length;
      return out;
    };
    return segs.map(([t, x]) => {
      // Show new paragraphs as real line breaks, but mark them
      if (t === "-") return `<del class="tc-del">${esc(x).replace(/\n/g, "¶\n")}</del>`;
      if (t === "+") return withMarks(x, (h) => `<ins class="tc-ins">${h.replace(/\n/g, "¶\n")}</ins>`);
      return withMarks(x, (h) => h);
    }).join("");
  }

  /* ---------- Comments (like Word): { id, quote, at, text } ----------
     quote = the words the comment is about; at = where they were when the comment was made.
     If the text changes, the nearest copy of the quote is used; if it's gone, the comment stays in the list. */
  function locate(text, c) {
    if (!c || !c.quote) return null;
    let best = null, i = text.indexOf(c.quote);
    while (i !== -1) { if (best === null || Math.abs(i - c.at) < Math.abs(best - c.at)) best = i; i = text.indexOf(c.quote, i + 1); }
    return best === null ? null : { start: best, end: best + c.quote.length };
  }
  function commentMarks(text, comments) {
    return (comments || []).map((c, i) => { const r = locate(text || "", c); return r ? { ...r, n: i + 1 } : null; }).filter(Boolean);
  }
  function commentListHTML(comments, opts = {}) {
    if (!comments || !comments.length) return "";
    return `<ol class="tc-notes">${comments.map((c, i) => `<li data-c="${i + 1}"><span class="tc-cn">${i + 1}</span>
      <span class="tc-q">“${esc(c.quote.length > 40 ? c.quote.slice(0, 38) + "…" : c.quote)}”</span>${esc(c.text)}
      ${opts.editable ? `<button type="button" class="tc-x" data-del-comment="${esc(c.id)}" aria-label="Delete this comment">✕</button>` : ""}</li>`).join("")}</ol>`;
  }
  // Text with corrections + comment highlights, and the comments beside it (Word-style)
  function markedHTML(original, corrected, comments, opts = {}) {
    const shown = corrected == null ? original : corrected;
    const body = diffHTML(original, corrected, commentMarks(shown, comments));
    if (!comments || !comments.length) return `<div class="text ${opts.cls || ""}">${body}</div>`;
    return `<div class="tc-side"><div class="text ${opts.cls || ""}">${body}</div><div class="tc-margin"><b>💬 Comments</b>${commentListHTML(comments, opts)}</div></div>`;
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
      ".tc-c{background:#FFF1A8;border-bottom:2px solid #F0C04A;border-radius:2px;padding:0 1px;color:inherit}" +
      ".tc-cn{display:inline-block;min-width:15px;font-size:10px;line-height:15px;font-weight:900;text-align:center;background:#F0C04A;color:#4a3800;border-radius:999px;padding:0 3px;margin:0 1px;vertical-align:super}" +
      ".tc-side{display:grid;grid-template-columns:minmax(0,1fr) minmax(170px,34%);gap:10px;align-items:start}" +
      ".tc-margin{font-size:14px;color:var(--deep-sea,#075384)}" +
      ".tc-notes{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:8px}" +
      ".tc-notes li{position:relative;padding:8px 26px 8px 10px;border-radius:10px;background:#FFF9D6;border:1px solid #F0D36A;box-shadow:0 2px 6px rgba(120,90,0,.08);color:#3d3200;font-weight:700;line-height:1.4}" +
      ".tc-notes li .tc-cn{vertical-align:baseline;margin:0 6px 0 0}" +
      ".tc-q{display:block;font-weight:600;font-style:italic;color:#7a6a2a;font-size:12px;margin-bottom:2px}" +
      ".tc-x{position:absolute;top:4px;right:4px;border:0;background:none;color:#9a7a20;font-weight:900;cursor:pointer;font-size:14px}" +
      "@media(max-width:700px){.tc-side{grid-template-columns:1fr}}" +
      ".tc-key{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;font-weight:800;color:var(--muted,#5b7380);margin:6px 0}";
    (document.head || document.documentElement).appendChild(css);
  }
  Cove.diff = diff;
  Cove.diffHTML = diffHTML;
  Cove.diffCount = diffCount;
  Cove.commentMarks = commentMarks;
  Cove.commentListHTML = commentListHTML;
  Cove.markedHTML = markedHTML;
  Cove.diffKeyHTML = '<div class="tc-key"><span><del class="tc-del">crossed out</del> = take this out</span><span><ins class="tc-ins">green</ins> = put this in</span></div>';
})(typeof window !== "undefined" ? window : globalThis);
