/* For the pages that families read (privacy.html, consent.html, join.html): the contact for privacy questions, and the language.
   Change the address here if it changes (it is public). */
window.Cove = window.Cove || {};
(function () {
  const MAIL = '<a href="mailto:info@drsapnaconsulting.com">info@drsapnaconsulting.com</a>';
  const LINE = {
    en: "email " + MAIL + " or talk to Dr. Sapna in class",
    es: "escribe a " + MAIL + " o habla con la Dra. Sapna en clase",
    ca: "escriu a " + MAIL + " o parla amb la Dra. Sapna a classe",
  };
  Cove.PRIVACY_CONTACT = LINE.en;
  Cove.contactLine = (lang) => LINE[lang] || LINE.en;
  // Language of a page: ?lang=, then the last choice on this device, then the browser's language, then English.
  // Calls show(lang) now, and again when somebody presses one of the buttons [data-set].
  Cove.familyLang = function (show) {
    let saved = null; try { saved = localStorage.getItem("cove-parents-lang"); } catch (e) { /* private window */ }
    let lang = [new URLSearchParams(location.search).get("lang"), saved, (navigator.language || "en").slice(0, 2)].find((l) => LINE[l]) || "en";
    const buttons = [...document.querySelectorAll("[data-set]")];
    const set = () => { document.documentElement.lang = lang; buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.set === lang))); show(lang); };
    buttons.forEach((b) => { b.onclick = () => { lang = b.dataset.set; try { localStorage.setItem("cove-parents-lang", lang); } catch (e) { /* private window */ } set(); }; });
    set();
  };
})();
