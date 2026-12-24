/*
 * The Teaching Cove: holographic collector cards (the reward for a final copy, at every level).
 * A card is made from the finished piece itself, so nothing extra is saved:
 *   place (landmark picture from passport.js), level, date, the student's nickname,
 *   and a rarity that is fixed for that piece (Common / Rare / Legendary).
 * Cove.Cards.fromPiece(first, finalRow, nickname) → card data
 * Cove.Cards.svg(card)            → the card picture (SVG text)
 * Cove.Cards.reveal(card, intro)  → big face-down card: tap to flip, then it shines as you move
 * Cove.Cards.binderHTML(cards)    → the collection: one slot per place (8)
 * Cove.Cards.slotHTML(card, label) → one small card as a button
 * Cove.Cards.odds(level)          → the chance of each card in per cent, e.g. { common: 60, rare: 30, legendary: 10 }
 * Needs passport.js (Cove.PLACES, Cove.sceneSVG, Cove.flagSVG) and cove-game.css (.overlay / .dialog).
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  // ink = the colour of the letters on the label, wide = a wider label for a long word
  const RARITY = {
    common: { name: "Common", stars: "★", stops: ["#BDEBF7", "#1BBBE2", "#0B78A8"], holo: .35 },
    rare: { name: "Rare", stars: "★★", stops: ["#7FA8F0", "#0F52BA", "#0A2A78"], holo: .6 },   // sapphire blue (Dr. Sapna: never gold)
    legendary: { name: "Legendary", stars: "★★★", stops: ["#FF7AB6", "#FFD166", "#6EE7B7", "#60A5FA", "#C084FC"], holo: .9, ink: "#2B1D3A", wide: true },
  };
  // Up to "legendary" = Legendary, up to "rare" = Rare, the rest = Common. C1 and C2 have slightly better luck.
  const limits = (level) => ({ legendary: { C1: .15, C2: .2 }[level] || .1, rare: { C1: .45, C2: .5 }[level] || .4 });
  function odds(level) {
    const L = limits(level);
    return { common: Math.round((1 - L.rare) * 100), rare: Math.round((L.rare - L.legendary) * 100), legendary: Math.round(L.legendary * 100) };
  }
  // The same piece always gives the same rarity
  function rarity(pieceId, level) {
    let h = 2166136261;
    for (const ch of String(pieceId) + "cove") h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const r = ((h >>> 0) % 1000) / 1000;
    const L = limits(level);
    return r < L.legendary ? "legendary" : r < L.rare ? "rare" : "common";
  }
  function fromPiece(first, last, nickname) {
    const place = (Cove.PLACES || []).find((p) => p.id === first.place_id) || { id: first.place_id, name: first.place_id };
    return { id: first.id, place, level: first.level, rarity: rarity(first.id, first.level), nickname: nickname || "Explorer",
      date: new Date((last || first).created_at || Date.now()) };
  }

  let uid = 0;
  function svg(card) {
    const R = RARITY[card.rarity] || RARITY.common, u = "cd" + (++uid) + Math.random().toString(36).slice(2, 5);
    const n = (Cove.PLACES || []).findIndex((p) => p.id === card.place.id) + 1, total = (Cove.PLACES || []).length || 8;
    const stops = R.stops.map((c, i) => `<stop offset="${i / (R.stops.length - 1)}" stop-color="${c}"/>`).join("");
    const day = card.date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    const name = card.place.name || "", label = R.wide ? 76 : 50;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 126 176" role="img" aria-label="${esc(R.name)} card: ${esc(name)}">
      <defs><linearGradient id="${u}b" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient>
        <clipPath id="${u}p"><rect x="11" y="25" width="104" height="100" rx="4"/></clipPath></defs>
      <rect width="126" height="176" rx="9" fill="url(#${u}b)"/>
      <rect x="5" y="5" width="116" height="166" rx="6" fill="#FFFDF8"/>
      <text x="12" y="18.5" font-family="Fredoka, Nunito, Arial, sans-serif" font-weight="700" font-size="${Math.min(10.5, 150 / Math.max(name.length, 8))}" fill="#075384">${esc(name)}</text>
      ${Cove.flagSVG ? Cove.flagSVG(card.place.id, 97, 9, 17, 11.3) : ""}
      <g clip-path="url(#${u}p)"><svg x="11" y="23" width="104" height="104" viewBox="0 0 102 104" preserveAspectRatio="xMidYMid slice">${Cove.sceneSVG(card.place.id, u)}</svg></g>
      <rect x="11" y="25" width="104" height="100" rx="4" fill="none" stroke="url(#${u}b)" stroke-width="2"/>
      <rect x="${63 - label / 2}" y="119" width="${label}" height="13" rx="6.5" fill="url(#${u}b)" stroke="#fff" stroke-width="1.2"/>
      <text x="63" y="128.2" text-anchor="middle" font-family="Fredoka, Nunito, Arial, sans-serif" font-weight="700" font-size="6.6" ${R.ink ? `fill="${R.ink}"` : `fill="#fff" stroke="rgba(0,0,0,.25)" stroke-width=".35"`}>${R.stars} ${esc(R.name.toUpperCase())}</text>
      <text x="63" y="145" text-anchor="middle" font-family="Nunito, Arial, sans-serif" font-weight="800" font-size="7" fill="#1E3440">Collected by ${esc(card.nickname)}</text>
      <text x="63" y="154.5" text-anchor="middle" font-family="Nunito, Arial, sans-serif" font-weight="700" font-size="5.6" fill="#5B7380">Final copy · Level ${esc(card.level)} · ${esc(day)}</text>
      <text x="63" y="166" text-anchor="middle" font-family="Nunito, Arial, sans-serif" font-weight="800" font-size="4.6" letter-spacing=".5" fill="#075384">THE TEACHING COVE COLLECTION · ${n || "?"}/${total}</text>
    </svg>`;
  }
  const BACK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 126 176" aria-hidden="true">
    <defs><linearGradient id="cvback" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B6F9F"/><stop offset="1" stop-color="#073A5C"/></linearGradient>
      <pattern id="cvwave" width="16" height="10" patternUnits="userSpaceOnUse"><path d="M0 5q4-4 8 0t8 0" fill="none" stroke="#1BBBE2" stroke-width="1" opacity=".35"/></pattern></defs>
    <rect width="126" height="176" rx="9" fill="url(#cvback)"/><rect x="5" y="5" width="116" height="166" rx="6" fill="url(#cvwave)" stroke="#A8E3F2" stroke-width="1.2"/>
    <circle cx="63" cy="80" r="26" fill="#FFFDF8" opacity=".12"/>
    <text x="63" y="92" text-anchor="middle" font-family="Fredoka, Nunito, Arial, sans-serif" font-weight="700" font-size="34" fill="#FFFDF8">?</text>
    <text x="63" y="128" text-anchor="middle" font-family="Fredoka, Nunito, Arial, sans-serif" font-weight="700" font-size="8" fill="#A8E3F2">THE TEACHING COVE</text>
    <text x="63" y="140" text-anchor="middle" font-family="Nunito, Arial, sans-serif" font-weight="800" font-size="6.5" fill="#FFFDF8">Tap to reveal</text></svg>`;

  function addStyle() {
    if (document.getElementById("coveCardStyle")) return;
    const css = document.createElement("style");
    css.id = "coveCardStyle";
    css.textContent = `
      .cv-dialog{position:relative;width:min(460px,100%);padding:22px}
      .cv-dialog .cove-welcome-x{position:absolute;top:10px;right:10px;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:#EAF8FC;color:#075384;cursor:pointer;display:grid;place-items:center;z-index:2}
      .cv-dialog .cove-welcome-x:hover{background:#A8E3F2}
      .cv-stage{perspective:1000px;width:min(290px,72vw);margin:8px auto 4px;touch-action:none}
      .cv-tilt{position:relative;transform-style:preserve-3d;transition:transform .12s ease-out}
      .cv-flip{position:relative;transform-style:preserve-3d;transition:transform .8s cubic-bezier(.2,.8,.2,1);cursor:pointer}
      .cv-flip.down{transform:rotateY(180deg)}
      .cv-face{border-radius:18px;overflow:hidden;box-shadow:0 18px 40px rgba(7,58,92,.35);backface-visibility:hidden;-webkit-backface-visibility:hidden}
      .cv-face svg{display:block;width:100%;height:auto}
      .cv-back{position:absolute;inset:0;transform:rotateY(180deg)}
      .cv-holo,.cv-glare{position:absolute;inset:0;border-radius:18px;pointer-events:none}
      .cv-holo{mix-blend-mode:color-dodge;opacity:var(--holo,.4);background:linear-gradient(115deg,transparent 22%,rgba(255,119,198,.7) 36%,rgba(120,240,255,.7) 46%,rgba(255,236,120,.65) 56%,rgba(170,120,255,.6) 64%,transparent 78%);background-size:260% 260%;background-position:var(--px,50%) var(--py,50%)}
      .cv-holo.sparkle::after{content:"";position:absolute;inset:0;border-radius:18px;background:repeating-linear-gradient(55deg,rgba(255,255,255,.0) 0 6px,rgba(255,255,255,.35) 7px,rgba(255,255,255,0) 9px);mix-blend-mode:overlay;background-position:var(--px,50%) 0}
      .cv-glare{background:radial-gradient(circle at var(--gx,30%) var(--gy,20%),rgba(255,255,255,.6),transparent 48%);mix-blend-mode:overlay}
      .cv-tip{margin:6px 0 0;font-size:13px;color:var(--muted,#5b7380);font-weight:700}
      .cv-rarity{display:inline-block;margin:6px 0 0;padding:5px 12px;border-radius:999px;font-weight:900;color:#fff}
      .cv-binder{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
      .cv-slot{border:0;padding:0;background:none;cursor:pointer;border-radius:10px;transition:transform .15s}
      .cv-slot:hover{transform:translateY(-3px) rotate(-1deg)}
      .cv-slot svg{display:block;width:100%;height:auto;border-radius:10px;box-shadow:0 6px 14px rgba(7,58,92,.2)}
      .cv-slot .cv-count{display:block;font-size:12px;font-weight:900;color:var(--deep-sea,#075384);margin-top:4px}
      .cv-locked{aspect-ratio:126/176;border-radius:10px;border:2px dashed var(--cove-foam,#A8E3F2);background:#f4fbfd;display:grid;place-items:center;text-align:center;padding:6px;color:var(--muted,#5b7380);font-size:12px;font-weight:800;line-height:1.3}
      .cv-locked b{display:block;margin-bottom:6px;filter:grayscale(1);opacity:.55}.cv-locked{font-size:13px}
      @media(max-width:560px){.cv-binder{grid-template-columns:repeat(2,minmax(0,1fr))}}`;
    document.head.appendChild(css);
  }

  let overlay = null;
  // Big card in a pop-up. faceDown = start on the back (tap to reveal). actions = the download and share buttons
  function show(card, { intro = "", faceDown = false, actions = true } = {}) {
    addStyle();
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.className = "overlay";
      overlay.setAttribute("data-no-reopen", "");
      document.body.appendChild(overlay);
      // Esc: pages with cove-auth.js already have it for every box
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !Cove.Auth) overlay.classList.remove("open"); });
    }
    const R = RARITY[card.rarity] || RARITY.common;
    const badge = `<span class="cv-rarity" style="background:linear-gradient(90deg,${R.stops.join(",")})${R.ink ? ";color:" + R.ink : ""}">${R.stars} ${R.name} card</span>`;
    overlay.innerHTML = `<div class="dialog cv-dialog" role="dialog" aria-modal="true" aria-label="${esc(card.place.name)} card">
      <button class="cove-welcome-x" type="button" title="Close" aria-label="Close">✕</button>
      ${intro}
      <h2 class="cv-title" style="margin:6px 0 2px">${faceDown ? "🃏 You unlocked a card!" : "🃏 " + esc(card.place.name)}</h2>
      <div class="cv-result" ${faceDown ? "hidden" : ""}>${badge}</div>
      <div class="cv-stage"><div class="cv-tilt"><div class="cv-flip ${faceDown ? "down" : ""}">
        <div class="cv-face cv-front">${svg(card)}<div class="cv-holo ${card.rarity === "legendary" ? "sparkle" : ""}" style="--holo:${R.holo}"></div><div class="cv-glare"></div></div>
        <div class="cv-face cv-back">${BACK}</div>
      </div></div></div>
      <p class="cv-tip">${faceDown ? "Tap the card to turn it over." : "Move your mouse over the card (or drag your finger) to see it shine."}</p>
      ${actions ? `<div class="actions"><button class="btn ghost" type="button" data-cv-png>⬇️ Download card</button>${Cove.share ? `<button class="btn ghost" type="button" data-cv-share>📤 Share with my family</button>` : ""}</div>` : ""}
    </div>`;
    overlay.classList.add("open");
    overlay.querySelector(".cove-welcome-x").onclick = () => overlay.classList.remove("open");
    const stage = overlay.querySelector(".cv-stage"), tilt = overlay.querySelector(".cv-tilt"), flip = overlay.querySelector(".cv-flip");
    const front = overlay.querySelector(".cv-front");
    const set = (x, y) => { // x, y from 0 to 1
      tilt.style.transform = `rotateY(${(x - .5) * 28}deg) rotateX(${(.5 - y) * 24}deg)`;
      front.style.setProperty("--px", `${x * 100}%`); front.style.setProperty("--py", `${y * 100}%`);
      front.style.setProperty("--gx", `${x * 100}%`); front.style.setProperty("--gy", `${y * 100}%`);
    };
    // Gentle sway until the student moves the card themselves
    let touched = false, t0 = performance.now();
    (function sway(now) {
      if (touched || !overlay.classList.contains("open")) return;
      const k = (now - t0) / 1000;
      set(.5 + .35 * Math.sin(k * 1.3), .5 + .25 * Math.cos(k * .9));
      requestAnimationFrame(sway);
    })(t0);
    stage.addEventListener("pointermove", (e) => {
      touched = true;
      const r = stage.getBoundingClientRect();
      set(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
    });
    stage.addEventListener("pointerleave", () => { touched = false; t0 = performance.now(); requestAnimationFrame(function sway(now) { if (touched || !overlay.classList.contains("open")) return; const k = (now - t0) / 1000; set(.5 + .35 * Math.sin(k * 1.3), .5 + .25 * Math.cos(k * .9)); requestAnimationFrame(sway); }); });
    flip.addEventListener("click", () => {
      if (!flip.classList.contains("down")) return;
      flip.classList.remove("down");
      if (Cove.sound) Cove.sound.play("good");
      if (card.rarity !== "common" && Cove.confetti) setTimeout(Cove.confetti, 500);
      setTimeout(() => {
        overlay.querySelector(".cv-result").hidden = false;
        overlay.querySelector(".cv-title").textContent = `🃏 ${card.place.name}`;
        overlay.querySelector(".cv-tip").textContent = "Move your mouse over the card (or drag your finger) to see it shine. Find it any time in your card collection on “My work”.";
      }, 650);
    });
    if (!actions) return;
    overlay.querySelector("[data-cv-png]").onclick = () => download(card);
    const shareBtn = overlay.querySelector("[data-cv-share]");
    if (shareBtn) shareBtn.onclick = () => Cove.share({ svg: svg(card), width: 630, height: 880, bg: null, filename: `cove-card-${card.place.id}.png`,
      what: `I collected a ${(RARITY[card.rarity] || RARITY.common).name} ${card.place.name} card for my writing 🃏` });
  }

  function download(card) {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = 630; c.height = 880;
      c.getContext("2d").drawImage(img, 0, 0, 630, 880);
      c.toBlob((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = `cove-card-${card.place.id}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }, "image/png");
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg(card).replace("<svg ", '<svg width="630" height="880" '));
  }

  // One small card as a button (the page decides what a click does)
  function slotHTML(card, label, after = "") {
    addStyle();
    return `<button class="cv-slot" type="button" data-card="${esc(card.id)}" aria-label="${esc(label)}">${svg(card)}${after}</button>`;
  }

  // The collection: one slot per place; the rarest card for that place is shown (with ×2 if there are more)
  const ORDER = ["common", "rare", "legendary"];
  function binderHTML(cards) {
    addStyle();
    return `<div class="cv-binder">${(Cove.PLACES || []).map((p) => {
      const mine = cards.filter((c) => c.place.id === p.id).sort((a, b) => ORDER.indexOf(b.rarity) - ORDER.indexOf(a.rarity));
      if (!mine.length) return `<div class="cv-locked"><div><b><svg width="40" height="27" viewBox="0 0 34 23" aria-hidden="true">${Cove.flagSVG ? Cove.flagSVG(p.id, 2, 1.5, 30, 20) : ""}</svg></b>${esc(p.name)}<br><span style="font-weight:700">Finish a writing here</span></div></div>`;
      return slotHTML(mine[0], `Open my ${p.name} card`, mine.length > 1 ? `<span class="cv-count">×${mine.length} cards</span>` : "");
    }).join("")}</div>`;
  }

  Cove.Cards = { RARITY, odds, rarity, fromPiece, svg, slotHTML, show, reveal: (card, intro) => show(card, { intro, faceDown: true }), binderHTML };
})(typeof window !== "undefined" ? window : globalThis);
