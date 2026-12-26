/*
 * The Teaching Cove: avatar maker.
 * Students design their own Cove animal: animal + colour + accessory + the cinema souvenirs and stage prizes that they have won.
 * Cove.AvatarMaker.draw({ animal, color, accessory, souvenirs: ["popcorn", "tophat", …] }) returns an SVG string.
 * bare: true = only the animal, without its background (it walks onto The Cove Stage).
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
    { id: "starfish", name: "Starfish" },
    { id: "cuttlefish", name: "Cuttlefish" },
  ];
  // Teachers have their own animals (bigger, wiser sea creatures) that students can't choose
  const TEACHER_ANIMALS = [
    { id: "whale", name: "Whale" },
    { id: "dolphin", name: "Dolphin" },
    { id: "walrus", name: "Walrus" },
    { id: "pelican", name: "Pelican" },
    { id: "puffin", name: "Puffin" },
    { id: "seahorse", name: "Seahorse" },
  ];
  // Teachers can wear several at once (e.g. glasses + bow tie + briefcase)
  const TEACHER_ACCESSORIES = [
    { id: "glasses", name: "Glasses" },
    { id: "mortarboard", name: "Graduation cap" },
    { id: "bowtie", name: "Bow tie" },
    { id: "lanyard", name: "Name badge" },
    { id: "briefcase", name: "Briefcase" },
    { id: "books", name: "Books" },
    { id: "mug", name: "Coffee mug" },
    { id: "apple", name: "Apple" },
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

  function starfish(c) {
    const d = shade(c, -.35), l = shade(c, .5);
    const pts = [];
    for (let i = 0; i < 10; i++) { const a = (-90 + i * 36) * Math.PI / 180, r = i % 2 ? 36 : 74; pts.push((100 + r * Math.cos(a)).toFixed(1) + " " + (100 + r * Math.sin(a)).toFixed(1)); }
    const star = "M" + pts.join(" L") + "Z";
    return {
      svg: `<path d="${star}" fill="${d}" stroke="${d}" stroke-width="24" stroke-linejoin="round"/>
        <path d="${star}" fill="${c}" stroke="${c}" stroke-width="17" stroke-linejoin="round"/>
        <g fill="${l}" opacity=".85"><circle cx="100" cy="42" r="3.5"/><circle cx="100" cy="56" r="3"/><circle cx="46" cy="86" r="3.5"/><circle cx="154" cy="86" r="3.5"/><circle cx="64" cy="150" r="3.5"/><circle cx="136" cy="150" r="3.5"/></g>
        ${face(100, 98, 14, 6.5, d)}`,
      hat: [100, 50, .62], eyes: [100, 98, .78], neck: [100, 126, .6, 0],
    };
  }

  function cuttlefish(c) {
    const d = shade(c, -.42), l = shade(c, .55);
    const arms = "M72 140 q-12 14 -6 28 M86 144 q-4 16 0 28 M100 146 v28 M114 144 q4 16 0 28 M128 140 q12 14 6 28";
    let fin = "";
    for (let i = 0; i <= 22; i++) {
      const a = i / 22 * Math.PI * 2, am = (i - .5) / 22 * Math.PI * 2;
      const p = [100 + 62 * Math.cos(a), 92 + 56 * Math.sin(a)], q = [100 + 68 * Math.cos(am), 92 + 62 * Math.sin(am)];
      fin += i ? ` Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${p[0].toFixed(1)} ${p[1].toFixed(1)}` : `M${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    }
    return {
      svg: `<g fill="none" stroke-linecap="round"><path d="${arms}" stroke="${d}" stroke-width="12"/><path d="${arms}" stroke="${c}" stroke-width="7"/></g>
        <path d="${fin}Z" fill="${l}" stroke="${d}" stroke-width="2.5" stroke-linejoin="round"/>
        <ellipse cx="100" cy="92" rx="52" ry="48" fill="${c}" stroke="${d}" stroke-width="3"/>
        <g fill="none" stroke="${d}" stroke-width="5" stroke-linecap="round" opacity=".3"><path d="M74 56 q6 10 0 20"/><path d="M90 48 q6 10 0 20"/><path d="M106 48 q6 10 0 20"/><path d="M122 56 q6 10 0 20"/></g>
        <ellipse cx="80" cy="62" rx="13" ry="6" fill="#fff" opacity=".35" transform="rotate(-20 80 62)"/>
        ${face(100, 96, 18, 7, d)}`,
      hat: [100, 46, .8], eyes: [100, 96, .9], neck: [100, 136, .7, 0],
    };
  }

  /* ---------- Teacher animals ----------
     Extra anchors: neck = [x, y, scale, badge offset] for the bow tie and name badge;
     front = drawn over the neck accessories (the pelican's beak). */
  function whale(c) {
    const d = shade(c, -.4), l = shade(c, .55);
    return {
      svg: `<path d="M150 100 Q168 76 166 56 Q176 64 192 58 Q186 74 174 80 Q178 98 160 112z" fill="${shade(c, -.12)}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M36 128 q-20 4 -28 20 q20 4 34 -8z M164 128 q20 4 28 20 q-20 4 -34 -8z" fill="${shade(c, -.12)}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M30 118 Q30 54 100 52 Q170 54 170 118 Q170 168 100 170 Q30 168 30 118z" fill="${c}" stroke="${d}" stroke-width="3"/>
        <path d="M50 130 Q100 148 150 130 Q144 166 100 168 Q56 166 50 130z" fill="${l}"/>
        <g fill="none" stroke="${d}" stroke-width="2" stroke-linecap="round" opacity=".3"><path d="M66 142 q34 11 68 0 M70 152 q30 9 60 0 M80 161 q20 5 40 0"/></g>
        <ellipse cx="72" cy="74" rx="17" ry="7" fill="#fff" opacity=".3" transform="rotate(-20 72 74)"/>
        <g fill="#fff" opacity=".55"><circle cx="30" cy="54" r="4"/><circle cx="22" cy="38" r="2.6"/><circle cx="28" cy="26" r="1.8"/></g>
        ${face(100, 96, 22, 6.5, d)}`,
      hat: [100, 56, .9], eyes: [100, 96, 1], neck: [100, 132, .72, 0],
    };
  }

  function dolphin(c) {
    const d = shade(c, -.4), l = shade(c, .55);
    return {
      svg: `<path d="M120 50 Q144 26 156 30 Q146 48 142 70z" fill="${shade(c, -.12)}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M146 154 Q170 150 178 132 Q184 148 196 150 Q182 164 160 166z" fill="${shade(c, -.12)}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M58 132 Q34 136 28 156 Q48 156 64 146z M142 132 Q166 136 172 156 Q152 156 136 146z" fill="${shade(c, -.12)}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="100" cy="146" rx="48" ry="28" fill="${c}" stroke="${d}" stroke-width="3"/>
        <ellipse cx="100" cy="152" rx="28" ry="18" fill="${l}"/>
        <circle cx="100" cy="80" r="42" fill="${c}" stroke="${d}" stroke-width="3"/>
        <ellipse cx="84" cy="56" rx="14" ry="6" fill="#fff" opacity=".3" transform="rotate(-20 84 56)"/>
        ${face(100, 78, 18, 6, d, { noSmile: true })}`,
      front: `<ellipse cx="100" cy="110" rx="24" ry="13" fill="${l}" stroke="${d}" stroke-width="3"/>
        <path d="M82 110 q18 9 36 0" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/>`,
      hat: [100, 42, .8], eyes: [100, 78, .88], neck: [100, 128, .7, 0],
    };
  }

  function walrus(c) {
    const d = shade(c, -.42), l = shade(c, .45), tusk = "#FFF8E6", tuskD = "#B9A57A";
    return {
      svg: `<path d="M50 150 q-22 -2 -30 14 q20 6 36 -4z M150 150 q22 -2 30 14 q-20 6 -36 -4z" fill="${shade(c, -.12)}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="100" cy="146" rx="58" ry="30" fill="${c}" stroke="${d}" stroke-width="3"/>
        <circle cx="100" cy="80" r="46" fill="${c}" stroke="${d}" stroke-width="3"/>
        <ellipse cx="84" cy="54" rx="14" ry="6" fill="#fff" opacity=".28" transform="rotate(-20 84 54)"/>
        ${face(100, 72, 17, 5.5, d, { noSmile: true })}`,
      front: `        <path d="M86 108 Q82 138 90 158 Q98 138 98 110z M114 108 Q118 138 110 158 Q102 138 102 110z" fill="${tusk}" stroke="${tuskD}" stroke-width="2.5" stroke-linejoin="round"/>
        <ellipse cx="87" cy="102" rx="17" ry="14" fill="${l}" stroke="${d}" stroke-width="2.5"/>
        <ellipse cx="113" cy="102" rx="17" ry="14" fill="${l}" stroke="${d}" stroke-width="2.5"/>
        <g fill="${d}" opacity=".5"><circle cx="80" cy="100" r="1.6"/><circle cx="86" cy="106" r="1.6"/><circle cx="92" cy="100" r="1.6"/><circle cx="108" cy="100" r="1.6"/><circle cx="114" cy="106" r="1.6"/><circle cx="120" cy="100" r="1.6"/></g>
        <g stroke="${d}" stroke-width="1.6" stroke-linecap="round" opacity=".6"><path d="M72 102 l-18 -4 M72 108 l-18 4 M128 102 l18 -4 M128 108 l18 4"/></g>
        <ellipse cx="100" cy="91" rx="9" ry="6" fill="#2B2B30"/>`,
      hat: [100, 38, .84], eyes: [100, 72, .82], neck: [100, 126, .7, 40],
    };
  }

  function pelican(c) {
    const d = shade(c, -.4), body = "#F7FAFA", bodyD = "#6E8790", beak = "#F2B04F", beakD = "#B9782E";
    return {
      svg: `<path d="M56 126 Q22 110 28 82 Q56 92 72 118z M144 126 Q178 110 172 82 Q144 92 128 118z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M84 170 l-6 8 M84 170 l2 9 M116 170 l6 8 M116 170 l-2 9" stroke="#E2A04A" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="100" cy="138" rx="50" ry="34" fill="${body}" stroke="${bodyD}" stroke-width="3"/>
        <path d="M88 34 q-4 -12 4 -16 M96 32 q0 -12 8 -14" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="100" cy="64" r="34" fill="${body}" stroke="${bodyD}" stroke-width="3"/>
        <ellipse cx="88" cy="44" rx="11" ry="5" fill="#fff" opacity=".9" transform="rotate(-20 88 44)"/>
        ${face(100, 60, 14, 5, bodyD, { noSmile: true })}`,
      front: `<path d="M93 80 Q74 114 94 150 L106 150 Q126 114 107 80z" fill="#F9D58A" stroke="${beakD}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M93 76 Q100 72 107 76 L103 150 Q100 156 97 150z" fill="${beak}" stroke="${beakD}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M100 80 V146" stroke="${beakD}" stroke-width="1.5" opacity=".6"/>`,
      hat: [100, 32, .7], eyes: [100, 60, .7], neck: [100, 104, .8, 36],
    };
  }

  function puffin(c) {
    const d = shade(c, -.45), feet = "#F07A3A", feetD = "#B34F1E";
    return {
      svg: `<ellipse cx="84" cy="170" rx="13" ry="6" fill="${feet}" stroke="${feetD}" stroke-width="2.5"/><ellipse cx="116" cy="170" rx="13" ry="6" fill="${feet}" stroke="${feetD}" stroke-width="2.5"/>
        <path d="M54 114 Q30 130 38 154 Q54 142 62 130z M146 114 Q170 130 162 154 Q146 142 138 130z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="100" cy="134" rx="50" ry="38" fill="${c}" stroke="${d}" stroke-width="3"/>
        <ellipse cx="100" cy="142" rx="34" ry="28" fill="#FBFDFD"/>
        <circle cx="100" cy="76" r="40" fill="${c}" stroke="${d}" stroke-width="3"/>
        <path d="M66 82 Q64 58 86 56 Q100 62 114 56 Q136 58 134 82 Q128 104 100 108 Q72 104 66 82z" fill="#F3F1EC"/>
        <ellipse cx="84" cy="48" rx="12" ry="5" fill="#fff" opacity=".35" transform="rotate(-20 84 48)"/>
        <path d="M76 66 l-4 -6 M124 66 l4 -6" stroke="#5D6B74" stroke-width="2.5" stroke-linecap="round"/>
        ${face(100, 74, 16, 6, d, { noSmile: true })}
        <path d="M88 86 Q100 80 112 86 L108 104 Q100 112 92 104z" fill="${feet}" stroke="${feetD}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M89 90 Q100 85 111 90" fill="none" stroke="#5D7C8C" stroke-width="4"/>
        <path d="M91 97 Q100 93 109 97" fill="none" stroke="#FFD166" stroke-width="2.5"/>`,
      hat: [100, 40, .8], eyes: [100, 74, .82], neck: [100, 118, .7, 0],
    };
  }

  function seahorse(c) {
    const d = shade(c, -.4), l = shade(c, .45);
    const tail = "M108 140 Q126 158 116 170 Q104 178 96 168 Q92 158 104 158";
    return {
      svg: `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${tail}" stroke="${d}" stroke-width="18"/><path d="${tail}" stroke="${c}" stroke-width="12"/></g>
        <path d="M78 98 Q56 92 58 112 Q66 122 82 114z" fill="${l}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M80 98 l-14 4 M80 106 l-16 8" stroke="${d}" stroke-width="1.6" opacity=".5"/>
        <path d="M88 44 Q70 70 76 104 Q82 132 104 148 L116 140 Q102 126 106 112 Q140 104 132 78 Q126 66 118 64 Z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <g fill="none" stroke="${l}" stroke-width="3" stroke-linecap="round" opacity=".8"><path d="M100 84 q14 2 26 -2 M98 96 q16 2 30 -2 M98 108 q8 2 14 0 M96 120 q6 2 10 0"/></g>
        <path d="M94 32 l2 -10 l6 8 l4 -10 l4 12" fill="${l}" stroke="${d}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M120 52 L150 56 Q158 58 154 66 L122 70z" fill="${c}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="104" cy="54" r="24" fill="${c}" stroke="${d}" stroke-width="3"/>
        <path d="M120 52 L124 70" stroke="${c}" stroke-width="5"/>
        <ellipse cx="94" cy="40" rx="9" ry="4" fill="#fff" opacity=".3" transform="rotate(-25 94 40)"/>
        <circle cx="110" cy="50" r="6.5" fill="#1E3440"/><circle cx="112.5" cy="47.5" r="2.5" fill="#fff"/>
        <ellipse cx="112" cy="64" rx="7" ry="4.5" fill="#F49A9A" opacity=".55"/>
        <path d="M148 66 q4 2 7 -1" fill="none" stroke="${d}" stroke-width="2.5" stroke-linecap="round"/>`,
      hat: [102, 32, .6], eyes: [108, 50, .52], neck: [100, 88, .6, 0],
    };
  }

  const DRAW = { turtle, seal, crab, otter, fish, seagull, penguin, octopus, starfish, cuttlefish, whale, dolphin, walrus, pelican, puffin, seahorse };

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

  // Teacher accessories
  HATS.mortarboard = `<path d="M-30 -14 V2 Q0 12 30 2 V-14" fill="#3A4652" stroke="#222B33" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-54 -20 L0 -40 L54 -20 L0 0 Z" fill="#2B3540" stroke="#222B33" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-20 -26 L0 -33 L18 -27" fill="none" stroke="#fff" stroke-width="2" opacity=".3" stroke-linecap="round"/>
      <path d="M0 -20 Q30 -18 42 -12 V12" fill="none" stroke="#F5C64A" stroke-width="3" stroke-linecap="round"/>
      <path d="M38 10 h8 l2 14 h-12z" fill="#F5C64A" stroke="#A67C1F" stroke-width="1.5"/>
      <circle cy="-20" r="4" fill="#F5C64A" stroke="#A67C1F" stroke-width="1.5"/>`;
  const GLASSES = `<g fill="#fff" fill-opacity=".22" stroke="#4A3426" stroke-width="4"><circle cx="-23" r="16"/><circle cx="23" r="16"/></g>
    <path d="M-7 -2 q7 -6 14 0 M-39 -3 L-54 -8 M39 -3 L54 -8" stroke="#4A3426" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M-32 -8 l7 -4 M14 -8 l7 -4" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>`;
  const BOWTIE = `<path d="M0 0 L-26 -14 Q-31 0 -26 14 Z M0 0 L26 -14 Q31 0 26 14 Z" fill="#7B5EA7" stroke="#4B3570" stroke-width="3" stroke-linejoin="round"/>
    <g fill="#fff" opacity=".55"><circle cx="-18" cy="-4" r="2.4"/><circle cx="-15" cy="7" r="2.4"/><circle cx="18" cy="-4" r="2.4"/><circle cx="15" cy="7" r="2.4"/></g>
    <rect x="-7" y="-8" width="14" height="16" rx="4" fill="#8E73B8" stroke="#4B3570" stroke-width="3"/>`;
  const lanyard = (dx) => `<path d="M-24 -10 Q${-12 + dx / 2} 16 ${dx} 30 M24 -10 Q${12 + dx / 2} 16 ${dx} 30" fill="none" stroke="#1BBBE2" stroke-width="4" stroke-linecap="round"/>
    <g transform="translate(${dx} 30)"><rect x="-15" y="0" width="30" height="36" rx="4" fill="#FFFDF8" stroke="#075384" stroke-width="2.5"/>
    <rect x="-15" y="0" width="30" height="9" rx="3" fill="#1BBBE2"/><rect x="-4" y="-3" width="8" height="6" rx="2" fill="#075384"/>
    <circle cy="18" r="5" fill="#A8E3F2"/><path d="M-9 28 h18 M-6 32 h12" stroke="#075384" stroke-width="2" stroke-linecap="round"/></g>`;
  const BRIEFCASE = `<g transform="translate(34 172)"><path d="M-10 -34 v-7 q0 -4 4 -4 h12 q4 0 4 4 v7" fill="none" stroke="#5A3A22" stroke-width="4"/>
    <rect x="-25" y="-34" width="50" height="34" rx="5" fill="#A0693A" stroke="#5A3A22" stroke-width="3"/>
    <path d="M-25 -21 H25" stroke="#5A3A22" stroke-width="2.5"/><path d="M-18 -30 h14" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round"/>
    <rect x="-5" y="-25" width="10" height="8" rx="2" fill="#F5C64A" stroke="#A67C1F" stroke-width="2"/></g>`;
  const BOOKS = `<g transform="translate(166 172)" stroke-width="2.5" stroke-linejoin="round">
    <rect x="-23" y="-10" width="46" height="10" rx="2" fill="#2F7FA8" stroke="#1D4F69"/><path d="M19 -8 v6" stroke="#fff" opacity=".7"/>
    <rect x="-19" y="-19" width="40" height="9" rx="2" fill="#E8A64B" stroke="#A86C1E"/><path d="M-15 -17 v5" stroke="#fff" opacity=".7"/>
    <rect x="-21" y="-28" width="42" height="9" rx="2" fill="#4FA37A" stroke="#2E6B4D"/><path d="M15 -26 v5" stroke="#fff" opacity=".7"/></g>`;
  const mug = (x, y) => `<g transform="translate(${x} ${y})"><path d="M8 -16 q9 0 9 7 q0 7 -9 7" fill="none" stroke="#6E8790" stroke-width="3"/>
    <rect x="-10" y="-22" width="19" height="22" rx="3" fill="#FFFDF8" stroke="#6E8790" stroke-width="2.5"/><rect x="-10" y="-14" width="19" height="5" fill="#1BBBE2"/>
    <path d="M-4 -26 q-3 -5 0 -9 q3 -4 0 -8 M3 -26 q-3 -5 0 -9" fill="none" stroke="#9BB3BD" stroke-width="2" stroke-linecap="round" opacity=".8"/></g>`;
  const apple = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 -14 q-10 -6 -14 4 q-2 10 8 10 q6 -2 6 -2 q0 0 6 2 q10 0 8 -10 q-4 -10 -14 -4z" fill="#E2574C" stroke="#A33A30" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M0 -14 q0 -6 3 -9" fill="none" stroke="#6B4A2E" stroke-width="2.5" stroke-linecap="round"/><path d="M3 -20 q8 -4 10 2 q-6 3 -10 -2z" fill="#6BBF6A" stroke="#3F8A3E" stroke-width="1.5"/>
    <ellipse cx="-6" cy="-8" rx="3" ry="2" fill="#fff" opacity=".5"/></g>`;

  function accessorySVG(accessory, animal) {
    if (accessory === "glasses") {
      const [x, y, s] = animal.eyes;
      return `<g transform="translate(${x} ${y}) scale(${s})">${GLASSES}</g>`;
    }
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

  // Things around the neck (name badge, bow tie) and things on the ground (briefcase, books, mug, apple)
  function neckSVG(list, animal) {
    const [x, y, s, dx] = animal.neck || animal.hat.slice(0, 2).concat([.7, 0]);
    const parts = (list.includes("lanyard") ? lanyard(dx || 0) : "") + (list.includes("bowtie") ? BOWTIE : "");
    return parts ? `<g transform="translate(${x} ${y}) scale(${s})">${parts}</g>` : "";
  }
  function groundSVG(list) {
    let out = list.includes("briefcase") ? BRIEFCASE : "";
    const books = list.includes("books"), hasMug = list.includes("mug"), hasApple = list.includes("apple");
    const base = books ? 144 : 172;
    if (books) out += BOOKS;
    if (hasMug) out += mug(hasApple ? 158 : 166, base);
    if (hasApple) out += apple(hasMug ? 184 : 166, base);
    return out;
  }

  /* Cinema souvenirs (Dec 25, 2026, Dr. Sapna): the prize for tickets at the Cove Cinema, one per level, never a gold one.
     Which one belongs to which level, and who has won it: Cove.SOUVENIRS + Cove.passport.souvenirs() in shared/passport.js.
     Prizes from The Cove Stage (for an own talk): microphone, flowers, top hat and curtains: Cove.STAGE_PRIZES + Cove.stage.prizes().
     Drawn around (0,0) = the middle of the bottom edge; the sunglasses are centred between the eyes; the curtains are the whole background.
     slot = where it goes: one thing on the left, right, eyes, head and back can be worn together (the top hat takes the place of a cap or crown). */
  const starPath = (cx, cy, R, r) => "M" + Array.from({ length: 10 }, (_, i) => { const a = (-90 + i * 36) * Math.PI / 180, q = i % 2 ? r : R; return (cx + q * Math.cos(a)).toFixed(1) + " " + (cy + q * Math.sin(a)).toFixed(1); }).join(" L") + "Z";
  const facets = (cx, cy, R, r) => ["#FFFFFF", "#D9EEF9", "#F2E8F8", "#FFFFFF", "#DDE8F2"].map((c, i) => {   // a diamond star: every point has a light and a dark half
    const at = (q, deg) => { const a = deg * Math.PI / 180; return (cx + q * Math.cos(a)).toFixed(1) + " " + (cy + q * Math.sin(a)).toFixed(1); }, d = -90 + i * 72;
    return `<path d="M${cx} ${cy} L${at(r, d - 36)} L${at(R, d)} Z" fill="${c}"/><path d="M${cx} ${cy} L${at(R, d)} L${at(r, d + 36)} Z" fill="#C3D6E6"/>`;
  }).join("");
  const SOUVENIRS = {
    popcorn: { slot: "right", art: `<g fill="#FFF7E0" stroke="#C59A55" stroke-width="2"><circle cx="-14" cy="-38" r="8"/><circle cx="14" cy="-38" r="8"/><circle cy="-45" r="10"/><circle cx="-9" cy="-34" r="7"/><circle cx="9" cy="-34" r="7"/></g>
      <path d="M-4 -48 q4 -4 8 0 M-17 -40 q3 -3 6 0 M11 -40 q3 -3 6 0" fill="none" stroke="#E3C184" stroke-width="2" stroke-linecap="round"/>
      <path d="M-21 -33 H21 L16 0 H-16 Z" fill="#FFFDF8"/><path d="M-21 -33 h8.4 L-9.6 0 H-16 Z M-4.2 -33 H4.2 L3.2 0 H-3.2 Z M12.6 -33 H21 L16 0 H9.6 Z" fill="#E2574C"/>
      <path d="M-21 -33 H21 L16 0 H-16 Z" fill="none" stroke="#A33A30" stroke-width="2.5" stroke-linejoin="round"/>` },
    drink: { slot: "left", art: `<path d="M4 -40 L9 -60 L20 -64" fill="none" stroke="#C9688F" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 -40 L9 -60 L20 -64" fill="none" stroke="#F7A8C6" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M-16 -38 H16 L12 0 H-12 Z" fill="#7FC8BC" stroke="#2F8577" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M-14.7 -26 q5 -5 10 0 t10 0 t9.4 -1 L13 -10 q-5 4 -9 0 t-9 0 t-8.2 1 Z" fill="#FFFDF8"/><rect x="-19" y="-44" width="38" height="8" rx="4" fill="#FFFDF8" stroke="#2F8577" stroke-width="2.5"/>` },
    sunglasses: { slot: "eyes", art: `<path d="M-40 -4 L-58 -9 M40 -4 L58 -9" stroke="#1D4D8A" stroke-width="5" stroke-linecap="round"/><path d="M-8 -3 q8 -7 16 0" fill="none" stroke="#1D4D8A" stroke-width="5" stroke-linecap="round"/>
      <path d="${starPath(-25, 1, 25, 13.5)} ${starPath(25, 1, 25, 13.5)}" fill="#1B3558" stroke="#2F6EB5" stroke-width="6" stroke-linejoin="round"/>
      <path d="M-35 -3 l8 -7 M15 -3 l8 -7" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".85"/>` },
    camera: { slot: "left", art: `<path d="M0 -28 L-16 0 M0 -28 L16 0 M0 -28 V-2" stroke="#4F5B64" stroke-width="4" stroke-linecap="round"/>
      <circle cx="-10" cy="-58" r="10" fill="#EEF1F3" stroke="#69737B" stroke-width="2.5"/><circle cx="9" cy="-60" r="10" fill="#EEF1F3" stroke="#69737B" stroke-width="2.5"/><g fill="#69737B"><circle cx="-10" cy="-58" r="3"/><circle cx="9" cy="-60" r="3"/></g>
      <path d="M17 -44 L29 -51 V-29 L17 -36 Z" fill="#8D979E" stroke="#4F5B64" stroke-width="2.5" stroke-linejoin="round"/><rect x="-20" y="-52" width="38" height="25" rx="5" fill="#C9D0D5" stroke="#4F5B64" stroke-width="2.5"/>
      <path d="M-14 -46 h14" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/><circle cx="10" cy="-35" r="3.2" fill="#E2574C"/>` },
    award: { slot: "right", art: `<path d="M-4 -26 L-7 -11 H7 L4 -26 Z" fill="#C3D6E6" stroke="#6F8BA6" stroke-width="2.5" stroke-linejoin="round"/><rect x="-17" y="-12" width="34" height="12" rx="3" fill="#2F6EB5" stroke="#1D4D8A" stroke-width="2.5"/><rect x="-8" y="-8.5" width="16" height="5" rx="1.5" fill="#EAF4FB"/>
      ${facets(0, -44, 24, 11.5)}<path d="${starPath(0, -44, 24, 11.5)}" fill="none" stroke="#6F8BA6" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M22 -66 v8 M18 -62 h8 M-22 -30 v6 M-25 -27 h6" stroke="#8EB6D6" stroke-width="2" stroke-linecap="round"/>` },
  };
  const flower = (x, y, c, d) => `<g transform="translate(${x} ${y})"><g fill="${c}" stroke="${d}" stroke-width="1.6">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(6 * Math.sin(a * Math.PI / 180)).toFixed(1)}" cy="${(-6 * Math.cos(a * Math.PI / 180)).toFixed(1)}" r="5"/>`).join("")}</g><circle r="4" fill="#FFF7E0" stroke="${d}" stroke-width="1.4"/></g>`;
  Object.assign(SOUVENIRS, {
    microphone: { slot: "right", art: `<path d="M0 -4 V-44" stroke="#7E8A93" stroke-width="4.5" stroke-linecap="round"/><path d="M-17 -3 q0 -7 17 -7 q17 0 17 7 q0 4 -17 4 q-17 0 -17 -4Z" fill="#4F5B64" stroke="#36414A" stroke-width="2"/>
      <g transform="translate(0 -44) rotate(-24)"><path d="M-5 4 H5 L7.5 -16 H-7.5 Z" fill="#2B3A46" stroke="#1B2730" stroke-width="2.2" stroke-linejoin="round"/><rect x="-9.5" y="-20.5" width="19" height="6" rx="2.5" fill="#1BBBE2" stroke="#0E7F9E" stroke-width="2"/>
      <circle cy="-30" r="12" fill="#DCE3E8" stroke="#69737B" stroke-width="2.4"/><path d="M-10.5 -34 H10.5 M-11.5 -28.5 H11.5 M-5 -40.5 V-19.5 M1 -41.5 V-18.8 M7 -39.5 V-21" stroke="#98A3AB" stroke-width="1.5"/><path d="M-7 -36 q3 -4 7 -4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></g>` },
    flowers: { slot: "left", art: `<path d="M-14 -34 q-12 -4 -13 -14 q11 0 15 9 M15 -34 q12 -4 13 -14 q-11 0 -15 9" fill="#6BBF8A" stroke="#33805A" stroke-width="2" stroke-linejoin="round"/>
      ${flower(-13, -42, "#F7A8C6", "#C9688F")}${flower(13, -42, "#FFB48A", "#C9703F")}${flower(0, -52, "#fff", "#8FB4C6")}${flower(-6, -34, "#8AD6EC", "#2F8FAF")}${flower(8, -33, "#F58FA8", "#B5466F")}
      <path d="M-21 -32 Q0 -20 21 -32 L7 0 H-7 Z" fill="#FDFBFF" stroke="#9FB3C2" stroke-width="2.4" stroke-linejoin="round"/><path d="M-12 -26 L-3 -3 M12 -26 L3 -3" stroke="#D5E1EA" stroke-width="2" stroke-linecap="round"/>
      <path d="M-10 -12 H10" stroke="#C9688F" stroke-width="5"/><path d="M0 -12 q-11 -9 -13 -1 q0 7 13 1 q11 -9 13 -1 q0 7 -13 1Z" fill="#F7A8C6" stroke="#C9688F" stroke-width="1.8" stroke-linejoin="round"/>` },
    tophat: { slot: "head", art: `<path d="M-27 -4 L-31 -47 Q0 -55 31 -47 L27 -4 Z" fill="#33424E" stroke="#1B2730" stroke-width="3" stroke-linejoin="round"/><ellipse cy="-48" rx="30.5" ry="5" fill="#465967" stroke="#1B2730" stroke-width="2.5"/>
      <path d="M-28.4 -19 Q0 -10 28.4 -19 L27 -4 Q0 6 -27 -4 Z" fill="#8AD6EC" stroke="#1B2730" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M-46 -5 Q-38 -12 -27 -7 Q0 2 27 -7 Q38 -12 46 -5 Q30 11 0 11 Q-30 11 -46 -5Z" fill="#33424E" stroke="#1B2730" stroke-width="3" stroke-linejoin="round"/><path d="M-21 -40 L-19 -25" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".4"/>` },
    curtains: { slot: "back", art: "curtains" },
  });
  // The student's own stage: spotlight, wooden floor and curtains instead of the sea. The same colours as stage.html (light sky and navy) (w x h, for the avatar and the small picture on the shelf)
  const curtain = `<path d="M0 0 H47 Q46 62 27 106 Q17 130 0 141 Z" fill="#1F4E79" stroke="#0D2740" stroke-width="2.5"/><path d="M12 0 Q12 70 5 134 M25 0 Q25 64 14 122 M37 0 Q37 56 23 106" fill="none" stroke="#2F659A" stroke-width="3"/><path d="M0 100 Q18 104 30 98" fill="none" stroke="#FFFDF8" stroke-width="5"/>`;
  const stageScene = (n) => `<defs><radialGradient id="${n}st" cx=".5" cy=".5" r=".72"><stop offset="0" stop-color="#FFFDF8"/><stop offset=".5" stop-color="#D0E7F0"/><stop offset="1" stop-color="#5B95AE"/></radialGradient><clipPath id="${n}cp"><rect width="200" height="180" rx="28"/></clipPath></defs>
    <g clip-path="url(#${n}cp)"><rect width="200" height="180" fill="url(#${n}st)"/><path d="M84 -10 H116 L172 160 H28 Z" fill="#fff" opacity=".38"/><rect y="148" width="200" height="32" fill="#C49A73"/><path d="M0 148 H200 M0 163 H200 M46 148 L36 163 M100 148 V163 M154 148 L164 163 M66 163 L58 180 M134 163 L142 180" stroke="#9A7350" stroke-width="2"/>
    <ellipse cx="100" cy="166" rx="66" ry="10" fill="#fff" opacity=".42"/>${curtain}<g transform="matrix(-1 0 0 1 200 0)">${curtain}</g>
    <path d="M-2 -2 H202 V12 q-12.75 15 -25.5 0 q-12.75 15 -25.5 0 q-12.75 15 -25.5 0 q-12.75 15 -25.5 0 q-12.75 15 -25.5 0 q-12.75 15 -25.5 0 q-12.75 15 -25.5 0 q-12.75 15 -25.5 0Z" fill="#285B8C" stroke="#0D2740" stroke-width="2.5"/></g>`;
  const known = (id) => (Object.prototype.hasOwnProperty.call(SOUVENIRS, id) ? SOUVENIRS[id] : null);
  // At most one per place (left, right, eyes, head, back)
  function chosen(list) {
    const by = {};
    [].concat(list || []).forEach((id) => { const s = known(id); if (s && !by[s.slot]) by[s.slot] = s.art; });
    return by;
  }
  let uid = 0;
  // One souvenir alone, for the shelves (cinema, stage, profile page)
  const ALONE = { eyes: "translate(40 42) scale(.62)", head: "translate(40 61) scale(.82)" };
  function souvenir(id) {
    const s = known(id); if (!s) return "";
    if (s.slot === "back") return `<svg viewBox="0 0 80 80" aria-hidden="true"><g transform="translate(0 4) scale(.4)">${stageScene("av" + (++uid))}</g></svg>`;
    return `<svg viewBox="0 0 80 80" aria-hidden="true"><g transform="${id === "microphone" ? "translate(47 76) scale(.86)" : ALONE[s.slot] || "translate(" + (id === "camera" ? 36 : 40) + " 75)"}">${s.art}</g></svg>`;
  }

  const ALL_IDS = ANIMALS.concat(TEACHER_ANIMALS).map((a) => a.id);
  function draw(options = {}) {
    const id = ALL_IDS.includes(options.animal) ? options.animal : "turtle";
    const color = /^#[0-9A-Fa-f]{6}$/.test(options.color || "") ? options.color : "#1BBBE2";
    const animal = DRAW[id](color);
    const list = [].concat(options.accessories || [], options.accessory || []).filter((a) => typeof a === "string");
    const extra = chosen(options.souvenirs), [ex, ey, es] = animal.eyes;
    const shades = extra.eyes ? `<g transform="translate(${ex} ${ey}) scale(${es})">${extra.eyes}</g>` : "", shadesOnTop = ey < animal.hat[1];   // the crab's eyes are above its hat
    const worn = neckSVG(list, animal) + (animal.front || "") + groundSVG(list) +
      (extra.left ? `<g transform="translate(34 173)">${extra.left}</g>` : "") + (extra.right ? `<g transform="translate(${id === "fish" && [].concat(options.souvenirs).includes("microphone") ? 183 : 166} 173)">${extra.right}</g>` : "") +   // the fish looks to the right: the microphone goes in front of its mouth
      (shades ? (shadesOnTop ? "" : shades) : list.filter((a) => a === "glasses" || a === "goggles").map((a) => accessorySVG(a, animal)).join("")) +   // sunglasses instead of the goggles
      (extra.head ? `<g transform="translate(${animal.hat[0]} ${animal.hat[1]}) scale(${Math.min(animal.hat[2], (animal.hat[1] - 1) / 54).toFixed(2)})">${extra.head}</g>`   // a tall hat: smaller where there isn't enough room above the head
       : list.filter((a) => HATS[a]).slice(0, 1).map((a) => accessorySVG(a, animal)).join("")) + (shadesOnTop ? shades : "");
    const n = "av" + (++uid);
    return `<svg viewBox="0 0 200 180" role="img" aria-label="My Cove animal avatar">
      <defs>
        <radialGradient id="${n}bg" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#F7FDFF"/><stop offset="1" stop-color="#CFEFF7"/></radialGradient>
        <filter id="${n}sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#075384" flood-opacity=".18"/></filter>
      </defs>
      ${options.bare ? "" : extra.back ? stageScene(n) : `<rect width="200" height="180" rx="28" fill="url(#${n}bg)"/>
      <path d="M0 150 Q50 140 100 150 T200 150 V180 H0Z" fill="#A8E3F2" opacity=".5"/>`}
      <ellipse cx="100" cy="168" rx="60" ry="7" fill="#075384" opacity=".1"/>
      <g filter="url(#${n}sh)">${animal.svg}${worn}</g>
    </svg>`;
  }

  Cove.AvatarMaker = { ANIMALS, TEACHER_ANIMALS, TEACHER_ACCESSORIES, draw, souvenir, souvenirSlot: (id) => (known(id) || {}).slot || null, isTeacherAnimal: (id) => TEACHER_ANIMALS.some((a) => a.id === id) };
})(typeof window !== "undefined" ? window : globalThis);
