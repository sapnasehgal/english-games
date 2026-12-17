/*
 * The Teaching Cove — STORY SWAP (Dec 18, 2026; database: supabase/migrations/012_story_swap.sql)
 *
 * Students who own a city's card (a final copy of a writing at that place + level) can write a story with a partner:
 * a random partner with the same card, or a classmate (5-letter code). Partners only see each other's NICKNAME and
 * AVATAR: no chat. First a card duel (8 questions about the city, the same for both), then they take turns,
 * 3 sentences each, 6 turns. They don't need to be online together. A partner silent for 5 days can be replaced,
 * or the student finishes alone. Partners can report a turn (hidden at once; the teacher checks it).
 *
 *   Cove.StorySwap.mount(element, owned)   owned = [{ place_id, level, rarity }] (the student's cards)
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const placeOf = (id) => (Cove.PLACES || []).find((p) => p.id === id) || { id, name: id, color: "#075384" };
  const flag = (id) => Cove.flagSVG ? `<svg width="26" height="18" viewBox="0 0 34 23" aria-hidden="true" style="vertical-align:-3px">${Cove.flagSVG(id, 2, 1.5, 30, 20)}</svg>` : "";
  const DUEL_N = 8, TURNS = 6;

  // Story starters (original, one per city; open enough for every level)
  const STARTERS = {
    london: "One morning, Big Ben is silent. The bell doesn't ring at all, and nobody in London knows why…",
    newyork: "A small cat runs out of a New York corner shop with a shiny golden key in its mouth…",
    novascotia: "In the middle of a sunny day, the lighthouse at Peggy's Cove starts flashing in a strange pattern…",
    seoul: "At midnight, in a Seoul convenience store, a note falls out of a cup of instant noodles. It says: “Help me!”",
    singapore: "At a busy hawker centre in Singapore, someone leaves a packet of tissues on your table… with an old map under it.",
    malta: "A colourful fishing boat with painted eyes floats into Valletta's harbour, and there is nobody on board…",
    gibraltar: "A cheeky macaque on the Rock of Gibraltar grabs a tourist's phone and runs away. Then the phone starts to ring…",
    jamaica: "On a beach near Kingston, a baby turtle climbs out of the sand… next to a bottle with a message inside.",
  };

  let host = null, owned = [], swaps = [], missing = false, loading = false;

  function style() {
    if (document.getElementById("story-swap-style")) return;
    const st = document.createElement("style"); st.id = "story-swap-style";
    st.textContent = `
      .ss-how{margin:10px 0 14px;padding:14px 18px;border-radius:18px;background:#EAF8FC;border:2px solid var(--cove-foam)}
      .ss-how h3{margin:0 0 8px;color:var(--deep-sea);font-family:"Fredoka Variable","Fredoka","Nunito Variable",sans-serif;font-weight:600;font-size:19px}
      .ss-how ol{margin:0;padding-left:22px;display:grid;gap:5px;line-height:1.45}
      .ss-how .safe{margin:10px 0 0;font-size:14px;font-weight:700;color:var(--deep-sea)}
      .ss-start{display:grid;gap:8px;margin:0 0 14px}
      .ss-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 14px;border-radius:16px;background:#fffdf8;border:2px solid var(--cove-foam)}
      .ss-row b{flex:1;min-width:160px;color:var(--deep-sea)}
      .ss-row .btn{font-size:14px}
      .ss-code{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 14px;border-radius:16px;background:#fffdf8;border:2px dashed var(--cove-foam)}
      .ss-code input{width:120px;padding:8px 10px;border-radius:12px;border:2px solid var(--cove-foam);font:inherit;font-weight:900;letter-spacing:.15em;text-transform:uppercase}
      .ss-msg{min-height:1.2em;margin:2px 0 0;font-weight:800;color:#B4651F;font-size:14px}
      .ss-swap{margin:0 0 16px;border-radius:22px;background:#fffdf8;box-shadow:var(--shadow-lg);border:2px solid var(--cove-foam);overflow:hidden}
      .ss-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:14px 18px;background:linear-gradient(135deg,#EAF8FC,#fffdf8)}
      .ss-head h4{margin:0;flex:1;min-width:180px;color:var(--deep-sea);font-family:"Fredoka Variable","Fredoka",sans-serif;font-weight:600;font-size:19px}
      .ss-partner{display:flex;align-items:center;gap:8px;font-weight:800;color:var(--deep-sea)}
      .ss-av{width:40px;height:40px;border-radius:50%;background:#fff;border:2px solid var(--cove-foam);overflow:hidden;display:grid;place-items:center;flex:0 0 auto}
      .ss-av svg{width:100%;height:100%}
      .ss-body{padding:6px 18px 18px}
      .ss-tag{padding:3px 10px;border-radius:999px;font-size:12px;font-weight:900;background:var(--cove-mist);color:var(--deep-sea)}
      .ss-tag.go{background:#FFD84D;color:#5a4300}.ss-tag.done{background:var(--deep-sea);color:#fff}
      .ss-duel{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:10px 0;padding:10px 14px;border-radius:14px;background:#F2FAFD}
      .ss-duel p{margin:0;flex:1;min-width:200px;font-weight:700}
      .ss-starter{margin:10px 0;padding:10px 14px;border-left:4px solid var(--cove-blue);border-radius:10px;background:#F2FAFD;font-style:italic;line-height:1.55}
      .ss-turn{display:flex;gap:10px;margin:8px 0;align-items:flex-start}
      .ss-turn .ss-av{width:34px;height:34px}
      .ss-turn .bubble{flex:1;padding:9px 13px;border-radius:14px;background:#fff;border:1px solid var(--cove-foam);line-height:1.55}
      .ss-turn.mine .bubble{background:#EAF8FC}
      .ss-turn small{display:block;color:var(--muted);font-weight:800;font-size:12px;margin-bottom:2px}
      .ss-turn .report{float:right;border:0;background:none;color:var(--muted);font:inherit;font-size:12px;font-weight:800;cursor:pointer;text-decoration:underline}
      .ss-turn .hid{color:var(--muted);font-style:italic}
      .ss-write{margin-top:12px;padding:12px 14px;border-radius:16px;background:#EAF8FC;border:2px solid var(--cove-foam)}
      .ss-write textarea{width:100%;min-height:110px;box-sizing:border-box;font:inherit;font-size:16px;line-height:1.6;padding:10px 12px;border-radius:12px;border:2px solid var(--cove-foam);resize:vertical}
      .ss-write .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:8px}
      .ss-write .count{font-weight:800;color:var(--muted);font-size:14px}
      .ss-wait{margin-top:12px;padding:10px 14px;border-radius:14px;background:#F2FAFD;font-weight:700;color:var(--deep-sea)}
      .ss-done{margin-top:12px;padding:12px 14px;border-radius:14px;background:#FFF6E0;border:2px solid #F4D58D;font-weight:800}
      .ss-classcode{font-size:20px;font-weight:900;letter-spacing:.2em;color:var(--deep-sea);background:#fff;padding:2px 10px;border-radius:10px;border:2px dashed var(--cove-blue)}
      .ss-q{font-size:20px;font-weight:800;line-height:1.4;margin:6px 0 12px}
      .ss-opts{display:grid;gap:8px}
      .ss-opts button{padding:12px 14px;border-radius:14px;border:2px solid var(--cove-foam);background:#fff;font:inherit;font-size:16px;font-weight:700;text-align:left;cursor:pointer}
      .ss-opts button:hover{border-color:var(--cove-blue)}
      .ss-opts button.right{background:#D9F5E5;border-color:#2E8B57}
      .ss-opts button.wrong{background:#FFE9D6;border-color:#F2A65A}
      .ss-opts button.gone{opacity:.25;pointer-events:none}
      .ss-fb{min-height:1.4em;margin:10px 0 0;font-weight:800}
      .ss-dhead{padding-right:44px;display:flex;justify-content:space-between;align-items:center;gap:10px;font-weight:900;color:var(--muted);font-size:14px}`;
    document.head.appendChild(st);
  }

  const turnState = (s) => {
    const n = s.turns.length, last = s.turns[n - 1];
    if (s.status === "finished" || n >= TURNS) return "done";
    if (s.status === "solo") return "me";
    if (n === 0) return s.me === "a" ? "me" : "partner";
    return last.mine ? (s.partner ? "partner" : "nobody") : "me";
  };
  const sentences = (t) => (t.trim().match(/[^.!?…]+[.!?…]+["”’)]*/g) || []).filter((x) => x.trim().length > 1).length;
  const avatar = (a) => `<span class="ss-av">${Cove.Auth && Cove.Auth.avatarHTML ? Cove.Auth.avatarHTML(a) : ""}</span>`;
  const award = (key, level, pts) => {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, "1");
    if (Cove.Leaderboard) Cove.Leaderboard.record(level, pts);
    if (Cove.Auth && Cove.Auth.saveLeaderboard) Cove.Auth.saveLeaderboard(level, pts).catch(() => {});
    return true;
  };
  const nice = (msg) => String(msg || "Something went wrong. Please try again.")
    .replace(/the (\w+) card/g, (m, id) => `the ${placeOf(id).name} card`);

  async function load() {
    try { swaps = (await Cove.Auth.story("story_swap_mine")) || []; missing = false; }
    catch (e) { if (/story_swap|function|schema cache|does not exist/i.test(e.message || "")) { missing = true; swaps = []; } else throw e; }
  }

  async function refresh() {
    if (!host || loading) return;
    loading = true;
    try { await load(); if (Cove.Auth.avatarReady) await Cove.Auth.avatarReady(); render(); }
    catch (e) { host.innerHTML = `<p class="ss-msg">We couldn't load Story Swap just now. Please try again in a moment.</p>`; }
    loading = false;
  }

  function mount(el, ownedCards) {
    style(); host = el;
    const best = {};
    const ORDER = ["common", "rare", "legendary"];
    (ownedCards || []).forEach((c) => { const k = c.place_id + "|" + c.level; if (!best[k] || ORDER.indexOf(c.rarity) > ORDER.indexOf(best[k].rarity)) best[k] = c; });
    owned = Object.values(best);
    refresh();
  }

  function render() {
    if (!host) return;
    const how = `<div class="ss-how"><h3>How Story Swap works</h3><ol>
        <li>Choose one of your cards. We find a <b>partner</b> who has the same card, or you write with a <b>classmate</b> (share your code).</li>
        <li>First, play the <b>card duel</b>: 8 quick questions about the city. Who knows more?</li>
        <li>Then write a story together: <b>3 sentences each</b>, then swap. Six turns, and your story is finished!</li>
        <li>You don't need to be online at the same time. Come back to My work to see your partner's turn.</li>
      </ol><p class="safe">🛟 Your partner only sees your <b>nickname</b> and <b>avatar</b>. No chat, no personal details. If something isn't kind, press <b>🚩 Report</b>.</p></div>`;
    if (missing) { host.innerHTML = how + `<div class="ss-wait">✍️ Story Swap opens after the next update. Check back soon!</div>`; return; }
    if (!owned.length) { host.innerHTML = how + `<div class="ss-wait">Finish a writing (your final copy) to get your first card. Then you can start a Story Swap with it!</div>`; return; }
    const busyKeys = new Set(swaps.filter((s) => turnState(s) !== "done").map((s) => s.place_id + "|" + s.level));
    const free = owned.filter((c) => !busyKeys.has(c.place_id + "|" + c.level));
    const start = `<div class="ss-start">
        ${free.map((c) => `<div class="ss-row"><b>${flag(c.place_id)} ${esc(placeOf(c.place_id).name)} · ${esc(c.level)}</b>
          <button class="btn primary" type="button" data-ss-start="${esc(c.place_id)}|${esc(c.level)}">🎲 Find a partner</button>
          <button class="btn" type="button" data-ss-class="${esc(c.place_id)}|${esc(c.level)}">🏫 With a classmate</button></div>`).join("")}
        <div class="ss-code"><span style="font-weight:800">Have a code from a classmate?</span><input id="ssCode" maxlength="5" placeholder="CODE" autocomplete="off" aria-label="Classmate's code"><button class="btn" type="button" data-ss-join>Join</button></div>
        <p class="ss-msg" id="ssMsg" aria-live="polite"></p>
      </div>`;
    const order = (s) => ({ me: 0, nobody: 1, partner: 2, done: 3 }[turnState(s)]);
    const list = swaps.slice().sort((a, b) => order(a) - order(b)).map(swapHTML).join("");
    host.innerHTML = how + start + list;
    bind();
  }

  function swapHTML(s) {
    const p = placeOf(s.place_id), state = turnState(s);
    const partner = s.partner ? `<span class="ss-partner">${avatar(s.partner.avatar)}${esc(s.partner.nickname || "Partner")}</span>`
      : `<span class="ss-partner" style="color:var(--muted)">${s.status === "solo" ? "Writing alone" : "Waiting for a partner…"}</span>`;
    const tag = state === "done" ? `<span class="ss-tag done">🏁 Finished</span>` : state === "me" ? `<span class="ss-tag go">✏️ Your turn</span>` : `<span class="ss-tag">⏳ Partner's turn</span>`;
    let duel;
    if (s.my_duel == null && state !== "done") duel = `<div class="ss-duel"><p>⚔️ <b>Card duel:</b> 8 questions about ${esc(p.name)}. Play it before you write!</p><button class="btn primary" type="button" data-ss-duel="${s.id}">Play the duel</button></div>`;
    else if (s.my_duel != null) {
      const res = s.partner_duel == null ? "Waiting for your partner's score…" :
        s.my_duel > s.partner_duel ? "🏆 You won the duel!" : s.my_duel < s.partner_duel ? `🎉 ${esc(s.partner ? s.partner.nickname : "Your partner")} won this time. Great effort!` : "🤝 It's a draw!";
      duel = `<div class="ss-duel"><p>⚔️ Duel: <b>you ${s.my_duel}/${DUEL_N}</b>${s.partner_duel != null ? ` · ${esc(s.partner ? s.partner.nickname : "partner")} ${s.partner_duel}/${DUEL_N}` : ""}. ${res}</p></div>`;
    } else duel = "";
    const turns = s.turns.map((t) => `<div class="ss-turn ${t.mine ? "mine" : ""}">${avatar(t.avatar)}<div class="bubble">
        <small>${t.mine ? "You" : esc(t.nickname || "Partner")} · turn ${t.turn_no}${!t.mine && !t.hidden ? `<button class="report" type="button" data-ss-report="${t.id}" title="Report this turn to your teacher">🚩 Report</button>` : ""}</small>
        ${t.text == null ? `<span class="hid">🙈 This part was hidden. Your teacher will check it.</span>` : esc(t.text) + (t.hidden ? ` <span class="hid">(hidden from your partner while your teacher checks it)</span>` : "")}
      </div></div>`).join("");
    let next = "";
    if (state === "done") {
      next = `<div class="ss-done">🎉 Your story is finished! ${localStorage.getItem("cove-story-done-" + s.id) ? "" : "+40 points for writing together."}</div>`;
    } else if (state === "me") {
      if (s.my_duel == null) next = `<div class="ss-wait">✏️ It's your turn: play the duel first, then write your 3 sentences.</div>`;
      else next = `<div class="ss-write"><b>${s.turns.length ? "Your turn: what happens next?" : "You start the story!"}</b> Write <b>3 sentences</b>.
          <textarea data-ss-text="${s.id}" maxlength="600" placeholder="Write 3 sentences…" spellcheck="false" autocomplete="off"></textarea>
          <div class="row"><span class="count" data-ss-count="${s.id}">0 of 3 sentences</span><button class="btn primary" type="button" data-ss-send="${s.id}">Send my turn</button></div>
          <p class="ss-msg" data-ss-msg="${s.id}" aria-live="polite"></p></div>`;
    } else {
      const who = s.partner ? esc(s.partner.nickname) : "a partner";
      next = `<div class="ss-wait">⏳ Waiting for ${who}${s.partner ? " to write" : " to join"}. You'll see the next turn here.
        ${s.overdue ? `<div style="margin-top:8px">It's been more than 5 days. <button class="btn" type="button" data-ss-unstick="${s.id}|new">Find a new partner</button> <button class="btn ghost" type="button" data-ss-unstick="${s.id}|solo">Finish it myself</button></div>` : ""}</div>`;
    }
    return `<article class="ss-swap"><div class="ss-head"><h4>${flag(s.place_id)} ${esc(p.name)} · ${esc(s.level)}</h4>${partner}${tag}</div>
      <div class="ss-body">${!s.open && !s.partner && s.status === "waiting" ? `<div class="ss-wait">🏫 Give your classmate this code: <span class="ss-classcode">${esc(s.code)}</span> They type it in “Have a code from a classmate?” on their My work page (they need the same card).</div>` : ""}${duel}<div class="ss-starter">${esc(STARTERS[s.place_id] || "Once upon a time…")}</div>${turns}${next}</div></article>`;
  }

  function bind() {
    const msg = (t) => { const m = document.getElementById("ssMsg"); if (m) m.textContent = t; };
    const act = async (fn, after) => {
      try { await fn(); if (Cove.sound) Cove.sound.play("good"); await load(); render(); if (after) after(); }
      catch (e) { msg(nice(e.message)); }
    };
    host.querySelectorAll("[data-ss-start],[data-ss-class]").forEach((b) => b.onclick = () => {
      const [place, level] = (b.dataset.ssStart || b.dataset.ssClass).split("|");
      b.disabled = true;
      act(() => Cove.Auth.story("story_swap_start", { p_place: place, p_level: level, p_classmate: !!b.dataset.ssClass }));
    });
    const join = host.querySelector("[data-ss-join]");
    if (join) join.onclick = () => {
      const code = (document.getElementById("ssCode").value || "").trim();
      if (code.length !== 5) { msg("Codes have 5 letters and numbers."); return; }
      act(() => Cove.Auth.story("story_swap_join_code", { p_code: code }));
    };
    host.querySelectorAll("[data-ss-duel]").forEach((b) => b.onclick = () => duel(swaps.find((s) => String(s.id) === b.dataset.ssDuel)));
    host.querySelectorAll("[data-ss-report]").forEach((b) => b.onclick = () => {
      if (!confirm("Report this turn? It will be hidden, and your teacher will check it.")) return;
      act(() => Cove.Auth.story("story_swap_report", { p_turn: Number(b.dataset.ssReport) }));
    });
    host.querySelectorAll("[data-ss-unstick]").forEach((b) => b.onclick = () => {
      const [id, action] = b.dataset.ssUnstick.split("|");
      act(() => Cove.Auth.story("story_swap_unstick", { p_id: Number(id), p_action: action }));
    });
    host.querySelectorAll("[data-ss-text]").forEach((area) => {
      const id = area.dataset.ssText, key = "cove-story-draft-" + id;
      area.value = localStorage.getItem(key) || "";
      const count = () => { const n = sentences(area.value); host.querySelector(`[data-ss-count="${id}"]`).textContent = `${n} of 3 sentences`; localStorage.setItem(key, area.value); };
      area.addEventListener("input", count); count();
      area.addEventListener("paste", (e) => { e.preventDefault(); host.querySelector(`[data-ss-msg="${id}"]`).textContent = "Please type your own sentences (no pasting)."; });
    });
    host.querySelectorAll("[data-ss-send]").forEach((b) => b.onclick = async () => {
      const id = b.dataset.ssSend, area = host.querySelector(`[data-ss-text="${id}"]`), m = host.querySelector(`[data-ss-msg="${id}"]`);
      const text = area.value.trim(), n = sentences(text);
      if (n < 2 || n > 4) { m.textContent = n < 2 ? "Write 3 sentences (end each one with . ! or ?)." : "That's more than 3 sentences: leave some for your partner!"; return; }
      const check = global.checkText ? global.checkText(text, 600) : { ok: true };
      if (!check.ok) { m.textContent = check.reason; return; }
      b.disabled = true; m.style.color = "var(--muted)"; m.textContent = "Sending…";
      try {
        const turn = await Cove.Auth.story("story_swap_write", { p_id: Number(id), p_text: text });
        localStorage.removeItem("cove-story-draft-" + id);
        if (Cove.sound) Cove.sound.play("good");
        await load(); render();
        const s = swaps.find((x) => String(x.id) === id);
        if (s && turn >= TURNS) finished(s);
      } catch (e) { b.disabled = false; m.style.color = ""; m.textContent = nice(e.message); }
    });
    // Points for stories finished by the partner since the last visit, and for duel results
    swaps.forEach((s) => {
      if (turnState(s) === "done") finished(s, true);
      if (s.my_duel != null && s.partner_duel != null) {
        const pts = s.my_duel > s.partner_duel ? 50 : s.my_duel < s.partner_duel ? 30 : 40;
        award("cove-story-duel-" + s.id, s.level, pts);
      }
    });
  }

  function finished(s, quiet) {
    if (!award("cove-story-done-" + s.id, s.level, 40)) return;
    if (quiet) { render(); return; }
    if (Cove.confetti) Cove.confetti();
    render();
  }

  /* ---------- The card duel: the same 8 questions for both partners (seeded by the story id) ---------- */
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function seeded(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  async function questions(s) {
    const base = (Cove.Auth && Cove.Auth.root ? Cove.Auth.root : "") + `lessons/content/${s.place_id}/`;
    const lv = s.level.toLowerCase();
    const [g, l] = await Promise.all([fetch(base + `grammar-${lv}.json`).then((r) => r.json()), fetch(base + `${lv}.json`).then((r) => r.json())]);
    const pool = [];
    (g.questions || []).filter((q) => q.type === "mcq").forEach((q) => pool.push({ q: q.q, options: q.options, right: q.options[0] }));
    [...((l.listening || {}).questions || []), ...((l.reading || {}).questions || [])].forEach((q) => {
      if (q.type === "mcq") pool.push({ q: q.q, options: q.options, right: q.options[0] });
      if (q.type === "tf") pool.push({ q: "True or false? " + q.q, options: ["True", "False"], right: q.answer === "true" ? "True" : "False" });
    });
    const r = rng(Number(s.id) * 7919 + 17);
    return seeded(pool, r).slice(0, DUEL_N).map((q) => ({ ...q, options: q.options.length === 2 ? q.options : seeded(q.options, r) }));
  }

  async function duel(s) {
    if (!s) return;
    const card = owned.find((c) => c.place_id === s.place_id && c.level === s.level) || {};
    let hints = { rare: 1, legendary: 2 }[card.rarity] || 0;
    let qs;
    try { qs = await questions(s); } catch (e) { alert("Sorry, we couldn't load the duel questions. Please try again."); return; }
    const ov = document.createElement("div");
    ov.className = "overlay open"; ov.setAttribute("data-no-reopen", "");
    document.body.appendChild(ov);
    let i = 0, score = 0, locked = false;
    const place = placeOf(s.place_id).name;
    const show = () => {
      const q = qs[i];
      ov.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-label="Card duel" style="max-width:560px;text-align:left">
        <div class="ss-dhead"><span>⚔️ Card duel · ${esc(place)} ${esc(s.level)}</span><span>Question ${i + 1} of ${qs.length} · ⭐ ${score}</span></div>
        <p class="ss-q">${esc(q.q).replace("___", "_____")}</p>
        <div class="ss-opts">${q.options.map((o, k) => `<button type="button" data-k="${k}">${esc(o)}</button>`).join("")}</div>
        ${hints && q.options.length > 2 ? `<p style="margin:10px 0 0"><button class="btn ghost" type="button" data-hint>✨ Use a card hint (${hints} left)</button> <small style="color:var(--muted)">Your ${esc(card.rarity)} card gives you hints!</small></p>` : ""}
        <p class="ss-fb" aria-live="polite"></p></div>`;
      locked = false;
      ov.querySelectorAll("[data-k]").forEach((b) => b.onclick = () => answer(b));
      const h = ov.querySelector("[data-hint]");
      if (h) h.onclick = () => {
        const wrong = [...ov.querySelectorAll("[data-k]")].filter((b) => q.options[b.dataset.k] !== q.right && !b.classList.contains("gone"));
        wrong.slice(0, Math.max(1, wrong.length - 1)).forEach((b) => b.classList.add("gone"));
        hints--; h.remove();
      };
    };
    const answer = (b) => {
      if (locked) return; locked = true;
      const q = qs[i], ok = q.options[b.dataset.k] === q.right;
      if (ok) { score++; b.classList.add("right"); if (Cove.sound) Cove.sound.play("good"); }
      else { b.classList.add("wrong"); ov.querySelectorAll("[data-k]").forEach((x) => { if (q.options[x.dataset.k] === q.right) x.classList.add("right"); }); if (Cove.sound) Cove.sound.play("try"); }
      ov.querySelector(".ss-fb").textContent = ok ? "✓ Correct!" : `Nice try! The answer is: ${q.right}`;
      ov.querySelector(".ss-fb").style.color = ok ? "#1b6b43" : "#B4651F";
      setTimeout(() => { i++; if (i < qs.length) show(); else end(); }, ok ? 900 : 1800);
    };
    const end = async () => {
      ov.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" style="max-width:460px;text-align:center"><div style="font-size:48px">⚔️</div>
        <h2 style="margin:6px 0">You scored ${score} out of ${qs.length}!</h2><p class="ss-fb">Saving…</p></div>`;
      try {
        await Cove.Auth.story("story_swap_duel", { p_id: Number(s.id), p_score: score });
        ov.querySelector(".ss-fb").innerHTML = `Now it's time to write! <br><br><button class="btn primary" type="button" data-close>Go to the story</button>`;
        if (score >= 6 && Cove.confetti) Cove.confetti();
      } catch (e) { ov.querySelector(".ss-fb").innerHTML = esc(nice(e.message)) + `<br><br><button class="btn" type="button" data-close>Close</button>`; }
      const c = ov.querySelector("[data-close]"); if (c) c.onclick = () => ov.remove();
      await load(); render();
    };
    show();
  }

  Cove.StorySwap = { mount, refresh, STARTERS };
})(typeof window !== "undefined" ? window : globalThis);
