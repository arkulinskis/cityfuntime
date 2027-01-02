/* City Fun Time: everything on screen around the 3D city. HUD, dialogue, choices, the phone and its apps, shops,
   business / home / bank / metro panels, minigames (dance-off, quiz), the start screen, banners, feed, confetti.
   CFTUI.create(G, root) -> U. Styles live in web/pages/play.html (they ship in app.css). */
(function () {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PLACES = [
  { name: 'Plateau Mont-Royal', city: 'Montréal', lat: 45.5240, lon: -73.5810, e: '🥯' },
  { name: 'Mile End', city: 'Montréal', lat: 45.5235, lon: -73.6005, e: '🎨' },
  { name: 'Old Montréal', city: 'Montréal', lat: 45.5046, lon: -73.5573, e: '⛪' },
  { name: 'Downtown', city: 'Montréal', lat: 45.5030, lon: -73.5700, e: '🏙️' },
  { name: 'Greenwich Village', city: 'New York', lat: 40.7336, lon: -74.0027, e: '🗽' },
  { name: 'Williamsburg', city: 'Brooklyn', lat: 40.7145, lon: -73.9566, e: '🌉' },
];
const SKIN = ['#f6d7c0', '#f1c9a5', '#e9b98f', '#d39d6c', '#b57b4a', '#8d5a33', '#6b4126'];
const HAIR = ['#1d1d1d', '#3a2618', '#6b4423', '#b98545', '#e1c06a', '#b24a2a', '#d9d4cc', '#7b52c7', '#ef6aa5'];
const SHIRT = ['#e8453c', '#2b6cb0', '#2f9e6e', '#f2b134', '#7b52c7', '#ef6aa5', '#1f2937', '#3aa6b9', '#ff8a3d'];
const hexN = h => parseInt(h.slice(1), 16);
const DYE = ['#ff3d8b', '#ff4b3e', '#ff8a1f', '#ffd21f', '#4ade4a', '#22d3c5', '#3b9dff', '#8b5cff', '#f7f3ff', '#b8693a', '#96384a'];   // hair dye: loud ones first
const dyeOn = c => c.dyeM != null ? c.dyeM : c.dye === -2 ? -2 : -1;   // no dye unless you ask for one
const STYLES = ['Short', 'Long', 'Bun', 'Ponytail', 'Curly', 'Spiky', 'Bob', 'Thin on top', 'Side part'];
const toHex = n => '#' + ('000000' + (n >>> 0).toString(16)).slice(-6);
const LONG = [1, 2, 3, 6];   // the styles that come with long hair
const wilds = () => (window.CFTHair && window.CFTHair.STYLES) || [];   // cft-hair.js: look.wild = the index; no look.wild = the plain Style
// the two hair rows, start screen and look editor alike: nine ordinary cuts, and the wild ones by name (one of them is on)
const hairRows = (look, open) => '<div class="cft-sw cft-styles" data-styles><span>Style</span>' + STYLES.map((n, k) => '<button type="button" class="cft-chipb ' + (!(look.wild >= 0) && k === (look.style || 0) ? 'on' : '') + '" data-style="' + k + '">' + n + '</button>').join('') + '</div>' +
  (wilds().length ? '<details class="cft-wilds"' + (open || look.wild >= 0 ? ' open' : '') + '><summary>🤪 Wild hair instead?</summary><div class="cft-sw cft-styles" data-wilds><span>Wild</span>' + wilds().map((n, k) => '<button type="button" class="cft-chipb ' + (k === look.wild ? 'on' : '') + '" data-wild="' + k + '">' + n + '</button>').join('') + '<button type="button" class="cft-chipb" data-wild="-2">🎲 Pick one for me</button></div></details>' : '');
// a click in those rows -> true when the look changed
function hairClick(e, root, look) {
  const st = e.target.closest('[data-style]'), w = e.target.closest('[data-wild]');
  if (!st && !w) return false;
  if (st) { look.style = +st.dataset.style; delete look.wild; }
  else look.wild = +w.dataset.wild >= 0 ? +w.dataset.wild : Math.random() * wilds().length | 0;
  look.long = LONG.includes(look.style);
  root.querySelectorAll('[data-style]').forEach(x => x.classList.toggle('on', look.wild == null && +x.dataset.style === look.style));
  root.querySelectorAll('[data-wild]').forEach(x => x.classList.toggle('on', +x.dataset.wild === look.wild));
  return true;
}
// You, as a small drawing (the start screen has no 3D yet): the same choices the game reads, redrawn at every click.
function bust(look) {
  const C = v => typeof v === 'number' ? toHex(v) : v, mul = (h, k) => { const n = parseInt(C(h).slice(1), 16); return 'rgb(' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.min(255, Math.round(v * k))).join() + ')'; };
  const skin = C(look.skin), H = C(look.hair), D = mul(look.hair, 0.72), L = mul(look.hair, 1.3), sh = C(look.shirt), sty = look.style || 0, wild = look.wild >= 0 ? look.wild : -1, slim = LONG.includes(sty) && !look.beard;
  const P = (d, c, x) => '<path d="' + d + '" fill="' + c + '" ' + (x || '') + '/>', O = (x, y, rx, ry, c, q) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + c + '" ' + (q || '') + '/>', S = (d, c, w, q) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" ' + (q || '') + '/>';
  const fan = (n, a0, a1, r0, r1, w, c, cy) => { let o = ''; for (let i = 0; i < n; i++) { const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180, x = Math.sin(a), y = -Math.cos(a), b = cy || 78, r = Array.isArray(r1) ? r1[i % r1.length] : r1; o += P('M' + (80 + x * r0 - y * w) + ' ' + (b + y * r0 + x * w) + 'L' + (80 + x * r) + ' ' + (b + y * r) + 'L' + (80 + x * r0 + y * w) + ' ' + (b + y * r0 - x * w) + 'z', c); } return o; };
  const puff = (x, y, r, c, n) => { let o = O(x, y, r, r, c); for (let i = 0; i < (n || 10); i++) { const a = i / (n || 10) * 6.283; o += O(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, r * 0.3, r * 0.3, i % 2 ? c : D); } return o; };
  const cap = P('M46 92C42 50 58 38 80 38S118 50 114 92C110 78 108 70 104 66C90 62 70 62 56 66C52 70 50 78 46 92z', H), tight = P('M47 88C45 54 60 41 80 41S115 54 113 88C109 70 100 58 80 58S51 70 47 88z', H), knot = (x, y, r) => O(x, y, r, r * 0.92, H) + S('M' + (x - r * 0.6) + ' ' + y + 'q' + r * 0.6 + ' ' + -r * 0.9 + ' ' + r * 1.2 + ' 0', D, 1.6);
  const curtain = y => P('M42 84C36 40 58 34 80 34S124 40 118 84L122 ' + y + 'Q106 ' + (y + 7) + ' 100 ' + y + 'L60 ' + y + 'Q54 ' + (y + 7) + ' 38 ' + y + 'z', D);
  const part = P('M44 100C38 46 60 36 80 36S122 46 116 100C114 74 104 60 82 54C62 60 48 74 44 100z', H), sides = P('M46 96C42 78 46 68 52 62Q53 78 50 98z', H) + P('M114 96C118 78 114 68 108 62Q107 78 110 98z', H);
  const fringe = P('M48 78C50 50 64 42 80 42S110 50 112 78Q104 71 98 72Q90 69 82 72Q72 69 64 72Q56 71 48 78z', H);
  let back = '', front = '';   // behind the head, in front of it
  const plain = [
    () => { front = cap + S('M58 62Q76 50 100 60', D, 1.8); },
    () => { back = curtain(150); front = part; },
    () => { back = knot(80, 30, 15); front = tight; },
    () => { back = P('M100 46C146 48 136 100 126 134C120 112 116 92 102 72z', H) + O(110, 58, 5, 7, '#2b6cb0'); front = tight; },
    () => { back = puff(80, 68, 38, H, 14); front = puff(62, 54, 11, H, 7) + puff(80, 49, 12, H, 7) + puff(98, 54, 11, H, 7); },
    () => { back = fan(13, -78, 78, 30, [56, 50], 6, H); front = fan(7, -42, 42, 24, [50, 45], 6, H) + tight; },
    () => { back = curtain(116); front = fringe + P('M46 70Q40 96 44 116L54 114Q50 92 54 74z', H) + P('M114 70Q120 96 116 116L106 114Q110 92 106 74z', H); },
    () => { front = sides + S('M68 49Q74 46 79 48', '#ffffff', 3, 'opacity=".55"'); },
    () => { front = cap + S('M98 43Q96 54 100 64', D, 2.2) + S('M94 46Q74 48 56 66M96 52Q80 54 66 64', D, 1.4); },
  ], mad = [   // cft-hair STYLES, by index
    () => { back = puff(80, 56, 50, H, 18) + S('M118 28L128 18M122 32L132 22', '#ff5c8a', 4); front = tight; },
    () => { back = fan(9, -24, 24, 30, [84, 78], 7, H, 84); front = P('M70 60Q72 20 80 6Q88 20 90 60z', H) + S('M50 74Q56 58 66 50M110 74Q104 58 94 50', D, 2); },
    () => { back = fan(15, -100, 100, 30, [74, 56], 9, H) + fan(8, -70, 70, 30, [60, 66], 6, L); front = tight; },
    () => { back = O(80, 46, 40, 17, H) + O(80, 31, 30, 14, L) + O(80, 18, 19, 11, H) + P('M70 12Q82 -8 90 2Q84 6 88 14z', L); front = tight; },
    () => { back = S('M58 50Q30 40 34 6M102 50Q130 40 126 6', H, 9) + S('M58 50Q30 40 34 6M102 50Q130 40 126 6', D, 2, 'stroke-dasharray="3 5"') + O(34, 6, 6, 6, '#ffd21f') + O(126, 6, 6, 6, '#ffd21f'); front = tight; },
    () => { back = P('M46 74C36 40 66 30 74 2Q82 14 90 0C96 30 124 40 114 74z', H) + S('M62 50Q72 30 76 14M98 50Q90 30 86 14', L, 3); front = tight; },
    () => { back = fan(9, -70, 70, 40, [66, 58], 5, H, 62) + S('M48 78Q38 100 44 118M112 78Q122 100 116 118', H, 9); front = tight + O(80, 40, 13, 5, '#22b8a6'); },
    () => { back = P('M80 28C54 28 32 80 22 116Q50 126 60 112L100 112Q110 126 138 116C128 80 106 28 80 28z', H) + puff(34, 108, 10, H, 6) + puff(126, 108, 10, H, 6) + puff(44, 82, 9, H, 6) + puff(116, 82, 9, H, 6); front = tight; },
    () => { back = P('M50 80C50 40 84 32 156 26Q136 38 150 44Q128 48 144 60Q120 62 114 84z', H) + S('M66 48Q100 38 140 32M78 54Q108 48 134 50', L, 2.4); front = tight; },
    () => { back = puff(38, 74, 18, H, 9) + puff(122, 74, 18, H, 9); front = sides + S('M58 56Q80 40 102 54M62 60Q82 46 98 60', D, 1.4); },
    () => { back = puff(46, 34, 16, H, 10) + puff(114, 34, 16, H, 10) + puff(80, 22, 18, H, 10); front = tight + O(56, 48, 6, 4, '#ff6fa8') + O(104, 48, 6, 4, '#ff6fa8') + O(80, 42, 7, 3.5, '#ff6fa8'); },
    () => { back = fan(9, -85, 85, 26, 74, 9, H) + [-85, -64, -42, -21, 0, 21, 42, 64, 85].map(a => { const r = a * Math.PI / 180, x = 80 + Math.sin(r) * 64, y = 78 - Math.cos(r) * 64; return O(x, y, 8, 8, L) + O(x, y, 4, 4, D); }).join(''); front = tight; },
    () => { back = P('M116 80C122 30 96 4 58 10C26 16 26 50 50 48C38 40 44 26 60 28C72 30 60 60 46 80z', H) + S('M108 60Q106 26 66 18', L, 3); front = tight; },
    () => { back = P('M44 78C38 30 58 0 80 0S122 30 116 78z', H) + S('M50 54Q80 66 110 54M52 36Q80 48 108 36M58 20Q80 30 102 20', D, 2.4) + O(96, 34, 7, 8, '#2b1a10') + O(96, 36, 4, 4, '#ffd21f'); front = tight; },
    () => { back = P('M52 40L56 12L70 24H90L104 12L108 40z', H) + O(80, 36, 27, 16, H) + S('M112 46Q134 40 128 16', H, 8) + S('M70 34q3 -4 6 0M84 34q3 -4 6 0', '#1a1518', 2) + O(80, 40, 2.6, 2, '#ef7f8d'); front = tight; },
    () => { back = P('M46 70Q24 120 14 164H146Q136 120 114 70z', D) + S('M40 104Q32 136 30 160M120 104Q128 136 130 160', H, 4); front = cap; },
    () => { front = P('M36 84C32 40 56 26 80 26S128 40 124 84Q120 90 112 86V72Q80 64 48 72V86Q40 90 36 84z', H) + S('M50 60Q78 40 112 58', L, 3) + S('M82 27Q86 8 74 6', H, 3); },
    () => { back = S('M80 40V26Q80 16 90 14Q104 8 96 -4', H, 8) + S('M80 34V24Q82 15 91 13', D, 2, 'stroke-dasharray="3 4"') + knot(80, 36, 9); front = tight + O(80, 28, 6, 3.5, '#8b5cff'); },
  ];
  (wild < 0 ? plain[sty] || plain[0] : mad[wild] || plain[0])();
  const w = slim ? 0.86 : 1, X = x => 80 + (x - 80) * w;
  const body = P('M' + X(22) + ' 180Q' + X(24) + ' 142 ' + X(56) + ' 136Q80 150 ' + X(104) + ' 136Q' + X(136) + ' 142 ' + X(138) + ' 180z', sh) + S('M' + X(56) + ' 137Q80 152 ' + X(104) + ' 137', mul(look.shirt, 0.7), 3);
  const eye = x => O(x, 88, 5.2, 4.2, '#fff') + O(x, 88, 2.8, 3.2, '#3a2a1c') + S('M' + (x - 5.5) + ' 85.5Q' + x + ' 81.5 ' + (x + 5.5) + ' 85.5', '#1d1510', slim ? 2.4 : 1.6) + S('M' + (x - 6.5) + ' 78.5Q' + x + ' 75 ' + (x + 6.5) + ' 78.5', D, slim ? 2 : 3);
  const beard = look.beard ? P('M48 90Q47 128 80 134Q113 128 112 90Q108 106 97 107Q88 101 80 103Q72 101 63 107Q52 106 48 90z', H) + O(80, 113, 9, 4, '#a5483f') + S('M62 108Q72 101 80 104Q88 101 98 108', D, 2.6) : S('M70 110Q80 118 90 110', '#a5483f', 3);
  const specs = look.glasses ? '<g fill="rgba(255,255,255,.25)" stroke="#1f2430" stroke-width="2.6"><circle cx="66" cy="88" r="11"/><circle cx="94" cy="88" r="11"/><path d="M77 87q3 -3 6 0M55 86l-8 -3M105 86l8 -3" fill="none"/></g>' : '';
  return '<svg viewBox="0 -10 160 190" role="img" aria-label="' + (wild < 0 ? STYLES[sty] : wilds()[wild]) + ' hair' + (look.glasses ? ', glasses' : '') + (look.beard ? ', beard' : '') + '">' + back + P('M69 118V142Q80 152 91 142V118z', mul(look.skin, 0.84)) + body + O(47, 92, 5, 8, skin) + O(113, 92, 5, 8, skin) + P('M48 82Q48 48 80 48T112 82Q112 126 80 129Q48 126 48 82z', skin) + eye(66) + eye(94) + S('M80 90Q77 99 81 100', mul(look.skin, 0.76), 2.2) + beard + specs + front + '</svg>';
}

// ================================================================== keyboard and mouse words for thumbs (2026-12-26, a play-test on phones:
// "hit F", "Hold Space", "lightning (1)"). The one place that turns them into the buttons on the screen; U.touchWords uses it when the
// shell has the class "touch". Only for what is SHOWN: voice clips and "tips already read" are looked up by the written line.
// The names: 🤸 dodge, ⤒ jump, the big button (attack), 🕸️ web / extinguisher, ⇄ choose, the Talk button (E), 📱 🔨 📸 🍵.
// a small mouse with the buttons to press filled in ('l' left, 'rl' right held + left)
const MOUSE = k => '<svg class="cft-ms" viewBox="0 0 22 28" aria-hidden="true"><rect x="1.5" y="1.5" width="19" height="25" rx="9.5" fill="#fff"/>' + (k.includes('l') ? '<path d="M11 1.5v11H1.5V11A9.5 9.5 0 0 1 11 1.5z" fill="#ff5c8a"/>' : '') + (k.includes('r') ? '<path d="M11 1.5v11h9.5V11A9.5 9.5 0 0 0 11 1.5z" fill="#38bdf8"/>' : '') + '<rect x="1.5" y="1.5" width="19" height="25" rx="9.5" fill="none" stroke="#1f1a3d" stroke-width="2.4"/><path d="M11 2v10.5M2 12.5h18" stroke="#1f1a3d" stroke-width="2"/></svg>';
const TOUCH_NAME = { E: 'the Talk button', F: 'the big button', V: 'the ride button', P: '📸', C: '🔨', Q: 'the 🕸️ button', T: '🍵', L: '📱 and Settings', M: 'the small map', B: 'the toot button', R: 'the 🕸️ button', G: 'the 🤸 button', I: '📱 and Wardrobe', O: '✨', N: '⤢', Tab: '📱', H: '📱 and Settings' };
const TOUCH_KEY = '(Tab|[EFVPCQMBRGIONHTL])', cap = (was, t) => /^[A-Z]/.test(was) ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const TOUCH_WORDS = [
  // lines that say both already, and whole phrases with no key by key translation
  [/\b(Press|press) [A-Z] \((?:or )?(?:tap )?([^()]+?)(?: on a phone)?\)/g, (m, a, b) => cap(a, 'tap ') + b],
  [/\b(Press|press) C, or the hammer button on a phone/g, (m, a) => cap(a, 'tap 🔨')],
  [/\bC \(🔨 on a phone\)/g, '🔨'], [/ \(🔨 on a phone\)/g, ''],
  // street school, the two hands: a phone has one button for both
  [/LEFT click is always whatever is in your hand/g, 'The big button uses whatever you chose'],
  [/For the straw you aim\. Hold the RIGHT button, breathe out, think about dessert, and now LEFT click shoots\. Roll the mouse wheel and other things go past/g, 'Tap ⇄ and choose the straw. Breathe out, think about dessert, and now the big button shoots. Behind ⇄ you find other things too'],
  [/\bHold R and you throw my grappling hook at a wall/g, 'Hold 🕸️ at a wall and you throw my grappling hook'], [/\bHold Q and you are a fire extinguisher/g, 'Hold it at a fire and you are a fire extinguisher'],
  [/\bR throws your hook at a wall\. Q is the fire extinguisher\. Hold the middle mouse button to change what is in your hand\./g, 'Hold 🕸️ at a wall for the hook, at a fire for the extinguisher. ⇄ changes what is in your hand.'],
  [/\b(Hold|hold) (?:the )?(?:RIGHT|right)(?: mouse)? button to aim(?: it)?(?:,| and| at it,)? (?:LEFT|left) click(?: to)?/g, (m, a) => cap(a, 'use the big button to')],
  [/\b(Hold|hold) [RQ]\b/g, '$1 🕸️'],
  [/ \(hold the right mouse button\)/g, ''],
  [/\(right click\)/g, '(🗑 Take back)'], [/ \(or I\)/g, ''],
  [/A and D steer and W is gas/g, 'your left thumb steers and gives gas'],
  [/\bW A S D walks, Shift runs, the mouse looks/g, 'Your left thumb walks, your right thumb looks'],
  [/, hold Shift to hang on\. Space = jump off, Shift \+ Space = jump up\./g, '. ⤒ = jump off.'],
  [/\bE or V to get out/g, 'the Talk button to get out'],
  // photos: the E of a creature is the camera
  [/\bE to snap\b/g, '📸 to snap'], [/\b(snap it) with E\b/gi, '$1 with 📸'], [/\b(Dex) \(E\)/g, '$1 (📸)'], [/When one is close, press E\b/g, 'When one is close, tap 📸'],
  // dodge and roll
  [/\((?:Hold |hold )?Shift \+ A or D \+ Space\)/g, '(push all the way sideways, then 🤸)'],
  [/\bA or D,? (?:\+|and) Space\b/g, 'the 🤸 button'], [/\((the 🤸 button)\)/g, '(🤸)'], [/\(the 🤸 button, or/g, '(🤸, or'],
  [/\b(Hold|hold) A or D and press Space\b/g, (m, a) => cap(a, 'tap 🤸')],
  [/\b(Hold|hold) Shift and A or D, press Space\b/g, (m, a) => cap(a, 'push all the way sideways and tap 🤸')],
  // driving and flying
  [/\b(Tap |tap )?W (?:\/|or) S(?= in the air)/g, (m, a) => cap(a || 'x', 'push up or down')],
  [/\b(?:Tap )?W \/ S = flip, A \/ D = spin/g, 'Stick up or down = flip, left or right = spin'],
  [/\bW or S to flip, A or D to spin/g, 'stick up or down to flip, left or right to spin'],
  [/\bShift = nitro/g, 'Stick all the way up = nitro'],
  // running
  [/\b(Hold|hold) Shift (?:to|for) (sprint|a low roll)/g, (m, a, b) => cap(a, 'push the stick all the way ') + (b === 'sprint' ? 'to sprint' : 'for a low roll')],
  [/\bShift to (push harder|sprint)/g, 'Push the stick all the way to $1'], [/\bwith Shift held\b/g, 'with the stick pushed all the way'],
  // the scroll wheel, the groups
  [/\b(Scroll|scroll) to (one|it|the \w+) \(or press \d\)/g, (m, a, b) => cap(a, 'choose ') + b + ' with ⇄'],
  [/\b(Scroll|scroll) to (choose|switch|change)\b/g, '⇄ to $2'], [/\b(Scroll|scroll) to (it|one|the \w+)/g, (m, a, b) => cap(a, 'choose ') + b + ' with ⇄'],
  [/\bone scroll further\b/g, 'next to it under ⇄'], [/\bSCROLL switches/g, '⇄ switches'], [/🖱️ Scroll walks through/g, '⇄ shows'],
  [/\b(Roll|roll) the mouse wheel\b/g, (m, a) => cap(a, 'tap ⇄')], [/\b(lightning|water|ice|fire) \(\d\)/g, '$1 (⇄)'],
  // the three mouse buttons
  [/\b(Hold|hold) the (?:MIDDLE|middle)(?: mouse)? button(?: \(or R\)| or R)?/g, '$1 the 🕸️ button'], [/\b([Tt]he) (?:MIDDLE|middle)(?: mouse)? button\b/g, '$1 🕸️ button'],
  [/\b(hold|Hold) (?:the )?left (?:click|mouse button)/g, '$1 the big button'],
  [/\b(?:left|LEFT) click (?=fires|sends)/g, 'the big button '], [/\bLeft click(?= fires|:)/g, 'The big button'], [/\((?:left|LEFT) click\)/g, '(the big button)'],
  [/\b(?:left|LEFT) click(?= a building)/g, 'tap the big button at'], [/\b(Left|left|LEFT) click\b/g, (m, a) => (a === 'Left' ? 'Tap' : 'tap') + ' the big button'],
  // jump
  [/\b(Hold|hold) Space\b/g, '$1 ⤒'], [/\b(Press|press) Space\b/g, (m, a) => cap(a, 'tap ⤒')], [/\(Space\)/g, '(⤒)'],
  [/\bSpace(?= (?:to|jumps|twice|barrel|while|held|or|and|again)\b| =)/g, '⤒'],
  // one key: "press E", "hit F", "with E", "(E)", "(E on ...)", "M to change it"
  [new RegExp('\\b(Press|press|Hit|hit|Tap|tap) ' + TOUCH_KEY + '(?![\\w\'’-])', 'g'), (m, a, k) => (/^h/i.test(a) ? a : cap(a, 'tap')) + ' ' + TOUCH_NAME[k]],
  [new RegExp('\\((?:press )?' + TOUCH_KEY + '\\)', 'g'), (m, k) => '(' + TOUCH_NAME[k] + ')'],
  [new RegExp('\\(' + TOUCH_KEY + ' (to|on|at|near|next to) ', 'g'), (m, k, b) => '(' + TOUCH_NAME[k] + ' ' + b + ' '],
  [new RegExp('\\b(with|NOW:) ' + TOUCH_KEY + '(?=[\\s,.!?)]|$)', 'g'), (m, a, k) => a + ' ' + TOUCH_NAME[k]],
  [/· M to change it/g, '· tap the small map to change it'],
  // a click is a tap
  [/\b(Click|click)(?= (?:to|again|it|on|the)\b)/g, (m, a) => cap(a, 'tap')], [/(, )click(?=[.,]|$)/g, '$1tap'],
];
const touchSeen = new Map();   // the card and the feed ask for the same few lines again and again
function touchWords(text) {
  const raw = String(text == null ? '' : text);
  if (!/[A-Z(]|click|scroll|mouse|middle/.test(raw)) return raw;
  let t = touchSeen.get(raw);
  if (t == null) { t = raw; for (const [re, to] of TOUCH_WORDS) t = t.replace(re, to); if (touchSeen.size > 200) touchSeen.clear(); touchSeen.set(raw, t); }
  return t;
}
// END touchWords (the marker is for tools that try it on every written line)

// ================================================================== the message log (phone, Messages)
// Everything the game told you, so nothing is lost when you looked away or skipped a scene (the user, 2026-12-29: "see the log of all
// the messages in case i missed one"). kind: 'talk' somebody talking to you (scenes, calls, answers), 'note' toasts, tips and news,
// 'street' passers-by near you, small gains and jokes: these have their own page and their own room, they never push a talk out.
// Kept on this device (localStorage), not in the online save: it belongs to one life (save.created).
function messageLog(G) {
  const KEY = 'cityfuntime.msgs', MAX = { talk: 160, note: 120, street: 80 };
  let L = null, t = 0;
  const box = () => {
    const id = G.save.created || 0; if (L && L.id === id) return L;
    if (!L) try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.id === id && Array.isArray(o.list)) L = o; } catch (e) { /* blocked or broken: a new log */ }
    if (!L || L.id !== id) L = { id, n: 0, seen: 0, list: [] };
    return L;
  };
  const flush = () => { clearTimeout(t); t = 0; if (L) try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) { /* full or blocked: until the page closes */ } };
  // m = {kind, e emoji, k whose face, who name, text}
  function add(m) {
    if (!G.save || !m.text || !String(m.text).trim()) return;
    const b = box(), text = String(m.text).trim().slice(0, 600), l = b.list;
    const o = { i: ++b.n, kind: m.kind, e: m.e || '', k: m.k || '', who: m.who || '', text, d: G.save.day, h: G.save.clock };
    if (m.kind !== 'talk') for (let i = l.length - 1, near = 0; i >= 0 && near < 6; i--) if (l[i].kind === m.kind) { near++; if (l[i].text === text && l[i].who === o.who) { o.x = (l[i].x || 1) + 1; l.splice(i, 1); break; } }   // the same again: once, with a count
    l.push(o);
    if (l.filter(q => q.kind === m.kind).length > MAX[m.kind]) l.splice(l.findIndex(q => q.kind === m.kind), 1);
    if (!t) t = setTimeout(flush, 4000);
  }
  addEventListener('pagehide', flush);
  return { add, list: () => box().list, seen: () => box().seen, look: () => { const b = box(); b.seen = b.n; flush(); }, flush, destroy: () => { flush(); removeEventListener('pagehide', flush); } };
}

// ================================================================== the director: every short-lived word on screen goes through here
// (2026-12-25, toxic round 1: "RESISTS, CAN'T TOUCH THIS, SLAP and COMBO x3 print on top of each other"). The numbers: D.TUNE.words.
// Callers keep using U.banner, U.toast, U.tip, U.feed, W.pop and G.hero.word / .ticker; this decides what shows, where and when:
//   headline  big words (top middle) + banners (bottom left): one of each, in a fight one in all. A danger shows at once, news
//             waits its turn, a joke shows only when the place is free (it is never kept for later).
//   note      toast = an answer to you or a warning: at once. tip = something to learn: waits for a quiet moment.
//   ticker    one compliment at a time, none in a busy fight.
//   world     W.pop: two words and two numbers near you, the same word once, never on your body or on each other (place).
function director(G, U, shell) {
  const T = G.D.TUNE.words, $ = q => shell.querySelector(q), now = () => performance.now() / 1000;
  const S = { fight: 0, since: -99 };
  const DANGER = 3, NEWS = 2, JOKE = 1;

  // ---- how busy is it? 0 calm, 1 a fight, 2 a busy one. A fight lasts until nobody has been near for T.calm seconds.
  let seenT = -99, busyT = -99, readT = -99, stormy = false;
  function read() {
    const t = now(), F = G.fun, W = G.W;
    if (t - readT < 0.15) return S.fight;
    readT = t;
    if (!F || !W || G.state() !== 'play') return (S.fight = 0);
    const p = W.player.pos, aggro = G.D.TUNE.monsters.aggro; let n = 0;
    for (const m of F.monsters) if (!m.dead) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < T.near && d < (m.aggro || aggro) + 3) n++; }
    const mega = !!G.camp && G.camp.megas.some(m => !m.dead && Math.hypot(m.x - p.x, m.z - p.z) < T.megaNear) || (!!G.payback && G.payback.fighting());
    const storm = !!G.camp && G.camp.inIntro() && !G.camp.calmBefore();
    if (n || mega || storm) { if (t - seenT > T.calm || (storm && !stormy)) S.since = t; seenT = t; }   // the ducks are a new fight
    stormy = storm;
    if (n >= T.busy || mega) busyT = t;
    return (S.fight = t - busyT < T.calm ? 2 : t - seenT < T.calm ? 1 : 0);
  }
  S.level = read;

  // ---- while somebody talks (a scene, a call, a question, a card) nothing shouts (2026-12-26, "LEVEL UP! over a talk"): what is up steps
  // aside, what comes waits, and it all plays once the talk is over. Two lines of a talk are a moment apart: that is still one talk.
  let talkT = -99;
  const hush = S.hush = () => { if (U.talking()) talkT = now(); return now() - talkT < 0.4; };
  S.still = function () {
    const on = hush(); shell.classList.toggle('talking', on); if (!on) return false;
    for (const c of [cur.word, cur.banner]) if (c) { const up = now() - c.shown; take(c); if (c.pri > JOKE && up < c.ms / 1700) queue.unshift(c); }
    return true;
  };

  // ---- headlines
  const cur = { word: null, banner: null }, queue = [];
  // A new level is one calm sequence (2026-12-25, toxic round 3: "toasts pile up at a level-up"): the big word, then one card with
  // your points and what is new, then whatever waited. The card (it.card) comes once the fight and every other word are over, a
  // second level updates the one that waits, and an answer to you (a toast) makes it step aside and come back.
  const queued = () => queue.find(q => q.card), levelling = () => !!(cur.banner && cur.banner.card) || !!(cur.word && queued());
  // a news box never opens in a fight (toxic round 4): it waits for the end, at most T.cardWait; nor beside an answer to you
  const news = it => it.type === 'banner' && it.pri === NEWS;
  const inWay = it => (it.card || news(it) ? [cur.word, cur.banner, note, read() && now() - it.at < T.cardWait] : read() || levelling() ? [cur.word, cur.banner] : [cur[it.type]]).filter(Boolean);
  function take(c) { clearTimeout(c.timer); if (c.el) c.el.remove(); if (cur[c.type] === c) cur[c.type] = null; }
  function headline(it) {
    it.at = now();
    if (it.card) { const q = queued(); if (q) { it.at = q.at; queue.splice(queue.indexOf(q), 1); } queue.push(it); return; }   // the tick shows it: the big word, if there is one, goes first
    if (it.pri === JOKE && (levelling() || hush())) return;
    if (hush()) { queue.push(it); if (queue.length > T.queue) { const i = queue.findIndex(q => q.pri === NEWS && !q.card); if (i >= 0) queue.splice(i, 1); } return; }
    const way = inWay(it);
    if (way.length && it.pri === JOKE) { if (way.some(c => c.pri > JOKE || it.at - c.shown < T.jokeMin)) return; }
    else if (way.length && it.pri === NEWS && (news(it) || way.some(c => c.pri > JOKE))) { queue.push(it); if (queue.length > T.queue) queue.splice(queue.findIndex(q => q.pri === NEWS && !q.card), 1); return; }
    for (const c of way) { take(c); if (c.pri > JOKE && it.at - c.shown < 1) queue.unshift(c); }   // cut short before anybody could read it: again later
    if (it.pri === DANGER && it.type === 'banner' && note && (note.tip || it.at - note.at > 1.5)) dropNote();   // one box: the danger
    show(it);
  }
  function show(it) {
    cur[it.type] = it; it.shown = now();
    const el = it.el = it.build(); if (!el) { cur[it.type] = null; return; }
    it.timer = setTimeout(() => {
      if (it.type === 'banner') el.classList.add('out');   // leaves fast (150 ms), and the next one only enters once this one is gone
      it.timer = setTimeout(() => { take(it); next(); }, it.type === 'banner' ? 160 : 0);
    }, it.type === 'banner' && !it.card && queue.length > 2 ? 1700 : it.ms);   // a queue moves faster
  }
  function next() {
    if (hush()) return;
    const t = now();
    for (let i = queue.length - 1; i >= 0; i--) if (t - queue[i].at > queue[i].keep) queue.splice(i, 1);
    for (const pri of [DANGER, NEWS]) for (let i = 0; i < queue.length; i++) if (queue[i].pri === pri && !inWay(queue[i]).length) { show(queue.splice(i, 1)[0]); return next(); }
  }
  S.clear = () => { queue.length = 0; };
  // everything said so far is over (the dream ends): headlines, tips, notes, the feed and the ticker
  S.wipe = () => { queue.length = tips.length = 0; for (const c of [cur.word, cur.banner]) if (c) take(c); hideNote(); for (const q of ['[data-feed]', '[data-ticker]']) { const b = $(q); if (b) b.textContent = ''; } };

  S.banner = function (title, sub, kind, color) {
    U.log.add({ kind: 'note', e: '📣', who: title, text: sub || title });
    const k = kind || '', box = $('[data-banners]'); if (!box) return;
    const card = k === 'level' && /^Level \d+!$/.test(title), lines = card && sub ? String(sub).split(' · ').slice(0, 3) : sub ? [sub] : [];
    const keep = /^(ach|level|loot|friend|done)/.test(k) ? 1e9 : k === 'fail' ? 6 : T.newsKeep;
    headline({ type: 'banner', pri: k === 'fail' ? DANGER : NEWS, keep, card, ms: card ? readMs(lines.join(' ')) : /^(done|level|loot|ach)/.test(k) ? 3600 : 3000, build() {
      const el = document.createElement('div');
      el.className = 'cft-banner ' + k;
      el.innerHTML = '<b>' + esc(U.touchWords(title)) + '</b>' + lines.map(l => '<span>' + esc(U.touchWords(card ? l.charAt(0).toUpperCase() + l.slice(1) : l)) + '</span>').join('');
      if (color) { el.style.setProperty('--boro', color.css || color); if (color.ink) el.style.setProperty('--boro-ink', color.ink); }  // borough banners wear the borough's colour
      box.appendChild(el);
      shell.style.setProperty('--bnh', el.offsetHeight + 'px');   // a toast sits above it
      return el;
    } });
  };
  // S.word(text, tone, a smaller line, big): big = news, a countdown = at once, anything else = a joke
  let tilt = 0;
  S.word = function (text, tone, sub, big) {
    const box = $('[data-hype]'); if (!box) return;
    if (big) U.log.add({ kind: 'note', e: '📣', who: sub ? text : '', text: sub || text });
    const count = /^\d+!$/.test(text), pri = count || /^(\d+ SECONDS LEFT|TIME)!$/.test(text) ? DANGER : big || /^\d+ LEFT!$/.test(text) ? NEWS : JOKE;
    headline({ type: 'word', pri, keep: big ? T.wordKeep : 1.5, ms: count ? 980 : big ? 2300 : 1700, build() {
      const el = document.createElement('div');
      el.className = 'cft-hw ' + (tone || 'gold') + (big ? ' big' : '');
      el.style.setProperty('--tilt', ((tilt++ % 2 ? 1 : -1) * (1 + Math.random() * 1.5)).toFixed(1) + 'deg');
      el.innerHTML = '<b></b>' + (sub ? '<span></span>' : '');
      const b = el.querySelector('b'); b.textContent = text;
      if (sub) el.querySelector('span').textContent = U.touchWords(sub);
      box.appendChild(el);
      const w = b.scrollWidth, room = box.clientWidth * 0.96;   // one line between the two corners, however long
      if (w > room) b.style.fontSize = Math.max(0.5, room / w) * parseFloat(getComputedStyle(b).fontSize) + 'px';
      return el;
    } });
  };

  // ---- notes: answers at once, tips when there is time to read them
  let note = null, tipT = -99; const tips = [];
  const readMs = t => Math.max(3000, Math.min(6500, 1400 + t.length * 34));   // a long tip stays longer
  function hideNote() { const el = $('[data-toast]'); if (el) { el.classList.remove('show'); setTimeout(() => { if (!note) el.textContent = ''; }, 300); } if (note) clearTimeout(note.timer); note = null; }
  // every tip once per save (toxic round 4: "the same five lines three times"): save.said remembers it once it has been up for
  // T.tipRead seconds, also through the dream (cft-camp DREAM_KEEP). Cut off before that = nobody read it: it comes back.
  const saidKey = t => { let h = 5381; for (const ch of String(t)) h = (h * 33 ^ ch.codePointAt(0)) >>> 0; return 't' + h.toString(36); };
  const told = () => { const s = G.save; return s.said && typeof s.said === 'object' ? s.said : (s.said = {}); };
  const unread = t => { if (t.tip && !told()[saidKey(t.text)] && now() - t.at < T.tipRead) tips.unshift(t); };
  const dropNote = () => { const n = note; hideNote(); if (n) unread(n); };
  // the first time ever? (for a warning that explains itself once)
  S.first = k => { const m = told(); if (m[k]) return false; m[k] = 1; G.dirty(); return true; };
  function setNote(n) {
    const el = $('[data-toast]'), c = cur.banner; if (!el) return;
    if (c && (c.card || news(c))) { take(c); if (now() - c.shown < c.ms / 1700) queue.unshift(c); }   // not read yet: back after this answer
    if (note) { clearTimeout(note.timer); if (!n.tip) unread(note); }
    U.log.add({ kind: 'note', e: n.tip ? '💡' : '🔔', text: n.text });
    note = n; n.at = now(); el.textContent = U.touchWords(n.text); el.classList.toggle('tip', !!n.tip); el.classList.add('show');
    n.timer = setTimeout(hideNote, n.ms);
  }
  S.toast = text => setNote({ text: String(text), ms: Math.min(5000, readMs(String(text))) });
  // undo: called when the tip was never shown, so it can come another time
  S.tip = function (text, undo) { if (told()[saidKey(text)] || (note && note.text === text) || tips.some(t => t.text === text)) return; tips.push({ text, undo, tip: true, asked: now(), ms: readMs(text) }); while (tips.length > 3) drop(0); readT = -99; pump(); };   // a fresh look: the fight may have begun this very moment
  const drop = i => { const t = tips.splice(i, 1)[0]; if (t && t.undo && !told()[saidKey(t.text)]) t.undo(); };
  function pump() {
    const t = now(), f = read(), layer = $('[data-layer]');
    if (note && note.tip && t - note.at > T.tipRead) S.first(saidKey(note.text));
    for (let i = tips.length - 1; i >= 0; i--) if (t - tips[i].asked > T.tipKeep) drop(i);
    if (!tips.length || note || cur.banner || queue.length || (layer && layer.children.length) || G.state() !== 'play') return;
    if (f && (t - S.since < T.tipQuiet || t - tipT < T.tipGap)) return;
    tipT = t; setNote(tips.shift());
  }

  // ---- the feed (under the ticket, top left): the same line twice counts up
  S.feed = function (e, text) {
    const box = $('[data-feed]'); if (!box) return;
    U.log.add({ kind: 'street', e, text });
    const top = box.firstElementChild, key = e + '|' + text;
    if (top && top.dataset.k === key && !top.classList.contains('out')) { const n = top.dataset.n = (+top.dataset.n || 1) + 1; let b = top.querySelector('b'); if (!b) top.appendChild(b = document.createElement('b')); b.textContent = '×' + n; return; }
    const it = document.createElement('div');
    it.className = 'cft-fi'; it.dataset.k = key;
    it.innerHTML = '<span>' + esc(e) + '</span>' + esc(U.touchWords(text));
    box.prepend(it);
    while (box.children.length > (read() ? 2 : 5)) box.lastChild.remove();
    setTimeout(() => { it.classList.add('out'); setTimeout(() => it.remove(), 160); }, 2600);
  };

  // ---- the ticker (top middle): one compliment at a time, a joke by nature
  S.ticker = function (text, who, e) {
    const box = $('[data-ticker]'); if (!box || box.children.length || read() > 1 || levelling() || hush()) return;
    U.log.add({ kind: 'street', e, who, text });
    const el = document.createElement('div');
    el.className = 'cft-tk';
    el.innerHTML = '<i></i><p><b></b> <span></span></p>';
    el.querySelector('i').textContent = e || '💬';
    el.querySelector('b').textContent = who ? who + ':' : '';
    el.querySelector('span').textContent = text;
    box.appendChild(el);
    setTimeout(() => el.remove(), 5000);
  };

  let flashT = -99;
  S.flash = function () {
    const f = $('[data-flash]'), t = now(); if (!f || t - flashT < T.flashGap || hush()) return;
    flashT = t; f.style.setProperty('--fl', Math.min(0.6, T.flash)); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  };

  // ---- comic words in the world. gate: may this one appear? list = the words flying now (cft-world fx entries)
  const said = new Map(), MUST = /⚠️|DODGE!|STOMP|RED LIGHT|WEAK SPOT|RELOADED|AMMO|SHOOTER|NO WALL/;
  let side = 1;
  function gate(list, x, y, z, text) {
    const t = now(), p = G.W.player.pos, near = Math.hypot(x - p.x, z - p.z) < T.near, num = /^[-+]?\d+$/.test(text), must = MUST.test(text);
    if ((levelling() || hush()) && /AURA/.test(text)) return null;   // the level says it already
    if (!num && t - (said.get(text) || -99) < T.again) return null;   // "RESISTS" once, not five times
    const rivals = list.filter(f => f.dir.near === near && f.dir.num === num && f.t < f.life), max = near ? (num ? T.nums : T.words) : T.far;
    if (rivals.length >= max) {   // the oldest makes room once it has been read; otherwise the new one is dropped
      const old = rivals.filter(f => must || (!f.dir.must && f.t > f.life * 0.4)).sort((a, b) => b.t - a.t)[0];
      if (!old) return null;
      old.life = old.t;
    }
    if (!num) { said.set(text, t); if (said.size > 60) said.clear(); }
    return { near, num, must, side: (side = -side), at: 0 };
  }
  // place: every frame, in interface pixels: not taller or wider than T allows, beside your body and beside each other
  const RT = new window.THREE.Vector3(), UP = new window.THREE.Vector3(), FW = new window.THREE.Vector3(), V = new window.THREE.Vector3();
  let laneB = 0;
  const hit = (a, b) => Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h;
  function place(list) {
    if (!list.length) return;
    const W = G.W, cam = W.camera, p = W.player.pos;
    cam.matrixWorld.extractBasis(RT, UP, FW);
    const tan = Math.tan(cam.fov * Math.PI / 360), taken = [];
    const foot = W.project(p.x, p.y, p.z), head = W.project(p.x, p.y + 1.9, p.z);
    const body = foot.behind ? null : { x: head.x, y: (foot.y + head.y) / 2, h: Math.abs(foot.y - head.y) / 2 + 4, w: Math.abs(foot.y - head.y) * 0.2 + 6 };
    if (laneB) taken.push({ x: foot.w / 2, y: laneB / 2, w: foot.w * 0.24, h: laneB / 2 });
    for (const f of list) {
      const o = f.sp.position, q = W.project(o.x, o.y, o.z); if (q.behind) continue;
      const deep = Math.max(0.3, -V.copy(o).sub(cam.position).dot(FW)), px = q.h / (2 * tan * deep);   // interface pixels per metre there
      const k = Math.min(1, (f.dir.num ? T.numPx : T.wordPx) / (f.h * px), T.wordWide * q.w / (f.w * px));
      f.sp.scale.multiplyScalar(k);
      const r = { x: q.x, y: q.y, w: f.w * px * k / 2, h: f.h * px * k * 0.4 };
      const bx = body ? body.w + r.w + 4 : 0, s = f.dir.side, top = body ? body.y - body.h : 0;
      const spots = !body || !f.dir.near ? [[q.x, q.y], [q.x, q.y - r.h * 2.2], [q.x, q.y + r.h * 2.2]]
        : [[q.x, q.y], [q.x, Math.min(q.y, top - r.h - 2)], [body.x + s * bx, top + r.h], [body.x - s * bx, top + r.h], [body.x + s * bx, top + r.h * 3.4], [body.x - s * bx, top + r.h * 3.4], [body.x + s * bx, top + r.h * 6], [body.x - s * bx, top + r.h * 6]];
      const free = i => { r.x = spots[i][0]; r.y = spots[i][1]; return r.y > r.h && !(body && hit(r, body)) && !taken.some(b => hit(r, b)); };
      let i = f.dir.at < spots.length && free(f.dir.at) ? f.dir.at : spots.findIndex((_, j) => free(j));   // stay where you are while it is free
      if (i < 0) { f.sp.material.opacity = 0; continue; }   // nowhere to go: rather nothing than soup
      f.dir.at = i; r.x = spots[i][0]; r.y = spots[i][1]; taken.push({ x: r.x, y: r.y, w: r.w, h: r.h });
      o.addScaledVector(RT, (r.x - q.x) / px).addScaledVector(UP, (q.y - r.y) / px);
    }
  }

  const bystander = obj => { const L = G.W.life, C = G.chaos; return L.peds.some(q => q.obj === obj) || L.cars.some(q => q.obj === obj) || (!!C && C.critters.some(q => q.obj === obj)); };

  // the slow tick: tips, the bottom-left stack, where the headline ends, and the "Click to look around" label
  const mouse = document.createElement('div'); mouse.className = 'cft-mouse'; mouse.hidden = true; mouse.textContent = '🖱️ Click to look around';
  shell.insertBefore(mouse, $('[data-layer]'));
  const fine = !shell.classList.contains('touch') && !matchMedia('(pointer: coarse)').matches;
  let freeT = 0, tickT = now(), askT = -99, streetT = -99;   // askT: when the label was last on screen
  function tick() {
    const W = G.W; if (!W || !shell.isConnected) return;
    if (!W.popGate) { W.popGate = gate; W.placeWords = place; 
      // the street in a fight (2026-12-30, the user: "it seems people say less"; measured: this gate ate 95 % of their lines): one line
      // every few seconds, silence only in a big one. hushGate: does a bubble that is up have to go?
      W.sayGate = obj => { const l = read(); if (!l || !bystander(obj)) return true; if (l > 1 || now() - streetT < T.street) return false; streetT = now(); return true; };
      W.hushGate = obj => read() < 2 || !bystander(obj);
      const at = new W.THREE.Vector3(); W.onBubble = (obj, text) => { if (obj === W.avatar || obj.getWorldPosition(at).distanceTo(W.player.pos) < T.near) U.log.add({ kind: 'street', e: '💬', who: obj === W.avatar ? 'You' : '', text }); }; }   // what was said close enough to read
    const t = now(), gone = t - tickT; tickT = t;
    if (S.still()) { for (const q of queue) if (q.keep > 2) q.at += gone; }   // a talk doesn't use up their time (a stale countdown just goes)
    else if (queue.length) next();
    pump();
    const tm = $('[data-timer]'); shell.style.setProperty('--tmh', tm && !tm.hidden ? tm.offsetHeight + 10 + 'px' : '0px');
    const bb = $('[data-boss]'); shell.classList.toggle('bossbar', !!bb && !bb.hidden);
    laneB = cur.word && cur.word.el ? cur.word.el.offsetTop + cur.word.el.parentElement.offsetTop + cur.word.el.offsetHeight + 4 : bb && !bb.hidden ? bb.offsetTop + bb.offsetHeight : 0;
    const free = fine && G.state() === 'play' && !U.menuOpen() && !W.isLocked() && !W.cine && !G.rt.busy && W.wantLock !== false && W.lockSupported;
    freeT = free ? freeT + 1 : 0;
    if (mouse.hidden === freeT > 1) mouse.hidden = freeT <= 1;
    if (!mouse.hidden) askT = now();
  }
  const timer = setInterval(tick, 150);
  S.mouseGone = () => { freeT = 0; if (!mouse.hidden) askT = now(); mouse.hidden = true; };
  S.asked = () => now() - askT < T.grab;   // "Click to look around" was there a moment ago: that click is for the mouse
  S.destroy = () => { clearInterval(timer); hideNote(); queue.length = tips.length = 0; };
  S.test = { cur, queue, tips, gate, note: () => note };
  return S;
}

