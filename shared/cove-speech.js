/*
 * Read-aloud with the device's built-in voices (free, no data sent anywhere by us).
 *
 *   Cove.speech.supported              -> false on browsers without speech
 *   Cove.speech.voiceFor("en-GB", "female") -> Promise<{ voice, exact, genderOk }>
 *   Cove.speech.speak(text, { lang, gender, rate, onEnd })   gender: "female" | "male" (optional)
 *   Cove.speech.stop()
 *
 * Long texts are read sentence by sentence (some browsers cut off long speech).
 * Later, a recorded audio file can replace the voice for any lesson.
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
  const speech = {
    supported: !!(synth && global.SpeechSynthesisUtterance),
    accentName: (lang) => ACCENTS[lang] || "English",
    voiceFor,
    async speak(text, { lang = "en-GB", gender, rate = 1, onEnd } = {}) {
      if (!this.supported) return;
      this.stop();
      const id = ++session;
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
      if (synth) synth.cancel();
    },
  };
  Cove.speech = speech;
})(typeof window !== "undefined" ? window : globalThis);
