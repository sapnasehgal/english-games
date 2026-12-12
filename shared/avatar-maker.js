/*
 * The Teaching Cove: avatar maker.
 * Students design their own Cove animal: animal + colour + accessory.
 * Cove.AvatarMaker.draw({ animal, color, accessory }) returns an SVG string.
 * Every animal uses the chosen colour, has the same friendly face style as the
 * Cove characters (shiny eyes, rosy cheeks), and every accessory is placed to
 * fit that animal's head.
 */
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
    { id: "penguin", name: "Penguin" },
    { id: "octopus", name: "Octopus" },
  ];

  // Mix a colour with black (amount < 0) or white (amount > 0)
  function shade(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const target = amount < 0 ? 0 : 255, t = Math.abs(amount);
    const ch = (v) => Math.round(v + (target - v) * t).toString(16).padStart(2, "0");
    return "#" + ch((n >> 16) & 255) + ch((n >> 8) & 255) + ch(n & 255);
  }

  // Eyes with a shine, rosy cheeks and a smile
  function face(cx, eyeY, gap, eyeR, line, opts = {}) {
    const eye = (x) => `<circle cx="${x}" cy="${eyeY}" r="${eyeR}" fill="#1E3440"/><circle cx="${x + eyeR * .35}" cy="${eyeY - eyeR * .4}" r="${eyeR * .38}" fill="#fff"/>`;
    const smileY = eyeY + (opts.smileDrop || eyeR * 3);
    const cheeks = opts.noCheeks ? "" : `<g fill="#F49A9A" opacity=".55"><ellipse cx="${cx - gap - eyeR * 1.3}" cy="${eyeY + eyeR * 2}" rx="${eyeR * 1.3}" ry="${eyeR * .8}"/><ellipse cx="${cx + gap + eyeR * 1.3}" cy="${eyeY + eyeR * 2}" rx="${eyeR * 1.3}" ry="${eyeR * .8}"/></g>`;
    const smile = opts.noSmile ? "" : `<path d="M${cx - eyeR * 1.4} ${smileY} q${eyeR * 1.4} ${eyeR * 1.2} ${eyeR * 2.8} 0" fill="none" stroke="${line}" stroke-width="3" stroke-linecap="round"/>`;
    return eye(cx - gap) + eye(cx + gap) + cheeks + smile;
  }

  /* Each animal: the drawing, plus where its head is for accessories:
     hat = [x, y of the top of the head, scale]; eyes = [x, y, scale] for goggles */
  function turtle(c) {
    const d = shade(c, -.35), l = shade(c, .35), skin = "#9CD3A4", skinD = "#4F8F63";
    return {
      svg: `<ellipse cx="44" cy="146" rx="20" ry="11" fill="${skin}" stroke="${skinD}" stroke-width="3" transform="rotate(-20 44 146)"/>
        <ellipse cx="156" cy="146" rx="20" ry="11" fill="${skin}" stroke="${skinD}" stroke-width="3" transform="rotate(20 156 146)"/>
        <path d="M38 150 Q40 104 100 102 Q160 104 162 150 Z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <g fill="none" stroke="${l}" stroke-width="3" stroke-linejoin="round" opacity=".9"><path d="M78 148 l6 -18 h32 l6 18"/><path d="M84 130 l-14 -16 M116 130 l14 -16 M60 148 l-8 -14 M140 148 l8 -14"/></g>
        <circle cx="100" cy="80" r="40" fill="${skin}" stroke="${skinD}" stroke-width="3"/>
        <ellipse cx="88" cy="62" rx="12" ry="6" fill="#fff" opacity=".35" transform="rotate(-20 88 62)"/>
        ${face(100, 80, 15, 6, skinD)}`,
      hat: [100, 48, .8], eyes: [100, 80, .82],
    };
  }

  function seal(c) {
    const d = shade(c, -.4), l = shade(c, .6);
    return {
      svg: `<ellipse cx="100" cy="146" rx="58" ry="28" fill="${c}" stroke="${d}" stroke-width="3"/>
        <path d="M46 150 q-18 -4 -22 -18 q16 -2 30 8z M154 150 q18 -4 22 -18 q-16 -2 -30 8z" fill="${shade(c, -.15)}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="100" cy="86" r="46" fill="${c}" stroke="${d}" stroke-width="3"/>
        <ellipse cx="86" cy="62" rx="14" ry="7" fill="#fff" opacity=".3" transform="rotate(-20 86 62)"/>
        <ellipse cx="100" cy="104" rx="24" ry="16" fill="${l}"/>
        <path d="M93 96 q7 -4 14 0 q-2 7 -7 8 q-5 -1 -7 -8z" fill="#2B3B44"/>
        <g stroke="${d}" stroke-width="1.6" stroke-linecap="round" opacity=".7"><path d="M80 104 l-22 -4 M80 110 l-22 4 M120 104 l22 -4 M120 110 l22 4"/></g>
        ${face(100, 80, 18, 6.5, d, { noSmile: true })}
        <path d="M94 112 q6 5 12 0" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/>`,
      hat: [100, 50, .82], eyes: [100, 80, .9],
    };
  }

  function crab(c) {
    const d = shade(c, -.4), l = shade(c, .4);
    return {
      svg: `<g fill="none" stroke="${d}" stroke-width="6" stroke-linecap="round"><path d="M50 132 l-22 16 M54 142 l-18 20 M150 132 l22 16 M146 142 l18 20"/></g>
        <path d="M52 118 Q24 104 22 80" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/>
        <path d="M148 118 Q176 104 178 80" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/>
        <path d="M22 80 q-14 -10 -4 -24 q10 4 12 12 q8 -8 16 -2 q-6 16 -24 14z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M178 80 q14 -10 4 -24 q-10 4 -12 12 q-8 -8 -16 -2 q6 16 24 14z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="100" cy="124" rx="58" ry="36" fill="${c}" stroke="${d}" stroke-width="3"/>
        <ellipse cx="82" cy="104" rx="16" ry="7" fill="#fff" opacity=".3" transform="rotate(-15 82 104)"/>
        <g fill="${l}" opacity=".6"><circle cx="70" cy="132" r="3"/><circle cx="130" cy="132" r="3"/><circle cx="100" cy="142" r="3"/></g>
        <path d="M84 92 L80 70 M116 92 L120 70" stroke="${d}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="80" cy="64" r="13" fill="#fff" stroke="${d}" stroke-width="3"/><circle cx="120" cy="64" r="13" fill="#fff" stroke="${d}" stroke-width="3"/>
        ${face(100, 65, 20, 6, d, { noCheeks: true, noSmile: true })}
        <g fill="#F49A9A" opacity=".55"><ellipse cx="72" cy="120" rx="8" ry="5"/><ellipse cx="128" cy="120" rx="8" ry="5"/></g>
        <path d="M88 118 q12 10 24 0" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/>`,
      hat: [100, 92, .72], eyes: [100, 65, .95],
    };
  }

  function otter(c) {
    const d = shade(c, -.45), l = shade(c, .55);
    return {
      svg: `<ellipse cx="100" cy="148" rx="50" ry="30" fill="${c}" stroke="${d}" stroke-width="3"/>
        <ellipse cx="100" cy="150" rx="30" ry="20" fill="${l}"/>
        <circle cx="62" cy="50" r="11" fill="${c}" stroke="${d}" stroke-width="3"/><circle cx="62" cy="50" r="5" fill="${shade(c, -.25)}"/>
        <circle cx="138" cy="50" r="11" fill="${c}" stroke="${d}" stroke-width="3"/><circle cx="138" cy="50" r="5" fill="${shade(c, -.25)}"/>
        <circle cx="100" cy="84" r="44" fill="${c}" stroke="${d}" stroke-width="3"/>
        <ellipse cx="86" cy="60" rx="13" ry="6" fill="#fff" opacity=".28" transform="rotate(-20 86 60)"/>
        <ellipse cx="100" cy="102" rx="26" ry="18" fill="${l}"/>
        <path d="M92 94 q8 -5 16 0 q-2 7 -8 8 q-6 -1 -8 -8z" fill="#2B2B30"/>
        <g stroke="${d}" stroke-width="1.6" stroke-linecap="round" opacity=".6"><path d="M78 102 l-20 -3 M78 108 l-20 3 M122 102 l20 -3 M122 108 l20 3"/></g>
        ${face(100, 78, 17, 6, d, { noSmile: true })}
        <path d="M92 110 q8 6 16 0" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/>`,
      hat: [100, 50, .82], eyes: [100, 78, .85],
    };
  }

  function fish(c) {
    const d = shade(c, -.4), l = shade(c, .45);
    return {
      svg: `<path d="M52 104 L16 74 Q24 104 16 134 Z" fill="${shade(c, -.12)}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M92 66 q16 -26 40 -10 q-14 2 -20 14z" fill="${shade(c, -.12)}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M44 104 Q70 54 124 58 Q176 64 178 104 Q176 144 124 150 Q70 154 44 104 Z" fill="${c}" stroke="${d}" stroke-width="3"/>
        <path d="M80 70 Q66 104 80 140" fill="none" stroke="${l}" stroke-width="4" opacity=".7"/>
        <path d="M100 66 Q88 104 100 144" fill="none" stroke="${l}" stroke-width="4" opacity=".5"/>
        <path d="M108 112 q14 10 18 26 q-16 -2 -22 -16z" fill="${shade(c, -.12)}" stroke="${d}" stroke-width="2.5" stroke-linejoin="round"/>
        <ellipse cx="120" cy="74" rx="18" ry="6" fill="#fff" opacity=".3" transform="rotate(-8 120 74)"/>
        <circle cx="144" cy="94" r="14" fill="#fff" stroke="${d}" stroke-width="2.5"/>
        <circle cx="147" cy="95" r="8" fill="#1E3440"/><circle cx="150" cy="91" r="3.2" fill="#fff"/>
        <ellipse cx="150" cy="116" rx="8" ry="5" fill="#F49A9A" opacity=".55"/>
        <path d="M158 120 q8 2 14 -6" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/>
        <g fill="#fff" opacity=".55"><circle cx="186" cy="70" r="4"/><circle cx="182" cy="52" r="2.6"/><circle cx="190" cy="40" r="1.8"/></g>`,
      hat: [128, 62, .7], eyes: [132, 94, .6],
    };
  }

  function seagull(c) {
    const d = shade(c, -.4), body = "#F7FAFA", bodyD = "#6E8790";
    return {
      svg: `<path d="M52 128 Q20 104 30 80 Q56 92 70 120z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M148 128 Q180 104 170 80 Q144 92 130 120z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="100" cy="138" rx="48" ry="34" fill="${body}" stroke="${bodyD}" stroke-width="3"/>
        <path d="M84 170 l-6 8 M84 170 l2 9 M116 170 l6 8 M116 170 l-2 9" stroke="#E2A04A" stroke-width="4" stroke-linecap="round"/>
        <circle cx="100" cy="82" r="42" fill="${body}" stroke="${bodyD}" stroke-width="3"/>
        <ellipse cx="86" cy="58" rx="13" ry="6" fill="#fff" opacity=".9" transform="rotate(-20 86 58)"/>
        <path d="M60 62 q40 -26 80 0" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" opacity=".85"/>
        ${face(100, 80, 18, 6, bodyD, { noSmile: true })}
        <path d="M86 94 Q100 88 114 94 Q106 110 100 112 Q94 110 86 94z" fill="#F2B04F" stroke="#B9782E" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M89 97 q11 4 22 0" fill="none" stroke="#B9782E" stroke-width="2"/>`,
      hat: [100, 50, .8], eyes: [100, 80, .9],
    };
  }

  function penguin(c) {
    const d = shade(c, -.45), beak = "#F2B04F", beakD = "#B9782E";
    return {
      svg: `<ellipse cx="84" cy="170" rx="13" ry="6" fill="${beak}" stroke="${beakD}" stroke-width="2.5"/><ellipse cx="116" cy="170" rx="13" ry="6" fill="${beak}" stroke="${beakD}" stroke-width="2.5"/>
        <path d="M54 112 Q30 128 36 152 Q52 140 60 128z M146 112 Q170 128 164 152 Q148 140 140 128z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="100" cy="130" rx="48" ry="40" fill="${c}" stroke="${d}" stroke-width="3"/>
        <ellipse cx="100" cy="138" rx="32" ry="30" fill="#FBFDFD"/>
        <circle cx="100" cy="78" r="40" fill="${c}" stroke="${d}" stroke-width="3"/>
        <path d="M100 66 Q82 54 70 68 Q62 88 78 100 Q100 110 122 100 Q138 88 130 68 Q118 54 100 66z" fill="#FBFDFD"/>
        <ellipse cx="84" cy="52" rx="12" ry="5" fill="#fff" opacity=".35" transform="rotate(-20 84 52)"/>
        ${face(100, 78, 15, 6, d, { noSmile: true })}
        <path d="M90 90 Q100 86 110 90 Q104 102 100 103 Q96 102 90 90z" fill="${beak}" stroke="${beakD}" stroke-width="2.5" stroke-linejoin="round"/>`,
      hat: [100, 44, .8], eyes: [100, 78, .8],
    };
  }

  function octopus(c) {
    const d = shade(c, -.4), l = shade(c, .4);
    const legs = ["M60 112 q-26 20 -14 44 q8 10 16 0", "M76 118 q-12 26 -2 44 q8 8 14 -2", "M94 120 q-4 28 4 46", "M106 120 q4 28 -4 46", "M124 118 q12 26 2 44 q-8 8 -14 -2", "M140 112 q26 20 14 44 q-8 10 -16 0"].join(" ");
    return {
      svg: `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${legs}" stroke="${d}" stroke-width="19"/><path d="${legs}" stroke="${c}" stroke-width="13"/></g>
        <path d="M52 112 Q48 34 100 32 Q152 34 148 112 Q100 128 52 112z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="80" cy="52" rx="15" ry="7" fill="#fff" opacity=".3" transform="rotate(-25 80 52)"/>
        <g fill="${l}" opacity=".8"><circle cx="122" cy="52" r="6"/><circle cx="134" cy="68" r="4"/><circle cx="66" cy="74" r="4"/></g>
        ${face(100, 86, 17, 6.5, d)}`,
      hat: [100, 40, .85], eyes: [100, 86, .9],
    };
  }

  const DRAW = { turtle, seal, crab, otter, fish, seagull, penguin, octopus };

  /* Accessories, drawn around (0,0). Hats sit with their bottom edge at y=0;
     goggles are centred between the eyes. */
  const HATS = {
    cap: `<path d="M-46 2 Q-46 -42 0 -42 Q46 -42 46 2 Z" fill="#2F7FA8" stroke="#1D4F69" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-46 2 Q0 -10 46 2" fill="none" stroke="#1D4F69" stroke-width="3"/>
      <path d="M30 -2 Q62 -4 74 10 L32 8 Z" fill="#1D4F69"/>
      <path d="M-20 -34 Q-4 -40 10 -36" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/>
      <circle cy="-42" r="5" fill="#FFC83D" stroke="#1D4F69" stroke-width="2"/>`,
    crown: `<path d="M-36 4 L-40 -34 L-18 -14 L0 -42 L18 -14 L40 -34 L36 4 Z" fill="#F5C64A" stroke="#A67C1F" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-36 -4 H36" stroke="#A67C1F" stroke-width="2.5"/>
      <circle cx="-40" cy="-36" r="4" fill="#fff"/><circle cy="-44" r="4.5" fill="#fff"/><circle cx="40" cy="-36" r="4" fill="#fff"/>
      <circle cx="0" cy="-14" r="5" fill="#E86FA0" stroke="#A67C1F" stroke-width="1.5"/>
      <circle cx="-20" cy="-12" r="3.5" fill="#1BBBE2"/><circle cx="20" cy="-12" r="3.5" fill="#1BBBE2"/>`,
    bow: `<g transform="translate(26 -4) rotate(18)">
      <path d="M0 0 Q-28 -26 -34 -4 Q-30 16 0 0 Z" fill="#F28CB1" stroke="#B5466F" stroke-width="3" stroke-linejoin="round"/>
      <path d="M0 0 Q28 -26 34 -4 Q30 16 0 0 Z" fill="#F28CB1" stroke="#B5466F" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-22 -8 q4 -6 10 -4 M22 -8 q-4 -6 -10 -4" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>
      <circle r="8" fill="#E86FA0" stroke="#B5466F" stroke-width="3"/></g>`,
    shell: `<g transform="translate(0 2)">
      <path d="M0 0 L-34 -14 Q-30 -48 0 -50 Q30 -48 34 -14 Z" fill="#F6D3B0" stroke="#B9875A" stroke-width="3" stroke-linejoin="round"/>
      <path d="M0 0 L-20 -44 M0 0 L0 -50 M0 0 L20 -44 M0 0 L-32 -28 M0 0 L32 -28" stroke="#D9A574" stroke-width="2.5"/>
      <path d="M-10 4 h20 l-4 8 h-12z" fill="#E7B98D" stroke="#B9875A" stroke-width="2.5" stroke-linejoin="round"/></g>`,
  };
  const GOGGLES = `<path d="M-60 0 H60" stroke="#3A5D70" stroke-width="4" stroke-linecap="round"/>
    <rect x="-44" y="-14" width="38" height="28" rx="13" fill="#BDE8F4" fill-opacity=".55" stroke="#3A5D70" stroke-width="4"/>
    <rect x="6" y="-14" width="38" height="28" rx="13" fill="#BDE8F4" fill-opacity=".55" stroke="#3A5D70" stroke-width="4"/>
    <path d="M-36 -6 l8 -4 M14 -6 l8 -4" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;

  function accessorySVG(accessory, animal) {
    if (accessory === "goggles") {
      const [x, y, s] = animal.eyes;
      return `<g transform="translate(${x} ${y}) scale(${s})">${GOGGLES}</g>`;
    }
    if (HATS[accessory]) {
      const [x, y, s] = animal.hat;
      return `<g transform="translate(${x} ${y}) scale(${s})">${HATS[accessory]}</g>`;
    }
    return "";
  }

  let uid = 0;
  function draw(options = {}) {
    const id = ANIMALS.some((a) => a.id === options.animal) ? options.animal : "turtle";
    const color = /^#[0-9A-Fa-f]{6}$/.test(options.color || "") ? options.color : "#1BBBE2";
    const animal = DRAW[id](color);
    const n = "av" + (++uid);
    return `<svg viewBox="0 0 200 180" role="img" aria-label="My Cove animal avatar">
      <defs>
        <radialGradient id="${n}bg" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#F7FDFF"/><stop offset="1" stop-color="#CFEFF7"/></radialGradient>
        <filter id="${n}sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#075384" flood-opacity=".18"/></filter>
      </defs>
      <rect width="200" height="180" rx="28" fill="url(#${n}bg)"/>
      <path d="M0 150 Q50 140 100 150 T200 150 V180 H0Z" fill="#A8E3F2" opacity=".5"/>
      <ellipse cx="100" cy="168" rx="60" ry="7" fill="#075384" opacity=".1"/>
      <g filter="url(#${n}sh)">${animal.svg}${accessorySVG(options.accessory, animal)}</g>
    </svg>`;
  }

  Cove.AvatarMaker = { ANIMALS, draw };
})(typeof window !== "undefined" ? window : globalThis);
