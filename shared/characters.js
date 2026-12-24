/*
 * The Cove cast: original characters drawn as SVG.
 * Usage: Cove.chars.pebble({ shell: "#1BBBE2" })  -> SVG markup string
 *        Cove.cast  -> list of characters with names and roles
 * Animated parts have classes: .blink (eyes), .wave (raised arm/claw), .bob (whole body)
 */
(function (global) {
  "use strict";

  const SHELLS = {
    cove:  ["#1BBBE2", "#0E8FB3"],
    foam:  ["#A8E3F2", "#5CC3DE"],
    sand:  ["#E8C9A0", "#C99C6E"],
    gold:  ["#F6C453", "#D99A1E"],
    mint:  ["#7FD8B6", "#3EAA85"],
    lilac: ["#C3B1E8", "#8E74C8"],
    coral: ["#F7A9A0", "#E07A70"],
    night: ["#3C5A8A", "#22375A"],
  };

  const eye = (x, y, r = 11) => `
    <circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#2B2B2B" stroke-width="2.5"/>
    <circle cx="${x + 1.5}" cy="${y + 1.5}" r="${r * 0.5}" fill="#2B2B2B"/>
    <circle cx="${x + 3.5}" cy="${y - 1.5}" r="${r * 0.2}" fill="#fff"/>`;

  function pebble(opts = {}) {
    const [shell, shellDark] = SHELLS[opts.shell] || SHELLS.cove;
    const body = "#F6A35C", bodyDark = "#E07B39";
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-pebble" role="img" aria-label="Henry the hermit crab">
  <ellipse cx="104" cy="186" rx="66" ry="8" fill="#000" opacity=".12"/>
  <g class="bob">
    <g stroke="${bodyDark}" stroke-width="7" stroke-linecap="round" fill="none">
      <path d="M66 160 L54 180"/><path d="M82 164 L76 184"/><path d="M100 164 L104 184"/><path d="M116 160 L126 180"/>
    </g>
    <g class="shell">
      <path d="M92 158 C 70 112, 96 46, 150 46 C 186 46, 198 90, 184 124 C 172 152, 138 166, 92 158 Z" fill="${shell}"/>
      <path d="M150 58 C 178 62 186 100 168 122 C 152 140 118 138 114 112 C 110 92 130 80 146 90 C 158 98 152 116 140 112"
            fill="none" stroke="${shellDark}" stroke-width="6" stroke-linecap="round"/>
      <path d="M106 86 C 112 70 124 60 138 56" stroke="#fff" opacity=".55" stroke-width="5" fill="none" stroke-linecap="round"/>
    </g>
    <ellipse cx="80" cy="140" rx="42" ry="28" fill="${body}"/>
    <g stroke="${body}" stroke-width="7" stroke-linecap="round"><path d="M70 120 L62 82"/><path d="M90 118 L96 80"/></g>
    <g class="blink">${eye(61, 74)}${eye(97, 72)}</g>
    <path d="M68 146 Q 80 156 92 146" stroke="#7A3B12" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <circle cx="58" cy="140" r="6" fill="#F4887A" opacity=".55"/><circle cx="102" cy="140" r="6" fill="#F4887A" opacity=".55"/>
    <g class="wave" style="transform-origin:48px 132px">
      <path d="M46 132 L30 112" stroke="${body}" stroke-width="9" stroke-linecap="round"/>
      <path d="M30 116 C 12 112 10 88 26 82 C 30 92 36 96 42 94 C 44 106 40 116 30 116 Z" fill="${body}" stroke="${bodyDark}" stroke-width="2.5"/>
      <path d="M26 82 C 36 76 46 82 44 92" fill="${body}" stroke="${bodyDark}" stroke-width="2.5"/>
    </g>
    <g>
      <path d="M114 150 L130 156" stroke="${body}" stroke-width="8" stroke-linecap="round"/>
      <ellipse cx="136" cy="158" rx="11" ry="9" fill="${body}" stroke="${bodyDark}" stroke-width="2.5"/>
    </g>
  </g>
</svg>`;
  }

  function otto() {
    const fur = "#9C6B45", furDark = "#7A4F2E", belly = "#EBD3B4", hat = "#CFA878", hatDark = "#A98252";
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-otto" role="img" aria-label="Inspector Otto the otter">
  <ellipse cx="100" cy="188" rx="56" ry="7" fill="#000" opacity=".12"/>
  <g class="bob">
    <path d="M140 170 C 176 172 186 150 176 134" stroke="${fur}" stroke-width="14" fill="none" stroke-linecap="round"/>
    <path d="M58 178 C 50 120 62 92 100 92 C 138 92 150 120 142 178 Z" fill="${fur}"/>
    <path d="M74 178 C 70 136 80 116 100 116 C 120 116 130 136 126 178 Z" fill="${belly}"/>
    <ellipse cx="78" cy="182" rx="14" ry="7" fill="${furDark}"/><ellipse cx="122" cy="182" rx="14" ry="7" fill="${furDark}"/>
    <circle cx="66" cy="50" r="10" fill="${furDark}"/><circle cx="134" cy="50" r="10" fill="${furDark}"/>
    <ellipse cx="100" cy="72" rx="42" ry="36" fill="${fur}"/>
    <ellipse cx="100" cy="88" rx="26" ry="18" fill="${belly}"/>
    <g class="blink">${eye(84, 70, 9)}${eye(116, 70, 9)}</g>
    <ellipse cx="100" cy="82" rx="7" ry="5" fill="#3A2416"/>
    <path d="M92 92 Q 100 98 108 92" stroke="#3A2416" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g stroke="#5A3A22" stroke-width="1.6" stroke-linecap="round"><path d="M78 86 L60 82"/><path d="M78 90 L60 92"/><path d="M122 86 L140 82"/><path d="M122 90 L140 92"/></g>
    <path d="M58 48 C 60 18 140 18 142 48 Z" fill="${hat}"/>
    <path d="M52 50 C 76 42 124 42 148 50 C 124 56 76 56 52 50 Z" fill="${hatDark}"/>
    <g stroke="${hatDark}" stroke-width="2" opacity=".7"><path d="M80 24 L80 46"/><path d="M100 20 L100 46"/><path d="M120 24 L120 46"/><path d="M62 36 L138 36"/></g>
    <circle cx="100" cy="20" r="5" fill="${hatDark}"/>
    <g class="wave" style="transform-origin:140px 128px">
      <path d="M138 128 L156 108" stroke="${fur}" stroke-width="12" stroke-linecap="round"/>
      <path d="M160 104 L172 88" stroke="#5A3A22" stroke-width="6" stroke-linecap="round"/>
      <circle cx="180" cy="74" r="17" fill="#A8E3F2" fill-opacity=".55" stroke="#075384" stroke-width="5"/>
      <path d="M172 68 Q 176 62 184 62" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>
    <path d="M62 128 L70 150" stroke="${fur}" stroke-width="12" stroke-linecap="round"/>
  </g>
</svg>`;
  }

  function marina() {
    const skin = "#778F9B", skinLight = "#B4C8D0", skinDark = "#536B78", belly = "#E8ECEA";
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-marina" role="img" aria-label="Samantha the seal singer">
  <defs>
    <radialGradient id="samantha-coat" cx="36%" cy="22%" r="80%"><stop offset="0" stop-color="${skinLight}"/><stop offset=".58" stop-color="${skin}"/><stop offset="1" stop-color="${skinDark}"/></radialGradient>
  </defs>
  <ellipse cx="100" cy="188" rx="68" ry="8" fill="#000" opacity=".12"/>
  <g class="bob">
    <path d="M48 178 C32 166 24 150 29 138 C47 144 60 158 68 174Z" fill="${skinDark}" stroke="#405864" stroke-width="2.5"/>
    <path d="M152 178 C168 166 176 150 171 138 C153 144 140 158 132 174Z" fill="${skinDark}" stroke="#405864" stroke-width="2.5"/>
    <path d="M54 178 C46 126 60 78 100 74 C140 78 154 126 146 178 C124 190 76 190 54 178Z" fill="url(#samantha-coat)" stroke="${skinDark}" stroke-width="3"/>
    <path d="M78 176 C74 146 82 118 100 112 C118 118 126 146 122 176 C111 182 89 182 78 176Z" fill="${belly}" opacity=".92"/>
    <ellipse cx="100" cy="84" rx="49" ry="44" fill="url(#samantha-coat)" stroke="${skinDark}" stroke-width="3"/>
    <ellipse cx="100" cy="101" rx="29" ry="20" fill="${belly}" opacity=".78"/>
    <g fill="${skinDark}" opacity=".48"><circle cx="64" cy="74" r="2.5"/><circle cx="70" cy="57" r="2"/><circle cx="128" cy="56" r="2"/><circle cx="137" cy="76" r="2.5"/><circle cx="58" cy="128" r="2"/><circle cx="142" cy="132" r="2.2"/></g>
    <g class="blink"><ellipse cx="82" cy="79" rx="9" ry="11" fill="#fff"/><ellipse cx="118" cy="79" rx="9" ry="11" fill="#fff"/><circle cx="84" cy="80" r="4.5" fill="#26343A"/><circle cx="116" cy="80" r="4.5" fill="#26343A"/><circle cx="86" cy="77" r="1.4" fill="#fff"/><circle cx="118" cy="77" r="1.4" fill="#fff"/></g>
    <ellipse cx="100" cy="98" rx="8" ry="6" fill="#26343A"/><path d="M92 105 Q100 112 108 105" fill="none" stroke="#4A626D" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="72" cy="101" r="6" fill="#F2B1B1" opacity=".38"/><circle cx="128" cy="101" r="6" fill="#F2B1B1" opacity=".38"/>
    <g stroke="#4A626D" stroke-width="1.5" stroke-linecap="round"><path d="M90 101L69 96M90 104L68 106M110 101L131 96M110 104L132 106"/></g>
    <path d="M68 132 C52 126 42 135 38 148" fill="none" stroke="${skinDark}" stroke-width="12" stroke-linecap="round"/>
    <g class="wave" style="transform-origin:38px 148px"><rect x="31" y="104" width="9" height="36" rx="4" fill="#313131" transform="rotate(-12 35 122)"/><ellipse cx="36" cy="98" rx="11" ry="14" fill="#313131"/><g fill="#A8E3F2" stroke="#075384" stroke-width="1"><circle cx="31" cy="94" r="2"/><circle cx="40" cy="94" r="2"/><circle cx="36" cy="102" r="2"/></g></g>
    <path d="M132 132 C148 126 158 135 162 148" fill="none" stroke="${skinDark}" stroke-width="12" stroke-linecap="round"/>
  </g>
</svg>`;
  }

  function gus() {
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-gus" role="img" aria-label="Sadie the baby seagull pilot">
  <ellipse cx="100" cy="188" rx="58" ry="7" fill="#000" opacity=".12"/>
  <g class="bob">
    <path d="M84 166 L78 184 M70 186 L86 186 M116 166 L122 184 M114 186 L130 186" fill="none" stroke="#D98A32" stroke-width="5" stroke-linecap="round"/>
    <path d="M54 132 C34 120 24 102 30 88 C52 92 68 106 72 124Z" fill="#AAB8BF" stroke="#879BA5" stroke-width="2"/>
    <path d="M146 132 C166 120 176 102 170 88 C148 92 132 106 128 124Z" fill="#AAB8BF" stroke="#879BA5" stroke-width="2"/>
    <path d="M52 176 C54 144 66 120 100 116 C134 120 146 144 148 176 C126 188 74 188 52 176Z" fill="#FBFCFA" stroke="#CAD5DA" stroke-width="2.5"/>
    <g fill="#DEE5E7"><circle cx="74" cy="150" r="10"/><circle cx="126" cy="150" r="10"/><circle cx="66" cy="166" r="9"/><circle cx="134" cy="166" r="9"/></g>
    <ellipse cx="100" cy="82" rx="40" ry="39" fill="#FCFDFB" stroke="#CAD5DA" stroke-width="2.5"/>
    <path d="M68 78 C64 56 76 38 100 36 C124 38 136 56 132 78 C116 66 84 66 68 78Z" fill="#FCFDFB"/>
    <g fill="#EDF1F1"><circle cx="78" cy="55" r="8"/><circle cx="92" cy="48" r="8"/><circle cx="108" cy="48" r="8"/><circle cx="122" cy="56" r="8"/></g>
    <path d="M61 54 Q100 30 139 54 L133 68 Q100 56 67 68Z" fill="#A87448" stroke="#8B5E3C" stroke-width="2.5"/>
    <path d="M68 54 Q100 43 132 54" fill="none" stroke="#C79569" stroke-width="3"/>
    <path d="M61 54 L54 44 M139 54 L146 44" fill="none" stroke="#8B5E3C" stroke-width="6" stroke-linecap="round"/>
    <g fill="#A8E3F2" stroke="#075384" stroke-width="4"><circle cx="81" cy="48" r="11"/><circle cx="119" cy="48" r="11"/></g>
    <path d="M92 48 Q100 44 108 48" fill="none" stroke="#075384" stroke-width="3.5"/>
    <g class="blink"><ellipse cx="84" cy="82" rx="9" ry="11" fill="#fff"/><ellipse cx="116" cy="82" rx="9" ry="11" fill="#fff"/><circle cx="86" cy="84" r="4.5" fill="#26343A"/><circle cx="114" cy="84" r="4.5" fill="#26343A"/><circle cx="88" cy="81" r="1.4" fill="#fff"/><circle cx="116" cy="81" r="1.4" fill="#fff"/></g>
    <circle cx="72" cy="102" r="5" fill="#F2B1B1" opacity=".55"/><circle cx="128" cy="102" r="5" fill="#F2B1B1" opacity=".55"/>
    <path d="M86 96 Q100 101 114 96 L128 102 L100 112 L72 102Z" fill="#F4C64A" stroke="#D79A1F" stroke-width="2.5"/>
    <path d="M72 119 Q100 132 128 119 L132 132 Q100 144 68 132Z" fill="#1BBBE2"/>
  </g>
</svg>`;
  }

  function tilly() {
    const skin = "#86B98A", skinLight = "#B8D29C", skinDark = "#5E8E67", shell = "#5F9877", shellDark = "#3E7057";
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-tilly" role="img" aria-label="Tess the sea turtle">
  <defs>
    <radialGradient id="tess-shell" cx="43%" cy="30%" r="78%"><stop offset="0" stop-color="#86B797"/><stop offset=".7" stop-color="${shell}"/><stop offset="1" stop-color="${shellDark}"/></radialGradient>
  </defs>
  <ellipse cx="100" cy="188" rx="72" ry="8" fill="#000" opacity=".12"/>
  <g class="bob">
    <path d="M48 150 C29 142 18 128 22 116 C39 118 50 128 58 140Z" fill="${skin}" stroke="${skinDark}" stroke-width="3"/>
    <path d="M152 150 C171 142 182 128 178 116 C161 118 150 128 142 140Z" fill="${skin}" stroke="${skinDark}" stroke-width="3"/>
    <ellipse cx="62" cy="169" rx="21" ry="13" fill="${skin}" stroke="${skinDark}" stroke-width="3" transform="rotate(-12 62 169)"/>
    <ellipse cx="138" cy="169" rx="21" ry="13" fill="${skin}" stroke="${skinDark}" stroke-width="3" transform="rotate(12 138 169)"/>
    <path d="M38 158 C38 104 66 78 100 78 C134 78 162 104 162 158 C146 174 54 174 38 158Z" fill="url(#tess-shell)" stroke="${shellDark}" stroke-width="3"/>
    <g fill="none" stroke="#4F8064" stroke-width="2.5" stroke-linejoin="round">
      <path d="M100 84 L119 102 L114 126 L100 142 L86 126 L81 102Z"/><path d="M81 102 L60 96 L44 112 L66 126 L86 126"/><path d="M119 102 L140 96 L156 112 L134 126 L114 126"/><path d="M66 126 L58 146 L78 158 L86 126"/><path d="M134 126 L142 146 L122 158 L114 126"/><path d="M100 142 L100 162"/>
    </g>
    <g fill="#A8C77F" stroke="#557D60" stroke-width="1" opacity=".7"><ellipse cx="100" cy="108" rx="7" ry="5"/><ellipse cx="70" cy="110" rx="8" ry="5"/><ellipse cx="130" cy="110" rx="8" ry="5"/><ellipse cx="100" cy="138" rx="8" ry="5"/></g>
    <path d="M52 112 C35 103 35 82 50 68 C66 53 91 57 98 76 C105 96 88 112 52 112Z" fill="${skinLight}" stroke="${skinDark}" stroke-width="3"/>
    <g fill="none" stroke="#739F76" stroke-width="1.4" opacity=".8"><path d="M54 105l-8-18M64 108l-4-20M74 107l2-20M84 105l8-16M94 101l11-10"/></g>
    <g class="blink">${eye(61, 82, 8)}${eye(84, 79, 8)}</g>
    <path d="M64 96 Q73 103 82 94" fill="none" stroke="#4E754F" stroke-width="3" stroke-linecap="round"/>
    <circle cx="54" cy="92" r="4.5" fill="#F4A3B4" opacity=".5"/>
  </g>
</svg>`;
  }

  function finn() {
    const shell = "#D98A5B", shellDark = "#A85E38", leg = "#ECA76F";
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-finn" role="img" aria-label="Finn the boy crab, host of Splash Dash">
  <ellipse cx="100" cy="188" rx="66" ry="8" fill="#000" opacity=".12"/>
  <g class="bob">
    <ellipse cx="100" cy="126" rx="58" ry="46" fill="${shell}" stroke="${shellDark}" stroke-width="3"/>
    <path d="M58 118 C45 108 34 108 28 116 M142 118 C155 108 166 108 172 116" fill="none" stroke="${leg}" stroke-width="10" stroke-linecap="round"/>
    <path d="M48 151 L34 172 M152 151 L166 172" fill="none" stroke="${leg}" stroke-width="9" stroke-linecap="round"/>
    <path d="M38 112 C20 102 16 82 28 72 C39 82 48 92 50 104" fill="${leg}" stroke="${shellDark}" stroke-width="3"/>
    <path d="M162 112 C 180 102 184 82 172 72 C161 82 152 92 150 104" fill="${leg}" stroke="${shellDark}" stroke-width="3"/>
    <g stroke="${shellDark}" stroke-width="5" stroke-linecap="round"><path d="M78 94 L76 68"/><path d="M122 94 L124 68"/></g>
    <circle cx="76" cy="64" r="11" fill="#fff" stroke="#313131" stroke-width="2.5"/><circle cx="124" cy="64" r="11" fill="#fff" stroke="#313131" stroke-width="2.5"/>
    <circle cx="78" cy="65" r="4" fill="#313131"/><circle cx="122" cy="65" r="4" fill="#313131"/>
    <path d="M82 132 Q100 144 118 132" fill="none" stroke="#713B28" stroke-width="4" stroke-linecap="round"/>
    <path d="M74 106 Q100 92 126 106" fill="none" stroke="#F5C39B" stroke-width="4" stroke-linecap="round" opacity=".75"/>
  </g>
</svg>`;
  }

  // Five-pointed star with soft, rounded points (centre cx, cy)
  function starPath(cx, cy, outer, inner, rot = -90) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (rot + i * 36) * Math.PI / 180, r = i % 2 ? inner : outer;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return "M" + pts.map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join(" L") + "Z";
  }

  // Stella the Starfish: a Broadway dreamer who works in a New York deli between auditions
  function stella() {
    const skin = "#F59A7B", skinDark = "#C9664A", dots = "#FFD3B8";
    const star = starPath(100, 112, 84, 40);
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-stella" role="img" aria-label="Stella the starfish, Broadway dreamer">
  <ellipse cx="100" cy="190" rx="70" ry="8" fill="#000" opacity=".12"/>
  <g class="bob">
    <path d="${star}" fill="${skinDark}" stroke="${skinDark}" stroke-width="26" stroke-linejoin="round"/>
    <path d="${star}" fill="${skin}" stroke="${skin}" stroke-width="18" stroke-linejoin="round"/>
    <g fill="${dots}" opacity=".9"><circle cx="100" cy="46" r="4"/><circle cx="100" cy="62" r="3.5"/><circle cx="42" cy="96" r="3.5"/><circle cx="56" cy="100" r="3"/><circle cx="158" cy="96" r="3.5"/><circle cx="144" cy="100" r="3"/><circle cx="62" cy="166" r="3.5"/><circle cx="70" cy="152" r="3"/><circle cx="138" cy="166" r="3.5"/><circle cx="130" cy="152" r="3"/></g>
    <path d="M84 138 L116 138 L122 172 Q100 180 78 172 Z" fill="#FFFDF8" stroke="#D9C9B8" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M84 140 Q100 132 116 140" fill="none" stroke="#E4574C" stroke-width="3" stroke-linecap="round"/>
    <rect x="92" y="152" width="16" height="10" rx="3" fill="#E4574C" opacity=".85"/>
    <g class="blink">${eye(86, 104, 10)}${eye(114, 104, 10)}</g>
    <path d="M78 96 l-4 -6 M84 94 l-2 -7 M116 94 l2 -7 M122 96 l4 -6" stroke="#5A2A1C" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M90 122 Q100 132 110 122" fill="#8A2E28" stroke="#6E2A1E" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="74" cy="118" r="6" fill="#F4607A" opacity=".35"/><circle cx="126" cy="118" r="6" fill="#F4607A" opacity=".35"/>
    <g transform="translate(118 40) rotate(20)">
      <path d="M0 0 Q-16 -14 -20 2 Q-14 14 0 0 Z M0 0 Q16 -14 20 2 Q14 14 0 0 Z" fill="#FFD447" stroke="#C99A16" stroke-width="2.5" stroke-linejoin="round"/>
      <circle r="5" fill="#FFE57A" stroke="#C99A16" stroke-width="2.5"/>
    </g>
    <g class="wave" style="transform-origin:160px 96px"><path d="M168 74 l3 -8 l3 8 l8 0 l-6 5 l2 8 l-7 -5 l-7 5 l2 -8 l-6 -5z" fill="#FFE57A" stroke="#C99A16" stroke-width="1.5" stroke-linejoin="round"/></g>
  </g>
</svg>`;
  }

  // Cody the Cuttlefish: a master of disguise in Malta who changes colour (and words!)
  // Wavy fin around an ellipse (cuttlefish skirt)
  function finPath(cx, cy, rx, ry, bumps = 22, depth = 6) {
    let d = "";
    for (let i = 0; i <= bumps; i++) {
      const a = i / bumps * Math.PI * 2, am = (i - .5) / bumps * Math.PI * 2;
      const x = cx + rx * Math.cos(a), y = cy + ry * Math.sin(a);
      const qx = cx + (rx + depth) * Math.cos(am), qy = cy + (ry + depth) * Math.sin(am);
      d += i ? ` Q${qx.toFixed(1)} ${qy.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return d + "Z";
  }

  // Cody the Cuttlefish: a master of disguise in Malta who changes colour (and words!)
  function cuthbert() {
    const arms = "M70 140 q-14 16 -6 34 M84 146 q-6 20 0 34 M100 148 v36 M116 146 q6 20 0 34 M130 140 q14 16 6 34";
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-cuthbert" role="img" aria-label="Cody the cuttlefish, master of disguise">
  <defs>
    <linearGradient id="cuth-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B9A3F0"/><stop offset=".55" stop-color="#8F7AD9"/><stop offset="1" stop-color="#4FC3C9"/></linearGradient>
  </defs>
  <ellipse cx="100" cy="190" rx="62" ry="8" fill="#000" opacity=".12"/>
  <g class="bob">
    <g fill="none" stroke-linecap="round"><path d="${arms}" stroke="#5E4BA8" stroke-width="12"/><path d="${arms}" stroke="#A796E6" stroke-width="7"/></g>
    <path d="M78 144 q-30 20 -40 10 q-6 -8 6 -10" fill="none" stroke="#5E4BA8" stroke-width="6" stroke-linecap="round"/>
    <path d="${finPath(100, 88, 66, 60)}" fill="#D9CFFA" stroke="#5E4BA8" stroke-width="2.5" stroke-linejoin="round" opacity=".95"/>
    <ellipse cx="100" cy="88" rx="56" ry="52" fill="url(#cuth-body)" stroke="#5E4BA8" stroke-width="3"/>
    <g fill="none" stroke="#3E2F7A" stroke-width="5" stroke-linecap="round" opacity=".28"><path d="M70 50 q6 10 0 20"/><path d="M84 42 q6 10 0 20"/><path d="M100 40 q6 10 0 20"/><path d="M116 42 q6 10 0 20"/><path d="M130 50 q6 10 0 20"/></g>
    <ellipse cx="78" cy="58" rx="14" ry="6" fill="#fff" opacity=".35" transform="rotate(-20 78 58)"/>
    <g class="blink">${eye(80, 92, 12)}${eye(120, 92, 12)}</g>
    <path d="M90 116 Q100 124 110 116" fill="none" stroke="#3E2F7A" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="64" cy="110" r="6" fill="#F4887A" opacity=".45"/><circle cx="136" cy="110" r="6" fill="#F4887A" opacity=".45"/>
    <g class="wave" style="transform-origin:140px 140px">
      <path d="M130 140 Q156 148 166 128" fill="none" stroke="#5E4BA8" stroke-width="10" stroke-linecap="round"/><path d="M130 140 Q156 148 166 128" fill="none" stroke="#A796E6" stroke-width="6" stroke-linecap="round"/>
      <path d="M166 128 L172 104" stroke="#8A5A33" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M150 100 Q161 92 172 102 Q183 92 194 100 Q186 112 172 106 Q158 112 150 100Z" fill="#4A3426" stroke="#2E2018" stroke-width="2"/>
    </g>
  </g>
</svg>`;
  }

  const cast = [
    { id: "pebble", name: "Henry the Hermit", species: "hermit crab", gender: "boy", age: 10, role: "Henry guides Sandcastle Rescue and collects shells as you earn points.", draw: pebble },
    { id: "otto", name: "Inspector Otto", species: "otter", gender: "boy", age: 13, role: "The Cove's detective. He needs your help to solve mysteries.", draw: otto },
    { id: "marina", name: "Samantha the Seal", species: "seal singer", gender: "girl", age: 15, role: "Samantha hosts the Cove Sound Stage.", draw: marina },
    { id: "gus", name: "Sadie the Seagull", species: "seagull pilot", gender: "girl", age: 16, role: "Sadie flies the Big City Race route through London and New York.", draw: gus },
    { id: "tilly", name: "Tess the Turtle", species: "sea turtle", gender: "girl", age: 100, role: "Tess is 100 years old and never forgets anything.", draw: tilly },
    { id: "stella", name: "Stella the Starfish", species: "starfish", gender: "girl", age: 17, role: "Stella runs Deli Dash in New York while she dreams of Broadway.", draw: stella },
    { id: "cuthbert", name: "Cody the Cuttlefish", species: "cuttlefish", gender: "boy", age: 12, role: "Cody changes colour, and words, in Colour Change in Malta.", draw: cuthbert },
    { id: "finn", name: "Finn the Crab", species: "crab", gender: "boy", age: 11, role: "Finn leads Splash Dash across the floating platforms.", draw: finn },
  ];

  global.Cove = global.Cove || {};
  global.Cove.SHELLS = SHELLS;
  global.Cove.chars = { pebble, henry: pebble, otto, marina, samantha: marina, gus, sadie: gus, tilly, tess: tilly, finn, stella, cuthbert };
  global.Cove.cast = cast;
  // How old is a friend? (Dec 24, a student's idea.) Shown on characters.html and on the map's hover cards.
  global.Cove.friendAge = (char) => (cast.find((c) => c.draw === global.Cove.chars[char]) || {}).age;
})(typeof window !== "undefined" ? window : globalThis);