function create(G, root) {
  const D = G.D;
  const U = {};
  const $ = sel => root.querySelector(sel);
  root.innerHTML = `
  <div class="cft">
    <canvas class="cft-canvas"></canvas>
    <div class="cft-hud" hidden>
      <!-- HUD redesign (2026-11-18): you (top left) · where and when (top centre) · the map (top right) · missions (left)
           · the hotbar: attack + ammo, water, lightning, extinguisher, heal (bottom centre) · actions (bottom right) -->
      <!-- one ticket (2026-12-31, the user's pick of three): level with its XP right under it, time, money, day and street, and the one mission you
           are on. Health, energy and mood wrap round the map; the block's name and its three colours bend over it (.cft-ring) -->
      <div class="cft-tl">
        <div class="cft-hcard cft-ticket">
          <div class="cft-me">
            <div class="cft-lvlbox">
              <button type="button" class="cft-lvl" title="Level: open your Character (talents, charms)"><b data-lvl>1</b><i class="cft-pts" data-pts hidden></i></button>
              <div class="cft-bar xp" title="Experience (blue = rested bonus)"><s data-restbar></s><i data-xpbar></i></div>
            </div>
            <div class="cft-me-main">
              <div class="cft-me-top"><b class="cft-clock" data-clock></b><span class="cft-money" data-money-chip><span>💵</span><b data-money>$0</b></span></div>
              <div class="cft-street" data-street></div>
            </div>
          </div>
          <div class="cft-missions">
            <button class="cft-quest" data-quest type="button">
              <span class="cft-qarrow"><svg viewBox="0 0 24 24" data-qarrow><path d="M12 2 20 21 12 16.5 4 21z"/></svg><i class="cft-ql" data-qletter hidden></i></span>
              <span class="cft-qtext"><b data-qtitle></b><span data-qstep></span></span><span class="cft-qright"><strong class="cft-qtime" data-qtime></strong><strong data-qcount></strong><em data-qdist></em></span>
            </button>
          </div>
        </div>
        <div class="cft-taken" data-taken hidden><i aria-hidden="true"></i><span><b></b><em></em></span><strong></strong><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 21 12 16.5 4 21z"/></svg></div>
        <!-- what is happening, under the ticket and as wide (2026-12-31, the user: "put the happenings and notifications on the left, not the right under the map") -->
        <div class="cft-tc"></div>
        <div class="cft-foe" data-foe hidden><b data-foename></b><div class="cft-bar foe"><i data-foebar></i></div></div>
        <div class="cft-feed" data-feed></div>
        <!-- not on the screen any more, still kept up to date: the phone has them -->
        <div class="cft-offhud" hidden>
          <b data-name></b><div class="cft-mlist" data-mlist></div><button type="button" class="cft-mcount" data-mcount></button>
          <div class="cft-vitals" data-meters><div class="cft-meter cft-hp"><div class="cft-bar hp"><i data-hpbar></i></div><b data-hptext></b></div><div class="cft-meter"><div class="cft-bar e"><i data-ebar></i></div></div><div class="cft-meter"><span data-hface>😊</span><div class="cft-bar h"><i data-hbar></i></div></div></div>
          <div class="cft-boro" data-boro hidden><i></i><b></b></div>
          <button type="button" class="cft-colour" data-colour hidden aria-label="Colour in this block"><span data-colourtext></span><span class="cft-cbars" aria-hidden="true"><i><b data-cbar></b></i><i><b data-cbar></b></i><i><b data-cbar></b></i></span></button>
        </div>
      </div>
      <!-- the four corners (2026-11-18, the user: "all info in the 4 corners, nothing in the middle column or the middle row";
           the map back in the bottom left): top right = where/when, mayhem, boss + foe bars, the feed -->
      <!-- a MEGA's health: its own place at the top, between the corners (2026-12-25: the rank pill lay on it) -->
      <div class="cft-boss" data-boss hidden><b data-bossname></b><div class="cft-bar boss"><i data-bossbar></i></div><small data-bosshint></small></div>
      <div class="cft-raceclock" data-raceclock hidden role="timer"><b></b><span></span></div>
      <div class="cft-tr">
        <!-- the minimap lives top right since 2026-12-18 (the user: "more space for mobile play": the bottom left is the thumb's) -->
        <div class="cft-mmwrap" data-mmwrap data-size="m" title="Minimap: click for the big map">
          <canvas class="cft-mm" data-mm></canvas>
          <svg class="cft-ring" data-ring viewBox="-24 -24 248 248" aria-hidden="true"><defs><path id="cftNameArc" d="M15.2 53.0A97 97 0 0 1 184.8 53.0"/></defs>
            <g class="hp"><path class="o" d="M110.0 195.5A96 96 0 0 1 4.5 90.0"/><path class="b" d="M110.0 195.5A96 96 0 0 1 4.5 90.0"/><path class="v" data-ringhp pathLength="100" d="M110.0 195.5A96 96 0 0 1 4.5 90.0"/></g>
            <g class="e"><path class="o" d="M173.5 161.7A96 96 0 0 1 136.0 189.0"/><path class="b" d="M173.5 161.7A96 96 0 0 1 136.0 189.0"/><path class="v" data-ringe pathLength="100" d="M173.5 161.7A96 96 0 0 1 136.0 189.0"/></g>
            <g class="h"><path class="o" d="M195.5 90.0A96 96 0 0 1 187.7 139.0"/><path class="b" d="M195.5 90.0A96 96 0 0 1 187.7 139.0"/><path class="v" data-ringh pathLength="100" d="M195.5 90.0A96 96 0 0 1 187.7 139.0"/></g>
            <g class="n" data-ringname hidden><path class="band" d="M8.5 57.3A101 101 0 0 1 191.5 57.3"/><text><textPath href="#cftNameArc" startOffset="50%" data-rname></textPath></text><g class="c c0" data-ringc><path class="o" d="M-4.2 46.9A117 117 0 0 1 50.6 -6.0"/><path class="b" d="M-4.2 46.9A117 117 0 0 1 50.6 -6.0"/><path class="v" data-cring pathLength="100" d="M-4.2 46.9A117 117 0 0 1 50.6 -6.0"/></g><g class="c c1" data-ringc><path class="o" d="M60.0 -9.9A117 117 0 0 1 136.2 -11.3"/><path class="b" d="M60.0 -9.9A117 117 0 0 1 136.2 -11.3"/><path class="v" data-cring pathLength="100" d="M60.0 -9.9A117 117 0 0 1 136.2 -11.3"/></g><g class="c c2" data-ringc><path class="o" d="M145.7 -7.7A117 117 0 0 1 202.3 43.3"/><path class="b" d="M145.7 -7.7A117 117 0 0 1 202.3 43.3"/><path class="v" data-cring pathLength="100" d="M145.7 -7.7A117 117 0 0 1 202.3 43.3"/></g></g>
            <g class="i hp"><circle cx="110.0" cy="195.5" r="13"/><g transform="translate(102.0 187.5) scale(.667)"><path d="M12 20S4 14.700 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 14.700 12 20 12 20z"/></g></g>
            <g class="i e"><circle cx="173.5" cy="161.7" r="13"/><g transform="translate(165.5 153.7) scale(.667)"><path d="M13.500 3 5.500 13.500H11L10 21l8-10.500h-5.500z"/></g></g>
            <g class="i h"><circle cx="195.5" cy="90.0" r="13"/><g transform="translate(187.5 82.0) scale(.667)"><circle cx="12" cy="12" r="8.500"/><path data-rmood d="M8.300 14c1.800 2.600 5.600 2.600 7.400 0M9 9.500v.6M15 9.500v.6"/></g></g>
          </svg>
          <div class="cft-mbs" data-mmbadges aria-hidden="true"></div><span data-mmzoom></span>
          <button type="button" class="cft-mmb cft-mmz" data-mmz title="Zoom the minimap" aria-label="Zoom the minimap">±</button>
          <button type="button" class="cft-mmb cft-gfxb" data-gfx title="Graphics: prettier or faster (O)" aria-label="Graphics settings">✨</button>
          <button type="button" class="cft-mmb cft-mms" data-mms title="Map size: small, medium, large (N)" aria-label="Change the map size">⤢</button>
        </div>
      </div>
      <div class="cft-bl">
        <div class="cft-timer" data-timer hidden></div>
        <div class="cft-drive" data-drive hidden aria-hidden="true"><b data-dkmh>0</b><small>km/h</small><em data-dstreak hidden></em><i class="n" title="Nitro (Shift)"><u data-dnitro></u></i><i class="d"><u data-ddrift></u></i></div>
      </div>
      <div class="cft-br">
        <button class="cft-act" data-act type="button" hidden><kbd>E</kbd><span data-acttext></span></button>
        <div class="cft-hbpick" data-hbpick hidden></div>
        <!-- every button in one row (2026-12-31): what you fight and heal with, then what you do -->
        <div class="cft-row"><div class="cft-hotbar" data-hotbar>
          <button type="button" class="cft-hb pick" data-pickopen title="Choose a weapon, element or power" aria-label="Choose a weapon, element or power"><span>⇄</span></button>
          <button type="button" class="cft-hb main" data-bonk title="Attack (left click)" aria-label="Attack"><span data-bonkicon>👊</span>${MOUSE('l')}<em data-ammo></em></button>
          <button type="button" class="cft-hb far cft-mouseonly" data-farhb title="Hold the right button and left click. Scroll to change it" aria-label="What you fire while aiming"><span data-faricon>💧</span>${MOUSE('rl')}<em data-farammo></em></button>
          <button type="button" class="cft-hb smart" data-smartbtn title="Grappling hook: hold it at a wall, let go to fly on (R)" aria-label="Grappling hook"><span data-smart>🪝</span><kbd>R</kbd><em data-smartn></em></button>
          <button type="button" class="cft-hb smart cft-mouseonly" data-foamhb title="Fire extinguisher: hold it at a fire (Q)" aria-label="Fire extinguisher"><span data-foamicon>🧯</span><kbd>Q</kbd><em data-foamn></em></button>
          <button type="button" class="cft-hb super" data-superhb title="Super power: open an odd can (Z). J = the next one" aria-label="Super power" hidden><span data-supericon>🥫</span><kbd>Z</kbd><em data-supern></em></button>
          <button type="button" class="cft-hb super gnome" data-gnomehb title="Gnome charge (G): they run at the nearest figments" aria-label="Gnome charge" hidden><span>🍄</span><kbd>G</kbd><em></em></button>
          <button type="button" class="cft-hb super" data-flushhb title="Royal flush (Y): small figments near you go down the drain" aria-label="Royal flush" hidden><span>🚽</span><kbd>Y</kbd><em></em></button>
          <button type="button" class="cft-hb super" data-duckhb title="Duck taxi (U): on and off" aria-label="Duck taxi" hidden><span>🦆</span><kbd>U</kbd><em></em></button>
          <button type="button" class="cft-hb photo" data-photo title="Take a photo (P): snaps a creature for the Dex when one is close, otherwise a photo for your Album" aria-label="Take a photo"><span>📸</span><kbd>P</kbd></button>
          <button type="button" class="cft-hb" data-quaff title="Eat or drink to heal (T)" aria-label="Heal"><span>🍵</span><kbd>T</kbd></button>
        </div>
        <div class="cft-btns">
          <button type="button" data-dodge class="cft-touch" title="Dodge: jump aside, away from a hit" aria-label="Dodge">🤸</button>
          <button type="button" data-ride data-k="V" title="Ride (V)" aria-label="Ride">🛹</button>
          <button type="button" data-phone data-k="Tab" title="Phone (Tab)" aria-label="Phone">📱</button>
          <button type="button" data-jump class="cft-touch" title="Jump (wall jump off walls, bounce off everything)" aria-label="Jump">⤒</button>
        </div></div>
      </div>
    </div>
    <div class="cft-sight" data-sight hidden aria-hidden="true"><i></i><b data-sightlbl></b></div>
    <div class="cft-joy" data-joy><div class="cft-knob" data-knob></div></div>
    <div class="cft-banners" data-banners></div>
    <div class="cft-toast" data-toast></div>
    <div class="cft-layer" data-layer></div>
    <div class="cft-loading" data-loading hidden><div class="cft-spin">🏙️</div><p data-loadtext></p><span class="cf-load" data-loadbar aria-hidden="true"><i></i></span><div data-loadbtns></div><p class="cft-tip" data-tip></p></div>
    <div class="cft-flash" data-flash></div>
    <div class="cft-hurt" data-hurt></div>
    <canvas class="cft-confetti" data-confetti></canvas>
  </div>`;
  const shell = root.firstElementChild;
  U.canvas = $('.cft-canvas'); U.joy = $('[data-joy]'); U.knob = $('[data-knob]');
  const hudEl = $('.cft-hud');
  if (matchMedia('(pointer: coarse)').matches) shell.classList.add('touch');
  const save = () => G.save;
  // the names of the buttons on the screen instead of keys, for thumbs only (touchWords, top of this file)
  const thumbs = () => shell.classList.contains('touch');
  U.touchWords = t => (thumbs() ? touchWords(t).replace(/🕸️/g, rigIcon()) : String(t == null ? '' : t));
  const rigIcon = () => (G.aim && G.aim.rig ? G.aim.rig().e : '🪝');   // the button shows the tool you chose in Settings
  U.touchWords.pure = touchWords;   // tests
  // the same for every line inside an element (panels, phone pages); key caps and fields stay as they are
  function thumbLines(el) {
    if (!thumbs() || !el) return;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.data.trim().length < 3 || (n.parentElement && n.parentElement.closest('kbd, textarea, style'))) continue; const t = U.touchWords(n.data); if (t !== n.data) n.data = t; }
  }

  // ------------------------------------------------------------------ big screens (2026-12-24)
  // The user: "make the menu's and levels scale to 1080p and 1440p screens, as well as 4k". U.k = how much bigger everything
  // in .cft is drawn (CSS zoom through --ui; the 3D canvas isn't): window size x Settings > Interface size, 1 on phones.
  // Code that puts things on screen works in interface pixels: W.project gives them, U.rect(el) and U.pt(event) turn the
  // page's pixels into them; a canvas in the interface needs U.k x devicePixelRatio backing pixels per interface pixel.
  const UI_SIZES = { s: 0.88, m: 1, l: 1.15, xl: 1.3 }, UI_NAMES = { s: 'Small', m: 'Normal', l: 'Large', xl: 'Extra large' };
  const CFTK = window.CFT && window.CFT.fit ? window.CFT : { fit: () => 1, browserZoom: () => 1 };
  U.k = 1;
  let rectK = 1;   // what getBoundingClientRect is off by: U.k, but 1 in older browsers, which already leave the zoom out
  U.fit = function () {
    const w = innerWidth, h = innerHeight, s = save();
    const k = U.k = CFTK.fit(w, h, UI_SIZES[s && s.settings.uiSize] || 1, CFTK.browserZoom());
    shell.style.setProperty('--ui', k);
    for (const n of [720, 760, 780, 900]) shell.classList.toggle('eh' + n, h / k <= n);
    for (const n of [721, 1180]) shell.classList.toggle('ew' + n, w / k >= n);
    const a = shell.getBoundingClientRect().width, b = root.getBoundingClientRect().width;
    rectK = a && b ? k * a / b : k;
    if (G.W) G.W.uiK = k;
    return k;
  };
  U.rect = el => { const r = el.getBoundingClientRect(), q = 1 / rectK; return { left: r.left * q, top: r.top * q, right: r.right * q, bottom: r.bottom * q, width: r.width * q, height: r.height * q }; };
  U.pt = e => ({ x: e.clientX / U.k, y: e.clientY / U.k });
  const pxK = () => U.k * Math.min(window.devicePixelRatio || 1, 2);   // backing pixels per interface pixel
  U.fit();
  window.addEventListener('resize', U.fit);   // first in line: the maps below measure after it

  // ------------------------------------------------------------------ overlays
  const stack = [];
  let closedT = -1e9;   // when the last dialog closed: the key that ended it must not start the next thing (keyGuard)
  const guarded = () => performance.now() - closedT < D.TUNE.start.keyGuard * 1000;
  // Mashing (toxic round 2): the keys that click through a talk only work in the world again once they were up for a moment.
  const talkKeys = { on: false, up: -1e9, ok: true }, isTalkKey = e => e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space';
  const talkDown = e => { if (!isTalkKey(e) || e.repeat) return; talkKeys.ok = !talkKeys.on || (!talkKeys.held && !guarded() && performance.now() - talkKeys.up >= D.TUNE.start.keyGuard * 1000); if (talkKeys.ok) talkKeys.on = false; talkKeys.held = true; };
  const talkUp = e => { if (isTalkKey(e)) { talkKeys.held = false; talkKeys.up = performance.now(); } };
  window.addEventListener('keydown', talkDown, true); window.addEventListener('keyup', talkUp, true);
  U.isOpen = () => stack.length > 0; U.esc = esc;
  function overlay(html, cls, o) {
    o = o || {};
    const el = document.createElement('div');
    el.className = 'cft-ov ' + (cls || '');
    el.innerHTML = html;
    thumbLines(el);
    const layer = $('[data-layer]');
    if (layer) layer.appendChild(el);   // null once the game was torn down (U.destroy): the dialog just never shows
    const entry = { el, close: null, onEsc: o.onEsc, sheet: !!o.dismiss || /cft-wardwrap|cft-fmap-wrap/.test(cls || ''), talk: /cft-dlg-wrap|cft-cine-wrap|cft-lifewrap/.test(cls || '') || !!el.querySelector('.cft-choose') };
    stack.push(entry);
    if (entry.talk && layer) words.still();
    if (G.W) G.W.unlock();
    entry.close = () => { const i = stack.indexOf(entry); if (i >= 0) stack.splice(i, 1); closedT = performance.now(); talkKeys.on = true; leave(el); el.remove(); if (o.onclose) o.onclose(); if (!stack.length) backToMouse(); };
    if (o.dismiss) el.addEventListener('mousedown', e => { if (e.target === el) entry.close(); });
    return entry;
  }
  // The mouse comes back by itself (2026-12-25): it was captured before the sheet opened, and the sheet was closed with its X, a
  // choice or a key other than Escape (after Escape the browser wants a click first: the "Click to look around" label says so).
  let hadMouse = false;
  function backToMouse() {
    if (!hadMouse) return;
    setTimeout(() => { if (hadMouse && !stack.length && !gfxOv && G.W && G.state() === 'play' && !G.rt.busy && !G.W.cine) G.W.lock(); }, 60);   // a dialog may be followed by the next one
  }
  U.closeAll = () => { while (stack.length) stack[stack.length - 1].close(); if (gfxOv) gfxOv.close(); };
  // a card that stays beside the game: no pause, not in the stack (U.menuOpen doesn't know it)
  function dock(html, onclose) {
    const el = document.createElement('div'); el.className = 'cft-ov cft-gfxwrap stay'; el.innerHTML = html; const layer = $('[data-layer]'); if (layer) layer.appendChild(el);
    if (G.W && G.W.isLocked && G.W.isLocked()) { U.wasLocked = false; G.W.unlock(); }
    return { el, close() { el.remove(); onclose(); } };
  }
  // Closing (2026-12-15, the user: "fast ease-out on open and quick ease-in on close, animate transform and opacity...
  // avoid overlapping/jittery transitions"): the real overlay goes at once (the game, its keys and its tests see it gone
  // that frame), and a copy without listeners plays a quick exit in its own layer (.cft-ghosts, after everything else).
  // Only panels and cards get one: dialogue lines swap straight to the next line, so two never animate over each other.
  // the ghosts live in a shadow root: page-wide queries (the game's and the tests') never find a closing copy
  let ghostSR = null;
  function ghostRoot() {
    if (ghostSR) return ghostSR;
    const box = document.createElement('div'); box.className = 'cft-ghosts'; box.setAttribute('aria-hidden', 'true'); shell.appendChild(box);
    ghostSR = box.attachShadow ? box.attachShadow({ mode: 'open' }) : box;
    const css = document.querySelector('link[rel=stylesheet][href*="app.css"]');
    if (css && ghostSR !== box) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css.href; ghostSR.appendChild(l); }
    return ghostSR;
  }
  ghostRoot();   // made up front, so its stylesheet is cached before the first close
  function leave(el) {
    if (!el.parentNode || el.classList.contains('cft-dlg-wrap') || !el.querySelector('.cft-phone, .cft-card, .cft-ward, .cft-shop')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = ghostRoot();
    const g = el.cloneNode(true);
    g.className = el.className.replace(/\bcft-ov\b/, 'cft-leaving'); g.inert = true; g.removeAttribute('id');
    const w = document.createElement('div'); w.style.display = 'contents';   // the size classes (U.fit) don't reach into the shadow root
    w.className = [...shell.classList].filter(c => /^e[hw]\d/.test(c)).join(' '); w.appendChild(g); box.appendChild(w);
    setTimeout(() => w.remove(), 170);
  }
  // for cft-cine.js: its own overlay (pauses the game like any dialog), "is it on top?", and the HUD fading out
  U.overlay = overlay;
  U.menuOpen = () => stack.length > 0;
  U.isTop = entry => stack[stack.length - 1] === entry;
  // a sheet = something you opened and can always close yourself (a shop, the phone, the map, the wardrobe): a scene waits for it (cft-cine play)
  U.sheetOpen = () => stack.some(e => e.sheet);
  // somebody is talking: a scene, a call, a question, a card between the chapters
  U.talking = () => stack.some(e => e.talk) || !!(G.cine && G.cine.playing) || !!(G.W && G.W.cine && G.W.cine.still);
  // the light of a new level and the like: right away, or once the talk that is on (or starts this very moment) is over
  U.afterTalk = fn => { const go = () => { if (!shell.isConnected) return; if (words.hush()) setTimeout(go, 150); else fn(); }; setTimeout(go, 350); };
  U.cineMode = on => { if (on) shell.setAttribute('data-cine', ''); else shell.removeAttribute('data-cine'); };

  // ------------------------------------------------------------------ graphics (2026-12-24)
  // The user: "a button on top for graphics settings, so it launches super pretty then you can reduce graphics for speed".
  // ✨ by the map (or O): presets + a few switches over the live picture, applied at once (G.setGfx -> W.setGfx).
  const GFX_NAMES = [['auto', '🤖', 'Auto', 'Pretty first, faster if needed'], ['gorgeous', '✨', 'Gorgeous', 'Every effect on'], ['pretty', '🌆', 'Pretty', 'A little lighter'], ['smooth', '🏃', 'Smooth', 'For most laptops'], ['potato', '🥔', 'Potato', 'Speed above all']];
  const GFX_ROWS = [['res', 'Sharpness', [['low', 'Soft'], ['mid', 'Medium'], ['high', 'Sharp'], ['max', 'Extra']]], ['aa', 'Edge smoothing', [['off', 'Off'], ['light', 'Light'], ['strong', 'Strong'], ['ultra', 'Ultra']]], ['shadows', 'Shadows', [['off', 'Off'], ['on', 'On']]],
    ['crowd', 'People and traffic', [['few', 'Few'], ['some', 'Some'], ['busy', 'Busy']]], ['detail', 'Detail and distance', [['near', 'Near'], ['mid', 'Medium'], ['far', 'Far']]]];
  // edge smoothing = anti-aliasing (cft-post P.setAA): what each choice does, under the row
  const AA_SAYS = { off: 'Raw pixels: roofs and wires look like little stairs, but it is the fastest.', light: 'Smooths the worst stairs and costs almost nothing.', strong: 'Clean roofs, railings, leaves and faces. Best for most computers.', ultra: 'Draws the city bigger and shrinks it to fit: the finest edges, for strong graphics cards.' };
  const gfxNow = p => ({ aa: p.ss > 1 ? 'ultra' : p.msaa > 2 ? 'strong' : p.edge || p.msaa ? 'light' : 'off', res: p.px <= 0.62 ? 'low' : p.px < 0.95 ? 'mid' : p.px <= 1.3 ? 'high' : 'max', shadows: p.shadows ? 'on' : 'off', crowd: p.pedK <= 0.4 ? 'few' : p.pedK <= 0.7 ? 'some' : 'busy', detail: p.k <= 0.45 ? 'near' : p.k <= 0.8 ? 'mid' : 'far' });
  let gfxOv = null;
  const looks = () => G.W && G.W.post && G.W.post.looks;   // styles to try (cft-looks.js)
  // It stays while you play (2026-12-28, the user: "stay on so i can change the visual setting and play a game a little to see how
  // it feels"): a docked card, not an overlay, so nothing stops, and the keys and the mouse stay the game's. While the mouse steers the
  // camera, O gives it back for the card; O again (or the X) closes it; a click on the game takes the mouse again.
  U.gfxPanel = function () {
    if (gfxOv && G.W.isLocked()) { U.wasLocked = false; G.W.unlock(); return gfxOv; }
    if (gfxOv) { gfxOv.close(); backToMouse(); return null; }
    if (!G.W || !G.W.perf) return null;
    const byKey = !!(G.W.isLocked && G.W.isLocked()), ov = gfxOv = dock('<div class="cft-card cft-gfx" role="dialog" aria-label="Graphics settings"><header><b>Graphics</b><span class="cft-fps" data-fps></span><button type="button" class="cft-x" data-gx aria-label="Close">✕</button></header><p class="cft-gstay">' + (G.W.TOUCH ? 'Stays open while you play.' : 'Stays open while you play. Click on the game to steer, <b>O</b> to get the mouse back.') + '</p><div data-gbody></div></div>', () => { clearInterval(tick); gfxOv = null; });
    const card = ov.el.querySelector('.cft-gfx'), body = ov.el.querySelector('[data-gbody]'), fps = ov.el.querySelector('[data-fps]');
    const draw = () => {
      const cur = G.gfxOf(), p = G.W.perf(), now = gfxNow(p);
      body.innerHTML = '<div class="cft-gpre">' + GFX_NAMES.map(q => '<button type="button" data-gp="' + q[0] + '" aria-pressed="' + (cur.preset === q[0]) + '"><i>' + q[1] + '</i><b>' + q[2] + '</b><small>' + q[3] + '</small></button>').join('') + '</div>' +
        (!p.low && looks() ? '<div class="cft-gfxh"><b>Style</b><span class="cft-seg"><button type="button" data-gl="" aria-pressed="' + !G.styleOf().id + '">Off</button></span></div>' + ['film', 'art'].map(kd => '<p class="cft-glk">' + (kd === 'film' ? 'Colour looks (LUTs)' : 'Drawn looks (shaders)') + '</p><div class="cft-glist">' + looks().list.filter(q => q.kind === kd).map(q => '<button type="button" data-gl="' + q.id + '" aria-pressed="' + (G.styleOf().id === q.id) + '"><i aria-hidden="true">' + q.e + '</i>' + q.n + '</button>').join('') + '</div>').join('') +
            '<label class="cft-grow"><span>How strong</span><input type="range" min="10" max="100" step="5" data-gk value="' + Math.round(G.styleOf().k * 100) + '"></label><p class="cft-glk">[ and ] switch styles while you play</p>' : '') +
        GFX_ROWS.filter(r => !p.low || r[0] !== 'shadows' && r[0] !== 'aa').map(r => '<div class="cft-grow"><span>' + r[1] + '</span><div class="cft-seg" role="group" aria-label="' + r[1] + '">' + r[2].map(o => '<button type="button" data-gs="' + r[0] + '" data-gv="' + o[0] + '" aria-pressed="' + (now[r[0]] === o[0]) + '">' + o[1] + '</button>').join('') + '</div></div>' + (r[0] === 'aa' ? '<p class="cft-glk cft-gaa">' + AA_SAYS[now.aa] + '</p>' : '')).join('') +
        (p.low ? '<p class="small">This is the lighter city, without the effects. Choose Gorgeous or Pretty and open the game again for the full one.</p>' :
          '<div class="cft-gfxh"><b>Effects</b><span class="cft-seg"><button type="button" data-ga="on">All on</button><button type="button" data-ga="off">All off</button></span></div><div class="cft-gfxs">' +
          G.W.fxList.map(f => '<button type="button" role="switch" data-ge="' + f.k + '" aria-checked="' + !!(p.fx && p.fx[f.k]) + '"><span>' + f.n + '</span><i aria-hidden="true"></i></button>').join('') + '</div>');
    };
    // redraw, then put the keyboard back where it was (the buttons are new)
    let byMouse = false;   // clicked with the mouse: the card gives the keyboard back, or Space would press the button again instead of jumping
    const again = sel => { const t = card.scrollTop; draw(); const b = body.querySelector(sel); if (b && !byMouse) b.focus({ preventScroll: true }); card.scrollTop = t; show(); };
    const show = () => { const p = G.W.perf(); fps.textContent = p.fps + ' fps'; fps.dataset.q = p.fps >= 50 ? 'good' : p.fps >= 30 ? 'ok' : 'bad'; };
    const tick = setInterval(show, 500);
    ov.el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      byMouse = e.detail > 0; if (byMouse) b.blur();
      if (b.dataset.gx != null) { ov.close(); return; }   // closed with the mouse: it stays yours, a click on the game takes it (2027-01-01)
      if (b.dataset.gl != null) { G.setStyle({ id: b.dataset.gl || null }); G.dirty(); again('[data-gl="' + b.dataset.gl + '"]'); return; }
      if (b.dataset.gp) { G.setGfx({ preset: b.dataset.gp, sw: {} }); G.sfx && G.sfx.click && G.sfx.click(); again('[data-gp="' + b.dataset.gp + '"]'); }
      else if (b.dataset.ge || b.dataset.ga) {
        const sw = Object.assign({}, G.gfxOf().sw), k = b.dataset.ge, fx = G.W.perf().fx; delete sw.glow;   // the old one-for-all switch
        if (k) sw['fx_' + k] = fx[k] ? 'off' : 'on'; else for (const f of G.W.fxList) sw['fx_' + f.k] = b.dataset.ga;
        G.setGfx({ sw }); again(k ? '[data-ge="' + k + '"]' : '[data-ga="' + b.dataset.ga + '"]');
      }
      else if (b.dataset.gs) { G.setGfx({ sw: Object.assign({}, G.gfxOf().sw, { [b.dataset.gs]: b.dataset.gv }) }); again('[data-gs="' + b.dataset.gs + '"][data-gv="' + b.dataset.gv + '"]'); }
    });
    ov.el.addEventListener('input', e => { if (e.target.dataset.gk != null) { G.setStyle({ k: +e.target.value / 100 }); G.dirty(); } });
    // the keyboard is in the card (opened with a key, no mouse in play): Tab and Space are the card's, Escape goes back to the game
    ov.el.addEventListener('change', e => { if (e.target.dataset.gk != null) e.target.blur(); });
    ov.el.addEventListener('keydown', e => { if (e.code === 'KeyO') { e.preventDefault(); e.stopPropagation(); ov.close(); } else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); document.activeElement.blur(); } else if (/^(Tab|Space|Enter|Arrow\w+)$/.test(e.code)) e.stopPropagation(); });
    U.gfxSync = () => { if (gfxOv === ov) { const t = card.scrollTop; draw(); card.scrollTop = t; } };   // [ and ] changed the style
    draw(); show();
    const on = body.querySelector('[aria-pressed="true"]'); if (on && !byKey && !hadMouse && !G.W.TOUCH) on.focus({ preventScroll: true });
    return ov;
  };
  // the game lowered the graphics by itself: say so once, and show where to change it
  U.gfxNudge = function () { U.tip('Running slowly? Switch a few effects off with ✨ by the map, or pick Smooth.'); const b = $('[data-gfx]'); if (b) { b.classList.add('pulse'); setTimeout(() => b.classList.remove('pulse'), 6000); } };

  // ------------------------------------------------------------------ small notices
  // All of them go through the director (top of this file): it decides what shows, where and when.
  U.log = messageLog(G);
  const words = U.words = director(G, U, shell);
  U.toast = text => words.toast(text);             // an answer or a warning: at once
  U.tip = (text, undo) => { if (G.dreaming && G.dreaming()) { if (undo) undo(); return; } words.tip(text, undo); };   // something to learn: not in the nightmare, and when it is quiet; undo() if it never got shown
  U.feed = (e, text) => words.feed(e, text);
  U.taken = h => {   // you stand in a block a villain has taken (cft-story.js takenHint): {e, t, s, d: distance, a: where, from the camera} | null
    const el = $('[data-taken]'); if (!el) return; if (el.hidden !== !h) el.hidden = !h; if (!h) return;
    [['i', h.e], ['b', h.t], ['em', h.s], ['strong', h.d]].forEach(q => { const c = el.querySelector(q[0]); if (c.textContent !== q[1]) c.textContent = q[1]; });
    el.querySelector('svg').style.transform = 'rotate(' + h.a.toFixed(2) + 'rad)';
  };
  U.clearBanners = () => words.clear();            // tests: start from an empty queue
  // the fever dream (G.dreaming, 2026-11-27): no achievement, level, borough, discovery or "done" banners while it runs
  const DREAM_QUIET = { ach: 1, level: 1, boro: 1, done: 1 };
  U.banner = function (title, sub, kind, color) {
    if (G.dreaming && G.dreaming() && (DREAM_QUIET[kind] || /Discovered/.test(title || ''))) return;
    words.banner(title, sub, kind, color);
  };
  U.prompt = function (text) {
    const b = $('[data-act]');
    if (!text) { b.hidden = true; return; }
    b.hidden = false;
    $('[data-acttext]').textContent = text;
  };
  U.timer = function (label, secs) {
    const el = $('[data-timer]');
    if (label == null) { el.hidden = true; return; }
    el.hidden = false;
    const s = Math.ceil(secs);
    el.innerHTML = '<span>' + esc(label) + '</span><b class="' + (s <= 10 ? 'low' : '') + '">' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + '</b>';
  };
  U.loading = function (text, error, part) {   // part: how far, 0 to 1 (left out: the bar just runs)
    const el = $('[data-loading]');
    if (text == null) { el.hidden = true; hudEl.hidden = false; return; }
    el.hidden = false; hudEl.hidden = true;
    $('[data-loadtext]').textContent = text;
    const bar = $('[data-loadbar]'); bar.hidden = !!error; bar.classList.toggle('is-known', part != null); if (part != null) bar.style.setProperty('--p', Math.round(Math.max(0, Math.min(1, part)) * 100));
    $('[data-tip]').textContent = '💡 ' + U.touchWords(D.TIPS[Math.floor(Date.now() / 6000) % D.TIPS.length]);
    $('[data-loadbtns]').innerHTML = error ? '<button class="cft-btn" type="button" onclick="location.reload()">Try again</button>' : '';
  };
  U.hurt = function () { const f = $('[data-hurt]'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); };
  U.foe = function (o) {
    const el = $('[data-foe]');
    if (!o) { if (!el.hidden) el.hidden = true; return; }
    el.hidden = false; el.className = 'cft-foe ' + (o.rank || '');
    setText('foe', '[data-foename]', o.name + ' · level ' + o.lvl); $('[data-foebar]').style.setProperty('--p', Math.max(0, Math.min(1, (o.pct * 100) / 100)));
  };
  U.flash = () => words.flash();
  U.fade = async function (fn, text, night) {   // night: a face, asleep: the moon goes past the window and the sun comes up
    const o = overlay((night ? '<div class="cft-night" aria-hidden="true"><div class="win"><i class="moon"></i><i class="sun"></i><b></b></div><div class="bed"><span class="face">' + night + '</span><span class="quilt"></span><em>z</em><em>z</em><em>Z</em></div></div>' : '') + '<div class="cft-fadetext">' + esc(text || '') + '</div>', 'cft-fade');
    await new Promise(r => setTimeout(r, night ? 2300 : 900));
    await fn();
    await new Promise(r => setTimeout(r, 700));
    o.close();
  };
  // the race clock, big at the top in the middle (toxic round 4, N12): o = {t (seconds, null = not started), line, low} or null
  U.raceClock = function (o) {
    const el = $('[data-raceclock]'); if (!o) { if (!el.hidden) el.hidden = true; return; }
    el.hidden = false; el.classList.toggle('low', !!o.low);
    const b = el.children[0], s = el.children[1], big = o.big || o.t == null ? o.big || '🏁' : U.fmtRace(o.t, 1);
    if (b.textContent !== big) b.textContent = big; if (s.textContent !== o.line) s.textContent = o.line;
  };
  U.fmtRace = (t, tenth) => { const v = tenth ? Math.floor(t * 10 + 1e-6) / 10 : Math.floor(t + 1e-6), m = Math.floor(v / 60), s = v - m * 60; return m + ':' + (tenth ? s.toFixed(1).padStart(4, '0') : String(s).padStart(2, '0')); };
  U.countdown = function (cb, from) {
    const el = document.createElement('div');
    el.className = 'cft-count';
    shell.appendChild(el);
    let n = from == null ? 3 : from;
    const step = () => {
      el.textContent = n > 0 ? n : 'GO!';
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      G.sfx.tick();
      if (n === 0) { cb(); setTimeout(() => el.remove(), 700); return; }
      n--; setTimeout(step, 800);
    };
    step();
  };
  U.progress = function (text, secs) {
    return new Promise(res => {
      const o = overlay('<div class="cft-prog"><b>' + esc(text) + '</b><div class="cft-bar big"><i></i></div></div>', 'cft-mini');
      const bar = o.el.querySelector('i');
      const t0 = performance.now();
      const tick = () => { const t = (performance.now() - t0) / (secs * 1000); bar.style.setProperty('--p', Math.min(1, t)); if (t < 1) requestAnimationFrame(tick); else { o.close(); res(); } };
      tick();
    });
  };
  // confetti
  let conf = [];
  U.confetti = function () {
    const cv = $('[data-confetti]');
    cv.width = innerWidth; cv.height = innerHeight;
    const cols = ['#6b4eff', '#ffc21f', '#ff5c8a', '#20c997', '#3b82f6', '#ff8a3d'];
    for (let i = 0; i < 140; i++) conf.push({ x: innerWidth / U.k / 2 + (Math.random() - 0.5) * 200, y: innerHeight / U.k * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6, c: cols[i % cols.length], s: 5 + Math.random() * 6, t: 0 });
    if (conf.length === 140) requestAnimationFrame(confStep);
  };
  function confStep() {
    const cv = $('[data-confetti]'); if (!cv) return;
    const g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.scale(U.k, U.k);
    conf = conf.filter(p => p.t < 3.2);
    for (const p of conf) { p.t += 0.016; p.x += p.vx; p.y += p.vy; p.vy += 0.45; p.vx *= 0.99; p.r += 0.2; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
    if (conf.length) requestAnimationFrame(confStep); else g.clearRect(0, 0, cv.width, cv.height);
  }

  // ------------------------------------------------------------------ dialogue
  function speakerOf(line, who) {
    const m = /^([^:]{2,24}):\s(.*)$/s.exec(line);
    if (m) {
      const name = m[1].trim();
      const id = Object.keys(D.CAST).find(k => D.CAST[k].n === name || D.CAST[k].n.split(' ').pop() === name || D.CAST[k].n.split(' ')[0] === name || k === name.toLowerCase());
      if (id) return { id, name: D.CAST[id].n, e: D.CAST[id].e, text: m[2] };
      if (name === 'Everyone' || name.startsWith(save().kids[0] ? save().kids[0].name : '§')) return { id: null, name, e: name === 'Everyone' ? '🎉' : '🧒', text: m[2] };
    }
    const c = who && D.CAST[who];
    return { id: who, name: c ? c.n : '', e: c ? c.e : '💬', text: line };
  }
  function portrait(e, key) { return '<div class="cft-face">' + G.face(key, e || '💬') + '</div>'; }   // key: whose head shot (cft-game.js G.face)
  // U.dialog({who, lines, ask: {q, opts: [{t, need, reply, good}]}}) -> true when a good answer was picked (or no question)
  U.dialog = function (o) {
    return new Promise(resolve => {
      const ov = overlay('<div class="cft-dlg"><div class="cft-dlg-in">' + portrait('') + '<div class="cft-dlg-body"><b class="cft-dlg-name"></b><p class="cft-dlg-text"></p><div class="cft-dlg-opts"></div></div></div><span class="cft-dlg-next">▶</span></div>', 'cft-dlg-wrap');
      const lines = (o.lines || []).slice();
      const face = ov.el.querySelector('.cft-face'), nm = ov.el.querySelector('.cft-dlg-name'), tx = ov.el.querySelector('.cft-dlg-text'), op = ov.el.querySelector('.cft-dlg-opts'), nx = ov.el.querySelector('.cft-dlg-next');
      let typing = null, full = '', i = -1, done = false;
      function show(line, sp) {
        sp = sp || speakerOf(line, o.who);
        if (o.name) { sp.name = o.name; sp.e = o.e || sp.e; sp.id = o.name; }
        face.innerHTML = G.face(sp.id, sp.e || '💬'); nm.textContent = sp.name || '';
        full = U.touchWords(G.text(sp.text)); tx.textContent = ''; U.log.add({ kind: 'talk', e: sp.e, k: sp.id, who: sp.name, text: full });
        if (G.W && G.W.mood && window.CFTFaces) { const md = window.CFTFaces.moodOf(sp.text, sp.id, null), f = sp.id && sp.id !== 'me' && G.actorOf ? G.actorOf(sp.id, 8) : null; if (f) G.W.mood(f, md, 6); G.W.mood(null, sp.id === 'me' ? md : window.CFTFaces.back(md), 5); }
        let k = 0;
        clearInterval(typing);
        typing = setInterval(() => { k += 2; tx.textContent = full.slice(0, k); if (k >= full.length) { clearInterval(typing); typing = null; } }, 16);
      }
      function next() {
        if (done) return;
        if (typing) { clearInterval(typing); typing = null; tx.textContent = full; return; }
        i++;
        if (i < lines.length) { show(lines[i]); if (o.onLine && !o.askAgain && o.result === undefined) o.onLine(i); return; }   // onLine: the voice for line i (cft-cine.js, scenes turned off)
        if (o.ask) return ask();
        finish(true);
      }
      function ask() {
        nx.hidden = true;
        if (o.ask.q) { const sp = speakerOf(o.ask.q, null); face.innerHTML = G.face('me', '🙂'); nm.textContent = G.save.name; tx.textContent = sp.text; }
        op.innerHTML = o.ask.opts.map((a, k) => {
          const need = a.need ? Object.keys(a.need).map(s => (D.STATS.find(x => x.id === s) || { e: '' }).e + ' ' + a.need[s]).join(' ') : '';
          const lock = a.need && Object.keys(a.need).some(s => G.stat(s) < a.need[s]);
          return '<button type="button" class="cft-opt' + (lock ? ' lock' : '') + '" data-k="' + k + '"><kbd>' + (k + 1) + '</kbd>' + esc(a.t) + (need ? ' <em>' + esc(need) + '</em>' : '') + '</button>';
        }).join('');
      }
      function choose(k) {
        const a = o.ask.opts[k]; if (!a) return;
        const lock = a.need && Object.keys(a.need).some(s => G.stat(s) < a.need[s]);
        op.innerHTML = '';
        nx.hidden = false;
        if (lock) {
          const s = Object.keys(a.need)[0], st = D.STATS.find(x => x.id === s);
          show('', { id: 'me', e: '😅', name: G.save.name, text: 'You open your mouth... and nothing smooth comes out. (Needs ' + st.name + ' ' + a.need[s] + ', you have ' + Math.floor(G.stat(s)) + '.) Try another answer, or come back later.' });
          lines.length = 0; i = 0; o.askAgain = true;
          return;
        }
        U.log.add({ kind: 'talk', e: '🙂', k: 'me', who: G.save.name, text: a.t });
        show('', { id: o.who, e: (speakerOf('', o.who).e), name: (speakerOf('', o.who).name), text: a.reply });
        lines.length = 0; i = 0;
        o.result = !!a.good;
        o.ask = null;
      }
      function finish(v) { done = true; clearInterval(typing); if (o.onClose) o.onClose(); ov.close(); document.removeEventListener('keydown', key, true); resolve(o.result !== undefined ? o.result : v); }
      ov.el.addEventListener('click', e => {
        const b = e.target.closest('[data-k]');
        if (b) { choose(+b.dataset.k); return; }
        if (op.children.length) return;
        if (o.askAgain && !typing) { o.askAgain = false; ask(); return; }
        next();
      });
      function key(e) {
        if (stack[stack.length - 1] !== ov) return;
        if (/^Digit[1-9]$/.test(e.code) && op.children.length) { choose(+e.code.slice(5) - 1); e.preventDefault(); e.stopPropagation(); return; }
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
          e.preventDefault(); e.stopPropagation();
          if (op.children.length) return;
          if (o.askAgain && !typing) { o.askAgain = false; ask(); return; }
          next();
        }
        if (e.code === 'Escape' && !o.ask) { e.preventDefault(); e.stopPropagation(); finish(true); }
      }
      document.addEventListener('keydown', key, true);
      next();
    });
  };
  // U.choose({who, title, text, opts: [{t, v}]}) -> v
  U.choose = function (o) {
    return new Promise(resolve => {
      const c = o.who && D.CAST[o.who];
      const sp = c ? speakerOf(o.text || '', o.who) : { e: '', name: o.title || '', text: o.text || '' };
      const ov = overlay('<div class="cft-card cft-choose">' + (c || o.name ? '<div class="cft-choose-head">' + portrait(c ? c.e : o.e, c ? o.who : o.name) + '<b>' + esc(c ? c.n : o.name) + (o.extra ? ' <small>' + esc(o.extra) + '</small>' : '') + '</b></div>' : (o.title ? '<h3>' + esc(o.title) + '</h3>' : '')) +
        '<p>' + esc(c ? sp.text : o.text).replace(/\n/g, '<br>') + '</p><div class="cft-opts">' +
        o.opts.map((x, k) => '<button type="button" class="cft-opt' + (x.off ? ' off' : '') + '" data-k="' + k + '"' + (x.off ? ' aria-disabled="true"' : '') + '><kbd>' + (o.quick && !k ? 'E' : k + 1) + '</kbd>' + esc(x.t) + '</button>').join('') + '</div></div>', 'cft-center', { dismiss: true, onclose: () => finish(null) });
      let done = false;
      function finish(v) { if (done) return; done = true; document.removeEventListener('keydown', key, true); ov.close(); resolve(v); }
      ov.el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b && !o.opts[+b.dataset.k].off) finish(o.opts[+b.dataset.k].v); });   // grey options (off) can't be picked
      function key(e) {
        if (stack[stack.length - 1] !== ov) return;
        if (/^Digit[1-9]$/.test(e.code)) { const x = o.opts[+e.code.slice(5) - 1]; if (x && !x.off) { e.preventDefault(); e.stopPropagation(); finish(x.v); } }
        if (o.quick && (e.code === 'KeyE' || e.code === 'Enter' && !(e.target.closest && e.target.closest('[data-k]')))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) finish(o.opts[0].v); }   // E, then E again: the first one
        if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null); }
      }
      document.addEventListener('keydown', key, true);
    });
  };
  U.confirm = (text, ok) => U.choose({ title: 'Are you sure?', text, opts: [{ t: ok || 'Yes', v: true }, { t: 'Cancel', v: false }] }).then(v => !!v);
  U.ask = function (label, dflt) {
    return new Promise(resolve => {
      const ov = overlay('<form class="cft-card cft-askf"><h3>' + esc(label) + '</h3><input type="text" maxlength="32" value="' + esc(dflt || '') + '"><div class="cft-opts row"><button class="cft-btn primary" type="submit">OK</button><button class="cft-btn" type="button" data-x>Cancel</button></div></form>', 'cft-center', { onclose: () => resolve(null) });
      const f = ov.el.querySelector('form'), inp = f.querySelector('input');
      setTimeout(() => { inp.focus(); inp.select(); }, 30); const t0 = performance.now();
      f.addEventListener('submit', e => { e.preventDefault(); if (performance.now() - t0 < 400 && !window.CFT_TEST) return;   // the Enter that ended the talk before this
        const v = inp.value; resolve(v); ov.close(); });
      f.querySelector('[data-x]').onclick = () => { ov.close(); resolve(null); };
      inp.addEventListener('keydown', e => e.stopPropagation());
    });
  };

  // ------------------------------------------------------------------ minigames
  U.dance = function (n, speed, title, o) {   // o: {who: the figure you dance against, lift: true}. You do the moves beside the card: cft-dance.js
    return new Promise(resolve => {
      const arrows = [['ArrowLeft', '⬅️', 'KeyA'], ['ArrowUp', '⬆️', 'KeyW'], ['ArrowDown', '⬇️', 'KeyS'], ['ArrowRight', '➡️', 'KeyD']];
      const ov = overlay('<div class="cft-card cft-dance"><h3>' + (title || '💃 Dance-off!') + '</h3><p class="muted">Hit the arrow (or WASD) before the ring closes.</p>' +
        '<div class="cft-dance-stage"><div class="cft-dance-ring"></div><div class="cft-dance-arrow">🎵</div></div>' +
        '<div class="cft-dance-score"><span data-hit>0</span> / ' + n + '</div><div class="cft-dance-pads">' +
        arrows.map((a, k) => '<button type="button" data-k="' + k + '">' + a[1] + '</button>').join('') + '</div></div>', 'cft-center');
      const D3 = G.dance ? G.dance.start(o) : null; if (D3) ov.el.classList.add('cft-dance3d');
      const ring = ov.el.querySelector('.cft-dance-ring'), arr = ov.el.querySelector('.cft-dance-arrow'), hitEl = ov.el.querySelector('[data-hit]');
      if (G.W && !D3) G.W.pose = 'dance';
      const shut = ov.close; ov.close = () => { if (D3) D3.stop(); shut(); };
      let i = 0, hits = 0, cur = -1, t0 = 0, win = 1.25 / (speed || 1), raf = 0, done = false, wait = 0;
      function nextBeat() {
        if (i >= n) return end();
        cur = Math.floor(Math.random() * 4); t0 = performance.now(); i++;
        arr.textContent = arrows[cur][1]; arr.className = 'cft-dance-arrow'; ring.style.transform = 'scale(1)'; ov.el.dataset.k = cur; if (D3) D3.call(cur);
      }
      function judge(k) {
        if (cur < 0 || done) return;
        const t = (performance.now() - t0) / 1000 / win;
        if (k === cur && t <= 1) { hits++; if (D3) D3.hit(k, t < 0.55); arr.className = 'cft-dance-arrow ' + (t < 0.55 ? 'perfect' : 'good'); G.sfx.tick(); }
        else { arr.className = 'cft-dance-arrow miss'; if (D3) D3.miss(); }
        hitEl.textContent = hits;
        cur = -1; wait = performance.now() + 260;
      }
      function loop() {
        if (done) return;
        raf = requestAnimationFrame(loop);
        const now = performance.now();
        if (cur < 0) { if (now > wait) nextBeat(); return; }
        const t = (now - t0) / 1000 / win;
        ring.style.transform = 'scale(' + Math.max(0.05, 1 - t) + ')';
        if (t > 1) { arr.className = 'cft-dance-arrow miss'; if (D3) D3.miss(); cur = -1; wait = now + 260; }
      }
      function end() {
        done = true; cancelAnimationFrame(raf);
        document.removeEventListener('keydown', key, true);
        if (G.W && !D3) G.W.pose = null;
        const sc = hits / n; if (D3) D3.end(sc >= 0.7);
        arr.textContent = sc >= 0.7 ? '🎉' : '😅';
        setTimeout(() => { ov.close(); resolve(sc); }, D3 ? 1700 : 900);
      }
      function key(e) {
        const k = arrows.findIndex(a => a[0] === e.code || a[2] === e.code);
        if (k >= 0) { e.preventDefault(); e.stopPropagation(); judge(k); }
        if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); i = n; hits = 0; end(); }
      }
      ov.el.addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (b) { e.preventDefault(); judge(+b.dataset.k); } });
      document.addEventListener('keydown', key, true);
      if (window.CFT_TEST && window.CFT_TEST.autoplay) { const bot = setInterval(() => { if (done) return clearInterval(bot); if (cur >= 0) judge(cur); }, 120); }
      setTimeout(loop, 500);
    });
  };
  U.quiz = function (qs, need, who) {
    return new Promise(resolve => {
      // new ones first (G.quizPick remembers what you were asked), and the right answer is not always the same button
      const list = G.quizPick(qs, Math.max(need + 1, 3)).map(q => { const o = q[1].map((a, k) => [a, k === q[2], Math.random()]).sort((a, b) => a[2] - b[2]); return [q[0], o.map(a => a[0]), o.findIndex(a => a[1])]; });
      let i = 0, right = 0;
      const head = who ? '<div class="cft-choose-head">' + portrait(who.e, who.n) + '<b>' + esc(who.n) + '</b></div>' : '<h3>❓ Quiz</h3>';
      const ov = overlay('<div class="cft-card cft-quiz">' + head + '<p class="cft-quiz-n"></p><p class="cft-quiz-q"></p><div class="cft-opts"></div></div>', 'cft-center');
      const nEl = ov.el.querySelector('.cft-quiz-n'), qEl = ov.el.querySelector('.cft-quiz-q'), oEl = ov.el.querySelector('.cft-opts');
      function show() {
        if (i >= list.length) return end();
        const q = list[i];
        nEl.textContent = 'Question ' + (i + 1) + ' of ' + list.length + ' · ' + right + ' right (need ' + need + ')';
        qEl.textContent = q[0];
        oEl.innerHTML = q[1].map((a, k) => '<button type="button" class="cft-opt" data-k="' + k + '"><kbd>' + (k + 1) + '</kbd>' + esc(a) + '</button>').join('');
      }
      function pickAns(k) {
        const q = list[i]; if (!q) return;
        const ok = k === q[2];
        if (ok) right++;
        const btns = oEl.querySelectorAll('button');
        btns.forEach((b, j) => { b.disabled = true; if (j === q[2]) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); });
        (ok ? G.sfx.tick : G.sfx.fail)();
        i++;
        setTimeout(show, ok || window.CFT_TEST ? 750 : 1700);   // wrong: long enough to read the right one
      }
      function end() {
        const ok = right >= need;
        document.removeEventListener('keydown', key, true);
        qEl.textContent = ok ? '🎉 ' + right + ' right. You passed!' : '😅 ' + right + ' right. You need ' + need + '. Try again!';
        nEl.textContent = '';
        oEl.innerHTML = '<button type="button" class="cft-btn primary" data-done>OK</button>';
        oEl.querySelector('[data-done]').onclick = () => { ov.close(); resolve(ok); };
      }
      ov.el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b && !b.disabled) pickAns(+b.dataset.k); });
      function key(e) { if (/^Digit[1-4]$/.test(e.code)) { e.preventDefault(); e.stopPropagation(); const b = oEl.querySelector('[data-k="' + (+e.code.slice(5) - 1) + '"]'); if (b && !b.disabled) pickAns(+b.dataset.k); } }
      document.addEventListener('keydown', key, true);
      if (window.CFT_TEST && window.CFT_TEST.autoplay) { const bot = setInterval(() => { const q = list[i]; if (!q) return clearInterval(bot); const b = oEl.querySelector('[data-k="' + q[2] + '"]'); if (b && !b.disabled) pickAns(q[2]); }, 150); }
      show();
    });
  };

  // ------------------------------------------------------------------ help + start screen
  // All the controls, grouped (H, or the phone's Help): [heading, [[keys, what], ...]]
  const HELP_KEYS = [
    ['Moving', [['W A S D', 'walk, the mouse looks (click to capture it)'], ['Shift', 'sprint'], ['Space', 'jump, again in the air: double jump'], ['Space at a wall', 'wall jump; benches, bins and heads are bouncy'], ['Space while climbing', 'leap up if you look at the wall, jump off if you look away'], ['Space held in the air', 'glide or jetpack'], ['A / D + Space', 'dodge; with Shift: a low roll'], ['G', 'dodge, until the gnomes are yours: then they charge'], ['V', 'on / off your ride'], ['U', 'your duck taxi, once Quackzilla likes you']]],
    ['Fighting', [['Y', 'royal flush, a present of the Loo Tenant'], ['Left click', 'hit with what is in your hand (also F)'], ['Right mouse held + left click', 'aim and fire your distance weapon, element or power'], ['Dodge a swing', 'they are wide open for a few seconds: hit them now'], ['T', 'eat or drink to heal'], ['Red shape', 'get out of it'], ['Blue shape', 'jump over it'], ['Violet shape', 'roll under it']]],
    ['Choosing', [['Middle mouse held (or 1)', 'the wheel: what is in your hand'], ['Scroll', 'what you fire while aiming'], ['2 3 4', 'distance weapons, elements, powers; again = the next one'], ['L', 'choose which of them the scroll wheel shows'], ['R held', 'hook or web at a wall, let go to fly on'], ['Q held', 'fire extinguisher']]],
    ['Driving', [['E', 'borrow a parked car, get out'], ['Shift', 'nitro'], ['Space held + A / D', 'drift, let go for a burst'], ['Shift + Space', 'hop'], ['In the air', 'W / S flip, A / D spin, Space barrel roll']]],
    ['Around town', [['E', 'talk, shop, tag'], ['Tab', 'phone: quests, bag, people'], ['M', 'big map: tap to drop a marker'], ['P', 'photo'], ['K', 'your lesson: pause and go on (phone → Learn)'], ['C', 'build with what you smashed'], ['I', 'wardrobe'], ['X', 'rent Rex, the sniffer dog: he runs to a hidden package'], ['B', 'toot (yes, really)'], ['Z', 'super power: open an odd can'], ['J', 'the next can'], ['O', 'graphics'], ['N', 'minimap size'], ['Ctrl + scroll', 'camera zoom']]],
  ];
  const HELP_TOUCH = [
    ['Moving', [['Left thumb', 'walk'], ['Right thumb', 'look'], ['⤒', 'jump: off walls, onto roofs'], ['Push left / right + ⤒', 'dodge'], ['🛹', 'on / off your ride']]],
    ['Fighting', [['The big yellow button', 'use what you chose (hold: keeps firing)'], ['⇄', 'choose a weapon, element or power'], ['🤸', 'dodge a swing: they are wide open after it'], ['🕸️ held', 'at a wall: hook or web, let go to fly on; at a fire: extinguisher'], ['🍵', 'heal']]],
    ['Driving', [['Stick all the way up', 'nitro'], ['⤒ held + steer', 'drift, let go for a burst']]],
    ['Around town', [['The Talk button', 'comes up when there is something to do: talk, shop, tag'], ['📱', 'phone: quests, map, bag'], ['🔨', 'build with what you smashed'], ['📸', 'photo'], ['🎓', 'phone → Learn: lessons instead of music']]],
  ];
  U.help = function () {
    const t = shell.classList.contains('touch');
    if (keysCard) keysCard.close();
    const ov = overlay('<div class="cft-card cft-help"><h3>🎮 All controls</h3>' +
      (t ? HELP_TOUCH : HELP_KEYS).map(g => '<h4>' + g[0] + '</h4><div class="cft-keys">' + g[1].map(k => '<div><kbd>' + esc(k[0]) + '</kbd><span>' + esc(k[1]) + '</span></div>').join('') + '</div>').join('') +
      '<p class="muted">The gold arrow points to your goal. Gold letters on the map are people with missions.</p>' +
      // not data-go: that attribute is the app-wide "navigate to a page" link (web/core.js) and sent players to the home page
      '<button type="button" class="cft-btn primary big" data-letsgo>Let\'s go!</button></div>', 'cft-center', { dismiss: true });
    ov.el.querySelector('[data-letsgo]').onclick = e => { e.stopPropagation(); ov.close(); if (G.W && !t) G.W.lock(); };
  };
  // Waking up (2026-12-25, toxic round 1: "a 507-word wall in my face"): five keys on a small card in the corner that never
  // blocks anything. Each one ticks off as you use it; it leaves when all five are done or after D.TUNE.start.keysSecs of play.
  let keysCard = null;
  U.keysCard = function () {
    if (keysCard) return keysCard;
    const t = shell.classList.contains('touch'), el = document.createElement('div');
    el.className = 'cft-keycard';
    const rows = t ? [['move', 'Left thumb', 'move'], ['jump', '⤒', 'jump'], ['hit', 'Big button', 'attack'], ['talk', 'Talk button', 'talk'], ['phone', '📱', 'phone']]
      : [['move', 'W A S D', 'move'], ['jump', 'Space', 'jump'], ['hit', 'Click', 'hit'], ['aim', 'Right + click', 'aim, shoot'], ['talk', 'E', 'talk'], ['phone', 'Tab', 'phone']];
    el.innerHTML = rows.map(r => '<div data-kk="' + r[0] + '"><kbd>' + r[1] + '</kbd> ' + r[2] + '</div>').join('') + (t ? '<small>All controls: 📱 🎮</small>' : '<small><kbd>H</kbd> all controls</small>');
    ($('.cft-hud') || shell).appendChild(el);
    let left = D.TUNE.start.keysSecs, was = performance.now(), gone = false;
    const tick = k => { const r = el.querySelector('[data-kk="' + k + '"]'); if (r) r.classList.add('ok'); };
    const onKeyDown = e => { if (stack.length && e.code !== 'Tab') return; if (e.code === 'Space') tick('jump'); else if (e.code === 'KeyF') tick('hit'); else if (e.code === 'KeyE') tick('talk'); };
    const onDown = e => { if (stack.length) return; const q = s => e.target.closest && e.target.closest(s); if (q('[data-jump]')) tick('jump'); else if (q('[data-bonk]') || (!t && e.button === 0 && G.W && G.W.isLocked())) tick('hit'); else if (q('[data-act]')) tick('talk'); if (!t && e.button === 2 && G.W && G.W.isLocked()) tick('aim'); };
    document.addEventListener('keydown', onKeyDown, true); document.addEventListener('pointerdown', onDown, true);
    const iv = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.5, (now - was) / 1000); was = now;
      if (phoneOv) tick('phone');
      if (stack.length || !G.W || G.state() !== 'play') return;   // under a dialog the clock stands still
      const i = G.W.input; if (i.f || i.b || i.l || i.r || i.jx || i.jy) tick('move');
      left -= dt;
      if (left <= 0 || !el.querySelector('[data-kk]:not(.ok)')) keysCard.close();
    }, 150);
    keysCard = { el, close: () => { if (gone) return; gone = true; clearInterval(iv); document.removeEventListener('keydown', onKeyDown, true); document.removeEventListener('pointerdown', onDown, true); el.classList.add('out'); setTimeout(() => el.remove(), 250); keysCard = null; } };
    return keysCard;
  };
  U.startScreen = function (me) {
    return new Promise(resolve => {
      const look = { skin: hexN(SKIN[2]), hair: hexN(HAIR[1]), shirt: hexN(SHIRT[0]), style: 0, glasses: false, beard: false };
      const sw = (name, list, key) => '<div class="cft-sw" data-sw="' + key + '"><span>' + name + '</span>' + list.map((c, k) => '<button type="button" style="background:' + c + '" data-c="' + c + '" class="' + (k === (key === 'skin' ? 2 : key === 'hair' ? 1 : 0) ? 'on' : '') + '" aria-label="' + name + ' ' + (k + 1) + '"></button>').join('') + '</div>';
      const ov = overlay(`<div class="cft-start">
        <div class="cft-start-in">
          <div class="cft-start-hero"><span>🏙️</span><h2>City Fun Time</h2><p>Move to the city. Your real neighbourhood, built from the map. Run errands, make friends, fall in love, open businesses, take over the blocks.</p></div>
          <form class="cft-start-form" data-f1>
            <div class="cft-now"><button type="button" class="cft-btn primary" data-now>▶ Play now</button><p data-nowp></p></div>
            <h3 class="cft-or"><span>or set it up your way</span></h3>
            <h3>1 · Who are you?</h3>
            <div class="cft-who"><div>
            <label class="cft-field"><span>Your name</span><input name="name" maxlength="20" required value="${esc(me && me.name ? me.name.split(' ')[0] : '')}" placeholder="Alex"></label>
            ${castPick(look)}
            ${sw('Skin', SKIN, 'skin')}${sw('Hair', HAIR, 'hair')}${sw('Shirt', SHIRT, 'shirt')}
            ${hairRows(look)}
            <div class="cft-row"><label class="cft-check"><input type="checkbox" name="glasses"> Glasses</label><label class="cft-check"><input type="checkbox" name="beard"> Beard</label></div>
            </div><div class="cft-bust" data-me></div></div>
            <h3>2 · Where do you live?</h3>
            <p class="muted small">Type your address or any place on Earth. The city around it becomes your game world. (The address is looked up on OpenStreetMap.)</p>
            <div class="cft-search"><input name="q" placeholder="1234 Rue Saint-Denis, Montréal" autocomplete="street-address"><button class="cft-btn primary" type="submit">Move in</button></div>
            <div class="cft-search-row"><button class="cft-btn" type="button" data-loc>📍 Use where I am</button><span class="cft-msg" data-msg aria-live="polite"></span></div>
            <div class="cft-addr" data-addr hidden></div>
            <p class="muted small">Or pick a neighbourhood:</p>
            <div class="cft-places">${PLACES.map((p, k) => '<button type="button" class="cft-place" data-p="' + k + '"><span>' + p.e + '</span><b>' + esc(p.name) + '</b><em>' + esc(p.city) + '</em></button>').join('')}</div>
          </form>
        </div></div>`, 'cft-start-wrap');
      const f = ov.el.querySelector('form'), msg = ov.el.querySelector('[data-msg]');
      try { const q0 = sessionStorage.getItem('cityfuntime.addr'); if (q0) { f.elements.q.value = q0; msg.textContent = 'Your address is in. Say who you are, then Move in.'; sessionStorage.removeItem('cityfuntime.addr'); } } catch (e) { /* blocked */ }   // typed on the landing page (cft-land.js)
      const draw = () => {   // the picture of you: what you get when you move in
        const box = ov.el.querySelector('[data-me]'), t = look.model && ov.el.querySelector('[data-castpick] [data-model="' + look.model + '"] i');
        look.glasses = f.elements.glasses.checked; look.beard = f.elements.beard.checked;
        box.innerHTML = t ? '<div class="cft-bust-cast">' + t.outerHTML + '</div>' : bust(look);
      };
      f.addEventListener('change', draw); draw();
      ov.el.querySelectorAll('[data-sw]').forEach(row => row.addEventListener('click', e => {
        const b = e.target.closest('[data-c]'); if (!b) return;
        row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        look[row.dataset.sw] = hexN(b.dataset.c); draw();
      }));
      const cp = ov.el.querySelector('[data-castpick]');   // be one of Actor Troop's characters (2026-11-24)
      if (cp) cp.addEventListener('click', e => {
        const mb = e.target.closest('[data-model]'); if (!mb) return;
        const M = G.D.CAST_MODELS || {}, id = mb.dataset.model || null, who = id && M[id];
        cp.querySelectorAll('[data-model]').forEach(x => x.classList.toggle('on', x === mb));
        if (id) { look.model = id; if (G.W && G.W.preloadCast) G.W.preloadCast(id); } else delete look.model;
        const note = cp.querySelector('[data-castnote]');
        if (note) note.textContent = who ? who.n + ': ' + who.d + '. Wears their own clothes; the colours below change your own look.' : 'Your own look: pick colours and a style below.';
        draw();
      });
      f.addEventListener('click', e => { if (hairClick(e, ov.el, look)) draw(); });
      ov.el.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => e.stopPropagation()));
      const done = home => {
        const name = (f.elements.name.value || '').trim() || (me && me.name ? me.name.split(' ')[0] : 'Alex');
        look.glasses = f.elements.glasses.checked; look.beard = f.elements.beard.checked; look.long = LONG.includes(look.style);
        ov.close();
        resolve({ name: name.slice(0, 20), look, home });
      };
      // one click and you are in (2027-01-01): the name and look as they stand, your address if you typed one, else the first neighbourhood
      const nowP = () => { const q = f.elements.q.value.trim(), n = (f.elements.name.value || '').trim() || 'Alex'; ov.el.querySelector('[data-nowp]').innerHTML = 'As <b>' + esc(n) + '</b>, at <b>' + esc(q || PLACES[0].name + ', ' + PLACES[0].city) + '</b>. Name and looks can change any time.'; };
      f.addEventListener('input', nowP); nowP();
      ov.el.querySelector('[data-now]').onclick = () => { if (f.elements.q.value.trim()) { f.requestSubmit(); return; } const p = PLACES[0]; done({ lat: p.lat, lon: p.lon, label: p.name + ', ' + p.city, short: p.name }); };
      // The address check (2026-11-27): what was found is shown on a small map before you move in (confirmAddress).
      const box = ov.el.querySelector('[data-addr]');
      let asking = 0;
      f.addEventListener('submit', async e => {
        e.preventDefault();
        const q = f.elements.q.value.trim();
        if (!q) { msg.textContent = 'Type an address, or pick a neighbourhood below.'; return; }
        msg.textContent = 'Looking it up...'; box.hidden = true;
        const my = ++asking;
        let r;
        try { r = await addrLookup(q); }
        catch (err) { if (my === asking) msg.textContent = 'The address search isn\'t reachable. You can type coordinates, like 45.52, -73.58'; return; }
        if (my !== asking) return;
        if (r.status === 'coords') { msg.textContent = ''; done(r.best); return; }   // typed coordinates are exact
        if (r.status === 'none') { msg.textContent = 'Couldn\'t find that. Check the spelling and add the city, like "1234 Rue Saint-Denis, Montréal".'; return; }
        msg.textContent = '';
        confirmAddress(box, r, done, () => { box.hidden = true; f.elements.q.focus(); f.elements.q.select(); });
      });
      ov.el.querySelector('[data-loc]').onclick = () => {
        if (!navigator.geolocation) { msg.textContent = 'This browser can\'t share your location.'; return; }
        msg.textContent = 'Finding you...';
        navigator.geolocation.getCurrentPosition(async pos => {
          const lat = pos.coords.latitude, lon = pos.coords.longitude, acc = pos.coords.accuracy || 0;
          const name = await window.CFTAddr.reverse(lat, lon, addrOpts());
          msg.textContent = '';
          confirmAddress(box, { status: 'gps', best: { lat, lon, short: name || 'My neighbourhood', label: name || 'Where I am' }, list: [],
            note: acc > 80 ? 'Your browser placed you within ' + Math.round(acc) + ' m.' : '' }, done, () => { box.hidden = true; });
        }, () => { msg.textContent = 'Location wasn\'t shared. Type your address instead.'; }, { timeout: 15000 });
      };
      ov.el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const p = PLACES[+b.dataset.p]; done({ lat: p.lat, lon: p.lon, label: p.name + ', ' + p.city, short: p.name }); });
    });
  };
  // ------------------------------------------------------------------ the wardrobe (2026-11-17)
  // Your live character in the middle (W.showOff), a slot per body part around it (D.WEAR_SLOTS) and three charms under it.
  // Tap a slot: everything that fits it, from shops and from loot, with what each would change. Every slot holds ONE thing
  // (G.wearShop / G.rpg.equip clear the other), so a cap and a helmet, or a shield and a camera, are a real choice.
  const FX_LABEL = { fit: '💪', charm: '💬', smarts: '🧠', style: '🕶️', cred: '🔥', armour: '🛡️ armour', life: '❤️', speed: '% speed', block: '% longer dodge', bonk: '👊 bonk', magnet: '🧲 m' };
  function fxChips(f, base) {
    const out = [];
    for (const k of Object.keys(Object.assign({}, base, f))) {
      const d = Math.round(((f[k] || 0) - ((base || {})[k] || 0)) * 10) / 10;
      if (!d) continue;
      const lab = FX_LABEL[k] || k;
      out.push('<i class="cft-fx ' + (d > 0 ? 'up' : 'down') + '">' + (d > 0 ? '+' : '−') + Math.abs(d) + (lab.charAt(0) === '%' ? lab : ' ' + lab) + '</i>');
    }
    return out.join('');
  }
  let wardOv = null, wardSlot = null;
  const CHARMS = ['c1', 'c2', 'c3'];
  const lootOpt = (it, on) => ({ src: 'loot', id: it.id, it, n: it.n, e: it.e, q: it.q, on });
  const charmOpts = c => { const w = G.rpg && G.rpg.worn(c); return (w ? [lootOpt(w, true)] : []).concat(G.rpg ? G.rpg.spare(c).map(it => lootOpt(it)) : []); };
  U.wardrobe = function (slot) {
    if (wardOv) { wardPick(slot || null); return; }
    const W = G.W;
    wardOv = overlay('<div class="cft-ward" role="dialog" aria-label="Wardrobe"><div class="cft-ward-top"><b>👕 Wardrobe</b><span class="cft-wsum" data-wsum></span>' +
      '<button type="button" class="cft-btn sm" data-wspare>🎒 Spare loot</button><button type="button" class="cft-pbtn" data-wx aria-label="Close the wardrobe">✕</button></div>' +
      '<div class="cft-ward-doll"><div class="cft-ward-col" data-wcol="L"></div><div class="cft-ward-col" data-wcol="R"></div></div>' +
      '<div class="cft-wcharms" data-wcharms></div><div class="cft-ward-sheet" data-wsheet aria-live="polite"></div></div>',
      'cft-wardwrap', { onclose: () => { wardOv = null; wardSlot = null; W.showOff = false; G.dirty(); } });
    W.showOff = true;
    wardOv.el.addEventListener('click', onWardClick);
    wardPick(slot || null);
  };
  U.wardrobeOpen = () => !!wardOv;
  function slotBtn(sl, n, e, cur, count) {
    return '<button type="button" class="cft-wslot' + (cur ? ' full ' + (cur.q != null ? 'q' + cur.q : 'shop') : '') + (wardSlot === sl ? ' sel' : '') + '" data-wslot="' + sl + '" aria-label="' + esc(n + ': ' + (cur ? cur.n : 'empty') + (count > 1 ? ', ' + count + ' to choose from' : '')) + '">' +
      '<span>' + (cur ? cur.e : e) + '</span><small>' + esc(n) + '</small>' + (count > 1 ? '<em>' + count + '</em>' : '') + '</button>';
  }
  function wardDraw() {
    if (!wardOv) return;
    const el = wardOv.el;
    for (const side of ['L', 'R']) el.querySelector('[data-wcol="' + side + '"]').innerHTML = D.WEAR_SLOTS.filter(x => x.side === side).map(x => slotBtn(x.id, x.n, x.e, G.wornIn(x.id), G.slotOptions(x.id).length)).join('');
    el.querySelector('[data-wcharms]').innerHTML = G.rpg ? '<small>Charms</small>' + CHARMS.map(c => { const o = charmOpts(c); return slotBtn(c, 'Charm', '✨', o.find(x => x.on), o.length); }).join('') : '';
    const hp = G.fun ? G.fun.maxHp() : 0, ar = G.rpg ? Math.round(G.rpg.bonus('armor')) : 0;
    el.querySelector('[data-wsum]').innerHTML = D.STATS.map(st => '<i title="' + st.name + '">' + st.e + ' ' + Math.floor(G.stat(st.id)) + '</i>').join('') +
      '<i title="Armour">🛡️ ' + ar + '</i>' + (hp ? '<i title="Most health">❤️ ' + hp + '</i>' : '');
  }
  function wardPick(slot) {
    if (!wardOv) return;
    wardSlot = slot;
    wardDraw();
    const sh = wardOv.el.querySelector('[data-wsheet]');
    sh.classList.toggle('open', !!slot);
    if (!slot) { sh.innerHTML = '<p class="cft-ward-tip">Tap a slot. Each one holds <b>one</b> thing: a cap <i>or</i> a helmet, a lid <i>or</i> a camera. A pink number means you have a choice waiting.</p>'; return; }
    if (slot === 'spare') { sh.innerHTML = spareSheet(); return; }
    const charm = CHARMS.includes(slot);
    const def = charm ? { n: 'Charm', e: '✨', hint: 'Charms add stats and perks. Monsters, treasure chests and mission rewards drop them.' } : D.WEAR_SLOTS.find(x => x.id === slot);
    if (!def) { wardPick(null); return; }
    const opts = charm ? charmOpts(slot) : G.slotOptions(slot);
    const cur = opts.find(o => o.on), base = cur ? G.wearFx(cur) : {};
    let h = '<div class="cft-wsheet-h"><b>' + def.e + ' ' + esc(def.n) + '</b><small>One at a time' + (opts.length > 1 ? ' · ' + opts.length + ' to choose from' : '') + '</small>' +
      '<button type="button" class="cft-pbtn" data-wpick="" aria-label="Close the list">✕</button></div>';
    if (!opts.length) h += '<p class="muted">Nothing for this slot yet.</p>';
    for (const o of opts) {
      const line = o.src === 'shop' ? itemLine(o.it) : G.rpg.statLine(o.it);
      const tag = o.src === 'shop' ? '🛍️ Shop' : D.RPG.QUALITY[o.q].n + ' loot';
      const chips = o.on ? '' : fxChips(G.wearFx(o), base);
      h += '<div class="cft-wopt' + (o.on ? ' on' : '') + (o.q != null ? ' cft-loot q' + o.q : '') + '"><span>' + o.e + '</span><div><b>' + esc(o.n) + (o.on ? ' <i class="cft-new on">wearing</i>' : o.src === 'loot' && o.it.fresh ? ' <i class="cft-new">new</i>' : '') + '</b>' +
        '<small><span class="cft-wsrc">' + tag + '</span>' + (line ? ' · ' + esc(line) : '') + '</small>' +
        (o.on ? '' : '<div class="cft-fxs">' + (chips || '<i class="cft-fx">same numbers, new look</i>') + '</div>') + '</div>' +
        (o.on ? '<button type="button" class="cft-btn sm ghost" data-wact="off" data-wid="' + slot + '">Take off</button>'
          : '<div class="cft-wbtns"><button type="button" class="cft-btn sm primary" data-wact="' + o.src + '" data-wid="' + esc(o.id) + '">' + (cur ? 'Swap' : 'Wear') + '</button>' + (o.src === 'loot' ? '<button type="button" class="cft-btn sm ghost" data-wact="sell" data-wid="' + esc(o.id) + '" aria-label="' + esc('Sell ' + o.n) + '">Sell ' + G.fmt$(G.rpg.view().sellPrice(o.it)) + '</button>' : '') + '</div>') + '</div>';
      if (o.src === 'loot') o.it.fresh = 0;
    }
    h += '<p class="muted small">' + esc(def.hint) + (cur && opts.length > 1 ? ' Green and red show what a swap changes.' : '') + '</p>';
    sh.innerHTML = h;
  }
  // 2026-12-28 (the user: "in spare loot, let's not show anything that can already be found in the wardrobe selections"): only what
  // fits no slot (junk to sell). Everything you can wear is in its slot, with its own sell button there.
  const inSlots = it => it.q > 0 && (!it.slot || it.slot === 'charm' || D.WEAR_SLOTS.some(x => x.id === it.slot));
  function spareSheet() {
    if (!G.rpg) return '<p class="muted">Still loading.</p>';
    const v = G.rpg.view(), rest = v.bag.filter(x => !inSlots(x)), junk = rest.filter(x => x.q === 0).length, inS = v.bag.length - rest.length;
    const h = '<div class="cft-wsheet-h"><b>🎒 Spare loot (' + rest.length + ')</b><small>Fits no slot · bag ' + v.bag.length + ' of 30</small><button type="button" class="cft-pbtn" data-wpick="" aria-label="Close the list">✕</button></div>' +
      (junk ? '<div class="cft-row"><button type="button" class="cft-btn sm" data-wact="junk">🧾 Sell ' + junk + ' junk</button></div>' : '') +
      (rest.length ? rest.map(it => lootRow(v, it, (it.q ? '<button type="button" class="cft-btn sm ' + (v.upgrade(it) ? 'primary' : '') + '" data-wact="loot" data-wid="' + it.id + '">' + (v.upgrade(it) ? '▲ Wear' : 'Wear') + '</button>' : '') +
        '<button type="button" class="cft-btn sm ghost" data-wact="sell" data-wid="' + it.id + '">' + G.fmt$(v.sellPrice(it)) + '</button>')).join('') : '<p class="muted">' + (inS ? 'No junk to sell.' : 'Empty. Bonk monsters, open treasure chests 🧰 and finish missions.') + '</p>') +
      (inS ? '<p class="muted small">' + inS + (inS > 1 ? ' things' : ' thing') + ' you can wear: tap a slot to wear or sell ' + (inS > 1 ? 'them.' : 'it.') + '</p>' : '');
    for (const it of rest) it.fresh = 0;
    return h;
  }
  function onWardClick(e) {
    if (e.target.closest('[data-wx]')) { wardOv.close(); return; }
    if (e.target.closest('[data-wspare]')) { wardPick(wardSlot === 'spare' ? null : 'spare'); return; }
    const sl = e.target.closest('[data-wslot]');
    if (sl) { wardPick(wardSlot === sl.dataset.wslot ? null : sl.dataset.wslot); return; }
    const pk = e.target.closest('[data-wpick]');
    if (pk) { wardPick(pk.dataset.wpick || null); return; }
    const b = e.target.closest('[data-wact]');
    if (!b) return;
    const id = b.dataset.wid, act = b.dataset.wact, charm = CHARMS.includes(wardSlot), wear = act === 'shop' || act === 'loot';
    if (act === 'shop') G.wearShop(id);
    else if (act === 'loot') { if (charm) G.rpg.equip(id, wardSlot); else G.rpg.equip(id); }
    else if (act === 'off') { if (charm) G.rpg.unequip(id); else G.takeOff(id); }
    else if (act === 'sell') G.rpg.sell(id);
    else if (act === 'junk') G.rpg.sellJunk();
    if (G.rpg) G.rpg.mark();
    if (wear && G.W.mood) G.W.mood(null, 'proud', 3);   // you like what you see
    if (wear) { const p = G.W.player.pos; G.W.burst(p.x, p.y + 1.6, p.z, '✨', 5, { spread: 1.2, up: 2.5 }); G.sfx.pick(); }
    wardPick(wardSlot);
    const sel = wear && wardOv && wardOv.el.querySelector('.cft-wslot.sel');
    if (sel) sel.classList.add('pop');
  }
  // "Who are you?": your own built look, or one of Actor Troop's characters (D.CAST_MODELS, 2026-11-24). Portraits are
  // one strip (cast-faces.jpg, 160 px each, manifest order). A character wears their own clothes; the colours below and
  // shop outfits only change your own look.
  function castPick(cur) {
    const M = G.D.CAST_MODELS || {}, ids = Object.keys(M), F = 54;
    if (!ids.length) return '';
    const v = ids.map(k => M[k].file.slice(-12, -4)).join('').slice(0, 8);
    const tile = (id, k) => '<button type="button" class="cft-castb' + ((cur.model || '') === id ? ' on' : '') + '" data-model="' + id + '" title="' + esc(id ? M[id].n + ': ' + M[id].d : 'Your own look') + '">' +
      (id ? '<i style="background-image:url(_/theme/cast-faces.jpg?v=' + v + ');background-size:' + (F * ids.length) + 'px ' + F + 'px;background-position:-' + (k * F) + 'px 0"></i>' : '<i class="own">🎨</i>') +
      '<b>' + esc(id ? M[id].n : 'Me') + '</b></button>';
    const who = cur.model && M[cur.model];
    return '<div class="cft-castpick" data-castpick><span>Who are you?</span><div class="cft-castgrid">' + tile('', -1) + ids.map((id, k) => tile(id, k)).join('') + '</div>' +
      '<p class="muted small" data-castnote>' + (who ? esc(who.n + ': ' + who.d) + '. Wears their own clothes; the colours below change your own look.' : 'Your own look: pick colours and a style below.') + '</p></div>';
  }
  U.lookEditor = function () {
    const s = save(), W = G.W;
    const cur = Object.assign({ skin: hexN(SKIN[2]), hair: hexN(HAIR[1]), shirt: hexN(SHIRT[0]), style: s.look && s.look.long ? 1 : 0, glasses: false, beard: false, pack: true }, s.look || {});
    const sw = (name, list, key) => '<div class="cft-sw" data-sw="' + key + '"><span>' + name + '</span>' + list.map((c, k) => '<button type="button" style="background:' + c + '" data-c="' + c + '" class="' + (c === toHex(cur[key]) ? 'on' : '') + '" aria-label="' + name + ' ' + (k + 1) + '"></button>').join('') + '</div>';
    const ov = overlay('<div class="cft-card cft-look"><h3>🪞 Your look</h3>' + castPick(cur) + sw('Skin', SKIN, 'skin') + sw('Hair', HAIR, 'hair') + sw('Shirt', SHIRT, 'shirt') +
      hairRows(cur, true) +
      ((W.HAIR_DYE || []).length ? sw('Hair dye', DYE, 'dye') + '<div class="cft-sw cft-styles" data-dyes><span>Dyed how</span>' + [[-2, 'Surprise me']].concat(W.HAIR_DYE.map((n, k) => [k, n]), [[-1, 'No dye']]).map(([k, n]) => '<button type="button" class="cft-chipb ' + (k === dyeOn(cur) ? 'on' : '') + '" data-dyem="' + k + '">' + n + '</button>').join('') + '</div>' : '') +
      '<div class="cft-row"><label class="cft-check"><input type="checkbox" data-flag="glasses" ' + (cur.glasses ? 'checked' : '') + '> Glasses</label><label class="cft-check"><input type="checkbox" data-flag="beard" ' + (cur.beard ? 'checked' : '') + '> Beard</label>' +
      '<label class="cft-check"><input type="checkbox" data-flag="pack" ' + (cur.pack !== false ? 'checked' : '') + '> Backpack</label></div>' +
      '<p class="muted small">Outfits, shoes and headphones from the shops show on you too. An outfit sets your shirt colour.</p>' +
      '<div class="cft-opts row"><button type="button" class="cft-btn primary" data-x>Looks good</button></div></div>', 'cft-lookwrap', { onclose: () => { W.showOff = false; G.dirty(); } });
    const apply = () => { cur.long = LONG.includes(cur.style); s.look = cur; W.setLook(G.playerLook()); };
    W.showOff = true;
    ov.el.addEventListener('click', e => {
      const c = e.target.closest('[data-c]'), mb = e.target.closest('[data-model]');
      if (mb) {
        const M = G.D.CAST_MODELS || {}, id = mb.dataset.model || null;
        ov.el.querySelectorAll('[data-model]').forEach(x => x.classList.toggle('on', x === mb));
        if (id) cur.model = id; else delete cur.model;
        const note = ov.el.querySelector('[data-castnote]'), who = id && M[id];
        if (note) note.textContent = who ? who.n + ': ' + who.d + '. Wears their own clothes; the colours below change your own look.' : 'Your own look: pick colours and a style below.';
        apply();
        if (G.refreshCast) G.refreshCast();
        return;
      }
      if (c) { const row = c.closest('[data-sw]'); row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === c)); cur[row.dataset.sw] = hexN(c.dataset.c); if (row.dataset.sw === 'dye') { if (cur.dyeM == null) cur.dyeM = 0; ov.el.querySelectorAll('[data-dyem]').forEach(x => x.classList.toggle('on', +x.dataset.dyem === dyeOn(cur))); } apply(); }
      else if (hairClick(e, ov.el, cur)) apply();
      else if (e.target.closest('[data-dyem]')) {   // how the dye sits: -2 = whatever comes, -1 = your own colour
        const w = e.target.closest('[data-dyem]'), k = +w.dataset.dyem;
        if (k < 0) { delete cur.dyeM; cur.dye = k; ov.el.querySelectorAll('[data-sw="dye"] button').forEach(x => x.classList.remove('on')); } else { cur.dyeM = k; if (cur.dye < 0) delete cur.dye; }
        ov.el.querySelectorAll('[data-dyem]').forEach(x => x.classList.toggle('on', +x.dataset.dyem === dyeOn(cur))); apply();
      }
      else if (e.target.closest('[data-x]')) ov.close();
    });
    ov.el.addEventListener('change', e => { const f = e.target.closest('[data-flag]'); if (f) { cur[f.dataset.flag] = f.checked; apply(); } });
  };
  // ------------------------------------------------------------------ the address check (2026-11-27)
  // cft-addr.js finds and scores the address (window.CFTAddr); this is the network glue and the "Is this your place?" card.
  const fetchJson = async (url, ms) => {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = ctl && setTimeout(() => ctl.abort(), ms || 9000);
    try { const r = await fetch(url, ctl ? { signal: ctl.signal } : {}); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { if (tm) clearTimeout(tm); }
  };
  let tileTpl = null;
  async function streetTile(x, y) {   // the same zoom-14 OpenFreeMap tiles the city is built from (cft-world tileUrl)
    const TM = window.TileMaker;
    if (!tileTpl) {
      try { const c = JSON.parse(localStorage.getItem('cityfuntime.tileurl') || 'null'); if (c && Date.now() - c.t < 86400000) tileTpl = c.u; } catch (e) { /* private mode */ }
      if (!tileTpl) { tileTpl = (await fetchJson(TM.TILEJSON)).tiles[0]; try { localStorage.setItem('cityfuntime.tileurl', JSON.stringify({ u: tileTpl, t: Date.now() })); } catch (e) { /* private mode */ } }
    }
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = ctl && setTimeout(() => ctl.abort(), 8000);
    try { const r = await fetch(tileTpl.replace('{z}', TM.Z).replace('{x}', x).replace('{y}', y), ctl ? { signal: ctl.signal } : {}); return r.ok ? await r.arrayBuffer() : null; }
    finally { if (tm) clearTimeout(tm); }
  }
  const addrOpts = () => ({ get: url => fetchJson(url), tile: streetTile, TM: window.TileMaker, lang: (navigator.language || 'en').slice(0, 5) });
  const addrLookup = q => window.CFTAddr.lookup(q, addrOpts());
  // The card: a badge saying how sure the match is, the address, a small OpenStreetMap map with the pin (tap to move it
  // onto your building, + / - to zoom), other answers to pick, then "Yes, move in here" or "Search again".
  const ADDR_BADGE = {
    exact: ['ok', '✅ Found your address'], guess: ['warn', '📍 Best guess for your number'], street: ['warn', '⚠️ Found the street, not the number'],
    place: ['ok', '📍 Found this place'], gps: ['ok', '📍 Where your browser says you are'], pinned: ['ok', '📌 You placed the pin'],
  };
  U.confirmAddress = confirmAddress;   // tests
  function confirmAddress(box, r, done, back) {
    const st = { status: r.status, lat: r.best.lat, lon: r.best.lon, short: r.best.short, label: r.best.label || r.best.short, note: r.note || '',
      z: r.status === 'place' ? 15 : r.status === 'street' ? 16 : 17, list: r.list || [] };
    let revT = null, revN = 0;
    const explain = () => {
      if (st.status === 'exact') return 'The pin is on your building. Not right? Tap the map where you live.';
      if (st.status === 'guess') return 'Your number isn\'t on the map, so the pin is ' + st.note + '. Tap the map on your building to fix it.';
      if (st.status === 'street') return 'The ' + st.note + '. The pin is somewhere on the street: tap the map on your building, or search again with a nearby number.';
      if (st.status === 'pinned') return 'Your world will be built around the pin.';
      if (st.status === 'gps') return (st.note ? st.note + ' ' : '') + 'Tap the map on your building if the pin is off.';
      return 'Your world will be built around the pin. Tap the map to move it.';
    };
    function draw() {
      const [cls, title] = ADDR_BADGE[st.status] || ADDR_BADGE.place;
      box.innerHTML = '<div class="cft-addr-head"><span class="cft-addr-badge ' + cls + '">' + title + '</span><b data-ashort>' + esc(st.short) + '</b>' +
          (st.label && st.label !== st.short ? '<small>' + esc(st.label) + '</small>' : '') + '</div>' +
        '<div class="cft-addr-map" data-amap role="application" aria-label="Map: tap to move the pin to your building"><div class="cft-addr-tiles" data-atiles></div><i class="cft-addr-pin" aria-hidden="true">📍</i>' +
          '<div class="cft-addr-zoom"><button type="button" class="cft-btn sm" data-az="1" aria-label="Zoom in">+</button><button type="button" class="cft-btn sm" data-az="-1" aria-label="Zoom out">−</button></div>' +
          '<span class="cft-addr-attr">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors</span></div>' +
        '<p class="muted small" data-anote>' + esc(explain()) + '</p>' +
        (st.list.length ? '<div class="cft-addr-alt"><span class="muted small">Or did you mean:</span>' + st.list.map((c, k) => '<button type="button" class="cft-chipb" data-aalt="' + k + '">' + esc(c.short || c.label) + '</button>').join('') + '</div>' : '') +
        '<div class="cft-row cft-addr-go"><button type="button" class="cft-btn primary" data-ago>🏠 Yes, move in here</button><button type="button" class="cft-btn" data-aback>Search again</button></div>';
      box.hidden = false;
      tiles();
    }
    function tiles() {
      const map = box.querySelector('[data-amap]'), layer = box.querySelector('[data-atiles]');
      const w = map.clientWidth || 360, h = map.clientHeight || 220, n = Math.pow(2, st.z);
      const cx = (st.lon + 180) / 360 * n * 256, la = st.lat * Math.PI / 180, cy = (1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n * 256;
      const x0 = cx - w / 2, y0 = cy - h / 2;
      let html = '';
      for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + h) / 256); ty++) for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + w) / 256); tx++) {
        if (ty < 0 || ty >= n) continue;
        const wx = ((tx % n) + n) % n;
        html += '<img alt="" draggable="false" src="https://tile.openstreetmap.org/' + st.z + '/' + wx + '/' + ty + '.png" style="left:' + Math.round(tx * 256 - x0) + 'px;top:' + Math.round(ty * 256 - y0) + 'px">';
      }
      layer.innerHTML = html;
      map._view = { x0, y0, n };
    }
    function moveTo(lat, lon, why) {
      st.lat = lat; st.lon = lon; st.status = why || 'pinned';
      if (why === 'pinned') {
        st.short = 'Your pin'; st.label = 'Looking up the address there...';
        clearTimeout(revT);
        const my = ++revN;
        revT = setTimeout(async () => {
          const name = await window.CFTAddr.reverse(lat, lon, addrOpts());
          if (my !== revN) return;
          st.short = name || 'Your pin'; st.label = name ? 'near the pin' : '';
          const b = box.querySelector('[data-ashort]'); if (b) b.textContent = st.short;
          const sm = box.querySelector('.cft-addr-head small'); if (sm) sm.textContent = st.label; else if (st.label && b) b.insertAdjacentHTML('afterend', '<small>' + esc(st.label) + '</small>');
        }, 700);   // Nominatim asks for at most one request a second
      }
      draw();
    }
    box.onclick = e => {
      const z = e.target.closest('[data-az]'), alt = e.target.closest('[data-aalt]');
      if (z) { st.z = Math.max(12, Math.min(19, st.z + +z.dataset.az)); tiles(); return; }
      if (alt) {
        const c = st.list[+alt.dataset.aalt];
        st.list = st.list.filter(x => x !== c).concat(st.status !== 'pinned' ? [{ lat: st.lat, lon: st.lon, short: st.short, label: st.label, status: st.status, note: st.note }] : []);
        st.short = c.short || c.label; st.label = c.label || st.short; st.note = c.note || '';
        moveTo(c.lat, c.lon, c.status || (c.exact ? 'exact' : 'place'));
        return;
      }
      if (e.target.closest('[data-ago]')) { clearTimeout(revT); revN++; done({ lat: st.lat, lon: st.lon, label: st.label && st.label !== 'near the pin' && st.label.indexOf('Looking up') ? st.label : st.short, short: st.short, check: st.status }); return; }
      if (e.target.closest('[data-aback]')) { clearTimeout(revT); revN++; back(); return; }
      const map = e.target.closest('[data-amap]');
      if (map && map._view && !e.target.closest('a,button')) {
        const rc = U.rect(map), pt = U.pt(e), v = map._view, gx = v.x0 + (pt.x - rc.left), gy = v.y0 + (pt.y - rc.top);
        const lon = gx / (v.n * 256) * 360 - 180, m = Math.PI - 2 * Math.PI * gy / (v.n * 256);
        moveTo(180 / Math.PI * Math.atan(Math.sinh(m)), lon, 'pinned');
      }
    };
    draw();
    if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const go = box.querySelector('[data-ago]'); if (go) go.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ HUD
  const last = {};
  let mmRadius = 150, hudT = 0, mmT = 0;
  const mm = $('[data-mm]');
  let mmGeo = { R: 0, solid: [] };   // the round map in interface px and its two buttons, for the mission badges on its rim
  function sizeMinimap() {
    const r = U.rect(mm), dpr = pxK();
    mm.width = Math.max(1, Math.round(r.width * dpr)); mm.height = Math.max(1, Math.round(r.height * dpr));
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    mmGeo = { R: r.width / 2, solid: [].map(q => { const b = U.rect($(q)); return [b.left + b.width / 2 - cx, b.top + b.height / 2 - cy, b.width / 2]; }).filter(b => b[2] > 0) };
  }
  window.addEventListener('resize', sizeMinimap);
  const fmtClock = h => String(Math.floor(h) % 24).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
  const fmtDist = d => d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km';
  function setText(key, sel, v) { if (last[key] !== v) { last[key] = v; $(sel).textContent = v; } }
  // the ring round the map: health, energy, mood; the block's name over it, a size smaller when it is long
  const RING = {}; for (const k of ['hp', 'e', 'h']) RING[k] = { el: $('[data-ring' + k + ']'), v: -1 };
  function ringSet(k, v) { const o = RING[k], q = Math.round(Math.max(0, Math.min(1, v)) * 200) / 200; if (o.v === q) return; o.v = q; o.el.style.strokeDasharray = q * 100 + ' 200'; o.el.style.opacity = q < 0.01 ? 0 : 1; o.el.parentNode.classList.toggle('low', q < 0.25); }
  function ringTick(s) { if (G.fun && G.fun.maxHp) ringSet('hp', G.fun.hp() / G.fun.maxHp()); ringSet('e', s.energy / G.maxEnergy()); ringSet('h', s.happy / 100); const m = s.happy > 50 ? 'M8.3 14c1.8 2.6 5.6 2.6 7.4 0M9 9.500v.6M15 9.500v.6' : s.happy > 30 ? 'M8.500 15h7M9 9.500v.6M15 9.500v.6' : 'M8.3 16c1.8-2.600 5.600-2.600 7.400 0M9 9.500v.6M15 9.500v.6'; if (RING.m !== m) { RING.m = m; $('[data-rmood]').setAttribute('d', m); } }
  function ringName(n) { const g = $('[data-ringname]'), t = $('[data-rname]'); g.toggleAttribute('hidden', !n); if (n.length > 32) n = n.slice(0, 31) + '…'; t.textContent = n; t.parentNode.style.fontSize = Math.min(15, 196 / Math.max(1, n.length * 0.55)).toFixed(1) + 'px'; }
  $('[data-ringname]').addEventListener('click', e => { e.stopPropagation(); U.phone('colour'); });
  U.hud = {
    bump(k) { const el = k === 'money' ? $('[data-money-chip]') : $('.cft-lvl'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); },
    frame(dt) {
      const s = save(); if (!s) return;
      const W = G.W;
      setText('money', '[data-money]', G.fmt$(G.taxman && G.taxman.shown != null ? G.taxman.shown : s.money));   // shown: it runs down while he takes it
      setText('name', '[data-name]', s.name || 'You');
      const lv = G.level(), a = G.xpAt(lv), b = G.xpAt(lv + 1);
      setText('lvl', '[data-lvl]', String(lv));
      $('[data-xpbar]').style.setProperty('--p', Math.max(0, Math.min(1, ((s.xp - a) / (b - a) * 100) / 100)));
      if (G.fun && G.fun.maxHp) { const hp = G.fun.hp(), mx = G.fun.maxHp(); $('[data-hpbar]').style.setProperty('--p', Math.max(0, Math.min(1, (hp / mx * 100) / 100))); setText('hp', '[data-hptext]', Math.ceil(hp) + ''); $('[data-hurt]').classList.toggle('low', hp < mx * 0.25); }
      if (s.rpg) $('[data-restbar]').style.setProperty('--p', Math.max(0, Math.min(1, ((s.xp - a + (s.rpg.rested || 0)) / (b - a) * 100) / 100)));  // rested XP: the blue part ahead of your bar
      $('[data-ebar]').style.setProperty('--p', Math.max(0, Math.min(1, (s.energy / G.maxEnergy() * 100) / 100)));
      $('[data-hbar]').style.setProperty('--p', Math.max(0, Math.min(1, (s.happy) / 100)));
      setText('hface', '[data-hface]', s.happy > 75 ? '😄' : s.happy > 50 ? '😊' : s.happy > 30 ? '😐' : '😟');
      const h = s.clock;
      setText('clock', '[data-clock]', fmtClock(h));
      ringTick(s);
      hudT -= dt; appTick(); slotTick();
      if (hudT <= 0) {
        hudT = 0.3;
        const st = W.streetAt(W.player.pos.x, W.player.pos.z);
        const tid = G.turfIdOf(W.player.pos.x, W.player.pos.z), t = s.turf[tid];
        setText('street', '[data-street]', 'Day ' + s.day + (st ? ', ' + st : '') + (t && t.name ? '  ·  ' + (t.own ? '🏳️‍🌈 ' : G.CREW[t.crew].e + ' ') + t.name : ''));
        // the borough chip (2026-11-17): name + the borough's colour, so you always know where you are
        const bd = W.districtAt ? W.districtAt(W.player.pos.x, W.player.pos.z) : null, be = $('[data-boro]'), bk = bd ? bd.n + bd.look.id : '';
        if (be.dataset.k !== bk) {
          be.dataset.k = bk; be.hidden = !bd;
          ringName(bd ? bd.n : '');
          if (bd) { be.querySelector('b').textContent = bd.n; be.style.setProperty('--boro', bd.look.css); be.style.setProperty('--boro-ink', bd.look.ink); be.classList.remove('cft-boro-new'); void be.offsetWidth; be.classList.add('cft-boro-new'); }
        }
        // quest card
        const id = s.track && s.m[s.track] && s.m[s.track].s === 'active' ? s.track : null;
        const goal = G.rt.goal;
        const q = $('[data-quest]'); let count = ''; const th = shell.classList.contains('touch');
        if (goal && goal.mark) { setText('qt', '[data-qtitle]', '📍 ' + goal.label); setText('qs', '[data-qstep]', (th ? 'Your map marker' : 'Your map marker · M to change it') + (id ? ' · then back to ' + G.getM(id).title : '')); q.classList.add('idle'); }
        else if (id) { const sp = G.stepParts(id); setText('qt', '[data-qtitle]', G.getM(id).title); count = sp[1]; setText('qs', '[data-qstep]', U.touchWords(sp[0])); q.classList.remove('idle'); }
        else if (!goal && G.villains && G.villains.card()) { const vc = G.villains.card(); setText('qt', '[data-qtitle]', vc.t); setText('qs', '[data-qstep]', vc.s); q.classList.add('idle'); }   /* on the look-out, none near */
        else if (goal && !goal.card) { setText('qt', '[data-qtitle]', goal.label); setText('qs', '[data-qstep]', goal.sub || (th ? 'Tap the Talk button when you get there' : 'Press E when you get there')); q.classList.add('idle'); }
        else if (G.camp && G.camp.goalCard && G.camp.goalCard()) { const gc = G.camp.goalCard(); setText('qt', '[data-qtitle]', gc.t); setText('qs', '[data-qstep]', U.touchWords(gc.s)); q.classList.add('idle'); }
        else { setText('qt', '[data-qtitle]', 'Free roam'); setText('qs', '[data-qstep]', 'Open your phone ' + (th ? '📱' : '(Tab)') + ' for quests and odd jobs'); q.classList.add('idle'); }
        { const gl = G.hero && G.hero.goalLetter ? G.hero.goalLetter(goal) : null, q2 = $('[data-qletter]'), t = gl ? gl.l : ''; if (q2.textContent !== t) { q2.textContent = t; q2.hidden = !t; } }   // the same letter as on the maps
        setText('qc', '[data-qcount]', count);
        { const ck = id && !(goal && goal.mark) ? G.stepClock(id) : null, n = ck == null ? 0 : Math.ceil(ck); setText('qtm', '[data-qtime]', ck == null ? '' : '⏱ ' + Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')); $('[data-qtime]').classList.toggle('low', ck != null && ck <= 20); }   // against the clock
        setText('qd', '[data-qdist]', goal && goal.d != null ? fmtDist(goal.d) : '');
        $('[data-ride]').textContent = s.equip.ride ? D.ITEMS[s.equip.ride].e : '🚶';
        if (G.rpg) { const bd = G.rpg.badge(); setText('pts', '[data-pts]', bd ? '✨' + bd : ''); $('[data-pts]').hidden = !bd; }
        missionList(id);
      }
      const goal = G.rt.goal;
      if (goal) {
        const p = W.player.pos, sy = Math.sin(W.cam.yaw), cy = Math.cos(W.cam.yaw), dx = goal.x - p.x, dz = goal.z - p.z;   // the same way as the 3D arrow
        $('[data-qarrow]').style.transform = 'rotate(' + Math.atan2(dx * cy - dz * sy, -(dx * sy + dz * cy)) + 'rad)';
      }
      mmT -= dt;
      if (mmT <= 0) { mmT = shell.classList.contains('touch') ? 0.1 : 0.066; drawMinimap(); }
    },
  };
  // ---- mission letters on the maps (2026-12-24, the user: "Update the map to have mission letters on it, appearing at the
  // border if they are far away. That way the user can reach them"). They used to be painted on the canvas at 4-5 px, under
  // every occupied shop; now they are badges over the map: gold = a mission waiting for you, purple = the one you follow
  // (bigger, pulsing). Out of view they sit on the border with an arrow and the distance, pushed apart so none is covered.
  function missionMarks() {
    const s = save(), out = [], goal = G.rt.goal, gl = G.hero && G.hero.goalLetter ? G.hero.goalLetter(goal) : null;
    for (const sp of (G.rt.spots ? G.rt.spots.values() : [])) {
      if (sp.who === 'boss' || !(sp.open.length || sp.active.length)) continue;
      const id = sp.open[0] || sp.active[0], m = G.getM(id); if (!m) continue;
      out.push({ key: sp.key, x: sp.x, z: sp.z, l: G.hero ? G.hero.letterOf(sp) : '!', id, open: !!sp.open.length, t: m.title, who: D.CAST[sp.who].n, place: sp.place, on: !!(gl && gl.key === sp.key) });
    }
    for (const id of G.activeMissions()) { // where your other running missions want you
      const m = G.getM(id), tr = s.track === id; let q = null;
      if (tr) q = goal && gl && !goal.mark ? goal : null; else if (s.m[id].tg) q = G.targetXZ(id);
      if (!m || !q || out.some(o => tr ? o.on : Math.hypot(o.x - q.x, o.z - q.z) < 12)) continue;
      out.push({ key: 'm:' + id, x: q.x, z: q.z, l: G.hero ? G.hero.letterOf({ who: m.giver }) : '!', id, open: false, t: m.title, who: D.CAST[m.giver].n, place: G.stepText(id), on: tr });
    }
    return out;
  }
  U.missionMarks = missionMarks; U.drawMinimap = () => drawMinimap();
  const badgeSets = new WeakMap();
  // box = the element over the map; o = {project(x, z) -> [x, y] in px from the middle, inside(x, y), border(x, y) -> [x, y], r, solid: [[x, y, r]], keepOff(q), stem, dist}
  function placeBadges(box, marks, o) {
    const p = G.W.player.pos;
    let set = badgeSets.get(box); if (!set) badgeSets.set(box, set = new Map());
    const L = marks.map(m => { const [x, y] = o.project(m.x, m.z), edge = !o.inside(x, y), q = { m, x, y, ox: x, oy: y, edge, r: o.r * (m.on ? 1.28 : 1) }; if (edge) [q.x, q.y] = o.border(x, y); else if (o.stem) q.y -= q.r + o.stem; return q; });
    for (let pass = 0; pass < 60; pass++) {   // a dozen letters need about 30
      let moved = false;
      for (let i = 0; i < L.length; i++) {
        const a = L[i];
        for (let j = i + 1; j < L.length; j++) {
          const b = L[j], need = a.r + b.r + (a.edge && b.edge ? o.gap : 2 + (o.stem || 0)); let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (d >= need) continue;
          if (d < 1) { dx = -a.y || 1; dy = a.x; d = Math.hypot(dx, dy); }   // on the same spot: apart along the border
          const k = (need - Math.min(d, need)) / 2 + 0.5; a.x -= dx / d * k; a.y -= dy / d * k; b.x += dx / d * k; b.y += dy / d * k; moved = true;
        }
        for (const [sx, sy, sr] of o.solid || []) { const dx = a.x - sx, dy = a.y - sy, d = Math.hypot(dx, dy) || 1, need = sr + a.r + 2; if (d < need) { a.x += dx / d * (need - d); a.y += dy / d * (need - d); moved = true; } }
        if (a.edge) [a.x, a.y] = o.border(a.x, a.y);
        if (o.keepOff && o.keepOff(a)) moved = true;
      }
      if (!moved) break;
    }
    const seen = new Set(), said = [];   // said: a distance is left out where it would cover another one
    for (const q of L.slice().sort((a, b) => b.m.on - a.m.on)) {
      const m = q.m; seen.add(m.key);
      let el = set.get(m.key);
      if (!el) { el = document.createElement(o.tag || 'span'); if (o.tag === 'button') el.type = 'button'; el.innerHTML = '<svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="M9 0-4-7.5v15z"/></svg><b></b><small></small>'; box.appendChild(el); set.set(m.key, el); }
      const cls = 'cft-mb' + (m.on ? ' on' : m.open ? '' : ' act') + (m.mark ? ' mark' : '') + (m.foe ? ' foe' : '') + (q.edge ? ' edge' : '') + (m.l.length > 1 ? ' two' : ''); if (el.className !== cls) el.className = cls;
      el.dataset.key = m.key;
      const an = Math.atan2(q.oy - (q.edge ? 0 : q.y), q.ox - (q.edge ? 0 : q.x)), lx = q.x - Math.cos(an) * q.r * 2.1, ly = q.y - Math.sin(an) * q.r * 1.75;   // (lx, ly) = where its distance is written
      const g0 = m.on && G.rt.goal, d = g0 && g0.d != null && Math.hypot(g0.x - m.x, g0.z - m.z) < 12 ? g0.d : Math.hypot(m.x - p.x, m.z - p.z), far = (q.edge && (m.on || o.dist)) || (o.stem && m.on), dt = far && !said.some(w => Math.abs(w.x - q.x) < 44 && Math.abs(w.y - q.y) < 26) && !L.some(w => w !== q && Math.abs(w.x - lx) < w.r + 16 && Math.abs(w.y - ly) < w.r + 7) ? fmtDist(d) : '';
      if (dt) said.push(q);
      if (el.children[1].textContent !== m.l) el.children[1].textContent = m.l;
      if (el.children[2].textContent !== dt) el.children[2].textContent = dt;
      el.style.cssText = '--r:' + q.r.toFixed(1) + 'px;--a:' + an.toFixed(3) + 'rad;--ax:' + Math.cos(an).toFixed(3) + ';--ay:' + Math.sin(an).toFixed(3) + ';transform:translate(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px)';
      if (o.tag === 'button') { const ti = m.t + ' · ' + m.who + ' · ' + fmtDist(d); if (el.title !== ti) { el.title = ti; el.setAttribute('aria-label', 'Mission ' + m.l + ': ' + ti); } }
    }
    for (const [k, el] of set) if (!seen.has(k)) { el.remove(); set.delete(k); }
    return L;
  }
  function minimapData(badges) {
    const s = save(), W = G.W, p = W.player.pos, markers = [], rects = [];
    const radar = s.equip.phone === 'phone3' ? 2 : s.equip.phone === 'phone2' ? 1 : 0;
    for (const k of G.rt.pickups) if (!k.dead) markers.push({ x: k.x, z: k.z, color: k.mission ? '#ff5c8a' : D.PICKUPS[k.type].bg, r: k.mission ? 5 : 3.2, ring: k.mission ? '#fff' : 'rgba(0,0,0,.45)', edge: !!k.mission, kind: k.mission ? 'keep' : 'small' });
    if (radar) for (const pl of G.allPlaces()) { if (Math.abs(pl.pin.x - p.x) > mmRadius * 1.4 || Math.abs(pl.pin.z - p.z) > mmRadius * 1.4) continue; const k = D.KINDS[pl.kind]; if (k && (k.sells.length || pl.kind === 'metro' || pl.kind === 'bank')) markers.push({ x: pl.pin.x, z: pl.pin.z, color: '#ffffff', r: 5.5, emoji: k.e, ring: 'rgba(31,26,61,.5)', kind: pl.kind === 'metro' ? 'move' : 'shop' }); }
    for (const id of Object.keys(s.biz)) { const q = G.xz(s.biz[id]); markers.push({ x: q.x, z: q.z, color: '#6b4eff', r: 7, emoji: G.BIZ[id].e, ring: '#fff', edge: true }); }
    // missions: a big letter per person (M for Max...), GTA-style; they stick to the minimap's edge with an arrow
    if (G.rt.spots) for (const sp of G.rt.spots.values()) if (sp.open.length && !badges && sp.who !== 'boss') markers.push({ x: sp.x, z: sp.z, color: '#ffc21f', r: 8, letter: G.hero ? G.hero.letterOf(sp) : '!', ring: '#1f1a3d', edge: true });
    // every boss who waits for you, near or far: gold = go, grey = not enough street cred yet; the nearest ready one also at the minimap's edge
    if (G.bosses) G.bosses().forEach((b, i) => markers.push({ x: b.x, z: b.z, color: b.ok ? '#ffc21f' : '#b9b4c8', r: b.ok ? 9 : 7, emoji: '⚔️', ring: b.ok ? '#e0301e' : '#6d6786', edge: b.ok && i === 0, kind: 'keep', top: true }));
    if (G.hero) G.hero.markers(markers);
    if (G.payback) G.payback.markers(markers);
    for (const id of Object.keys(s.turf)) {
      const t = s.turf[id];
      if (!t.spots) continue;
      const b = G.turfBounds(id);
      if (t.own) rects.push({ x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, fill: 'rgba(107,78,255,.16)', stroke: 'rgba(107,78,255,.6)' });
      else if (radar >= 2 || G.turfIdOf(p.x, p.z) === id) rects.push({ x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, fill: G.CREW[t.crew].color + '22', stroke: G.CREW[t.crew].color + '88' });
      t.spots.forEach((sp, k) => { if (t.own && t.rival !== k) return; if (!t.own && t.tags[k]) return; const q = G.xz({ lat: sp[0], lon: sp[1] }); markers.push({ x: q.x, z: q.z, color: t.own ? '#ff4d4d' : G.CREW[t.crew].color, r: 4.5, emoji: t.own ? '🚨' : '', ring: '#fff', edge: t.own, kind: 'fight', top: t.own }); });
    }
    if (G.rt.race) G.rt.race.cps.forEach((c, i) => { if (i >= G.rt.race.i) markers.push({ x: c.x, z: c.z, color: i === G.rt.race.i ? '#ffc21f' : '#6b4eff', r: 6, emoji: '🏁', ring: '#fff', edge: i === G.rt.race.i }); });
    const h = G.homeSpot();
    markers.push({ x: h.x, z: h.z, color: '#ff5c8a', r: 8, emoji: '🏠', ring: '#fff', edge: true, kind: 'keep', top: true });
    for (const q of G.homes()) if (q.id !== s.apt.id && q.id !== 'couch') { const o = G.doorOf(q); markers.push({ x: o.x, z: o.z, color: '#8b6bff', r: 7.5, emoji: D.APARTMENTS[q.tier].e, ring: '#fff', kind: 'keep', top: true }); }
    // every pin has a kind: 'keep' (always drawn), 'small', or a chip of the full map (MAP_KINDS); top = drawn from far away too
    if (G.parts) G.parts.markers(markers);   // every part's own pins: `pins` in the table of cft-parts.js
    if (G.story) G.story.rects(rects);   // taken blocks, the snail
    const net = metroNet(); metroPins(markers, net);
    const ms = s.marks;   // your map markers: numbered, the one you're heading to is pink with a dashed line on the minimap
    if (ms) ms.list.forEach((m, i) => { const q = G.xz(m), on = ms.nav === i; markers.push({ x: q.x, z: q.z, color: on ? '#ff3d8b' : '#2bb3a3', r: on ? 8.5 : 7, letter: String(i + 1), ring: '#fff', edge: on, line: on, mark: i }); });
    const goal = G.rt.goal;
    if (goal && !goal.mark && !(badges && G.hero && G.hero.goalLetter && G.hero.goalLetter(goal))) markers.push({ x: goal.x, z: goal.z, color: '#6b4eff', r: 9, emoji: goal.e || '⭐', ring: '#ffc21f', edge: true });
    return { markers, rects, lines: net.lines };
  }
  // The metro on both maps (2027-01-01, the user: "a more visual indication on the map. Add a line connecting each station to two closest stations"): every
  // station the city knows by now, a line from each to its two nearest, full when both are yours, dashed when one is still shut. Made again when one is added or freed.
  let mnet = null;
  function metroNet() {
    const s = save(), L = G.W.stations ? G.W.stations() : [], key = L.length + '|' + s.metro.length + '|' + L.reduce((n, q) => n + (q.pl && q.pl.spot ? 1 : 0), 0) + '|' + Object.keys(s.fun && s.fun.cleared || {}).length; if (mnet && mnet.key === key) return mnet;
    const st = []; for (const q of L) { const at = q.pl && !q.pl.gone ? q.pl.pin : q.main; if (!st.some(o => Math.hypot(o.x - at.x, o.z - at.z) < 60)) st.push({ x: at.x, z: at.z, name: q.name, open: false, q }); }
    for (const m of s.metro) { const a = G.xz(m), of = G.W.stationOf && G.W.stationOf(Object.assign({ id: m.id, name: m.name }, a)), o = st.find(w => (of && w.q === of) || Math.hypot(w.x - a.x, w.z - a.z) < 120); if (o) o.open = true; else st.push({ x: a.x, z: a.z, name: m.name, open: true }); }
    for (const o of st) if (!o.open && o.q && o.q.pl && G.fun && G.fun.metroOpen(o.q.pl)) o.open = true;
    const lines = [], had = new Set(); st.forEach((a, i) => st.map((b, j) => [Math.hypot(a.x - b.x, a.z - b.z), j]).filter(e => e[1] !== i).sort((e, f) => e[0] - f[0]).slice(0, 2).forEach(([, j]) => { const k = Math.min(i, j) + '-' + Math.max(i, j); if (had.has(k)) return; had.add(k); const b = st[j]; lines.push({ x1: a.x, z1: a.z, x2: b.x, z2: b.z, open: a.open && b.open }); }));
    return (mnet = { key, st, lines });
  }
  U.metroNet = metroNet;
  function metroSign(open) {   // a station on the map: a white disc with a thick ring, a train in it, a skull at its corner while it is shut, its name on the big map
    return (g, x, y, r, name) => {
      g.beginPath(); g.arc(x, y, r * 1.18, 0, 6.29); g.fillStyle = '#1f1a3d'; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fillStyle = '#ffffff'; g.fill(); g.beginPath(); g.arc(x, y, r * 0.84, 0, 6.29); g.lineWidth = r * 0.32; g.strokeStyle = open ? '#1971c2' : '#e03131'; g.stroke();
      const w = r * 0.72, h = r * 0.84, c = open ? '#1971c2' : '#e03131'; g.fillStyle = c; g.beginPath(); if (g.roundRect) g.roundRect(x - w / 2, y - h / 2, w, h * 0.86, w * 0.26); else g.rect(x - w / 2, y - h / 2, w, h * 0.86); g.fill();   // the train, from the front
      g.fillStyle = '#ffffff'; g.fillRect(x - w * 0.34, y - h * 0.32, w * 0.68, h * 0.28); g.beginPath(); g.arc(x - w * 0.24, y + h * 0.17, r * 0.075, 0, 6.29); g.arc(x + w * 0.24, y + h * 0.17, r * 0.075, 0, 6.29); g.fill();
      if (!open && r > 7) { g.font = Math.round(r * 0.95) + 'px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💀', x + r * 0.95, y - r * 0.85); }
      if (name) { g.font = '800 ' + Math.round(r * 1.02) + 'px Nunito, system-ui'; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = r * 0.32; g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; g.strokeText(name, x, y + r * 1.35); g.fillStyle = open ? '#1864ab' : '#862e2e'; g.fillText(name, x, y + r * 1.35); }
    };
  }
  const SIGN = [metroSign(false), metroSign(true)];
  function metroPins(markers, net) {
    const p = G.W.player.pos; let best = null, bd = 1e9; for (const o of net.st) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; best = o; } }
    for (let i = markers.length - 1; i >= 0; i--) if (markers[i].kind === 'move' && /🚇|💀/.test(markers[i].emoji || '') && net.st.some(o => Math.hypot(o.x - markers[i].x, o.z - markers[i].z) < 60)) markers.splice(i, 1);   // the small round pins of before
    for (const o of net.st) markers.push({ x: o.x, z: o.z, r: 8.5, color: o.open ? '#1971c2' : '#ff3b30', emoji: o.open ? '🚇' : '💀', name: o.name, paint: SIGN[o.open ? 1 : 0], metro: true, edge: o === best, kind: 'move', top: true });
  }
  // The round map stays calm (2026-12-25, toxic round 2): on its rim only missions, home, your marker, a MEGA and the two nearest
  // places you still have to free; zoomed out, the other pins are small dots.
  function calmPins(list) {
    const p = G.W.player.pos, small = mmRadius > 100;
    const near = list.filter(m => m.edge && m.top && m.kind !== 'keep' && !m.metro).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 2);
    for (const m of list) {
      if (!m.kind || m.kind === 'keep' || m.metro) continue;
      if (m.edge && !near.includes(m)) m.edge = false;
      if (small && !m.top) { m.r = Math.min(m.r, m.kind === 'small' ? 2.4 : 3.6); m.ring = 'rgba(31,26,61,.55)'; }
    }
  }
  function drawMinimap() {
    if (!G.W) return;
    if (!mm.width || mm.width < 10) sizeMinimap();
    const d = minimapData(true);
    calmPins(d.markers); for (const m of d.markers) if (m.mark != null) m.hide = true;   // drawn as badges below, over everything else
    G.W.drawMinimap(mm, { radius: mmRadius, markers: d.markers, rects: d.rects, lines: d.lines, way: G.way && G.way.map() });
    const R = mmGeo.R; if (!R) return;
    const k = R / mmRadius, p = G.W.player.pos, sy = Math.sin(G.W.cam.yaw), cy = Math.cos(G.W.cam.yaw), lim = R - 13;
    const mk = save().marks, mine = !mk ? [] : mk.list.map((m, i) => { const q = G.xz(m); return { key: 'mark' + i, x: q.x, z: q.z, l: String(i + 1), mark: true, on: mk.nav === i, open: true }; });   // the numbers you put on the big map: always here, far ones on the rim with their distance (2027-01-01)
    const taken = G.story && G.story.takenNear && G.story.takenNear();   // the nearest thing to knock over in a block a villain has
    placeBadges($('[data-mmbadges]'), missionMarks().concat(mine, taken ? [{ key: 'taken', x: taken.x, z: taken.z, l: taken.e, foe: true, open: true }] : []), { r: Math.max(8.5, Math.min(12, R * 0.12)), gap: 3, dist: R >= 62, solid: mmGeo.solid,
      project: (x, z) => { const dx = x - p.x, dz = z - p.z; return [(dx * cy - dz * sy) * k, (dx * sy + dz * cy) * k]; },
      inside: (x, y) => Math.hypot(x, y) < R - 10, border: (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l * lim, y / l * lim]; } });
  }
  function toggleZoom() { mmRadius = mmRadius === 150 ? 380 : mmRadius === 380 ? 70 : 150; $('[data-mmzoom]').textContent = mmRadius === 150 ? '' : mmRadius + ' m'; }
  // map size (2026-11-18): small / medium / large, saved in settings.mapSize (N, the ⤢ button, Settings)
  const MAP_SIZES = ['s', 'm', 'l'], MAP_NAMES = { s: 'small', m: 'medium', l: 'large' };
  U.mapSize = function (sz) {
    const s = save(), w = $('[data-mmwrap]');
    if (!sz) sz = MAP_SIZES[(MAP_SIZES.indexOf((s && s.settings.mapSize) || 'm') + 1) % 3];
    if (s) { s.settings.mapSize = sz; G.dirty(); }
    w.dataset.size = sz;
    requestAnimationFrame(() => { sizeMinimap(); drawMinimap(); });
    return sz;
  };
  // the other missions on the map (up to 4), under the tracked one: letter, title, distance. Click = track it / go there.
  function missionList(tracked) {
    const W = G.W, p = W.player.pos, el = $('[data-mlist]');
    const rows = [];
    for (const id of G.activeMissions()) if (id !== tracked && G.MISSION[id]) { const m = G.getM(id); rows.push({ id, act: 1, t: m.title, sub: G.stepText(id), who: m.giver }); }
    for (const id of G.openMissions()) { const m = G.getM(id); if (!G.MISSION[id]) continue; const sp = G.giverSpot(m), q = sp ? G.xz(sp) : null; rows.push({ id, act: 0, t: m.title, sub: D.CAST[m.giver].n, who: m.giver, d: q ? Math.hypot(q.x - p.x, q.z - p.z) : null }); }
    const key = rows.slice(0, 4).map(r => r.id + (r.d != null ? Math.round(r.d / 25) : '')).join('|') + rows.length;
    if (el.dataset.k === key) return;
    el.dataset.k = key;
    el.innerHTML = rows.slice(0, 4).map(r => '<button type="button" class="cft-mrow' + (r.act ? ' act' : '') + '" data-mid="' + r.id + '"><i>' + (G.hero ? esc(G.hero.letterOf({ who: r.who })) : '!') + '</i><span><b>' + esc(r.t) + '</b><small>' + esc(r.sub) + '</small></span>' + (r.d != null ? '<em>' + fmtDist(r.d) + '</em>' : '') + '</button>').join('') +
      (rows.length > 4 ? '<button type="button" class="cft-mrow more" data-mid="">+' + (rows.length - 4) + ' more</button>' : '');
  }

  // ------------------------------------------------------------------ input
  function onKey(e) {
    if (!G.W || G.state() !== 'play') return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (stack.length) {
      if (e.code === 'Escape' || (e.code === 'Tab' && stack[stack.length - 1].el.classList.contains('cft-phone-wrap')) || (e.code === 'KeyI' && stack[stack.length - 1].el.classList.contains('cft-wardwrap')) || (e.code === 'KeyM' && stack[stack.length - 1].el.classList.contains('cft-fmap-wrap'))) {
        const top = stack[stack.length - 1];
        if (top.el.classList.contains('cft-dlg-wrap') || top.el.classList.contains('cft-fade') || top.el.classList.contains('cft-cine-wrap')) return;
        e.preventDefault(); if (e.code === 'Escape') hadMouse = false; top.close();
      }
      return;
    }
    if (SLOT_KEY[e.code] && !e.repeat && !G.dreaming()) U.slot(SLOT_KEY[e.code]);
    if (G.build && G.build.key(e)) return;   // C = build; while building R, T, 1-9 and Esc are its keys (cft-build.js)
    if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat && talkKeys.ok) G.interact(); }
    else if (e.code === 'Tab' || e.code === 'Escape') { e.preventDefault(); U.phone(); }
    else if (e.code === 'KeyP') { if (!e.repeat && G.photo) G.photo(); }   // P = camera since 2026-12-18 (the phone: Tab or 📱)
    else if (e.code === 'KeyV') G.toggleRide();
    else if (e.code === 'KeyF') { if (!e.repeat) { G.attack(); if (G.fun) G.fun.hold(true); } }
    else if (e.code === 'KeyT') { if (!e.repeat && G.fun) G.fun.quaff(); }   // T for tea (Q until 2026-12-26)
    else if (e.code === 'KeyM') U.fullMap();   // the full-screen map (zoom: the ± button on the minimap)
    else if (e.code === 'KeyN') U.mapSize();
    else if (e.code === 'KeyO') { e.preventDefault(); U.gfxPanel(); }   // graphics
    else if (e.code === 'BracketLeft' || e.code === 'BracketRight') { e.preventDefault(); G.nextStyle(e.code === 'BracketRight' ? 1 : -1); }   // styles to try (cft-looks.js)
    else if (/^(Digit|Numpad)1$/.test(e.code)) { if (!e.repeat && G.aim) G.aim.wheel(true); }   // 1 held = the wheel, like the middle mouse button
    else if (/^(Digit|Numpad)[2-4]$/.test(e.code)) { if (!e.repeat && G.aim) G.aim.select(SLOT_KEYS[+e.code.slice(-1) - 1]); }   // 2 distance, 3 elements, 4 powers (cft-aim.js)
    else if (e.code === 'KeyL') { e.preventDefault(); U.loadout(); }
    else if (e.code === 'KeyG') { if (!e.repeat) { if (G.payback && G.payback.hasSwarm()) G.payback.swarm(); else G.W.dodgeNow(); } }
    else if (e.code === 'KeyY') { if (!e.repeat && G.grudge) G.grudge.flush(); }   // cft-grudge.js
    else if (e.code === 'KeyU') { if (!e.repeat && G.grudge) G.grudge.taxi(); }
    else if (e.code === 'KeyR') { if (!e.repeat) handDown('web'); }
    else if (e.code === 'KeyQ') { if (!e.repeat) handDown('foam'); }
    else if (e.code === 'KeyH') U.help();
    else if (e.code === 'KeyI') U.wardrobe();
    else if (e.code === 'KeyX') { if (!e.repeat && G.finder) G.finder.toggle(); }   // Rex, the sniffer dog (cft-finder.js)
    else if (e.code === 'KeyZ') { if (!e.repeat && G.super) G.super.use(); }   // an odd can (cft-super.js)
    else if (e.code === 'KeyJ') { if (!e.repeat && G.super) G.super.next(); }
    else if (e.code === 'KeyK') { if (!e.repeat && G.learn) G.learn.key(); }   // the lesson: pause, go on (cft-learn.js)
    else if (e.code === 'KeyB') { if (!e.repeat && G.chaos) G.chaos.fart(); }
  }
  document.addEventListener('keydown', onKey);
  const SLOT_KEYS = ['hand', 'gun', 'elem', 'tool'];
  function onKeyUp(e) { if (e.code === 'KeyF') { if (G.fun) G.fun.hold(false); } else if (!G.aim) return; else if (e.code === 'KeyR') G.aim.smart(false, 'web'); else if (e.code === 'KeyQ') G.aim.smart(false, 'foam'); else if (/^(Digit|Numpad)1$/.test(e.code)) G.aim.wheel(false); }
  document.addEventListener('keyup', onKeyUp);
  const unaim = () => { if (G.aim) { G.aim.fire(false); G.aim.smart(false); G.aim.setAim(false); G.aim.wheel(false, true); } };
  // R = the web, Q = the extinguisher, for as long as you hold it (cft-aim A.smart); a phone's one 🕸️ button is both
  const handDown = kind => { if (G.aim && G.W && G.state() === 'play' && !stack.length) G.aim.smart(true, kind); };
  window.addEventListener('blur', unaim);
  // The right mouse button, held, focuses: exact aim over the shoulder
  U.canvas.addEventListener('contextmenu', e => e.preventDefault());
  U.canvas.addEventListener('mousedown', e => { if (G.build && G.build.on()) { e.preventDefault(); if (e.button === 2) G.build.remove(); return; } if (e.button === 2 && G.W && G.state() === 'play' && !stack.length && G.aim) { e.preventDefault(); G.aim.setAim(true); } else if (e.button === 1) { e.preventDefault(); if (G.aim && G.W && G.state() === 'play' && !stack.length) G.aim.wheel(true); } });
  const onMouseUp = e => { if (e.button === 2) { if (G.aim) { G.aim.fire(false); G.aim.setAim(false); } } else if (e.button === 1) { if (G.aim) G.aim.wheel(false); } else if (e.button === 0) { if (G.aim) G.aim.main(false); if (G.fun) G.fun.hold(false); } };
  window.addEventListener('mouseup', onMouseUp);
  $('[data-dodge]').addEventListener('pointerdown', e => { e.preventDefault(); if (G.W && G.state() === 'play' && !stack.length) G.W.dodgeNow(); });
  $('[data-act]').addEventListener('click', () => { if (!guarded()) G.interact(); });
  $('[data-phone]').addEventListener('click', () => U.phone());
  $('[data-photo]').addEventListener('click', e => { e.stopPropagation(); if (G.photo) G.photo(); });
  $('[data-ride]').addEventListener('click', () => G.toggleRide());
  // the big button = a left click; held it keeps firing (or charges the punch)
  const mainB = $('[data-bonk]'), smartB = $('[data-smartbtn]'), foamB = $('[data-foamhb]'), free = () => G.aim && G.state() === 'play' && !stack.length;
  mainB.addEventListener('pointerdown', e => { e.preventDefault(); if (free()) { G.aim.main(true); if (thumbs()) $('[data-hbpick]').hidden = true; } });   // chosen: the picker is done
  mainB.addEventListener('click', e => { if (!e.detail && free()) G.attack(); });   // from the keyboard, a screen reader
  smartB.addEventListener('pointerdown', e => { e.preventDefault(); if (free()) handDown(thumbs() ? undefined : 'web'); });
  foamB.addEventListener('pointerdown', e => { e.preventDefault(); if (free()) handDown('foam'); });
  $('[data-farhb]').addEventListener('click', () => { if (free()) G.aim.showPick(true); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) { mainB.addEventListener(ev, () => { if (G.aim) G.aim.main(false); if (G.fun) G.fun.hold(false); }); for (const b of [smartB, foamB]) b.addEventListener(ev, () => { if (G.aim) G.aim.smart(false); }); }
  $('[data-gnomehb]').addEventListener('click', () => { if (free() && G.payback) G.payback.swarm(); });
  $('[data-superhb]').addEventListener('click', () => { if (free() && G.super) G.super.use(); });
  $('[data-pickopen]').addEventListener('click', () => { if (free()) G.aim.showPick(true); });
  $('[data-quaff]').addEventListener('click', () => G.fun && G.fun.quaff());
  $('.cft-lvl').addEventListener('click', () => U.phone('hero'));
  // a left click hits with what is in your hand, or fires while you aim (cft-aim.js A.main). The click that takes the mouse does nothing else
  // (toxic round 4: "Click to look around also means smash the bakery"): also when the browser gave the mouse back a moment before
  // it (the label had just asked for that click), or right after a sheet closed.
  const grabbing = () => !G.W.isLocked() || words.asked() || performance.now() - closedT < D.TUNE.words.closeGrab * 1000;
  U.canvas.addEventListener('mousedown', e => {
    if (e.button !== 0 || !G.W || G.state() !== 'play' || stack.length) return;
    if (G.build && G.build.on()) { if (!grabbing()) G.build.place(); return; }   // building: a click places the piece
    if (G.aim && (G.aim.focus() || !grabbing())) { e.preventDefault(); G.aim.main(true); }
  });
  $('[data-mmwrap]').addEventListener('click', e => { if (e.target.closest('[data-mmz],[data-mms],[data-gfx]')) return; U.fullMap(); });
  $('[data-mmz]').addEventListener('click', () => toggleZoom());
  $('[data-mms]').addEventListener('click', () => U.mapSize());
  $('[data-gfx]').addEventListener('click', () => U.gfxPanel());
  $('[data-mcount]').addEventListener('click', () => U.phone('camp'));
  $('[data-mlist]').addEventListener('click', e => { const r = e.target.closest('[data-mid]'); if (!r) return; const id = r.dataset.mid, s = save(); if (id && s.m[id] && s.m[id].s === 'active') { G.track(id); U.toast('🎯 Tracking: ' + G.getM(id).title); } else U.phone('quests'); });
  $('[data-quest]').addEventListener('click', () => U.phone('quests'));
  $('[data-colour]').addEventListener('click', () => U.phone('colour'));
  $('[data-jump]').addEventListener('touchstart', e => { if (G.W) { G.W.input.jump = true; G.W.input.hold = true; } e.preventDefault(); }, { passive: false });
  for (const ev of ['touchend', 'touchcancel']) $('[data-jump]').addEventListener(ev, () => { if (G.W) G.W.input.hold = false; });  // held: jetpack thrust, gliding
  const onLock = () => { if (document.pointerLockElement) { hadMouse = true; words.mouseGone(); if (stack.length && G.W) G.W.unlock(); }   // a sheet opened while the browser was still capturing
    if (!document.pointerLockElement && G.W && G.state() === 'play' && !stack.length && U.wasLocked && !G.W.letGo) U.phone(); if (G.W) G.W.letGo = false; U.wasLocked = !!document.pointerLockElement; };
  document.addEventListener('pointerlockchange', onLock);

  // ------------------------------------------------------------------ the phone
  // In categories (2027-01-01, the user: "Review the phone menu to have clear categories too"): five to a row, so a category is
  // one row. [id, emoji, name under the button, name at the top of its page if that is longer]. A new app: put it where it belongs.
  const APP_GROUPS = [
    ['now', 'What to do', [['quests', '📜', 'Quests'], ['map', '🗺️', 'Map'], ['msgs', '💬', 'Messages'], ['camp', '🌀', 'Campaign'], ['diary', '📔', 'Diary']]],
    ['you', 'You and your things', [['me', '🧑', 'Me'], ['hero', '🧙', 'Character'], ['wardrobe', '👕', 'Wardrobe'], ['bag', '🎒', 'Bag'], ['build', '🔨', 'Build']]],
    ['life', 'People', [['people', '💞', 'People'], ['street', '👑', 'Street life'], ['rep', '🤝', 'Reputation']]],
    ['own', 'Home and money', [['homes', '🏠', 'Homes'], ['business', '💼', 'Business'], ['tower', '🏢', 'Tower', 'The Tower'], ['parade', '🎺', 'Parades']]],
    ['city', 'The city', [['colour', '🌈', 'Colour'], ['turf', '🎨', 'Turf'], ['story', '🎭', 'Takeovers'], ['chaos', '🤪', 'Chaos'], ['stunt', '🏁', 'Stunts']]],
    ['dex', 'Dexes and collections', [['vdex', '🦹', 'Villains', 'Villain Dex'], ['foes', '👾', 'Figments', 'Figment Dex'], ['dex', '📸', 'Creatures', 'Creature Dex'], ['album', '🎴', 'Album', 'Sticker Album'], ['ach', '🏆', 'Trophies', 'Achievements']]],
    ['sys', 'Help and settings', [['learn', '🎓', 'Learn'], ['settings', '⚙️', 'Settings']]],
  ], APPS = [].concat(...APP_GROUPS.map(g => g[2]));
  // The phone starts with the apps that matter on day one (2026-12-25, toxic round 2: "24 apps, all open from second one").
  // The others turn up when they first matter, one at a time, each with one short tip. save.apps = {id: 1 new, 2 opened};
  // a save from before gets everything it has a use for, without a word. "Show all apps" at the end of the home screen.
  const DAY1 = new Set(['quests', 'map', 'me', 'wardrobe', 'hero', 'bag', 'msgs', 'learn', 'settings']);
  const any = o => !!o && Object.keys(o).length > 0;
  const APP_WHEN = {
    foes: [(s, c) => c('bonks') > 0, 'Every figment you have met, and what it can\'t stand'],
    people: [(s, c) => any(s.friends) || any(s.rel) || c('flirts') > 0 || c('dates') > 0 || !!s.partner, 'Your friends and sweethearts, and how they feel about you'],
    business: [(s, c, L) => c('jobs') > 0 || any(s.biz) || L >= 6, 'You have earned your first pay. One day you can own the shop'],
    dex: [(s, c) => c('photos') > 0 || c('dex') > 0, 'Every strange creature you take a photo of (P)'],
    stunt: [(s, c) => c('stunts') > 0, 'Your best jumps, flips and drifts'],
    album: [s => any(s.stickers), 'The stickers you collect. A full set pays off'],
    ach: [s => !!s.rpg && any(s.rpg.ach), 'What you have pulled off so far, and the titles you can wear for it'],
    street: [(s, c, L) => c('helped') > 0 || any(s.fun && s.fun.grudges) || (s.fun && s.fun.crushes || []).length > 0 || L >= 4, 'Who likes you around here, and who doesn\'t'],
    colour: [s => Object.keys(s.m).some(k => s.m[k].s === 'done' && k !== 'c1-couch'), 'Which blocks have their colour back, and what the others still need'],
    build: [(s, c, L) => c('built') > 0 || L >= 3, 'What you can make from everything you smash (C)'],
    camp: [(s, c, L) => L >= 3 || c('megas') > 0, 'How weird the city has become, and how many secrets are left to find'],
    diary: [s => s.day >= 2, 'What happened to you, day by day'],
    rep: [(s, c, L) => L >= 4, 'Five groups have noticed you. The more they like you, the better their presents'],
    chaos: [(s, c, L) => c('rankA') > 0 || L >= 5, 'Your best mayhem so far, and your aura'],
    turf: [(s, c, L) => c('tags') > 0 || Object.values(s.turf).some(t => t.own) || L >= 5, 'Take over the city block by block, tag by tag'],
    homes: [(s, c, L) => s.apt.tier > 0 || (s.homes || []).length > 1 || s.money >= 600 || L >= 5, 'You could afford a better place to live'],
    tower: [s => !!G.tower && (!!(s.tower && s.tower.at) || !!s.m['c7-tower']), 'Every achievement is a floor you can buy'],
    parade: [s => !!G.parade && !!s.m['c7-parade'], 'Real versions of everybody you have beaten, for ten million each'],
    vdex: [() => !!G.villains && G.villains.started(), 'Who gets cross when you smash things, and what to smash to call them'],
    story: [s => any(s.m) && !!D.STORY && Object.values(D.STORY.LINES).some(l => l.some(k => s.m[k])), 'Somebody wants your city. Choose a side, or none'],
  };
  let appT = 0;
  function appReady(id) { const s = save(), w = APP_WHEN[id], L = G.level(); if (!w || L >= 10 && id !== 'tower' && id !== 'parade') return true; try { return !!w[0](s, k => s.counters[k] || 0, L); } catch (e) { console.error('[cft] app ' + id, e); return true; } }
  function apps() { const s = save(); if (!s.apps) { s.apps = {}; for (const a of APPS) if (!DAY1.has(a[0]) && appReady(a[0])) s.apps[a[0]] = 2; } return s.apps; }
  // a goal that is done in an app brings that app with it, whatever your level or money (2026-12-28, the user: "i can't find
  // Homes in my phone menu, so i can't complete one of the missions"): no waiting for its turn either
  const OWN_APP = { apt: 'homes', bizid: 'business', biz: 'business', managers: 'business', upgrades: 'business', turf: 'turf', friends: 'people', stickers: 'album', sets: 'album' };
  function goalApp(id) { for (const m of G.activeMissions()) { const st = G.curStep(m); if (st && (st.do === 'own' ? OWN_APP[st.what] : st.do === 'tag' ? 'turf' : null) === id) return true; } return false; }
  const appShown = id => DAY1.has(id) || !APP_WHEN[id] || !!save().settings.allApps || !!apps()[id] || goalApp(id);
  U.appShown = appShown;
  // the order in which they turned up (save.appSpots): which one is the newest. Where they stand: APP_GROUPS, always the same
  function appList() {
    const s = save(), at = Array.isArray(s.appSpots) ? s.appSpots : (s.appSpots = []);
    for (const day1 of [true, false]) for (const a of APPS) if (DAY1.has(a[0]) === day1 && appShown(a[0]) && !at.includes(a[0])) at.push(a[0]);
    return at.map(id => APPS.find(a => a[0] === id)).filter(a => a && appShown(a[0]));
  }
  function appTick() {   // about once a second; one new app at a time
    const t = performance.now() / 1000;
    if (t - appT < 1 || G.state() !== 'play' || G.dreaming()) return;
    appT = t; const got = apps();
    const s = save(), need = Object.keys(APP_WHEN).find(k => !got[k] && goalApp(k));   // your goal needs it: now
    if (!need && s.appAt != null && s.playMs - s.appAt < D.TUNE.words.appGap * 1000) return;   // minutes you played, also over a reload
    const id = need || Object.keys(APP_WHEN).find(k => !got[k] && appReady(k)); if (!id) return;
    const a = APPS.find(x => x[0] === id);
    s.appAt = s.playMs; got[id] = 1; appList(); G.dirty();
    U.tip('📱 New on your phone (Tab): ' + a[1] + ' ' + a[2] + '. ' + (need ? 'Your goal needs it' : APP_WHEN[id][1]) + '.');
  }
  // ---- the tool buttons turn up one by one, when they are taught or first used (2027-01-01, Kyle: "ten slots I don't own"). save.slots = {id: 1};
  // every key works from the start, its button simply isn't in the row yet. A life from before has them all. Tests see them all (CFT_TEST.slots).
  const on1 = (s, id) => !!s.m[id] && (s.m[id].s === 'active' || s.m[id].s === 'done'), SLOT = {
    hook: ['[data-smartbtn]', (s, c) => c('webs') > 0 || s.m['c1-couch'] && (s.m['c1-couch'].s === 'done' || s.m['c1-couch'].st > 0), () => rigIcon() + ' ' + (G.aim && G.aim.webbing && G.aim.webbing() ? 'The web' : 'The grappling hook') + ' is yours: look at a wall and hold R'],
    far: ['[data-farhb],[data-pickopen]', (s, c) => c('aimshots') > 0 || on1(s, 'c1-wheel')],
    foam: ['[data-foamhb]', (s, c) => c('fires_out') > 0 || on1(s, 'c1-wheel')],
    heal: ['[data-quaff]', s => on1(s, 'c1-coffee') || (G.fun && G.fun.maxHp && s.fun && s.fun.hp < G.fun.maxHp() * 0.6), () => '🍵 Hurt or tired? Press T: you eat or drink what is in your bag'],
    photo: ['[data-photo]', (s, c, L) => c('photos') > 0 || L >= 3 || G.activeMissions().some(m => (G.curStep(m) || {}).do === 'photo'), () => '📸 P takes a picture of a strange creature, or of you'],
    ride: ['.cft-btns [data-ride]', (s, c, L) => !!s.equip.ride || L >= 4],
    build: ['.cft-btns [data-build]', (s, c, L) => c('built') > 0 || L >= 3],
    toot: ['.cft-btns [data-fart]', (s, c, L) => c('farts') > 0 || L >= 2],
  };
  let slotT = 0, slotAll = null;
  U.slot = id => { const s = save(); if (s && s.slots && SLOT[id] && !s.slots[id]) { s.slots[id] = 1; showSlots(id); G.dirty(); } };   // used or given right now
  function showSlots(born) {
    const s = save(), all = !!window.CFT_TEST && !window.CFT_TEST.slots;
    for (const id in SLOT) for (const el of shell.querySelectorAll(SLOT[id][0])) { el.classList.toggle('cft-unborn', !all && !(s.slots && s.slots[id])); if (born === id) { el.classList.add('cft-born'); setTimeout(() => el.classList.remove('cft-born'), 2400); } }
  }
  function slotTick() {
    const t = performance.now() / 1000, s = save(); const all = !!window.CFT_TEST && !window.CFT_TEST.slots; if (!s || (t < slotT && all === slotAll) || G.state() !== 'play') return; slotAll = all; slotT = t + 0.5;
    if (!s.slots) { s.slots = {}; if (Object.keys(s.m).some(k => s.m[k].s === 'done') || G.level() > 2) for (const id in SLOT) s.slots[id] = 1; }
    showSlots(); if (G.dreaming() || stack.length || (window.CFT_TEST && !window.CFT_TEST.slots)) return;
    const L = G.level(), id = Object.keys(SLOT).find(k => { try { return !s.slots[k] && SLOT[k][1](s, c => s.counters[c] || 0, L); } catch (e) { console.error('[cft] slot ' + k, e); return true; } }); if (!id) return;
    U.slot(id); slotT = t + 2.5; if (G.sfx && G.sfx.pick) G.sfx.pick(); if (SLOT[id][2]) U.tip(SLOT[id][2]() + '.');
  }
  const SLOT_KEY = { KeyR: 'hook', KeyQ: 'foam', KeyT: 'heal', KeyP: 'photo', KeyV: 'ride', KeyC: 'build', KeyB: 'toot' };
  let phoneOv = null, phoneApp = null;
  U.phone = function (app) {
    if (app === 'map') { if (phoneOv) phoneOv.close(); return U.fullMap(); }   // the map is always the full-screen one (2026-12-02)
    if (phoneOv) { if (app) render(app); return; }
    phoneOv = overlay('<div class="cft-phone"><div class="cft-phone-top"><button type="button" class="cft-pbtn" data-home>⌂</button><b data-ptitle>Phone</b><span class="cft-pmoney" data-pmoney></span><button type="button" class="cft-pbtn" data-close>✕</button></div><div class="cft-phone-body" data-pbody></div></div>',
      'cft-phone-wrap', { dismiss: true, onclose: () => { phoneOv = null; G.dirty(); } });
    const el = phoneOv.el;
    el.querySelector('[data-close]').onclick = () => phoneOv.close();
    el.querySelector('[data-home]').onclick = () => render(null);
    el.addEventListener('click', onPhoneClick);
    // the volume sliders: heard at once, and a small sound to judge by when you let go
    el.addEventListener('input', e => { const k = e.target.dataset.vol; if (k) { window.CFTVolume.set(k, e.target.value / 100); e.target.nextElementSibling.textContent = e.target.value + '%'; } });
    el.addEventListener('change', e => { const k = e.target.dataset.vol; if (k === 'sfx') G.sfx.coin ? G.sfx.coin() : 0; else if (k === 'speech' && G.cine) G.cine.sample(); });
    el.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') e.stopPropagation(); });
    phoneApp = null; render(app || null);
  };
  function render(app) {
    if (!phoneOv) return;
    if (app === 'vdex' && phoneApp !== 'vdex' && G.villains) G.villains.opened();
    if (app === 'map') { phoneOv.close(); U.fullMap(); return; }   // the phone's Map app opens the full-screen map
    phoneApp = app;
    if (app && !DAY1.has(app)) { const g = apps(); if (g[app] !== 2) { g[app] = 2; G.dirty(); } }   // opened from a button on the screen: it is on the phone from now on
    const s = save(), body = phoneOv.el.querySelector('[data-pbody]');
    phoneOv.el.querySelector('[data-ptitle]').textContent = app ? (a => a[3] || a[2])(APPS.find(a => a[0] === app)) : '📱 ' + s.name + '\'s phone';
    phoneOv.el.querySelector('[data-pmoney]').textContent = G.fmt$(s.money);
    phoneOv.el.querySelector('[data-home]').style.visibility = app ? 'visible' : 'hidden';
    body.innerHTML = app ? (VIEWS[app] ? VIEWS[app]() : '') : homeScreen();
    thumbLines(body);
    body.scrollTop = 0;
    if (app === 'map') setTimeout(drawBigMap, 20);
  }
  U.phoneOn = () => (phoneOv ? phoneApp || 'home' : null);   // which app is open
  U.refreshPhone = () => { if (phoneOv) { const b = phoneOv.el.querySelector('[data-pbody]'), st = b.scrollTop; render(phoneApp); b.scrollTop = st; } };
  function homeScreen() {
    const s = save(), act = G.activeMissions().length, open = G.openMissions().length;
    // a number only when there is something to do in there right now: a mission to choose, a till to empty, a talent point to spend
    const badge = { quests: act ? 0 : open, business: Object.values(s.biz).filter(b => !b.mgr && b.till > 5).length, hero: G.rpg ? G.rpg.badge() : 0, turf: G.bosses().filter(b => b.ok).length, vdex: G.villains ? G.villains.waiting() : 0 };
    const got = apps(), list = appList(), fresh = (list.filter(a => got[a[0]] === 1).pop() || [])[0], hidden = APPS.filter(a => !DAY1.has(a[0]) && !got[a[0]]).length;
    const tile = a => '<button type="button" class="cft-app" data-app="' + a[0] + '"><span>' + a[1] + '</span><b>' + a[2] + '</b>' +
      (a[0] === fresh ? '<i>new</i>' : badge[a[0]] ? '<i>' + badge[a[0]] + '</i>' : '') + '</button>';
    return APP_GROUPS.map(g => { const l = g[2].filter(a => list.includes(a)); return l.length ? '<section class="cft-agroup ' + g[0] + '" aria-label="' + g[1] + '"><h4>' + g[1] + '</h4><div class="cft-apps">' + l.map(tile).join('') + '</div></section>' : ''; }).join('') +
      '<div class="cft-pcard"><b>☀️ Day ' + s.day + ' · ' + fmtClock(s.clock) + '</b><span>' + esc(s.apt.label || '') + ' · ' + esc(D.APARTMENTS[s.apt.tier].n) + '</span></div>' +
      '<div class="cft-row"><button type="button" class="cft-btn" data-act="help">🎮 Controls</button><button type="button" class="cft-btn" data-act="exit">💾 Save & exit</button></div>' +
      (hidden ? '<label class="cft-check cft-allapps"><input type="checkbox" data-set="allApps" ' + (s.settings.allApps ? 'checked' : '') + '> Show all apps <small>(' + hidden + ' more turn up as you play)</small></label>' : '');
  }
  const bar = (v, max, cls) => '<div class="cft-bar ' + (cls || '') + '"><i style="width:' + Math.max(0, Math.min(100, v / max * 100)) + '%"></i></div>';
  const VIEWS = {};
  VIEWS.quests = function () {
    const s = save();
    const act = G.activeMissions(), open = G.openMissions();
    const card = id => {
      const m = G.getM(id), st = G.curStep(id), c = D.CAST[m.giver];
      return '<div class="cft-q ' + (s.track === id ? 'tracked' : '') + '"><div class="cft-q-h"><span>' + (m.job || m.rush ? (m.title.split(' ')[0]) : G.face(m.giver, c.e)) + '</span><b>' + esc(m.title) + '</b></div>' +
        '<p>' + esc(G.stepText(id)) + '</p><small>Step ' + (s.m[id].st + 1) + ' of ' + m.steps.length + (st && st.when ? ' · ⏰ ' + st.when[0] + ':00–' + st.when[1] + ':00' : '') + '</small>' +
        '<div class="cft-row">' + (s.track === id ? '<span class="cft-tag">🎯 Tracking</span>' : '<button type="button" class="cft-btn sm primary" data-act="track" data-id="' + id + '">🎯 Track</button>') +
        '<button type="button" class="cft-btn sm ghost" data-act="abandon" data-id="' + id + '">Drop</button></div></div>';
    };
    const jobs = G.jobs();
    const done = Object.keys(s.m).filter(k => G.MISSION[k] && s.m[k].s === 'done').length;
    return '<div class="cft-sec"><h4>Active (' + act.length + ')</h4>' + (act.length ? act.map(card).join('') : '<p class="muted">No active quests. Look for people with a yellow <b>!</b> over their head.</p>') + '</div>' +
      '<div class="cft-sec"><h4>People with missions (' + open.length + ')</h4>' + (open.length ? open.slice(0, 30).map(id => {
        const m = G.getM(id), c = D.CAST[m.giver], sp = G.giverSpot(m);
        return '<div class="cft-li"><span>' + G.face(m.giver, c.e) + '</span><div><b>' + esc(m.title) + '</b><small>' + esc(c.n) + ' · ' + esc(sp ? sp.name : '') + '</small></div><button type="button" class="cft-btn sm" data-act="goto" data-id="' + id + '">🎯</button></div>';
      }).join('') : '<p class="muted">Nobody needs you right now. Level up, explore, try odd jobs.</p>') + '</div>' +
      '<div class="cft-sec"><h4>💼 Odd jobs today</h4>' + jobs.map(j => '<div class="cft-li"><span>' + j.e + '</span><div><b>' + esc(j.t) + '</b><small>' + (r => G.fmt$(r.money) + ' · ' + G.xpPay(r.xp, 'quest') + ' XP')(G.payOf({ job: j.w || 1 })) + '</small></div>' +
        (j.taken ? '<span class="cft-tag">Taken</span>' : '<button type="button" class="cft-btn sm primary" data-act="job" data-id="' + j.i + '">Take</button>') + '</div>').join('') + '</div>' +
      '<div class="cft-sec"><h4>Story</h4><p class="muted">' + done + ' of ' + D.MISSIONS.length + ' missions done. See them all on the Quests page.</p>' + bar(done, D.MISSIONS.length) + '</div>';
  };
  VIEWS.map = function () {
    return '<div class="cft-mapwrap"><canvas class="cft-bigmap" data-bigmap></canvas><div class="cft-mapbtns"><button type="button" class="cft-pbtn" data-act="zin">＋</button><button type="button" class="cft-pbtn" data-act="zout">－</button></div></div>' +
      '<div class="cft-legend"><span>🚩 borough names, coloured</span><span>🏠 home</span><span>❗ missions</span><span>💼 your businesses</span><span>🟪 your blocks</span><span>🧡 street folk</span><span>💕 sweethearts</span><span>💢 banned</span><span>⭐ goal</span><span>🎬 cinemas</span><span>🪩 dance clubs</span></div>';
  };
  let mapScale = 0.5;
  function drawBigMap() {
    const cv = phoneOv && phoneOv.el.querySelector('[data-bigmap]');
    if (!cv) return;
    const r = U.rect(cv), dpr = pxK();
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const d = bigMapData(), p = G.W.player.pos;
    G.W.drawMap(cv, { cx: p.x, cz: p.z, scale: mapScale * dpr, markers: d.markers, rects: d.rects, lines: d.lines, way: G.way && G.way.map() });
  }
  function fmData(badges) {
    const d = minimapData(badges), s = save();
    d.rects = [];
    for (const id of Object.keys(s.turf)) { const t = s.turf[id]; if (!t.spots) continue; const b = G.turfBounds(id); d.rects.push({ x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, fill: t.own ? 'rgba(107,78,255,.2)' : G.CREW[t.crew].color + '22', stroke: t.own ? '#6b4eff' : G.CREW[t.crew].color + '99', label: (t.own ? '🏳️‍🌈 ' : G.CREW[t.crew].e + ' ') + t.name }); }
    if (G.blocks) G.blocks.rects(d.rects);   // whose block is whose
    if (G.story) G.story.rects(d.rects);   // a villain's 2 km block
    return d;
  }
  function bigMapData(badges) { const d = fmData(badges); d.markers = d.markers.filter(m => m.r > 4); return d; }
  // The full-screen map (2026-12-02, play-test 25): M or a click on the minimap. Drag to pan, wheel / ＋ － to zoom, tap
  // the map to drop a numbered marker and head there (the gold arrow and the minimap point the way), tap a marker to head
  // there, tap the one you're heading to to remove it. Up to 9 markers (the oldest goes). Markers: G.marks().
  let fmScale = 0.6, fmKind = 'all';
  const MAP_KINDS = [['all', '🗺️', 'All'], ['mission', '❗', 'Missions'], ['shop', '🛒', 'Shops'], ['fight', '😈', 'Fights'], ['move', '🚇', 'Transport'], ['secret', '✨', 'Secrets']];
  const MAP_NEAR = 0.85;   // px per metre: from here on "All" shows every pin; further out only missions, home, your markers and mini-tasks
  // which pins the full map draws: a chip = only that kind, at any zoom
  function mapPins(list) {
    const p = G.W.player.pos, keep = m => !m.kind || m.kind === 'keep';
    if (fmKind === 'all') return list.filter(m => keep(m) || m.top ? m.r > 4 : fmScale >= MAP_NEAR && m.r > 4 && m.kind !== 'small');
    const out = list.filter(m => keep(m) ? m.r > 4 : m.kind === fmKind);
    if (fmKind === 'shop' || fmKind === 'move') {   // the pins of the game only know what is close by
      const has = (x, z) => out.some(m => !keep(m) && Math.hypot(m.x - x, m.z - z) < 3);
      const far = G.allPlaces().filter(q => { const k = D.KINDS[q.kind]; return k && (fmKind === 'move' ? q.kind === 'metro' : k.sells.length > 0) && !has(q.pin.x, q.pin.z); });
      far.sort((a, b) => Math.hypot(a.pin.x - p.x, a.pin.z - p.z) - Math.hypot(b.pin.x - p.x, b.pin.z - p.z));
      for (const q of far.slice(0, 90)) out.push({ x: q.pin.x, z: q.pin.z, color: '#ffffff', r: 6, emoji: D.KINDS[q.kind].e, ring: '#1f1a3d', kind: fmKind });
    }
    return out;
  }
  U.mapView = (kind, scale) => { if (kind) fmKind = kind; if (scale) fmScale = scale; return { kind: fmKind, scale: fmScale, pins: G.W ? mapPins(fmData(true).markers) : [] }; };   // tests
  U.fullMap = function () {
    if (!G.W || stack.length) return;
    const c = { x: G.W.player.pos.x, z: G.W.player.pos.z };
    const ov = overlay('<div class="cft-fmap"><canvas data-fm></canvas><div class="cft-mbs big" data-fm-badges></div>' +
      '<div class="cft-fm-top"><b>🗺️ Map</b><span data-fm-tip></span><div class="cft-fm-chips" data-fm-chips role="group" aria-label="What the map shows">' + MAP_KINDS.map(k => '<button type="button" class="cft-chipb" data-kind="' + k[0] + '"><span aria-hidden="true">' + k[1] + '</span> ' + k[2] + '</button>').join('') + '</div></div>' +
      '<div class="cft-fm-tasks" data-fm-tasks></div>' +
      '<div class="cft-fm-btns"><button type="button" class="cft-pbtn" data-fm="close" title="Close (M or Esc)" aria-label="Close the map">✕</button><button type="button" class="cft-pbtn" data-fm="in" aria-label="Zoom in">＋</button><button type="button" class="cft-pbtn" data-fm="out" aria-label="Zoom out">－</button><button type="button" class="cft-pbtn" data-fm="me" title="Back to you" aria-label="Back to you">◎</button><button type="button" class="cft-pbtn" data-fm="clear" title="Remove all markers" aria-label="Remove all markers">🗑️</button></div></div>',
      'cft-fmap-wrap', { onclose: () => { window.removeEventListener('resize', draw); if (G.way) G.way.onNew = null; G.dirty(); } });
    const cv = ov.el.querySelector('canvas'), tip = ov.el.querySelector('[data-fm-tip]');
    const chips = ov.el.querySelector('[data-fm-chips]');
    chips.addEventListener('click', e => { const b = e.target.closest('[data-kind]'); if (!b) return; fmKind = b.dataset.kind === fmKind ? 'all' : b.dataset.kind; draw(); });
    function draw() {
      const r = U.rect(cv), k = pxK();
      cv.width = Math.round(r.width * k); cv.height = Math.round(r.height * k);
      for (const b of chips.children) { const on = b.dataset.kind === fmKind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
      const d = fmData(true), m = G.marks();
      d.markers = mapPins(d.markers);
      G.W.drawMap(cv, { cx: c.x, cz: c.z, scale: fmScale * k, markers: d.markers, rects: d.rects, lines: fmKind === 'all' || fmKind === 'move' ? d.lines : null, way: G.way && G.way.map() });
      const top = U.rect(ov.el.querySelector('.cft-fm-top')), tk = U.rect(ov.el.querySelector('[data-fm-tasks]')), hw = r.width / 2, hh = r.height / 2;
      const x0 = -hw + 24, x1 = hw - 78, y0 = top.bottom - r.top - hh + 26, y1 = hh - 34, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, px = tk.right - r.left - hw + 26, py = tk.top - r.top - hh - 32;
      placeBadges(ov.el.querySelector('[data-fm-badges]'), missionMarks(), { tag: 'button', r: 15, gap: 22, dist: true, stem: 9,
        project: (x, z) => [(x - c.x) * fmScale, (z - c.z) * fmScale], inside: (x, y) => x > x0 && x < x1 && y > y0 + 12 && y < y1 && !(x < px && y > py),
        border: (x, y) => { const dx = x - mx, dy = y - my, s = Math.min((x1 - x0) / 2 / Math.max(1e-3, Math.abs(dx)), (y1 - y0) / 2 / Math.max(1e-3, Math.abs(dy))); return [mx + dx * s, my + dy * s]; },
        keepOff: q => { if (!q.edge || q.x >= px || q.y <= py) return false; if (px - q.x < q.y - py) q.x = px; else q.y = py; return true; } });
      tip.textContent = m.nav != null ? 'Heading to ' + (m.list[m.nav] && m.list[m.nav].label || 'marker ' + (m.nav + 1)) + ' · tap it again to remove it' : 'Tap the map to drop a marker and head there · tap a marker to head there';
      tasks();
    }
    // mini-tasks (2026-12-18): the places the figments hold that you passed, nearest first; Go = a marker there + the arrow
    const taskEl = ov.el.querySelector('[data-fm-tasks]');
    let taskKey = '';
    const KEY = '<p class="cft-fm-key"><span><i class="cft-mb">M</i> A mission. <i class="cft-mb on">M</i> The one you follow. Tap to go.</span>' +
      '<span>🔴 Figments hold it: win it back. 🚇 Blue line: ride it. Dashes and 💀: beat the station\'s guardian first.</span><span>＋ Zoom in for every pin, or tap a button on top.</span></p>';
    const bossList = () => (G.bosses ? G.bosses().slice(0, 8).map(b => Object.assign({ boss: b.id }, b, { id: 'boss@' + b.id })) : []);
    const taskList = () => (G.cinema ? G.cinema.task() : []).concat(G.club ? G.club.task() : []).concat(G.hero && G.hero.miniTasks ? G.hero.miniTasks() : []);
    function tasks() {
      const list = taskList(), bl = bossList();
      const P0 = G.W.player.pos, ms = missionMarks().map(q => Object.assign(q, { d: Math.hypot(q.x - P0.x, q.z - P0.z) })).sort((a, b) => a.d - b.d);
      const k = list.concat(bl).map(t => t.id + (t.ok || '') + Math.round(t.d / 10)).join() + '|' + ((G.rt.pinGoal || {}).boss || '') + '|' + ms.map(q => q.key + q.on + Math.round(q.d / 10)).join();
      if (k === taskKey) return;
      taskKey = k;
      taskEl.innerHTML = (ms.length ? '<b>Missions</b>' + ms.map(q => '<button type="button" class="' + (q.on ? 'on' : '') + '" data-mission="' + esc(q.key) + '"><i class="cft-mb' + (q.on ? ' on' : q.open ? '' : ' act') + (q.l.length > 1 ? ' two' : '') + '">' + esc(q.l) + '</i><i>' + esc(q.t) + '<small>' + esc(q.who) + ' · ' + fmtDist(q.d) + '</small></i><em>' + (q.on ? 'Following' : 'Go') + '</em></button>').join('') : '') + (bl.length ? '<b>⚔️ Bosses waiting for you</b>' + bl.map(b => { const on = (G.rt.pinGoal || {}).boss === b.boss; return '<button type="button" class="' + (on ? 'on' : '') + '" data-boss="' + esc(b.boss) + '"><span>' + b.e + '</span><i>' + esc(b.n) + '<small>' + esc(b.block) + ' · ' + (b.ok ? CH_N[b.ch] : 'needs 🔥' + b.need + ' street cred') + ' · ' + fmtDist(b.d) + '</small></i><em>' + (on ? 'Following' : 'Go') + '</em></button>'; }).join('') : '') + '<b>📍 Mini-tasks</b>' + (list.length ? list.slice(0, 12).map(t => '<button type="button" data-task="' + esc(t.id) + '"><span>' + t.e + '</span><i>' + esc(t.n) + '<small>' + (t.d < 1000 ? Math.round(t.d) + ' m' : (t.d / 1000).toFixed(1) + ' km') + (t.held ? ' · figments inside!' : '') + '</small></i><em>Go</em></button>').join('')
        : '<small>Pass a shop the figments hold (😈 on its sign) and it waits here until you free it.</small>') + KEY;
      requestAnimationFrame(() => { if (taskEl.isConnected) draw(); });   // the list just changed size: letters keep clear of it
    }
    // a letter (on the map or in the list): follow that mission and centre the map between you and it
    function goMission(key) {
      const q = missionMarks().find(x => x.key === key), s = save(); if (!q) return;
      if (s.m[q.id] && s.m[q.id].s === 'active') G.track(q.id);
      else { const ll = G.ll(q.x, q.z); s.track = null; G.marks().nav = null; G.rt.pinGoal = { lat: ll.lat, lon: ll.lon, name: q.who + ' has a mission' }; }
      G.rt.goal = G.currentGoal();
      c.x = q.x; c.z = q.z;
      U.toast('🎯 ' + q.who + ': ' + q.t + '. Follow the arrow!');
      changed();
    }
    U.fullMap.goMission = goMission;
    ov.el.querySelector('[data-fm-badges]').addEventListener('click', e => { const b = e.target.closest('[data-key]'); if (b) goMission(b.dataset.key); });
    taskEl.addEventListener('click', e => {
      const bb = e.target.closest('[data-boss]'); if (bb) { const b = G.goBoss(bb.dataset.boss); if (b) { G.rt.goal = G.currentGoal(); c.x = b.x; c.z = b.z; U.toast('⚔️ ' + b.n + ' waits in ' + b.block + '. Follow the arrow!'); changed(); } return; }
      const mb = e.target.closest('[data-mission]'); if (mb) { goMission(mb.dataset.mission); return; }
      const b = e.target.closest('[data-task]'); if (!b) return;
      const t = taskList().find(x => x.id === b.dataset.task); if (!t) return;
      const m = G.marks(), ll = G.ll(t.x, t.z);
      let i = m.list.findIndex(x => x.task === t.id);
      if (i < 0) { if (m.list.length >= 9) m.list.shift(); m.list.push(Object.assign(ll, { label: t.n, e: t.e, task: t.id })); i = m.list.length - 1; }
      m.nav = i; c.x = t.x; c.z = t.z;
      U.toast('📍 Heading to ' + t.n + '. Follow the arrow!');
      changed();
    });
    const changed = () => { G.rt.goalDirty = true; G.dirty(); draw(); };
    function tap(sx, sy) {
      const r = U.rect(cv), m = G.marks();
      const wx = c.x + (sx - r.width / 2) / fmScale, wz = c.z + (sy - r.height / 2) / fmScale;
      let hit = -1, hd = 22;
      m.list.forEach((mk, i) => { const q = G.xz(mk), d = Math.hypot((q.x - wx) * fmScale, (q.z - wz) * fmScale); if (d < hd) { hd = d; hit = i; } });
      if (hit >= 0 && m.nav === hit) { m.list.splice(hit, 1); m.nav = null; U.toast('📍 Marker removed'); }
      else if (hit >= 0) { m.nav = hit; U.toast('📍 Heading to marker ' + (hit + 1) + '. Follow the arrow!'); }
      else {
        if (m.list.length >= 9) m.list.shift();
        const clb = G.club && G.club.near(wx, wz, 24 / fmScale), cin = clb || G.cinema && G.cinema.near(wx, wz, 24 / fmScale), ce = clb ? '🪩' : '🎬';   // a tap on a cinema or a dance club: straight to its door
        m.list.push(cin ? Object.assign(G.ll(cin.x, cin.z), { label: cin.name, e: ce }) : G.ll(wx, wz)); m.nav = m.list.length - 1;
        U.toast(cin ? ce + ' Heading to ' + cin.name + '. Follow the arrow!' : '📍 Marker ' + m.list.length + ' dropped. Follow the arrow!');
      }
      changed();
    }
    let down = null;
    cv.addEventListener('pointerdown', e => { down = Object.assign(U.pt(e), { moved: false }); cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!down) return;
      const pt = U.pt(e), dx = pt.x - down.x, dy = pt.y - down.y;
      if (!down.moved && Math.hypot(dx, dy) < 6) return;
      down.moved = true; c.x -= dx / fmScale; c.z -= dy / fmScale; down.x = pt.x; down.y = pt.y; draw();
    });
    cv.addEventListener('pointerup', e => { if (down && !down.moved) { const r = U.rect(cv), pt = U.pt(e); tap(pt.x - r.left, pt.y - r.top); } down = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); fmScale = Math.max(0.12, Math.min(3, fmScale * (e.deltaY < 0 ? 1.2 : 1 / 1.2))); draw(); }, { passive: false });
    ov.el.querySelector('.cft-fm-btns').addEventListener('click', e => {
      const b = e.target.closest('[data-fm]'); if (!b) return;
      const a = b.dataset.fm;
      if (a === 'close') return ov.close();
      if (a === 'in') fmScale = Math.min(3, fmScale * 1.5);
      if (a === 'out') fmScale = Math.max(0.12, fmScale / 1.5);
      if (a === 'me') { c.x = G.W.player.pos.x; c.z = G.W.player.pos.z; }
      if (a === 'clear') { const m = G.marks(); m.list.length = 0; m.nav = null; return changed(); }
      draw();
    });
    window.addEventListener('resize', draw);
    if (G.way) G.way.onNew = draw;   // the way to a new goal is found a moment after the tap
    U.fullMap.tap = tap; U.fullMap.ov = ov;   // for tests
    requestAnimationFrame(draw);
    return ov;
  };
  VIEWS.me = function () {
    const s = save(), lv = G.level(), a = G.xpAt(lv), b = G.xpAt(lv + 1), sum = window.CFTGame.summary(s);
    const eq = D.WEAR_SLOTS.map(x => { const w = G.wornIn(x.id); return '<button type="button" class="cft-slot' + (w ? '' : ' empty') + '" data-act="wardrobe" data-id="' + x.id + '"><span>' + (w ? w.e : x.e) + '</span><small>' + esc(w ? w.n : x.n) + '</small></button>'; }).join('');
    return '<div class="cft-mepage"><div class="cft-me-h"><button type="button" class="cft-face big" data-act="look" title="Change your look" aria-label="Change your look">🪞</button><div><b>' + esc(s.name) + (s.rpg && s.rpg.title ? ' <small class="cft-title">' + esc(s.rpg.title) + '</small>' : '') + '</b><span>Level ' + lv + ' · ' + (s.xp - a) + ' / ' + (b - a) + ' XP</span>' + bar(s.xp - a, b - a, 'xp') + '</div></div>' +
      '<div class="cft-grid2"><div class="cft-mini"><small>Cash</small><b>' + G.fmt$(s.money) + '</b></div><div class="cft-mini"><small>Net worth</small><b>' + G.fmt$(sum.worth) + '</b></div>' +
      '<div class="cft-mini"><small>⚡ Energy</small><b>' + Math.round(s.energy) + ' / ' + G.maxEnergy() + '</b></div><div class="cft-mini"><small>😊 Happiness</small><b>' + Math.round(s.happy) + '% → ' + Math.round(G.happyTarget()) + '%</b></div></div>' +
      '<div class="cft-sec"><h4>Stats</h4>' + D.STATS.map(st => { const v = G.stat(st.id); return '<div class="cft-stat"><span>' + st.e + '</span><div><b>' + st.name + ' ' + Math.floor(v) + '</b><small>' + esc(st.blurb) + '</small>' + bar(v % 1 || (v >= 1 ? 0 : 0), 1, 'st') + '</div></div>'; }).join('') + '</div>' +
      '<div class="cft-sec"><h4>Wearing <button type="button" class="cft-btn sm" data-act="wardrobe" data-id="">👕 Open wardrobe</button></h4><div class="cft-slots">' + eq + '</div></div>' +
      '<div class="cft-sec"><h4>Life so far</h4><div class="cft-grid2">' + [['📜 Missions', sum.missions], ['💼 Odd jobs', sum.jobs], ['🪙 Coins', s.counters.coins || 0], ['🚶 Walked', ((s.walked || 0) / 1000).toFixed(1) + ' km'], ['📸 Photos', s.counters.photos || 0], ['🎨 Tags', s.counters.tags || 0], ['💬 Chats', s.counters.chats || 0], ['🏁 Races won', s.counters.races || 0]].map(x => '<div class="cft-mini"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>').join('') + '</div></div></div>';
  };
  VIEWS.bag = function () {
    const s = save();
    const groups = { food: [], gift: [], quest: [], tool: [] };
    for (const k of Object.keys(s.bag)) { const it = D.ITEMS[k]; if (!it || s.bag[k] <= 0) continue; const g = it.type === 'snack' ? 'food' : it.type === 'gift' ? 'gift' : it.type === 'tool' ? 'tool' : 'quest'; groups[g].push(k); }
    const row = (k, btn) => { const it = D.ITEMS[k]; return '<div class="cft-li"><span>' + it.e + '</span><div><b>' + esc(it.n) + ' ×' + s.bag[k] + '</b><small>' + itemLine(it) + '</small></div>' + (btn || '') + '</div>'; };
    const rides = Object.keys(D.VEHICLES).filter(G.owned);
    const gear = Object.keys(s.owned).filter(k => D.ITEMS[k] && D.ITEMS[k].type === 'gear').length + (s.rpg ? s.rpg.loot.length : 0);
    return '<div class="cft-sec"><h4>🍎 Snacks</h4>' + (groups.food.map(k => row(k, '<button type="button" class="cft-btn sm primary" data-act="eat" data-id="' + k + '">Eat</button>')).join('') || '<p class="muted">Nothing to eat. Cafés, bakeries and groceries sell snacks.</p>') + '</div>' +
      '<div class="cft-sec"><h4>🎁 Gifts</h4>' + (groups.gift.map(k => row(k)).join('') || '<p class="muted">No gifts. Florists, bakeries and gift shops sell them. Give them to people to make them like you.</p>') + '</div>' +
      (groups.tool.length || groups.quest.length ? '<div class="cft-sec"><h4>🧰 Other</h4>' + groups.tool.concat(groups.quest).map(k => row(k)).join('') + '</div>' : '') +
      '<div class="cft-sec"><h4>🛹 Rides</h4>' + (rides.length ? '<div class="cft-chips"><button type="button" class="cft-chipb ' + (!s.equip.ride ? 'on' : '') + '" data-act="ride" data-id="">🚶 On foot</button>' + rides.map(k => '<button type="button" class="cft-chipb ' + (s.equip.ride === k ? 'on' : '') + '" data-act="ride" data-id="' + k + '">' + D.ITEMS[k].e + ' ' + esc(D.ITEMS[k].n) + '</button>').join('') + '</div>' : '<p class="muted">No rides yet. Skateboards are $120 at bike & board shops.</p>') + '</div>' +
      '<div class="cft-sec"><h4>👕 Clothes and gear</h4><div class="cft-li"><span>👕</span><div><b>' + gear + ' piece' + (gear === 1 ? '' : 's') + ' of gear</b><small>Clothes, shoes, weapons, shields and charms live in the Wardrobe: one thing per slot.</small></div><button type="button" class="cft-btn sm primary" data-act="wardrobe" data-id="">Open</button></div></div>';
  };
  U.itemLine = itemLine;
  function itemLine(it) {
    const p = [];
    if (it.energy) p.push((it.energy > 0 ? '+' : '') + it.energy + ' ⚡');
    if (it.happy) p.push('+' + it.happy + ' 😊');
    if (it.rel) p.push('+' + it.rel + ' ❤️ as a gift');
    if (it.stats) for (const k in it.stats) p.push('+' + it.stats[k] + ' ' + D.STATS.find(s => s.id === k).e);
    if (it.speed) p.push('+' + Math.round(D.calc.speedMore(it.speed) * 100) + '% speed');
    if (it.magnet) p.push('🧲 Pulls in coins and pickups from ' + it.magnet + ' m');
    if (it.weapon) p.push('Bonk ' + it.weapon.dmg + ' · reach ' + it.weapon.reach + ' m' + (D.pathOf(it.weapon) ? ' · ' + D.pathIcon(D.pathOf(it.weapon), true) + (it.weapon.splash ? ' · splash ' + it.weapon.splash + ' m' : '') : it.weapon.ranged ? ' · ranged' : '') + (it.weapon.stun ? ' · stuns' : ''));
    if (it.fortune) p.push('Something will happen. Probably');
    if (it.radar) p.push(it.radar > 1 ? 'Map shows blocks + shops' : 'Map shows shops');
    if (it.maxEnergy) p.push('+' + it.maxEnergy + ' max ⚡');
    if (it.sticker) p.push('A random sticker');
    if (it.hours) p.push('Takes ' + it.hours + ' h');
    if (it.apt) p.push('Needs: ' + D.APARTMENTS[it.apt].n);
    if (it.type === 'vehicle') { const v = D.VEHICLES[Object.keys(D.ITEMS).find(k => D.ITEMS[k] === it)]; if (v) p.push('Top speed ' + Math.round(v.run * 3.6) + ' km/h'); }
    if (it.type === 'pet') p.push('Follows you, +😊');
    if (it.type === 'license') p.push('Lets you ride bigger things');
    return p.join(' · ');
  }
  VIEWS.people = function () {
    const s = save();
    const f = s.settings.follow;
    const person = (id, extra) => { const c = D.CAST[id], r = s.rel[id] || 0; return '<div class="cft-li"><span>' + G.face(id, c.e) + '</span><div><b>' + esc(c.n) + '</b><small>' + esc(extra || c.role) + '</small>' + bar(r, 100, 'rel') + '</div>' +
      (Object.keys(s.bag).some(k => D.ITEMS[k] && D.ITEMS[k].type === 'gift') ? '<button type="button" class="cft-btn sm" data-act="gift" data-id="' + id + '">🎁</button>' : '') + '</div>'; };
    let h = '';
    if (s.partner) h += '<div class="cft-sec"><h4>💘 ' + (s.married ? 'Married to' : s.engaged ? 'Engaged to' : 'Your ' + (s.pref === 'bf' ? 'boyfriend' : 'girlfriend')) + '</h4>' + person(s.partner, s.married ? 'Spouse' : s.engaged ? 'Fiancé(e) 💍' : 'Dating') +
      '<label class="cft-check"><input type="checkbox" data-follow="partner" ' + (f.partner ? 'checked' : '') + '> Walks with you</label></div>';
    if (s.kids.length) h += '<div class="cft-sec"><h4>👶 Kids</h4>' + s.kids.map((k, i) => '<div class="cft-li"><span>' + (G.isBaby(i) ? '👶' : '🧒') + '</span><div><b>' + esc(k.name) + '</b><small>' + (s.day - k.born) + ' days old</small></div></div>').join('') +
      '<label class="cft-check"><input type="checkbox" data-follow="kids" ' + (f.kids ? 'checked' : '') + '> Walk with you</label></div>';
    if (s.pets.length) h += '<div class="cft-sec"><h4>🐾 Pets</h4>' + s.pets.map(p => '<div class="cft-li"><span>' + (p.kind === 'dog' ? '🐕' : '🐈') + '</span><div><b>' + esc(p.name) + '</b><small>Since day ' + p.since + '</small></div></div>').join('') +
      '<label class="cft-check"><input type="checkbox" data-follow="pets" ' + (f.pets ? 'checked' : '') + '> Follow you</label></div>';
    const fr = Object.keys(s.friends);
    h += '<div class="cft-sec"><h4>🤝 Friends (' + fr.length + ')</h4>' + (fr.length ? fr.map(id => person(id, '⭐ ' + (D.FRIEND_PERKS[id] || '')) + '<div class="cft-row"><button type="button" class="cft-btn sm ' + (f.friend === id ? '' : 'primary') + '" data-act="hang" data-id="' + id + '">' + (f.friend === id ? '👋 Stop hanging out' : '🤝 Hang out') + '</button></div>').join('') : '<p class="muted">Missions are the best way to make friends. Each friend has a perk.</p>') + '</div>';
    const met = Object.keys(s.rel).filter(id => !s.friends[id] && id !== s.partner && D.CAST[id] && !D.CAST[id].animal);
    if (met.length) h += '<div class="cft-sec"><h4>👋 People you know</h4>' + met.map(id => person(id)).join('') + '</div>';
    return h;
  };
  VIEWS.homes = function () {
    const s = save(), list = G.homes(), p = G.W.player.pos, live = s.apt.id;
    const furn = Object.keys(s.owned).filter(k => D.ITEMS[k] && D.ITEMS[k].type === 'furniture'), btn = (act, id, t, c) => '<button type="button" class="cft-btn sm ' + (c || '') + '" data-act="' + act + '" data-id="' + esc(id) + '">' + t + '</button>';
    const card = h => { const a = D.APARTMENTS[h.tier], q = G.xz(h), d = Math.hypot(q.x - p.x, q.z - p.z), on = h.id === live; return '<div class="cft-biz' + (on ? ' own' : '') + '"><div class="cft-li"><span>' + a.e + '</span><div><b>' + esc(a.n) + (on ? ' <i class="cft-tag">You live here</i>' : '') + '</b><small>' + esc(h.label || '') + ' · ' + fmtDist(d) + ' away · ' + (a.rent ? G.fmt$(a.rent) + ' rent a day' : h.tier ? 'yours, no rent' : 'no rent') + '</small></div></div><div class="cft-row">' +
      btn('gohome', h.id, '🎯 Show me the way', on ? 'primary' : '') + btn('taxihome', h.id, '🚕 Taxi ' + G.fmt$(G.taxiFare(h))) + (on ? '' : btn('livehome', h.id, '🏠 Live here')) + (!on && a.rent ? btn('leavehome', h.id, 'Hand back', 'ghost') : '') + '</div></div>'; };
    return '<div class="cft-sec"><h4>🏠 Your homes (' + list.length + ')</h4>' + list.slice().sort((a, b) => (b.id === live) - (a.id === live) || b.tier - a.tier).map(card).join('') + '<p class="muted small">Press E at the door to go in. What you own is in there. Everything you buy stays yours.</p></div>' +
      ((s.deeds || []).length ? '<div class="cft-sec"><h4>🔑 Keys you still have</h4><p class="muted small">You paid for these before homes could be kept. The movers find you a new one near where you stand, for free.</p>' + s.deeds.map((q, i) => { const a = D.APARTMENTS[q.tier]; return '<div class="cft-li"><span>' + a.e + '</span><div><b>' + esc(a.n) + '</b><small>was at ' + esc(q.label) + '</small></div>' + btn('claimhome', i, 'Get it back', 'primary') + '</div>'; }).join('') + '</div>' : '') +
      '<div class="cft-sec"><h4>Get another place</h4>' + D.APARTMENTS.filter(a => a.tier > 0).map(a => '<div class="cft-li"><span>' + a.e + '</span><div><b>' + esc(a.n) + '</b><small>' + esc(a.blurb) + '<br>' + (a.rent ? G.fmt$(a.cost) + ' to move in · ' + G.fmt$(a.rent) + '/day' : G.fmt$(a.cost) + ' to buy · no rent') + ' · +' + a.happy + ' 😊' + (a.kids ? ' · room for ' + a.kids + ' kid' + (a.kids > 1 ? 's' : '') : '') + '</small></div>' +
        '<button type="button" class="cft-btn sm ' + (s.money >= a.cost ? 'primary' : '') + '" data-act="move" data-id="' + a.tier + '" ' + (s.money >= a.cost ? '' : 'disabled') + '>' + (a.rent ? 'Rent' : 'Buy') + '</button></div>').join('') + '</div>' +
      '<div class="cft-sec"><h4>Furniture</h4>' + (furn.length ? '<div class="cft-chips">' + furn.map(k => '<span class="cft-chipb">' + D.ITEMS[k].e + ' ' + esc(D.ITEMS[k].n) + '</span>').join('') + '</div>' : '<p class="muted">Furniture shops sell sofas, TVs, pianos... Every piece makes you happier, and it stands in your home.</p>') + '</div>';
  };
  VIEWS.business = function () {
    const s = save();
    const owned = Object.keys(s.biz);
    const tot = owned.reduce((a, id) => a + G.bizIncome(id), 0);
    return '<div class="cft-pcard"><b>💼 ' + owned.length + ' of ' + D.BUSINESSES.length + ' businesses</b><span>' + G.fmt$(tot) + ' per hour · turf ' + G.fmt$(G.turfIncome()) + ' per hour</span><small>Happiness ×' + G.happyMul().toFixed(2) + ' · Smarts boost +' + Math.round(G.stat('smarts') * 2) + '%</small></div>' +
      D.BUSINESSES.map(d => {
        const b = s.biz[d.id];
        if (b) return '<div class="cft-biz own"><div class="cft-li"><span>' + d.e + '</span><div><b>' + esc(b.name) + ' ' + '★'.repeat(b.lvl) + '</b><small>' + esc(b.addr || '') + ' · ' + G.fmt$(G.bizIncome(d.id)) + '/h · ' + (b.mgr ? '🧑‍💼 managed' : 'till ' + G.fmt$(b.till) + ' / ' + G.fmt$(G.bizCap(d.id))) + '</small></div></div><div class="cft-row">' +
          (b.lvl < 5 ? '<button type="button" class="cft-btn sm" data-act="upgrade" data-id="' + d.id + '">⬆️ ' + esc(d.up[b.lvl - 1]) + ' ' + G.fmt$(G.upgradeCost(d.id)) + '</button>' : '<span class="cft-tag">Max level</span>') +
          (!b.mgr ? '<button type="button" class="cft-btn sm" data-act="mgr" data-id="' + d.id + '">🧑‍💼 Manager ' + G.fmt$(G.managerCost(d.id)) + '</button>' : '') +
          '<button type="button" class="cft-btn sm ghost" data-act="findbiz" data-id="' + d.id + '">🎯</button></div></div>';
        const can = s.money >= d.cost;
        return '<div class="cft-biz"><div class="cft-li"><span>' + d.e + '</span><div><b>' + esc(d.n) + '</b><small>' + G.fmt$(d.cost) + ' · earns ~' + G.fmt$(d.income * G.incomeMul(d.id)) + '/h</small></div><button type="button" class="cft-btn sm ' + (can ? 'primary' : '') + '" data-act="buybiz" data-id="' + d.id + '" ' + (can ? '' : 'disabled') + '>Open</button></div></div>';
      }).join('') + '<p class="muted small">New businesses open in a free storefront near where you\'re standing. Visit to collect the till, or hire a manager.</p>';
  };
  const CH_N = { race: 'race', dance: 'dance-off', quiz: 'quiz', chase: 'chase', cred: 'cred check' };
  VIEWS.turf = function () {
    const s = save(), p = G.W.player.pos;
    if (!s.m['c6-luna'] || s.m['c6-luna'].s === 'open') return '<div class="cft-empty">🎨<p>Every block around here belongs to a crew. Luna the street artist knows how to win them back. Finish the "Wall Flower" mission to start.</p></div>';
    const ids = Object.keys(s.turf).filter(id => s.turf[id].spots).sort((a, b) => { const A = G.turfBounds(a), B = G.turfBounds(b); return Math.hypot((A.x0 + A.x1) / 2 - p.x, (A.z0 + A.z1) / 2 - p.z) - Math.hypot((B.x0 + B.x1) / 2 - p.x, (B.z0 + B.z1) / 2 - p.z); });
    const own = ids.filter(id => s.turf[id].own).length, wait = G.bosses();
    return '<div class="cft-pcard"><b>🏳️‍🌈 ' + own + ' blocks</b><span>' + G.fmt$(G.turfIncome()) + ' per hour · 🎨 ' + (s.bag.spray || 0) + ' spray cans · 🔥 cred ' + Math.floor(G.stat('cred')) + '</span><small>Tag all 4 crew posters in a block, then beat the boss.</small></div>' +
      (wait.length ? '<div class="cft-sec cft-bosses"><h4>⚔️ Waiting for you (' + wait.length + ')</h4>' + wait.map(b => '<div class="cft-li' + (b.ok ? '' : ' off') + '"><span>' + b.e + '</span><div><b>' + esc(b.n) + '</b><small>' + esc(b.block) + ' · ' + fmtDist(b.d) + ' · ' + CH_N[b.ch] + (b.ok ? '' : '<br>Talks to you from 🔥 ' + b.need + ' street cred: you have ' + Math.floor(G.stat('cred'))) + '</small></div><button type="button" class="cft-btn sm' + (b.ok ? ' primary' : '') + '" data-act="goboss" data-id="' + esc(b.id) + '">' + ((G.rt.pinGoal || {}).boss === b.id ? 'Following' : 'Go there') + '</button></div>').join('') + '</div><h4 class="cft-h4">All blocks</h4>' : '') +
      ids.slice(0, 25).map(id => { const t = s.turf[id], c = G.CREW[t.crew]; const n = t.tags.filter(Boolean).length;
        return '<div class="cft-li"><span>' + (t.own ? '🏳️‍🌈' : c.e) + '</span><div><b>' + esc(t.name) + '</b><small>' + (t.own ? 'Yours · +' + G.fmt$(15 + 10 * G.turfRing(id)) + '/h' + (t.rival != null ? ' · 🚨 rival tag!' : '') : esc(c.n) + ' · ' + n + '/4 tagged · needs 🔥' + G.turfNeed(id) + ' · ' + CH_N[c.ch]) + '</small></div></div>'; }).join('') +
      (ids.length ? '' : '<p class="muted">Walk around to discover blocks.</p>');
  };
  // Baby squad (cft-babies.js, 2026-12-18): every baby you had with a sweetheart; up to three walk with you
  function babySquad() {
    if (!G.babies) return '';
    const s = save(), list = G.babies.list(), walk = !!s.settings.follow.kids, on = list.filter(b => b.follow).length + (walk ? s.kids.length : 0), pt = s.partner && D.CAST[s.partner];
    // your own children with your partner come first (2026-12-30, the user: "i have one baby with me but it says 0")
    return '<div class="cft-sec"><h4>👶 Baby squad (' + on + ' with you)</h4>' + s.kids.map((k, i) => '<div class="cft-li"><span>' + (G.isBaby(i) ? '👶' : '🧒') + '</span><div><b>' + esc(k.name) + '</b><small>' + (pt ? 'With ' + esc(pt.n) + ' · ' : '') + (s.day - k.born) + ' days old · ' + (G.isBaby(i) ? 'in the stroller when ' + (pt ? esc(pt.n) : 'your partner') + ' comes along, else in the crib' : 'a toddler, on foot') + '</small></div>' +
        '<button type="button" class="cft-btn sm' + (walk ? ' primary' : '') + '" data-act="kidsfollow">' + (walk ? 'With you' : 'At home') + '</button></div>').join('') + (list.length ? list.map(b =>
      '<div class="cft-li"><span>👶</span><div><b>' + esc(b.name) + '</b><small>With ' + esc(b.fromName || 'a sweetheart') + ' · born day ' + b.born + ' · can\'t be hurt, bonks figments for you</small></div>' +
      '<button type="button" class="cft-btn sm' + (b.follow ? ' primary' : '') + '" data-act="babyfollow" data-id="' + b.id + '">' + (b.follow ? 'With you' : 'At home') + '</button></div>').join('')
      : s.kids.length ? '' : '<p class="muted small">' + (s.married ? 'No babies yet. Your family story goes on in the missions.' : 'No babies yet. A sweetheart whose love reaches ' + G.babies.LOVE_NEED + ' can have one with you (one each): talk to them (E).') + '</p>') + '</div>';
  }
  function offMarket(s) {   // married: one person, and something nice about it
    const c = D.CAST[s.partner], r = Math.round(s.rel[s.partner] || 0), l = D.MARRIED.market, with1 = s.settings.follow.partner;
    return '<div class="cft-sec"><h4>💍 Off the market</h4><div class="cft-li"><span>' + G.face(s.partner, c.e) + '</span><div><b>' + esc(c.n) + ' ' + '❤️'.repeat(Math.max(1, Math.round(r / 20))) + '</b><small>Your one and only · ' + (with1 ? 'walks with you' : 'waiting at home') + '</small>' + bar(r, 100, 'rel') + '</div></div><p>' + esc(l[(s.day || 0) % l.length]) + '</p><p class="muted small">Flirt with a stranger now and your ring takes half your health.</p></div>';
  }
  VIEWS.street = function () {
    if (!G.fun) return '<div class="cft-empty">👑<p>The street is still waking up.</p></div>';
    const s = save(), v = G.fun.summary(), w = v.weapon;
    const weapons = Object.keys(s.owned).filter(k => D.ITEMS[k] && D.ITEMS[k].weapon);
    const hearts = n => '❤️'.repeat(Math.max(1, Math.round(n / 20)));
    const hv = G.hero ? G.hero.summary() : null;
    const heroCard = hv ? '<div class="cft-pcard"><b>✨ ' + (hv.main ? 'MAIN CHARACTER MODE' : 'Swagger ' + hv.swag + '/100') + '</b><span>' + hv.fans + ' fans · ' + hv.gifts + ' gifts from admirers · ' + hv.compliments + ' compliments</span>' + (hv.main ? '' : bar(hv.swag, 100)) +
      '<small>🍩 Tom Hearton\'s freed: ' + hv.hearton + ' (+' + hv.energy + ' max energy) · 🛒 groceries freed: ' + hv.grocery + ' (+' + hv.hp + ' max health)<br>💥 ' + hv.smash + ' smashed · ' + hv.wrecks + ' wreck' + (hv.wrecks === 1 ? '' : 's') + ' · 🚗 ' + hv.borrowed + ' borrowed · 💨 ' + hv.perfect + ' perfect dodge' + (hv.perfect === 1 ? '' : 's') + '</small></div>' : '';
    return heroCard + '<div class="cft-pcard"><b>' + (v.king ? '👑 ' : '🧡 ') + esc(v.folkTitle) + '</b><span>' + v.hearts + ' street hearts' + (v.king ? ' · a tribute arrives every morning' : ' · crowned at ' + v.crownAt) + '</span>' +
      (v.king ? '' : bar(v.hearts, v.crownAt)) + '<small>Street folk sit on corners all over town (🧡 on the map). A coin, some food or a listening ear earns hearts.</small></div>' +
      (s.married && s.partner ? offMarket(s) : '<div class="cft-sec"><h4>💕 Sweethearts (' + v.crushes.length + ')' + (v.crushTitle ? ' · ' + esc(v.crushTitle) : '') + '</h4>' +
      (v.crushes.length ? v.crushes.map(c => '<div class="cft-li"><span>' + G.face(c.name, '💕') + '</span><div><b>' + esc(c.name) + ' ' + hearts(c.love) + '</b><small>' + c.dist + ' m away · ' + (c.seen > 1 ? 'misses you (' + c.seen + ' days)' : 'saw you ' + (c.seen ? 'yesterday' : 'today')) + '</small>' + bar(c.love, 100, 'rel') + '</div>' +
        '<button type="button" class="cft-btn sm" data-act="findcrush" data-id="' + c.id + '">🎯</button></div>').join('')
        : '<p class="muted">Nobody yet. Walk up to a stranger, press E and try a pick-up line. Charm and style help.</p>') + '</div>') +
      babySquad() +
      '<div class="cft-sec"><h4>👾 Monsters · ' + esc(v.monsterTitle || 'Not a bonker yet') + '</h4><div class="cft-li"><span>' + w.e + '</span><div><b>' + esc(w.n) + '</b><small>Bonk ' + w.dmg + ' · reach ' + w.reach + ' m' + (w.ranged ? ' · ranged' : '') + ' · press F</small></div></div>' +
      (weapons.length > 1 || (weapons.length === 1 && s.equip.weapon !== weapons[0]) ? '<div class="cft-chips">' + weapons.map(k => '<button type="button" class="cft-chipb ' + (s.equip.weapon === k ? 'on' : '') + '" data-act="weapon" data-id="' + k + '">' + D.ITEMS[k].e + ' ' + esc(D.ITEMS[k].n) + '</button>').join('') + '</div>' : '') +
      '<p class="muted small">' + (v.night ? '🌙 It\'s night: ' + v.monstersOut + ' out there right now.' : '☀️ They come out after 21:30. Bakeries, toy shops and joke shops sell things to bonk with.') + '</p></div>' +
      (v.grudges.length ? '<div class="cft-sec"><h4>💢 Shops that banned you</h4>' + v.grudges.map(g => '<div class="cft-li"><span>💢</span><div><b>' + esc(g.name) + '</b><small>' + g.days + ' more day' + (g.days > 1 ? 's' : '') + ', or go and say sorry</small></div></div>').join('') + '</div>' : '') +
      '<div class="cft-sec"><h4>Shenanigans so far</h4><div class="cft-grid2">' + [['👾 Monsters bonked', v.bonks], ['🤡 Pranks', v.pranks], ['🏃 Escapes', v.escapes], ['😘 Hearts won', v.flirts], ['💕 Dates', v.dates], ['🧡 Kind acts', v.helped],
        ['🍌 Banana slides', v.slides], ['🤸 Bounces', v.bounces], ['😂 Jokes told', v.jokes], ['🎪 Street events', v.events]].map(x => '<div class="cft-mini"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>').join('') + '</div></div>';
  };
  // ---- the chaos update (cft-chaos.js): aura, mayhem, the Dex, ranged weapons, flying
  // The Dex (2026-11-19, the user: "a bunch of things I can take pictures next to... is there a gallery? how am I completing
  // or collecting something?"): every creature you can snap, your photo of each, what's left and what it pays.
  VIEWS.dex = function () {
    if (!G.chaos) return '<div class="cft-empty">📸<p>The Dex is still loading.</p></div>';
    const v = G.chaos.summary(), pics = G.chaos.dexPics ? G.chaos.dexPics() : {}, RAR = { legendary: '👑 Legendary', rare: '💎 Rare', common: 'Common', neighbour: 'Neighbour' };
    const next = [[4, 'Okafor\'s mission at the library'], [6, '🏆 Brainrot Scholar'], [20, '🎓 the title "the Brainrot Professor"']].find(m => v.dexGot < m[0]);
    return '<div class="cft-pcard cft-dexhead"><b>📸 ' + v.dexGot + ' / ' + v.dexAll + ' creatures</b>' + bar(v.dexGot, v.dexAll, 'xp') +
      '<small>See an animal or a weird creature? Walk close and press <b>E</b> (the 📸 button) to snap it. Every <b>new</b> one pays cash + XP and its photo lands here and in your Album. ' +
      'Animals live all over town; the weird ones show as ❓ on the minimap (some fly, some only come out at night). A rainbow trail on the ground points to new ones.' + (next ? ' Next reward: <b>' + next[0] + ' snapped</b> = ' + esc(next[1]) + '.' : ' You snapped them all! 🎓') + '</small></div>' +
      '<div class="cft-dexg">' + v.dex.map(d => '<div class="cft-dexp ' + (d.got ? 'got ' : '') + d.rar + '" title="' + esc(d.got ? d.line || d.n : '???') + '">' +
        (d.got && pics[d.id] ? '<img alt="" src="' + pics[d.id] + '">' : '<span>' + (d.got ? d.e : '❓') + '</span>') +
        '<b>' + esc(d.got ? d.e + ' ' + d.n : '???') + '</b><small>' + esc(RAR[d.rar] || '') + (d.night ? ' · 🌙 night' : '') + (d.fly ? ' · flies' : '') + (d.got > 1 ? ' · ×' + d.got : '') + '</small></div>').join('') + '</div>';
  };
  // The figment book (cft-foes.js, 2026-12-25): who you know, what they can't stand, and the level the next one moves in
  VIEWS.foes = function () {
    if (!G.foes) return '<div class="cft-empty">👾<p>The figments are still waking up.</p></div>';
    const v = G.foes.view(), hex = n => '#' + n.toString(16).padStart(6, '0');
    return '<div class="cft-pcard cft-dexhead"><b>👾 ' + v.got + ' / ' + v.all + ' figments bonked</b>' + bar(v.got, v.all, 'xp') +
      '<small>' + (v.next ? 'The next kind moves in at <b>level ' + v.next + '</b> (you are level ' + v.level + '). ' : 'They have all moved in. Good luck. ') +
      'New ones come and introduce themselves. Once you know one, it also turns up in other sizes and colours, and every neighbourhood has its own crew each day.</small></div>' +
      '<div class="cft-dexg">' + v.kinds.map(d => '<div class="cft-dexp ' + (d.met ? 'got' : '') + (d.isNext ? ' next' : '') + '"><span>' + (d.met ? d.e : d.open ? '👀' : '🔒') + '</span><b>' + esc(d.met ? d.n : d.open ? 'Somebody new' : 'Level ' + d.lvl) + '</b><small>' +
        (d.met ? esc(d.weak) + (d.kills ? ' · ×' + d.kills : '') : d.open ? 'Looking for you' + (d.night ? ' at night' : '') : d.isNext ? 'Moves in next' : 'Not yet') + '</small></div>').join('') + '</div>' +
      '<div class="cft-sec"><h4>🎨 Colours</h4><p class="muted small">A colour means the same thing on every figment.</p><div class="cft-foel">' + v.tints.map(t => '<div class="' + (t.open ? '' : 'off') + '"><i style="background:' + (!t.open ? 'transparent' : t.id === 'disco' ? 'conic-gradient(#ff3b3b,#ffc21f,#35e06a,#38bdf8,#9b5cf6,#ff3b3b)' : hex(t.col)) + '"></i><b>' + (t.open ? esc(t.n) : 'Level ' + t.lvl) + '</b><small>' + (t.open ? esc(t.d) : 'Not yet') + '</small></div>').join('') + '</div></div>' +
      '<div class="cft-sec"><h4>📏 Sizes</h4><p class="muted small">' + v.bulks.map(b => b.open ? '<b>' + esc(b.n0) + '</b>' + (b.n ? ' (always ' + b.n + ')' : b.split ? ' (somebody is inside)' : b.note || '') : 'level ' + b.lvl).join(' · ') + '</p></div>';
  };
  VIEWS.chaos = function () {
    if (!G.chaos) return '<div class="cft-empty">🤪<p>The chaos is still loading.</p></div>';
    const v = G.chaos.summary(), s = save();
    const fly = v.fly === 'jet' ? '🫘 Bean jetpack: hold Space in the air (refills on the ground). Golden ⭕ sky hoops pay out.' : v.fly === 'glide' ? '🦇 Swoop Jacket: hold Space while falling, no stamina needed. Golden ⭕ sky hoops pay out.' : 'Nothing yet. Hardware stores sell the 🫘 Bean jetpack, clothes shops the 🦇 Swoop Jacket (back slot).';
    return '<div class="cft-pcard cft-aura"><b>😎 ' + v.aura.toLocaleString() + ' aura</b><span>Best mayhem: ' + (v.best ? v.best.toLocaleString() + ' pts (rank ' + esc(v.bestRank) + ')' : 'none yet') + '</span>' +
      '<small>Chain chaos without stopping (bonks, smashes, stunts, piñatas, launches, photos) and watch the meter at the top climb D → SSS. Stop for a few seconds and it cashes in. Getting pooped on by a seagull costs aura. Such is life.</small></div>' +
      '<div class="cft-sec"><h4>📸 The Dex · ' + v.dexGot + ' / ' + v.dexAll + '</h4><p class="muted small">Snap creatures with E when one is close. Your photos and what is left: 📱 Creatures.</p><button type="button" class="cft-btn sm" data-app="dex">Open the Dex</button></div>' +
      '<div class="cft-sec"><h4>🎯 Distance weapons</h4>' + (v.ranged.length ? '<div class="cft-chips">' + v.ranged.map(k => '<button type="button" class="cft-chipb ' + ((G.aim ? G.aim.gun() : s.equip.weapon) === k ? 'on' : '') + '" data-act="weapon" data-id="' + k + '">' + D.ITEMS[k].e + ' ' + esc(D.ITEMS[k].n) + ' ' + D.pathIcon(D.pathOf(D.ITEMS[k].weapon), true) + '</button>').join('') + '</div>' : '') +
      '<p class="muted small">' + (v.ranged.length ? 'Tap one to use it, or scroll to it. Hold the right button to aim, left click fires. Settings (L): which ones you carry.' : 'Shooters lie around town (🎯 on the map, under an orange beam). Toy shops 🎈, fast food 🥤🌭, gift shops 🎉💨, groceries 🍌, clothes 👕 and hardware stores 🥔🍄 sell them too.') +
      ' Figments throw things too: dodge right through it and it flies back at them. 🔁</p></div>' +
      '<div class="cft-sec"><h4>🛩️ Flying</h4><p class="muted small">' + fly + '</p></div>' +
      '<div class="cft-sec"><h4>Chaos so far</h4><div class="cft-grid2">' + v.stats.map(x => '<div class="cft-mini"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>').join('') + '</div></div>';
  };
  // ---- colour blocks (cft-color.js, 2026-11-21): 2 km squares that start grey and get their colour back layer by layer
  // the Villain Dex (cft-villains.js, 2027-01-01): who comes when you smash things
  VIEWS.vdex = () => (G.villains && G.payback ? G.villains.view(esc) : '<div class="cft-empty">🦹<p>The villains are still getting dressed.</p></div>');
  VIEWS.tower = () => (G.tower ? G.tower.view(esc) : '');   // what money is for (cft-tower.js, cft-parade.js)
  VIEWS.parade = () => (G.parade ? G.parade.view(esc) : '');
  // Takeovers: the villains with a story of their own (cft-story.js, 2026-12-25)
  VIEWS.story = () => (G.story ? G.story.view(esc) : '<div class="cft-empty">🎭<p>The villains are still getting dressed.</p></div>');
  VIEWS.colour = function () {
    if (!G.color) return '<div class="cft-empty">🎨<p>The colours are still loading.</p></div>';
    const v = G.color.summary(), h = v.here, T = v.T;
    const bar = (lv, col) => '<div class="cft-bar"><i style="width:' + Math.round(lv * 100) + '%;background:' + col + '"></i></div>';
    const COLS = ['#ff8a3d', '#6b4eff', '#20c997'];
    const of = i => Math.min(h.have[i], h.need[i]) + ' of ' + h.need[i], tot = (i, w) => (h.all[i] > h.need[i] ? ' (there are ' + h.all[i] + ' ' + w + ' here)' : '');
    const how = ['Secret stashes in the tight gaps between buildings: ' + of(0) + tot(0, 'stashes') + '. X rents Rex, who can smell them.',
      h.shopsOnly ? 'No stores to liberate in this block. Shops you walked into (E): ' + of(1) + '.' : 'Liberated stores (Tom Hearton\'s, groceries): ' + of(1) + tot(1, 'stores') + '.',
      (h.jobs ? 'Nobody\'s story is set here. Odd jobs done in this block: ' : 'Missions of this block: ') + of(2) + (h.jobs ? '' : tot(2, 'missions')) + '.'];
    const rows = v.LAYERS.map((L, i) => '<div class="cft-li"><span>' + L[1] + '</span><div><b>' + L[2] + ' · ' + Math.round(h.lv[i] * 100) + '%</b>' + bar(h.lv[i], COLS[i]) + '<small>' + how[i] + '</small></div></div>').join('');
    const far = d => (d == null ? '' : d > 950 ? ' · ' + (d / 1000).toFixed(1) + ' km' : ' · ' + Math.round(d / 10) * 10 + ' m');
    const city = G.blocks && G.blocks.on() ? '<div class="cft-sec"><h4>The city</h4>' + G.blocks.list().map(b => '<div class="cft-li"><span>' + b.e + '</span><div><b>' + (b.here ? '📍 ' : '') + esc(b.n) + (b.over ? ' 🌈' : '') + '</b><small>' + (b.open ? esc(b.who) + ' · ' + b.done + ' of ' + b.total + ' missions' : 'They will find you at home first') + (b.here ? ' · you are here' : (b.dir && b.dir !== 'here' ? ' · ' + b.dir : '') + (b.key ? far(b.d) : '')) + '</small></div>' + (b.open && !b.here && b.key ? '<button type="button" class="cft-btn sm" data-act="blockgo" data-id="' + b.id + '">🚇 Show me the way</button>' : '') + '</div>').join('') + '</div>' : '';
    const list = v.list.slice(0, 14).map(q => '<div class="cft-row"><span>' + (q.here ? '📍 ' : '') + (q.done ? '🌈 ' : '') + 'Block ' + q.bx + ', ' + q.bz + (q.here ? ' (you are here)' : ' · ' + q.dist + ' km') + '</span><b>' + Math.round(q.avg * 100) + '%</b></div>').join('');
    return '<div class="cft-pcard cft-aura"><b>🎨 ' + (h.done ? 'This block is restored 🌈' : Math.round(h.avg * 100) + '% colour in this block') + '</b><span>' + v.restored + ' block' + (v.restored === 1 ? '' : 's') + ' restored</span>' +
      '<small>The Static drained the colour out of the city. The map is cut into 2 km squares, and each has its own story. <i style="font-style:normal;font-weight:800;color:' + COLS[0] + '">Orange</i>: ' + Math.round(T.secretNeed * 100) + '% of its secret stashes. <i style="font-style:normal;font-weight:800;color:' + COLS[1] + '">Purple</i>: ' + Math.round(T.storeNeed * 100) + '% of its stores liberated. <i style="font-style:normal;font-weight:800;color:' + COLS[2] + '">Green</i>: ' + Math.round(T.missionNeed * 100) + '% of its missions.' + (v.on ? '' : ' (You see full colour here now.)') + '</small></div>' +
      '<div class="cft-sec"><h4>This block</h4>' + rows + '</div>' + city +
      '<div class="cft-sec"><h4>Blocks you have been to</h4>' + list + '</div>';
  };
  // ---- the stunt update (cft-stunt.js, 2026-11-19): ramps and rings of fire that pop up when you drive
  VIEWS.stunt = function () {
    if (!G.stunt) return '<div class="cft-empty">🏁<p>The stunts are still loading.</p></div>';
    const v = G.stunt.summary();
    return '<div class="cft-pcard cft-aura"><b>🏁 Best stunt: ' + (v.best.pts ? v.best.pts.toLocaleString() + ' pts' : 'none yet') + '</b><span>' + (v.best.pts ? esc(v.best.name) : 'Get in a car and find a ramp') + ' · best air ' + v.bestAir + ' s</span>' +
      '<small>' + (v.inCar ? v.near + ' stunt spots around you right now (🔥 and 🌋 on the map).' : 'Get in any car (your own, or borrow a parked one with E) and ramps 🛹, MEGA ramps 🌋 and rings of fire 🔥 pop up along the streets.') + '</small></div>' +
      '<div class="cft-sec"><h4>🕹️ How to do tricks</h4><p class="muted small">Drive over the blue arrows for a burst of speed, then off the ramp. In the air: tap <b>W / S</b> to flip, <b>A / D</b> to spin, <b>Space</b> for a barrel roll (on a phone: the stick and ⤒). Let go before you land and the car finds its wheels. Roof down = WIPEOUT.</p>' +
      '<p class="muted small"><b>Drift:</b> hold Space and steer (⤒ and the stick). Steer in or out to shape the corner; blue, orange, then pink sparks = a bigger burst when you let go. <b>Nitro:</b> Shift (stick all the way up). Drifts, tricks, close calls and smashing things refill it. <b>Hop:</b> Shift + Space going straight.</p>' +
      '<p class="muted small">➰ Loops: hit the arrows on the left lane and keep the gas down. 🌀 Corkscrews roll you. 🦘 Spring pads throw you up.</p>' +
      '<p class="muted small">Rings of fire hang where the arrows carry you. Land on the 🎯 for a bullseye. Mix tricks in one jump for a bigger multiplier, and do the next thing (jump, loop, drift, close call) within a few seconds to keep a streak going.</p></div>' +
      '<div class="cft-sec"><h4>Stunts so far</h4><div class="cft-grid2">' + v.stats.map(x => '<div class="cft-mini"><small>' + x[0] + '</small><b>' + x[1] + '</b></div>').join('') + '</div></div>';
  };
  // ---- build and destroy (cft-build.js + cft-wreck.js, 2026-12-24): materials, your rooftop base, the six ways a building goes
  VIEWS.build = function () {
    if (!G.build) return '<div class="cft-empty">🔨<p>The builders are still loading.</p></div>';
    const v = G.build.summary(), grid = l => '<div class="cft-grid2">' + l.map(x => '<div class="cft-mini"><small>' + esc(x[0]) + '</small><b>' + esc(String(x[1])) + '</b></div>').join('') + '</div>';
    return (v.base ? '<div class="cft-pcard cft-aura"><b>🏴 Your base: ' + v.base.n + ' of ' + v.base.max + ' pieces</b><span>Visitors leave about ' + G.fmt$(v.base.pay) + ' every morning. More décor, more visitors.</span><div class="cft-row"><button type="button" class="cft-btn primary" data-act="gobase">Go up to my base</button></div></div>'
      : '<div class="cft-pcard cft-aura"><b>🏴 No base yet</b><span>Get onto any roof, press C and plant the flag (last tab). What you build there stays for good.</span></div>') +
      '<div class="cft-sec"><h4>Materials</h4>' + grid(v.mats) + '<p class="muted small">Smash benches and trees for wood, bins, lamps and cars for metal, buildings for brick, and figments for goo. You can carry ' + v.max + ' of each.</p></div>' +
      '<div class="cft-sec"><h4>How to build</h4><p class="muted small"><b>C</b> (🔨 on a phone) starts and stops. Look where you want it and click. <b>Right click</b> takes a piece back, the <b>wheel</b> or <b>1-9</b> chooses, <b>T</b> changes tab, <b>R</b> turns. Street pieces last three minutes.</p></div>' +
      '<div class="cft-sec"><h4>How to knock things down</h4><p class="muted small">Bonk a wall until it cracks through, drive into it, stomp on the roof, throw a piece at it, or let a MEGA figment walk through it. Everything puts itself back within a minute, more or less.</p>' + grid(v.ways) + '</div>' +
      '<div class="cft-sec"><h4>So far</h4>' + grid(v.stats) + '</div>';
  };
  // ---- the campaign (cft-camp.js, 2026-11-18): the crazy list, missions on the map, secrets, ammo and powers, mega figments
  VIEWS.camp = function () {
    if (!G.camp) return '<div class="cft-empty">🌀<p>The campaign is still loading.</p></div>';
    const v = G.camp.summary(), lf = G.life && G.life.on() ? G.life.summary() : null;
    const mood = v.tier === 0 ? 'calm' : v.tier < 5 ? 'a bit weird' : v.tier < 10 ? 'properly weird' : v.tier < v.wild.length ? 'absolutely unhinged' : 'FULLY UNHINGED';
    const head = v.intro !== 'done' ? '<div class="cft-pcard cft-aura"><b>🌀 The opening: ' + Math.floor(v.left / 60) + ':' + String(v.left % 60).padStart(2, '0') + ' left</b><span>You can\'t die. Everything is chasing you. Survive, then go home.</span></div>'
      : '<div class="cft-pcard"><b>🌀 The city is ' + mood + '</b><span>' + Math.min(v.tier, v.wild.length) + ' of ' + v.wild.length + ' crazy things switched on · up to ' + v.cap + ' missions on the map at once</span>' +
        '<small>Every mission you finish switches on the next crazy thing below. The map never shows more than ' + v.cap + ' missions, so you always know what to do next.</small></div>';
    const needs = lf && ('<div class="cft-pcard cft-lifepage">' + G.life.pyramid(lf.healed ? 0 : lf.stage, lf.healed ? 7 : lf.stage) + '<button type="button" class="cft-btn sm" data-act="lifetour">▶ Let Max explain it</button><b>' + (lf.healed ? '🌅 The volume, down' : lf.S.e + ' ' + esc(lf.S.n)) + '</b><span>' + esc(lf.healed ? 'It is quiet. You did that, and you didn\'t do it alone.' : lf.S.need) + '</span></div>' +
      (lf.call ? '<button type="button" class="cft-btn primary" data-act="lifecall">📞 A bad day: call ' + esc(lf.call) + '</button>' : lf.eased ? '<p class="muted small">📞 You called somebody. It is quieter for a while.</p>' : '') +
      (lf.healed ? '<button type="button" class="cft-btn sm" data-act="lifeloud">' + (lf.loud ? '🌅 Turn the volume back down' : '🔊 Let the figments back in (for the fights)') + '</button>' :
        '<div class="cft-sec"><h4>What it takes · ' + lf.done + ' of ' + lf.total + '</h4>' + lf.missions.map(m => '<div class="cft-li ' + (m.done ? '' : m.now ? '' : 'locked') + '"><span>' + (m.done ? '✅' : m.now ? '👉' : '⚪') + '</span><div><b>' + esc(m.t) + '</b></div></div>').join('') + '</div>') +
      (Object.keys(lf.told).length ? '<div class="cft-sec"><h4>What you remember</h4>' + lf.stages.filter(q => lf.told[q.id]).map(q => '<details class="cft-li cft-mem"><summary>' + q.e + ' ' + esc(q.end[0]) + '</summary>' + q.end.slice(1).map(t => '<p>' + esc(t) + '</p>').join('') + '</details>').join('') + '</div>' : '') +
      (lf.wild.length ? '<div class="cft-sec"><h4>Out there right now</h4><div class="cft-chips">' + lf.wild.map(w => '<span class="cft-chipb" title="' + esc(w.d) + '">' + w.e + ' ' + esc(w.n) + '</span>').join('') + '</div></div>' : ''));
    return (needs && v.intro === 'done' ? needs : head + '<div class="cft-sec"><h4>🤪 The crazy list</h4>' + v.wild.map(w => '<div class="cft-li ' + (w.on ? '' : 'locked') + '"><span>' + (w.on ? w.e : w.next ? '⏭️' : '🔒') + '</span><div><b>' + esc(w.n) + (w.next ? ' · after your next mission' : '') + '</b><small>' + esc(w.on || w.next ? w.d : '???') + '</small></div></div>').join('') + '</div>') +
      '<div class="cft-sec"><h4>🎒 Ammo and powers</h4><div class="cft-grid2">' +
      '<div class="cft-mini"><small>🎯 Ammo (distance weapons)</small><b>' + v.ammo + ' / ' + v.max.ammo + '</b></div><div class="cft-mini"><small>🔮 Elemental tokens</small><b>' + v.elem + ' / ' + v.max.elem + '</b></div>' +
      '<div class="cft-mini"><small>🧯 Extinguisher</small><b>' + v.foam + '%</b></div></div>' +
      '<p class="muted small">Ammo crates 🎯 sit around town (orange beams): run for them. Elemental tokens 🔮 float about and pay for any element (💧 ❄️ 🔥 🌩️ 🪨 👻); hydrants give some (E). Extinguishers 🧯 turn up near fires. Wet figments take double from lightning and freeze solid.</p></div>' +
      '<div class="cft-sec"><h4>Your story so far</h4><div class="cft-grid2">' +
      '<div class="cft-mini"><small>🔍 Secrets found</small><b>' + v.secrets + '</b></div><div class="cft-mini"><small>🦖 MEGA figments beaten</small><b>' + v.megas + '</b></div>' +
      '<div class="cft-mini"><small>🔥 Fires put out</small><b>' + v.fires + '</b></div><div class="cft-mini"><small>🦘 Best bounce chain</small><b>' + (save().counters.bestchain || 0) + '</b></div></div>' +
      '<p class="muted small">Secrets hide in the tight gaps between buildings: alleys you can barely fit into. Squeeze in and look for a ✨. Walls can be wall-jumped and roofs walked on.</p></div>';
  };
  // ---- the long game (cft-rpg.js): Character, Reputation, Achievements
  const lootRow = (v, it, btns, label) => '<div class="cft-li cft-loot q' + it.q + '"><span>' + it.e + '</span><div><b>' + esc(it.n) + (it.fresh ? ' <i class="cft-new">new</i>' : '') + '</b><small>' + (label || (it.slot && it.slot !== 'charm' ? v.slotNames[it.slot] : 'Charm')) + ' · ' +
    v.quality[it.q].n + ' · item level ' + it.il + ' · ' + esc(v.statLine(it)) + '</small></div>' + (btns || '') + '</div>';
  VIEWS.hero = function () {
    if (!G.rpg) return '<div class="cft-empty">🧙<p>Still loading.</p></div>';
    const v = G.rpg.view(), s = save();
    let h = '<div class="cft-pcard"><b>🧙 ' + esc(s.name) + (v.title ? ', ' + esc(v.title) : '') + '</b><span>Level ' + v.level + ' · 🏆 ' + v.achPoints + ' achievement points' +
      (v.rested ? ' · 💤 rested for ' + v.rested + ' XP' : '') + '</span>' +
      (v.titles.length ? '<div class="cft-chips"><button type="button" class="cft-chipb ' + (v.title ? '' : 'on') + '" data-act="title" data-id="">No title</button>' +
        v.titles.map(t => '<button type="button" class="cft-chipb ' + (v.title === t ? 'on' : '') + '" data-act="title" data-id="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>'
        : '<small>Titles come from achievements and Exalted factions.</small>') + '</div>';
    if (v.pending) h += '<div class="cft-sec"><div class="cft-li"><span>🎁</span><div><b>' + v.pending + ' mission reward' + (v.pending > 1 ? 's' : '') + ' to choose</b><small>Pick one of three charms for each</small></div><button type="button" class="cft-btn sm primary" data-act="claim">Choose</button></div></div>';
    const ups = v.bag.filter(it => v.upgrade(it)).length;
    h += '<div class="cft-sec"><h4>🛡️ Gear · ❤️ ' + (G.fun ? Math.ceil(G.fun.hp()) + '/' + G.fun.maxHp() : '') + ' health · armour ' + v.armor + '</h4><div class="cft-li"><span>👕</span><div><b>' + v.worn.filter(w => w.it).length + ' loot pieces worn · ' + v.bag.length + ' spare</b>' +
      '<small>' + (ups ? '▲ ' + ups + ' possible upgrade' + (ups > 1 ? 's' : '') + '. ' : '') + 'Swap gear and charms in the Wardrobe: your character with a slot for each thing.</small></div><button type="button" class="cft-btn sm primary" data-act="wardrobe" data-id="">Open</button></div></div>';
    if (G.super) h += G.super.view(esc);
    h += '<div class="cft-sec"><h4>🌳 Talents · ' + v.points + ' point' + (v.points === 1 ? '' : 's') + ' to spend</h4><p class="muted small">A point every level. Each branch starts with new moves; three points in it open the next tier, and the fifth tier is its big one.</p>';
    for (const br of v.branches) {
      h += '<div class="cft-branch"><b class="cft-branch-h">' + br.b.e + ' ' + br.b.n + ' <small>' + br.spent + ' · ' + esc(br.b.blurb) + '</small></b>' + br.talents.map(x =>
        '<button type="button" class="cft-tal' + (x.rank ? ' got' : '') + (x.can ? ' can' : '') + (x.open ? '' : ' locked') + '" data-act="talent" data-id="' + x.t.id + '"><span>' + (x.open ? x.t.e : '🔒') + '</span><b>' + esc(x.t.n) +
        (x.t.act ? ' <i>New move</i>' : '') + '</b><em>' + x.rank + '/' + x.t.max + '</em><small>' + (x.open ? esc(x.text) : 'Tier ' + x.t.tier + ': spend ' + ((x.t.tier - 1) * 3) + ' points in ' + br.b.n + ' first') + '</small></button>').join('') + '</div>';
    }
    h += '<div class="cft-row"><span class="muted small">' + v.spent + ' points spent</span>' + (v.spent ? '<button type="button" class="cft-btn sm ghost" data-act="respec">Reset talents ' + (v.respecCost ? G.fmt$(v.respecCost) : '(free the first time)') + '</button>' : '') + '</div></div>';
    for (const it of s.rpg.loot) it.fresh = 0;
    return h;
  };
  VIEWS.rep = function () {
    if (!G.rpg) return '';
    const v = G.rpg.view();
    return '<p class="muted small">Five groups in the neighbourhood notice what you do. Every tier brings a reward; Exalted brings a title and a Legendary charm.</p>' +
      v.factions.map(x => '<div class="cft-li cft-rep t' + x.t + '"><span>' + x.f.e + '</span><div><b>' + esc(x.f.n) + ' · <em>' + x.tier + '</em></b><small>' + esc(x.f.d) + '</small>' +
        bar(x.v - x.from, Math.max(1, x.to - x.from), 'rel') + '<small>' + (x.next ? (x.v - x.from) + ' / ' + (x.to - x.from) + ' to ' + x.next + ': ' + esc(x.reward.d) : 'Exalted. You are their favourite person.') + '</small></div></div>').join('');
  };
  VIEWS.ach = function () {
    if (!G.rpg) return '';
    const v = G.rpg.view(), cats = [...new Set(v.ach.map(x => x.a.cat))], got = v.ach.filter(x => x.done).length;
    return '<div class="cft-pcard"><b>🏆 ' + v.achPoints + ' points</b><span>' + got + ' of ' + v.ach.length + ' achievements · ' + v.streets + ' streets and ' + v.blocks + ' blocks discovered</span></div>' +
      cats.map(c => '<div class="cft-sec"><h4>' + esc(c) + '</h4>' + v.ach.filter(x => x.a.cat === c).map(x => '<div class="cft-li cft-ach' + (x.done ? ' got' : '') + '"><span>' + (x.done ? x.a.e : '🔒') + '</span><div><b>' + esc(x.a.n) +
        ' <em>' + x.a.pts + '</em></b><small>' + esc(x.a.d) + (x.a.title ? ' · title: ' + esc(x.a.title) : '') + (x.done ? ' · day ' + x.done : '') + '</small>' + (x.done ? '' : bar(x.v, x.a.c, 'st')) + '</div></div>').join('') + '</div>').join('');
  };
  VIEWS.album = function () {
    const s = save();
    const dupes = Object.keys(s.stickers).reduce((a, k) => a + Math.max(0, s.stickers[k] - 1), 0);
    const have = Object.keys(s.stickers).filter(k => s.stickers[k] > 0).length;
    return '<div class="cft-pcard"><b>🎴 ' + have + ' / ' + G.STICKERS.length + ' stickers</b><span>' + dupes + ' duplicates · 5 duplicates = 1 sticker of your choice</span>' + (dupes >= 5 ? '<button type="button" class="cft-btn sm primary" data-act="swap">🔄 Swap 5 duplicates</button>' : '') + '</div>' +
      D.STICKER_SETS.map(set => { const done = G.setDone(set.id); return '<div class="cft-set ' + (done ? 'done' : '') + '"><div class="cft-set-h"><b>' + esc(set.n) + '</b><small>' + (done ? '✅ ' : '🎁 ') + esc(set.bonusText) + '</small></div><div class="cft-stickers">' +
        set.items.map(([id, e, n]) => '<div class="cft-sticker ' + (s.stickers[id] > 0 ? 'got' : '') + '" title="' + esc(n) + '"><span>' + (s.stickers[id] > 0 ? e : '?') + '</span>' + (s.stickers[id] > 1 ? '<i>×' + s.stickers[id] + '</i>' : '') + '</div>').join('') + '</div></div>'; }).join('');
  };
  VIEWS.diary = function () {
    const s = save();
    return '<div class="cft-sec">' + (s.log.length ? s.log.map(l => '<div class="cft-li"><span>' + esc(l.e) + '</span><div><b>' + esc(l.t) + '</b><small>Day ' + l.d + ' · ' + String(l.h).padStart(2, '0') + ':00</small></div></div>').join('') : '<p class="muted">Your story starts now.</p>') + '</div>';
  };
  // the message log, newest first; what came since you last looked is marked
  let msgTab = 'main', msgNew = 0;
  const MSG_TABS = [['main', 'All'], ['talk', 'Talks'], ['note', 'Notices'], ['street', 'Street and small things']];
  VIEWS.msgs = function () {
    const all = U.log.list(), fits = (l, k) => k === 'main' ? l.kind !== 'street' : l.kind === k, list = all.filter(l => fits(l, msgTab)).reverse();
    if (U.log.seen() < (all.length ? all[all.length - 1].i : 0)) { msgNew = U.log.seen(); U.log.look(); }
    let day = null;
    return '<div class="cft-chips cft-msgtabs">' + MSG_TABS.map(q => '<button type="button" class="cft-chipb ' + (msgTab === q[0] ? 'on' : '') + '" aria-pressed="' + (msgTab === q[0]) + '" data-act="msgtab" data-id="' + q[0] + '">' + q[1] + '</button>').join('') + '</div>' +
      '<div class="cft-sec cft-msgs">' + (list.length ? list.map(l => {
        const head = l.d !== day ? '<h4>Day ' + (+l.d || 1) + '</h4>' : ''; day = l.d;
        return head + '<div class="cft-li' + (l.i > msgNew ? ' fresh' : '') + '"><span>' + (l.k ? G.face(l.k, l.e || '💬') : esc(l.e || '💬')) + '</span><div>' + (l.who && l.who !== l.text ? '<b>' + esc(U.touchWords(l.who)) + '</b>' : '') +
          '<p>' + esc(U.touchWords(l.text)) + (l.x > 1 ? ' <em>×' + (+l.x) + '</em>' : '') + '</p><small>' + fmtClock(+l.h || 0) + (l.i > msgNew ? ' · new' : '') + '</small></div></div>';
      }).join('') : '<p class="muted">' + (msgTab === 'street' ? 'Nobody has said anything near you yet.' : 'Nothing yet. Whatever people and the game tell you is kept here.') + '</p>') + '</div>';
  };
  // what the scroll wheel shows (the user, 2026-12-26: "in settings you can select which distance weapons you want to equip, that way we
  // can control distance weapon overwhelm. same goes for powers"): one tap = carried or left at home (cft-aim A.carry)
  function loadout() {
    if (!G.aim || !G.aim.everything) return '';
    const t = shell.classList.contains('touch');
    const row = (sec, name, none) => { const l = G.aim.everything(sec), n = l.filter(x => !x.off).length;
      return '<div class="cft-load"><div class="cft-row"><span>' + name + ' <b>' + n + ' of ' + l.length + '</b></span>' + (l.length > 1 ? '<span class="cft-chips"><button type="button" class="cft-chipb" data-act="carryall" data-id="' + sec + ':1">All</button><button type="button" class="cft-chipb" data-act="carryall" data-id="' + sec + ':0">None</button></span>' : '') + '</div>' +
        (l.length ? '<div class="cft-chips">' + l.map(x => '<button type="button" class="cft-chipb ' + (x.off ? '' : 'on') + '" aria-pressed="' + !x.off + '" data-act="carry" data-id="' + esc(x.id) + '">' + x.e + ' ' + esc(x.n) + (x.path ? ' ' + D.pathIcon(x.path, true) : '') + '</button>').join('') + '</div>' : '<p class="muted small">' + none + '</p>') + '</div>'; };
    return '<div class="cft-sec" data-loadout><h4>🎒 ' + (t ? 'What ⇄ shows' : 'What the scroll wheel shows (L)') + '</h4><p class="muted small">Purple comes along, the rest stays at home. ' + (t ? '' : 'Your close weapon is on the wheel: hold the middle mouse button or 1.') + '</p>' +
      row('gun', '🎯 Distance weapons', 'None yet: they lie around town (🎯 on the map), and toy, gift and hardware shops sell them.') + row('elem', '🔮 Elements', '') + row('tool', '🌀 Powers', 'None yet: beat a MEGA figment and it drops one.') + '</div>';
  }
  U.settings = id => { room = ROOMS.some(q => q[0] === id) ? id : 'play'; U.phone('settings'); };
  U.loadout = () => { U.settings('gear'); requestAnimationFrame(() => { const el = shell.querySelector('[data-loadout]'); if (el) el.scrollIntoView({ block: 'start' }); }); };
  VIEWS.learn = () => (G.learn ? G.learn.view(esc) : '');   // lessons instead of music (cft-learn.js)
  // Settings (2027-01-01, the user: "settings panel is now convoluted, rethink it to get categories going"): six rooms, one open at a
  // time. Everything is in the page, only the open one shows. A new setting goes into the room where you would look for it.
  const ROOMS = [['play', '🎮', 'Playing'], ['look', '✨', 'Picture'], ['sound', '🔊', 'Sound'], ['gear', '🎒', 'Gear'], ['you', '🧑', 'You'], ['about', '📄', 'About']];
  let room = 'play';
  const pill = (act, list, on) => '<div class="cft-chips">' + list.map(q => '<button type="button" class="cft-chipb ' + (on === q[0] ? 'on' : '') + '" aria-pressed="' + (on === q[0]) + '" data-act="' + act + '" data-id="' + q[0] + '">' + q[1] + '</button>').join('') + '</div>';
  VIEWS.settings = function () {
    const s = save(), st = s.settings, big = !(innerWidth <= 1000 || innerHeight <= 560), rig = st.swing === 'web' ? 'web' : 'hook';
    const box = (k, text, on, note) => '<label class="cft-check cft-sw2"><span>' + text + (note ? '<small>' + note + '</small>' : '') + '</span><input type="checkbox" role="switch" data-set="' + k + '" ' + (on ? 'checked' : '') + '></label>';
    const vol = (k, text, set, on) => { const v = Math.round(window.CFTVolume.get(k) * 100); return '<div class="cft-vol"><label><span>' + text + '</span><input type="range" min="0" max="100" step="5" data-vol="' + k + '" value="' + v + '"><output>' + v + '%</output></label>' + (set ? '<input type="checkbox" role="switch" aria-label="' + text + ' on or off" data-set="' + set + '" ' + (on ? 'checked' : '') + '>' : '') + '</div>'; };
    const rigs = [['hook', '🪝', 'Grappling hook', 'Pulls you straight to where you look. Best with short buildings, like most of Montréal.'], ['web', '🕸️', 'Web', 'You hang from it and swing. More fun between tall buildings, like downtown.']];
    const P = {
      play: '<div class="cft-sec"><h4>Getting around (' + (thumbs() ? 'the ' + (rig === 'web' ? '🕸️' : '🪝') + ' button' : 'hold R') + ')</h4><div class="cft-rigs" role="group" aria-label="Hook or web">' + rigs.map(q => '<button type="button" class="cft-rig" aria-pressed="' + (rig === q[0]) + '" data-act="rig" data-id="' + q[0] + '"><i aria-hidden="true">' + q[1] + '</i><b>' + q[2] + '</b><span>' + q[3] + '</span></button>').join('') + '</div></div>' +
        '<div class="cft-sec"><h4>While you play</h4>' + box('reach', 'Show how far I reach', st.reach !== false, 'A gold arc on the ground') + box('cine', 'Mission scenes', st.cine !== false, 'Off: a talk box instead of a film') + box('colour', 'Colour comes back block by block', st.colour !== false, 'Off: full colour everywhere') +
        '<div class="cft-row"><span>Compliments</span>' + pill('hype', [['max', 'Max'], ['some', 'Some'], ['off', 'Off']], st.hype || 'max') + '</div></div><button type="button" class="cft-btn" data-act="help">🎮 All the keys</button>',
      look: '<div class="cft-sec"><h4>Graphics</h4><div class="cft-chips">' + GFX_NAMES.map(q => '<button type="button" class="cft-chipb ' + (G.gfxOf().preset === q[0] ? 'on' : '') + '" data-act="quality" data-id="' + q[0] + '">' + q[1] + ' ' + q[2] + '</button>').join('') + '</div><p class="muted small">Auto steps down by itself when the game slows. Smooth suits a laptop without a graphics card.</p><button type="button" class="cft-btn primary" data-act="gfxmore">✨ Every effect, next to the game</button></div>' +
        '<div class="cft-sec"><h4>On the screen</h4><div class="cft-row"><span>Streets</span>' + pill('wet', [['auto', 'Weather'], ['wet', 'Wet'], ['dry', 'Dry']], st.wet || 'auto') + '</div>' + (big ? '<div class="cft-row"><span>Buttons and text</span>' + pill('uisize', Object.keys(UI_SIZES).map(q => [q, UI_NAMES[q]]), st.uiSize || 'm') + '</div>' : '') +
        '<div class="cft-row"><span>Map' + (thumbs() ? '' : ' (N)') + '</span>' + pill('mapsize', MAP_SIZES.map(q => [q, MAP_NAMES[q]]), st.mapSize || 'm') + '</div></div>',
      sound: '<div class="cft-sec" data-sound><h4>How loud</h4>' + vol('music', '🎵 Music', 'music', st.music !== false) + vol('sfx', '💥 Effects', 'sound', st.sound) + vol('speech', '💬 Speech', 'voice', st.voice !== false) + vol('film', '🎬 Cinema') + '<p class="muted small">The sliders are kept on this device, not in your save.</p></div>' +
        '<div class="cft-sec"><h4>Who you hear</h4>' + box('street', 'People on the street', st.street !== false) + box('city', 'The city', st.city !== false, 'Traffic, birds, rain, bells') + box('announcer', 'The announcer', st.announcer !== false, 'Cheers when you do something great') + box('jokes', 'Jokes from above', st.jokes !== false, 'While you collect things') + '</div>',
      gear: loadout() || '<p class="muted">Still loading.</p>',
      you: '<div class="cft-sec"><h4>Who you are</h4><div class="cft-row"><span>Name: <b>' + esc(s.name) + '</b></span><button type="button" class="cft-btn sm" data-act="rename">Change</button></div><div class="cft-row"><span>Skin, hair, style, glasses</span><button type="button" class="cft-btn sm primary" data-act="look">🪞 Change</button></div>' +
        (s.pref ? '<div class="cft-row"><span>Looking for: <b>' + (s.pref === 'bf' ? 'a boyfriend' : 'a girlfriend') + '</b></span><button type="button" class="cft-btn sm" data-act="pref">Switch</button></div>' : '') + '</div>' +
        '<div class="cft-sec"><h4>Where you live</h4><p class="muted small">Your world is built around ' + esc(s.home.short || s.home.label) + '. To live somewhere else, start a new life.</p><button type="button" class="cft-btn danger" data-act="reset">Start a new life…</button></div>',
      about: CREDITS,
    };
    return '<div class="cft-rooms" role="tablist" aria-label="Settings">' + ROOMS.map(q => '<button type="button" role="tab" id="cft-room-' + q[0] + '" aria-selected="' + (room === q[0]) + '" data-act="room" data-id="' + q[0] + '"><i aria-hidden="true">' + q[1] + '</i>' + q[2] + '</button>').join('') + '</div>' +
      ROOMS.map(q => '<div role="tabpanel" aria-labelledby="cft-room-' + q[0] + '" data-room="' + q[0] + '"' + (room === q[0] ? '' : ' hidden') + '>' + P[q[0]] + '</div>').join('');
  };
  const CREDITS = '<div class="cft-sec"><p class="muted small">Map data © OpenStreetMap contributors · tiles by OpenFreeMap / OpenMapTiles · hills © <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">Mapterhorn</a> (open elevation data, shown 1.5× taller)</p><p class="muted small">Rex\'s voice, from Wikimedia Commons, edited: “Barking of a dog 2” by Amada44 (<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>)</p><p class="muted small">Whoopee cushion sounds, from Wikimedia Commons, edited: “Flatulence” by JohnSumisu (<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>), “Flatulences 03°2° JJZh” by Prononcateur and “Flatulence d\'Aimée” by PlatypussyPatrick (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>)</p><p class="muted small">City sounds, edited: car and bus horns by Work With Sounds / Technical Museum of Slovenia and breaking glass and metal by Gravity Sound (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>), a metro train by Litlok (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>), and public domain recordings from Wikimedia Commons</p><p class="muted small">Quiz questions: many from the <a href="https://opentdb.com" target="_blank" rel="noopener">Open Trivia Database</a>, selected and sorted (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>)</p><p class="muted small">People: MakeHuman bodies; some of their clothes and hair by Elvaerwyn, Mindfront and punkduck, recoloured (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)</p></div>';

  async function onPhoneClick(e) {
    const app = e.target.closest('[data-app]');
    if (app) { if (app.dataset.app === 'wardrobe') { phoneOv.close(); U.wardrobe(); } else render(app.dataset.app); return; }
    const fol = e.target.closest('[data-follow]');
    if (fol) { save().settings.follow[fol.dataset.follow] = fol.checked; G.refreshFollowers(); G.dirty(); return; }
    const lon = e.target.closest('[data-lon]');
    if (lon) { G.learn.act('on:' + (lon.checked ? 1 : 0)); U.refreshPhone(); return; }
    const set = e.target.closest('[data-set]');
    if (set) {
      save().settings[set.dataset.set] = set.checked; G.dirty();
      if (set.dataset.set === 'music') G.music();
      if (set.dataset.set === 'colour' && G.color) G.color.apply('snap');
      if (set.dataset.set === 'allApps') U.refreshPhone();
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const s = save(), id = b.dataset.id, act = b.dataset.act;
    switch (act) {
      case 'learn': G.learn.act(b.dataset.v); U.refreshPhone(); break;
      case 'super': G.super.act(b.dataset.v); U.refreshPhone(); break;
      case 'tower': case 'parade': { const part = G[b.dataset.act]; if (part && part.act(b.dataset.v) === true) phoneOv.close(); else U.refreshPhone(); break; }
      case 'villain': { const r = G.villains.act(b.dataset.v); if (r === true) { phoneOv.close(); break; } U.refreshPhone(); if (r === 'top') phoneOv.el.querySelector('[data-pbody]').scrollTop = 0; break; }
      case 'story': if (G.story.act(b.dataset.v)) phoneOv.close(); else U.refreshPhone(); break;
      case 'gobase': phoneOv.close(); if (G.build) G.build.goBase(); break;
      case 'track': G.track(id); U.refreshPhone(); break;
      case 'kidsfollow': s.settings.follow.kids = !s.settings.follow.kids; G.dirty(); if (G.refreshFollowers) G.refreshFollowers(); U.refreshPhone(); break;
      case 'babyfollow': if (G.babies) { G.babies.toggle(id); U.refreshPhone(); } break;
      case 'mapsize': U.mapSize(id); U.refreshPhone(); break;
      case 'abandon': if (await U.confirm('Drop "' + G.getM(id).title + '"? You can pick it up again later.', 'Drop it')) { G.abandon(id); U.refreshPhone(); } break;
      case 'blockgo': phoneOv.close(); if (G.blocks) G.blocks.lead(id); break;
      case 'goto': { const m = G.getM(id), sp = G.giverSpot(m); s.track = null; phoneOv.close(); U.toast('🎯 ' + D.CAST[m.giver].n + ' is at ' + (sp ? sp.name : 'their spot') + '. Follow the arrow!'); G.rt.pinGoal = sp; break; }
      case 'job': G.takeJob(+id); phoneOv.close(); U.toast('💼 Job taken. Follow the arrow!'); break;
      case 'zin': mapScale = Math.min(3, mapScale * 1.5); drawBigMap(); break;
      case 'zout': mapScale = Math.max(0.12, mapScale / 1.5); drawBigMap(); break;
      case 'eat': { const it = D.ITEMS[id]; G.giveItem(id, -1); G.addEnergy((it.energy || 0) * G.foodMul()); if (it.happy) G.addHappy(it.happy); if (it.give) G.giveItem(it.give, 1); U.feed(it.e, 'Yum!'); U.refreshPhone(); break; }
      case 'ride': G.setRide(id || null); U.refreshPhone(); break;
      case 'wardrobe': phoneOv.close(); U.wardrobe(id || null); break;
      case 'gift': await G.giveGift(id); U.refreshPhone(); break;
      case 'hang': s.settings.follow.friend = s.settings.follow.friend === id ? null : id; G.refreshFollowers(); U.refreshPhone(); G.dirty(); break;
      case 'move': phoneOv.close(); await G.moveHome(+id); break;
      case 'claimhome': phoneOv.close(); await G.claimHome(+id); break;
      case 'gohome': { const h = G.goHome(id); phoneOv.close(); if (h) U.toast('🏠 To ' + h.label + '. Follow the arrow!'); break; }
      case 'taxihome': phoneOv.close(); await G.taxiHome(id); break;
      case 'livehome': G.liveAt(id); U.refreshPhone(); break;
      case 'leavehome': await G.giveUpHome(id); U.refreshPhone(); break;
      case 'buybiz': phoneOv.close(); await G.buyBiz(id); break;
      case 'upgrade': G.upgradeBiz(id); U.refreshPhone(); break;
      case 'mgr': G.hireManager(id); U.refreshPhone(); break;
      case 'goboss': { const b = G.goBoss(id); if (b) { phoneOv.close(); U.toast('⚔️ ' + b.n + ' waits in ' + b.block + '. Follow the arrow!'); } break; }
      case 'findbiz': { const q = s.biz[id]; G.rt.pinGoal = { lat: q.lat, lon: q.lon, name: q.name }; s.track = null; phoneOv.close(); break; }
      case 'findcrush': { const q = s.fun.crushes.find(c => c.id === id); if (q) { G.rt.pinGoal = { lat: q.lat, lon: q.lon, name: q.name }; s.track = null; phoneOv.close(); U.toast('💕 ' + q.name + ' is waiting. Follow the arrow!'); } break; }
      case 'talent': if (G.rpg.learn(id)) U.refreshPhone(); else U.toast(G.rpg.points() ? 'That tier is still locked: spend points lower in the branch.' : 'No points left. You get one every level.'); break;
      case 'respec': if (await U.confirm('Reset all your talents and get the points back?', 'Reset')) { G.rpg.respec(); U.refreshPhone(); } break;
      case 'equipc': G.rpg.equip(id); U.refreshPhone(); break;
      case 'unequipc': G.rpg.unequip(id); U.refreshPhone(); break;
      case 'sellc': G.rpg.sell(id); U.refreshPhone(); break;
      case 'selljunk': G.rpg.sellJunk(); U.refreshPhone(); break;
      case 'lifetour': phoneOv.close(); if (!(await G.life.tour('tour'))) U.feed('🎬', 'Turn on Mission scenes in Settings first'); break;
      case 'lifecall': phoneOv.close(); G.life.call(); break;
      case 'lifeloud': U.toast(G.life.toggleLoud() ? '🔊 The Static is back. You know the way out now.' : '🌅 Quiet again.'); U.refreshPhone(); break;
      case 'title': G.rpg.setTitle(id || null); U.refreshPhone(); break;
      case 'claim': await G.rpg.claim(); U.refreshPhone(); break;
      case 'weapon': if (G.aim && G.aim.isShooter(D.ITEMS[id] && D.ITEMS[id].weapon)) { G.aim.pickGun(id); G.aim.select('gun', true); } else if (s.equip.weapon === id) delete s.equip.weapon; else { s.equip.weapon = id; if (G.rpg) G.rpg.unequip('weapon'); } U.refreshPhone(); G.dirty(); break;
      case 'swap': await swapStickers(); U.refreshPhone(); break;
      case 'room': room = id; render('settings'); { const t = phoneOv && phoneOv.el.querySelector('#cft-room-' + id); if (t) t.focus({ preventScroll: true }); } break;
      case 'rig': if (G.aim) G.aim.setRig(id); else s.settings.swing = id; U.refreshPhone(); { const t = phoneOv && phoneOv.el.querySelector('[data-act="rig"][data-id="' + id + '"]'); if (t) t.focus({ preventScroll: true }); } break;
      case 'rename': { const n = await U.ask('Your name', s.name); if (n && n.trim()) { s.name = n.trim().slice(0, 20); G.dirty(); } U.refreshPhone(); break; }
      case 'look': phoneOv.close(); U.lookEditor(); break;
      case 'pref': s.pref = s.pref === 'bf' ? 'gf' : 'bf'; G.refreshFollowers(); G.dirty(); U.refreshPhone(); break;
      case 'quality': G.setGfx({ preset: id, sw: {} }); U.refreshPhone(); break;
      case 'gfxmore': if (!gfxOv) U.gfxPanel(); if (phoneOv) phoneOv.close(); break;   // the window first: closing the phone gives the game the mouse unless it is open
      case 'wet': s.settings.wet = id; G.dirty(); U.refreshPhone(); break;
      case 'msgtab': msgTab = id; render('msgs'); break;
      case 'uisize': s.settings.uiSize = id; U.fit(); sizeMinimap(); G.dirty(); U.refreshPhone(); break;
      case 'carry': G.aim.carry(id, b.getAttribute('aria-pressed') !== 'true'); U.refreshPhone(); break;
      case 'carryall': { const [sec, on] = id.split(':'); for (const x of G.aim.everything(sec)) G.aim.carry(x.id, on === '1'); U.refreshPhone(); break; }
      case 'hype': s.settings.hype = id; G.dirty(); U.refreshPhone(); break;
      case 'reset': if (await U.confirm('Start a brand-new life? Your money, missions, home and everything else will be gone for good.', 'Yes, start over')) G.reset(); break;
      case 'help': phoneOv.close(); U.help(); break;
      case 'exit': phoneOv.close(); G.exit(); break;
      default: break;
    }
  }
  async function swapStickers() {
    const s = save();
    const missing = G.STICKERS.filter(x => !x.feat && !(s.stickers[x.id] > 0));
    if (!missing.length) { U.toast('You have every sticker!'); return; }
    const v = await U.choose({ title: '🔄 Pick a sticker', text: 'Trade 5 duplicates for:', opts: missing.slice(0, 9).map(x => ({ t: x.e + ' ' + x.n, v: x.id })).concat([{ t: 'Cancel', v: '' }]) });
    if (!v) return;
    let need = 5;
    for (const k of Object.keys(s.stickers)) { while (need > 0 && s.stickers[k] > 1) { s.stickers[k]--; need--; } }
    s.stickers[v] = 1;
    U.feed(G.STICKERS.find(x => x.id === v).e, 'Swapped!');
    G.dirty();
  }

  // ------------------------------------------------------------------ places: shop, business, home, bank, metro
  U.shopPanel = function (pl) {
    const k = D.KINDS[pl.kind];
    const draw = ov => {
      const s = save(), L = G.level(), lock = id => { const r = D.ITEMS[id].req; return D.ITEMS[id].weapon && r && r.lvl > L && !G.owned(id) ? r.lvl : 0; };   // above your level: on show, not for sale yet (D.ARSENAL)
      const later = k.sells.filter(lock).sort((a, b) => lock(a) - lock(b)), first = later[0];
      ov.el.querySelector('[data-items]').innerHTML = k.sells.filter(id => !lock(id)).concat(later).map(id => {
        const it = D.ITEMS[id], why = G.canBuy(id, pl), price = G.priceOf(id), lk = lock(id);
        if (lk) return (id === first ? '<p class="cft-later">🔒 For later. You are level ' + L + '.</p>' : '') + '<div class="cft-li lock"><span>' + it.e + '</span><div><b>' + esc(it.n) + ' · ' + G.fmt$(price) + '</b><small>' + itemLine(it) + '</small></div><button type="button" class="cft-btn sm" data-buy="' + id + '" disabled>🔒 Level ' + lk + '</button></div>';
        const free = G.isFriend('rosa') && (pl.kind === 'bakery' || pl.kind === 'cafe') && (it.type === 'food' || it.type === 'snack');
        return '<div class="cft-li"><span>' + it.e + '</span><div><b>' + esc(it.n) + '</b><small>' + itemLine(it) + (it.maxEnergy && !why ? ' · one per shop' : '') + '</small></div><button type="button" class="cft-btn sm ' + (why ? '' : 'primary') + '" data-buy="' + id + '" ' + (why && why !== 'Not enough money' ? 'disabled' : '') + ' title="' + esc(why || '') + '">' +
          (why && why !== 'Not enough money' ? esc(why) : free ? 'Free 💕' : price ? G.fmt$(price) : 'Free') + '</button></div>';
      }).join('');
      ov.el.querySelector('[data-cash]').textContent = G.fmt$(s.money);
    };
    const ov = overlay('<div class="cft-card cft-shop"><div class="cft-shop-h"><span>' + k.e + '</span><div><b>' + esc(pl.name || k.n) + '</b><small>' + esc(k.n) + (pl.virtual ? ' · a made-up shop' : ' · a real place on the map') + '</small></div><b class="cft-pmoney" data-cash></b><button type="button" class="cft-pbtn" data-x>✕</button></div>' +
      (G.discount() > 0.01 ? '<p class="cft-disc">🕶️ Style discount: ' + Math.round(G.discount() * 100) + '% off</p>' : '') + '<div data-items class="cft-shop-items"></div>' +
      (G.fun && G.fun.canPrank(pl) ? '<div class="cft-row"><button type="button" class="cft-btn sm ghost" data-prank>🤡 Pull a prank (the owner will chase you)</button></div>' : '') + '</div>', 'cft-center', { dismiss: true });
    ov.el.querySelector('[data-x]').onclick = () => ov.close();
    ov.el.addEventListener('click', e => {
      if (e.target.closest('[data-prank]')) { ov.close(); G.fun.prank(pl); return; }
      const b = e.target.closest('[data-buy]'); if (b) { G.buy(b.dataset.buy, pl); draw(ov); }
    });
    draw(ov);
  };
  U.bizPanel = function (id) {
    const d = G.BIZ[id];
    const draw = ov => {
      const b = save().biz[id];
      ov.el.querySelector('[data-body]').innerHTML = '<div class="cft-grid2"><div class="cft-mini"><small>Income</small><b>' + G.fmt$(G.bizIncome(id)) + '/h</b></div><div class="cft-mini"><small>Earned so far</small><b>' + G.fmt$(b.earned || 0) + '</b></div></div>' +
        (b.mgr ? '<p>🧑‍💼 Your manager collects the till for you.</p>' : '<div class="cft-li"><span>💰</span><div><b>Till: ' + G.fmt$(b.till) + '</b><small>Fills up to ' + G.fmt$(G.bizCap(id)) + ' (4 hours). Hire a manager to collect automatically.</small>' + bar(b.till, G.bizCap(id)) + '</div><button type="button" class="cft-btn sm primary" data-a="collect" ' + (b.till >= 1 ? '' : 'disabled') + '>Collect</button></div>') +
        '<div class="cft-li"><span>🚨</span><div><b>Rush hour</b><small>Deliver orders to real addresses for big tips. Once a day.</small></div><button type="button" class="cft-btn sm ' + (b.rushDay === save().day ? '' : 'primary') + '" data-a="rush" ' + (b.rushDay === save().day ? 'disabled' : '') + '>' + (b.rushDay === save().day ? 'Tomorrow' : 'Start') + '</button></div>' +
        (b.lvl < 5 ? '<div class="cft-li"><span>⬆️</span><div><b>' + esc(d.up[b.lvl - 1]) + '</b><small>Level ' + (b.lvl + 1) + ': +60% income</small></div><button type="button" class="cft-btn sm" data-a="up">' + G.fmt$(G.upgradeCost(id)) + '</button></div>' : '') +
        (!b.mgr ? '<div class="cft-li"><span>🧑‍💼</span><div><b>Hire a manager</b><small>Collects the till and keeps earning while you\'re away.</small></div><button type="button" class="cft-btn sm" data-a="mgr">' + G.fmt$(G.managerCost(id)) + '</button></div>' : '');
    };
    const ov = overlay('<div class="cft-card cft-shop"><div class="cft-shop-h"><span>' + d.e + '</span><div><b>' + esc(save().biz[id].name) + '</b><small>' + esc(d.n) + ' · ' + '★'.repeat(save().biz[id].lvl) + '</small></div><button type="button" class="cft-pbtn" data-x>✕</button></div><div data-body></div></div>', 'cft-center', { dismiss: true });
    ov.el.querySelector('[data-x]').onclick = () => ov.close();
    ov.el.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'collect') G.collectTill(id);
      if (b.dataset.a === 'up') G.upgradeBiz(id);
      if (b.dataset.a === 'mgr') G.hireManager(id);
      if (b.dataset.a === 'rush') { ov.close(); G.startRush(id); return; }
      draw(ov);
    });
    draw(ov);
  };
  U.homePanel = function () {
    const s = save(), a = D.APARTMENTS[s.apt.tier];
    const fam = [s.partner ? D.CAST[s.partner].e + ' ' + D.CAST[s.partner].n : null].concat(s.kids.map(k => '🧒 ' + k.name)).concat(s.pets.map(p => (p.kind === 'dog' ? '🐕 ' : '🐈 ') + p.name)).filter(Boolean);
    const ov = overlay('<div class="cft-card cft-shop"><div class="cft-shop-h"><span>' + a.e + '</span><div><b>Home</b><small>' + esc(a.n) + ' · ' + esc(s.apt.label) + '</small></div><button type="button" class="cft-pbtn" data-x>✕</button></div>' +
      '<div class="cft-li"><span>😴</span><div><b>Sleep until 7:00</b><small>' + esc(G.rest ? G.rest.say() : 'Fills your energy.') + ' Rent is paid at midnight.</small></div><button type="button" class="cft-btn sm primary" data-a="sleep">Sleep</button></div>' +
      '<div class="cft-li"><span>🛋️</span><div><b>Relax for an hour</b><small>+15 ⚡, +2 😊</small></div><button type="button" class="cft-btn sm" data-a="relax">Relax</button></div>' +
      (fam.length ? '<div class="cft-li"><span>💞</span><div><b>Family time</b><small>' + esc(fam.join(' · ')) + '</small></div><button type="button" class="cft-btn sm" data-a="family">Hang out</button></div>' : '') +
      '<div class="cft-row"><button type="button" class="cft-btn" data-a="homes">🏠 Find a better place</button></div></div>', 'cft-center', { dismiss: true });
    ov.el.querySelector('[data-x]').onclick = () => ov.close();
    ov.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'sleep') { ov.close(); await G.sleep(); }
      if (b.dataset.a === 'relax') { ov.close(); await U.fade(() => { G.save.clock += 1; G.save.gameMin += 60; G.addEnergy(15); G.addHappy(2); }, '🛋️ Ahh...'); }
      if (b.dataset.a === 'family') { ov.close(); await U.fade(() => { G.save.clock += 2; G.save.gameMin += 120; G.addHappy(8); if (s.partner) G.addRel(s.partner, 4); }, '💞 Family time'); U.feed('💞', 'Everyone is happier'); }
      if (b.dataset.a === 'homes') { ov.close(); U.phone('homes'); }
    });
  };
  U.bankPanel = pl => G.bank.panel(pl);   // cft-bank.js
  // Nonna Rosa's jar: give money away by hand (G.taxman.give), or let everything you earn go there (G.taxman.standing; cft-bank.js G.earn)
  U.givePanel = function () {
    const X = G.taxman, draw = ov => {
      const s = save(), q = X.giving(), all = s.money + (s.savings || 0), l = [1000, 10000, 100000].filter(v => v <= all).map(v => [v, 'Give ' + G.fmt$(v)]); if (q.over > 0) l.push([q.over, 'Give ' + G.fmt$(q.over) + ' and stay under ' + G.fmt$(q.limit)]);
      ov.el.querySelector('[data-body]').innerHTML = '<div class="cft-grid2"><div class="cft-mini"><small>You have (pocket and bank)</small><b>' + G.fmt$(all) + '</b></div><div class="cft-mini"><small>You gave so far</small><b>' + G.fmt$(q.given) + '</b></div></div>' +
        '<div class="cft-row">' + (l.length ? l.map(v => '<button type="button" class="cft-btn sm" data-give="' + v[0] + '">' + v[1] + '</button>').join('') : '<span class="muted">Come back with $1,000 or more.</span>') + '</div>' +
        '<div class="cft-row"><button type="button" class="cft-btn sm' + (q.auto ? ' primary' : '') + '" data-auto aria-pressed="' + q.auto + '">🫙 Everything I earn goes here: ' + (q.auto ? 'on' : 'off') + '</button></div>' +
        '<p class="muted small">' + (q.late ? 'The Tax Man has already begun with you. Giving does not send him home any more.' : 'The Tax Man comes when you carry ' + G.fmt$(q.limit) + ' in your pocket. He does not look into the bank. With the order on, what you earn goes into the jar and not into your pocket' + (G.bank.split(100).rosa < 100 ? ', after your shares for savings and investments' : '') + '. Switch it off when you need cash.') + '</p>';
    };
    const ov = overlay('<div class="cft-card cft-shop"><div class="cft-shop-h"><span>🫙</span><div><b>Nonna Rosa\'s jar</b><small>Everybody eats, nobody pays</small></div><button type="button" class="cft-pbtn" data-x>✕</button></div><div data-body></div></div>', 'cft-center', { dismiss: true });
    ov.el.querySelector('[data-x]').onclick = () => ov.close();
    ov.el.addEventListener('click', e => { const b = e.target.closest('[data-give], [data-auto]'); if (!b) return; if (b.dataset.give) { if (X.give(+b.dataset.give)) G.sfx.cash(); } else X.standing(!X.giving().auto); draw(ov); });
    draw(ov);
  };
  U.metroPanel = function (here) {
    const list = G.rides(here);
    const ov = overlay('<div class="cft-card cft-shop"><div class="cft-shop-h"><span>🚇</span><div><b>' + esc(here.name || 'Metro') + '</b><small>Ride to any station you\'ve freed from its guardian · $3</small></div><button type="button" class="cft-pbtn" data-x>✕</button></div>' +
      (list.length ? list.map((m, i) => '<div class="cft-li"><span>' + (m.blk === 'home' ? '🏠' : m.blk && D.BLOCKS ? D.BLOCKS.byId[m.blk].e : '🚉') + '</span><div><b>' + esc(m.name) + '</b><small>' + (G.W ? Math.round(Math.hypot(G.xz(m).x - G.W.player.pos.x, G.xz(m).z - G.W.player.pos.z)) + ' m away' : '') + '</small></div><button type="button" class="cft-btn sm primary" data-i="' + i + '">Ride</button></div>').join('')
        : '<p class="muted">Every metro station has a guardian (💀 on the map). Beat it and the station joins your network: ride between them in seconds.</p>') + '</div>', 'cft-center', { dismiss: true });
    ov.el.querySelector('[data-x]').onclick = () => ov.close();
    ov.el.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { ov.close(); G.metroTo(list[+b.dataset.i]); } });
  };

  U.init = function () { sizeMinimap(); setTimeout(() => U.onReady && U.onReady(), 0); };
  U.applySettings = function () { const s = save(); U.fit(); if (s && s.settings.mapSize) $('[data-mmwrap]').dataset.size = s.settings.mapSize; requestAnimationFrame(sizeMinimap); };
  U.destroy = function () {
    words.destroy(); U.log.destroy();
    if (keysCard) keysCard.close();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('keyup', onKeyUp); window.removeEventListener('keydown', talkDown, true); window.removeEventListener('keyup', talkUp, true);
    window.removeEventListener('blur', unaim);
    document.removeEventListener('pointerlockchange', onLock);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('resize', sizeMinimap);
    window.removeEventListener('resize', U.fit);
    U.closeAll();
    root.innerHTML = '';
  };
  return U;
}
window.CFTUI = { create };
})();
