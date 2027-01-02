(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const clientConfig = global.COVE_SUPABASE;

  let supabase = null;
  const REMEMBER_KEY = "cove-remember-me";

  function isRemembered() { return localStorage.getItem(REMEMBER_KEY) !== "false"; }

  const sessionStorageAdapter = {
    getItem(key) { return isRemembered() ? localStorage.getItem(key) : sessionStorage.getItem(key); },
    setItem(key, value) { if (isRemembered()) localStorage.setItem(key, value); else sessionStorage.setItem(key, value); },
    removeItem(key) { localStorage.removeItem(key); sessionStorage.removeItem(key); }
  };

  if (global.supabase && clientConfig) {
    supabase = global.supabase.createClient(clientConfig.url, clientConfig.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: sessionStorageAdapter }
    });
  }

  // isTeacher = Dr. Sapna (table "teachers"). isTutor = a tutor (update 24): sees only students whose family said yes, and has no teacher rights.
  // isStaff = one of them: every level, no passport, no points. Use isTeacher only for what is really just for Dr. Sapna.
  const state = { user: null, profile: null, ready: false, isTeacher: false, isTutor: false, get isStaff() { return !!(this.isTeacher || this.isTutor); } };

  // Where the site's root folder is (works from games/x/, lessons/ and the root)
  const ROOT = (function () {
    const script = global.document && global.document.currentScript;
    try { return script ? new URL("../", script.src).href : ""; } catch (e) { return ""; }
  })();

  // A tiny copy of the profile (nickname, avatar, level) so pages can show the
  // student straight away, before Supabase answers. Cleared on log out.
  const CACHE_KEY = "cove-profile-cache";
  function readCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (e) { return null; } }
  function writeCache(profile) {
    if (profile) localStorage.setItem(CACHE_KEY, JSON.stringify({ nickname: profile.nickname, avatar: profile.avatar || {}, level: profile.level, last_place: profile.last_place || null, teacher: !!state.isTeacher, tutor: !!state.isTutor, access: state.access }));
    else localStorage.removeItem(CACHE_KEY);
  }
  // Teachers (update 6): every level everywhere, no passport, not on the leaderboards
  state.isTeacher = !!(readCache() || {}).teacher;
  state.isTutor = !!(readCache() || {}).tutor;
  // What this account may open (update 19): member = all lessons and games, feedback = gets Dr. Sapna's corrections.
  // Before update 19 is run, every account is "my student": everything open, with feedback.
  const MY_STUDENT = { member: true, feedback: true, plan: "student", until: null };
  state.access = (readCache() || {}).access || MY_STUDENT;

  // Tell the page that the login state changed: window.addEventListener("cove-auth", ...)
  // Hide level buttons above the student's profile level (map, games, online rooms, lessons).
  // The leaderboard keeps every level: its buttons sit inside [data-all-levels].
  function limitLevels() {
    if (!global.document || !document.head) return;
    const order = ["A2", "B1", "B2", "C1", "C2"];
    const p = state.profile || (state.ready && !state.user ? null : readCache());
    const max = p && !state.isStaff && p.level;
    const above = max ? order.slice(order.indexOf(max) + 1) : [];
    let tag = document.getElementById("coveLevelLimit");
    if (!tag) { tag = document.createElement("style"); tag.id = "coveLevelLimit"; document.head.appendChild(tag); }
    tag.textContent = above.map((l) => ["data-level", "data-olevel", "data-orlevel"].map((a) => `[${a}="${l}"]:not([data-all-levels] *)`).join(",")).join(",") + (above.length ? "{display:none!important}" : "");
    if (max && order.indexOf(localStorage.getItem("cove-level")) > order.indexOf(max)) localStorage.setItem("cove-level", max);
  }
  limitLevels();

  function announce() {
    state.ready = true;
    limitLevels();
    if (global.dispatchEvent && global.CustomEvent) global.dispatchEvent(new CustomEvent("cove-auth", { detail: state }));
  }

  async function withTimeout(promise, ms = 12000) {
    let timer;
    return Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("The login request timed out. Please try again.")), ms); })
    ]).finally(() => clearTimeout(timer));
  }

  // Load the logged-in student and their profile. Only ONE check runs at a time:
  // every caller shares it, so checks never block each other.
  let refreshing = null;
  function refresh() {
    if (!supabase) { announce(); return Promise.resolve(state); }
    if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null; });
    return refreshing;
  }

  async function doRefresh() {
    let session = null;
    try {
      const result = await withTimeout(supabase.auth.getSession(), 10000);
      session = result.data && result.data.session;
      state.checked = true;
    } catch (error) {
      // A slow network is not the same as being logged out: keep what we had.
      announce();
      return state;
    }
    const user = session ? session.user : null;
    state.user = user;
    // New accounts start with a first password from Dr. Sapna: the student must
    // choose their own before playing. Also after a "Forgot my password" email link.
    state.mustSetPassword = !!user && (!(user.user_metadata && user.user_metadata.password_set) || sessionStorage.getItem("cove-recovery") === "1");
    if (!user) {
      state.profile = null;
      writeCache(null);
      announce();
      return state;
    }
    try {
      const result = await withTimeout(supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(), 10000);
      if (!result.error) { state.profile = result.data || null; writeCache(state.profile); }
    } catch (error) { /* keep the cached profile */ }
    // Is this a teacher (table "teachers", update 6)? What may this account open (update 19)?
    // Both questions go out together, so the page doesn't wait twice. No answer = keep what we had.
    const ask = (name) => withTimeout(supabase.rpc(name), 8000).then((r) => r, () => null);
    const [teacher, access] = await Promise.all([ask("is_teacher"), ask("my_access")]);
    if (teacher) state.isTeacher = !teacher.error && teacher.data === true;
    if (access && !access.error && access.data && "member" in access.data) state.access = access.data;
    else if (access && access.error && /my_access|schema cache/i.test(access.error.message || "")) state.access = MY_STUDENT;   // update 19 isn't there yet
    state.isTutor = !state.isTeacher && !!state.access.is_tutor;
    // USA, 12 or younger (update 20): the account waits until Dr. Sapna has confirmed the parent's permission.
    // Nobody stays logged in and nothing is saved (the database refuses it too). The free games and lessons work without a login.
    if (state.access.waiting && !state.isTeacher) {
      Object.assign(state, { waiting: true, user: null, profile: null, mustSetPassword: false, access: MY_STUDENT });
      writeCache(null);
      try { await withTimeout(supabase.auth.signOut({ scope: "local" }), 8000); } catch (error) { /* the page shows the message anyway */ }
      announce();
      return state;
    }
    writeCache(state.profile);
    state.teachLevels = (user.user_metadata && user.user_metadata.teach_levels) || ["A2", "B1", "B2", "C1", "C2"];
    try { await loadPassportStamps(); } catch (error) { /* stamps stay as they were on this device */ }
    try { await loadActivities(); } catch (error) { /* activity ticks stay as they were on this device */ }
    announce();
    if (state.profile) {
      const now = { last_active_at: new Date().toISOString() }, city = cityHere(), save = (row) => supabase.from("profiles").update(row).eq("id", user.id);
      save(city ? { ...now, last_place: city } : now).then((r) => {
        if (!city) return;
        if (r && r.error) save(now).then(() => {}, () => {});   // before update 22 there is no last_place: save only the time, as before
        else if (state.profile) { state.profile.last_place = city; writeCache(state.profile); }
      }, () => {});
    }
    return state;
  }

  // The map shows players in the city where they last played (update 22): the city of this lesson, or the home of the game's Cove friend.
  // It's a city in the game, never where somebody really is. null = this page has no city (profile, passport, map…).
  const GAME_CITY = { "tide-pools": "jamaica", "sandcastle-rescue": "cove", "lighthouse-mystery": "novascotia", "sound-stage": "seoul", "splash-dash": "singapore", "deli-dash": "newyork", "colour-change": "malta" };
  function cityHere() {
    const path = global.location.pathname, game = (path.match(/\/games\/([\w-]+)\//) || [])[1], d = new Date();
    if (game === "city-race") return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 86400000) % 2 ? "newyork" : "london";   // where Sadie is today, as on the map
    if (game) return GAME_CITY[game] || null;
    const id = /\/(lessons\/|stage(\.html)?$)/.test(path) ? new URLSearchParams(global.location.search).get("place") : null;
    return id && /^[a-z]{2,20}$/.test(id) ? id : null;
  }

  async function signIn(email, password, remember = true) {
    localStorage.setItem(REMEMBER_KEY, remember ? "true" : "false");
    if (!supabase) throw new Error("Supabase is not loaded.");
    const { data, error } = await withTimeout(supabase.auth.signInWithPassword({ email: email.trim(), password }), 12000);
    if (error) throw error;
    state.user = data.user;
    state.waiting = false;
    await refresh();
    if (state.waiting) throw Object.assign(new Error("⏳ Almost ready! Dr. Sapna still has to open this account. She'll write to your parent or guardian. Until then, you can play all the free games and lessons without logging in."), { waiting: true });
    return data;
  }

  async function signOut() {
    state.user = null;
    state.profile = null;
    state.isTeacher = state.isTutor = false;
    state.access = MY_STUDENT;
    writeCache(null);
    localStorage.removeItem("cove-passport"); // the next student on this device starts with an empty passport
    localStorage.removeItem("cove-activities");
    localStorage.removeItem("cove-vocab");
    if (supabase) { try { await supabase.auth.signOut(); } catch (e) { /* still logged out on this device */ } }
    announce();
  }

  // The student's avatar as a picture (custom animal or a Cove character)
  function loadScript(src) {
    return new Promise((resolve) => {
      const tag = document.createElement("script");
      tag.src = src; tag.onload = resolve; tag.onerror = resolve;
      document.head.appendChild(tag);
    });
  }
  async function avatarReady() {
    if (!Cove.AvatarMaker) await loadScript(ROOT + "shared/avatar-maker.js");
    if (!Cove.chars) await loadScript(ROOT + "shared/characters.js");
  }
  const DEFAULT_FACE = '<svg viewBox="0 0 200 180"><circle cx="100" cy="90" r="70" fill="#A8E3F2"/><circle cx="100" cy="82" r="44" fill="#FFFDF8"/><circle cx="82" cy="78" r="6" fill="#075384"/><circle cx="118" cy="78" r="6" fill="#075384"/><path d="M82 100q18 14 36 0" fill="none" stroke="#075384" stroke-width="5"/></svg>';
  function avatarHTML(avatar) {
    if (avatar && avatar.custom && Cove.AvatarMaker) return Cove.AvatarMaker.draw(avatar.custom);
    if (avatar && avatar.character && Cove.chars && Cove.chars[avatar.character]) return Cove.chars[avatar.character]();
    return DEFAULT_FACE;
  }

  // Avatar (opens My Profile) + Log out, added to the header of every page.
  // The map page (index.html) has its own buttons, and the profile page has its own Log out.
  // A "Privacy" link in the footer of every page
  function addPrivacyLink() {
    const foot = document.querySelector(".cove-footer, .site-footer");
    if (!foot || foot.querySelector('a[href$="privacy.html"]') || /\/privacy\.html$/.test(location.pathname)) return;
    foot.insertAdjacentHTML("beforeend", ' · <a href="' + ROOT + 'privacy.html" style="color:inherit">Privacy</a>');
  }
  // The avatar button opens a small menu: My profile + My work (teachers: My profile + Teacher page)
  function closeAccountMenu() {
    const m = document.getElementById("coveMenu");
    if (!m) return;
    m.remove();
    document.querySelectorAll('[aria-haspopup="menu"][aria-expanded="true"]').forEach((b) => b.setAttribute("aria-expanded", "false"));
  }
  function openAccountMenu(anchor) {
    if (document.getElementById("coveMenu")) { closeAccountMenu(); return; }
    if (!document.getElementById("coveMenuStyle")) {
      const css = document.createElement("style");
      css.id = "coveMenuStyle";
      css.textContent = ".cove-menu{position:fixed;z-index:9999;min-width:190px;padding:6px;border-radius:16px;background:#fff;border:2px solid var(--cove-foam,#A8E3F2);box-shadow:0 12px 30px rgba(7,83,132,.22);font-family:inherit}" +
        ".cove-menu a{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:11px;color:var(--deep-sea,#075384);font-weight:900;font-size:15px;text-decoration:none;white-space:nowrap}" +
        ".cove-menu a:hover,.cove-menu a:focus-visible{background:#EAF8FC;outline:none}.cove-menu a[aria-current=page]{background:#F4FBFD;color:#5b7c91}" +
        ".cove-caret{font-size:11px;margin-left:-2px;opacity:.7}";
      document.head.appendChild(css);
    }
    const items = [["👤", "My profile", "profile.html"]];
    if (state.isStaff) items.push(["🧑‍🏫", state.isTutor ? "Tutor page" : "Teacher page", "teacher.html"]);
    else items.push(["📬", "My work", "my-writing.html"]);
    items.push(["📒", state.isStaff ? "Vocabulary" : "My vocabulary", "notebook.html"]);
    items.push(["🎟️", "The Cove Cinema", "cinema.html"]);
    items.push(["🎭", "The Cove Stage", "stage.html"]);
    items.push(["🌍", "Meet Other Players", "players.html"]);
    const here = location.pathname.replace(/^.*\//, "") || "index.html";
    const m = document.createElement("div");
    m.className = "cove-menu"; m.id = "coveMenu"; m.setAttribute("role", "menu");
    m.innerHTML = items.map(([icon, text, href]) => '<a role="menuitem" href="' + ROOT + href + '"' + (here === href ? ' aria-current="page"' : "") + '><span aria-hidden="true">' + icon + "</span>" + text + "</a>").join("");
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect(), w = document.documentElement.clientWidth;
    m.style.top = Math.round(r.bottom + 6) + "px";
    m.style.left = Math.round(Math.max(8, Math.min(r.left, w - m.offsetWidth - 8))) + "px";
    anchor.setAttribute("aria-expanded", "true");
    m.querySelector("a").focus({ preventScroll: true });
    setTimeout(() => {
      const away = (e) => { if (!m.contains(e.target) && !anchor.contains(e.target)) done(); };
      const key = (e) => {
        if (e.key === "Escape") { done(); anchor.focus(); }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          const links = [...m.querySelectorAll("a")], i = links.indexOf(document.activeElement);
          links[(i + (e.key === "ArrowDown" ? 1 : links.length - 1)) % links.length].focus(); e.preventDefault();
        }
      };
      function done() {
        document.removeEventListener("click", away, true); document.removeEventListener("keydown", key, true);
        window.removeEventListener("resize", done); window.removeEventListener("scroll", done, true);
        closeAccountMenu();
      }
      document.addEventListener("click", away, true); document.addEventListener("keydown", key, true);
      window.addEventListener("resize", done); window.addEventListener("scroll", done, true);
    }, 0);
  }

  function mountHeader() {
    const actions = document.querySelector(".cove-header .cove-actions");
    if (!actions || document.getElementById("loginButton") || document.getElementById("coveAccount")) return;
    if (!document.getElementById("coveAccountStyle")) {
      const css = document.createElement("style");
      css.id = "coveAccountStyle";
      css.textContent = ".cove-account{display:flex;align-items:center;gap:8px}.cove-account .me{display:inline-flex;align-items:center;gap:8px;text-decoration:none}" +
        ".cove-account .me-face{width:34px;height:34px;flex:0 0 34px;border-radius:50%;overflow:hidden;background:#EAF8FC;border:2px solid var(--cove-foam,#A8E3F2)}" +
        ".cove-account .me-face svg{width:120%;height:auto;margin:-8% 0 0 -10%;display:block}" +
        ".cove-account .pass-link{white-space:nowrap}" +
        ".cove-welcome-x{position:absolute;top:10px;right:10px;width:40px;height:40px;border:0;border-radius:50%;background:#EAF8FC;color:#075384;font:900 22px/1 inherit;cursor:pointer;display:grid;place-items:center;z-index:2}" +
        ".cove-welcome-x:hover{background:#A8E3F2}.cove-welcome-x:focus-visible{outline:3px solid #1BBBE2;outline-offset:2px}" +
        "@media(max-width:600px){.cove-account .me-name,.cove-account .out-word,.cove-account .pass-word{display:none}}";
      document.head.appendChild(css);
    }
    const box = document.createElement("div");
    box.className = "cove-account";
    box.id = "coveAccount";
    actions.insertBefore(box, actions.firstChild);
    const onProfilePage = !!document.getElementById("profileView");
    function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
    // Every page: a Map button and a Passport button in the top bar (unless the page has them already)
    const isPassportPage = /\/passport\.html$/.test(location.pathname);
    const hasMapLink = [...actions.querySelectorAll("a[href]")].some((a) => /(^|\/)index\.html$|\/$/.test(a.getAttribute("href")) && !/lessons\/index\.html/.test(a.getAttribute("href")) && /map/i.test(a.textContent));
    if (!hasMapLink) {
      const map = document.createElement("a");
      map.className = "btn"; map.href = ROOT + "index.html"; map.textContent = "Map";
      actions.appendChild(map);
    }
    const hasPassportLink = !!actions.querySelector('a[href$="passport.html"]') || isPassportPage;
    const passportLink = hasPassportLink ? "" : '<a class="btn ghost pass-link" href="' + ROOT + 'passport.html" title="My passport" aria-label="My passport">🛂<span class="pass-word"> Passport</span></a>';
    async function draw() {
      // Teachers don't collect stamps: they get the Teacher page (with the stamp gallery) instead
      const passportHTML = state.isStaff && state.user ? "" : passportLink;
      actions.querySelectorAll('a[href$="passport.html"]').forEach((a) => { a.hidden = !!(state.isStaff && state.user); });
      const profile = state.profile || (state.user ? readCache() : null);
      if (state.user || (!state.ready && readCache())) {
        const shown = profile || readCache() || {};
        await avatarReady();
        const role = state.isTutor ? "Tutor" : "Teacher", teacherHTML = state.isStaff && !/\/teacher\.html$/.test(location.pathname) ? '<a class="btn ghost pass-link" href="' + ROOT + 'teacher.html" title="' + role + ' page">🧑‍🏫<span class="pass-word"> ' + role + '</span></a>' : "";
        box.innerHTML = teacherHTML + passportHTML +
          '<button class="btn ghost me" type="button" title="My profile and my work" aria-haspopup="menu" aria-expanded="false">' +
          '<span class="me-face">' + avatarHTML(shown.avatar) + '</span><span class="me-name">' + esc(shown.nickname || "My profile") + '</span><span class="cove-caret" aria-hidden="true">▾</span></button>' +
          (onProfilePage ? "" : '<button class="btn ghost" type="button" data-logout><span class="out-word">Log out</span><span aria-hidden="true" class="out-icon"> ⎋</span></button>');
        const me = box.querySelector(".me");
        me.onclick = (e) => { e.stopPropagation(); openAccountMenu(me); };
        const out = box.querySelector("[data-logout]");
        if (out) out.onclick = async () => { out.disabled = true; await signOut(); };
      } else if (state.ready && !onProfilePage) {
        box.innerHTML = passportHTML + '<a class="btn ghost" href="' + ROOT + 'profile.html">Log in</a>';
      } else {
        box.innerHTML = passportHTML;
      }
    }
    global.addEventListener("cove-auth", draw);
    draw();
  }

  async function saveProfile(profile) {
    if (!supabase || !state.user) throw new Error("Please log in first.");
    const row = {
      id: state.user.id,
      first_name: profile.first_name || null,
      surname_initial: profile.surname_initial || null,
      nickname: profile.nickname,
      level: profile.level,
      nationality: profile.nationality || [],
      languages: profile.languages || [],
      favourite_animal: profile.favourite_animal || null,
      dream_job: profile.dream_job || null,
      favourite_food: profile.favourite_food || null,
      hobbies: profile.hobbies || null,
      dream_place: profile.dream_place || null,
      avatar: profile.avatar || {},
      last_active_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    // Birthday: month + year (update 14). Students only; before update 14 the columns don't exist (see below).
    if ("birth_year" in profile) Object.assign(row, { birth_year: profile.birth_year || null, birth_month: profile.birth_month || null });
    // Where they live: 'ES' | 'CA' | 'US' | 'other' (updates 18 + 20). Before update 18 the column doesn't exist (see below).
    if ("lives_in" in profile) row.lives_in = profile.lives_in || null;
    // Players' directory (update 11). Before update 11 is run these columns don't exist: save without them.
    if ("blurb" in profile) Object.assign(row, { blurb: profile.blurb || null, in_directory: !!profile.in_directory, directory_fields: profile.directory_fields || [] });
    let { data, error } = await supabase.from("profiles").upsert(row).select().single();
    if (error && "lives_in" in row && /lives_in/i.test(error.message || "")) {
      delete row.lives_in;
      ({ data, error } = await supabase.from("profiles").upsert(row).select().single());
    }
    if (error && "birth_year" in row && /birth_/i.test(error.message || "")) {
      delete row.birth_year; delete row.birth_month;
      ({ data, error } = await supabase.from("profiles").upsert(row).select().single());
    }
    if (error && "blurb" in row && /blurb|in_directory|directory_fields|column/i.test(error.message || "")) {
      delete row.blurb; delete row.in_directory; delete row.directory_fields;
      ({ data, error } = await supabase.from("profiles").upsert(row).select().single());
      if (!error) state.directoryMissing = true;
    }
    if (error) throw error;
    state.profile = data;
    writeCache(data);
    announce();
    return data;
  }

  // Teachers: which levels they teach (saved with their login, used by the Teacher page filters)
  async function setTeachLevels(levels) {
    if (!supabase || !state.user) throw new Error("Please log in first.");
    const { error } = await supabase.auth.updateUser({ data: { teach_levels: levels } });
    if (error) throw error;
    state.teachLevels = levels;
    return true;
  }

  async function saveStamp(placeId, level, pct, date) {
    if (!supabase || !state.user || pct < 80) return false;
    const row = { user_id: state.user.id, place_id: placeId, level, pct, earned_on: date || Cove.localDate() };
    const { error } = await supabase.from("passport_stamps").upsert(row, { onConflict: "user_id,place_id,level" });
    if (error) throw error;
    return true;
  }

  async function saveGameProgress(gameId, level, score) {
    if (!supabase || !state.user) return;
    const { data: old } = await supabase
      .from("game_progress")
      .select("*")
      .eq("user_id", state.user.id)
      .eq("game_id", gameId)
      .eq("level", level)
      .maybeSingle();
    const today = Cove.localDate();
    const sameDay = old && old.rounds_today_date === today;
    const row = {
      user_id: state.user.id,
      game_id: gameId,
      level,
      best_score: Math.max(old ? old.best_score : 0, score),
      total_score: (old ? old.total_score : 0) + score,
      rounds: (old ? old.rounds : 0) + 1,
      rounds_today: sameDay ? (old.rounds_today + 1) : 1,
      rounds_today_date: today,
      last_played_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    await supabase.from("game_progress").upsert(row, { onConflict: "user_id,game_id,level" });
  }

  async function saveLeaderboard(level, points) {
    if (!supabase || !state.user || !points || state.isStaff) return; // teachers stay off the leaderboards
    const d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const week = Cove.localDate(d);
    const { data: old } = await supabase
      .from("leaderboard_scores")
      .select("*")
      .eq("user_id", state.user.id)
      .eq("level", level)
      .maybeSingle();
    const sameWeek = old && old.week_start === week;
    const row = {
      user_id: state.user.id,
      level,
      week_start: week,
      weekly_points: (sameWeek ? old.weekly_points : 0) + points,
      all_time_points: (old ? old.all_time_points : 0) + points,
      updated_at: new Date().toISOString()
    };
    await supabase.from("leaderboard_scores").upsert(row, { onConflict: "user_id,level" });
  }

  // "Meet Other Players": teachers first, then students who chose to be listed (update 11)
  async function getDirectory() {
    if (!supabase || !state.user) return { rows: [], missing: false };
    const { data, error } = await supabase.rpc("cove_directory");
    if (error) return { rows: [], missing: /cove_directory|function|schema cache/i.test(error.message || ""), error };
    return { rows: data || [], missing: false };
  }

  async function getLeaderboard(level, period = "week", limit = 20) {
    if (!supabase || !state.user) return []; // leaderboards are for logged-in students only
    let query = supabase.from("leaderboard_scores").select("user_id,weekly_points,all_time_points,week_start").eq("level", level);
    if (period === "week") {
      const d = new Date(); d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      query = query.eq("week_start", Cove.localDate(d));
    }
    query = query.order(period === "week" ? "weekly_points" : "all_time_points", { ascending: false }).limit(limit);
    const { data: scores, error } = await query;
    if (error || !scores?.length) return [];
    const ids = scores.map((row) => row.user_id);
    const { data: profiles } = await supabase.from("public_profiles").select("id,nickname,avatar").in("id", ids);
    const publicById = new Map((profiles || []).map((profile) => [profile.id, profile]));
    return scores.map((row) => {
      const profile = publicById.get(row.user_id);
      return { userId: row.user_id, nickname: profile?.nickname || "Explorer", avatar: profile?.avatar || {}, points: period === "week" ? (row.weekly_points || 0) : (row.all_time_points || 0) };
    }).filter((row) => row.points > 0);
  }

  async function loadPassportStamps() {
    if (!supabase || !state.user) return;
    const { data, error } = await supabase
      .from("passport_stamps")
      .select("place_id,level,pct,earned_on")
      .eq("user_id", state.user.id);
    if (error || !data) return;
    let passport = {};
    data.forEach((stamp) => {
      passport[stamp.place_id] = passport[stamp.place_id] || {};
      passport[stamp.place_id][stamp.level] = {
        pct: stamp.pct || 0,
        date: stamp.earned_on
      };
    });
    localStorage.setItem("cove-passport", JSON.stringify(passport));
  }

  // Finished activities (Listen & read, Grammar, Writing) per place and level: the stamp needs all of them
  async function saveActivity(placeId, level, activity, pct) {
    if (!supabase || !state.user) return false;
    const row = { user_id: state.user.id, place_id: placeId, level, activity, pct: Math.max(0, Math.min(100, Math.round(pct || 0))), done_on: Cove.localDate() };
    const { error } = await withTimeout(supabase.from("activity_progress").upsert(row, { onConflict: "user_id,place_id,level,activity" }), 12000);
    if (error) throw error;
    return true;
  }
  async function loadActivities() {
    if (!supabase || !state.user) return;
    const { data, error } = await withTimeout(supabase.from("activity_progress").select("place_id,level,activity,pct,done_on").eq("user_id", state.user.id), 10000);
    if (error || !data) return;   // e.g. migration 003 not run yet: keep this device's copy
    const acts = {};
    data.forEach((r) => {
      acts[r.place_id] = acts[r.place_id] || {};
      acts[r.place_id][r.level] = acts[r.place_id][r.level] || {};
      acts[r.place_id][r.level][r.activity] = { pct: r.pct || 0, date: r.done_on };
    });
    localStorage.setItem("cove-activities", JSON.stringify(acts));
  }

  // Save a finished piece of writing to the student's account (Dr. Sapna reads it in Supabase)
  async function saveWriting({ place, level, text, word_count, notes }) {
    if (!supabase || !state.user) throw new Error("Please log in first.");
    const { error } = await withTimeout(supabase.from("writing_submissions").insert({ user_id: state.user.id, place_id: place, level, text, word_count, notes }), 12000);
    if (error) throw error;
    return true;
  }

  // The student's own finished writing, newest first, with Dr. Sapna's feedback
  async function getMyWriting(limit = 200) {
    if (!supabase || !state.user) return [];
    // "*" = also the draft columns from update 7 (corrected_text, status, draft, first_id) once they exist
    const { data, error } = await withTimeout(supabase.from("writing_submissions")
      .select("*")
      .eq("user_id", state.user.id).order("created_at", { ascending: false }).limit(limit), 12000);
    if (error) throw error;
    return data || [];
  }

  // Draft 2, 3… after the teacher sent a piece back, or the final copy after "Final draft" (update 7)
  async function saveWritingDraft({ first, text, word_count, draft, final }) {
    if (!supabase || !state.user) throw new Error("Please log in first.");
    const row = { user_id: state.user.id, place_id: first.place_id, level: first.level, text, word_count, notes: Number((first.notes || {}).lesson) > 1 ? { lesson: Number(first.notes.lesson) } : {},
      first_id: first.id, draft, status: final ? "final" : "submitted" };
    const { error } = await withTimeout(supabase.from("writing_submissions").insert(row), 12000);
    if (error) throw error;
    return true;
  }

  // Story Swap (update 12): every action goes through a database function (see 012_story_swap.sql)
  async function story(name, args) {
    if (!supabase || !state.user) throw new Error("Please log in first.");
    const { data, error } = await withTimeout(supabase.rpc(name, args || {}), 12000);
    if (error) throw error;
    return data;
  }

  // Who corrects this student's writing: the tutor (update 24), Dr. Sapna, or nobody ("")
  function corrector() { const a = state.access || {}; return a.tutor || (a.feedback === false ? "" : "Dr. Sapna"); }
  const safe = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // The sentence next to every "Send" button for talks
  const talksPrivate = () => (state.access || {}).talks_tutor ? `Only you, ${safe(state.access.talks_tutor)} and Dr. Sapna can listen to it.` : "Only you and Dr. Sapna can listen to it.";
  // Who listens to this student's talks (update 26)? The tutor if the family said yes to talks, otherwise Dr. Sapna; "" = nobody
  function talkReader() { const a = state.access || {}; return a.talks_tutor || (a.feedback === false ? "" : "Dr. Sapna"); }
  // Tutor accounts (update 24): every action goes through a database function (see 024_tutor_accounts.sql)
  const tutorsMissing = (error) => /schema cache|does not exist|PGRST202/i.test((error && (error.code + " " + error.message)) || "");   // the update has not been run yet

  // Reward postcards (update 8): saved to the account so students can carry on from any device
  async function getMyPostcards() {
    if (!supabase || !state.user) return [];
    const { data, error } = await withTimeout(supabase.from("postcards").select("piece_id, svg, updated_at").eq("user_id", state.user.id), 12000);
    if (error) throw error;
    return data || [];
  }
  async function savePostcard({ piece_id, place_id, level, svg, time }) {
    if (!supabase || !state.user) return false;
    const { error } = await withTimeout(supabase.from("postcards").upsert({ user_id: state.user.id, piece_id, place_id, level, svg, updated_at: time || new Date().toISOString() }, { onConflict: "user_id,piece_id" }), 15000);
    if (error) throw error;
    return true;
  }

  // Vocabulary notebook (update 17): one row per student. missing = the update has not been run yet
  async function getVocab() {
    if (!supabase || !state.user) return { data: null };
    const { data, error } = await withTimeout(supabase.from("vocab_notebooks").select("data").eq("user_id", state.user.id).maybeSingle(), 10000);
    if (error) { if (/vocab_notebooks|schema cache|does not exist/i.test(error.message || "")) return { missing: true }; throw error; }
    return { data: data ? data.data : null };
  }
  async function saveVocab(data) {
    if (!supabase || !state.user) return false;
    const { error } = await withTimeout(supabase.from("vocab_notebooks").upsert({ user_id: state.user.id, data, updated_at: new Date().toISOString() }, { onConflict: "user_id" }), 12000);
    if (error) throw error;
    return true;
  }

  // Words that the teacher adds to students' notebooks (update 23). missing = the update has not been run yet
  const noAdded = (error) => /vocab_added|schema cache|does not exist/i.test(error.message || "");
  async function getAddedWords() {   // a student gets only their own; the teacher gets everybody's
    if (!supabase || !state.user) return { list: [] };
    let q = supabase.from("vocab_added").select("*");
    if (!state.isTeacher) q = q.eq("user_id", state.user.id);
    const { data, error } = await withTimeout(q.order("created_at", { ascending: false }).limit(1000), 10000);
    if (error) { if (noAdded(error)) return { missing: true, list: [] }; throw error; }
    return { list: data || [] };
  }
  async function addWords(rows) {
    const { error } = await withTimeout(supabase.from("vocab_added").insert(rows), 12000);
    if (error) throw error;
  }
  async function changeWords(ids, row) {
    const { error } = await withTimeout(supabase.from("vocab_added").update(row).in("id", ids), 12000);
    if (error) throw error;
  }
  async function removeWords(ids) {
    const { error } = await withTimeout(supabase.from("vocab_added").delete().in("id", ids), 12000);
    if (error) throw error;
  }
  // Teacher: the students, and the words that they have added themselves
  async function notebookStudents() {
    const [p, n] = await withTimeout(Promise.all([supabase.from("profiles").select("id, nickname, level"), supabase.from("vocab_notebooks").select("user_id, data")]), 12000);
    if (p.error) throw p.error;
    const own = new Map((n.data || []).map((r) => [r.user_id, (r.data && r.data.own) || {}]));
    return (p.data || []).filter((x) => x.id !== state.user.id).map((x) => ({ ...x, own: own.get(x.id) || {} })).sort((a, b) => String(a.nickname).localeCompare(String(b.nickname)));
  }

  // ---------- Speaking ----------
  // Permission form for speaking recordings (consent.html; tables in migrations 004 + 005).
  // Returns null (no form), or { approved, signed_at, signed_by, … }.
  async function getSpeakingConsent() {
    if (!supabase || !state.user) return null;
    const { data, error } = await withTimeout(supabase.from("speaking_consent").select("*").eq("user_id", state.user.id).maybeSingle(), 10000);
    if (error) throw error;
    return data || null;
  }
  async function hasSpeakingConsent() {
    try { const c = await getSpeakingConsent(); return !!(c && c.approved && c.recordings !== false); } catch (e) { return false; }
  }
  // The form has two parts since update 14: recordings (true/false) and story_share ('none' | 'students' | 'public').
  // Changing an answer sends the form back to Dr. Sapna (approved = false). Saying no to recordings deletes them.
  async function submitConsent({ signed_by, signer_name, relationship, signature, form_version, recordings, story_share }, change) {
    if (!supabase || !state.user) throw new Error("Please log in first.");
    const row = { user_id: state.user.id, approved: false, signed_by, signer_name, relationship, signature, form_version, signed_at: new Date().toISOString(), given_on: Cove.localDate() };
    if (recordings !== undefined) Object.assign(row, { recordings: !!recordings, story_share: story_share || "none" });
    if (change) delete row.user_id;   // nobody may change whose form it is: with it, the database refuses the whole row
    if (change && recordings === false) await deleteMyRecordings();
    const q = change ? supabase.from("speaking_consent").update(row).eq("user_id", state.user.id) : supabase.from("speaking_consent").insert(row);
    const { error } = await withTimeout(q, 12000);
    if (error) throw error;
    return true;
  }
  async function deleteMyRecordings() {
    const folder = state.user.id;
    const list = await withTimeout(supabase.storage.from("speaking").list(folder, { limit: 1000 }), 12000);
    const files = (list.data || []).map((f) => folder + "/" + f.name);
    if (files.length) { const r = await withTimeout(supabase.storage.from("speaking").remove(files), 20000); if (r.error) throw r.error; }
    const d1 = await withTimeout(supabase.from("speaking_submissions").delete().eq("user_id", state.user.id), 12000);
    if (d1.error) throw d1.error;
  }
  // From what age may a student give permission without a parent? (updates 18 + 20; the same rule is in the database: can_sign_alone)
  // Spain 14 · Canada 14 (Quebec's law; the federal privacy office says 13) · USA 14 (US law says 13, but The Teaching Cove is in Spain)
  // · another country 16 (EU countries choose 13 to 16)
  function signAge(p) {
    p = p || state.profile;
    if (p && !("lives_in" in p)) return 14;   // before update 18: 14 everywhere
    return p && ["ES", "CA", "US"].includes(p.lives_in) ? 14 : 16;
  }
  // Has the student reached this age? From the birth month + year (counted from the last day of that month). null = not known.
  function isAtLeast(p, years) {
    if (!p || !p.birth_year || !p.birth_month) return null;
    const t = new Date(); t.setHours(0, 0, 0, 0);
    return new Date(p.birth_year + years, p.birth_month, 0) <= t;
  }
  // true = old enough to give permission alone, false = needs a parent or guardian, null = birthday not known
  function canSignAlone(p) { p = p || state.profile; return isAtLeast(p, signAge(p)); }
  // USA, 12 or younger: other people may read what the student writes (Story Swap, Meet Other Players) only after a parent
  // has signed the permission form and Dr. Sapna has approved it. The database checks it too (update 20: needs_us_form).
  function usChild(p) { p = p || state.profile; return !!p && p.lives_in === "US" && isAtLeast(p, 13) === false; }
  async function needsUsForm() {
    if (state.isStaff || !usChild()) return false;
    const form = await getSpeakingConsent();
    return !(form && form.approved);
  }
  // Withdraw permission: delete the student's recordings (files + rows), then the form
  async function withdrawConsent() {
    if (!supabase || !state.user) throw new Error("Please log in first.");
    await deleteMyRecordings();
    const d2 = await withTimeout(supabase.from("speaking_consent").delete().eq("user_id", state.user.id), 12000);
    if (d2.error) throw d2.error;
    return true;
  }
  // May this student send a recording to Dr. Sapna? One rule for the Speaking lessons and The Cove Stage; the database checks the same (update 19).
  // { ok: true } or { ok: false, html }: one friendly line with the next step. counts = what the talk is good for anyway; back = page to come back to after the form.
  async function sendStatus({ counts, back }) {
    const no = (html, why) => ({ ok: false, html, why, form }), form = `${/\/lessons\//.test(global.location.pathname) ? "../" : ""}consent.html?back=${encodeURIComponent(back)}`;
    if (!state.user) return no("🔒 <b>Want feedback on your speaking?</b> Log in, and ask your teacher about sending recordings.", "login");
    if (!talkReader()) return no(`🎧 <b>Your talk stays on this device.</b> Listen to it once more: what went well, and what would you change? Then give the talk again. ${counts}`, "off");
    let c = null;
    try { c = await getSpeakingConsent(); } catch (e) { c = null; }
    if (!c) { const alone = canSignAlone(); return no(`📮 <b>Sending your talk to ${safe(talkReader())}</b> needs a permission form${alone ? ". You're old enough to sign it yourself" : " from a parent or guardian"}. ${counts}<div class="row" style="margin-top:8px"><a class="btn primary" href="${form}">${alone ? "📝 Open the form" : "👪 Get a parent"}</a></div>`, "form"); }
    if (c.recordings === false) return no(`📮 <b>Your permission form says no recordings</b>, so your talks stay on this device. ${canSignAlone() ? "You" : "A parent or guardian"} can change this on the <a href="${form}">permission form</a>. ${counts}`, "no");
    if (!c.approved) return no(`⏳ <b>Your permission form is waiting for Dr. Sapna.</b> Once she switches it on, you can send your talks. ${counts}`, "waiting");
    return { ok: true };
  }
  // Upload a recording into the student's own private folder, then save a row about it
  async function saveSpeaking({ place, level, blob, seconds, notes }) {
    if (!supabase || !state.user) throw new Error("Please log in first.");
    const type = String(blob.type || "audio/webm").split(";")[0];
    const ext = { "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/aac": "aac" }[type] || "webm";
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const path = `${state.user.id}/${place}-${level}-${stamp}.${ext}`;
    const up = await withTimeout(supabase.storage.from("speaking").upload(path, blob, { contentType: type, upsert: false }), 60000);
    if (up.error) throw up.error;
    const { error } = await withTimeout(supabase.from("speaking_submissions").insert({ user_id: state.user.id, place_id: place, level, audio_path: path, seconds: Math.round(seconds || 0), notes }), 12000);
    if (error) throw error;
    return true;
  }
  // The student's own sent recordings, newest first, with a short-lived link to play each one
  async function getMySpeaking(limit = 50) {
    if (!supabase || !state.user) return [];
    const { data, error } = await withTimeout(supabase.from("speaking_submissions")
      .select("*")
      .eq("user_id", state.user.id).order("created_at", { ascending: false }).limit(limit), 12000);
    if (error) throw error;
    const rows = data || [];
    if (rows.length) {
      try {
        const signed = await withTimeout(supabase.storage.from("speaking").createSignedUrls(rows.map((r) => r.audio_path), 3600), 12000);
        (signed.data || []).forEach((s, i) => { if (s && s.signedUrl) rows[i].url = s.signedUrl; });
      } catch (e) { /* the list still shows, without playback */ }
    }
    return rows;
  }

  // Save the student's own password (at least 8 characters, not the temporary one)
  async function setPassword(password) {
    if (!supabase || !state.user) throw new Error("Please log in first.");
    if (String(password).length < 8) throw new Error("Your password needs at least 8 characters.");
    if (/^cove-?1234$/i.test(password)) throw new Error("Please choose a new password, not the temporary one.");
    const { error } = await withTimeout(supabase.auth.updateUser({ password, data: { password_set: true } }), 12000);
    if (error) throw error;
    sessionStorage.removeItem("cove-recovery");
    await refresh();
    return true;
  }

  // ---------- Sign-up (update 19; join.html) ----------
  async function signupOpen() {
    if (!supabase) return false;
    try { const { data, error } = await withTimeout(supabase.from("site_switches").select("signup_open").maybeSingle(), 8000); return !error && !!(data && data.signup_open); } catch (e) { return false; }
  }
  // signup = the answers of the form; the database checks them again (age, who gives permission) and makes the profile
  async function signUp(email, password, signup) {
    if (!supabase) throw new Error("Supabase is not loaded.");
    const { data, error } = await withTimeout(supabase.auth.signUp({ email: email.trim(), password, options: { data: { signup, password_set: true }, emailRedirectTo: ROOT + "join.html?ok=1&lang=" + signup.language } }), 20000);
    if (error) throw error;
    const who = data && data.user;
    // An email that already has an account: Supabase answers with a user without "identities"
    return { ready: !!(data && data.session), exists: !!(who && !data.session && Array.isArray(who.identities) && !who.identities.length) };
  }
  // The line "No account yet? …" in the login boxes: only while sign-up is open
  async function offerJoin(line) {
    if (line && line.hidden && await signupOpen()) line.hidden = false;
  }
  async function resendSignup(email, language) {
    if (!supabase) throw new Error("Supabase is not loaded.");
    const { error } = await withTimeout(supabase.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: ROOT + "join.html?ok=1&lang=" + language } }), 20000);
    if (error) throw error;
    return true;
  }

  async function resetPassword(email) {
    if (!supabase) throw new Error("Supabase is not loaded.");
    const clean = email.trim();
    if (!clean) throw new Error("Enter your email address first.");
    const path = global.location.pathname.replace(/[^/]*$/, "profile.html");
    const redirectTo = global.location.origin + path;
    const { error } = await supabase.auth.resetPasswordForEmail(clean, { redirectTo });
    if (error) throw error;
    return true;
  }

  Cove.Auth = {
    supabase,
    state,
    refresh,
    signIn,
    signOut,
    openAccountMenu,
    saveProfile,
    getDirectory,
    setTeachLevels,
    saveStamp,
    loadPassportStamps,
    saveGameProgress,
    saveLeaderboard,
    getLeaderboard,
    resetPassword,
    setPassword,
    signupOpen,
    offerJoin,
    signUp,
    resendSignup,
    saveWriting,
    saveActivity,
    getMyWriting,
    saveWritingDraft,
    getMyPostcards,
    story, corrector, talkReader, talksPrivate, tutorsMissing,
    savePostcard,
    getVocab,
    saveVocab,
    getAddedWords, addWords, changeWords, removeWords, notebookStudents,
    hasSpeakingConsent,
    getSpeakingConsent, sendStatus,
    submitConsent,
    signAge,
    isAtLeast,
    canSignAlone,
    usChild,
    needsUsForm,
    withdrawConsent,
    saveSpeaking,
    getMySpeaking,
    avatarHTML,
    avatarReady,
    cachedProfile: readCache,
    root: ROOT
  };

  // ---------- Login required ----------
  // FREE without a login: the map, the profile page (to log in), the level test, the parent page, and London + New York
  // (Sadie's Big City Race and the London / New York lessons 1 and 2; Lesson 3 is for members in EVERY city: Dr. Sapna, Dec 24).
  // Everything else needs a student login (accounts made by Dr. Sapna).
  // To change what is free (e.g. for a paywall later), edit FREE here.
  const FREE = { places: ["london", "newyork"], lessons: 2, games: ["city-race", "deli-dash"] };
  Cove.FREE = FREE;
  const freeLesson = (n) => (parseInt(n, 10) || 1) <= FREE.lessons;   // the poems (New York, London) are lesson 9 (Cove.POEM in passport.js), so they're for members
  // Is this page free? Takes a full URL or a path relative to the site root
  // (e.g. "lessons/index.html?place=london").
  Cove.isFreePage = function (link) {
    const url = new URL(link, ROOT || global.location.href);
    const p = url.pathname;
    const game = (p.match(/\/games\/([^/]+)\//) || [])[1];
    if (game) return FREE.games.includes(game);
    if (/\/lessons\//.test(p)) return FREE.places.includes(url.searchParams.get("place") || "london") && freeLesson(url.searchParams.get("lesson"));
    return /(\/|\/index\.html|\/profile\.html|\/characters\.html|\/privacy\.html|\/consent\.html|\/level-test\.html|\/parents\.html|\/stories\.html|\/join\.html|\/videos\.html|\/my-tutor\.html)$/.test(p);
  };
  // ---------- Lesson and game files (the lock, Dec 25) ----------
  // Free files are always ordinary files of the website. The members' files are too, until the site moves to its own address:
  // the public copy that goes there is made without them and with LOCKED = true, and then they come from the database,
  // which only gives them to members (content_get, update 19). See .preview-tmp/tools/public-copy.py.
  const LOCKED = false;
  Cove.contentLocked = LOCKED;
  Cove.isFreeFile = function (path) {   // path from the site's root, e.g. "lessons/content/malta/grammar-b1-2.json"
    const l = path.match(/^lessons\/content\/([a-z]+)\/(?:(?:grammar|writing|speaking)-)?(?:a2|b1|b2|c1|c2)(?:-(\d))?\.json$/);
    if (l) return FREE.places.includes(l[1]) && freeLesson(l[2]);
    const g = path.match(/^games\/([a-z-]+)\/content\//);
    return g ? FREE.games.includes(g[1]) : true;
  };
  const contentError = (code) => Object.assign(new Error("content: " + code), { code });   // missing | members_only | not_open | offline
  let waiting = null;   // files asked for at the same moment travel together
  function fromDatabase(path) {
    return new Promise((ok, no) => {
      if (!waiting) { waiting = []; setTimeout(askDatabase, 10); }
      waiting.push({ path, ok, no });
    });
  }
  async function askDatabase() {
    const all = waiting; waiting = null;
    const paths = [...new Set(all.map((x) => x.path))];
    for (let i = 0; i < paths.length; i += 60) {
      const part = paths.slice(i, i + 60);
      let data = null, error = null;
      try { ({ data, error } = await withTimeout(supabase.rpc("content_get", { p_paths: part }), 15000)); } catch (e) { error = e; }
      if (error && refreshing) await refreshing;   // logged out, or only a bad connection?
      all.filter((x) => part.includes(x.path)).forEach((x) => {
        const r = !error && data && data[x.path];
        if (r && r.body) x.ok(JSON.parse(JSON.stringify(r.body)));
        else x.no(contentError(error ? (state.user ? "offline" : "members_only") : (r && r.no) || "missing"));
      });
    }
  }
  // A free account, or a pass that has ended: only the free files, and the lessons that the student finished during a pass
  function closedForMe(path) {
    const a = state.access, here = state.user || (!state.checked && readCache());   // before the login check has finished: who was here last time
    if (!here || state.isTeacher || !a || Cove.isFreeFile(path)) return false;
    if (a.member !== false && !(a.until && a.until < Cove.localDate())) return false;
    const l = path.match(/^lessons\/content\/([a-z]+)\/(?:(grammar|writing|speaking)-)?(a2|b1|b2|c1|c2)(?:-(\d))?\.json$/);
    if (!l || state.access.plan === "free") return true;
    let done = {};
    try { done = JSON.parse(localStorage.getItem("cove-activities")) || {}; } catch (e) { /* nothing finished here */ }
    return !(((done[l[1]] || {})[l[3].toUpperCase()] || {})[(l[2] || "read") + (l[4] ? "-" + l[4] : "")]);
  }
  Cove.loadContent = async function (path) {
    // A returning student is known from last time, so the lesson doesn't wait for the login check (slow phones).
    // Only somebody we don't know yet, or a lesson that looks closed, waits for the answer.
    if (refreshing && !Cove.isFreeFile(path) && (!(readCache() || {}).access || closedForMe(path))) await refreshing;
    if (closedForMe(path)) throw contentError("members_only");
    if (LOCKED && !Cove.isFreeFile(path)) {
      if (!supabase) throw contentError("offline");
      return fromDatabase(path);
    }
    let r;
    try { r = await fetch(ROOT + path); } catch (e) { throw contentError("offline"); }
    if (!r.ok) throw contentError("missing");
    return r.json();
  };
  // A friendly box for a page that could not load its file. other = the page's own text for all other problems (HTML)
  Cove.contentProblem = function (error, other) {
    const code = error && error.code, a = (href, text) => '<a href="' + ROOT + href + '" style="color:inherit;font-weight:900">' + text + "</a>";
    if (code === "members_only") return "🔒 <b>This one is for members.</b> Lessons 1 and 2 are free in " + a("lessons/index.html?place=london", "London") + " and " + a("lessons/index.html?place=newyork", "New York") + ", and so are " + a("games/city-race/index.html", "Sadie's Big City Race") + " and " + a("games/deli-dash/index.html", "Stella's Deli Dash") + ".";
    if (code === "not_open") return "🌊 <b>This lesson isn't open yet.</b> Come back soon!";
    if (code === "offline") return "We couldn't load this just now. Please check your internet and try again.";
    return other;
  };
  const pageIsOpen = global.location ? Cove.isFreePage(global.location.href) : true;
  const needsLogin = global.document && !pageIsOpen;
  Cove.Auth.needsLogin = !!needsLogin;
  function goToLogin() {
    const here = global.location.pathname + global.location.search;
    const next = here.startsWith(new URL(ROOT).pathname) ? here.slice(new URL(ROOT).pathname.length) : "";
    global.location.replace(ROOT + "index.html?login=1" + (next ? "&next=" + encodeURIComponent(next) : ""));
  }
  // Still on the temporary password? Go to the profile page to choose a new one.
  if (global.document) {
    global.addEventListener("cove-auth", () => {
      if (state.user && state.isStaff && /\/passport\.html$/.test(global.location.pathname)) { global.location.replace(ROOT + (state.isTutor ? "teacher.html" : "stamps.html")); return; }
      if (state.user && state.mustSetPassword && !/\/profile\.html$/.test(global.location.pathname)) {
        global.location.replace(ROOT + "profile.html");
        return;
      }
      // Birthday (update 14) and where they live (update 18) are required for students: ask once the columns exist
      const p = state.profile;
      if (state.user && p && !state.isStaff && (("birth_year" in p && !p.birth_year) || ("lives_in" in p && !p.lives_in)) && !/\/(profile|privacy|consent|my-tutor)\.html$/.test(global.location.pathname)) {
        global.location.replace(ROOT + "profile.html?birthday=1");
      }
    });
  }

  if (needsLogin) {
    // Hide the page until we know who is playing (only when no one was logged in last time)
    if (!readCache()) {
      const hide = document.createElement("style");
      hide.id = "coveGate";
      hide.textContent = "main,.cove-stage{visibility:hidden}";
      document.head.appendChild(hide);
    }
    global.addEventListener("cove-auth", () => {
      if (state.user) { const hide = document.getElementById("coveGate"); if (hide) hide.remove(); }
      else if (state.checked || !supabase) goToLogin();
    });
  }

  if (supabase) {
    // Never call Supabase from inside this callback (it can freeze the login).
    // Just note the event and check again a moment later.
    supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") sessionStorage.setItem("cove-recovery", "1");
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setTimeout(refresh, 0);
    });
    refresh();
  } else {
    setTimeout(announce, 0);
  }

  if (global.document) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { mountHeader(); addPrivacyLink(); });
    else { mountHeader(); addPrivacyLink(); }
    // Games: an ✕ on the start box (Play solo / Pass & Play) in case it was opened by mistake.
    // Before the first game it goes back to the previous page (or the map); after that it just closes the box.
    const addWelcomeClose = () => {
      const overlay = document.getElementById("welcome");
      const dialog = overlay && overlay.querySelector(".dialog");
      if (!dialog || dialog.querySelector(".cove-welcome-x")) return;
      let started = false;
      ["soloStart", "passStart"].forEach((id) => { const b = document.getElementById(id); if (b) b.addEventListener("click", () => { started = true; }); });
      if (getComputedStyle(dialog).position === "static") dialog.style.position = "relative";
      const x = document.createElement("button");
      x.type = "button"; x.className = "cove-welcome-x"; x.textContent = "✕";
      x.title = "Close"; x.setAttribute("aria-label", "Close and go back");
      x.onclick = () => {
        if (started) { overlay.classList.remove("open"); return; }
        const fromHere = document.referrer && document.referrer.indexOf(location.origin) === 0 && history.length > 1;
        if (fromHere) history.back(); else location.href = ROOT + "index.html";
      };
      dialog.insertBefore(x, dialog.firstChild);
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && overlay.classList.contains("open")) x.click(); });
    };
    // Every other pop-up box (results, between rounds, online results, the map's login box) gets an ✕ too.
    // Closing a game box leaves a small button at the bottom so it can be opened again (nobody gets stuck).
    const addCloseButtons = () => {
      document.querySelectorAll(".overlay > .dialog, .modal-backdrop > .modal").forEach((dialog) => {
        const overlay = dialog.parentElement;
        if (overlay.id === "welcome" || dialog.querySelector(".cove-welcome-x")) return;
        if (getComputedStyle(dialog).position === "static") dialog.style.position = "relative";
        const x = document.createElement("button");
        x.type = "button"; x.className = "cove-welcome-x"; x.textContent = "✕";
        x.title = "Close"; x.setAttribute("aria-label", "Close");
        x.onclick = () => {
          overlay.classList.remove("open");
          if (overlay.classList.contains("modal-backdrop") || overlay.hasAttribute("data-no-reopen")) return;
          const title = (dialog.querySelector("h1, h2") || {}).textContent || "";
          let pill = document.getElementById("coveReopen");
          if (!pill) {
            pill = document.createElement("button");
            pill.id = "coveReopen"; pill.type = "button";
            pill.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:70;padding:10px 18px;border:0;border-radius:999px;background:#075384;color:#fff;font:900 15px/1.2 inherit;box-shadow:0 8px 22px rgba(7,83,132,.3);cursor:pointer;max-width:90%";
            document.body.appendChild(pill);
          }
          pill.textContent = "↩ " + (title.trim() || "Open the box again");
          pill.onclick = () => { overlay.classList.add("open"); pill.remove(); };
          // If the game opens the box (or another one) again by itself, the button goes away
          const watch = new MutationObserver(() => { if (document.querySelector(".overlay.open")) { pill.remove(); watch.disconnect(); } });
          watch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
        };
        dialog.insertBefore(x, dialog.firstChild);
      });
    };
    const startCloseButtons = () => {
      addWelcomeClose(); addCloseButtons();
      // New boxes get their ✕, and so do boxes that a script fills again (cards, postcards, the card duel)
      new MutationObserver((list) => {
        if (list.some((m) => m.target === document.body || m.target.matches(".overlay, .modal-backdrop"))) addCloseButtons();
      }).observe(document.body, { childList: true, subtree: true });
      // Esc closes the open box (the start box has its own Esc rule above)
      document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        const open = [...document.querySelectorAll(".overlay.open, .modal-backdrop.open")].filter((o) => o.id !== "welcome").pop();
        const x = open && open.querySelector(".cove-welcome-x");
        if (x) x.click();
      });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startCloseButtons);
    else startCloseButtons();
  }
})(typeof window !== "undefined" ? window : globalThis);
