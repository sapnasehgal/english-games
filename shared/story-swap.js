/*
 * The Teaching Cove — STORY SWAP (Dec 18, 2026; database: supabase/migrations/012_story_swap.sql)
 *
 * Students who own a city's card (a final copy of a writing at that place + level) can write a story with a partner:
 * a random partner with the same card, or a classmate (5-letter code). Partners only see each other's NICKNAME and
 * AVATAR: no chat. First a card duel (8 questions from that city's GRAMMAR lesson, the same for both, played ONCE:
 * the database counts each question when it appears), then they take turns,
 * 3 to 5 sentences each (one more allowed per level above A2: B1 6 … C2 9), 6 turns. They don't need to be online together. A partner silent for 5 days can be replaced,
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
  const duelDone = (s) => (s.my_duel_n || 0) >= DUEL_N;
  const partnerDone = (s) => (s.partner_duel_n || 0) >= DUEL_N;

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

  let host = null, owned = [], swaps = [], missing = false, loading = false, needsForm = false;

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
      .ss-wall{margin-top:10px;padding:12px 14px;border-radius:14px;background:#EAF8FC;border:2px solid var(--cove-foam);font-weight:700;line-height:1.5}
      .ss-wall a{color:var(--deep-sea);font-weight:900}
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
      .ss-in{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:14px;border:2px solid var(--cove-foam);font:inherit;font-size:17px}
      .ss-tiles{display:flex;flex-wrap:wrap;gap:8px;min-height:48px;margin-top:10px;align-items:center}
      .ss-tiles.built{padding:8px;border-radius:14px;border:2px dashed var(--cove-foam);background:#F2FAFD}
      .ss-tile{padding:9px 13px;border-radius:12px;border:2px solid var(--cove-foam);background:#fff;font:inherit;font-weight:800;cursor:pointer}
      .ss-end{font-size:22px;font-weight:900;color:var(--deep-sea);margin-left:2px}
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
  // Sentences per turn: at least 3; at most 5 at A2, one more for each level above (B1 6, B2 7, C1 8, C2 9)
  const MIN_S = 3, maxS = (level) => 5 + Math.max(0, ["A2", "B1", "B2", "C1", "C2"].indexOf(level));
  const maxChars = (level) => 150 * maxS(level);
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
    needsForm = !!Cove.Auth.needsUsForm && await Cove.Auth.needsUsForm();   // USA, 12 or younger: a parent signs first (update 20)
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
        <li>First, play the <b>card duel</b>: 8 grammar questions from that city. You and your partner get the same questions. You can only play it <b>once</b>, so take your time!</li>
        <li>Then write a story together: <b>3 to 5 sentences each</b> (a little more at higher levels), then swap. Six turns, and your story is finished!</li>
        <li>You don't need to be online at the same time. Come back to My work to see your partner's turn.</li>
      </ol><p style="margin:10px 0 0"><a class="btn" href="${(Cove.Auth && Cove.Auth.root) || ""}stories.html">📚 See students' Story Swap stories</a></p><p class="safe">🛟 Your partner only sees your <b>nickname</b> and <b>avatar</b>. No chat, no personal details. If something isn't kind, press <b>🚩 Report</b>.</p></div>`;
    if (missing) { host.innerHTML = how + `<div class="ss-wait">✍️ Story Swap opens after the next update. Check back soon!</div>`; return; }
    if (needsForm) { host.innerHTML = how + `<div class="ss-wait">👪 <b>Ask a parent or guardian first.</b> In the USA, students aged 12 or younger need the permission form before a partner can read their writing. Story Swap opens when Dr. Sapna has checked the form.<p style="margin:10px 0 0"><a class="btn primary" href="consent.html?back=my-writing.html">Open the permission form</a></p></div>`; return; }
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
    if (!duelDone(s) && state !== "done") duel = (s.my_duel_n || 0) > 0
      ? `<div class="ss-duel"><p>⚔️ <b>Card duel:</b> you're on question ${s.my_duel_n + 1} of ${DUEL_N}. Carry on!</p><button class="btn primary" type="button" data-ss-duel="${s.id}">Carry on the duel</button></div>`
      : `<div class="ss-duel"><p>⚔️ <b>Card duel:</b> 8 grammar questions from ${esc(p.name)}. You can play it once. Play it before you write!</p><button class="btn primary" type="button" data-ss-duel="${s.id}">Play the duel</button></div>`;
    else if (duelDone(s)) {
      const res = !partnerDone(s) ? "Waiting for your partner's score…" :
        s.my_duel > s.partner_duel ? "🏆 You won the duel!" : s.my_duel < s.partner_duel ? `🎉 ${esc(s.partner ? s.partner.nickname : "Your partner")} won this time. Great effort!` : "🤝 It's a draw!";
      duel = `<div class="ss-duel"><p>⚔️ Duel: <b>you ${s.my_duel}/${DUEL_N}</b>${partnerDone(s) ? ` · ${esc(s.partner ? s.partner.nickname : "partner")} ${s.partner_duel}/${DUEL_N}` : ""}. ${res}</p></div>`;
    } else duel = "";
    const turns = s.turns.map((t) => `<div class="ss-turn ${t.mine ? "mine" : ""}">${avatar(t.avatar)}<div class="bubble">
        <small>${t.mine ? "You" : esc(t.nickname || "Partner")} · turn ${t.turn_no}${!t.mine && !t.hidden ? `<button class="report" type="button" data-ss-report="${t.id}" title="Report this turn to your teacher">🚩 Report</button>` : ""}</small>
        ${t.text == null ? `<span class="hid">🙈 This part was hidden. Your teacher will check it.</span>` : esc(t.text) + (t.hidden ? ` <span class="hid">(hidden from your partner while your teacher checks it)</span>` : "")}
      </div></div>`).join("");
    let next = "";
    if (state === "done") {
      next = `<div class="ss-done">🎉 Your story is finished! ${localStorage.getItem("cove-story-done-" + s.id) ? "" : "+40 points for writing together."}</div>${wallHTML(s)}`;
    } else if (state === "me") {
      if (!duelDone(s)) next = `<div class="ss-wait">✏️ It's your turn: play the duel first, then write your ${MIN_S} to ${maxS(s.level)} sentences.</div>`;
      else next = `<div class="ss-write"><b>${s.turns.length ? "Your turn: what happens next?" : "You start the story!"}</b> Write <b>${MIN_S} to ${maxS(s.level)} sentences</b>. End each one with <b>.</b> <b>!</b> or <b>?</b>
          <textarea data-ss-text="${s.id}" data-level="${esc(s.level)}" maxlength="${maxChars(s.level)}" placeholder="Write ${MIN_S} to ${maxS(s.level)} sentences…" spellcheck="false" autocomplete="off"></textarea>
          <div class="row"><span class="count" data-ss-count="${s.id}">0 sentences</span><button class="btn primary" type="button" data-ss-send="${s.id}" disabled>Send my turn</button></div>
          <p class="ss-msg" data-ss-msg="${s.id}" aria-live="polite"></p></div>`;
    } else {
      const who = s.partner ? esc(s.partner.nickname) : "a partner";
      next = `<div class="ss-wait">⏳ Waiting for ${who}${s.partner ? " to write" : " to join"}. You'll see the next turn here.
        ${s.overdue ? `<div style="margin-top:8px">It's been more than 5 days. <button class="btn" type="button" data-ss-unstick="${s.id}|new">Find a new partner</button> <button class="btn ghost" type="button" data-ss-unstick="${s.id}|solo">Finish it myself</button></div>` : ""}</div>`;
    }
    return `<article class="ss-swap"><div class="ss-head"><h4>${flag(s.place_id)} ${esc(p.name)} · ${esc(s.level)}</h4>${partner}${tag}</div>
      <div class="ss-body">${!s.open && !s.partner && s.status === "waiting" ? `<div class="ss-wait">🏫 Give your classmate this code: <span class="ss-classcode">${esc(s.code)}</span> They type it in “Have a code from a classmate?” on their My work page (they need the same card).</div>` : ""}${duel}<div class="ss-starter">${esc(STARTERS[s.place_id] || "Once upon a time…")}</div>${turns}${next}</div></article>`;
  }

  /* ---------- Story Wall (update 14): both writers choose; Dr. Sapna checks; shown on stories.html ---------- */
  const WALL = { students: "🔒 for logged-in students", public: "🌍 for everyone" };
  function wallHTML(s) {
    if (!("wall" in s)) return "";                                   // before update 14
    const box = (t) => `<div class="ss-wall">${t}<p class="ss-msg" data-ss-wmsg="${s.id}" aria-live="polite"></p></div>`;
    if (s.writer_left) return box("📚 This story can't go on the Story Wall, because one of the writers left it.");
    if (s.has_hidden) return box("📚 This story can't go on the Story Wall, because part of it was hidden.");
    const pn = s.partner ? esc(s.partner.nickname) : "your partner";
    const partnerWrote = s.turns.some((t) => !t.mine);
    let status = "";
    if (s.wall && s.wall_status === "approved") status = `🌊 <b>Your story is on the Story Wall</b> (${WALL[s.wall]})! <a href="${(Cove.Auth && Cove.Auth.root) || ""}stories.html">See it</a>`;
    else if (s.wall && s.wall_status === "pending") status = `⏳ <b>You both said yes!</b> Dr. Sapna will read your story, then put it on the Story Wall (${WALL[s.wall]}).`;
    else if (s.wall && s.wall_status === "rejected") status = `📚 Dr. Sapna decided not to put this story on the wall. Keep writing: the next one could be there!`;
    else if (partnerWrote && s.my_share && s.my_share !== "none" && !s.partner_share) status = `✅ You said yes. Now we're waiting for ${pn} to decide.`;
    else if (partnerWrote && s.my_share && s.my_share !== "none" && s.partner_share === "none") status = `🙂 ${pn} would like to keep this story private, and that's OK.`;
    else if (partnerWrote && !s.my_share && s.partner_share && s.partner_share !== "none") status = `🌟 <b>${pn} would like to put your story on the Story Wall!</b> What do you think?`;
    else status = `🌊 <b>Put your story on the Story Wall?</b> Other students can read it and get ideas. ${partnerWrote ? `You and ${pn} both have to say yes.` : ""} Only your nicknames and avatars are shown.`;
    if (s.my_allowed === "none") return box(`${status}<br><span style="font-weight:700">To share stories, a parent or guardian first needs to say yes on the <a href="${(Cove.Auth && Cove.Auth.root) || ""}consent.html?back=my-writing.html">permission form</a> (Part 2).</span>`);
    const opt = (k, label) => `<button class="btn ${s.my_share === k ? "primary" : "ghost"}" type="button" data-ss-share="${s.id}|${k}" aria-pressed="${s.my_share === k}">${label}</button>`;
    return box(`${status}<div class="row" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">${opt("students", "🔒 Yes, for logged-in students")}${s.my_allowed === "public" ? opt("public", "🌍 Yes, for everyone") : ""}${opt("none", "No, keep it private")}</div>
      ${s.my_allowed === "public" ? `<small style="display:block;margin-top:6px;color:var(--muted);font-weight:700">“For everyone” means anyone can read it, and The Teaching Cove may show it to promote the games. Always nickname only.</small>` : ""}`);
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
    host.querySelectorAll("[data-ss-share]").forEach((b) => b.onclick = async () => {
      const [id, choice] = b.dataset.ssShare.split("|"), m = host.querySelector(`[data-ss-wmsg="${id}"]`);
      b.disabled = true;
      try { await Cove.Auth.story("story_swap_share", { p_id: Number(id), p_choice: choice }); if (Cove.sound) Cove.sound.play("good"); await load(); render(); }
      catch (e) { b.disabled = false; if (m) m.textContent = nice(e.message); }
    });
    host.querySelectorAll("[data-ss-unstick]").forEach((b) => b.onclick = () => {
      const [id, action] = b.dataset.ssUnstick.split("|");
      act(() => Cove.Auth.story("story_swap_unstick", { p_id: Number(id), p_action: action }));
    });
    host.querySelectorAll("[data-ss-text]").forEach((area) => {
      const id = area.dataset.ssText, key = "cove-story-draft-" + id;
      area.value = localStorage.getItem(key) || "";
      const lv = area.dataset.level, send = host.querySelector(`[data-ss-send="${id}"]`), countEl = host.querySelector(`[data-ss-count="${id}"]`);
      const count = () => {
        const n = sentences(area.value), max = maxS(lv);
        countEl.textContent = n < MIN_S ? `${n} sentence${n === 1 ? "" : "s"}: write at least ${MIN_S}` : n > max ? `${n} sentences: that's too many (${max} at most)` : `${n} sentences ✓`;
        countEl.style.color = n >= MIN_S && n <= max ? "#1b6b43" : n > max ? "#B4651F" : "";
        send.disabled = n < MIN_S || n > max;
        localStorage.setItem(key, area.value);
      };
      area.addEventListener("input", count); count();
      area.addEventListener("paste", (e) => { e.preventDefault(); host.querySelector(`[data-ss-msg="${id}"]`).textContent = "Please type your own sentences (no pasting)."; });
    });
    host.querySelectorAll("[data-ss-send]").forEach((b) => b.onclick = async () => {
      const id = b.dataset.ssSend, area = host.querySelector(`[data-ss-text="${id}"]`), m = host.querySelector(`[data-ss-msg="${id}"]`);
      const text = area.value.trim(), n = sentences(text);
      const max = maxS(area.dataset.level);
      if (n < MIN_S || n > max) { m.textContent = n < MIN_S ? `Write at least ${MIN_S} sentences (end each one with . ! or ?).` : `That's more than ${max} sentences: leave some of the story for your partner!`; return; }
      const check = global.checkText ? global.checkText(text, maxChars(area.dataset.level)) : { ok: true };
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
      if (duelDone(s) && partnerDone(s)) {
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

  /* ---------- The card duel: the same 8 GRAMMAR questions for both partners (seeded by the story id), played ONCE.
     The database counts a question when it appears (p_right = null), then gets the answer; closing or reloading
     the page carries on at the next question. ---------- */
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function seeded(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const norm = (t) => String(t).toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/\s*([,.!?;:])\s*/g, "$1 ").replace(/[.!?]\s*$/, "").trim();
  const md = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>");
  const accepted = (q) => [].concat(q.answer, q.accept || []);
  async function questions(s) {
    const g = await Cove.loadContent(`lessons/content/${s.place_id}/grammar-${s.level.toLowerCase()}.json`);
    const r = rng(Number(s.id) * 7919 + 17);
    const all = g.questions || [];
    // Tap and short-typing questions first (multiple choice, gap, word order); "fix the mistake" only if needed
    const main = seeded(all.filter((q) => q.type !== "fix"), r), extra = seeded(all.filter((q) => q.type === "fix"), r);
    const pick = main.concat(extra).slice(0, DUEL_N);
    return { topic: g.topic || "", qs: seeded(pick, r).map((q) => q.type === "mcq" ? { ...q, answer: q.options[0], options: seeded(q.options, r) } : q.type === "order" ? { ...q, tiles: seeded(q.words.map((w, i) => ({ w, i })), r) } : q) };
  }

  async function duel(s) {
    if (!s || duelDone(s)) return;
    const card = owned.find((c) => c.place_id === s.place_id && c.level === s.level) || {};
    const hintKey = "cove-story-hints-" + s.id;
    const hintsLeft = () => Math.max(0, ({ rare: 1, legendary: 2 }[card.rarity] || 0) - Number(localStorage.getItem(hintKey) || 0));
    let set;
    try { set = await questions(s); } catch (e) { alert("Sorry, we couldn't load the duel questions. Please try again."); return; }
    const qs = set.qs, place = placeOf(s.place_id).name;
    const ov = document.createElement("div");
    ov.className = "overlay open"; ov.setAttribute("data-no-reopen", "");
    document.body.appendChild(ov);
    let i = s.my_duel_n || 0, score = s.my_duel || 0, answered = false;
    const save = (q, right) => Cove.Auth.story("story_swap_duel_answer", { p_id: Number(s.id), p_q: q, p_right: right });
    const oops = (e) => {
      ov.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" style="max-width:460px;text-align:center"><div style="font-size:42px">📡</div>
        <p style="font-weight:800">We couldn't save that. Please check your internet and press “Carry on the duel” again.</p><p class="muted" style="font-size:13px">${esc(nice(e && e.message))}</p>
        <button class="btn primary" type="button" data-close>OK</button></div>`;
      ov.querySelector("[data-close]").onclick = () => ov.remove();
      refresh();
    };
    const show = async () => {
      const q = qs[i];
      answered = false;
      try { await save(i, null); } catch (e) { oops(e); return; }   // the question now counts: no second look
      s.my_duel_n = i + 1; s.my_duel = score;
      let body = "", prompt = "";
      if (q.type === "mcq") { prompt = md(q.q); body = `<div class="ss-opts">${q.options.map((o, k) => `<button type="button" data-k="${k}">${esc(o)}</button>`).join("")}</div>`; }
      else if (q.type === "gap") { prompt = md(q.q).replace(/_{3,}/g, "_____"); body = `<input class="ss-in" id="ssIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer"><p style="margin:10px 0 0"><button class="btn primary" type="button" data-check>Check</button></p>`; }
      else if (q.type === "fix") { prompt = `There is one mistake. Write the sentence correctly:<br><span style="color:#9A5A1A">${esc(q.q)}</span>`; body = `<input class="ss-in" id="ssIn" autocomplete="off" spellcheck="false" value="${esc(q.q)}"><p style="margin:10px 0 0"><button class="btn primary" type="button" data-check>Check</button></p>`; }
      else {
        const end = (accepted(q).map((a) => a.trim().slice(-1)).find((c) => ".?!".includes(c))) || ".";
        prompt = q.q ? md(q.q) : `Tap the words to make a ${end === "?" ? "question" : "sentence"}:`;
        body = `<div class="ss-tiles built" id="ssBuilt"><span class="ss-end">${end}</span></div><div class="ss-tiles" id="ssPool">${q.tiles.map((x) => `<button class="ss-tile" type="button" data-i="${x.i}">${esc(x.w)}</button>`).join("")}</div>
          <p style="margin:10px 0 0"><button class="btn primary" type="button" data-check>Check</button></p>`;
      }
      const canHint = hintsLeft() > 0 && q.type !== "fix";
      ov.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-label="Card duel" style="max-width:580px;text-align:left">
        <div class="ss-dhead"><span>⚔️ Card duel · ${esc(place)} ${esc(s.level)}${set.topic ? `<br><small style="font-weight:700">${esc(set.topic)}</small>` : ""}</span><span style="white-space:nowrap">Question ${i + 1} of ${qs.length} · ⭐ ${score}</span></div>
        <p class="ss-q">${prompt}</p>${body}
        ${canHint ? `<p style="margin:12px 0 0"><button class="btn ghost" type="button" data-hint>✨ Use a card hint (${hintsLeft()} left)</button> <small style="color:var(--muted)">Your ${esc(card.rarity)} card gives you hints!</small></p>` : ""}
        <p class="ss-fb" aria-live="polite"></p><div class="ss-next"></div></div>`;
      ov.querySelectorAll("[data-k]").forEach((b) => b.onclick = () => finish(q.options[b.dataset.k] === accepted(q)[0], b));
      const pool = ov.querySelector("#ssPool"), built = ov.querySelector("#ssBuilt");
      if (pool) ov.querySelectorAll(".ss-tile").forEach((t) => t.onclick = () => {
        if (answered) return;
        if (t.parentElement === pool) built.insertBefore(t, built.querySelector(".ss-end")); else pool.appendChild(t);
        if (Cove.sound) Cove.sound.play("tap");
      });
      const input = ov.querySelector("#ssIn");
      if (input) { input.focus(); input.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); check(); } }; input.addEventListener("paste", (e) => e.preventDefault()); }
      const chk = ov.querySelector("[data-check]"); if (chk) chk.onclick = check;
      const h = ov.querySelector("[data-hint]");
      if (h) h.onclick = () => {
        localStorage.setItem(hintKey, String(Number(localStorage.getItem(hintKey) || 0) + 1));
        const fb = ov.querySelector(".ss-fb");
        if (q.type === "mcq") {
          const wrong = [...ov.querySelectorAll("[data-k]")].filter((b) => q.options[b.dataset.k] !== accepted(q)[0]);
          wrong.slice(0, Math.max(1, wrong.length - 1)).forEach((b) => b.classList.add("gone"));
        } else if (q.type === "gap") {
          fb.style.color = "var(--deep-sea)"; fb.textContent = `✨ Hint: ${accepted(q)[0].trim().split(/\s+/).map((w) => w[0] + "…").join(" ")}`;
        } else if (q.type === "order") {
          [...built.querySelectorAll(".ss-tile")].forEach((t) => pool.appendChild(t));
          const first = [...pool.querySelectorAll(".ss-tile")].find((t) => t.dataset.i === "0");
          if (first) { built.insertBefore(first, built.querySelector(".ss-end")); first.disabled = true; }
        }
        h.parentElement.remove();
      };
    };
    function check() {
      if (answered) return;
      const q = qs[i];
      let given;
      if (q.type === "order") { if (ov.querySelector("#ssPool .ss-tile")) { const fb = ov.querySelector(".ss-fb"); fb.style.color = "var(--muted)"; fb.textContent = "Use all the words first."; return; } given = [...ov.querySelectorAll("#ssBuilt .ss-tile")].map((t) => t.textContent).join(" "); }
      else given = ov.querySelector("#ssIn").value;
      if (!given.trim()) return;
      finish(accepted(q).some((a) => norm(a) === norm(given)));
    }
    async function finish(ok, btn) {
      if (answered) return; answered = true;
      const q = qs[i];
      ov.querySelectorAll("button[data-k], [data-check], .ss-tile").forEach((b) => b.disabled = true);
      const hp = ov.querySelector("[data-hint]"); if (hp) hp.parentElement.remove();
      const inp = ov.querySelector("#ssIn"); if (inp) inp.disabled = true;
      if (q.type === "mcq") ov.querySelectorAll("[data-k]").forEach((x) => { if (q.options[x.dataset.k] === accepted(q)[0]) x.classList.add("right"); else if (x === btn) x.classList.add("wrong"); });
      if (ok) score++;
      if (Cove.sound) Cove.sound.play(ok ? "good" : "try");
      const right = q.type === "order" ? (accepted(q).find((a) => /[.?!]$/.test(a.trim())) || accepted(q)[0]) : accepted(q)[0];
      const fb = ov.querySelector(".ss-fb");
      fb.style.color = ok ? "#1b6b43" : "#B4651F";
      fb.innerHTML = (ok ? "✓ Correct!" : `Nice try! The answer is: <b>${esc(right)}</b>`) + (q.explain ? `<br><span style="font-weight:600;color:var(--ink,#123)">${md(q.explain)}</span>` : "");
      try { await save(i, ok); } catch (e) { oops(e); return; }
      s.my_duel = score;
      const nx = ov.querySelector(".ss-next");
      nx.innerHTML = `<p style="margin:12px 0 0;text-align:right"><button class="btn primary" type="button">${i + 1 < qs.length ? "Next question →" : "See my score"}</button></p>`;
      const b = nx.querySelector("button"); b.focus();
      b.onclick = () => { i++; if (i < qs.length) show(); else end(); };
    }
    const end = async () => {
      ov.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" style="max-width:460px;text-align:center"><div style="font-size:48px">⚔️</div>
        <h2 style="margin:6px 0">You scored ${score} out of ${qs.length}!</h2>
        <p class="ss-fb">${score >= 6 ? "Brilliant grammar! " : ""}Now it's time to write!<br><br><button class="btn primary" type="button" data-close>Go to the story</button></p></div>`;
      if (score >= 6 && Cove.confetti) Cove.confetti();
      ov.querySelector("[data-close]").onclick = () => ov.remove();
      await refresh();
    };
    // Closing the box (✕ or Esc) keeps the place: the list shows "Carry on the duel"
    new MutationObserver(() => { if (!ov.classList.contains("open")) { ov.remove(); refresh(); } }).observe(ov, { attributes: true, attributeFilter: ["class"] });
    if (i >= qs.length) { end(); return; }
    show();
  }

  Cove.StorySwap = { mount, refresh, STARTERS };
})(typeof window !== "undefined" ? window : globalThis);
