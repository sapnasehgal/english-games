/*
 * Read-aloud with the device's built-in voices (free, no data sent anywhere by us).
 *
 *   Cove.speech.supported              -> false on browsers without speech
 *   Cove.speech.voiceFor("en-GB")      -> Promise<{ voice, exact }>  (exact = accent matched)
 *   Cove.speech.speak(text, { lang, rate, onEnd })
 *   Cove.speech.stop()
 *
 * Long texts are read sentence by sentence (some browsers cut off long speech).
 * Later, a recorded audio file can replace the voice for any lesson.
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const synth = global.speechSynthesis;

  const ACCENTS = { "en-GB": "British English", "en-US": "American English", "en-AU": "Australian English" };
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

  async function voiceFor(lang) {
    const voices = await loadVoices();
    const norm = (v) => v.lang.replace("_", "-").toLowerCase();
    const want = lang.toLowerCase();
    const rank = (list) => list.sort((a, b) => (PREFERRED.test(b.name) - PREFERRED.test(a.name)) || (b.localService - a.localService));
    const exact = rank(voices.filter((v) => norm(v) === want));
    if (exact.length) return { voice: exact[0], exact: true };
    const anyEnglish = rank(voices.filter((v) => norm(v).startsWith("en")));
    return { voice: anyEnglish[0] || null, exact: false };
  }

  const sentences = (text) => (text.match(/[^.!?]+[.!?]+["”']?\s*|[^.!?]+$/g) || [text]).map((s) => s.trim()).filter(Boolean);

  let session = 0;
  const speech = {
    supported: !!(synth && global.SpeechSynthesisUtterance),
    accentName: (lang) => ACCENTS[lang] || "English",
    voiceFor,
    async speak(text, { lang = "en-GB", rate = 1, onEnd } = {}) {
      if (!this.supported) return;
      this.stop();
      const id = ++session;
      const { voice } = await voiceFor(lang);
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
