/*
 * Read-aloud with the device's built-in voices (free, no data sent anywhere by us).
 *
 *   Cove.speech.supported              -> false on browsers without speech
 *   Cove.speech.voiceFor("en-GB", "female") -> Promise<{ voice, exact, genderOk }>
 *   Cove.speech.speak(text, { lang, gender, rate, onEnd, audio, speed })   gender: "female" | "male" (optional)
 *     audio = URL of a recording (mp3). If given, the recording plays instead of the browser voice
 *     (speed = playback speed, 1 = normal). If the file can't be played, the browser voice reads instead.
 *   Cove.speech.stop()
 *
 * Long texts are read sentence by sentence (some browsers cut off long speech).
 * Recordings: add "audio": "audio/<file>.mp3" to a lesson's listening / reading / speaking model JSON
 * (path relative to lessons/content/<place>/). See Cove.speech.audioUrl. Made with AI? Add "voice": "ai" too:
 * the page then says "AI voice" next to the play button. "accentName": "Korean" (listening) = the accent of the recording.
 * "audioSpeed": 0.9 = always play this recording a little slower (for A2, when the speaker is fast).
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const synth = global.speechSynthesis;

  const ACCENTS = { "en-GB": "British English", "en-US": "American English" }; // British and American only (Australian voice removed at Dr. Sapna's request)
  // Browsers don't say if a voice is a woman's or a man's, so we go by the voice's name.
  const FEMALE = /female|woman|samantha|karen|serena|kate|moira|tessa|fiona|victoria|allison|ava|susan|zira|hazel|libby|sonia|maisie|aria|jenny|michelle|emma|martha|stephanie|shelley|sandy|flo|nicky|zoe|kathy|vicki|catherine|joanna|salli|kimberly|amy|olivia|google us english$/i;
  const MALE = /\bmale\b|daniel|arthur|oliver|fred|alex|\btom\b|aaron|gordon|rishi|ralph|albert|bruce|junior|reed|rocko|eddy|grandpa|ryan|thomas|george|\bguy\b|davis|christopher|eric|roger|steffan|\bmark\b|david|james|evan|nathan|matthew|joey|justin|brian/i;
  const genderOf = (v) => (/female/i.test(v.name) ? "female" : MALE.test(v.name) ? "male" : FEMALE.test(v.name) ? "female" : null);

  // Voices that usually sound most natural, best first.
  const PREFERRED = /natural|neural|premium|enhanced|google|siri|samantha|daniel|karen|serena|kate|moira/i;

  let voicesReady = null;
  function loadVoices() {
    if (!synth) return Promise.resolve([]);
    if (voicesReady) return voicesReady;
    voicesReady = new Promise((resolve) => {
      const have = synth.getVoices();
      if (have.length) return resolve(have);
      const done = () => resolve(synth.getVoices());
      synth.addEventListener("voiceschanged", done, { once: true });
      setTimeout(done, 1500);
    });
    return voicesReady;
  }

  // Best voice: right accent AND right gender; otherwise the right gender in another
  // English accent; otherwise the right accent; otherwise any English voice.
  async function voiceFor(lang, gender) {
    const voices = await loadVoices();
    const norm = (v) => v.lang.replace("_", "-").toLowerCase();
    const want = lang.toLowerCase();
    const rank = (list) => list.sort((a, b) => (PREFERRED.test(b.name) - PREFERRED.test(a.name)) || (b.localService - a.localService));
    const exact = rank(voices.filter((v) => norm(v) === want));
    const english = rank(voices.filter((v) => norm(v).startsWith("en")));
    if (gender) {
      const g = (list) => list.filter((v) => genderOf(v) === gender);
      if (g(exact).length) return { voice: g(exact)[0], exact: true, genderOk: true };
      if (g(english).length) return { voice: g(english)[0], exact: false, genderOk: true };
    }
    if (exact.length) return { voice: exact[0], exact: true, genderOk: !gender };
    return { voice: english[0] || null, exact: false, genderOk: !gender };
  }

  const sentences = (text) => (text.match(/[^.!?]+[.!?]+["”']?\s*|[^.!?]+$/g) || [text]).map((s) => s.trim()).filter(Boolean);

  let session = 0;
  let player = null; // the <audio> playing a recording, if any
  const speech = {
    supported: !!(synth && global.SpeechSynthesisUtterance),
    accentName: (lang) => ACCENTS[lang] || "English",
    voiceFor,
    // Path of a lesson recording, from the page in lessons/: "audio/a2.mp3" -> "content/<place>/audio/a2.mp3"
    audioUrl(place, file) { return !file ? null : /^(https?:)?\/\//.test(file) ? file : `content/${place}/${file}`; },
    async speak(text, { lang = "en-GB", gender, rate = 1, onEnd, audio, speed = 1 } = {}) {
      this.stop();
      const id = ++session;
      if (audio) {
        const a = (player = new Audio(audio));
        a.playbackRate = speed;
        let fellBack = false;
        const fallBack = () => { // file missing or blocked: use the browser voice instead
          if (fellBack || id !== session) return;
          fellBack = true; player = null;
          console.warn("Cove.speech: could not play", audio, "- using the browser voice");
          this.speak(text, { lang, gender, rate, onEnd });
        };
        a.onended = () => { if (id === session) { player = null; onEnd && onEnd(); } };
        a.onerror = fallBack;
        a.play().catch((e) => { if (e && e.name !== "AbortError") fallBack(); });
        return;
      }
      if (!this.supported) return;
      const { voice } = await voiceFor(lang, gender);
      const parts = sentences(text);
      let i = 0;
      const next = () => {
        if (id !== session) return;
        if (i >= parts.length) { onEnd && onEnd(); return; }
        const u = new SpeechSynthesisUtterance(parts[i++]);
        if (voice) u.voice = voice;
        u.lang = voice ? voice.lang : lang;
        u.rate = rate;
        u.onend = next;
        u.onerror = next;
        synth.speak(u);
      };
      next();
    },
    stop() {
      session++;
      if (player) { player.pause(); player.onended = player.onerror = null; player = null; }
      if (synth) synth.cancel();
    },
  };
  Cove.speech = speech;
})(typeof window !== "undefined" ? window : globalThis);
