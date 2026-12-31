/* cft-doing.js (2026-12-30): what missions talk about, seen: what you carry, hand over, eat, push and put down.

     G.doing = CFTDoing.attach(G, api)   its row: cft-parts.js     which step shows what: cft-doing-data.js (D.DOING)     test: --doing
     .done(id, step, ms)    a step (or one address, one shop of a tour) is over: acts it out. -> a promise, or null: nothing to act out.
                            cft-game.js completeStep waits for it before anybody speaks. Any key, click or tap goes on at once
     .now                   the act that runs (the missions wait meanwhile)
     .signed(ped)           somebody you talk to signs your clipboard
     .tick(dt, still)       what you carry, what waits at the next address, the stroller
     .state()               for tests: {carry, stage, pram, baby, now}
   The arms round what you carry: W.onPose (cft-world.js, after your own movement). Things and poses are made with the tools of
   cft-crowd.js and are free for the big scenes too (cft-show-scenes.js). Looks: palm at 0, they look along -z, metres. */
(function () {
'use strict';
const TAU = Math.PI * 2, { sin, cos, abs, min, max } = Math;

// ------------------------------------------------------------------ things (G = shapes)
function props(G) {
  const S = G.SPHERE, C = G.CYL, C6 = G.CYL6, face = (m, x, y, z, asleep) => { // a baby's face, lying on its back: it looks up (and a little to its feet, +z)
    const q = (col, sx, up, out, w, h, d, rz) => m.add(S, col, x + sx, y + out * 0.86 + up * 0.51, z + out * 0.51 - up * 0.86, -1.03, 0, rz || 0, w, h, d);
    m.add(S, 0xf2b98c, x, y, z, 0, 0, 0, 0.2, 0.19, 0.2); q(0x7a4a2a, 0, 0.075, 0.03, 0.13, 0.07, 0.1); q(0x7a4a2a, 0.01, 0.075, 0.075, 0.05, 0.05, 0.04, 0.6);
    for (const s of [-1, 1]) { if (asleep) { q(0x3a2418, s * 0.043, 0.012, 0.088, 0.05, 0.012, 0.014, s * -0.2); q(0xe9aa80, s * 0.043, 0.022, 0.085, 0.052, 0.026, 0.016); } else { q(0xffffff, s * 0.043, 0.018, 0.084, 0.05, 0.05, 0.02); q(0x2a1d18, s * 0.04, 0.018, 0.092, 0.03, 0.036, 0.014); } q(0xf08f86, s * 0.066, -0.022, 0.07, 0.045, 0.032, 0.03); q(0xf2b98c, s * 0.1, 0, 0, 0.04, 0.05, 0.03); }
    q(0xe6a47c, 0, -0.008, 0.097, 0.03, 0.026, 0.03); q(asleep ? 0xd8637a : 0xb5405a, 0, -0.045, 0.084, asleep ? 0.028 : 0.05, asleep ? 0.012 : 0.034, 0.016);
  };
  const tucked = asleep => m => { m.add(S, 0xd6d3cc, 0, 0.02, -0.2, 0, 0, 0, 0.36, 0.1, 0.22); face(m, 0, 0.1, -0.18, asleep); m.add(S, 0xd3bd84, 0, 0.03, 0.12, 0, 0, 0, 0.36, 0.2, 0.52); for (let k = 0; k < 5; k++) m.add(S, [0xffc21f, 0xff9ec4, 0x8fd3ff][k % 3], -0.1 + (k % 3) * 0.1, 0.125 - (k > 2 ? 0.02 : 0), 0.06 + (k > 2 ? 0.13 : 0), 0, 0, 0, 0.045, 0.02, 0.045); if (!asleep) for (const s of [-1, 1]) m.add(S, 0xf2b98c, s * 0.15, 0.13, -0.05, 0, 0, 0, 0.065, 0.065, 0.065); };
  const bagOf = (m, c, band) => { m.box(0.24, 0.27, 0.13, c, 0, -0.32, 0); m.box(0.245, 0.05, 0.135, band, 0, -0.29, 0); for (const z of [-0.05, 0.05]) m.box(0.12, 0.16, 0.012, 0x5b4636, 0, -0.12, z); };
  const things = (m, y, col, n, r) => { for (let k = 0; k < n; k++) { const a = k * 2.4; m.add(S, col[k % col.length], cos(a) * r * 0.6, y + (k % 2) * 0.03, sin(a) * r * 0.45, 0, 0, 0, 0.09, 0.09, 0.09); } };
  return {
    none(m) { m.box(0.001, 0.001, 0.001, 0xffffff, 0, 0, 0); },
    loaf(m) { m.box(0.2, 0.2, 0.14, 0xd9b27c, 0, 0.02, -0.02); m.add(S, 0xb8732e, 0, 0.17, -0.02, 0, 0, 0, 0.19, 0.22, 0.14); for (let k = 0; k < 3; k++) m.box(0.12, 0.014, 0.02, 0xf0cf95, 0, 0.17 + k * 0.045 - 0.03, -0.092 + k * 0.008, 0, 0, 0.35); },
    flyers(m) { for (let k = 0; k < 7; k++) m.box(0.21, 0.29, 0.006, [0xfff6e0, 0xffd23f, 0xff9ec4][k % 3], (k % 3 - 1) * 0.008, 0.04, -0.03 + k * 0.009, 0, 0, (k % 3 - 1) * 0.04); m.box(0.16, 0.05, 0.004, 0xe8453c, 0, 0.12, -0.037); m.box(0.14, 0.02, 0.004, 0x2a2e37, 0, 0.05, -0.037); m.box(0.14, 0.02, 0.004, 0x2a2e37, 0, 0.01, -0.037); m.add(S, 0xffc21f, 0, -0.05, -0.037, 0, 0, 0, 0.07, 0.07, 0.008); },
    flyer(m) { m.box(0.2, 0.28, 0.006, 0xffd23f, 0, 0.06, -0.06, -0.5); m.box(0.15, 0.05, 0.008, 0xe8453c, 0, 0.13, -0.095, -0.5); },
    letters(m) { for (let k = 0; k < 4; k++) m.box(0.23, 0.15, 0.012, k % 2 ? 0xf6efe2 : 0xffffff, k * 0.006, 0.02 + k * 0.012, -0.04 + k * 0.016); m.add(S, 0xe8453c, 0, 0.02, -0.048, 0, 0, 0, 0.05, 0.05, 0.012); },
    envelope(m) { m.box(0.22, 0.14, 0.01, 0xffffff, 0, 0.05, -0.07, -0.6); m.add(S, 0xe8453c, 0, 0.055, -0.078, 0, 0, 0, 0.045, 0.045, 0.02); },
    parcel(m) { m.box(0.3, 0.22, 0.24, 0xc9a26a, 0, 0.04, -0.06); m.box(0.306, 0.226, 0.04, 0xe8453c, 0, 0.04, -0.06); m.box(0.04, 0.226, 0.246, 0xe8453c, 0, 0.04, -0.06); for (const s of [-1, 1]) m.add(S, 0xe8453c, s * 0.045, 0.175, -0.06, 0, 0, s * 0.5, 0.09, 0.05, 0.05); },
    pizza(m) { m.box(0.4, 0.05, 0.4, 0xf4f1ea, 0, 0.03, -0.12); m.add(C, 0xe8453c, 0, 0.057, -0.12, 0, 0, 0, 0.26, 0.004, 0.26); m.add(C, 0xffd23f, 0, 0.06, -0.12, 0, 0, 0, 0.2, 0.004, 0.2); for (let k = 0; k < 5; k++) m.add(C, 0xb4232f, cos(k * 1.26) * 0.06, 0.064, -0.12 + sin(k * 1.26) * 0.06, 0, 0, 0, 0.04, 0.004, 0.04); },
    jar(m) { m.add(C, 0xc8321f, 0, 0.05, -0.04, 0, 0, 0, 0.13, 0.17, 0.13); m.add(C, 0xf4f1ea, 0, 0.05, -0.04, 0, 0, 0, 0.133, 0.06, 0.133); m.add(C, 0xe0b23c, 0, 0.15, -0.04, 0, 0, 0, 0.135, 0.035, 0.135); },
    medbag(m) { bagOf(m, 0xffffff, 0xffffff); m.box(0.12, 0.04, 0.004, 0x2f9e6e, 0, -0.35, -0.067); m.box(0.04, 0.12, 0.004, 0x2f9e6e, 0, -0.35, -0.067); },
    amp(m) { m.box(0.18, 0.36, 0.36, 0x22252c, -0.02, -0.3, 0); m.box(0.185, 0.2, 0.3, 0x5b5f6a, -0.024, -0.36, 0); m.box(0.187, 0.03, 0.3, 0xe0b23c, -0.024, -0.2, 0); m.box(0.03, 0.03, 0.16, 0x15171c, -0.02, -0.06, 0); for (const z of [-0.08, 0.02, 0.1]) m.add(C6, 0xf4f1ea, -0.122, -0.2, z, 0, 0, TAU / 4, 0.03, 0.02, 0.03); },
    scroll(m) { m.add(C6, 0xf6e7c4, 0, 0.03, -0.04, 0, 0, TAU / 4, 0.06, 0.28, 0.06); m.add(C6, 0xb4232f, 0, 0.03, -0.04, 0, 0, TAU / 4, 0.066, 0.03, 0.066); },
    wicker(m) { m.add(C, 0xb98a4e, 0, -0.3, 0, 0, 0, 0, 0.34, 0.16, 0.26); m.add(C, 0xd9b27c, 0, -0.215, 0, 0, 0, 0, 0.37, 0.03, 0.29); m.add(C, 0x6d4a24, 0, -0.21, 0, 0, 0, 0, 0.3, 0.026, 0.22); m.add(G.RING, 0x9a6a3c, 0, -0.2, 0, 0, 0, 0, 0.32, 0.42, 0.3); },
    teddy(m) { const c = 0xb5793f, l = 0xe2b98a; m.add(S, c, 0, 0.02, -0.04, 0, 0, 0, 0.2, 0.24, 0.17); m.add(S, l, 0, 0.01, -0.11, 0, 0, 0, 0.12, 0.15, 0.05); m.add(S, c, 0, 0.2, -0.05, 0, 0, 0, 0.18, 0.17, 0.16); m.add(S, l, 0, 0.175, -0.125, 0, 0, 0, 0.08, 0.065, 0.05); m.add(S, 0x1f1a1a, 0, 0.19, -0.15, 0, 0, 0, 0.03, 0.022, 0.02); for (const s of [-1, 1]) { m.add(S, c, s * 0.075, 0.275, -0.04, 0, 0, 0, 0.07, 0.07, 0.04); m.add(S, 0x1f1a1a, s * 0.04, 0.225, -0.125, 0, 0, 0, 0.022, 0.026, 0.016); m.add(S, c, s * 0.12, 0.06, -0.06, 0, 0, s * 0.7, 0.07, 0.15, 0.08); m.add(S, c, s * 0.07, -0.09, -0.08, 0.6, 0, 0, 0.09, 0.14, 0.09); } m.box(0.1, 0.03, 0.02, 0xe8453c, 0, 0.115, -0.115); },
    potplant(m) { m.add(C, 0xe07a4a, 0, 0.09, -0.05, 0, 0, 0, 0.24, 0.2, 0.24); m.add(C, 0xc7622f, 0, 0.18, -0.05, 0, 0, 0, 0.27, 0.04, 0.27); m.add(C, 0x3a2618, 0, 0.2, -0.05, 0, 0, 0, 0.22, 0.01, 0.22); for (let k = 0; k < 11; k++) { const a = k * 2.4, r = 0.05 + (k % 4) * 0.035; m.add(S, k % 3 ? 0x3f8f4a : 0x5fb35a, cos(a) * r * 1.7, 0.32 + (k % 5) * 0.055, -0.05 + sin(a) * r * 1.7, sin(a) * 0.7, 0, -cos(a) * 0.7, 0.07, 0.28, 0.03); } },
    cribbox(m) { m.box(0.5, 0.36, 0.12, 0xd9b27c, -0.1, 0.05, -0.12); m.box(0.4, 0.2, 0.01, 0xfff6e0, -0.1, 0.05, -0.182); for (let k = 0; k < 6; k++) m.box(0.014, 0.12, 0.012, 0x7ab8d9, -0.23 + k * 0.052, 0.05, -0.188); for (const y of [-0.01, 0.11]) m.box(0.28, 0.016, 0.012, 0x7ab8d9, -0.1, y, -0.188); },
    kitesmall(m) { m.box(0.32, 0.32, 0.016, 0xe8453c, 0, 0.12, -0.06, 0, 0, TAU / 8); m.box(0.16, 0.16, 0.02, 0xffc21f, 0, 0.235, -0.06, 0, 0, TAU / 8); m.box(0.16, 0.16, 0.02, 0x2b6cb0, 0, 0.005, -0.06, 0, 0, TAU / 8); for (let k = 0; k < 4; k++) m.box(0.09, 0.035, 0.015, [0xffc21f, 0x2f9e6e, 0xff6fa8][k % 3], sin(k) * 0.04, -0.16 - k * 0.08, -0.06, 0, 0, 0.3); },
    picnicbag(m) { m.box(0.36, 0.2, 0.24, 0xb98a4e, 0, -0.32, 0); for (const s of [-1, 1]) m.box(0.175, 0.03, 0.25, 0xd9b27c, s * 0.09, -0.21, 0, 0, 0, s * -0.1); m.box(0.2, 0.1, 0.03, 0xe8453c, 0.02, -0.27, -0.12); for (const s of [-1, 1]) m.box(0.02, 0.2, 0.02, 0x9a6a3c, s * 0.12, -0.1, 0, 0, 0, s * 0.5); m.add(C, 0xd99a4e, 0.1, -0.12, 0.04, 0.3, 0, 0.35, 0.06, 0.3, 0.06); },
    card(m) { m.box(0.13, 0.085, 0.006, 0x8fd3ff, 0, 0.09, -0.04); m.box(0.04, 0.05, 0.008, 0xf2b98c, -0.036, 0.092, -0.042); m.box(0.05, 0.01, 0.008, 0x2a2e37, 0.026, 0.11, -0.042); m.box(0.05, 0.01, 0.008, 0x2a2e37, 0.026, 0.09, -0.042); },
    ringcase(m) { m.box(0.1, 0.055, 0.1, 0x7a1f3d, 0, 0.05, -0.05); m.box(0.1, 0.014, 0.1, 0x7a1f3d, 0, 0.12, 0.005, -1.1); m.add(G.RING, 0xffd23f, 0, 0.1, -0.05, 0, 0, 0, 0.055, 0.055, 0.055); m.add(S, 0xcdf3ff, 0, 0.135, -0.05, 0, 0, 0, 0.034, 0.034, 0.034); },
    necklace(m) { m.box(0.16, 0.03, 0.12, 0x2b2a6b, 0, 0.04, -0.06); for (let k = 0; k < 11; k++) { const a = k / 10 * Math.PI; m.add(S, 0xffd23f, cos(a) * 0.055, 0.064, -0.085 + sin(a) * 0.05, 0, 0, 0, 0.014, 0.014, 0.014); } m.add(S, 0xff5c8a, 0, 0.068, -0.025, 0, 0, 0, 0.032, 0.02, 0.032); },
    croissant(m) { for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.42; m.add(S, k % 2 ? 0xd99a4e : 0xc4823a, sin(a) * 0.09, 0.09 - cos(a) * 0.05, -0.05, 0, 0, a, 0.055, 0.085 - abs(k - 3) * 0.013, 0.06); } },
    bowl(m) { m.add(S, 0xf4f1ea, -0.12, 0.02, -0.08, 0, 0, 0, 0.22, 0.13, 0.22); m.add(C, 0xd9782d, -0.12, 0.055, -0.08, 0, 0, 0, 0.2, 0.02, 0.2); for (let k = 0; k < 6; k++) m.box(0.07, 0.02, 0.02, k % 2 ? 0xffe08a : 0xf0cf95, -0.12 + cos(k * 2.4) * 0.05, 0.072, -0.08 + sin(k * 2.4) * 0.05, 0, k, 0); m.box(0.018, 0.012, 0.17, 0xc9ced8, 0, 0.05, -0.05, 0.3); },
    fries(m) { m.box(0.1, 0.11, 0.06, 0xe8453c, -0.02, 0.06, -0.06); for (let k = 0; k < 9; k++) m.box(0.014, 0.12, 0.014, 0xffd23f, -0.06 + k * 0.01, 0.13 + (k % 3) * 0.014, -0.06 + (k % 2) * 0.02, (k % 3 - 1) * 0.1, 0, (k - 4) * 0.05); },
    popcorn(m) { for (let k = 0; k < 8; k++) m.box(0.052, 0.17, 0.012, k % 2 ? 0xe8453c : 0xffffff, -0.06 + cos(k * TAU / 8) * 0.066, 0.06, -0.06 + sin(k * TAU / 8) * 0.066, 0, -k * TAU / 8 + TAU / 4); for (let k = 0; k < 12; k++) m.add(S, k % 3 ? 0xfff1c9 : 0xffe08a, -0.06 + cos(k * 2.4) * 0.05, 0.155 + (k % 3) * 0.02, -0.06 + sin(k * 2.4) * 0.05, 0, 0, 0, 0.045, 0.04, 0.045); },
    barbell(m) { m.add(C6, 0xc9ced8, -0.24, 0.0, -0.02, 0, 0, TAU / 4, 0.028, 1.5, 0.028); for (const s of [-1, 1]) { m.add(C, 0xe8453c, -0.24 + s * 0.62, 0, -0.02, 0, 0, TAU / 4, 0.38, 0.06, 0.38); m.add(C, 0x2a2e37, -0.24 + s * 0.69, 0, -0.02, 0, 0, TAU / 4, 0.27, 0.05, 0.27); } },
    clipboard(m) { m.box(0.2, 0.28, 0.012, 0x8a5a2b, 0, 0.06, -0.04); m.box(0.17, 0.235, 0.006, 0xffffff, 0, 0.05, -0.049); m.box(0.07, 0.03, 0.02, 0xc9ced8, 0, 0.19, -0.05); for (let k = 0; k < 5; k++) m.box(0.12 - (k % 3) * 0.02, 0.008, 0.004, 0x2b4c9e, -0.01, 0.13 - k * 0.04, -0.053, 0, 0, (k % 2) * 0.06); },
    bills(m) { for (let k = 0; k < 5; k++) m.box(0.08, 0.17, 0.005, k % 2 ? 0x7fbf6a : 0x9ad389, (k - 2) * 0.022, 0.11, -0.05 + k * 0.006, 0, 0, (2 - k) * 0.16); },
    cheque(m) { m.box(0.62, 0.3, 0.014, 0xfff6e0, -0.2, 0.14, -0.08); m.box(0.56, 0.05, 0.016, 0x2f9e6e, -0.2, 0.25, -0.081); m.box(0.2, 0.06, 0.016, 0x2a2e37, -0.04, 0.14, -0.081); m.box(0.26, 0.014, 0.016, 0x2b4c9e, -0.32, 0.06, -0.081, 0, 0, 0.08); },
    satchel(m) { m.box(0.24, 0.28, 0.13, 0xe8453c, 0, 1.08, 0.2); m.box(0.2, 0.12, 0.05, 0xffc21f, 0, 1.02, 0.28); for (const s of [-1, 1]) m.box(0.03, 0.26, 0.02, 0xb4232f, s * 0.08, 1.1, 0.13); },
    movebox(m) { m.box(0.4, 0.3, 0.3, 0xc9a26a, -0.02, 0.06, -0.1); m.box(0.405, 0.04, 0.05, 0xf4f1ea, -0.02, 0.2, -0.1); m.box(0.14, 0.1, 0.004, 0xe8453c, -0.02, 0.06, -0.252); m.add(S, 0x5fb35a, 0.08, 0.27, -0.08, 0, 0, 0.3, 0.05, 0.2, 0.03); m.add(C, 0xffc21f, -0.12, 0.25, -0.08, 0, 0, 0, 0.12, 0.1, 0.12); },
    // ---- what stands on the ground
    mailbox(m) { m.box(0.09, 1.0, 0.09, 0x9a6a3c, 0, 0.5, 0); m.box(0.28, 0.2, 0.46, 0x2b6cb0, 0, 1.08, 0); m.add(C, 0x2b6cb0, 0, 1.18, 0, TAU / 4, 0, 0, 0.28, 0.46, 0.28); m.box(0.2, 0.03, 0.012, 0x12283f, 0, 1.14, -0.232); m.add(S, 0xe0b23c, 0, 1.03, -0.238, 0, 0, 0, 0.035, 0.035, 0.03); m.box(0.18, 0.05, 0.006, 0xf4f1ea, 0, 1.235, -0.232); },
    mailflag(m) { m.box(0.02, 0.22, 0.03, 0xe8453c, 0, 0.11, 0); m.box(0.022, 0.09, 0.13, 0xe8453c, 0, 0.18, 0.05); },
    dinner(m) { m.add(C, 0xfbfaf6, 0, 0.72, 0, 0, 0, 0, 0.86, 0.04, 0.86); m.add(G.CONE, 0xf0ece2, 0, 0.42, 0, 0, 0, 0, 0.8, 0.6, 0.8); m.add(C6, 0xf4f1ea, 0, 0.84, 0, 0, 0, 0, 0.035, 0.2, 0.035); m.add(S, 0xffa92e, 0, 0.97, 0, 0, 0, 0, 0.04, 0.08, 0.04); for (const s of [-1, 1]) { m.add(C, 0xffffff, s * 0.26, 0.75, 0, 0, 0, 0, 0.24, 0.015, 0.24); m.add(S, 0xe8453c, s * 0.26, 0.775, 0, 0, 0, 0, 0.13, 0.05, 0.13); m.add(C, 0x9b2244, s * 0.15, 0.83, 0.2, 0, 0, 0, 0.055, 0.09, 0.055); m.add(C6, 0xeef6fa, s * 0.15, 0.77, 0.2, 0, 0, 0, 0.012, 0.08, 0.012); } m.add(S, 0xff5c8a, 0.1, 0.83, -0.2, 0, 0, 0, 0.09, 0.09, 0.09); m.add(C6, 0x3f8f4a, 0.1, 0.77, -0.2, 0, 0, 0, 0.02, 0.1, 0.02); },
    blanket(m) { for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) m.box(0.42, 0.012, 0.42, (i + j) % 2 ? 0xc23a30 : 0xcfc3a4, (i - 2) * 0.42, 0.012, (j - 1.5) * 0.42); },
    // the stroller: the hood is at the far end, so the baby looks at whoever pushes. Handle at +z
    stroller(m) {
      m.add(S, 0x7ab8d9, 0, 0.66, -0.02, 0, 0, 0, 0.5, 0.36, 0.84); m.box(0.4, 0.03, 0.7, 0xc9c4b8, 0, 0.77, -0.02); for (const s of [-1, 1]) m.box(0.045, 0.16, 0.74, 0x5fa3c8, s * 0.225, 0.76, -0.02); m.box(0.44, 0.15, 0.045, 0x5fa3c8, 0, 0.755, 0.36);
      for (let k = 0; k < 6; k++) { const a = 0.1 + k * 0.27; m.box(0.52, 0.17, 0.02, k % 2 ? 0x4f93b8 : 0xffd23f, 0, 0.8 + sin(a) * 0.36, -0.14 - cos(a) * 0.32, a - TAU / 4 + 1.57); }
      for (const z of [-0.28, 0.3]) for (const s of [-1, 1]) { m.add(G.RING, 0x2a2e37, s * 0.27, 0.17, z, 0, TAU / 4, 0, 0.36, 0.36, 0.5); m.add(C6, 0xc9ced8, s * 0.27, 0.17, z, 0, 0, TAU / 4, 0.07, 0.04, 0.07); m.box(0.022, 0.42, 0.022, 0xc9ced8, s * 0.23, 0.38, z * 0.75, z * -0.6); }
      for (const s of [-1, 1]) m.box(0.022, 0.42, 0.022, 0xc9ced8, s * 0.21, 0.9, 0.46, 0.85); m.box(0.46, 0.04, 0.04, 0x2a2e37, 0, 1.03, 0.62); m.add(C6, 0xf4f1ea, 0.17, 0.95, 0.56, 0, 0, 0, 0.05, 0.13, 0.05);
    },
    babyup: tucked(false), babyzz: tucked(true),
    crib(m) { for (const x of [-0.42, 0.42]) { for (const y of [0.32, 0.98]) m.box(0.05, 0.05, 1.2, 0xcfc6b2, x, y, 0); for (let k = 0; k < 8; k++) m.box(0.022, 0.64, 0.022, 0xcfc6b2, x, 0.65, -0.53 + k * 0.151); } for (const z of [-0.6, 0.6]) { for (const y of [0.32, 1.06]) m.box(0.88, 0.05, 0.05, 0xcfc6b2, 0, y, z); for (let k = 0; k < 6; k++) m.box(0.022, 0.7, 0.022, 0xcfc6b2, -0.35 + k * 0.14, 0.68, z); for (const x of [-0.42, 0.42]) { m.box(0.06, 1.16, 0.06, 0xc2a878, x, 0.58, z); m.add(S, 0xffc21f, x, 1.19, z, 0, 0, 0, 0.085, 0.085, 0.085); } } m.box(0.8, 0.12, 1.14, 0xb9ccd6, 0, 0.44, 0); m.box(0.8, 0.03, 0.6, 0x86b3cc, 0, 0.51, 0.24); },
    mobile(m) { m.add(C6, 0xf1e6d2, 0, 0, 0, 0, 0, 0, 0.02, 0.3, 0.02); for (const r of [0, TAU / 4]) m.box(0.62, 0.016, 0.016, 0xf1e6d2, 0, -0.14, 0, 0, r, 0); [[0.3, 0, 0xffd23f], [-0.3, 0, 0x8fd3ff], [0, 0.3, 0xff9ec4], [0, -0.3, 0xffd23f]].forEach(([x, z, c]) => { m.box(0.006, 0.18, 0.006, 0xd8d2c4, x, -0.24, z); m.add(S, c, x, -0.37, z, 0, 0, 0, 0.1, 0.1, 0.05); m.box(0.13, 0.03, 0.03, c, x, -0.37, z, 0, 0, 0.785); m.box(0.13, 0.03, 0.03, c, x, -0.37, z, 0, 0, -0.785); }); },
    nightlamp(m) { m.add(C, 0x9a6a3c, 0, 0.26, 0, 0, 0, 0, 0.42, 0.52, 0.42); m.add(C6, 0xc9ced8, 0, 0.6, 0, 0, 0, 0, 0.03, 0.16, 0.03); m.add(S, 0xffe7a8, 0, 0.75, 0, 0, 0, 0, 0.26, 0.24, 0.26); },
    socks(m) { for (const s of [-1, 1]) { m.box(0.045, 0.08, 0.045, s > 0 ? 0xffc21f : 0xff9ec4, s * 0.035, 0.1, -0.05); m.box(0.045, 0.04, 0.085, s > 0 ? 0xffc21f : 0xff9ec4, s * 0.035, 0.07, -0.07); m.box(0.048, 0.02, 0.048, 0xffffff, s * 0.035, 0.145, -0.05); } },
    volcano(m) { m.box(1.5, 0.06, 0.8, 0xbdb7a8, 0, 0.72, 0); for (const x of [-0.68, 0.68]) for (const z of [-0.34, 0.34]) m.box(0.05, 0.7, 0.05, 0x9a6a3c, x, 0.35, z); m.add(G.CONE, 0x7a4a2c, 0, 1.03, 0, 0, 0, 0, 0.7, 0.58, 0.7); m.add(C, 0xe8453c, 0, 1.26, 0, 0, 0, 0, 0.18, 0.07, 0.18); for (let k = 0; k < 5; k++) m.box(0.05, 0.26, 0.03, 0xff7a1f, cos(k * 1.26) * 0.2, 1.05, sin(k * 1.26) * 0.2, -sin(k * 1.26) * 0.6, 0, cos(k * 1.26) * 0.6); for (let k = 0; k < 6; k++) m.add(S, 0x3f8f4a, -0.3 + k * 0.12, 0.78, 0.3, 0, 0, 0, 0.09, 0.1, 0.09); for (const x of [-0.6, 0.55]) { m.add(C, 0x7fbf3f, x, 0.82, 0.1, 0, 0, 0, 0.07, 0.14, 0.07); m.add(C, 0xe0b23c, x, 0.9, 0.1, 0, 0, 0, 0.03, 0.03, 0.03); } m.box(0.9, 0.24, 0.02, 0xc79a2a, 0, 0.55, 0.41); },
    toaster(m) { m.box(0.3, 0.2, 0.18, 0xc9ced8, 0, 0.1, 0); m.box(0.22, 0.012, 0.03, 0x22252c, 0, 0.2, 0.035); m.box(0.22, 0.012, 0.03, 0x22252c, 0, 0.2, -0.035); for (const s of [-1, 1]) m.add(S, 0x35e07a, s * 0.07, 0.13, 0.092, 0, 0, 0, 0.045, 0.045, 0.02); m.box(0.1, 0.014, 0.01, 0x22252c, 0, 0.07, 0.092); },
    toast(m) { m.box(0.14, 0.13, 0.025, 0xe2b777, 0, 0, 0); m.box(0.11, 0.1, 0.03, 0xf6dba4, 0, 0, 0); },
    sprayprop(m) { m.add(C, 0xe8453c, 0, 0.09, 0, 0, 0, 0, 0.07, 0.16, 0.07); m.add(C, 0xf4f1ea, 0, 0.18, 0, 0, 0, 0, 0.045, 0.03, 0.045); },
    mask(m) { m.box(0.2, 0.05, 0.03, 0x15151a, 0, 0, 0); },
  };
}

