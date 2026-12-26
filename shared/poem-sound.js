/*
 * SOUND: the step of a guided poem that shows how a poem makes music (London, Dec 26, 2026; Dr. Sapna: "a guided activity
 * where you talk about rhythm and also rhyme and other non-rhyming effects"). Used by lessons/writing.html when the JSON has "sound":
 *
 *   intro
 *   rhythm { text, beat?, tap: [line…], same?: [line…], ask: question }   tap = find the strong syllables, same = lines with the same number of beats
 *   rhyme  { text, labels: [button…], pairs: [[word, word, number of the right button, note]…] }
 *   more   { title, text, order?: { lines, hint, note }, items: [question…] }          question = { q, options (the FIRST one is right), note }
 *   tools  [{ id, icon, name, hint, check, fixed? }]   the student's toolbox: fixed = for everybody, plus at least two of their own.
 *                                                     "check" becomes a line in the checklist at the end
 *   bank   ["rain · train · plane"…], bankTitle?       help while writing
 *
 * Notation of a line: *strong* syllables, a middle dot inside a word (um·*brel*·la), "/" = a rest.
 * Answers are never marks: a wrong answer shows how it works. Everything is kept in the student's work (work.sound, work.tools, work.toolChecks).
 * The drum is made in the browser (no files). The words of the rhyme test are read by the browser voice.
 * The texts of London's poems come from .preview-tmp/tools/poems/london.py.
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>").replace(/\n/g, "<br>");
  const OWN = 2;   // how many tools students choose themselves

  /* ---------- a line: words, syllables, beats ---------- */
  const words = (line) => line.trim().split(/\s+/).map((w) => (w === "/" ? null : w.split("·").map((s) => ({ text: s.replace(/\*/g, ""), strong: s.includes("*") }))));
  const strongs = (line) => words(line).flat().filter((s) => s && s.strong).length;
  // Strong syllables come on the beat, the weak ones are spread evenly in between
  function timing(line, beat) {
    const out = [], parts = words(line).reduce((all, w) => { if (w) all[all.length - 1].push(...w); else all.push([]); return all; }, [[]]);
    let from = 0;
    parts.forEach((part) => {
      let weak = [], at = null;
      const place = (start) => { weak.forEach((x, i) => { x.at = start + beat * (i + 1) / (weak.length + 1); }); weak = []; };
      part.forEach((s) => {
        const x = { strong: s.strong, at: 0 }; out.push(x);
        if (!s.strong) { weak.push(x); return; }
        if (at === null) { at = weak.length ? from + beat : from; place(from); } else { place(at); at += beat; }
        x.at = at;
      });
      place(at === null ? from : at);
      from = (at === null ? from : at) + beat * 1.3;
    });
    return { beats: out, length: from };
  }

  /* ---------- the drum ---------- */
  let ctx = null, stop = () => {};
  function audio() {
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!ctx && AC) { try { ctx = new AC(); } catch (e) { return null; } }
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const soundOn = () => !Cove.sound || Cove.sound.on;
  function hit(c, t, strong) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = strong ? "sine" : "triangle";
    o.frequency.setValueAtTime(strong ? 230 : 820, t); o.frequency.exponentialRampToValueAtTime(strong ? 82 : 560, t + (strong ? 0.15 : 0.04));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(strong ? 0.5 : 0.08, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + (strong ? 0.32 : 0.07));
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.4);
    return o;
  }
  const tapDrum = (strong) => { const c = soundOn() && audio(); if (c) hit(c, c.currentTime + 0.005, strong); };
  // Plays one or more lines; onSyllable(line, syllable) lets the page light them up in time
  function drum(lines, beat, onSyllable, onEnd) {
    stop();
    const c = soundOn() ? audio() : null, t0 = c ? c.currentTime + 0.12 : 0, nodes = [], timers = [];
    let from = 0;
    lines.forEach((line, l) => {
      const p = timing(line, beat), n = from;
      p.beats.forEach((b, i) => {
        if (c) nodes.push(hit(c, t0 + n + b.at, b.strong));
        if (onSyllable) timers.push(setTimeout(() => onSyllable(l, i), (n + b.at + 0.12) * 1000));
      });
      from += p.length;
    });
    const end = () => { timers.forEach(clearTimeout); stop = () => {}; if (onEnd) onEnd(); };
    timers.push(setTimeout(end, (from + 0.12) * 1000));
    stop = () => { nodes.forEach((n) => { try { n.stop(); } catch (e) { /* it has already stopped */ } }); end(); };
  }

  /* ---------- pieces of HTML ---------- */
  const lineHTML = (line, tag, shown) => words(line).map((w, i, all) => (w ? `<span class="wd${i + 1 < all.length && !all[i + 1] ? " pause" : ""}">${w.map((s) => `<${tag} class="syl${shown ? (s.strong ? " strong" : " weak") : ""}"${tag === "button" ? ' type="button" aria-pressed="false"' : ""}>${esc(s.text)}</${tag}>`).join("")}</span>` : "")).join("");
  const spoken = (line) => words(line).filter(Boolean).map((w) => w.map((s) => s.text).join("")).join(" ");
  const beatsText = (line) => { const n = strongs(line); return `${n} strong beat${n === 1 ? "" : "s"}`; };
  const muted = () => (soundOn() ? "" : " (Your sound is off: turn it on at the top of the page.)");

  /** The experiments and the toolbox. work = the student's saved work, save() keeps it. */
  function mount(el, s, work, save) {
    const st = (work.sound = work.sound || {});
    ["beats", "pairs", "items"].forEach((k) => { st[k] = st[k] || {}; });
    work.tools = (work.tools || []).filter((id) => s.tools.some((t) => t.id === id));
    s.tools.filter((t) => t.fixed && !work.tools.includes(t.id)).forEach((t) => work.tools.push(t.id));
    const beat = s.rhythm.beat || 0.62, canSpeak = !!(Cove.speech && Cove.speech.supported);
    const question = (q, key) => {
      const done = st.items[key], list = Cove.shuffle(q.options.map((text, i) => ({ text, right: i === 0 })));
      return `<div class="ask" data-key="${key}"><p class="q">${fmt(q.q)}</p><div class="choices stack">${list.map((o) => `<button class="choice${done && o.right ? " right" : ""}" type="button" data-right="${o.right ? 1 : 0}"${done ? " disabled" : ""}>${fmt(o.text)}</button>`).join("")}</div><p class="why" aria-live="polite">${done ? fmt(q.note) : ""}</p></div>`;
    };
    const own = s.tools.filter((t) => !t.fixed), fixed = s.tools.filter((t) => t.fixed);
    const tool = (t) => `<label class="tool${t.fixed ? " fixed" : ""}"><input type="checkbox" value="${t.id}"${work.tools.includes(t.id) ? " checked" : ""}${t.fixed ? " disabled" : ""}><span class="ic" aria-hidden="true">${t.icon}</span><span><b>${esc(t.name)}</b><small>${fmt(t.hint)}</small></span></label>`;
    el.innerHTML = `<p class="muted">${fmt(s.intro)}</p>
      <section class="lab"><h3>🥁 Rhythm</h3><p>${fmt(s.rhythm.text)}</p><p class="do">Tap the <b>strong</b> syllables. Then check them with the drum.</p>
        ${s.rhythm.tap.map((line, i) => `<div class="beat-line" data-i="${i}"><div class="syls" role="group" aria-label="${esc(spoken(line))}">${lineHTML(line, "button")}</div><div class="row tight"><button class="btn ghost" type="button" data-do="hear">🥁 Hear the drum</button><button class="btn primary" type="button" data-do="check">Check</button></div><p class="why" aria-live="polite"></p></div>`).join("")}
        ${s.rhythm.same ? `<div class="same"><p class="do">Now listen to three lines. The drum never gets faster or slower.</p>${s.rhythm.same.map((line, i) => `<div class="syls" data-line="${i}" role="img" aria-label="${esc(spoken(line))}: ${beatsText(line)}">${lineHTML(line, "span", true)}</div>`).join("")}<div class="row tight"><button class="btn ghost" type="button" id="playSame">▶ Play the three lines</button></div></div>` : ""}
        ${question(s.rhythm.ask, "ask")}</section>
      <section class="lab"><h3>🔔 Rhyme</h3><p>${fmt(s.rhyme.text)}</p>
        <div class="pairs">${s.rhyme.pairs.map((p, i) => `<div class="pair" data-i="${i}"><p class="two"><b>${esc(p[0])}</b> · <b>${esc(p[1])}</b>${canSpeak ? ` <button class="hear" type="button" aria-label="Listen: ${esc(p[0])}, ${esc(p[1])}" title="Listen">🔊</button>` : ""}</p><div class="choices">${s.rhyme.labels.map((x, k) => `<button class="choice${st.pairs[i] && k === p[2] ? " right" : ""}" type="button" data-k="${k}"${st.pairs[i] ? " disabled" : ""}>${esc(x)}</button>`).join("")}</div><p class="why" aria-live="polite">${st.pairs[i] ? fmt(p[3]) : ""}</p></div>`).join("")}</div></section>
      <section class="lab"><h3>${esc(s.more.title)}</h3><p>${fmt(s.more.text)}</p>${s.more.order ? '<div class="order"></div>' : ""}${s.more.items.map((q, i) => question(q, "more" + i)).join("")}</section>
      <section class="lab box"><h3>🧰 Your toolbox</h3><p>What will <b>your</b> poem use?${fixed.length ? ` ${fixed.length > 1 ? "These tools are" : "This tool is"} for everybody:` : ""}</p>${fixed.length ? `<div class="tools">${fixed.map(tool).join("")}</div><p>Choose <b>at least two more</b>:</p>` : "<p>Choose <b>at least two</b>:</p>"}<div class="tools">${own.map(tool).join("")}</div></section>`;

    /* rhythm */
    el.querySelectorAll(".beat-line").forEach((box) => {
      const i = +box.dataset.i, line = s.rhythm.tap[i], chips = [...box.querySelectorAll(".syl")], want = words(line).filter(Boolean).flat(), say = box.querySelector(".why"), check = box.querySelector('[data-do="check"]');
      let tries = 0;
      const show = () => { chips.forEach((c, k) => { c.disabled = true; c.classList.add(want[k].strong ? "strong" : "weak"); c.setAttribute("aria-pressed", want[k].strong); }); check.hidden = true; };
      const play = () => drum([line], beat, st.beats[i] ? (l, k) => { chips.forEach((c, x) => c.classList.toggle("now", x === k)); } : null, () => chips.forEach((c) => c.classList.remove("now")));
      if (st.beats[i]) { show(); say.textContent = `✓ ${beatsText(line)}`; }
      chips.forEach((c) => { c.onclick = () => { const on = c.getAttribute("aria-pressed") !== "true"; c.setAttribute("aria-pressed", on); tapDrum(on); }; });
      box.querySelector('[data-do="hear"]').onclick = () => { if (!soundOn()) say.textContent = muted().trim(); play(); };
      check.onclick = () => {
        if (!chips.some((c) => c.getAttribute("aria-pressed") === "true")) { say.textContent = "Tap the strong syllables first."; return; }
        const right = chips.every((c, k) => (c.getAttribute("aria-pressed") === "true") === want[k].strong);
        tries += 1;
        if (right || tries > 1) {
          st.beats[i] = right ? 1 : 2; save(); show(); play();
          say.className = "why " + (right ? "good" : "try"); say.textContent = right ? `✓ Exactly: ${beatsText(line)}!${muted()}` : `Here it is: ${beatsText(line)}. Say it with the drum!${muted()}`;
          if (right && Cove.sound) Cove.sound.play("good");
        } else { say.className = "why try"; say.textContent = `Nearly! Listen to the drum, change something and try again.${muted()}`; play(); }
      };
    });
    const same = el.querySelector("#playSame");
    if (same) same.onclick = () => {
      const rows = [...el.querySelectorAll(".same .syls")].map((r) => [...r.querySelectorAll(".syl")]), off = () => rows.flat().forEach((x) => x.classList.remove("now"));
      drum(s.rhythm.same, beat, (l, k) => { off(); rows[l][k].classList.add("now"); }, off);
    };

    /* questions: one answer, then the explanation */
    const questions = { ask: s.rhythm.ask }; s.more.items.forEach((q, i) => { questions["more" + i] = q; });
    const answer = (box, button, right, note) => {
      box.querySelectorAll(".choice").forEach((b) => { b.disabled = true; });
      button.classList.add(right ? "right" : "oops");
      const why = box.querySelector(".why"); why.className = "why " + (right ? "good" : "try"); why.innerHTML = (right ? "✓ " : "") + fmt(note);
      if (Cove.sound) Cove.sound.play(right ? "good" : "try");
    };
    el.querySelectorAll(".ask").forEach((box) => box.querySelectorAll(".choice").forEach((b) => { b.onclick = () => {
      const right = b.dataset.right === "1", key = box.dataset.key;
      if (!right) box.querySelector('[data-right="1"]').classList.add("right");
      st.items[key] = right ? 1 : 2; save(); answer(box, b, right, questions[key].note);
    }; }));

    /* rhyme */
    el.querySelectorAll(".pair").forEach((box) => {
      const i = +box.dataset.i, p = s.rhyme.pairs[i], hear = box.querySelector(".hear"), buttons = [...box.querySelectorAll(".choice")];
      if (hear) hear.onclick = () => { stop(); Cove.speech.speak(`${p[0]}. ${p[1]}.`, { lang: "en-GB", gender: "female", rate: 0.8 }); };
      buttons.forEach((b) => { b.onclick = () => { const right = +b.dataset.k === p[2]; if (!right) buttons[p[2]].classList.add("right"); st.pairs[i] = right ? 1 : 2; save(); answer(box, b, right, p[3]); }; });
    });

    /* put the lines in order */
    const o = s.more.order, orderBox = el.querySelector(".order");
    if (o) {
      const mixed = (() => { let m = Cove.shuffle(o.lines.slice()); if (m.join() === o.lines.join()) m = m.slice(1).concat(m[0]); return m; })();
      let mine = [], tries = 0, message = "";
      const draw = () => {
        const done = st.order, list = done ? o.lines : mine;
        orderBox.innerHTML = `<ol class="mine">${o.lines.map((x, i) => `<li>${list[i] ? `<button class="choice${done ? " right" : ""}" type="button" data-back="${i}"${done ? " disabled" : ""}>${esc(list[i])}</button>` : '<span class="slot"></span>'}</li>`).join("")}</ol>${done ? "" : `<div class="choices stack mixed">${mixed.filter((x) => !mine.includes(x)).map((x) => `<button class="choice" type="button" data-line="${mixed.indexOf(x)}">${esc(x)}</button>`).join("")}</div>`}<p class="why ${done === 1 ? "good" : message || done ? "try" : ""}" aria-live="polite">${done ? (done === 1 ? "✓ " : "Here it is. ") + fmt(o.note) : esc(message)}</p>`;
        orderBox.querySelectorAll("[data-line]").forEach((b) => { b.onclick = () => {
          mine.push(mixed[+b.dataset.line]); message = "";
          if (mine.length === o.lines.length) {
            const right = mine.join() === o.lines.join(); tries += 1;
            if (right || tries > 2) { st.order = right ? 1 : 2; save(); } else { mine = mine.filter((x, i) => x === o.lines[i]).length ? mine.slice(0, mine.findIndex((x, i) => x !== o.lines[i])) : []; message = "Nearly! " + o.hint; }
            if (Cove.sound) Cove.sound.play(right ? "good" : "try");
          } else if (Cove.sound) Cove.sound.play("tap");
          draw();
        }; });
        if (!done) orderBox.querySelectorAll("[data-back]").forEach((b) => { b.onclick = () => { mine.splice(+b.dataset.back, 1); message = ""; draw(); }; });
      };
      draw();
    }

    /* toolbox */
    el.querySelectorAll(".tool input:not(:disabled)").forEach((c) => { c.onchange = () => {
      work.tools = work.tools.filter((id) => id !== c.value).concat(c.checked ? c.value : []); save();
    }; });
  }

  /** How many experiments are still open, and the first open one on the page */
  const open = (s, work) => {
    const st = work.sound || {}, n = (list, done) => list.filter((x, i) => !(done || {})[i]).length;
    return n(s.rhythm.tap, st.beats) + n(s.rhyme.pairs, st.pairs) + ["ask"].concat(s.more.items.map((q, i) => "more" + i)).filter((k) => !(st.items || {})[k]).length + (s.more.order && !st.order ? 1 : 0);
  };
  const firstOpen = (el) => [...el.querySelectorAll(".beat-line, .ask, .pair, .order")].find((b) => b.querySelector('[data-do="check"]:not([hidden]), .choice:not(:disabled)'));
  /** The student's tools, fixed ones first */
  const tools = (s, work) => (s ? s.tools.filter((t) => (work.tools || []).includes(t.id)).sort((a, b) => !!b.fixed - !!a.fixed) : []);
  const missing = (s, work) => Math.max(0, OWN - tools(s, work).filter((t) => !t.fixed).length);
  const chipsHTML = (s, work) => (s ? `<p class="mytools"><b>🧰 Your tools:</b> ${tools(s, work).map((t) => `<span class="chip"><span aria-hidden="true">${t.icon}</span> ${esc(t.name)}</span>`).join(" ")}</p>` : "");

  /** Help while writing: a rhyme bank, and a drum that counts the beats of a line */
  const helpHTML = (s) => (s ? `<div class="helpers"><details class="helper"><summary>🔔 ${esc(s.bankTitle || "Rhyme bank")}</summary><ul class="bank">${s.bank.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>
    <details class="helper"><summary>🥁 Count the beats of a line</summary><p>Say your line aloud, and tap the drum on every strong beat. Then wait a second.</p><div class="row tight"><button class="btn primary big" type="button" id="pad" aria-label="Drum">🥁 <span id="padNow">0</span></button><p id="padLog" class="muted" aria-live="polite"></p></div></details></div>` : "");
  function bindHelp(el) {
    const pad = el.querySelector("#pad");
    if (!pad) return;
    const now = el.querySelector("#padNow"), log = el.querySelector("#padLog"), lines = [];
    let n = 0, timer = null;
    pad.onclick = () => {
      n += 1; now.textContent = n; tapDrum(true); clearTimeout(timer);
      timer = setTimeout(() => { lines.push(n); n = 0; now.textContent = 0; if (lines.length > 6) lines.shift(); log.textContent = "Your lines: " + lines.join(" · "); }, 1800);
    };
  }

  Cove.PoemSound = { mount, open, firstOpen, tools, missing, chipsHTML, helpHTML, bindHelp, timing, stop: () => stop() };
})(window);
