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
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-pebble" role="img" aria-label="Pebble the hermit crab">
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
    const skin = "#A9BECB", dark = "#7F97A6", belly = "#DCE7EE";
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-marina" role="img" aria-label="Marina the seal">
  <ellipse cx="100" cy="188" rx="62" ry="7" fill="#000" opacity=".12"/>
  <g class="bob">
    <path d="M150 178 C 176 184 190 172 184 160 C 172 168 160 168 150 166 Z" fill="${dark}"/>
    <path d="M52 182 C 40 130 58 70 100 66 C 142 70 160 130 150 182 Z" fill="${skin}"/>
    <path d="M76 182 C 70 140 82 110 100 108 C 118 110 130 140 124 182 Z" fill="${belly}"/>
    <g class="blink">${eye(84, 96, 10)}${eye(116, 96, 10)}</g>
    <ellipse cx="100" cy="112" rx="6" ry="4.5" fill="#2B2B2B"/>
    <path d="M90 120 Q 100 128 110 120" stroke="#2B2B2B" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g stroke="#5D7584" stroke-width="1.6" stroke-linecap="round"><path d="M86 114 L68 110"/><path d="M86 118 L68 120"/><path d="M114 114 L132 110"/><path d="M114 118 L132 120"/></g>
    <circle cx="80" cy="110" r="5" fill="#F4A3B4" opacity=".6"/><circle cx="120" cy="110" r="5" fill="#F4A3B4" opacity=".6"/>
    <path d="M62 92 C 62 50 138 50 138 92" stroke="#1BBBE2" stroke-width="7" fill="none" stroke-linecap="round"/>
    <rect x="52" y="84" width="16" height="26" rx="7" fill="#075384"/><rect x="132" y="84" width="16" height="26" rx="7" fill="#075384"/>
    <g class="wave" style="transform-origin:58px 140px">
      <path d="M58 140 C 40 136 30 120 34 108" stroke="${dark}" stroke-width="13" fill="none" stroke-linecap="round"/>
      <rect x="26" y="78" width="10" height="28" rx="4" fill="#3A3A3A" transform="rotate(-12 31 92)"/>
      <circle cx="28" cy="74" r="10" fill="#F6C453" stroke="#D99A1E" stroke-width="2.5"/>
    </g>
    <path d="M142 140 C 156 148 160 158 156 166" stroke="${dark}" stroke-width="13" fill="none" stroke-linecap="round"/>
    <g fill="#F6C453"><path d="M164 50 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1z" opacity=".9"/><circle cx="40" cy="44" r="4"/></g>
  </g>