// ------------------------------------------------------------------ poses (B = the body tools of cft-crowd.js)
function poses(B) {
  const { stand, bow, ease, beat } = B;
  return {
    dShow(u, t, J) { stand(u, t, J); const s = ease(0.1, 0.55, t); J.AR.x = 0.5 + 1.15 * s; J.AR.z = 0.02; J.ER.x = 1.2 - 0.85 * s; J.AL.z = -0.75 * s - 0.1; J.EL.z = 1.25 * s; J.H.x = 0.1 * s; J.H.z = 0.08 * sin(t * 3); u.body.position.y += abs(sin(t * 5)) * 0.03 * s; },
    dGive(u, t, J) { stand(u, t, J, { fwd: 0.05 }); const s = ease(0.1, 0.55, t) * (1 - ease(1.2, 1.7, t)); J.AR.x = 0.35 + 0.95 * s; J.ER.x = 1.1 - 0.8 * s; J.AL.x = 0.2 + 0.85 * s; J.AL.z = 0.12 * s - 0.1; J.EL.x = 0.4 + 0.2 * s; J.B.x = -0.12 * s; J.H.x = 0.04; },
    dTake(u, t, J) { stand(u, t, J); const s = ease(0.3, 0.8, t); J.AR.x = 0.95 * s; J.ER.x = 0.5 + 0.4 * ease(1, 1.4, t); J.AL.x = 0.9 * s; J.AL.z = 0.12 * s - 0.1; J.EL.x = 0.5 + 0.35 * s; J.H.x = -0.16 * ease(0.8, 1.2, t); u.body.position.y += abs(sin(t * 7)) * 0.05 * ease(1.1, 1.3, t); },
    dPost(u, t, J) { stand(u, t, J, { fwd: 0.05 }); const s = ease(0.15, 0.7, t) * (1 - ease(1.25, 1.7, t)); J.AR.x = 0.45 + 0.85 * s; J.ER.x = 1.15 - 0.95 * s; J.B.x = -0.1 * s; J.H.x = -0.12; J.AL.x = 0.3; J.EL.x = 0.9; },
    dSpoon(u, t, J) { stand(u, t, J); const s = beat(t, 1.15, 0.2, 0.5, 0.7, 1.0); J.AR.x = 0.75; J.AR.z = -0.14; J.ER.x = 1.35 + s * 0.12; J.AL.x = 0.7 + s * 0.45; J.AL.z = 0.22; J.EL.x = 1.35 + s * 0.8; J.H.x = -0.2 + s * 0.12; J.H.z = 0.05 * sin(t * 4); },
    dLift(u, t, J) { const s = beat(t, 1.6, 0.15, 0.6, 0.85, 1.4); B.ik(u, 0, -0.03 - 0.1 * (1 - s), 0, 0.17, 0.1); J.AR.x = J.AL.x = 1.05 + 1.75 * s; J.AR.z = -0.02 + 0.12 * s; J.AL.z = -J.AR.z; J.ER.x = J.EL.x = 1.75 - 1.65 * s; J.H.x = 0.12 * s; J.H.z = sin(t * 30) * 0.02 * s; },
    dHair(u, t, J) { stand(u, t, J); const w = sin(t * 4.5); J.AR.x = 2.2; J.AR.z = 0.5; J.ER.x = 1.7 + w * 0.15; J.AL.z = -0.75; J.EL.z = 1.25; J.H.y = sin(t * 2.2) * 0.45; J.H.z = 0.12 * w; J.H.x = 0.1; },
    dSayAh(u, t, J) { stand(u, t, J); J.H.x = 0.3 + sin(t * 1.5) * 0.03; J.AL.x = J.AR.x = 0.05; },
    dStetho(u, t, J) { stand(u, t, J, { fwd: 0.04 }); J.AR.x = 1.25 + sin(t * 2) * 0.06; J.ER.x = 0.3; J.AR.z = -0.12; J.AL.x = 1.2; J.AL.z = -0.25; J.EL.x = 2.3; J.H.z = 0.14; J.B.x = -0.08; },
    dStars(u, t, J) { stand(u, t, J); const s = ease(0.3, 0.9, t); J.H.x = 0.45 * s; J.AR.x = 0.1 + 2.1 * s * (u.seed > 0.5 ? 1 : 0.1); J.AR.z = 0.2 * s; J.ER.x = 0.15; J.B.x = 0.06 * s; },
    dBump(u, t, J) { stand(u, t, J, { step: 0.05 }); J.B.x = 0.14; J.AL.x = 0.62; J.AL.z = 0.22; J.EL.x = 1.3; J.AR.z = 0.6; J.ER.z = -1.2; J.H.x = 0.1 + abs(sin(t * 6)) * 0.08; u.body.position.y += abs(sin(t * 9)) * 0.03; },
    dSalute(u, t, J) { stand(u, t, J); const s = ease(0.1, 0.4, t); J.AL.x = 1.3 * s; J.AL.z = -0.75 * s; J.EL.x = 2.1 * s; J.AR.x = 0.6; J.ER.x = 0.9; J.H.x = 0.06; },
    dCrumbs(u, t, J) { bow(u, 0.22, J, { step: 0.1 }); const s = beat(t, 1.1, 0.1, 0.35, 0.45, 0.9); J.AR.x = 0.4 + s * 0.8; J.AR.z = 0.05 + sin(t * 2.4) * 0.3; J.ER.x = 0.9 - s * 0.7; J.AL.x = 0.75; J.AL.z = 0.1; J.EL.x = 1.2; J.H.x = -0.22; J.H.y = sin(t * 1.2) * 0.3; },
    dPut(u, t, J) { const s = ease(0.1, 0.7, t) * (1 - ease(1.35, 1.95, t)), up = ease(1.7, 2.1, t); bow(u, 0.75 * s, J, { down: 0.02 + 0.2 * s, step: 0.1 }); J.AL.x = J.AR.x = 0.9 + 0.3 * s - 0.5 * up; J.AL.z = 0.1; J.AR.z = -0.1; J.EL.x = J.ER.x = 0.7 - 0.45 * s; J.H.x = -0.1 * s; if (up > 0) { J.AL.z = -0.75 * up; J.AR.z = 0.75 * up; J.EL.z = 1.25 * up; J.ER.z = -1.25 * up; } },
    dSign(u, t, J) { stand(u, t, J); J.AL.x = 0.75; J.AL.z = 0.12; J.EL.x = 1.35; J.AR.x = 0.85 + sin(t * 11) * 0.03; J.AR.z = -0.25 + sin(t * 7) * 0.05; J.ER.x = 1.2; J.H.x = -0.34; },
    dHush(u, t, J) { stand(u, t, J); J.AR.x = 1.25; J.AR.z = -0.2; J.ER.x = 2.05; J.H.x = -0.12; J.H.z = 0.08; J.AL.x = 0.2; },
    dLay(u, t, J) { const s = ease(0, 1.2, t) * (1 - ease(2.6, 3.4, t)); bow(u, 0.1 + 0.6 * s, J, { step: 0.08, down: 0.02 }); J.AL.x = J.AR.x = 0.75 + 0.2 * s; J.AL.z = 0.18; J.AR.z = -0.18; J.EL.x = J.ER.x = 1.2 - 0.75 * s; J.H.x = -0.2; },
  };
}

