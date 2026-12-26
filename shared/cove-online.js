/*
 * Cove.OnlineRace: the shared "🌐 Play online" for race games (uses Cove.Room from cove-room.js).
 * Sadie's Big City Race has its own copy of this logic (built first); Finn's Splash Dash uses this file.
 *
 *   const online = Cove.OnlineRace({
 *     game: "splash-dash", goal: 10, goalWord: "the finish", arrivedIcon: "🏁",
 *     getLevel: () => level,
 *     onStart: async ({ level, seed, raceId, watching, racers }) => { ...set up, countdown... },
 *     onPlayers: (racers) => { ...move other players... },     // during the race
 *     onEnd: ({ place, arrived }) => breakdown,                  // give points, return Cove.Score breakdown (or null)
 *     onLeave: () => { ...back to solo... },
 *     boardBefore: "#questionCard",                              // the teacher board goes here; that element hides when watching
 *   });
 *   online.open();                       // show the Make / Join box
 *   online.progress({ pos, points });    // after every answer
 *   online.arrived();                    // I reached the goal
 *
 * SCORE MODE (scoreMode: true, for quiz games): everyone gets the same questions (use the seed), pos = questions
 * answered, points = score. The game ends when every player has finished (or the room maker presses End), and
 * places go by POINTS (ties: who finished first). Extra options: title, intro, noun ("game"), unit ("questions").
 *
 * Roles: "host" = made the room and races (1-to-1 classes, pairs); "teacher" = made the room, watches
 * (projector); "player" = joined with the code. The race ends when 1 of 2 / 2 of 3 / 3 of 4+ racers
 * arrive, or when the room maker presses End race. Points: 1st +50, 2nd +30, 3rd +20, else +10.
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const PLACE = ["1st", "2nd", "3rd"];
  const MEDAL = ["🥇", "🥈", "🥉"];
  const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const ordinal = (i) => PLACE[i] || (i + 1) + "th";

  const CSS = `
  .or-box { position: relative; max-width: 760px; }
  .or-box h1 { padding-right: 40px; }
  .or-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 12px; }
  .or-card { padding: 16px; border-radius: 16px; background: var(--cove-mist); display: flex; flex-direction: column; gap: 10px; }
  .or-card h2 { margin: 0; font-size: 20px; } .or-card p { margin: 0; }
  .or-card .radio { display: flex; gap: 8px; align-items: flex-start; font-weight: 800; color: var(--deep-sea); font-size: 14px; line-height: 1.3; cursor: pointer; }
  .or-card .radio small { display: block; color: var(--muted); font-weight: 700; }
  .or-card .radio input { margin-top: 3px; accent-color: var(--deep-sea); }
  .or-box .field label { display: block; font-weight: 900; color: var(--deep-sea); font-size: 14px; margin-bottom: 4px; }
  .or-box input[type=text] { width: 100%; height: 46px; border: 2px solid var(--cove-foam); border-radius: 12px; padding: 0 12px; font: inherit; font-weight: 800; box-sizing: border-box; }
  .or-box input[type=text]:focus { border-color: var(--cove-blue); outline: none; }
  .or-code-input { text-transform: uppercase; letter-spacing: .35em; text-align: center; font-size: 24px !important; }
  .or-msg { min-height: 1.2em; margin: 10px 0 0 !important; color: var(--try-again) !important; font-weight: 800; }
  .or-code { font-family: var(--font-display, inherit); font-size: 56px; font-weight: 700; letter-spacing: .18em; color: var(--deep-sea); text-align: center; line-height: 1.1; margin: 4px 0; }
  .or-code.small { font-size: 30px; }
  .or-lobby { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  .or-lobby li { padding: 6px 14px; border-radius: 999px; background: var(--cove-mist); color: var(--deep-sea); font-weight: 900; }
  .or-lobby li.me { background: #FFD84D; } .or-lobby li small { color: var(--muted); font-weight: 800; }
  .or-buttons { display: grid; gap: 8px; margin-top: 10px; }
  .or-board { margin-top: 14px; padding: 18px; border-radius: var(--radius); background: rgba(255,255,255,.97); box-shadow: var(--shadow); }
  .or-board h2 { margin: 0 0 10px; color: var(--deep-sea); }
  .or-standings { display: grid; gap: 8px; }
  .or-standing { display: grid; grid-template-columns: 44px 1fr 2fr 70px; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 14px; background: var(--cove-mist); color: var(--deep-sea); font-weight: 900; }
  .or-standing.me { background: #FFF1B8; }
  .or-standing .place { font-size: 22px; text-align: center; }
  .or-standing .bar { height: 14px; border-radius: 999px; background: #fff; overflow: hidden; }
  .or-standing .bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, var(--cove-blue), #00B887); transition: width .6s ease; }
  .or-standing .stop { text-align: right; font-variant-numeric: tabular-nums; }
  .or-standings.small .or-standing { grid-template-columns: 34px 1fr 54px; font-size: 14px; padding: 6px 10px; }
  .or-standings.small .or-standing .bar { display: none; }
  body.or-watch .or-board .or-standing { font-size: 22px; padding: 12px 16px; }
  body.or-on [data-local-only] { display: none !important; }
  body.or-watch [data-hide-watching] { display: none !important; }
  body.or-watch .play { max-width: 1000px; }
  @media (max-width: 640px) { .or-grid { grid-template-columns: 1fr; } .or-code { font-size: 44px; } .or-standing { grid-template-columns: 34px 1fr 1fr 54px; } }`;

  Cove.OnlineRace = function (opts) {
    const o = Object.assign({ goal: 10, goalWord: "the finish", arrivedIcon: "🏁", boardBefore: null, scoreMode: false,
      noun: "race", unit: "questions", title: "🌐 Race online", intro: "Race against a friend, a classmate or your teacher on another device." }, opts);
    if (o.scoreMode && !opts.title) o.title = "🌐 Play online";
    if (o.scoreMode && !opts.intro) o.intro = "Play the same " + o.unit + " as a friend, a classmate or your teacher on another device. The highest score wins!";
    if (o.scoreMode && !opts.noun) o.noun = "game";
    const N = o.noun, Ncap = N.charAt(0).toUpperCase() + N.slice(1);
    const $ = (id) => document.getElementById(id);
    let room = null, role = null, roomLevel = null, raceId = 0, doneOrder = [], racing = false, over = false, myResult = null;

    // ---------- Build the boxes once ----------
    const style = document.createElement("style"); style.textContent = CSS; document.head.appendChild(style);
    document.body.insertAdjacentHTML("beforeend", `
<div class="overlay" id="orBox" role="dialog" aria-modal="true" aria-labelledby="orTitle">
  <div class="dialog or-box">
    <button class="cove-welcome-x" id="orClose" type="button" aria-label="Close" title="Close">✕</button>
    <div id="orChoose">
      <h1 id="orTitle">${esc(o.title)}</h1>
      <p>${esc(o.intro)}</p>
      <div class="field" id="orNameField"><label for="orName">Your name in the ${N}</label><input type="text" id="orName" maxlength="16" autocomplete="nickname" placeholder="e.g. Nuria or SuperSeal"></div>
      <div class="or-grid">
        <section class="or-card">
          <h2>Make a room</h2>
          <p class="label" style="margin:0">Level</p>
          <div class="segmented" id="orLevels">${["A2", "B1", "B2", "C1", "C2"].map((l) => `<button type="button" data-orlevel="${l}">${l}</button>`).join("")}</div>
          <label class="radio"><input type="radio" name="orRole" value="host" checked><span>${o.scoreMode ? "I'll play, too" : "I'll race, too"}<small>Teacher vs student, or two students</small></span></label>
          <label class="radio"><input type="radio" name="orRole" value="teacher"><span>Teacher screen: I'll watch<small>For a class: show the ${N} on the projector</small></span></label>
          <button class="btn primary big" id="orCreate" type="button">Make a room</button>
        </section>
        <section class="or-card">
          <h2>Join a room</h2>
          <p>Type the 4-letter code from your partner or teacher.</p>
          <input type="text" id="orJoinCode" class="or-code-input" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="ABCD">
          <button class="btn primary big" id="orJoin" type="button">Join</button>
        </section>
      </div>
      <p class="or-msg" id="orMsg" aria-live="polite"></p>
    </div>
    <div id="orLobbyView" hidden>
      <h1>Waiting room</h1>
      <p class="label" style="text-align:center;margin:0">Room code</p>
      <div class="or-code" id="orCode"></div>
      <p id="orHint" style="text-align:center"></p>
      <ul class="or-lobby" id="orLobby"></ul>
      <div class="actions">
        <button class="btn primary big" id="orStart" type="button">Start the ${N}</button>
        <button class="btn ghost" id="orLeave" type="button">Leave room</button>
      </div>
      <p class="or-msg" id="orLobbyMsg" aria-live="polite" style="text-align:center"></p>
    </div>
  </div>
</div>
<div class="overlay" id="orResult" role="dialog" aria-modal="true" aria-labelledby="orResultTitle">
  <div class="dialog">
    <h1 id="orResultTitle"></h1>
    <p id="orResultText"></p>
    <div id="orResultBody"></div>
    <div class="actions">
      <button class="btn primary" id="orAgain" type="button" hidden>${o.scoreMode ? "Play again" : "Race again"}</button>
      <button class="btn ghost" id="orResultLeave" type="button">Leave room</button>
    </div>
  </div>
</div>`);
    const side = document.querySelector(".side.left");
    if (side) side.insertAdjacentHTML("afterbegin", `<div class="panel" id="orPanel" hidden><p class="label">Online room</p><div class="or-code small" id="orCodeSide"></div><p id="orSideInfo"></p><div class="or-buttons" id="orButtons"></div></div>`);
    const before = o.boardBefore && document.querySelector(o.boardBefore);
    if (before) { before.insertAdjacentHTML("beforebegin", '<div class="or-board" id="orBoard" hidden></div>'); before.setAttribute("data-hide-watching", ""); }

    // ---------- Helpers ----------
    const myName = () => {
      const A = Cove.Auth;
      const prof = A && (A.state.profile || (A.state.user && A.cachedProfile && A.cachedProfile()));
      return prof && prof.nickname ? prof.nickname : null;
    };
    const isMaker = () => role === "host" || role === "teacher";
    const maker = () => room && room.players.find((p) => p.role === "host" || p.role === "teacher");
    const racers = () => room ? room.players.filter((p) => p.role !== "teacher") : [];
    const inRace = (p) => p.raceId === raceId;
    const racing_ = () => racers().filter(inRace);

    function syncLevels() { document.querySelectorAll("[data-orlevel]").forEach((b) => b.classList.toggle("active", b.dataset.orlevel === roomLevel)); }
    document.querySelectorAll("[data-orlevel]").forEach((b) => b.addEventListener("click", () => { roomLevel = b.dataset.orlevel; Cove.sound.play("tap"); syncLevels(); }));

    function open() {
      const w = $("welcome"); if (w) w.classList.remove("open");
      $("orBox").classList.add("open");
      $("orChoose").hidden = false; $("orLobbyView").hidden = true; $("orMsg").textContent = "";
      const nick = myName();
      $("orNameField").hidden = !!nick;
      if (!nick && !$("orName").value) { const saved = Cove.Leaderboard.getNickname(); if (saved !== "Explorer") $("orName").value = saved; }
      roomLevel = o.getLevel(); syncLevels();
      if (!Cove.Room || !Cove.Room.available()) $("orMsg").textContent = "Online play isn't available right now. Please check your internet and reload the page.";
    }

    function chosenName() {
      const nick = myName(); if (nick) return nick;
      const name = $("orName").value.trim().replace(/\s+/g, " ");
      if (!name) { $("orMsg").textContent = `Please type your name for the ${N} first.`; $("orName").focus(); return null; }
      if (global.checkNickname) { const r = global.checkNickname(name); if (!r.ok) { $("orMsg").textContent = r.reason; $("orName").focus(); return null; } }
      Cove.Leaderboard.setNickname(name);
      return name;
    }

    async function connect(code, asRole) {
      const name = chosenName(); if (!name) return;
      if (!Cove.Room.available()) { $("orMsg").textContent = "Online play isn't available right now. Please reload the page."; return; }
      $("orMsg").textContent = "Connecting…";
      $("orCreate").disabled = $("orJoin").disabled = true;
      const r = new Cove.Room({ game: o.game, code, me: { name, role: asRole, level: roomLevel }, onPlayers: changed, onMessage: message });
      try { await r.join(); }
      catch (e) { $("orMsg").textContent = e.message; $("orCreate").disabled = $("orJoin").disabled = false; return; }
      $("orCreate").disabled = $("orJoin").disabled = false;
      room = r; role = asRole; raceId = 0; racing = false; over = false;
      Cove.sound.play("good");
      lobby();
      if (asRole === "player") setTimeout(() => { if (room && !maker() && !$("orLobbyView").hidden) $("orLobbyMsg").textContent = `Nobody has opened room ${room.code} yet. Check the code with your partner or teacher.`; }, 4000);
    }
    $("orCreate").addEventListener("click", () => connect(Cove.Room.makeCode(), document.querySelector("input[name=orRole]:checked").value));
    $("orJoin").addEventListener("click", () => {
      const code = Cove.Room.cleanCode($("orJoinCode").value);
      if (code.length !== 4) { $("orMsg").textContent = "The room code has 4 letters or numbers."; $("orJoinCode").focus(); return; }
      connect(code, "player");
    });
    $("orJoinCode").addEventListener("input", () => { $("orJoinCode").value = Cove.Room.cleanCode($("orJoinCode").value); });
    $("orJoinCode").addEventListener("keydown", (e) => { if (e.key === "Enter") $("orJoin").click(); });
    $("orClose").addEventListener("click", () => {
      if (!$("orLobbyView").hidden) return leave();
      $("orBox").classList.remove("open");
      const w = $("welcome"); if (w) w.classList.add("open");
    });

    function lobby() {
      $("orBox").classList.add("open");
      $("orChoose").hidden = true; $("orLobbyView").hidden = false;
      $("orCode").textContent = room.code; $("orLobbyMsg").textContent = "";
      changed();
    }
    function lobbyRender() {
      const m = maker();
      const lvl = m ? m.level : roomLevel;
      $("orLobby").innerHTML = room.players.map((p) => `<li class="${p.id === room.id ? "me" : ""}">${esc(p.name)}${p.role === "teacher" ? " <small>(watching)</small>" : ""}${p.id === room.id ? " <small>(you)</small>" : ""}</li>`).join("");
      const n = racers().length;
      if (isMaker()) {
        $("orHint").innerHTML = `Level <b>${esc(lvl)}</b> · Tell the other players this code. They choose <b>🌐 Play online → Join a room</b>.`;
        $("orStart").hidden = false; $("orStart").disabled = n < 2;
        $("orLobbyMsg").textContent = n < 2 ? (role === "teacher" ? `Waiting for at least 2 ${o.scoreMode ? "players" : "racers"} to join…` : "Waiting for someone to join…") : "";
      } else {
        $("orStart").hidden = true;
        $("orHint").innerHTML = m ? `Level <b>${esc(lvl)}</b> · Waiting for <b>${esc(m.name)}</b> to start the ${N}…` : "Waiting for the room to open…";
        if (m) $("orLobbyMsg").textContent = "";
      }
    }

    function changed() {
      if (!room) return;
      if (!$("orLobbyView").hidden && $("orBox").classList.contains("open")) lobbyRender();
      if (racing || over) {
        if (o.onPlayers) o.onPlayers(racing_());
        boardRender(); panel();
        if (racing) checkEnd();
      }
      if ($("orResult").classList.contains("open")) resultRender();
    }

    function message(m) {
      if (!room) return;
      if (m.type === "start") return start(m);
      if (m.type === "done" && m.raceId === raceId && racing) {
        if (!doneOrder.includes(m.from)) doneOrder.push(m.from);
        const who = room.players.find((p) => p.id === m.from);
        const bar = $("turn");
        if (bar && m.from !== room.id && who) bar.textContent = o.scoreMode ? `${who.name} has finished!` : `${who.name} has reached ${o.goalWord}!`;
        boardRender(); checkEnd();
        if ($("orResult").classList.contains("open")) resultRender();
      }
      if (m.type === "end" && m.raceId === raceId) end();
    }

    function hostStart() {
      if (!room || !isMaker()) return;
      if (racers().length < 2) { $("orLobbyMsg").textContent = o.scoreMode ? "You need at least 2 players." : "You need at least 2 racers."; return; }
      room.send("start", { seed: Math.floor(Math.random() * 2 ** 31), level: roomLevel, raceId: Date.now() });
    }
    $("orStart").addEventListener("click", hostStart);
    $("orAgain").addEventListener("click", hostStart);

    async function start(m) {
      raceId = m.raceId; doneOrder = []; over = false; racing = false; myResult = null;
      ["orBox", "orResult", "welcome", "result"].forEach((id) => { const el = $(id); if (el) el.classList.remove("open"); });
      document.body.classList.add("or-on");
      document.body.classList.toggle("or-watch", role === "teacher");
      $("orPanel").hidden = false; $("orCodeSide").textContent = room.code;
      const board = $("orBoard"); if (board) board.hidden = role !== "teacher";
      lastShared = "";
      room.share({ pos: 0, points: 0, raceId, level: m.level });
      panel(); boardRender();
      const ok = await o.onStart({ level: m.level, seed: m.seed, raceId: m.raceId, watching: role === "teacher", me: room.id,
        racers: racers() });   // everyone racing who is in the room when the race starts
      if (ok === false || m.raceId !== raceId) return;
      racing = true;
      panel(); boardRender();
      if (o.onPlayers) o.onPlayers(racing_());
    }

    let lastShared = "";
    function progress(state) {   // only send when something changed (games may call this on every redraw)
      if (!room || !racing) return;
      const key = JSON.stringify(state);
      if (key === lastShared) return;
      lastShared = key; room.share(state);
    }
    function arrived() { if (room && racing) room.send("done", { raceId }); }

    function standings() {
      if (o.scoreMode) return racing_().sort((a, b) => {
        const da = doneOrder.indexOf(a.id), db = doneOrder.indexOf(b.id);
        return (b.points || 0) - (a.points || 0) || (da < 0 ? 99 : da) - (db < 0 ? 99 : db) || (b.pos || 0) - (a.pos || 0);
      });
      return racing_().sort((a, b) => {
        const da = doneOrder.indexOf(a.id), db = doneOrder.indexOf(b.id);
        if (da >= 0 || db >= 0) return (da < 0 ? 99 : da) - (db < 0 ? 99 : db);
        return (b.pos || 0) - (a.pos || 0) || (b.points || 0) - (a.points || 0);
      });
    }
    function standingsHTML(small) {
      const list = standings();
      if (!list.length) return o.scoreMode ? "<p>Waiting for players…</p>" : "<p>Waiting for racers…</p>";
      if (o.scoreMode) return `<div class="or-standings ${small ? "small" : ""}">${list.map((p, i) => {
        const done = doneOrder.includes(p.id), pos = Math.min(o.goal, p.pos || 0);
        const medal = over && i < 3 ? MEDAL[i] : i + 1;
        return `<div class="or-standing ${p.id === room.id ? "me" : ""}"><span class="place">${medal}</span><span>${esc(p.name)}${p.id === room.id ? " (you)" : ""}${done && !over ? " ✓" : ""}</span>${small ? "" : `<span class="bar"><i style="width:${pos / o.goal * 100}%"></i></span>`}<span class="stop">${p.points || 0} pts</span></div>`;
      }).join("")}</div>`;
      return `<div class="or-standings ${small ? "small" : ""}">${list.map((p, i) => {
        const a = doneOrder.indexOf(p.id);
        const pos = Math.min(o.goal, p.pos || 0);
        return `<div class="or-standing ${p.id === room.id ? "me" : ""}"><span class="place">${a >= 0 && a < 3 ? MEDAL[a] : i + 1}</span><span>${esc(p.name)}${p.id === room.id ? " (you)" : ""}</span>${small ? "" : `<span class="bar"><i style="width:${pos / o.goal * 100}%"></i></span>`}<span class="stop">${a >= 0 ? o.arrivedIcon : pos + "/" + o.goal}</span></div>`;
      }).join("")}</div>`;
    }
    function boardRender() {
      const b = $("orBoard");
      if (b && role === "teacher") b.innerHTML = `<h2>${over ? (o.scoreMode ? "🏁 Game over!" : "🏁 Race over!") : racing ? (o.scoreMode ? "Game on!" : "Race on!") : "Get ready…"}</h2>${standingsHTML(false)}`;
    }
    function panel() {
      if (!room) return;
      const m = maker(), n = racers().length;
      $("orSideInfo").textContent = `${n} ${o.scoreMode ? "player" : "racer"}${n === 1 ? "" : "s"}${m && !isMaker() ? " · room of " + m.name : ""}`;
      $("orButtons").innerHTML = (isMaker() ? (racing ? `<button class="btn ghost" id="orEnd" type="button">End ${N}</button>` : `<button class="btn primary" id="orNew" type="button">New ${N}</button>`) : "")
        + '<button class="btn ghost" id="orLeaveSide" type="button">Leave room</button>';
      const e = $("orEnd"); if (e) e.onclick = () => { if (confirm(`End the ${N} now for everyone?`)) room.send("end", { raceId }); };
      const nw = $("orNew"); if (nw) nw.onclick = hostStart;
      $("orLeaveSide").onclick = leave;
    }

    function checkEnd() {
      if (!racing) return;
      const need = o.scoreMode ? racing_().length : Math.max(1, Math.min(3, racing_().length - 1));
      if (doneOrder.length >= need) end();
    }
    function end() {
      if (over || !raceId) return;
      over = true; racing = false;
      const place = o.scoreMode ? standings().findIndex((p) => p.id === room.id) : doneOrder.indexOf(room.id);
      if (role !== "teacher") {
        const extra = place === 0 ? ["1st place", 50] : place === 1 ? ["2nd place", 30] : place === 2 ? ["3rd place", 20] : ["Taking part", 10];
        myResult = o.onEnd ? o.onEnd({ place, arrived: o.scoreMode ? doneOrder.includes(room.id) : place >= 0, extra }) : null;
        Cove.sound.play(place === 0 ? "win" : "good");
      } else { if (o.onEnd) o.onEnd({ place: -1, arrived: false, watching: true }); Cove.sound.play("win"); }
      panel(); boardRender();
      showResult();
    }
    function showResult() { resultRender(); $("orResult").classList.add("open"); }
    function resultRender() {
      if (!room) return;
      const place = o.scoreMode && over ? standings().findIndex((p) => p.id === room.id) : doneOrder.indexOf(room.id), m = maker();
      const me = room.players.find((p) => p.id === room.id) || {};
      if (o.scoreMode && role !== "teacher") {
        if (!over) { $("orResultTitle").textContent = "You've finished! ✓"; $("orResultText").textContent = `You scored ${me.points || 0} points. Waiting for the others to finish…`; }
        else {
          $("orResultTitle").textContent = place === 0 ? "You won! 🥇" : place > 0 ? `You came ${ordinal(place)}! ${MEDAL[place] || ""}` : "Game over!";
          $("orResultText").textContent = place === 0 ? "Top score. Fantastic!" : "Great playing! Every game makes you stronger.";
        }
      } else if (role === "teacher") { $("orResultTitle").textContent = over ? (o.scoreMode ? "🏁 Game over!" : "🏁 Race over!") : (o.scoreMode ? "Results" : "Race results"); $("orResultText").textContent = "Well done, everyone!"; }
      else if (!over) {
        $("orResultTitle").textContent = `You reached ${o.goalWord}! ${place >= 0 && place < 3 ? MEDAL[place] : ""}`;
        $("orResultText").textContent = place >= 0 ? `You arrived ${ordinal(place)}. Waiting for the others…` : "Waiting for the others…";
      } else {
        $("orResultTitle").textContent = place === 0 ? "You won the race! 🥇" : place > 0 ? `You came ${ordinal(place)}! ${MEDAL[place] || ""}` : "Race over!";
        $("orResultText").textContent = place === 0 ? "Fantastic racing!" : place > 0 ? "Great racing!" : `You got to ${Math.min(o.goal, me.pos || 0)} of ${o.goal}. Good effort, you'll be faster next time!`;
      }
      $("orResultBody").innerHTML = standingsHTML(false) + (myResult ? Cove.breakdownHTML(myResult) : "")
        + (over && !isMaker() ? `<p class="note">Waiting for ${m ? esc(m.name) : "the room maker"} to start another ${N}…</p>` : "");
      $("orAgain").hidden = !(over && isMaker());
    }

    function leave() {
      if (room) room.leave();
      room = null; role = null; raceId = 0; racing = false; over = false;
      document.body.classList.remove("or-on", "or-watch");
      $("orPanel").hidden = true; const b = $("orBoard"); if (b) b.hidden = true;
      ["orBox", "orResult"].forEach((id) => $(id).classList.remove("open"));
      if (o.onLeave) o.onLeave();
      const w = $("welcome"); if (w) w.classList.add("open");
    }
    $("orLeave").addEventListener("click", leave);
    $("orResultLeave").addEventListener("click", leave);
    global.addEventListener("pagehide", () => { if (room) room.leave(); });

    return {
      open, progress, arrived, leave,
      showResult: () => showResult(),
      get active() { return !!room && (racing || over); },
      get racing() { return racing; },
      get over() { return over; },
      get watching() { return role === "teacher"; },
      get id() { return room && room.id; },
      standingsHTML,
    };
  };
})(typeof window !== "undefined" ? window : globalThis);
