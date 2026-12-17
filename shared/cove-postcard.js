/*
 * The Teaching Cove: colour-your-postcard reward (after a final writing copy).
 * The place's landmark picture (the one on its country stamp) becomes a colouring page:
 * tap a shape to fill it, or draw with the pen. Works with a mouse, a finger or a pen.
 *
 * Cove.Postcard.open({ place, key, intro })
 *   place = a Cove.PLACES entry; key = where the finished card is saved on this device
 * Cove.Postcard.saved(key) → the saved postcard SVG (or null)
 * Needs passport.js (Cove.sceneSVG) and cove-game.css (.overlay / .dialog).
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const NS = "http://www.w3.org/2000/svg";
  const INK = "#2F3E48";
  const COLOURS = ["#E2574C", "#F28CB1", "#F2A65A", "#F5C64A", "#FFF3B0", "#7CC36E", "#2E8B57", "#8FD3F4",
    "#1BBBE2", "#2F6FB0", "#7B5EA7", "#A0693A", "#D9B48F", "#9AA7B0", "#FFFFFF", "#2B2B30"];
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const storeKey = (key) => "cove-postcard-" + key;

  function addStyle() {
    if (document.getElementById("covePostcardStyle")) return;
    const css = document.createElement("style");
    css.id = "covePostcardStyle";
    css.textContent = `
      .pc-dialog{width:min(560px,100%);padding:22px}
      .pc-card{display:block;width:min(400px,100%);margin:6px auto 10px;touch-action:none;user-select:none;-webkit-user-select:none;border-radius:10px;box-shadow:0 8px 22px rgba(7,83,132,.18);background:#fff}
      .pc-card.fill .pc-shape{cursor:pointer}.pc-card.pen{cursor:crosshair}.pc-card.erase{cursor:cell}
      .pc-colours{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:4px 0 8px}
      .pc-colours button{width:30px;height:30px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.18);cursor:pointer;padding:0}
      .pc-colours button.on{box-shadow:0 0 0 3px #075384;transform:scale(1.12)}
      .pc-tools{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}
      .pc-tools .btn{padding:7px 12px;font-size:14px}.pc-tools .btn.on{background:var(--deep-sea,#075384);color:#fff}
      .pc-points{display:inline-block;margin:0 0 8px;padding:6px 14px;border-radius:999px;background:#FFD84D;color:#5a4300;font-weight:900}`;
    document.head.appendChild(css);
  }

  // The postcard: white card, the landmark as line art, and a caption
  // Tile size per level: A2 big shapes; B1–C1 a mosaic that gets finer (older students like detail)
  // B1 = big areas (sky, sea, ground) get a few wavy bands; B2/C1 (mosaic) is only used by the demo: they get a card
  const TILE = { A2: 0, B1: 15, B2: 6.5, C1: 4.6, C2: 4.6 };
  const BORDER = { A2: 13, B1: 9, B2: 6.5, C1: 4.6, C2: 4.6 };
  // A frame of little tiles around the picture
  function borderTiles(level) {
    const L = BORDER[level] || 13, out = [];
    const side = (x0, y0, len, horiz) => {
      const n = Math.max(1, Math.round(len / L)), step = len / n;
      for (let k = 0; k < n; k++) {
        const a = k * step;
        out.push(horiz ? `<rect class="pc-shape" x="${(x0 + a).toFixed(2)}" y="${y0}" width="${step.toFixed(2)}" height="4.5"/>` : `<rect class="pc-shape" x="${x0}" y="${(y0 + a).toFixed(2)}" width="4.5" height="${step.toFixed(2)}"/>`);
      }
    };
    side(3, 3, 114, true); side(3, 113.5, 114, true); side(3, 7.5, 106, false); side(112.5, 7.5, 106, false);
    if (level === "B1") { // a star in each corner
      const star = (cx, cy) => `<polygon class="pc-shape" points="${Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 2.4 : 5.6, a = -Math.PI / 2 + k * Math.PI / 5; return (cx + r * Math.cos(a)).toFixed(2) + "," + (cy + r * Math.sin(a)).toFixed(2); }).join(" ")}"/>`;
      out.push(star(5.25, 5.25), star(114.75, 5.25), star(5.25, 115.75), star(114.75, 115.75));
    }
    return `<g fill="#FFFFFF" stroke="${INK}" stroke-width=".4">${out.join("")}</g>`;
  }
  function blankCard(place, level) {
    const u = "pc" + Math.random().toString(36).slice(2, 7);
    return `<svg xmlns="${NS}" viewBox="0 0 120 132" class="pc-card" role="img" aria-label="Postcard from ${esc(place.name)} to colour in">
      <rect width="120" height="132" rx="4" fill="#FFFDF8"/>
      ${borderTiles(level)}
      <defs><clipPath id="${u}c"><rect width="102" height="104" rx="2"/></clipPath></defs>
      <g class="pc-scene" clip-path="url(#${u}c)" transform="translate(9 9)">${Cove.sceneSVG(place.id, u)}</g>
      <rect x="9" y="9" width="102" height="104" rx="2" fill="none" stroke="${INK}" stroke-width=".8"/>
      <g class="pc-ink"></g>
      <text x="60" y="126.5" text-anchor="middle" font-family="Fredoka, Nunito, Arial, sans-serif" font-size="7" font-weight="600" fill="#075384">Greetings from ${esc(place.name)}!</text>
    </svg>`;
  }
  // Turn the coloured picture into line art: every shape white with a dark outline
  function toLineArt(svg) {
    const scene = svg.querySelector(".pc-scene");
    scene.querySelectorAll("defs").forEach((d) => d.remove());
    scene.querySelectorAll("[opacity],[fill-opacity]").forEach((el) => { el.removeAttribute("opacity"); el.removeAttribute("fill-opacity"); });
    scene.querySelectorAll("path, rect, circle, ellipse, polygon").forEach((el) => {
      const cs = getComputedStyle(el);
      const filled = cs.fill && cs.fill !== "none" && !/rgba\(.*,\s*0\)$/.test(cs.fill);
      const stroked = cs.stroke && cs.stroke !== "none";
      if (filled) { el.setAttribute("fill", "#FFFFFF"); el.classList.add("pc-shape"); }
      else el.setAttribute("fill", "none");
      el.setAttribute("stroke", INK);
      if (!stroked || filled) el.setAttribute("stroke-width", ".55");
      el.setAttribute("stroke-linejoin", "round");
    });
    scene.querySelectorAll("g").forEach((g) => { g.removeAttribute("fill"); g.removeAttribute("stroke"); g.removeAttribute("opacity"); });
    scene.querySelectorAll('[fill="none"]').forEach((el) => el.setAttribute("pointer-events", "none"));
  }

  // Mosaic: every big shape is split into small tiles from one shared, slightly wobbly grid
  function rng(seedText) {
    let h = 1779033703;
    for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353), h = (h << 13) | (h >>> 19);
    return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  }
  function mosaic(svg, place, level) {
    const T = TILE[level];
    if (!T) return;
    const scene = svg.querySelector(".pc-scene"), rand = rng(place.id + level);
    const cols = Math.ceil(106 / T) + 1, rows = Math.ceil(108 / T) + 1, P = [];
    for (let i = 0; i <= cols; i++) { P[i] = []; for (let j = 0; j <= rows; j++) {
      const edge = i === 0 || j === 0 || i === cols || j === rows;
      P[i][j] = [-2 + i * T + (edge ? 0 : (rand() - .5) * T * .55), -2 + j * T + (edge ? 0 : (rand() - .5) * T * .55)];
    } }
    const cells = [];
    if (level === "B1") { // wavy bands across the picture
      for (let y = -2; y < 106; y += T) {
        const top = [], bottom = [];
        for (let x = -2; x <= 104; x += 3) { top.push([x, y + 1.8 * Math.sin(x / 7 + y)]); bottom.push([x, y + T + 1.8 * Math.sin(x / 7 + y + T)]); }
        cells.push(top.concat(bottom.reverse()));
      }
    } else for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1];
      if ((i + j) % 2) cells.push([a, b, c], [a, c, d]);
      else cells.push([a, b, d], [b, c, d]);
    }
    const moved = (el) => { for (let n = el; n && n !== scene; n = n.parentNode) if (n.getAttribute && n.getAttribute("transform")) return true; return false; };
    const shapes = [...scene.querySelectorAll(".pc-shape")].filter((el) => !moved(el));
    const info = shapes.map((el) => ({ el, box: el.getBBox() }));
    const pt = svg.createSVGPoint();
    const inside = (el, x, y) => { pt.x = x; pt.y = y; return el.isPointInFill(pt); };
    const inBox = (b, x, y) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;
    info.forEach(({ el, box }, k) => {
      if (box.width * box.height < (level === "B1" ? 1500 : T * T * 1.3)) return; // small details stay whole
      const later = info.slice(k + 1);
      const tiles = [];
      cells.forEach((cell) => {
        const xs = cell.map((p) => p[0]), ys = cell.map((p) => p[1]);
        if (Math.max(...xs) < box.x || Math.min(...xs) > box.x + box.width || Math.max(...ys) < box.y || Math.min(...ys) > box.y + box.height) return;
        const cx = xs.reduce((s, v) => s + v) / xs.length, cy = ys.reduce((s, v) => s + v) / ys.length;
        const pts = cell.concat([[cx, cy]]);
        if (!pts.some(([x, y]) => inside(el, x, y))) return;
        // Hidden behind a shape drawn later? Then it isn't needed
        if (later.some((o) => pts.every(([x, y]) => inBox(o.box, x, y) && inside(o.el, x, y)))) return;
        tiles.push(`<polygon class="pc-shape" points="${cell.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ")}"/>`);
      });
      if (!tiles.length) return;
      const id = "m" + Math.random().toString(36).slice(2, 8);
      const clip = el.cloneNode(false);
      clip.removeAttribute("class"); clip.removeAttribute("stroke"); clip.removeAttribute("stroke-width");
      const outline = el.cloneNode(false);
      outline.removeAttribute("class"); outline.setAttribute("fill", "none"); outline.setAttribute("stroke-width", ".6"); outline.setAttribute("pointer-events", "none");
      const g = document.createElementNS(NS, "g");
      g.innerHTML = `<clipPath id="${id}"></clipPath><g clip-path="url(#${id})" fill="#FFFFFF" stroke="#8C9AA3" stroke-width=".22">${tiles.join("")}</g>`;
      g.querySelector("clipPath").appendChild(clip);
      el.classList.remove("pc-shape");
      el.after(g); g.after(outline);
    });
  }

  // Confetti all over the screen (skipped if the device asks for less motion)
  Cove.confetti = function () {
    if (global.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = document.createElement("canvas");
    c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:100";
    document.body.appendChild(c);
    const W = (c.width = innerWidth), H = (c.height = innerHeight), g = c.getContext("2d");
    const bits = Array.from({ length: 180 }, (_, i) => ({
      x: i % 2 ? W * .15 : W * .85, y: H * .55,
      vx: (Math.random() - .5) * 16 + (i % 2 ? 5 : -5), vy: -Math.random() * 17 - 7,
      r: Math.random() * Math.PI, vr: (Math.random() - .5) * .35, w: 6 + Math.random() * 6, h: 4 + Math.random() * 6,
      col: COLOURS[Math.floor(Math.random() * 13)],
    }));
    const start = performance.now();
    (function frame(now) {
      g.clearRect(0, 0, W, H);
      bits.forEach((b) => { b.vy += .38; b.vx *= .99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
        g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.col; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.r * 2))); g.restore(); });
      if (now - start < 3800) requestAnimationFrame(frame); else c.remove();
    })(start);
  };

  // Postcards can come back from the database: keep only drawing elements and safe attributes
  const TAGS = new Set(["svg", "g", "rect", "path", "circle", "ellipse", "polygon", "polyline", "line", "text", "tspan", "defs", "clipPath"]);
  const ATTRS = new Set(["viewBox", "xmlns", "class", "role", "aria-label", "x", "y", "width", "height", "rx", "ry", "cx", "cy", "r", "d", "points", "fill", "stroke",
    "stroke-width", "stroke-linecap", "stroke-linejoin", "transform", "clip-path", "id", "text-anchor", "font-family", "font-size", "font-weight", "pointer-events", "x1", "y1", "x2", "y2"]);
  function clean(text) {
    if (!text || !global.DOMParser) return null;
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    const root = doc.documentElement;
    if (!root || root.nodeName !== "svg" || doc.querySelector("parsererror")) return null;
    (function walk(el) {
      [...el.children].forEach((c) => { if (!TAGS.has(c.nodeName)) c.remove(); else walk(c); });
      [...el.attributes].forEach((a) => {
        const v = a.value;
        if (!ATTRS.has(a.name) || /javascript:|data:|expression|[<>]/i.test(v) ||
          ((a.name === "fill" || a.name === "stroke") && !/^(#[0-9a-fA-F]{3,8}|none|url\(#[\w-]+\))$/.test(v)) ||
          (a.name === "clip-path" && !/^url\(#[\w-]+\)$/.test(v))) el.removeAttribute(a.name);
      });
    })(root);
    root.setAttribute("class", "pc-card");
    return new XMLSerializer().serializeToString(root);
  }
  const timeKey = (key) => "cove-postcard-time-" + key;
  function savedLocal(key) {
    try { const svg = localStorage.getItem(storeKey(key)); return svg ? { svg, time: localStorage.getItem(timeKey(key)) || "1970-01-01" } : null; } catch (e) { return null; }
  }

  let overlay = null;
  // initial = { svg, time } from the student's account; the newer of that and this device's copy is used
  function open({ place, key, intro, level, initial }) {
    level = TILE[level] !== undefined ? level : "A2";
    addStyle();
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.className = "overlay";
      overlay.setAttribute("data-no-reopen", "");
      document.body.appendChild(overlay);
    }
    const local = savedLocal(key);
    const best = initial && initial.svg && (!local || new Date(initial.time) > new Date(local.time)) ? initial : local;
    const saved = best ? clean(best.svg) : null;
    overlay.innerHTML = `<div class="dialog pc-dialog" role="dialog" aria-modal="true" aria-labelledby="pcTitle">
      ${intro || ""}
      <h2 id="pcTitle">🎨 Colour your postcard</h2>
      <p style="margin:0 0 6px">Pick a colour, then tap the picture to colour it in. Use the pen to draw your own things too!</p>
      <div class="pc-holder">${saved || blankCard(place, level)}</div>
      <div class="pc-colours">${COLOURS.map((c, i) => `<button type="button" data-c="${c}" style="background:${c}" class="${i === 8 ? "on" : ""}" aria-label="Colour ${c}"></button>`).join("")}</div>
      <div class="pc-tools">
        <button class="btn ghost on" type="button" data-tool="fill">🪣 Colour in</button>
        <button class="btn ghost" type="button" data-tool="pen">✏️ Pen</button>
        <button class="btn ghost" type="button" data-tool="erase">🧽 Eraser</button>
        <button class="btn ghost" type="button" data-undo>↶ Undo</button>
        <button class="btn ghost" type="button" data-clear>Start again</button>
      </div>
      <p class="pc-auto" style="margin:8px 0 0;font-size:13px;color:var(--muted)">Your colouring saves by itself as you go.</p>
      <div class="actions"><button class="btn primary" type="button" data-save>💾 Save my postcard</button><button class="btn ghost" type="button" data-png>⬇️ Download picture</button>${Cove.share ? `<button class="btn ghost" type="button" data-pc-share>📤 Share with my family</button>` : ""}</div>
      <p class="pc-msg" style="margin:8px 0 0;font-weight:800"></p>
    </div>`;
    overlay.classList.add("open");
    const holder = overlay.querySelector(".pc-holder");
    let svg = holder.querySelector("svg");
    if (!saved) { toLineArt(svg); mosaic(svg, place, level); }
    let colour = COLOURS[8], tool = "fill";
    const history = [];
    const msg = (t) => { overlay.querySelector(".pc-msg").textContent = t; };
    // Save on this device (and tell the page, which saves to the account) a moment after each change
    let dirty = false, timer = null;
    function persist(loud) {
      clearTimeout(timer); dirty = false;
      const cls = svg.getAttribute("class");
      svg.setAttribute("class", "pc-card");
      const text = svg.outerHTML;
      svg.setAttribute("class", cls);
      const time = new Date().toISOString();
      try { localStorage.setItem(storeKey(key), text); localStorage.setItem(timeKey(key), time); }
      catch (err) { msg("This device is full, so we couldn't save here. Try downloading the picture."); }
      overlay.querySelector(".pc-auto").textContent = "✓ Saved " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      if (loud) { msg("Saved! You'll find your postcard with this writing on “My work”. 💌"); if (Cove.sound) Cove.sound.play("good"); }
      global.dispatchEvent(new CustomEvent("cove-postcard", { detail: { key, svg: text, time, place: place.id, level } }));
    }
    const changed = () => { dirty = true; clearTimeout(timer); timer = setTimeout(() => persist(false), 1200); };
    // Closing the box saves too
    const watch = new MutationObserver(() => {
      if (overlay.classList.contains("open")) return;
      watch.disconnect();
      if (dirty) persist(false);
      global.dispatchEvent(new CustomEvent("cove-postcard-close", { detail: { key } }));
    });
    watch.observe(overlay, { attributes: true, attributeFilter: ["class"] });
    function setTool(t) {
      tool = t;
      svg.classList.toggle("fill", t === "fill"); svg.classList.toggle("pen", t === "pen"); svg.classList.toggle("erase", t === "erase");
      overlay.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === t));
    }
    function bind() {
      setTool(tool);
      let line = null;
      const pt = (e) => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
      // Eraser: tap or drag over colours (back to white) and pen lines (removed)
      let erasing = false;
      const eraseAt = (x, y) => {
        const el = document.elementFromPoint(x, y);
        if (!el || !svg.contains(el)) return;
        if (el.tagName === "polyline" && el.parentNode.classList.contains("pc-ink")) {
          const parent = el.parentNode, next = el.nextSibling;
          el.remove(); history.push(() => parent.insertBefore(el, next)); changed();
        } else if (el.classList.contains("pc-shape") && el.getAttribute("fill") !== "#FFFFFF") {
          const old = el.getAttribute("fill");
          el.setAttribute("fill", "#FFFFFF"); history.push(() => el.setAttribute("fill", old)); changed();
        }
      };
      svg.addEventListener("pointerdown", (e) => {
        if (tool === "erase") { e.preventDefault(); erasing = true; svg.setPointerCapture(e.pointerId); eraseAt(e.clientX, e.clientY); return; }
        if (tool === "fill") {
          const shape = e.target.closest(".pc-shape");
          if (!shape) return;
          const old = shape.getAttribute("fill");
          history.push(() => shape.setAttribute("fill", old));
          shape.setAttribute("fill", colour); changed();
          if (Cove.sound) Cove.sound.play("tap");
          return;
        }
        e.preventDefault();
        svg.setPointerCapture(e.pointerId);
        const p = pt(e);
        line = document.createElementNS(NS, "polyline");
        line.setAttribute("points", `${p.x.toFixed(1)},${p.y.toFixed(1)}`);
        line.setAttribute("fill", "none"); line.setAttribute("stroke", colour); line.setAttribute("stroke-width", "1.6");
        line.setAttribute("stroke-linecap", "round"); line.setAttribute("stroke-linejoin", "round");
        svg.querySelector(".pc-ink").appendChild(line);
        const drawn = line;
        history.push(() => drawn.remove());
      });
      svg.addEventListener("pointermove", (e) => {
        if (erasing) { eraseAt(e.clientX, e.clientY); return; }
        if (!line) return;
        const p = pt(e);
        line.setAttribute("points", line.getAttribute("points") + ` ${p.x.toFixed(1)},${p.y.toFixed(1)}`);
      });
      const end = () => { if (line) changed(); line = null; erasing = false; };
      svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
    }
    bind();
    overlay.querySelector(".pc-colours").onclick = (e) => {
      const b = e.target.closest("[data-c]"); if (!b) return;
      colour = b.dataset.c;
      overlay.querySelectorAll("[data-c]").forEach((x) => x.classList.toggle("on", x === b));
    };
    overlay.querySelectorAll("[data-tool]").forEach((b) => b.onclick = () => setTool(b.dataset.tool));
    overlay.querySelector("[data-undo]").onclick = () => { const u = history.pop(); if (u) { u(); changed(); } };
    overlay.querySelector("[data-clear]").onclick = () => {
      if (!confirm("Clear your colours and start again?")) return;
      holder.innerHTML = blankCard(place, level); svg = holder.querySelector("svg"); toLineArt(svg); mosaic(svg, place, level); history.length = 0; bind(); changed();
    };
    overlay.querySelector("[data-save]").onclick = () => persist(true);
    overlay.querySelector("[data-png]").onclick = () => download(svg, place);
    const shareBtn = overlay.querySelector("[data-pc-share]");
    if (shareBtn) shareBtn.onclick = () => {
      const copy = svg.cloneNode(true); copy.removeAttribute("class");
      Cove.share({ svg: new XMLSerializer().serializeToString(copy), width: 720, height: 792, filename: `postcard-${place.id}.png`, what: `I coloured my ${place.name} postcard 🎨` });
    };
  }

  function download(svg, place) {
    const copy = svg.cloneNode(true);
    copy.setAttribute("width", "720"); copy.setAttribute("height", "792");
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = 720; c.height = 792;
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 720, 792); g.drawImage(img, 0, 0, 720, 792);
      c.toBlob((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = `postcard-${place.id}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }, "image/png");
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  }

  // A postcard shown as a picture (an <img> can't run anything hidden in it)
  function img(svgText, alt) {
    const safe = clean(svgText);
    return safe ? `<img class="pc-thumb" alt="${esc(alt || "Postcard")}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(safe)}">` : "";
  }
  Cove.Postcard = { open, img, clean, savedLocal, saved: (key) => (savedLocal(key) || {}).svg || null };
})(typeof window !== "undefined" ? window : globalThis);