window.CFTDoing = { props, poses, attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, THREE = W.THREE, L = D.DOING, K = L.T, C = W.crowd, { P, pick, rnd, clamp, gy, calm, synth } = CFTParts.tools(G), S = { now: null };
  if (!C || !C.addProps) return null;
  C.addProps(props(C.body.G)); C.addPoses(poses(C.body));
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), CK = () => W.CHAR_K || 1, ease = C.body.ease, make = k => C.make(k), off = o => { if (o && o.parent) o.parent.remove(o); };
  const STILL = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const turn = (a, b) => Math.atan2(sin(b - a), cos(b - a)), yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));   // looking along -z
  const person = (seed, type) => W.realPerson(W.randomLook(seed), type || 'walk');
  let gone = false;
  const step = id => { const m = G.getM(id), ms = G.save.m[id]; return m && ms && ms.s === 'active' ? { m, ms, i: ms.st, s: m.steps[ms.st] } : null; };
  const see = id => { const q = step(id); return q && q.s ? L.of(q.m, q.i) : null; };
  const near = (a, r) => Math.hypot(a.x - P().x, a.z - P().z) < r;
  const danger = () => !!(G.fun && G.fun.monsters && G.fun.monsters.some(m => !m.dead && Math.hypot(m.x - P().x, m.z - P().z) < K.foe));
  function putIn(fig, thing) { const u = fig && fig.userData; if (!u || !u.handR) return; if (u.held) { off(u.held); u.held = null; } if (thing) { u.held = make(thing); u.handR.add(u.held); } }

  // ================================================================== what you carry
  const cr = { key: '', obj: null, how: null, n: -1 };
  function carryTick() {
    const id = G.save.track, q = id && step(id), o = q && q.s && see(id), c = o && o.carry; let want = null, n = 0, what = null;
    if (c && c[1] !== 'push' && W.ride().mode !== 'drive' && !S.gave) {
      want = c[0];
      if (want === 'wicker') { const src = q.s.do === 'collect' ? q.s : (q.m.steps[q.i - 1] || {}).do === 'collect' ? q.m.steps[q.i - 1] : q.m.steps.find(s => s.do === 'collect'); what = src && src.what; n = q.s.do === 'collect' ? (q.ms.items ? q.ms.items.filter(a => a[2]).length : +q.ms.p || 0) : src ? src.n : 0; if (!n) want = null; }
      if (what === 'teddy') want = 'teddy';
    }
    const body = W.myBody(), u = body && body.userData, how = want === 'teddy' ? 'arm' : c && c[1], key = want ? want + how + n : '';
    if (cr.obj && (key !== cr.key || cr.body !== body)) { off(cr.obj); cr.obj = null; }
    cr.key = key; cr.how = want ? how : null; cr.kind = want;
    if (want && !cr.obj && u && u.handL) {
      cr.body = body; cr.obj = make(want);
      if (what && want === 'wicker' && W.bits && D.PICKUPS[what]) for (let k = 0; k < min(n, 6); k++) { const t = W.bits.thing(D.PICKUPS[what].e), a = k * 2.4; t.scale.setScalar(0.26); t.position.set(cos(a) * 0.08, -0.15 + k * 0.014, sin(a) * 0.06); t.rotation.set(0.5, a, 0.4); t.castShadow = false; cr.obj.add(t); }
      if (how === 'hand') u.handL.add(cr.obj); else { cr.obj.position.set(-0.13, 1.03, -0.31); cr.obj.rotation.set(-0.08, 0.25, 0.06); u.body.add(cr.obj); }
    }
    if (cr.obj) cr.obj.visible = !W.player.climb && !(S.now && S.now.hide);
  }
  // your arms, after everything else has moved you: round what you carry, or on the handle
  let armK = 0;
  W.onPose = function (u, dt, hit) {
    const push = pram.by === 'me' && pram.held, on = (push || cr.how === 'arm' && cr.obj) && hit < 0.05 && !W.aiming && !W.tether && !W.player.dodge && !W.player.climb && W.player.grounded && W.ride().mode === 'foot' && !W.pose;
    armK += ((on ? 1 : 0) - armK) * min(1, dt * 9); if (armK < 0.02) return; const to = (r, x, z, y) => { r.x += (x - r.x) * armK; r.z += (z - r.z) * armK; r.y += ((y || 0) - r.y) * armK; };
    if (push) { const s = sin(u.phase || 0) * 0.04; to(u.armL.rotation, 0.86 + s, 0.05); to(u.armR.rotation, 0.86 - s, -0.05); to(u.elbowL.rotation, 0.42, 0); to(u.elbowR.rotation, 0.42, 0); }
    else if (cr.how === 'arm') { to(u.armL.rotation, 0.42, 0.1); to(u.elbowL.rotation, 1.62, 0, -0.5); }
  };

  // ================================================================== who or what waits there
  const stages = new Map();   // mission -> {key, kind, x, z, fig, flag, birds}
  const DOOR = ['walk', 'walk', 'elder'];
  function stageTick(dt) {
    const live = new Set();
    for (const id of G.activeMissions()) {
      const q = step(id), o = q && q.s && see(id); if (!o || !o.stage || !q.ms.tg || q.ms.tg.lat == null || q.ms.tg.kind === 'block') continue;
      const t = G.xz(q.ms.tg), key = q.i + ':' + q.ms.tg.lat + ':' + q.ms.tg.lon; live.add(id);
      let g = stages.get(id); if (g && g.key !== key) { drop(id, g); g = null; }
      if (!g && near(t, K.see) && !(S.now && S.now.id === id)) { g = build(o, t, key, q); if (g) stages.set(id, g); }
      if (g && !near(t, K.see * 1.6)) { drop(id, g); g = null; }
      if (g && !g.taken) idle(g, dt);
    }
    for (const [id, g] of stages) if (!live.has(id) && !g.taken) drop(id, g);
    for (let i = left.length - 1; i >= 0; i--) { const a = left[i]; a.t += dt; if (a.t > 2 && !near(a.o.position, K.away) || a.t > 90) { W.scene.remove(a.o); left.splice(i, 1); } else if (a.o.userData.kind === 'person') W.animate(a.o, 0, dt, a.t < 1.2 ? a.pose : a.then || null); }
  }
  const left = [];   // whoever got something stays a while, and is gone when you are
  function drop(id, g) { for (const o of g.all) W.scene.remove(o); stages.delete(id); }
  function build(o, t, key, q) {
    const st = W.standSpot ? W.standSpot(t.x, t.z, o.stage === 'mail' ? 1 : 0) : { x: t.x, z: t.z, yaw: 0 }, g = { key, kind: o.stage, x: st.x, z: st.z, all: [], t: 0 }, put = (m, x, z, yaw) => { m.position.set(x, gy(x, z), z); m.rotation.y = yaw || 0; W.scene.add(m); g.all.push(m); return m; };
    const h = [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    if (o.stage === 'mail') { g.fig = put(make('mailbox'), st.x, st.z, st.yaw); g.fig.scale.setScalar(CK()); g.flag = make('mailflag'); g.flag.position.set(0, 1.3, 0.12); g.flag.rotation.x = 1.5; g.fig.add(g.flag); }
    else if (o.stage === 'door') { g.fig = put(o.who ? G.makeCastObj(o.who) : person(h % 100000, DOOR[h % 3]), st.x, st.z, st.yaw); g.fig.userData.standYaw = st.yaw; }
    else if (o.stage === 'pigeons') for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 1.2 + (k % 4) * 0.6; put(W.animal('pigeon'), t.x + cos(a) * r, t.z + sin(a) * r, a); }
    else if (o.stage === 'raccoons') for (let k = 0; k < 3; k++) { const a = k * 2.1, r = put(W.animal('cat', 0x77736e), st.x + cos(a) * 0.8, st.z + sin(a) * 0.8, a + 1.4), head = r.userData.head || r, mk = make('mask'); mk.position.set(0, 0.02, -0.12); head.add(mk); const can = put(make('sprayprop'), st.x + cos(a) * 0.5, st.z + sin(a) * 0.5, 0); can.scale.setScalar(1.2); }
    return g.all.length ? g : null;
  }
  function idle(g, dt) {
    g.t += dt; const p = P();
    if (g.kind === 'door') { const d = Math.hypot(p.x - g.x, p.z - g.z); if (d < 16) g.fig.rotation.y += turn(g.fig.rotation.y, yawTo(g.fig.position, p)) * min(1, dt * 5); W.animate(g.fig, 0, dt, d < 16 && d > 5 ? 'wave' : null); }
    else if (g.kind === 'pigeons' || g.kind === 'raccoons') g.all.forEach((o, k) => { if (o.userData.legs || o.userData.kind === 'animal') { W.animate(o, sin(g.t * 0.7 + k) > 0.8 ? 0.6 : 0, dt); o.rotation.x = g.kind === 'pigeons' ? -max(0, sin(g.t * 5 + k * 2)) * 0.35 : 0; if (g.kind === 'raccoons') o.rotation.y += sin(g.t * 1.3 + k) * dt * 0.6; } });
  }

  // ================================================================== the stroller
  const pram = { obj: null, up: null, zz: null, by: null, held: false, still: 0, stir: 0, cryT: 0, yaw: 0 };
  const babyK = (k, i) => G.save.day - k.born <= 12 && (i > 0 || !G.save.m['c8-school']);
  function pramTick(dt) {
    const s = G.save, id = 'c8-stroll', q = step(id), mine = !!(q && q.s && q.s.do === 'walk'), tucked = new Set(); let by = null, fig = null;
    if (s.kids.length) {
      const f = G.rt.followers.find(a => a.who === s.partner), i = s.kids.length - 1, baby = babyK(s.kids[i], i) || mine;
      if (mine && W.ride().mode === 'foot') { by = 'me'; tucked.add(i); } else if (!mine && baby && s.settings.follow.kids && f && f.obj.visible && W.ride().mode !== 'drive') { by = 'them'; fig = f.obj; tucked.add(i); } else if (baby && mine) tucked.add(i);
      for (const a of G.rt.followers) if (a.who === 'kid' || String(a.who).startsWith('kid:')) a.obj.userData.tucked = tucked.has(a.who === 'kid' ? 0 : +a.who.slice(4));
    }
    if (pram.fig && pram.fig !== fig) { delete pram.fig.userData.after; pram.fig = null; } if (fig && !pram.fig) { pram.fig = fig; fig.userData.after = u => { if (!u.armL || !u.elbowL) return; u.armL.rotation.set(0.86, 0, 0.05); u.armR.rotation.set(0.86, 0, -0.05); u.elbowL.rotation.set(0.42, 0, 0); u.elbowR.rotation.set(0.42, 0, 0); }; }
    if (!by) { if (pram.obj) { W.scene.remove(pram.obj); pram.obj = null; } pram.by = null; pram.held = false; return; }
    if (!pram.obj) { const g = pram.obj = new THREE.Group(), b = make('stroller'); g.add(b); for (const k of ['up', 'zz']) { const o = pram[k] = make('baby' + k); o.position.set(0, 0.78, -0.02); o.rotation.x = 0.12; g.add(o); } g.scale.setScalar(CK()); W.scene.add(g); pram.fresh = true; }
    pram.by = by; const y = by === 'me' ? W.player.face : fig.rotation.y, at = by === 'me' ? P() : fig.position, o = pram.obj.position, free = by === 'me' && (!W.player.grounded || W.player.climb || W.player.dodge || W.tether);
    const d = 0.98 * CK(), x = at.x - sin(y) * d, z = at.z - cos(y) * d;
    pram.held = !free && Math.hypot(o.x - x, o.z - z) < 1.2;
    if (pram.fresh || !free) { const far = Math.hypot(o.x - x, o.z - z), k = pram.fresh || far > 25 ? 1 : min(1, dt * (far > 1.2 ? 4 : 22)); if (k === 1 && !pram.fresh) W.burst(x, gy(x, z) + 0.6, z, '💨', 3, { spread: 1.5, up: 0.5 }); o.x += (x - o.x) * k; o.z += (z - o.z) * k; pram.obj.rotation.y += turn(pram.obj.rotation.y, y) * k; pram.fresh = false; }   // jump and it waits; then it comes rolling
    const ground = gy(o.x, o.z), moving = by === 'me' ? W.player.speed > 0.6 : !!(W.followers().find(a => a.obj === fig) || {}).speed; o.y = ground; const t = G.rt.t; pram.obj.rotation.z = moving ? sin(t * 11) * 0.012 : 0;
    // how sleepy: from crying to fast asleep along the walk
    const k = mine ? clamp((W.player.footMoved - q.ms.b) / q.s.m, 0, 1) : 1, mood = k < K.cry ? 'cry' : k < K.calm ? 'calm' : k < K.yawn ? 'yawn' : 'asleep';
    if (mine && !moving) pram.still += dt; else pram.still = 0;
    pram.stir = max(0, pram.stir - dt); const fuss = mine && k < K.yawn && pram.still > K.fuss || pram.stir > 0, zz = !fuss && (mood === 'asleep' || mood === 'yawn' && sin(t * 0.9) < -0.2);
    pram.mood = fuss ? 'cry' : mood; pram.up.visible = !zz; pram.zz.visible = zz;
    const b = zz ? pram.zz : pram.up; b.scale.y = 1 + sin(t * (zz ? 1.6 : 3)) * (zz ? 0.05 : 0.02); b.rotation.z = pram.mood === 'cry' ? sin(t * 14) * 0.09 : 0;
    if ((pram.cryT -= dt) > 0 || calm()) return; const top = o.y + 1.35, tell = (e, n) => W.burst(o.x, top, o.z, e, n || 1, { spread: 0.35, up: 0.9, grav: 0.1, size: 0.42, life: 1.6 });
    if (pram.mood === 'cry') { pram.cryT = 2.2; tell('💧', 3); wail(); if (fuss && mine && pram.still > K.fuss && !pram.told) { pram.told = 1; U.toast(L.baby.still); } else if (Math.random() < 0.5) W.say(pram.obj, pick(L.baby.cry), 1.6); }
    else if (pram.mood === 'calm') { pram.cryT = 7; tell('🙂'); W.say(pram.obj, pick(L.baby.calm), 1.6); synth().chirp(620, 760, 0.12, 'sine', 0.04); }
    else if (pram.mood === 'yawn') { pram.cryT = 4; tell('🥱'); synth().chirp(520, 260, 0.5, 'sine', 0.03); }
    else { pram.cryT = 1.7; tell('💤'); if (mine && !pram.slept) { pram.slept = 1; U.feed('😴', L.baby.asleep); const pf = G.rt.followers.find(a => a.who === s.partner); if (pf) W.say(pf.obj, 'Shh...', 2); } }
  }
  function wail() { const f = synth(); [0, 260, 560].forEach((ms, i) => setTimeout(() => { if (!gone) f.chirp(720 + i * 40, 430, 0.24, 'sawtooth', 0.022); }, ms)); }
  S.scream = () => { wail(); if (pram.obj) { pram.stir = 3; pram.cryT = 0.2; } };   // cft-family.js
  G.hook('onSmash', e => { if (pram.obj && pram.by && e && Math.hypot((e.x || 0) - pram.obj.position.x, (e.z || 0) - pram.obj.position.z) < 14) { if (!pram.stir && pram.mood === 'asleep' && pram.by === 'me') U.toast(L.baby.stir); pram.stir = K.stir; pram.cryT = 0; } }, 'doing');

  // ================================================================== acting it out
  let toSkip = false, sinceT = 0;
  const skip = e => { if (!S.now || !S.now.block || e.repeat || performance.now() - sinceT < 350 || (e.target && e.target.closest && e.target.closest('input,textarea'))) return; toSkip = true; if (e.type === 'keydown' && ['Space', 'KeyE', 'Enter'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); } };
  window.addEventListener('keydown', skip, true); window.addEventListener('pointerdown', skip, true);

  S.done = function (id, s, ms, kind) {
    if (gone || S.now && S.now.block) return S.now ? S.now.promise : null;
    const m = G.getM(id), o = m && L.of(m, m.steps.indexOf(s)); if (!o || o.scene && G.show && !calm()) return null;
    let a = kind ? L.visit[kind] : o.act; if (!a || G.state() !== 'play' || G.dreaming()) return null;
    const T = window.CFT_TEST; if (T && !T.acts) { const g = stages.get(id); if (g) drop(id, g); return null; }   // the other tests have no time for it
    const g = stages.get(id); if (g) { stages.delete(id); g.taken = 1; }
    const fast = !!s.time || danger() || W.ride().mode === 'drive' || !W.player.grounded || U.isOpen() || !!W.cine;
    if (a.mail && !(g && g.fig)) a = Object.assign({}, a, { mail: null, pose: 'dShow', prop: a.mail });
    return act(id, s, o, a, g, fast);
  };

  function act(id, s, o, a, g, fast) {
    const rt = G.rt, body = W.myBody(), me = body.userData, me0 = P().clone(), n = S.now = { id, t: 0, block: !fast, all: [], T: a.secs || K.secs, a, bits: [] };
    let other = null, mine = null, own = false;
    const add = (ob, x, z, yaw) => { ob.position.set(x, gy(x, z), z); ob.rotation.y = yaw || 0; W.scene.add(ob); n.all.push(ob); return ob; };
    // ---- who is with you: the one you brought, somebody at the door, whoever you hand it to, somebody new
    if (s.do === 'escort' && rt.escorts[id]) { mine = rt.escorts[id]; other = mine.obj; }
    else if (g && g.kind === 'door') other = g.fig;
    else if (a.to === 'kid') { const f = rt.followers.find(q => q.who === 'kid'); other = f && !f.obj.userData.tucked ? f.obj : null; if (!other && G.save.kids.length) { other = G.makeCastObj('kid'); own = 'new'; } }
    else if (a.guest) { other = person(Math.random() * 1e6 | 0); own = 'new'; }
    else if (a.give) { const m = G.getM(id); other = G.actorOf(s.who || m.giver, 14); if (!other) { other = person(Math.random() * 1e6 | 0); own = 'new'; } }
    const anim = other && other.userData.kind !== 'person', mail = a.mail && g && g.fig, gap = (mail ? 0.72 : W.TALK_GAP || 1.3), give = a.give === true ? (o.carry ? o.carry[0] : 'parcel') : a.give;
    const pose = a.pose || (mail ? 'dPost' : give ? 'dGive' : 'dShow'), thing = mail ? a.mail : give || a.prop;
    if (fast) { // no time: it is in your hand for a moment, or flies to them, and you run on
      if (thing && !W.aiming) { W.holdUp(thing); n.fastProp = 1; }
      if (other && !anim) { putIn(other, a.withProp || give); left.push({ o: other, t: 0, pose: 'cheer' }); if (a.say && a.say.length) W.say(other, pick(a.say), 2.4); }
      if (g) for (const ob of g.all) if (ob !== other) left.push({ o: ob, t: 0 });
      n.T = L.quick; fx(a, P()); S.now = Object.assign(n, { block: false, me }); n.promise = null; return null;
    }
    // ---- everybody takes their place
    const was = rt.busy; rt.busy = true; toSkip = false; sinceT = performance.now(); n.hide = !!give || !!mail || pose === 'dPut' || (o.carry && a.prop === o.carry[0]);
    const cam0 = W.camera.position.clone(), look0 = W.camera.getWorldDirection(V3(0, 0, 0)).multiplyScalar(4).add(cam0), fov0 = W.camera.fov;
    let p1 = me0.clone(), face = W.player.face, ot = null;
    const camAz = Math.atan2(cam0.x - me0.x, cam0.z - me0.z);
    if (mail || g && g.kind === 'door') { const f0 = W.player.face; if (W.stageBefore(other || mail, gap)) { p1 = P().clone(); face = W.player.face; P().copy(me0); W.player.face = f0; } else { face = yawTo(me0, (other || mail).position); } }
    else if (other) { // they come to you
      const sit = a.beside; let best = null;
      for (const d of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const y = face + (sit ? -1.57 : 0) + d, x = me0.x - sin(y) * (sit ? 0.75 : gap), z = me0.z - cos(y) * (sit ? 0.75 : gap); if (W.clearAt(x, z, 0.35) && !(W.carAt && W.carAt(x, z, 0.2))) { best = { x, z, y }; break; } }
      best = best || { x: me0.x - sin(face) * gap, z: me0.z - cos(face) * gap, y: face };
      ot = { x0: other.position.x, z0: other.position.z, x: best.x, z: best.z }; if (own === 'new') { add(other, best.x - sin(best.y) * 1.6, best.z - cos(best.y) * 1.6, best.y + Math.PI); n.all.pop(); ot.x0 = other.position.x; ot.z0 = other.position.z; }
      if (!sit) face = yawTo(me0, best); ot.yaw = sit ? face : face + Math.PI;
    } else face = camAz + Math.PI + (a.set || a.birds || a.kite ? 0.9 : 0.45);   // nobody else: you turn half towards the camera
    const far = Math.hypot(p1.x - me0.x, p1.z - me0.z), go = min(1.1, far / 5), come = ot ? min(1.2, Math.hypot(ot.x - ot.x0, ot.z - ot.z0) / 3.2) : 0, t0 = max(go, come);
    if (other) other.userData.doing = { pose: null, speed: 0 };
    // ---- the camera: a step to the side, so hands and faces show
    const cx = other || mail ? (p1.x + (ot ? ot.x : (other || mail).position.x)) / 2 : p1.x, cz = other || mail ? (p1.z + (ot ? ot.z : (other || mail).position.z)) / 2 : p1.z, cy = gy(cx, cz), D0 = Math.hypot(cam0.x - cx, cam0.z - cz), az0 = Math.atan2(cam0.x - cx, cam0.z - cz);
    let az = az0 + 0.3; if (other || mail) { const ax = face + Math.PI / 2, l = a.beside ? [face + Math.PI + 0.35, face + 2.4, face - 2.4] : [ax, ax + Math.PI, ax + 0.5, ax + Math.PI - 0.5]; az = l.slice().sort((q, w) => abs(turn(az0, q)) - abs(turn(az0, w)))[0]; if (!a.beside) az += turn(az, az0) * 0.25; }
    const R = a.kite ? 5 : a.birds || a.set ? 4 : other ? 3.5 : 3.1; let dist = R; { const h = W.rayCast && W.rayCast(cx, cy + 1.3, cz, sin(az), 0.12, cos(az), R + 0.3, 0.3); if (h && h.d < R + 0.3) dist = max(1.4, h.d - 0.35); }
    const total = t0 + n.T, daz = turn(az0, az);
    let fin; n.promise = new Promise(r => { fin = r; });
    const end = () => {
      if (S.now !== n) return; S.now = null; clearTimeout(guard); rt.busy = was; if (W.cine === n.cine) W.cine = null; W.holdUp(null); W.pose = null; if (!mail && !g) P().copy(p1); else P().copy(p1); W.settle(); W.player.face = W.player.heading = face;
      for (const ob of n.all) W.scene.remove(ob); for (const b of n.bits) W.scene.remove(b);
      if (other) { delete other.userData.doing; const f = rt.followers.some(q => q.obj === other); if (!f && own !== 'new' && mine) { if (!anim) putIn(other, a.withProp); rt.ran.push({ who: mine.who, obj: other, fig: other, t: 0, v: 0 }); W.scene.add(other); } else if (g || own === 'new') left.push({ o: other, t: 0, pose: 'cheer', then: 'cHold' in W.poses ? 'cHold' : null }); }
      if (g) for (const ob of g.all) if (ob !== other) left.push({ o: ob, t: 0 });
      fin();
    };
    const guard = setTimeout(end, (total + 3) * 1000);
    n.hold = thing && !(mail || give) ? thing : null; let phase = 0; me.ct = 0;
    n.step = dt => {
      n.t += dt; const t = n.t, q = t - t0;
      const k = min(1, go ? t / go : 1), p = P(); p.x = me0.x + (p1.x - me0.x) * k; p.z = me0.z + (p1.z - me0.z) * k; p.y = gy(p.x, p.z);
      const walk = go > 0.05 && k < 1, fy = walk ? yawTo(me0, p1) : face; n.face = (n.face == null ? W.player.face : n.face) + turn(n.face == null ? W.player.face : n.face, fy) * min(1, dt * 12); W.player.face = W.player.heading = n.face;
      if (!phase && q >= 0) { phase = 1; me.ct = 0; if (thing) W.holdUp(thing); me.ct = 0; if (a.set) for (const [what, r, ah, ry] of a.set) { const f = face, x = p1.x + cos(f) * r - sin(f) * ah, z = p1.z - sin(f) * r - cos(f) * ah, ob = add(make(what), x, z, f + (ry || 0)); ob.scale.setScalar(CK()); if (pose === 'dPut') { ob.visible = false; n.put = (n.put || []).concat(ob); } } if (a.birds) birds(a.birds); if (a.kite) kite(); if (a.parents) parents(); if (other) { other.userData.ct = 0; if (a.withBack && other.userData.body) { const b = make(a.withBack); other.userData.body.add(b); } if (a.withProp) putIn(other, a.withProp); } }
      if (phase === 1 && q > n.T * 0.42) { phase = 2; fx(a, p1, other); if (give && other) { W.holdUp(null); n.gave = 1; if (!anim) putIn(other, give); G.sfx.pick(); } if (mail) { W.holdUp(null); G.sfx.pick(); synth().noise(0.09, 0.1, 500); if (g.flag) n.flag = 1; } if (n.put) { for (const ob of n.put) ob.visible = true; W.holdUp(null); synth().noise(0.1, 0.12, 180); } if (other && a.say && a.say.length) W.say(other, pick(a.say), 2.6); }
      if (n.flag && g.flag.rotation.x > 0) g.flag.rotation.x = max(0, g.flag.rotation.x - dt * 6);
      if (other) { const kk = ot ? min(1, come ? t / come : 1) : 1, moving = ot && kk < 1; if (ot) { const x = ot.x0 + (ot.x - ot.x0) * kk, z = ot.z0 + (ot.z - ot.z0) * kk; other.position.set(x, gy(x, z), z); const y = moving ? yawTo({ x: ot.x0, z: ot.z0 }, ot) : ot.yaw; other.rotation.y += turn(other.rotation.y, y) * min(1, dt * 10); if (!other.parent) W.scene.add(other); } const want = moving ? null : a.with || (give ? (phase > 1 && q > n.T * 0.75 ? 'cheer' : 'dTake') : 'wave'); W.animate(other, moving ? 3.2 : 0, dt, anim ? null : W.poses[want] || !/^[a-z][A-Z]/.test(want || '') ? want : null); }
      for (const f of n.each || []) f(dt, q);
      // the camera goes round the middle and comes back to where it was
      const e = STILL ? 0 : ease(0, K.camIn + 0.25, t) * (1 - ease(total - K.tail, total, t)), A = az0 + daz * e, dd = D0 + (dist - D0) * e, Y = cam0.y + (cy + 1.45 - cam0.y) * e, base = V3(cx + sin(A) * dd, Y, cz + cos(A) * dd), sh = ease(total - K.tail, total, t);
      base.x += (p1.x - me0.x) * sh; base.z += (p1.z - me0.z) * sh; const lk = look0.clone().lerp(V3(cx, cy + (a.kite ? 1.9 : a.birds || pose === 'ground' ? 0.7 : 1.05), cz), e); lk.x += (p1.x - me0.x) * sh; lk.z += (p1.z - me0.z) * sh;
      n.cine = W.cine = { pos: base, look: lk, fov: fov0 + (42 - fov0) * e, face: n.face, pose: walk ? null : q >= 0 ? pose : null, speed: walk ? 5 : 0, still: true };
      if (t >= total || toSkip) end();
    };
    n.each = [];
    const birds = c => { const l = []; for (let k = 0; k < c; k++) { const an = k * 2.4, r = 0.9 + (k % 4) * 0.4, f = face, x = p1.x - sin(f) * 1.6 + cos(an) * r, z = p1.z - cos(f) * 1.6 + sin(an) * r, b = add(W.animal('pigeon'), x, z, an); l.push({ b, x, z, y: gy(x, z), d: k * 0.12, an }); } n.each.push((dt, q) => { for (const b of l) { const inn = ease(b.d, b.d + 0.9, q), out = ease(n.T - 0.6, n.T, q), u = (1 - inn) + out; b.b.position.set(b.x + cos(b.an) * u * 4, b.y + u * u * 3.5, b.z + sin(b.an) * u * 4); W.animate(b.b, u > 0.05 ? 3 : 0, dt); b.b.rotation.x = u > 0.05 ? 0.2 : -max(0, sin(q * 9 + b.an)) * 0.55; } if (q % 0.7 < dt) W.burst(p1.x - sin(face) * 1.2, p1.y + 0.7, p1.z - cos(face) * 1.2, '🥖', 1, { spread: 1, up: 0.8, size: 0.16, life: 0.6 }); }); };
    const kite = () => { const kt = make('kite'), str = make('line'); W.scene.add(kt); W.scene.add(str); n.bits.push(kt, str); const h = V3(0, 0, 0); n.each.push((dt, q) => { const up = ease(0, 2, q), sw = sin(q * 1.7) * 1.1, f = face; kt.position.set(p1.x - sin(f) * (1 + 2.4 * up) + cos(f) * sw, p1.y + 1.2 + 2.6 * up + sin(q * 2.3) * 0.2, p1.z - cos(f) * (1 + 2.4 * up) - sin(f) * sw); kt.rotation.set(0.35, az, sin(q * 1.7) * 0.35); body.userData.handR.getWorldPosition(h); str.position.copy(h); const d = kt.position.clone().sub(h), len = d.length(); str.scale.set(1, len, 1); str.quaternion.setFromUnitVectors(V3(0, 1, 0), d.divideScalar(len)); }); };
    const parents = () => { const l = [0, 1].map(k => { const o2 = person(4000 + (Math.random() * 900 | 0) + k), y = ot.yaw + (k ? 0.5 : -0.5); const x = ot.x + cos(face) * (k ? 0.85 : -0.85), z = ot.z - sin(face) * (k ? 0.85 : -0.85); add(o2, x, z, y); n.all.pop(); return { o: o2, x, z }; }); n.each.push((dt) => { for (const q2 of l) { q2.o.rotation.y = yawTo(q2.o.position, other.position); W.animate(q2.o, 0, dt, 'sGasp' in W.poses ? 'sGasp' : 'cheer'); } }); for (const q2 of l) left.push({ o: q2.o, t: 0, pose: 'cheer' }); };
    n.step(0.001);
    return n.promise;
  }
  function fx(a, p, other) { const x = other ? (p.x + other.position.x) / 2 : p.x, z = other ? (p.z + other.position.z) / 2 : p.z, y = gy(x, z) + 1.75; (a.fx || []).forEach((e, i) => setTimeout(() => { if (!gone) W.burst(x, y, z, e, 2, { spread: 0.7, up: 1.6, grav: 0.8, size: 0.4, life: 1.3 }); }, i * 180)); }

  // somebody signs: their name goes on your clipboard
  S.signed = ped => { const o = G.activeMissions().map(see).find(q => q && q.sign); if (!o || !ped || !ped.obj) return; W.holdPed(ped, 2.4, 'dSign'); const q = ped.obj.position; W.burst(q.x, q.y + 1.9, q.z, '✍️', 2, { spread: 0.6, up: 1.2, size: 0.4 }); if (!W.pose) { W.pose = 'dGive'; setTimeout(() => { if (W.pose === 'dGive') W.pose = null; }, 1500); } };

  S.tick = function (dt, still) {
    const n = S.now;
    if (n) { if (n.block) n.step(min(dt, 0.05)); else { n.t += dt; if (n.t > n.T) { S.now = null; if (n.fastProp) W.holdUp(null); } } }
    if (still && !n) return;
    carryTick(); stageTick(dt); if (!(n && n.block)) pramTick(dt);
  };
  S.state = () => ({ carry: cr.obj ? cr.kind : null, how: cr.how, stage: [...stages.values()].map(g => g.kind), pram: !!pram.obj, by: pram.by, held: pram.held, baby: pram.obj ? { mood: pram.mood, asleep: pram.zz.visible } : null, now: S.now && S.now.id, left: left.length });
  S.pram = () => pram.obj;
  S.destroy = function () { gone = true; window.removeEventListener('keydown', skip, true); window.removeEventListener('pointerdown', skip, true); W.onPose = null; if (S.now && S.now.block) { W.cine = null; } off(cr.obj); if (pram.obj) W.scene.remove(pram.obj); for (const [id, g] of stages) drop(id, g); for (const a of left) W.scene.remove(a.o); };
  return S;
} };
})();
