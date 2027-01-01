/* City Fun Time: the five needs (2026-12-26). The user: "for the stakes I need to implement a Maslow's pyramid ... at each chapter
   you start calm, with low monsters, and as you get through the missions the world gets more stressful and chaotic with monsters.
   But then you deal with it. And then the comments get better from neighbours and passers-by." And the hidden message: only you
   see the figments; in the end you figure that out and the world is calm and full of colour. Texts, spines and numbers:
   D.LIFE (cft-content.js). RULE: nobody but you ever sees a figment; never name an illness; people, sleep and help do the healing.

   Six stages (💵 get by, 🔑 a home, 💼 work, 🤝 people, 👑 yourself, 🌅 the volume down). A stage is its spine of missions. How
   far you are in it = how loud the figments get (L.stress, 0..1): fewer or more of them (L.figMul, read by cft-fun), which crazy
   things are out (L.allow, asked by cft-camp K.allow), how grey the picture is (W.moodSat), what passers-by say (L.street). Finish
   the spine and it is quiet again. The map only shows missions of the stages you reached, the spine first (L.pick, asked by
   cft-camp K.capOpen). Once per stage: a card at the start (start), a quiet talk halfway (low), a card at the end (end).
   Stage 6 is the ending: you sit down next to the last one (counter sat_with), L.healed(): full colour everywhere, no figments.
   save.life.loud = true (phone -> Campaign) lets them back in for whoever misses the fights.

   const L = CFTLife.attach(G, api)   by cft-game.js (G.life = L), after G.story. api: {bump}
   L.on() (off in the opening dream and in tests without CFT_TEST.campaign) · L.stage() · L.stress() · L.healed() · L.allow(id) ->
   true | false | null · L.figMul(night) · L.pick(ids) · L.stageOf(missionId) · L.street() -> a line or null · L.goal() ·
   L.interaction(p) · L.call() (a bad day: once a day somebody helps, LI.CALL) · L.woke() (after sleep) · L.wrecked() · L.summary() · L.chip() · L.toggleLoud() · L.pyramid(stage, done) -> html · L.tick(dt, paused) · L.destroy()
   State: save.life {n (the stage we last told you about), start/low/end {stage: day}, wild {id: 1}, skip {id: 1} (older lives), loud, call (day of the last call), nap (day of the first night)}. Counters: sat_with, calls, nods. Tests: tools/live/lifetest.js. */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, F = G.fun, LI = D.LIFE, ST = LI.STAGES;
  const save = () => G.save, P = () => W.player.pos;
  const pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a);
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const L = {};
  let alive = true, calcT = 0, stage = 1, done = 0, total = 1, stress = 0, healed = false, talking = false, freeT = 0, thoughtT = rnd(40, 80), wreckT = 0, wreckSay = 0, last = null, newsT = 0, mood = 1;
  const bypass = () => !!(window.CFT_TEST && !window.CFT_TEST.campaign);
  const veteran = () => !!(save().camp && save().camp.veteran);
  const isDone = id => { const q = save().m[id]; return !!q && q.s === 'done'; };

  function st() {
    const s = save();
    if (!s.life || typeof s.life !== 'object') s.life = {};
    const l = s.life;
    for (const k of ['start', 'low', 'end', 'wild', 'skip']) if (!l[k] || typeof l[k] !== 'object') l[k] = {};
    return l;
  }
  L.on = () => !bypass() && !(G.camp && G.camp.introPending());

  // ------------------------------------------------------------------ which need a mission belongs to, and where you are
  const SM = {};
  L.stageOf = function (id) {
    if (SM[id]) return SM[id];
    const m = G.MISSION[id]; if (!m || m.blk) return 1;
    const sp = ST.find(x => x.spine.includes(id));
    let n = sp ? sp.id : LI.AT[id] || LI.CH[m.ch] || 1;
    SM[id] = n;
    if (!sp) for (const r of (m.req && m.req.m) || []) n = Math.max(n, L.stageOf(r));
    return (SM[id] = n);
  };
  function calc() {
    const sk = st().skip, last = ST[ST.length - 1].spine, over = isDone('z-pan'), got = id => isDone(id) || !!sk[id] || (over && last.includes(id));   // skip: what an older life had walked past already; and a life that has put the pan down stays healed, also when later chapters got more missions
    let i = 0;
    while (i < ST.length && ST[i].spine.every(got)) i++;
    healed = i >= ST.length;
    const s = ST[Math.min(i, ST.length - 1)];
    stage = s.id; total = s.spine.length; done = s.spine.filter(got).length;
    // half a mission counts too: it gets louder while you are on it, not only when you hand it in
    const half = s.spine.some(id => !isDone(id) && save().m[id] && save().m[id].s === 'active') ? 0.5 : 0;
    stress = healed ? 0 : s.peak * Math.min(1, (done + half) / Math.max(1, total - 0.5));
  }
  L.stage = () => stage; L.stress = () => (L.on() ? now() : 1); L.healed = () => healed && !bypass(); L.calc = calc;
  L.quiet = () => L.healed() && !st().loud;

  // ------------------------------------------------------------------ what is out there
  let eased = -1e9;   // a call to somebody helps until then
  const now = () => stress * (eased > G.rt.t ? LI.CALL.to : 1);
  const NICE = id => { const w = LI.WILD[id]; return !!w && w[3] === 'keep'; };
  // the last three missions are quiet ones: nothing weird, no presents, no events around them
  L.hush = () => L.on() && (talking || L.last().some(id => save().m[id] && save().m[id].s === 'active'));
  L.last = () => ST[ST.length - 1].spine;
  L.allow = function (id) {
    if (!L.on()) return null;
    const w = LI.WILD[id]; if (!w) return true;
    if (!st().loud && L.last().some(q => save().m[q] && save().m[q].s === 'active')) return id === 'critters' || id === 'toys';
    if (id === 'outposts' && G.blocks && G.blocks.fights()) return true;   // a villain's block has its own trouble, whatever your week is like
    if (healed) return NICE(id) || id === 'events' || !!st().loud;
    if (veteran()) return true;
    if (w[3] === 'keep' && st().wild[id]) return true;
    return stage < w[0] ? false : now() >= (stage === w[0] ? w[1] : w[2]);
  };
  L.figMul = function () {
    if (!L.on()) return 1;
    if (healed) return st().loud ? 1 : 0;
    if (save().m['z-pan'] && save().m['z-pan'].s === 'active') return 0;   // tonight there is only one
    if (veteran()) return 1;
    return stage === 6 ? LI.FIG[0] : LI.FIG[0] + (LI.FIG[1] - LI.FIG[0]) * now();
  };
  // the missions the map shows: this stage's spine first, then what is left from before; never a later need
  const MIDX = {}; D.MISSIONS.forEach((m, i) => { MIDX[m.id] = i; });
  L.pick = function (all, c) {
    calc();
    const s = ST[stage - 1], mine = id => !!G.MISSION[id], vil = id => mine(id) && !!G.MISSION[id].vil;
    const over = id => !!G.blocks && G.blocks.on() && mine(id) && G.blocks.of(id) !== 'home';   // another block's: G.blocks.pick has chosen already
    const story = all.filter(id => mine(id) && !vil(id) && !over(id) && L.stageOf(id) <= stage), other = all.filter(id => !mine(id) || over(id) || (vil(id) && L.stageOf(id) <= stage));
    const act = G.activeMissions().filter(id => mine(id) && !vil(id) && !over(id)), onSpine = act.some(id => s.spine.includes(id));
    const cap = L.cap(), room = Math.max(onSpine ? 0 : 1, cap - act.length);
    const next = story.filter(id => s.spine.includes(id)).sort((a, b) => s.spine.indexOf(a) - s.spine.indexOf(b)), set = new Set(story);
    c.shown = c.shown.filter(id => set.has(id));   // what is on the map stays there until you take it
    const out = onSpine ? [] : next.slice(0, 1);   // the next step of your life is always on the map
    for (const id of c.shown) if (out.length < room && !out.includes(id)) out.push(id);
    for (const id of next.concat(story.sort((a, b) => MIDX[a] - MIDX[b]))) { if (out.length >= room) break; if (!out.includes(id)) out.push(id); }
    c.shown = out.slice();
    return out.concat(other);
  };
  // in the last chapter the arrow follows the story, not whoever stands nearest
  L.next = () => (L.on() && stage === ST.length && !healed ? L.last().find(id => !isDone(id)) : null);
  L.cap = () => (isDone('c1-couch') ? LI.CAP[stage] : LI.CAP[0]);

  // ------------------------------------------------------------------ what people say when they pass you
  let lastSaid = '';
  L.street = function () {
    if (!L.on()) return null;
    const s = ST[stage - 1], list = healed ? LI.HEALED : stress >= 0.42 ? s.tense : s.calm;
    let t = pick(list); if (t === lastSaid) t = pick(list);
    return (lastSaid = t);
  };
  L.loud = () => L.on() && !healed && stress >= 0.42;
  L.warm = () => L.on() && !L.hush() && (healed || stage >= 4);   // people know you by now: selfies, presents, flirts

  // ------------------------------------------------------------------ the pyramid (the cards, the phone)
  L.pyramid = function (now, upTo) {
    return '<div class="cft-pyr" role="img" aria-label="' + esc(ST.slice(0, 5).map(s => s.n + (s.id < upTo ? ': done' : s.id === now ? ': now' : '')).join(', ')) + '">' +
      ST.slice(0, 5).reverse().map(s => '<div class="' + (s.id < upTo ? 'done' : s.id === now ? 'now' : '') + '" style="--w:' + (100 - (s.id - 1) * 16) + '%"><span>' + s.e + '</span><b>' + esc(s.n) + '</b></div>').join('') + '</div>';
  };
  function card(s, kind) {
    return new Promise(resolve => {
      const t = s[kind], last6 = s.id === 6, end = kind === 'end';
      const ov = U.overlay('<div class="cft-card cft-lifecard ' + kind + '">' + (last6 && !end ? '' : L.pyramid(end ? 0 : s.id, end ? s.id + 1 : s.id)) +
        '<small>' + (last6 ? s.e + (t[0] === s.n ? '' : ' ' + esc(s.n)) : (end ? '✓ ' : '') + esc(s.need)) + '</small><h3>' + esc(t[0]) + '</h3>' + t.slice(1).map(p => '<p>' + esc(p) + '</p>').join('') +
        (last6 && end ? '<p class="care">If some of this felt familiar: you don\'t have to carry it alone. Tell somebody you trust, or a doctor. It is a brave thing to do, and it helps.</p>' : '') +
        '<button type="button" class="cft-btn primary" data-go>' + (end ? 'Breathe out' : 'Go on') + '</button></div>', 'cft-center cft-lifewrap', { onclose: () => { document.removeEventListener('keydown', key, true); resolve(); } });
      const born = performance.now();
      function key(e) { if (/^(Enter|Space|KeyE|Escape)$/.test(e.code)) { e.preventDefault(); e.stopPropagation(); if (performance.now() - born > 700) ov.close(); } }
      document.addEventListener('keydown', key, true);
      ov.el.querySelector('[data-go]').addEventListener('click', () => ov.close());
    });
  }
  // Max explains the five floors, in pictures (the big scene 'needs:scene', cft-show-scenes.js): 'tour' = all of it, 'step' = the floor you just finished.
  // false: scenes are off (Settings, tests), the cards say it then
  L.tour = async function (mode) {
    if (!G.cine || !G.cine.on || !G.cine.on() || !G.show || !G.show.scenes['needs:scene']) return false;
    const q = G.show.scenes['needs:scene'].plan(G, mode || 'tour');
    await G.cine.play({ who: 'max', raw: q.lines, ctx: {}, kind: 'scene', m: { id: 'needs', title: 'The five floors', mode: mode || 'tour' } });
    st().toured = save().day; G.dirty(); return true;
  };
  const free = () => G.state() === 'play' && !U.isOpen() && !G.rt.busy && !G.rt.race && !G.rt.chase && !W.cine && !W.showOff && !F.dying && W.ride().mode === 'foot' && W.player.grounded && G.storyOn();
  const fighting = () => F.monsters.some(m => !m.dead && Math.hypot(m.x - P().x, m.z - P().z) < 12) || (G.camp && G.camp.megaNear && !!G.camp.megaNear(70));

  // a card never opens over something else (a scene, a sheet, the opening dream): it waits its turn. false = it no longer applies
  async function turn() {
    while (alive && L.on() && !(free() && !U.words.level())) await new Promise(r => setTimeout(r, 150));
    return alive && L.on();
  }
  // a stage is done: the figments go, colour runs out over the city, a card, then the next need
  async function turnPage() {
    const l = st(), s = save(); if (talking) return;
    talking = true;
    try {
      const from = Math.max(1, l.n || 1);
      for (let i = from; i <= ST.length; i++) {
        const q = ST[i - 1], over = i < stage || (healed && i === ST.length);
        if (over && !l.end[i]) {
          l.end[i] = s.day; G.dirty();
          for (const m of F.monsters.slice()) if (!m.guard && !m.outpost) F.removeMonster(m);
          const p = P(); W.colorWave(p.x, p.z, { max: i === 6 ? 900 : 320, life: i === 6 ? 7 : 4 });
          if (G.color) G.color.apply();
          G.addHappy(i === 6 ? 40 : 12); F.heal(9999); if (G.sfx && G.sfx.level) G.sfx.level();
          await new Promise(r => setTimeout(r, window.CFT_TEST ? 30 : 1400));
          G.log(q.need + ' ✓', q.e);
          if (i + 1 < stage || (healed && i < ST.length)) { l.low[i] = l.low[i] || s.day; l.start[i + 1] = l.start[i + 1] || s.day; l.n = i + 1; continue; }   // several at once (an older life): only the newest gets its card
          if (!(await turn())) return;
          await card(q, 'end');
          if (alive && i < 6 && i + 1 === stage) await L.tour(l.toured == null ? 'tour' : 'step');   // the floor turns to gold and you hop on to it
        }
        if (!alive) return;
        l.n = i;
        if (over) continue;
        if (!l.start[i]) { if (!(await turn())) return; l.start[i] = s.day; G.dirty(); if (i !== 1 || !(await L.tour('tour'))) await card(q, 'start'); }   // your first page: Max tells it himself
        break;
      }
      G.dirty(true);
    } finally { talking = false; freeT = 0; }
  }
  // whoever wants a word with you comes up to you (or is there already), and goes again when you walk on
  let guest = null;
  function bring(who) {
    if (guest) { W.scene.remove(guest.obj); guest = null; }
    const p = P(), near = G.actorOf(who, 9); let at = near && near.position;
    if (!at) for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
      const a = W.cam.yaw + t, x = p.x - Math.sin(a) * 2, z = p.z - Math.cos(a) * 2;
      if (!W.clearAt(x, z, 0.5) || W.carAt(x, z, 0.4)) continue;
      const obj = G.makeCastObj(who); obj.position.set(x, W.standAt(x, z), z); obj.rotation.y = Math.atan2(p.x - x, p.z - z) + Math.PI; W.scene.add(obj);
      guest = { obj, t: 0 }; at = obj.position; break;
    }
    if (at) { W.player.face = Math.atan2(at.x - p.x, at.z - p.z) + Math.PI; W.cam.yaw = W.player.face + 0.55; W.cam.pitch = 0.12; }
    return !!at;
  }
  function guestTick(dt) {
    if (!guest) return;
    const g = guest.obj.position, p = P(); if (W.animate) W.animate(guest.obj, 0, dt, null);
    if (!talking) guest.t += dt;
    if (Math.hypot(g.x - p.x, g.z - p.z) > 22 || guest.t > 60) { W.scene.remove(guest.obj); guest = null; }
  }
  // halfway, when it gets loud: somebody who cares notices
  async function lowBeat() {
    const l = st(), q = ST[stage - 1], b = q.low; if (talking || !b) return;
    talking = true; l.low[stage] = save().day; G.dirty();
    try {
      bring(b.who);
      await U.dialog({ who: b.who, lines: b.lines.slice(), ask: { q: '...', opts: b.a.map(a => ({ t: a[0], reply: a[1], good: true })) } });
      if (alive && G.addHappy) G.addHappy(4);
      if (alive && G.addRel) G.addRel(b.who, 4);
    } finally { talking = false; freeT = 0; }
  }

  // ------------------------------------------------------------------ the last night: sit down next to it
  let one = null;
  function oneTick(dt) {
    const want = L.on() && G.wants('sat_with');
    if (one && one.fade != null) { // it gets smaller: it was never very big, only very close
      one.fade += dt; const k = Math.min(1, one.fade / 4), z = one.s0 + (0.42 - one.s0) * (k * k * (3 - 2 * k));
      one.obj.scale.setScalar(z);
      if (one.fade > 26) { W.scene.remove(one.obj); one = null; }
      return;
    }
    if (!want) { if (one) { W.scene.remove(one.obj); one = null; } return; }
    const h0 = save().clock; if (!one && h0 > 5 && h0 < 20.5) { dusk(); return; }
    if (!one) {
      const h = G.homeSpot(), sp = W.randomWalkSpot(h.x, h.z, 35, 90) || W.randomWalkSpot(P().x, P().z, 20, 70); if (!sp) return;
      const obj = W.monster('wisp'); one = { obj, x: sp.x, z: sp.z, s0: 3.4, fade: null, t: 0 };
      obj.userData.size = 3.4; obj.scale.setScalar(3.4); W.scene.add(obj);
    }
    one.t += dt;
    const p = P(); one.obj.position.set(one.x, W.standAt(one.x, one.z) + 0.2 + Math.sin(one.t * 0.9) * 0.15, one.z);
    one.obj.rotation.y = Math.atan2(one.x - p.x, one.z - p.z);   // it looks at you, and does nothing
  }
  // you took her last mission by day: you stay, and help, until it gets dark
  async function dusk() {
    if (talking || !free()) return;
    talking = true;
    try { await U.fade(() => { G.passTime(21 - save().clock); }, 'You help Rosa with the dough until it gets dark. She sings, a little. You don\'t look at the window once.'); } finally { talking = false; }
  }
  // afterwards: some evenings a small one sits near you. You nod at it, it nods back.
  let small = null, smallT = 20;
  function smallTick(dt) {
    const h = save().clock, evening = h >= 19 || h < 5;
    if (small) {
      small.t += dt; const p = P(), d = Math.hypot(small.x - p.x, small.z - p.z);
      small.obj.position.set(small.x, W.standAt(small.x, small.z) + 0.05 + Math.sin(small.t * 1.2) * 0.04, small.z);
      small.obj.rotation.y = Math.atan2(small.x - p.x, small.z - p.z); small.obj.rotation.x = small.nod > 0 ? Math.sin(small.nod * 6) * 0.35 : 0; small.nod -= dt;
      if (d > 90 || !evening || !L.quiet()) { W.scene.remove(small.obj); small = null; smallT = 60; }
      return;
    }
    if (!evening || !L.quiet() || (smallT -= dt) > 0) return;
    smallT = 45; const p = P(), sp = W.randomWalkSpot(p.x, p.z, 12, 30); if (!sp) return;
    const obj = W.monster('wisp'); obj.scale.setScalar(0.42); W.scene.add(obj); small = { obj, x: sp.x, z: sp.z, t: 0, nod: 0 };
  }
  // money is tight at first, and it should feel like something when it isn't (cft-game payOf, addMoney)
  L.pay = () => (!L.on() || healed || veteran() ? 1 : LI.PAY[stage] || 1);
  L.goal = () => (one && one.fade == null ? { x: one.x, z: one.z, label: 'It is waiting', e: '🌫️' } : null);
  L.interaction = function (p) {
    if (small && !(small.nod > 0) && small.seen !== save().day && Math.hypot(small.x - p.x, small.z - p.z) < 3.2) return { t: '👋 Nod at it', fn: () => { small.nod = 1.6; small.seen = save().day; W.say(small.obj, '🌫️ ...', 2, true); U.toast('It nods back.'); G.addHappy(3); api.bump('nods'); } };
    if (!one || one.fade != null || Math.hypot(one.x - p.x, one.z - p.z) > 7) return null;
    return { t: '🪑 Sit down next to it', fn: sitWith };
  };
  // a low camera behind you, a little to the side: you, small, and it, large
  let shotOn = null;
  function shot() {
    const p = P(), f = W.player.face; let best = null;
    for (const [a, d] of [[0.7, 7.5], [-0.7, 7.5], [1.1, 7], [-1.1, 7], [0.3, 7], [-0.3, 7], [0.7, 4.2], [-0.7, 4.2], [0, 4]]) {
      const x = p.x + Math.sin(f + a) * d, z = p.z + Math.cos(f + a) * d; let ok = true;
      for (let k = 1; k <= 6 && ok; k++) { const qx = p.x + (x - p.x) * k / 6, qz = p.z + (z - p.z) * k / 6; ok = W.clearAt(qx, qz, 0.3) && !W.carAt(qx, qz, 0.2); }
      if (ok) { best = { x, z }; break; }
    }
    best = best || { x: p.x + Math.sin(f) * 3, z: p.z + Math.cos(f) * 3 };
    const y = W.groundAt(p.x, p.z);
    shotOn = W.cine = { pos: { x: best.x, y: y + 1.9, z: best.z }, look: { x: (p.x + one.x * 2) / 3, y: y + 1.25, z: (p.z + one.z * 2) / 3 }, fov: 58, face: f, pose: 'ground', still: true };
    U.cineMode(true);
  }
  function shotEnd() { if (!shotOn) return; if (W.cine === shotOn) W.cine = null; shotOn = null; U.cineMode(false); }
  async function sitWith() {
    if (talking || !one) return;
    talking = true;
    try {
      { // on the kerb beside it, and the camera sees you both
        const p = P(), dx = one.x - p.x, dz = one.z - p.z, d = Math.hypot(dx, dz) || 1, x = one.x - dx / d * 2.6, z = one.z - dz / d * 2.6;
        if (d > 2.8 && W.clearAt(x, z, 0.5) && !W.carAt(x, z, 0.4)) W.teleport(x, z);
        W.player.vel.set(0, 0, 0); W.player.face = W.cam.yaw = Math.atan2(dx, dz) + Math.PI; shot();
      }
      const me = save().name, say = (lines, ask) => U.dialog({ name: me, e: '🙂', lines, ask });
      await say(['It is as tall as the street lamps. It always was.', 'You sit down on the kerb. It waits for you to swing. You don\'t.', 'It waits a little longer.'],
        { q: '...', opts: [{ t: 'You must be tired too.', reply: 'Something in it lets go, like a long breath.', good: true }, { t: 'I\'m not going to fight you.', reply: 'It thinks about that for a very long time.', good: true }, { t: '(Say nothing. Just sit.)', reply: 'A tram goes by. A cat goes by. Nobody has to win.', good: true }] });
      if (!alive || !one) return;
      one.fade = 0; W.colorWave(one.x, one.z, { max: 400, life: 6 }); if (G.sfx && G.sfx.done) G.sfx.done();
      await new Promise(r => setTimeout(r, window.CFT_TEST ? 30 : 4200));
      if (!alive) return;
      G.passTime(save().clock > 6.4 ? 30.4 - save().clock : 6.4 - save().clock);
      await say(['It folds down, small, and then smaller. It was never very big. It was only very close.', 'The sky over the roofs is going orange. You didn\'t notice it getting light.']);
      shotEnd(); api.bump('sat_with'); G.dirty(true);
    } finally { talking = false; freeT = 0; shotEnd(); }
  }

  // ------------------------------------------------------------------ the HUD chip, the phone
  L.chip = () => { const s = ST[stage - 1]; return healed ? '🌅 The volume, down' : s.e + ' ' + s.n + ' · ' + done + '/' + total + ' · ' + (n => (n < 0.2 ? 'calm' : n < 0.42 ? 'uneasy' : n < 0.7 ? 'loud' : 'very loud'))(now()); };
  L.summary = () => ({ on: L.on(), stage, done, total, stress, healed, loud: !!st().loud, noise: now(), eased: eased > G.rt.t, call: L.canCall() ? L.callWho() : '', S: ST[stage - 1], stages: ST, told: st().end, missions: ST[stage - 1].spine.map(id => ({ id, t: G.MISSION[id].title, done: isDone(id), now: !!save().m[id] && save().m[id].s === 'active' })), wild: D.CAMPAIGN.WILD.filter(w => L.allow(w.id)) });
  L.toggleLoud = () => { st().loud = !st().loud; if (!st().loud) for (const m of F.monsters.slice()) if (!m.guard && !m.outpost) F.removeMonster(m); if (G.color) G.color.apply(); G.dirty(true); return st().loud; };

  // ------------------------------------------------------------------ the tick
  L.tick = function (dt, paused) {
    if (!alive) return;
    oneTick(dt); smallTick(dt); guestTick(dt);
    // the picture: greyer the louder it is, richer than before once it is quiet for good
    const to = !L.on() ? 1 : L.quiet() ? 1.12 : 1.04 - 0.3 * now(); mood += (to - mood) * Math.min(1, dt * 0.5); W.moodSat = mood;
    const v = !L.on() || healed ? 0 : Math.max(0, Math.min(1, (now() - 0.4) * 1.5)), vs = v.toFixed(2); if (vs !== vigS) { vigS = vs; vig.style.opacity = vs; }
    if (paused) return;
    calcT -= dt;
    if (calcT <= 0) { calcT = 0.5; calc(); if (L.on()) news(); }
    if (!L.on() || !G.storyOn()) { freeT = 0; return; }
    const l = st();
    freeT = free() && !fighting() ? freeT + dt : 0;
    if (freeT > 2.5 && (l.n !== stage || !l.start[stage] || (healed && !l.end[6]))) { turnPage(); return; }
    if (freeT > 5 && !healed && ST[stage - 1].low && !l.low[stage] && l.start[stage] && done / total >= (stage === ST.length ? 0.3 : 0.5) && (stage !== 1 || l.nap || done / total >= 0.75) && !G.wants('sat_with')) { lowBeat(); return; }   // Max tells you about the coat rack after a night on his couch
    // what only you notice
    wreckT -= dt; if (wreckSay > 0 && (wreckSay -= dt) <= 0 && wreckT <= 0) { wreckT = 150; think(LI.WRECKED); }
    thoughtT -= dt; if (thoughtT <= 0) { thoughtT = rnd(80, 160); if (stress >= 0.42 && !fighting() && free()) think(LI.THOUGHTS); }
  };
  // the edges of the picture close in a little when it is loud
  const vig = document.createElement('div'); let vigS = '0'; vig.className = 'cft-loudv'; vig.setAttribute('aria-hidden', 'true'); vig.style.opacity = '0'; U.canvas.parentElement.insertBefore(vig, U.canvas.nextSibling);

  // ------------------------------------------------------------------ a bad day: call somebody
  const lifeline = () => { let who = 'max'; for (const q of ST) if (q.low && st().low[q.id]) who = q.low.who; return who; };
  L.canCall = () => L.on() && !healed && stage >= 2 && stress >= 0.3 && st().call !== save().day;
  L.callWho = () => D.CAST[lifeline()].n;
  L.call = async function () {
    if (!L.canCall()) return false;
    if (talking) { U.toast('📞 One moment. Finish what you\'re doing first.'); return false; }
    const who = lifeline(); talking = true; st().call = save().day; G.dirty();
    try {
      await U.dialog({ who, lines: [pick(LI.CALLS[who])] });
      if (!alive) return false;
      eased = G.rt.t + LI.CALL.mins * 60;
      const p = P(); for (const m of F.monsters.slice()) if (!m.guard && !m.event && Math.hypot(m.x - p.x, m.z - p.z) > 9) F.removeMonster(m);
      W.colorWave(p.x, p.z, { max: 160, life: 3 }); G.addHappy(6); G.addRel(who, 2); api.bump('calls'); U.toast('📞 It gets quieter. You did that by asking.');
    } finally { talking = false; }
    return true;
  };
  // waking up at home (cft-game sleep)
  L.woke = () => { if (!L.on() || G.wants('sat_with')) return; if (stage === 1) st().nap = save().day; const w = LI.WAKE; setTimeout(() => { if (alive) U.feed('🛏️', pick(healed ? w.healed : stress >= 0.42 ? w.loud : w.calm)); }, 900); eased = -1e9; };

  const think = list => { const t = pick(list); W.say(W.avatar, '💭 ' + t, 4, true); };
  L.wrecked = () => { if (L.on() && !healed && wreckSay <= 0) wreckSay = 9; };   // cft-wreck: a building came down
  // a new crazy thing is out for the first time: say so once, one at a time
  function news() {
    const l = st(); if (newsT > G.rt.t || U.isOpen() || G.rt.busy || healed || L.hush()) return;
    const w = D.CAMPAIGN.WILD.find(q => !l.wild[q.id] && L.allow(q.id)); if (!w) return;
    l.wild[w.id] = 1; G.dirty();
    if (last) { newsT = G.rt.t + 25; U.banner(w.e + ' ' + w.n, w.d, 'level'); }
  }

  // ------------------------------------------------------------------ start: a save from before the pyramid
  {
    const l = st(), n = D.CAMPAIGN.WILD.length, tier = G.camp ? G.camp.tier() : 0;
    if (l.n == null && (tier > 0 || veteran())) {   // a life that skipped an optional mission long ago does not fall back to that chapter
      let top = 0; for (const q of ST) if (q.spine.some(id => !/^[sz]-/.test(id) && isDone(id))) top = q.id;
      for (const q of ST) if (q.id < top) for (const id of q.spine) if (!isDone(id)) l.skip[id] = 1;
    }
    calc();
    if (l.n == null && (tier > 0 || veteran())) { // where you already are, without replaying the cards; the nice things you met stay
      for (let i = 1; i < stage; i++) { l.start[i] = l.low[i] = l.end[i] = save().day; }
      l.n = stage; l.start[stage] = l.low[stage] = save().day; D.CAMPAIGN.WILD.slice(0, Math.min(tier, n)).forEach(w => { l.wild[w.id] = 1; });
      if (healed) l.end[6] = save().day;
    }
    if (healed && G.color) G.color.apply('snap');   // the colour module started first and did not know yet
    last = true;
  }

  L.test = { st, turnPage, lowBeat, card, sitWith, news, get talking() { return talking; }, get one() { return one; }, get small() { return small; }, get guest() { return guest; }, bring, set smallT(v) { smallT = v; }, set freeT(v) { freeT = v; } };
  L.destroy = function () { alive = false; for (const q of [one, small, guest]) if (q) W.scene.remove(q.obj); one = small = guest = null; vig.remove(); W.moodSat = 1; };
  return L;
}

window.CFTLife = { attach };
})();
