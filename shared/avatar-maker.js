(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});

  const ANIMALS = [
    { id: "turtle", name: "Turtle" },
    { id: "seal", name: "Seal" },
    { id: "crab", name: "Crab" },
    { id: "otter", name: "Otter" },
    { id: "fish", name: "Fish" },
    { id: "seagull", name: "Seagull" },
  ];

  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  function accessorySVG(accessory) {
    if (accessory === "goggles") return '<g><rect x="58" y="64" width="38" height="24" rx="12" fill="#B9DCE8" fill-opacity=".72" stroke="#3A5D70" stroke-width="3"/><rect x="104" y="64" width="38" height="24" rx="12" fill="#B9DCE8" fill-opacity=".72" stroke="#3A5D70" stroke-width="3"/><path d="M96 76h8M58 76H44m98 0h14" fill="none" stroke="#3A5D70" stroke-width="3"/></g>';
    if (accessory === "cap") return '<g><path d="M54 64q46-42 92 0v14H54z" fill="#4C99A8" stroke="#244E60" stroke-width="3"/><path d="M146 69q25 3 34 16h-44z" fill="#244E60"/><path d="M100 22v44" stroke="#2F6B78" stroke-width="2"/><path d="M56 64q44-20 88 0" fill="none" stroke="#7CC0CB" stroke-width="3"/></g>';
    if (accessory === "shell") return '<g><path d="M100 48Q76 18 52 45q8 18 48 20z" fill="#D8B890" stroke="#7A654D" stroke-width="3"/><path d="M100 48Q124 18 148 45q-8 18-48 20z" fill="#9DC9D2" stroke="#52757E" stroke-width="3"/><path d="M100 48v17M76 35l24 30m24-30l-24 30" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/></g>';
    if (accessory === "crown") return '<path d="M66 50l16 15 18-30 18 30 16-15-8 38H74z" fill="#C9A86A" stroke="#765F3D" stroke-width="3"/><g fill="#FFF4C8"><circle cx="78" cy="58" r="3"/><circle cx="100" cy="48" r="3"/><circle cx="122" cy="58" r="3"/></g>';
    if (accessory === "bow") return '<g stroke="#8A4A55" stroke-width="3"><path d="M100 49Q78 25 58 45q6 25 42 14z" fill="#B96C78"/><path d="M100 49Q122 25 142 45q-6 25-42 14z" fill="#B96C78"/><circle cx="100" cy="53" r="10" fill="#A85B68"/></g>';
    return "";
  }

  function animalSVG(animal, color) {
    const c = esc(color || "#6FA6A9");
    if (animal === "seal") return `<ellipse cx="100" cy="128" rx="66" ry="39" fill="${c}"/><ellipse cx="100" cy="128" rx="66" ry="39" fill="none" stroke="#537985" stroke-width="3"/><ellipse cx="100" cy="89" rx="49" ry="42" fill="${c}" stroke="#537985" stroke-width="3"/><ellipse cx="100" cy="101" rx="25" ry="18" fill="#D7E2DF" opacity=".82"/><circle cx="82" cy="86" r="4.5" fill="#172F39"/><circle cx="118" cy="86" r="4.5" fill="#172F39"/><path d="M92 105q8 7 16 0" fill="none" stroke="#3E626F" stroke-width="3"/><path d="M100 99l7 5-7 5-7-5z" fill="#253E46"/><g stroke="#7C8F91" stroke-width="1.5"><path d="M76 103l-28-4m28 10l-30 5m76-11l28-4m-28 10l30 5"/></g>`;
    if (animal === "crab") return `<ellipse cx="100" cy="112" rx="60" ry="43" fill="${c}" stroke="#80533C" stroke-width="3"/><ellipse cx="100" cy="120" rx="39" ry="24" fill="#DDA17C" opacity=".45"/><circle cx="79" cy="82" r="20" fill="${c}" stroke="#80533C" stroke-width="3"/><circle cx="121" cy="82" r="20" fill="${c}" stroke="#80533C" stroke-width="3"/><circle cx="79" cy="82" r="5" fill="#26383A"/><circle cx="121" cy="82" r="5" fill="#26383A"/><path d="M52 112Q20 94 12 70q30 1 53 30m83 12q32-18 40-42-30 1-53 30M48 132l-24 22m128-22l24 22" fill="none" stroke="#80533C" stroke-width="7" stroke-linecap="round"/><path d="M84 105q16 10 32 0" fill="none" stroke="#80533C" stroke-width="3"/>`;
    if (animal === "otter") return `<ellipse cx="100" cy="124" rx="57" ry="48" fill="#6F4E3D" stroke="#49362E" stroke-width="3"/><ellipse cx="100" cy="118" rx="36" ry="32" fill="#C7A98B"/><circle cx="100" cy="79" r="43" fill="#6F4E3D" stroke="#49362E" stroke-width="3"/><ellipse cx="100" cy="91" rx="27" ry="20" fill="#C7A98B"/><circle cx="82" cy="76" r="5" fill="#1D2D32"/><circle cx="118" cy="76" r="5" fill="#1D2D32"/><path d="M91 91q9 8 18 0" fill="none" stroke="#49362E" stroke-width="3"/><path d="M100 87l8 6-8 6-8-6z" fill="#26383A"/>`;
    if (animal === "fish") return `<path d="M38 105q58-60 124 0-66 60-124 0z" fill="${c}" stroke="#3F6B75" stroke-width="3"/><path d="M38 105L8 78v54z" fill="#8DB9C2" stroke="#3F6B75" stroke-width="3"/><path d="M91 70q18 34 0 70" fill="#fff" opacity=".28"/><circle cx="132" cy="98" r="6" fill="#1D333B"/><circle cx="134" cy="96" r="1.8" fill="#fff"/><path d="M145 110q-12 7-24 0" fill="none" stroke="#3F6B75" stroke-width="2"/><g fill="#fff" opacity=".42"><circle cx="66" cy="91" r="3"/><circle cx="76" cy="119" r="2.5"/><circle cx="112" cy="78" r="2"/></g>`;
    if (animal === "seagull") return `<ellipse cx="100" cy="116" rx="52" ry="56" fill="#EEF2F1" stroke="#5D7075" stroke-width="3"/><path d="M58 104Q29 68 48 55q27 13 34 50zm84 0q29-36 10-49-27 13-34 50z" fill="#B9D2D6" stroke="#5D7075" stroke-width="3"/><ellipse cx="100" cy="92" rx="38" ry="30" fill="#FFFDF8"/><circle cx="82" cy="86" r="5" fill="#26383A"/><circle cx="118" cy="86" r="5" fill="#26383A"/><path d="M100 97l-18 16h36z" fill="#D2A15F" stroke="#765C3B" stroke-width="3"/><path d="M78 142l-22 16m66-16l22 16" fill="none" stroke="#D2A15F" stroke-width="5"/>`;
    return `<ellipse cx="100" cy="121" rx="61" ry="50" fill="#5F987D" stroke="#3E6757" stroke-width="3"/><ellipse cx="100" cy="101" rx="47" ry="38" fill="${c}" stroke="#3E6757" stroke-width="3"/><path d="M52 115l-20 15m116-15l20 15" fill="none" stroke="#3E6757" stroke-width="8" stroke-linecap="round"/><ellipse cx="100" cy="123" rx="32" ry="27" fill="#D7CDA7" opacity=".72"/><circle cx="79" cy="96" r="5" fill="#26383A"/><circle cx="121" cy="96" r="5" fill="#26383A"/><path d="M84 114q16 11 32 0" fill="none" stroke="#3E6757" stroke-width="3"/><path d="M54 91Q34 74 48 58m98 33q20-17 6-33" fill="none" stroke="#3E6757" stroke-width="5"/>`;
  }

  function draw(options = {}) {
    const animal = ANIMALS.some(a => a.id === options.animal) ? options.animal : "turtle";
    const color = /^#[0-9A-Fa-f]{6}$/.test(options.color || "") ? options.color : "#6FA6A9";
    return `<svg viewBox="0 0 200 180" role="img" aria-label="My Cove animal avatar">
      <defs>
        <linearGradient id="coveAvatarBg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#F5FCFE"/><stop offset="1" stop-color="#D8EEF3"/></linearGradient>
        <filter id="coveAvatarShadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#075384" flood-opacity=".18"/></filter>
      </defs>
      <rect width="200" height="180" rx="28" fill="url(#coveAvatarBg)"/><ellipse cx="100" cy="158" rx="58" ry="8" fill="#075384" opacity=".10"/>
      <g filter="url(#coveAvatarShadow)">${animalSVG(animal, color)}${accessorySVG(options.accessory)}</g>
    </svg>`;
  }

  Cove.AvatarMaker = { ANIMALS, draw };
})(typeof window !== "undefined" ? window : globalThis);