</svg>`;
  }

  function gus() {
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-gus" role="img" aria-label="Gus the seagull">
  <ellipse cx="100" cy="188" rx="50" ry="7" fill="#000" opacity=".12"/>
  <g class="bob">
    <path d="M86 168 L82 184 M74 186 L92 186" stroke="#F28C38" stroke-width="5" stroke-linecap="round"/>
    <path d="M114 168 L118 184 M108 186 L126 186" stroke="#F28C38" stroke-width="5" stroke-linecap="round"/>
    <path d="M150 140 L180 150 L156 158 Z" fill="#9AA9B4"/>
    <ellipse cx="100" cy="132" rx="52" ry="42" fill="#FFFFFF" stroke="#D5DEE4" stroke-width="2"/>
    <path d="M110 112 C 150 108 170 136 152 160 C 130 160 112 146 110 112 Z" fill="#B8C6D0"/>
    <circle cx="96" cy="74" r="36" fill="#FFFFFF" stroke="#D5DEE4" stroke-width="2"/>
    <path d="M60 70 C 60 36 132 36 132 70 C 116 62 76 62 60 70 Z" fill="#8B5E3C"/>
    <path d="M64 58 L56 46 M128 58 L138 48" stroke="#8B5E3C" stroke-width="6" stroke-linecap="round"/>
    <rect x="68" y="56" width="56" height="8" rx="4" fill="#6B4528"/>
    <circle cx="82" cy="60" r="11" fill="#A8E3F2" stroke="#6B4528" stroke-width="4"/>
    <circle cx="110" cy="60" r="11" fill="#A8E3F2" stroke="#6B4528" stroke-width="4"/>
    <g class="blink">${eye(84, 82, 8)}${eye(108, 82, 8)}</g>
    <path d="M90 92 L132 98 L92 106 Z" fill="#F6C453" stroke="#D99A1E" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="124" cy="100" r="3" fill="#F28C38"/>
    <path d="M70 110 C 90 120 112 120 128 110 L 134 120 C 112 130 90 130 66 120 Z" fill="#1BBBE2"/>
    <path d="M128 114 C 150 112 160 124 172 118 C 166 132 150 132 132 124 Z" fill="#1BBBE2"/>
    <g class="wave" style="transform-origin:58px 124px">
      <path d="M58 124 C 30 110 22 84 30 70 C 44 84 56 100 70 112 Z" fill="#B8C6D0" stroke="#9AA9B4" stroke-width="2"/>
    </g>
  </g>
</svg>`;
  }

  function tilly() {
    const skin = "#A6D98C", skinDark = "#7DBE63", shell = "#5DBB8A", shellDark = "#3E9A6E";
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="char char-tilly" role="img" aria-label="Tilly the sea turtle">
  <ellipse cx="104" cy="186" rx="70" ry="8" fill="#000" opacity=".12"/>
  <g class="bob">
    <ellipse cx="64" cy="170" rx="18" ry="11" fill="${skin}" stroke="${skinDark}" stroke-width="2.5"/>
    <ellipse cx="148" cy="170" rx="18" ry="11" fill="${skin}" stroke="${skinDark}" stroke-width="2.5"/>
    <path d="M40 160 C 40 100 76 76 112 76 C 152 76 176 110 172 160 Z" fill="${shell}" stroke="${shellDark}" stroke-width="3"/>
    <g fill="none" stroke="${shellDark}" stroke-width="3" stroke-linejoin="round">
      <path d="M90 100 L120 100 L132 124 L118 146 L92 146 L78 124 Z"/>
      <path d="M90 100 L80 84 M120 100 L132 86 M132 124 L162 126 M78 124 L48 128 M92 146 L84 160 M118 146 L124 160"/>
    </g>
    <path d="M40 160 L172 160" stroke="#E7D7A8" stroke-width="8" stroke-linecap="round"/>
    <path d="M44 132 C 24 120 22 108 34 104" stroke="${skin}" stroke-width="12" fill="none" stroke-linecap="round"/>
    <path d="M58 110 C 40 104 36 76 52 60 C 68 46 92 52 96 72 C 98 92 80 108 58 110 Z" fill="${skin}" stroke="${skinDark}" stroke-width="2.5"/>
    <g class="blink">${eye(58, 74, 8.5)}${eye(80, 72, 8.5)}</g>
    <g fill="none" stroke="#8B5E3C" stroke-width="3"><circle cx="58" cy="74" r="12"/><circle cx="80" cy="72" r="12"/><path d="M70 73 L68 73"/></g>
    <path d="M58 92 Q 68 98 78 90" stroke="#3E6B2E" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="50" cy="88" r="4.5" fill="#F4A3B4" opacity=".7"/>
    <g class="wave" style="transform-origin:160px 130px">
      <path d="M160 130 C 182 116 186 98 176 90" stroke="${skin}" stroke-width="12" fill="none" stroke-linecap="round"/>
    </g>
  </g>
</svg>`;
  }

  const cast = [
    { id: "pebble", name: "Pebble", species: "hermit crab", role: "Your guide to the Cove. Pebble collects new shells as you earn points.", draw: pebble },
    { id: "otto", name: "Inspector Otto", species: "otter", role: "The Cove's detective. He needs your help to solve mysteries.", draw: otto },
    { id: "marina", name: "Marina", species: "seal", role: "Pop star of the Cove Sound Stage.", draw: marina },
    { id: "gus", name: "Gus", species: "seagull", role: "Pilot and racer. He has flown to London and New York.", draw: gus },
    { id: "tilly", name: "Tilly", species: "sea turtle", role: "100 years old. She never forgets anything.", draw: tilly },
  ];

  global.Cove = global.Cove || {};
  global.Cove.SHELLS = SHELLS;
  global.Cove.chars = { pebble, otto, marina, gus, tilly };
  global.Cove.cast = cast;
})(typeof window !== "undefined" ? window : globalThis);
