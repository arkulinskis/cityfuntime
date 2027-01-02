/* City Fun Time: the three villains (the story round, 2026-12-25). The user: "enemies that are a bit more permanent and have
   goals until they are finally defeated ... villains taking over and color scheme changing is a good idea, as long as reclaiming
   doesn't mean redoing all the mini monster fights ... the snail shouldn't end your day but it can eat significant health bars and
   the user should be alerted". Text, cast, missions and numbers: cft-story-data.js (D.STORY). Design notes: docs/dev/modules/cft-story.md.

   What it runs:
   - the takeovers: one villain move per game day (S.newDay). A 2 km block gets a villain's colours over yours (W.setBlockTint: your
     earned colour stays underneath) and six props; pulling down any three gives it back. No fights.
   - the snail: a real position in the save, always walking to you, straight over the houses. Warnings at 70, 28 and 10 m; its touch
     eats 38% of your full health and never the last of it (F.bite). Once a day it asks what today was for and keeps the answer.
   - the mission steps of chapters 11-13: 'choice' (a voiced scene + a decision, kept in save.story.ch) and 'story' (ACTS below).
   - the endings, which change the city for good, and the phone's Villains page (S.view / S.act).

   const S = CFTStory.attach(G, api)   by cft-game.js after G.color (G.story = S). api: {bump, spawnPickup, setBusy, completeStep}
   Steps:  S.begin(id, step, ms) · S.step(id, step, ms, dt) · S.goal(id, step, ms) · S.left(id, step, ms) · S.endAct(id) · S.choice(id, step, place)
   Hooks:  S.tick(dt, paused) · S.interaction(p) · S.meleeHit(p, f, w) · S.shotHit(shot, pos) · S.newDay(parts) · S.onMission(m) · S.onSecret()
           S.castObj(id) · S.markers(list) · S.rects(list) · S.figMul(night) · S.xpMul() · S.speedMul() · S.dmgMul() · S.office() · S.animOffice(...)
   State:  save.story {ch: {key: answer}, blocks: {"bx_bz": {side, day, x: [lat, lon], props: [[lat, lon, down]], need}}, end: {fine, star, club},
           snail: {lat, lon, bites, asked}, diary: [{day, t}], moves, last, quiet, knob, best, helped: [ids], letters: [], pause: {side: day}}
   Tests: tools/live/storytest.js (--story). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, F = G.fun, T = D.STORY, SN = T.SNAIL;
  const LOW = !W.renderer.shadowMap.enabled;
  const STILL = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const save = () => G.save, P = () => W.player.pos;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const testing = () => !!window.CFT_TEST, calm = () => !!(window.CFT_TEST && window.CFT_TEST.calm);
  const word = (t, tone, sub, big) => { if (G.hero) G.hero.word(t, tone, sub, big); };
  const ticker = (t, who, e) => { if (G.hero) G.hero.ticker(t, who, e); else U.feed(e, t); };
  const shake = a => { if (!STILL) W.shake(a); };
  const street = (x, z) => W.streetAt(x, z) || 'the corner';
  const roof = (x, z) => { const r = W.roofAt(x, z); return r == null ? W.standAt(x, z) : r; };
  const xz = a => G.xz({ lat: a[0], lon: a[1] });
  const ll = (x, z) => { const a = G.ll(x, z); return [Math.round(a.lat * 1e6) / 1e6, Math.round(a.lon * 1e6) / 1e6]; };
  const S = { figs: {}, npcs: [], props: {}, megas: {} };   // props / megas: what the other three villains look like (cft-rogues.js)
  let alive = true, slowT = 0, laterList = [];
  const later = (s, fn) => laterList.push([s, fn]);   // seconds of play, not of clock: it waits while a menu is open

  function st() {
    const s = save();
    if (!s.story) s.story = {};
    const q = s.story;
    for (const [k, v] of [['ch', {}], ['blocks', {}], ['end', {}], ['snail', {}], ['diary', []], ['helped', []], ['letters', []], ['pause', {}]]) if (!q[k]) q[k] = v;
    if (typeof q.knob !== 'number') q.knob = 0;
    return q;
  }
  S.state = st;
  const done = id => !!(save().m[id] && save().m[id].s === 'done');
  const active = id => !!(save().m[id] && save().m[id].s === 'active');
  const ended = side => st().end[side];
  // a villain moves by itself once its first mission is behind you, until its line is finished
  const awake = side => done(T.FROM[side]) && !ended(side) && !done(T.LINES[side][5]) && !(st().pause[side] > save().day);
  const text = (t, ctx) => G.text(t, ctx);

  // ------------------------------------------------------------------ shapes (each geometry built once)
  const GEO = W.GEO, GEOS = {}, keep = W.keepGeo || (g => g);
  let VC = null;
  function shape(name, fn) {
    if (!GEOS[name]) { const m = new W.Merge(); fn(m); const o = m.mesh(); GEOS[name] = keep(o.geometry); VC = VC || o.material; }
    const o = new THREE.Mesh(GEOS[name], VC); o.castShadow = !LOW; return W.usePiece(o, 's_' + name);   // the modelled one once it is here (tools/models_sets.py)
  }
  const you = () => { const l = G.playerLook(); return l.model ? W.person(l) : W.realPerson(l, 'player'); };   // the same figure W.setLook gives you
  const GLOW = new THREE.MeshBasicMaterial({ color: 0xffa060, fog: false }), HALO = new THREE.MeshBasicMaterial({ color: 0xff8a5c, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const BALL = keep(new THREE.SphereGeometry(0.5, 16, 12));
  function propModel(side) {
    if (S.props[side]) return S.props[side]();
    const g = new THREE.Group();
    if (side === 'fine') {   // something with a beige sheet over it: whatever it was, it's Fine now
      g.add(shape('sheet', m => {
        m.box(0.09, 2.5, 0.09, 0xb9a98c, -1.05, 1.25, 0); m.box(0.09, 2.5, 0.09, 0xb9a98c, 1.05, 1.25, 0); m.box(2.3, 0.09, 0.09, 0xb9a98c, 0, 2.5, 0);
        for (let i = 0; i < 9; i++) m.box(0.25, 2.0 - (i % 3) * 0.05, 0.05, i % 2 ? 0xb8a37a : 0xc7b38c, -0.96 + i * 0.24, 1.45, (i % 2 ? 0.04 : -0.03));
      }));
      const l = W.label('Fine.', { size: 60, height: 0.62, bg: 'rgba(217,204,180,0)', fg: '#8a7a5c' }); l.position.set(0, 1.55, -0.16); g.add(l);
    } else if (side === 'club') {   // a tanning lamp the size of a tree
      g.add(shape('lamp', m => { m.add(GEO.CYL, 0xf4f1ea, 0, 0.08, 0, 0, 0, 0, 1.0, 0.16, 1.0); m.add(GEO.CYL, 0xffb7c8, 0, 1.5, 0, 0, 0, 0, 0.12, 2.9, 0.12); m.add(GEO.CONE, 0xf4f1ea, 0, 3.35, 0, 0, 0, 0, 1.5, 0.6, 1.5); }));
      const b = new THREE.Mesh(BALL, GLOW); b.scale.setScalar(0.95); b.position.y = 2.95; g.add(b);
      const h = new THREE.Mesh(BALL, HALO); h.scale.setScalar(2.6); h.position.y = 2.9; g.add(h);
    } else {   // The Main Character, in cardboard: the real figure, pressed flat
      const o = you(); o.scale.z *= 0.05; o.scale.x *= 1.15; o.scale.y *= 1.15; g.add(o); g.userData.fig = o;
      g.add(shape('stand', m => { m.box(0.9, 0.05, 0.5, 0xb08a5a, 0, 0.03, 0); m.box(0.06, 0.7, 0.35, 0xb08a5a, 0, 0.36, 0.2, 0.5); }));
      const l = W.label('🌟 ' + save().name.toUpperCase(), { size: 44, height: 0.42, bg: '#ffc21f', fg: '#1f1a3d', border: '#1f1a3d' }); l.position.y = 2.55; g.add(l);
    }
    return g;
  }
  function kioskModel() {
    const g = new THREE.Group();
    g.add(shape('kiosk', m => {
      m.box(2.6, 1.05, 1.5, 0xb8a37a, 0, 0.55, 0); m.box(2.8, 0.08, 1.75, 0xcdbb95, 0, 1.12, 0);
      for (const x of [-1.25, 1.25]) for (const z of [-0.65, 0.65]) m.box(0.08, 1.4, 0.08, 0xb9a98c, x, 1.85, z);
      m.box(3.0, 0.14, 1.95, 0xa8946c, 0, 2.6, 0); m.box(2.5, 1.35, 0.06, 0xc7b38c, 0, 1.85, 0.68);
      m.box(0.5, 0.03, 0.36, 0xffffff, -0.5, 1.18, -0.3, 0, 0.2); m.add(GEO.CYL, 0xe9dfca, 0.7, 1.24, -0.3, 0, 0, 0, 0.14, 0.2, 0.14);
    }));
    const l = W.label('Fine.', { size: 80, height: 0.95, bg: '#e9dfca', fg: '#8a7a5c', border: '#b9a98c' }); l.position.set(0, 3.2, 0); g.add(l);
    return g;
  }
  // the head office: eleven storeys of beige in sensible shoes (drawn 1.7 units tall, cft-camp scales it)
  S.office = function () {
    const g = new THREE.Group();
    const body = shape('office', m => {
      m.box(0.78, 1.25, 0.6, 0xb8a37a, 0, 1.02, 0); m.box(0.86, 0.07, 0.68, 0xb9a98c, 0, 1.68, 0); m.box(0.3, 0.1, 0.3, 0xcbbd9f, 0.12, 1.76, 0.05);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) for (const s of [-1, 1]) m.box(0.09, 0.075, 0.02, (x * 7 + y * 3) % 5 ? 0x8f9aa0 : 0xfff0b0, -0.28 + x * 0.14, 0.52 + y * 0.135, s * 0.305);
      m.box(0.5, 0.16, 0.03, 0xf4eddc, 0, 1.56, -0.32); m.box(0.16, 0.2, 0.03, 0x6b5e48, 0, 0.5, -0.31);
      for (const x of [-0.17, 0.17]) { m.add(GEO.SPHERE, 0xffffff, x, 1.3, -0.31, 0, 0, 0, 0.17, 0.2, 0.06); m.add(GEO.SPHERE, 0x2a2438, x, 1.28, -0.345, 0, 0, 0, 0.07, 0.09, 0.03); m.box(0.2, 0.035, 0.03, 0xb9a98c, x, 1.42, -0.33); }
      m.box(0.07, 0.34, 0.03, 0x8a7a5c, 0, 0.98, -0.32);
    });
    g.add(body);
    const legs = [-1, 1].map(s => { const L = new THREE.Group(); L.position.set(s * 0.2, 0.42, 0); L.add(shape('officeleg', m => { m.box(0.15, 0.4, 0.15, 0xcbbd9f, 0, -0.18, 0); m.box(0.2, 0.09, 0.34, 0x4a4038, 0, -0.38, -0.06); })); g.add(L); return L; });
    const sign = W.label('Fine.', { size: 80, height: 0.17, bg: 'rgba(244,237,220,0)', fg: '#8a7a5c' }); sign.position.set(0, 1.57, -0.41); g.add(sign);
    g.userData = { kind: 'monster', office: true, h: 1.75, legs, phase: 0, hurt: 0 };
    return g;
  };
  S.mega = kind => (S.megas[kind] || S.office)();   // the walking things of cft-camp's megas with def.make
  S.animOffice = function (g, dt, sp) {
    const u = g.userData; u.phase += dt * (1.6 + sp * 1.4); u.hurt = Math.max(0, u.hurt - dt);
    const k = sp > 0.05 ? 0.55 : 0.08;
    u.legs[0].rotation.x = Math.sin(u.phase) * k; u.legs[1].rotation.x = -Math.sin(u.phase) * k;
    g.children[0].rotation.z = Math.sin(u.phase) * 0.035 + (u.hurt > 0 ? Math.sin(u.phase * 40) * 0.05 : 0);
  };
  // one named townsperson (D.CROWD_MODELS id) as their own body; the built figure on low quality
  function body(id, look) {
    const l = Object.assign(W.randomLook(id.charCodeAt(1) * 131), look || {}), M = W.crowdModels ? W.crowdModels() : {};
    if (M[id] && W.modelsOn && W.modelsOn()) { l.model = id; l.mk = 1 / (l.h || 1); }
    return W.person(l);
  }
  // a brand colour washed over a whole person (their clothes, skin and all): [r, g, b, how much]
  function wash(o, w) {
    if (!w) return o;
    const col = new THREE.Vector4(w[0], w[1], w[2], w[3]), seen = new Map();
    const paint = () => {
      o.traverse(q => {
        if (!q.isMesh || q.userData.washed || Array.isArray(q.material) || q.material.transparent || !(q.material.isMeshStandardMaterial || q.material.isMeshLambertMaterial || q.material.isMeshPhongMaterial)) return;
        q.userData.washed = 1;
        let m = seen.get(q.material);
        if (!m) {
          const src = q.material, prev = src.onBeforeCompile, k0 = src.customProgramCacheKey ? src.customProgramCacheKey() : ''; m = src.clone(); seen.set(src, m);
          m.onBeforeCompile = function (sh, r) {
            if (prev) prev.call(this, sh, r);
            sh.uniforms.cftWash = { value: col };
            sh.fragmentShader = 'uniform vec4 cftWash;\n' + sh.fragmentShader.replace('#include <fog_fragment>', '{ float wl = dot(max(gl_FragColor.rgb, 0.0), vec3(0.299, 0.587, 0.114)); gl_FragColor.rgb = mix(gl_FragColor.rgb, wl * cftWash.rgb, cftWash.a); }\n#include <fog_fragment>');
          };
          m.customProgramCacheKey = () => k0 + '|cftwash';
        }
        q.material = m;
      });
    };
    paint();
    let n = 0; const wait = () => { if (!alive || n++ > 60) return; if (W.hasModel(o)) { paint(); return; } setTimeout(wait, 200); };   // the realistic body arrives a moment later
    if (o.userData.modelId) wait();
    return o;
  }
  // the snail is scaled up; its words are not
  function snailSay(text, secs) { const o = snail.obj; W.say(o, text, secs); const sp = o.children[o.children.length - 1]; if (sp && sp.isSprite) { sp.scale.multiplyScalar(0.7 / (o.scale.y || 1)); sp.position.y = 1.55; } }
  // the cast that isn't a person off the shelf (cft-game makeCastObj)
  S.castObj = function (id) {
    const c = D.CAST[id];
    if (!c) return null;
    if (c.me) return wash(you(), c.wash);
    if (c.body) return wash(body(c.body, W.tailor ? W.tailor.style(Object.assign({}, c.look), id) : c.look), c.wash);
    if (c.model === 'snail' && G.chaos) { const o = G.chaos.model('snail'); o.scale.multiplyScalar(2.1); return o; }
    if (c.model === 'goose') return W.monster('goose');
    if (c.model && S.props[c.model]) return S.props[c.model]();
    return null;
  };
  // a figure for a scene that happens right here: stands in front of you, leaves a little after
  function figure(who, x, z) {
    let f = S.figs[who];
    if (!f) { f = S.figs[who] = { who, obj: G.makeCastObj(who), t: 0 }; W.scene.add(f.obj); }
    f.x = x; f.z = z; f.t = 0;
    f.obj.position.set(x, W.standAt(x, z), z);
    f.obj.rotation.y = Math.atan2(x - P().x, z - P().z);
    return f;
  }
  function dropFig(who) { const f = S.figs[who]; if (f) { W.removeObj(f.obj); delete S.figs[who]; } }
  const isPerson = o => !!(o.userData && o.userData.kind === 'person');
  function front(d) { const f = W.player.face || 0, p = P(); const x = p.x - Math.sin(f) * d, z = p.z - Math.cos(f) * d; if (W.clearAt(x, z, 0.4)) return { x, z }; return W.nearestWalk(x, z, 20) || { x: p.x + 1.5, z: p.z }; }
  const actorOf0 = G.actorOf;
  G.actorOf = (who, r) => actorOf0(who, r) || (S.figs[who] && dist(S.figs[who], P()) < (r || 40) ? S.figs[who].obj : null);

  // ------------------------------------------------------------------ scenes and decisions (step 'choice')
  function lines(raw) {   // drops lines about choices you didn't make, fills in the snail's memory
    const c = st().ch, out = [];
    for (const l of raw || []) {
      const m = /^\?(\w+)=(\w+)\|([\s\S]*)$/.exec(l);
      if (m) { if (c[m[1]] === m[2]) out.push(m[3]); }
      else if (l === '{diary}') out.push(...memories());
      else out.push(l);
    }
    return out;
  }
  function memories() {
    const d = st().diary.filter(x => x.t);
    if (!d.length) return ['You never told me. I carried that too. It was quite light.'];
    const from = d.length > 4 ? [d[0], d[Math.floor(d.length / 2)], d[d.length - 2], d[d.length - 1]] : d;
    return from.map(x => 'Day ' + x.day + '. You said: "' + x.t + '."');
  }
  const play = (who, raw, place) => { const l = lines(raw); if (!l.length) return Promise.resolve(); return G.cine ? G.cine.play({ who, raw: l, ctx: { place }, kind: 'scene' }) : U.dialog({ who, lines: l.map(x => text(x, { place })) }); };
  const VIL = { fine: 'fine', star: 'star', evergreen: 'club', adjuster: 'fine', careful: 'care', gwen: 'green', glenn: 'green', buddy: 'buzz' };
  let hereT = 0;
  S.choice = async function (id, step, place) {   // cft-game triggerStep (busy is already on)
    const s = st(), who = step.who, here = step.at === 'here';
    let mine = null;
    if (here && !G.actorOf(who, 12)) { const q = front(2.2); mine = figure(who, q.x, q.z); }
    hereT = 6;
    if (window.CFTCine) for (const l of lines(step.say)) {   // anybody else who speaks is standing there too
      const o = window.CFTCine.speaker(l, who, D, 'scene').id;
      if (o && o !== who && o !== 'narrator' && D.CAST[o] && !G.actorOf(o, 20)) { const q = front(2.6), a = (W.player.face || 0) + Math.PI / 2; const x = q.x + Math.sin(a) * 1.7, z = q.z + Math.cos(a) * 1.7; if (W.clearAt(x, z, 0.3)) figure(o, x, z); }
    }
    await play(who, step.say, place);
    if (step.q) {
      const o = step.opts.map(x => ({ t: text(x.t), v: x.v }));
      if (!here && VIL[who]) o.push({ t: '🌙 Not tonight', v: '' });
      const stop = G.cine ? G.cine.frame(G.actorOf(who, 12)) : () => {};   // both of you in the picture while you decide
      const v = await U.choose({ who: who === 'snail' || who === 'star' ? null : who, name: who === 'snail' || who === 'star' ? D.CAST[who].n : null, e: D.CAST[who].e, text: text(step.q), opts: o });
      stop();
      if (!v) { U.toast(pick(T.KERB)); hereT = 12; return; }
      s.ch[step.key] = v;
      await play(who, step.opts.find(x => x.v === v).reply, place);
      effect(step.key, v);
      G.dirty(true);
    }
    if (mine) mine.t = 1;
    await G.completeStep(id, true);
  };
  function effect(key, v) {
    const s = st(), day = save().day;
    if (key === 'charity' && G.taxman) G.taxman.standing(v === 'auto');   // Rosa's jar (cft-taxman.js)
    if (key === 'kiosk') {
      if (v === 'sign') { s.signed = true; U.feed('🖊️', 'Signed. A small payment every morning for every beige street.'); }
      if (v === 'kevin') { s.kevin = true; s.pause.fine = day + 2; U.feed('🐦', 'The pigeons are now clients. The Adjusters lose two days to paperwork.'); }
      if (v === 'bonk') { s.helmet = true; U.feed('⛑️', 'The next Adjuster will be wearing a helmet.'); }
      const p = P(); takeOver('fine', p.x, p.z, { quiet: true });
    } else if (key === 'door') s.helper = v === 'let';
    else if (key === 'helper') s.helper = v === 'keep';
    else if (key === 'club') { if (v === 'trial') { s.trial = true; U.feed('🧖', 'Free trial started. Billing: every ten to seven.'); } s.lampOff = v === 'lamp'; }
    else if (key === 'fine_end') finish('fine', v);
    else if (key === 'hero_end') finish('star', v);
    else if (key === 'snail_end') finish('club', v);
    else for (const side of ['care', 'green', 'buzz']) if (T.END[side] === key) finish(side, v);
  }
  function finish(side, v) {   // a line is over: its streets come back, and the city keeps the ending
    const s = st();
    s.end[side] = v;
    for (const k of Object.keys(s.blocks)) if (s.blocks[k].side === side) freeBlock(k, true);
    if (side === 'club') { s.trial = false; if (v === 'run') s.snail.runs = (s.snail.runs || 0) + 1; placeSnail(v === 'still' ? 6 : 260, v === 'still' ? 9 : 320); }
    if (side === 'star') s.helper = v === 'let';
    if (side === 'fine') s.signed = false;
    const e = T.ENDS[side][v];
    later(4, () => { U.banner(e[0], e[1], 'done'); W.colorWave(P().x, P().z, { max: 600, life: 4 }); });
    G.log(e[0].replace(/^\S+ /, ''), e[0].split(' ')[0]);
    G.dirty(true);
  }

  // ------------------------------------------------------------------ the takeovers
  const live = {};   // key -> {props: [{obj, x, z, i, fall}], kiosk, npcs, tint}: what stands in the street right now
  const parse = k => k.split('_').map(Number);
  function spots(x, z, n) {
    const out = [];
    for (let k = 0; k < 60 && out.length < n; k++) {
      const gap = k < 40 ? 20 : 9, q = W.randomWalkSpot(x, z, out.length ? 12 : 0, 60 + k * 2, (a, b) => W.clearAt(a, b, 0.8) && out.every(o => Math.hypot(o.x - a, o.z - b) > gap));
      if (q) { const s = W.standSpot ? W.standSpot(q.x, q.z, 0) : q; if (out.every(o => Math.hypot(o.x - s.x, o.z - s.z) > 6)) out.push({ x: s.x, z: s.z }); }
    }
    return out;
  }
  function takeOver(side, x, z, o) {
    o = o || {};
    const s = st(), key = W.blockOf(x, z).key;
    if (s.blocks[key] && s.blocks[key].side !== side) freeBlock(key, true);
    const at = spots(x, z, T.PROPS);
    if (at.length < T.NEED) return null;
    const b = s.blocks[key] = { side, day: save().day, x: ll(at[0].x, at[0].z), props: at.map(q => ll(q.x, q.z).concat(0)), need: T.NEED, street: street(at[0].x, at[0].z) };
    clearLive(key);
    api.bump('takenover');
    if (!o.quiet) {
      const d = T.SIDES[side], line = text(pick(d.moves).replace('{street}', b.street).replace('{n}', at.length));
      U.banner(d.e + ' ' + d.n + ' took this block', line + ' Pull down any ' + b.need + ' ' + d.prop + 's to take it back.', 'fail');
      ticker(line, d.n, d.e); G.log(d.n + ' took the block near ' + b.street, d.e);
      G.sfx.slide();
    }
    G.dirty();
    return b;
  }
  S.takeOver = takeOver;
  const downs = b => b.props.filter(q => q[2]).length;
  const left = b => Math.max(0, b.need - downs(b));
  function clearLive(key) {
    const L = live[key]; if (!L) return;
    for (const p of L.props) W.removeObj(p.obj);
    if (L.kiosk) W.removeObj(L.kiosk);
    for (const n of L.npcs) W.removeObj(n.obj);
    delete live[key];
  }
  function freeBlock(key, quiet) {
    const s = st(), b = s.blocks[key]; if (!b) return;
    const L = live[key], d = T.SIDES[b.side];
    if (L) for (const q of L.props) W.burst(q.x, q.obj.position.y + 1.4, q.z, '🎉', 6, { spread: 2.5, up: 4 });
    clearLive(key);
    delete s.blocks[key];
    if (quiet) return;
    const lv = G.level(), cash = 60 + 15 * lv, xp = 70 + 12 * lv, p = P();
    s.freed = (s.freed || 0) + 1; api.bump('unfined');
    G.addMoney(cash); G.addXp(xp, 'explore'); G.addHappy(4);
    W.colorWave(p.x, p.z, { max: 900, life: 4 });
    U.banner('🌈 ' + d.done, 'The block near ' + b.street + ' is yours again, colours and all. +$' + cash, 'done');
    word(d.done, 'gold', 'the colour was underneath the whole time', true); U.confetti(); G.sfx.done();
    G.dirty(true);
  }
  S.freeBlock = freeBlock;
  function pull(key, i, f) {   // one prop comes down
    const b = st().blocks[key], L = live[key]; if (!b || !b.props[i] || b.props[i][2]) return false;
    const d = T.SIDES[b.side];
    b.props[i][2] = 1; api.bump('pulled');
    const q = L && L.props.find(x => x.i === i);
    if (q) {
      q.fall = 0.01; q.fx = f ? f.x : 0; q.fz = f ? f.z : 1;
      const y = q.obj.position.y;
      W.burst(q.x, y + 1.6, q.z, d.puff || (b.side === 'fine' ? '🧻' : b.side === 'club' ? '✨' : '📦'), 8, { spread: 3, up: 4 });
      W.burst(q.x, y + 1.2, q.z, '🎨', 5, { spread: 2.5, up: 4 });
      W.pop(q.x, y + 3, q.z, d.word || (b.side === 'fine' ? 'RRRIP!' : b.side === 'club' ? 'POP!' : 'FLOP!'), d.col, 1.2);
      W.colorWave(q.x, q.z, { max: 90, life: 1.6 });
    }
    shake(0.2); G.sfx.bonk(); G.sfx.pick();
    const n = left(b);
    if (n) U.feed(d.e, n + ' more ' + d.prop + (n > 1 ? 's' : '') + ' to go'); else later(0.7, () => freeBlock(key));
    G.dirty();
    return true;
  }
  S.pull = pull;
  // what stands around in the taken blocks near you, and its colours
  const tints = {};
  function blocksTick(dt, slow) {
    const s = st(), p = P(), dream = G.dreaming(), wash = (G.blocks && G.blocks.wash) || {};   // a story's own block wears a hint of its colour (cft-blocks.js)
    for (const k in wash) if (!s.blocks[k] && (!tints[k] || (tints[k].t !== wash[k] && tints[k].k < 0.01))) tints[k] = { k: 0, t: wash[k] };
    for (const k in s.blocks) { const t = T.SIDES[s.blocks[k].side].tint; if (!tints[k] || tints[k].t !== t) tints[k] = { k: 0, t }; }   // another villain can take the same block
    for (const k in tints) {   // colours roll in and out over a couple of seconds; your own are untouched underneath
      const b = s.blocks[k], q = tints[k], want = (b || wash[k] === q.t) && !dream ? 1 : 0;
      if (b) q.t = T.SIDES[b.side].tint;
      const k2 = q.k + clamp(want - q.k, -dt * 0.6, dt * 0.45);
      if (k2 !== q.k || q.first === undefined) { q.first = 1; q.k = k2; const [bx, bz] = parse(k); W.setBlockTint(bx, bz, [q.t[0], q.t[1], q.t[2], q.t[3] * q.k]); }
      if (!b && !want && q.k <= 0) delete tints[k];
    }
    const here = s.blocks[W.blockOf(p.x, p.z).key], sk = W.skyTint;
    if (here && !dream) { const c = T.SIDES[here.side].sky; sk.r = c[0]; sk.g = c[1]; sk.b = c[2]; }
    sk.k += clamp((here && !dream ? 0.55 : 0) - sk.k, -dt * 0.3, dt * 0.3);
    if (slow) for (const key in s.blocks) {
      const b = s.blocks[key], c = xz(b.x), d = dist(c, p);
      if (d > 330) { clearLive(key); continue; }
      if (d > 260 || live[key] || dream) continue;
      const L = live[key] = { props: [], npcs: [], kiosk: null, say: 3 };
      b.props.forEach((q, i) => {
        if (q[2]) return;
        const a = xz(q), sp = W.standSpot ? W.standSpot(a.x, a.z, 0) : { x: a.x, z: a.z, yaw: 0 }, obj = propModel(b.side);
        obj.position.set(a.x, W.standAt(a.x, a.z), a.z); obj.rotation.y = sp.yaw || 0; W.scene.add(obj);
        L.props.push({ obj, x: a.x, z: a.z, i, fall: 0 });
      });
      if (b.side === 'fine') { const a = W.nearestWalk(c.x + 5, c.z + 5, 30) || c, sp = W.standSpot ? W.standSpot(a.x, a.z, 2) : a; if (W.clearAt(sp.x, sp.z, 1.2) && L.props.every(q => dist(q, sp) > 3.5)) { L.kiosk = kioskModel(); L.kiosk.position.set(sp.x, W.standAt(sp.x, sp.z), sp.z); L.kiosk.rotation.y = sp.yaw || 0; W.scene.add(L.kiosk); } }
      if (!calm()) for (let i = 0; i < (LOW ? 1 : 2); i++) addNpc(L, b.side, L.props[i * 2] || L.props[0]);
    }
    for (const key in live) {
      const L = live[key], b = s.blocks[key]; if (!b) { clearLive(key); continue; }
      for (let i = L.props.length - 1; i >= 0; i--) {
        const q = L.props[i];
        if (!q.fall) continue;
        q.fall += dt; const e = Math.min(1, q.fall * 2.2);
        if (b.side === 'fine') { q.obj.scale.set(1 + e * 0.4, Math.max(0.03, 1 - e), 1 + e * 0.4); } else if (b.side === 'green') { q.obj.scale.set(Math.max(0.05, 1 - e), 1 + Math.sin(e * 3.14) * 3, 1); } else { q.obj.rotation.x = e * e * 1.5; }   // (a lawn rolls itself up)
        if (q.fall > 1.1) { W.removeObj(q.obj); L.props.splice(i, 1); }
      }
      npcTick(L, b, dt);
    }
  }
  // the staff: they never run, never fight, and have something to say about it
  function addNpc(L, side, at) {
    if (!at) return;
    const a = W.agentOn(at.x, at.z, false); if (!a) return;
    const d = T.SIDES[side], obj = side === 'fine' ? S.castObj('adjuster') : wash(body(d.staff[L.npcs.length % d.staff.length]), d.wash);
    if (side === 'fine' && st().helmet) { const h = shape('helmet', m => { m.add(GEO.SPHERE, 0xd9ccb4, 0, 0, 0, 0, 0, 0, 0.36, 0.3, 0.4); m.box(0.4, 0.04, 0.5, 0xb9a98c, 0, -0.05, 0); }); h.position.y = 1.74; obj.add(h); }
    W.scene.add(obj);
    L.npcs.push({ obj, a, say: rnd(2, 6), stun: 0, x: at.x, z: at.z });
  }
  function npcTick(L, b, dt) {
    const p = P(), d = T.SIDES[b.side];
    for (const n of L.npcs) {
      if (n.stun > 0) { n.stun -= dt; n.obj.rotation.y += dt * 8; W.animate(n.obj, 0, dt); continue; }
      const near = dist(n, p) < 3.4;
      if (!near) W.agentAdvance(n.a, 0.8 * dt, false);
      const q = W.agentPoint(n.a); n.x = q.x; n.z = q.z; n.obj.position.set(q.x, q.y, q.z);
      n.obj.rotation.y = near ? Math.atan2(q.x - p.x, q.z - p.z) : Math.atan2(-q.ux, -q.uz);
      W.animate(n.obj, near ? 0 : 0.8, dt);
      n.say -= dt; if (n.say <= 0 && dist(n, p) < 22) { n.say = rnd(7, 13); W.say(n.obj, pick(d.npc), 3.4); }
    }
    L.say -= dt;
    if (L.say <= 0) { L.say = rnd(6, 11); const o = W.blockOf(p.x, p.z).key; const q = st().blocks[o] === b && W.nearestPed(p.x, p.z, 14); if (q) W.say(q.obj, pick(d.say), 2.6); }
  }

  // ------------------------------------------------------------------ one move a day
  S.newDay = function (parts) {
    const s = st(), lv = G.level();
    if (s.signed) { const n = Object.values(s.blocks).filter(b => b.side === 'fine').length; if (n) { const c = Math.round(T.PAY * n * (1 + lv * 0.08)); G.earn(c); parts.push('🤍 Fine, Inc. +' + G.fmt$(c)); } }
    if (s.trial) { const c = Math.min(7, save().money); save().money -= c; parts.push('🧖 Evergreen Club -$7'); }
    if (s.end.fine === 'street') { G.addHappy(8); parts.push('🎺 Mo played you awake'); }
    if (s.end.star === 'swap') G.addHappy(-3);
    if (s.end.star === 'home') { G.addHappy(3); parts.push('🍽️ one clean dish'); }
    if (s.end.green === 'pot') { G.addHappy(5); parts.push('🪴 your own side of the street'); }
    if (s.end.buzz === 'one') { G.addHappy(6); parts.push('📞 somebody rang, just to say hey'); }
    const gift = (e, t) => { const c = 20 + 8 * lv; G.earn(c); parts.push(e + ' ' + t + ' +' + G.fmt$(c)); };
    if (s.end.green === 'door') gift('🥧', 'on your doorstep');
    if (s.end.buzz === 'steps') gift('🪜', 'from the brothers');
    if (s.end.care === 'tuesday' && save().day % 7 === 2) { const c = 90 + 30 * lv; G.earn(c); parts.push('🦺 You counted the cones +' + G.fmt$(c)); }
    if (s.quiet || G.dreaming() || calm() && !S.force) return;
    if (s.end.star === 'let') help(parts);
    const sides = Object.keys(T.SIDES).filter(awake);
    if (!sides.length) return;
    const side = sides.filter(x => x !== s.last)[0] && Math.random() < 0.8 ? pick(sides.filter(x => x !== s.last)) : pick(sides);
    s.last = side; s.moves = (s.moves || 0) + 1;
    later(testing() ? 0.1 : 9, () => move(side, parts));   // the villains start after breakfast, not on top of the morning banner
  };
  function move(side) {
    const s = st(), p = P();
    if (side === 'star') {   // the Main Character has four things they do for you
      const opts = ['block'];
      if (s.helper && helpable().length) opts.push('help', 'help');
      const b = save().stunt && save().stunt.best;
      if (b && b.pts > 0 && !(s.best > b.pts)) opts.push('record', 'record');
      if (save().partner && s.dateDay !== undefined ? day() - s.dateDay > 5 : save().partner) opts.push('date');
      const m = pick(opts);
      if (m === 'help') { const q = []; help(q); return; }
      if (m === 'record') { s.best = b.pts + 1; const l = pick(T.RECORD).replace('{a}', s.best.toLocaleString()).replace('{b}', b.pts.toLocaleString()); U.banner('🌟 Second place!', l + ' Beat it whenever you like.', 'fail'); s.today = l; G.dirty(); return; }
      if (m === 'date') { s.dateDay = day(); const l = pick(T.DATE).split('{p}').join(D.CAST[save().partner].n); U.banner('🌟 They took your date', l, 'friend'); s.today = l; G.addRel(save().partner, 3); G.dirty(); return; }
    }
    const max = T.MAX_BLOCKS + (s.signed ? 1 : 0);
    if (!(G.blocks && G.blocks.on()) && Object.keys(s.blocks).length >= max) { s.today = T.SIDES[side].n + ' has more streets than it can fold. No new ones today.'; return; }
    for (let i = 0; i < 6; i++) {   // the block you're in, or the one next door
      const q = W.randomWalkSpot(p.x, p.z, 40 + i * 40, 160 + i * 80); if (!q || s.blocks[W.blockOf(q.x, q.z).key] || (G.blocks && !G.blocks.mayTake(side, W.blockOf(q.x, q.z).key, Object.keys(s.blocks)))) continue;
      const b = takeOver(side, q.x, q.z); if (b) { s.today = T.SIDES[side].n + ' took the block near ' + b.street + '.'; return; }
    }
  }
  const day = () => save().day;
  S.move = move;
  // the Main Character finishes a side story for you (only if you let them): half the reward, and you can take it back
  const helpable = () => D.MISSIONS.filter(m => m.ch === 10 && !m.vil && save().m[m.id] && save().m[m.id].s === 'open').map(m => m.id);
  function help(parts) {
    const s = st(), l = helpable(); if (!l.length) return;
    const id = pick(l), m = G.getM(id), c = Math.round(G.payOf({ money: (m.reward || {}).money || 40 }).money / 2);
    save().m[id] = { s: 'done', done: day(), by: 'star' }; s.helped.push(id); G.earn(c);
    const t = T.HELPED.replace('{t}', m.title);
    U.feed('🌟', t); ticker('"You\'re welcome."', 'The Main Character', '🌟'); G.log('Somebody finished "' + m.title + '" for you', '🌟');
    s.today = t; parts.push('🌟 +' + G.fmt$(c) + ' for something you didn\'t do');
    G.dirty();
  }
  S.onMission = function (m) {   // the announcer has a favourite
    if (m.vil || !awake('star') || Math.random() > 0.35) return;
    later(3.5, () => ticker(pick(T.CHEER), 'The announcer', '📣'));
  };
  S.onSecret = function () {   // letters tucked into the gaps between houses
    const sides = Object.keys(T.SIDES).filter(k => awake(k)); if (!sides.length || Math.random() > 0.5) return;
    const s = st(), all = [].concat(...sides.map(k => T.SIDES[k].note.map(n => T.SIDES[k].e + ' ' + n))).filter(n => !s.letters.includes(n));
    if (!all.length) return;
    const n = pick(all); s.letters.push(n);
    later(2.5, () => { U.banner('✉️ A note was tucked in here', text(n), 'friend'); });
    G.dirty();
  };

  // ------------------------------------------------------------------ the snail
  const snail = { obj: null, x: 0, z: 0, y: 0, lvl: 0, noteT: 0, shade: null, stop: 0, hurtT: 0, phase: 0, moved: 0, edge: null, chip: null };
  S.snail = snail;
  const snailOn = () => { const e = ended('club'); if (e === 'club' || G.dreaming()) return false; return active('s1') || done('s1'); };
  function placeSnail(a, b) {
    const p = P(); let q = null;
    for (let i = 0; i < 12 && !q; i++) { const an = Math.random() * 6.283, r = rnd(a, b); q = { x: p.x + Math.cos(an) * r, z: p.z + Math.sin(an) * r }; if (b < 60 && !W.clearAt(q.x, q.z, 0.4)) q = i < 11 ? null : q; }
    snail.x = q.x; snail.z = q.z; snail.y = roof(q.x, q.z); keepSnail();
  }
  S.placeSnail = placeSnail;
  S.putSnail = (x, z) => { snail.x = x; snail.z = z; snail.y = roof(x, z); snail.stop = 0; keepSnail(); };
  function keepSnail() { const a = ll(snail.x, snail.z), q = st().snail; q.lat = a[0]; q.lon = a[1]; }
  // a tower-high shell shadow slides over the street before the tiny snail does
  function shadeModel() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = 'rgba(20,10,40,1)'; g.beginPath(); g.ellipse(128, 190, 112, 26, 0, 0, 7); g.fill(); g.beginPath(); g.arc(118, 112, 78, 0, 7); g.fill();
    g.beginPath(); g.ellipse(222, 140, 13, 52, 0.25, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = 'rgba(20,10,40,1)'; for (const dx of [-7, 13]) { g.beginPath(); g.moveTo(228, 96); g.lineTo(228 + dx, 48); g.stroke(); }
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 9; g.beginPath(); for (let a = 0; a < 14; a += 0.15) { const r = 8 + a * 4.4; g.lineTo(118 + Math.cos(a) * r, 112 + Math.sin(a) * r); } g.globalAlpha = 0.55; g.stroke();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
    m.scale.set(26, 1, 26); return m;
  }
  const lowNote = k => { if (G.sfx.low) G.sfx.low(k); };
  function snailTick(dt, paused) {
    const s = st(), p = P(), end = ended('club');
    if (!snailOn()) { snailGone(); return; }
    if (!snail.obj) {
      if (s.snail.lat == null) placeSnail(200, 260); else { const q = xz([s.snail.lat, s.snail.lon]); snail.x = q.x; snail.z = q.z; snail.y = roof(q.x, q.z); }
      snail.obj = S.castObj('snail') || new THREE.Group(); W.scene.add(snail.obj);
    }
    if (!snail.pin) { snail.pin = W.emojiSprite('🐌', 0.8, '#ffffff', '#c06a90'); W.scene.add(snail.pin); }   // small as it is, you can always see where it is
    const act = S.snailAct || null;   // a mission step is holding the lead
    let d = dist(snail, p);
    if (!paused) {
      if (d > SN.far && !act) { placeSnail(SN.back[0], SN.back[1]); d = dist(snail, p); if (!end) ticker(pick(SN.metro), 'City news', '🐌'); snail.lvl = 0; }
      const held = act && act.held > 0, rest = end === 'still' && d < 2.2;
      if (snail.stop > 0) snail.stop -= dt;
      else if (!held && !rest && d > 0.7) {
        const v = SN.speed * (1 + SN.fast * (s.snail.runs || 0) + (s.ch.reply === 'wrong' ? 0.05 : 0)) * (act && act.fast || 1), k = Math.min(d - 0.6, v * dt);
        snail.x += (p.x - snail.x) / d * k; snail.z += (p.z - snail.z) / d * k; snail.moved += k; snail.phase += dt * 5;
      }
      const y = roof(snail.x, snail.z); snail.y += clamp(y - snail.y, -6 * dt, 3 * dt);   // straight over the houses
    }
    const o = snail.obj; o.visible = d < 130; o.position.set(snail.x, snail.y, snail.z);
    o.rotation.y = Math.atan2(snail.x - p.x, snail.z - p.z); { const k = 1 + Math.sin(snail.phase) * 0.06, u = o.userData.k0 || (o.userData.k0 = o.scale.x); o.scale.set(u, u, u * k); }
    snail.pin.visible = d < 60 && !W.cine; snail.pin.position.set(snail.x, snail.y + 1.5 + Math.sin(G.rt.t * 3) * 0.08, snail.z); { const k = clamp(d / 14, 0.8, 2.2); snail.pin.scale.set(k, k, 1); }
    if (snail.keepT > 0) snail.keepT -= dt; else { snail.keepT = 3; keepSnail(); }
    const safe = !!(end || act && act.kind !== 'rescue' || s.quiet || !onFoot() || dist(G.homeSpot(), p) < 14 || W.cine);
    const danger = !safe && !(act && act.kind === 'rescue');
    alarm(d, danger, dt, paused);
    if (end === 'still' && d < 9 && !paused) F.heal(dt * F.maxHp() * 0.006);
    if (danger && !paused && !snail.stop && d < SN.touch && Math.abs(snail.y - p.y) < 2.2) bite();
  }
  const onFoot = () => W.ride().mode === 'foot';
  function snailGone() { if (snail.obj) { W.removeObj(snail.obj); snail.obj = null; } if (snail.pin) { W.scene.remove(snail.pin); snail.pin = null; } if (snail.shade) snail.shade.visible = false; if (snail.chip) snail.chip.hidden = true; if (snail.edge) snail.edge.style.opacity = 0; snail.lvl = 0; }
  // you always know: a chip with its distance and direction, a note that quickens, a shadow, the edge of the screen, a shout
  function alarm(d, danger, dt, paused) {
    const lvl = !danger ? 0 : d < SN.close ? 3 : d < SN.near ? 2 : d < SN.warn ? 1 : 0, shell = U.canvas.parentElement;
    if (!snail.chip) {
      const tc = shell.querySelector('.cft-tc');
      if (tc) { const b = snail.chip = document.createElement('button'); b.type = 'button'; b.className = 'cft-snailchip'; b.hidden = true; b.setAttribute('aria-live', 'polite'); b.addEventListener('click', () => U.phone('story')); tc.appendChild(b); }
      const e = snail.edge = document.createElement('div'); e.className = 'cft-snailedge'; e.setAttribute('aria-hidden', 'true'); shell.appendChild(e);
    }
    if (lvl > snail.lvl && !paused) {
      const cost = Math.round(SN.bite * F.maxHp());
      if (lvl === 1) { ticker('A small, wet, patient noise. Something is ' + Math.round(d) + ' metres away.', 'You', '🐌'); lowNote(1); }
      if (lvl === 2) { U.toast('🐌 The snail is ' + Math.round(d) + ' m away. Its touch eats about ' + cost + ' ❤️. Keep moving!'); lowNote(2); }
      if (lvl === 3) { word('🐌 SNAIL!', 'red', 'right behind you: walk away!', true); G.sfx.alarm(); }
      snail.edgeHold = 0;
    }
    if (!lvl || lvl >= snail.lvl || d > [0, SN.warn, SN.near, SN.close][snail.lvl] + 6) snail.lvl = lvl;
    if (snail.chip) {
      snail.chip.hidden = !lvl;
      if (lvl) {
        const p = P(), a = Math.atan2(snail.x - p.x, -(snail.z - p.z)) + (W.cam ? W.cam.yaw : 0), arrow = '↑↗→↘↓↙←↖'[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
        const t = '🐌 ' + Math.round(d) + ' m ' + arrow + ' ' + SN.chip[lvl - 1]; if (snail.chipT !== t) { snail.chip.textContent = snail.chipT = t; snail.chip.dataset.lvl = lvl; }
      }
      snail.edge.style.opacity = lvl === 3 ? 0.85 : lvl === 2 ? 0.4 : 0;
    }
    if (lvl && !paused) { snail.noteT -= dt; if (snail.noteT <= 0) { snail.noteT = lvl === 3 ? 0.7 : lvl === 2 ? 1.6 : 4; lowNote(lvl); } }
    const near = danger && d < SN.warn && !STILL;
    if (near && !snail.shade) { snail.shade = shadeModel(); W.scene.add(snail.shade); }
    if (snail.shade) {
      const m = snail.shade.material; m.opacity += ((near ? 0.55 * (1 - Math.max(0, d - 12) / SN.warn) : 0) - m.opacity) * Math.min(1, dt * 1.5); snail.shade.visible = m.opacity > 0.01;
      if (snail.shade.visible) { const p = P(), k = clamp((d - 6) / SN.warn, 0, 1), x = p.x + (snail.x - p.x) * Math.min(1, 9 / Math.max(d, 1) + k * 0.25), z = p.z + (snail.z - p.z) * Math.min(1, 9 / Math.max(d, 1) + k * 0.25); snail.shade.position.set(x, W.standAt(x, z) + 0.12, z); snail.shade.rotation.y = Math.atan2(snail.x - p.x, snail.z - p.z) - Math.PI / 2; }
    }
  }
  function bite() {
    const s = st(), p = P(), max = F.maxHp(), got = F.bite(SN.bite * max, SN.keep * max);
    if (!got) return;
    s.snail.bites = (s.snail.bites || 0) + 1; api.bump('snailbites');
    snail.stop = 3; snail.lvl = 0;
    snailSay(pick(SN.bites), 2.8); W.burst(p.x, p.y + 1.2, p.z, '🐌', 6, { spread: 2, up: 3 });
    U.banner('🐌 The snail got you', '-' + Math.round(got) + ' ❤️. It never finishes the job. Tea 🍵 or a snack (T) puts it right.', 'fail'); shake(0.5);
    const ask = s.snail.asked !== day() && done('s1') && !F.monsters.some(m => dist(m, p) < 16);
    later(2.8, async () => { if (ask) await question(); placeSnail(SN.rest[0], SN.rest[1]); });
    G.dirty();
  }
  S.bite = bite;
  async function question() {   // no score, no streak, no wrong answer
    const s = st();
    if (G.rt.busy || U.isOpen()) return false;
    api.setBusy(true);
    try {
      const v = await U.choose({ title: '🐌 ' + SN.q, text: 'It has a very small notebook.', opts: SN.answers.map(a => ({ t: a[1], v: a[0] })).concat([{ t: '✍️ I\'ll tell it myself', v: 'own' }, { t: '🤐 Rather not say', v: 'skip' }]) });
      let t = (SN.answers.find(a => a[0] === v) || [])[2] || '';
      if (v === 'own') t = ((await U.ask('What was today for?', '')) || '').trim().slice(0, 32);
      s.snail.asked = day();
      if (t) { s.diary.push({ day: day(), t }); if (s.diary.length > 200) s.diary.splice(1, 1); G.log('Told the snail: "' + t + '"', '🐌'); }
      const r = SN.replies[t ? v : 'skip'] || SN.replies.skip;
      if (snail.obj && dist(snail, P()) < 20) snailSay(r, 4);
      U.feed('🐌', r);
      G.dirty(true);
      return true;
    } finally { api.setBusy(false); }
  }
  S.question = question;

  // ------------------------------------------------------------------ the things to do (step 'story')
  const run = {};   // id -> what an act needs while it runs (never saved: a reload starts the act again, not the mission)
  const R = id => run[id] || (run[id] = {});
  const near = (ms, r) => ms.tg && dist(G.xz(ms.tg), P()) < r;
  const own = side => Object.keys(st().blocks).filter(k => st().blocks[k].side === side).sort((a, b) => dist(xz(st().blocks[a].x), P()) - dist(xz(st().blocks[b].x), P()));
  function nextProp(key) {
    const b = st().blocks[key]; if (!b) return null; let best = null, bd = 1e9;
    b.props.forEach((q, i) => { if (q[2]) return; const a = xz(q), d = dist(a, P()); if (d < bd) { bd = d; best = { x: a.x, z: a.z, i, d }; } });
    return best;
  }
  function tailTo(r, sp, dt) { W.agentAdvance(r.a, sp * dt, false); const q = W.agentPoint(r.a); r.x = q.x; r.z = q.z; r.obj.position.set(q.x, q.y, q.z); r.obj.rotation.y = Math.atan2(-q.ux, -q.uz); W.animate(r.obj, sp, dt); }
  const starNear = (r, a, b, who) => { const q = W.randomWalkSpot(P().x, P().z, a, b) || front(6); if (!r.obj) { r.obj = S.castObj(who || 'star'); W.scene.add(r.obj); } r.x = q.x; r.z = q.z; r.obj.position.set(q.x, W.standAt(q.x, q.z), q.z); };
  const mega = () => G.camp && G.camp.megas.find(m => m.def.id === T.OFFICE.id);
  const ACTS = {
    // give a street its colours back
    unfine: {
      begin(id, step, ms) { const q = near(ms, 60) ? G.xz(ms.tg) : P(); if (!own(step.side).length) takeOver(step.side, q.x, q.z, { quiet: true }); const k = own(step.side)[0]; ms.key = k; const b = st().blocks[k]; if (b && step.side === 'club' && st().lampOff && !downs(b)) b.props[0][2] = 1; ms.n0 = st().freed || 0; },
      step(id, step, ms) { const n = st().freed || 0; if (n > (ms.n0 || 0)) return true; if (!st().blocks[ms.key]) ACTS.unfine.begin(id, step, ms); },
      goal(id, step, ms) { const q = nextProp(ms.key); return q && { x: q.x, z: q.z, label: T.SIDES[step.side].prop, e: T.SIDES[step.side].e }; },
      left: (id, step, ms) => { const b = st().blocks[ms.key]; return b ? left(b) : ''; },
    },
    // what they took off the streets, let out one at a time
    basement: {
      begin(id, step, ms) { ms.k = 0; },
      step(id, step, ms) {
        const r = R(id), p = P(); r.list = (r.list || []).filter(m => { if (m.dead) { ms.k++; const l = T.BASEMENT[m.basement]; U.feed(l[1].split(' ')[0], l[0] + ': ' + l[1].replace(/^\S+ /, '')); W.colorWave(m.x, m.z, { max: 120, life: 2 }); G.dirty(); return false; } return F.monsters.includes(m); });
        if (ms.k >= step.n) return true;
        if (!r.said) { r.said = 1; U.banner('🚇 The grate opens', 'Everything they took off the streets has been waiting down here. It would like to come up.', 'fail'); }
        if (r.list.length < Math.min(3, step.n - ms.k) && !U.isOpen()) {
          const q = W.randomWalkSpot(p.x, p.z, 9, 24); if (!q) return;
          const i = (ms.k + r.list.length) % T.BASEMENT.length, kind = ['slime', 'goose', 'sock', 'bin'].find((k, j) => j === i % 4 && D.MONSTERS[k]) || Object.keys(D.MONSTERS)[0], b = D.MONSTERS[kind];
          const m = F.spawnMonster(kind, q.x, q.z, { def: Object.assign({}, b, { n: T.BASEMENT[i][0], e: '🔊' }), event: 900, aggro: 40, basement: i, size: (b.size || 1) * 1.25 }); if (m) r.list.push(m);
        }
      },
      goal(id) { const m = (R(id).list || [])[0]; return m && { x: m.x, z: m.z, label: m.def.n, e: '🔊' }; },
      left: (id, step, ms) => step.n - (ms.k || 0),
      end(id) { for (const m of R(id).list || []) if (F.monsters.includes(m)) F.removeMonster(m, true); },
    },
    // the walking head office: noise beats it, fists hardly do
    review: {
      begin(id, step, ms) { ms.cued = []; },
      crew() { return T.RACKET.filter(r => r[0] !== 'jay' || st().ch.forms === 'real').slice(-4); },
      step(id, step, ms) {
        const r = R(id), c = ms.tg && G.xz(ms.tg); if (!c) return;
        if (!r.m && dist(c, P()) < 45 && !U.isOpen() && G.camp) {
          const q = W.randomWalkSpot(c.x, c.z, 34, 60) || { x: c.x + 40, z: c.z };
          r.m = G.camp.spawnMega(q.x, q.z, T.OFFICE); r.crew = [];
          ACTS.review.crew().forEach((k, i) => { const a = i * Math.PI / 2 + 0.6, w = W.nearestWalk(c.x + Math.cos(a) * 17, c.z + Math.sin(a) * 17, 25) || c, s = W.standSpot(w.x, w.z, i % 2), o = G.makeCastObj(k[0]); o.position.set(s.x, W.standAt(s.x, s.z), s.z); W.scene.add(o); r.crew.push({ k, x: s.x, z: s.z, obj: o, used: ms.cued.includes(k[0]) }); });
          for (let i = 0; i < ms.cued.length; i++) r.m.hp -= r.m.mhp * 0.24;
          U.toast('🎺 Your friends are standing by. Run to each one and cue them (E)!');
        }
        if (!r.m) return;
        for (const q of r.crew) { if (isPerson(q.obj)) W.animate(q.obj, 0, 0.5, q.used ? 'cheer' : 'wave'); }
        if (r.m.dead && !mega()) { if (r.won || r.m.hp <= 0) return true; r.m = null; for (const q of r.crew) W.removeObj(q.obj); r.crew = []; }
        if (r.m && r.m.hp <= 0) r.won = true;
      },
      cue(id, q) {
        const ms = save().m[id], r = R(id), m = r.m; if (!m || m.dead || q.used) return;
        q.used = true; ms.cued.push(q.k[0]);
        W.pop(q.x, W.standAt(q.x, q.z) + 3.4, q.z, q.k[2], '#ffc21f', 2.2); W.burst(q.x, W.standAt(q.x, q.z) + 2, q.z, '🎵', 14, { spread: 5, up: 6 }); W.colorWave(q.x, q.z, { max: 200, life: 2.4 }); shake(0.7);
        U.feed(q.k[1].split(' ')[0], q.k[1].replace(/^\S+ /, '')); if (G.chaos && G.chaos.sfx && G.chaos.sfx.honk) G.chaos.sfx.honk(); G.sfx.level();
        if (ms.cued.length >= 4) { r.won = true; G.camp.megaKit.kill(m); } else { m.hp = Math.max(m.mhp * 0.04, m.hp - m.mhp * 0.24); G.camp.megaKit.dizzy(m, pick(['TOO LOUD!', 'IT HAS FEELINGS!', 'FORM 7-B! FORM 7-B!'])); }
        G.dirty();
      },
      goal(id, step, ms) { const r = R(id), l = (r.crew || []).filter(q => !q.used).sort((a, b) => dist(a, P()) - dist(b, P()))[0]; if (l) return { x: l.x, z: l.z, label: D.CAST[l.k[0]].n, e: '🎺' }; const q = ms.tg && G.xz(ms.tg); return q && { x: q.x, z: q.z, label: ms.tg.name, e: '🏢' }; },
      left: (id, step, ms) => step.n - (ms.cued || []).length,
      interact(id, step, ms, p) { const q = (R(id).crew || []).find(q => !q.used && dist(q, p) < 4.2); return q && { t: '🎺 Cue ' + D.CAST[q.k[0]].n + '!', fn: () => ACTS.review.cue(id, q) }; },
      end(id) { const r = R(id); for (const q of r.crew || []) W.removeObj(q.obj); if (r.m && !r.m.dead) G.camp.megaKit.remove(r.m); },
    },
    // follow yourself, at four in the morning
    tail: {
      begin(id, step, ms) { ms.k = 0; },
      step(id, step, ms, dt) {
        const r = R(id), h = save().clock, open = h >= step.when[0] || h < step.when[1], p = P();
        if (!open) { if (r.obj) { W.removeObj(r.obj); r.obj = null; } if (!r.note) { r.note = 1; U.toast('They only come out after dark (' + step.when[0] + ':00). The city has plenty to do until then.'); } return; }
        if (!r.obj || dist(r, p) > 90) { starNear(r, 22, 34, step.who); r.a = W.agentOn(r.x, r.z, false); r.warn = 0; if (!r.a) { W.removeObj(r.obj); r.obj = null; return; } if (!r.hi) { r.hi = 1; U.toast('🌙 There. Stay between 7 and 45 metres behind them.'); } }
        const d = dist(r, p);
        if (d < 7) { W.animate(r.obj, 0, dt); r.obj.rotation.y = Math.atan2(r.x - p.x, r.z - p.z); if (!(r.warn > G.rt.t)) { r.warn = G.rt.t + 6; W.say(r.obj, pick(step.who === 'gwen' ? ['Oh! Neighbour! I was just... looking at a bin.', 'Is that a nicer coat than mine?', 'I\'m not looking at anything. Where?'] : ['Hello? Is it a fan?', 'Who\'s there? Is it my SHOW?', '...Somebody?']), 2.5); U.toast('Too close! You study a bin with great interest.'); } return; }
        tailTo(r, 1.7, dt); if (d < 45) ms.k += 1.7 * dt;
        if (ms.k >= step.n) { const w = step.who || 'star'; S.figs[w] = { who: w, obj: r.obj, x: r.x, z: r.z, t: 0 }; r.obj = null; return true; }
      },
      goal(id, step) { const r = R(id), c = D.CAST[step.who || 'star']; return r.obj && { x: r.x, z: r.z, label: c.n, e: c.e }; },
      left: (id, step, ms) => Math.max(0, Math.round(step.n - (ms.k || 0))),
      end(id) { if (R(id).obj) W.removeObj(R(id).obj); },
    },
    // a fight nobody can win: their health bar never moves
    duel: {
      begin(id, step, ms) { ms.k = 0; },
      step(id, step, ms, dt) {
        const r = R(id), p = P(); if (!ms.tg) return;
        if (!r.obj) { if (!near(ms, 26)) return; starNear(r, 6, 11); r.cd = 2; r.plate = W.foePlate(); r.plate.position.y = 2.7 / (r.obj.scale.y || 1); r.obj.add(r.plate); U.banner('🌟 ' + save().name.toUpperCase() + ' vs. ' + save().name, 'Their health bar is full. It is always full.', 'fail'); W.say(r.obj, 'Fight music! ...Is there no fight music?', 3); }
        r.plate.userData.plate.set({ name: '🌟 ' + save().name.toUpperCase(), lvl: 99, pct: 1, rank: 'boss' }, dt);
        const d = dist(r, p), q = Math.abs(p.y - r.obj.position.y) < 2.4; r.cd -= dt; r.stun = Math.max(0, (r.stun || 0) - dt);
        r.obj.rotation.y = Math.atan2(r.x - p.x, r.z - p.z); let sp = 0;
        if (d > 70) { starNear(r, 6, 11); return; }
        if (r.wind > 0) { r.wind -= dt; if (r.wind <= 0) { r.cd = rnd(1.2, 2); W.burst(r.x, r.obj.position.y + 1.2, r.z, '✨', 6, { spread: 2, up: 2 }); if (d < 2.6 && q) { F.hurt(F.maxHp() * 0.05 + 1); } else if (F.moved(r.from)) word('MISSED ME!', 'mint'); } }
        else if (r.stun <= 0) { if (d > 1.9) { sp = 3.6; const e = { x: r.x + (p.x - r.x) / d * sp * dt, z: r.z + (p.z - r.z) / d * sp * dt }; W.collide(e, 0.4); r.x = e.x; r.z = e.z; } else if (r.cd <= 0) { r.wind = 0.7; r.from = F.here(); W.pop(r.x, r.obj.position.y + 2.6, r.z, 'HIYAAA...', '#ffc21f', 0.9); } }
        r.obj.position.set(r.x, W.standAt(r.x, r.z), r.z); W.animate(r.obj, sp, dt, r.wind > 0 ? 'cheer' : null);
        if (ms.k >= step.n) { r.plate.userData.plate.dispose(); r.obj.remove(r.plate); S.figs.star = { who: 'star', obj: r.obj, x: r.x, z: r.z, t: 0 }; r.obj = null; return true; }
      },
      hit(id, p, f, reach) {
        const r = R(id), ms = save().m[id]; if (!r.obj) return false;
        const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz); if (d > reach + 0.6 || (d > 0.8 && (dx * f.x + dz * f.z) / d < 0.3)) return false;
        ms.k++; r.stun = 0.45; r.wind = 0; r.x += f.x * 0.8; r.z += f.z * 0.8; if (W.hitFlash) W.hitFlash(r.obj, 1, f);
        W.pop(r.x, r.obj.position.y + 2.4, r.z, '0', '#ffffff', 0.9); W.burst(r.x, r.obj.position.y + 1.3, r.z, '⭐', 4, { spread: 2, up: 3 }); G.sfx.bonk(); shake(0.2);
        if (ms.k % 3 === 1) W.say(r.obj, pick(T.TAUNT.duel), 2);
        return true;
      },
      goal(id, step, ms) { const r = R(id); if (r.obj) return { x: r.x, z: r.z, label: 'You', e: '🌟' }; const q = ms.tg && G.xz(ms.tg); return q && { x: q.x, z: q.z, label: ms.tg.name, e: '🥊' }; },
      left: (id, step, ms) => Math.max(0, step.n - (ms.k || 0)),
      end(id) { if (R(id).obj) W.removeObj(R(id).obj); },
    },
    // the boss fight is doing nothing
    sit: {
      begin(id, step, ms) { ms.k = 0; },
      step(id, step, ms, dt) {
        const r = R(id), h = G.homeSpot(), p = P();
        if (dist(h, p) > 13 || !onFoot()) { ms.k = 0; r.on = 0; return; }
        if (!r.on) { r.on = 1; r.x0 = p.x; r.z0 = p.z; r.say = 2; if (!r.obj) { starNear(r, 6, 11); } U.toast('🛋️ You sit down first. Now: nothing. Hands off.'); }
        if (Math.hypot(p.x - r.x0, p.z - r.z0) > 0.35) { r.x0 = p.x; r.z0 = p.z; if (ms.k > 2) U.toast('That was something. Try nothing again.'); ms.k = 0; }
        ms.k += dt; r.say -= dt; r.ph = (r.ph || 0) + dt;
        r.obj.position.y = W.standAt(r.x, r.z) + Math.abs(Math.sin(r.ph * 2.6)) * 1.4; r.obj.rotation.x = Math.sin(r.ph * 1.3) > 0.5 ? r.ph * 6 % 6.283 : 0; W.animate(r.obj, 0, dt, 'cheer');
        if (r.say <= 0) { r.say = 3.6; r.i = (r.i || 0); W.say(r.obj, T.TAUNT.sit[Math.min(r.i++, T.TAUNT.sit.length - 1)], 3); if (r.i === 2) { W.burst(r.x, r.obj.position.y + 7, r.z, '🎆', 16, { spread: 9, up: 6, size: 1.2 }); shake(0.2); } }
        if (ms.k >= step.n) { W.burst(r.x, r.obj.position.y + 1, r.z, '💨', 5, { spread: 2, up: 2 }); return true; }
      },
      goal() { const h = G.homeSpot(); return { x: h.x, z: h.z, label: 'the couch', e: '🛋️' }; },
      left: (id, step, ms) => Math.max(0, Math.ceil(step.n - (ms.k || 0))),
      end(id) { if (R(id).obj) W.removeObj(R(id).obj); },
    },
    // the first meeting
    meet: {
      begin() { placeSnail(38, 52); },
      step(id) { S.snailAct = { id, kind: 'meet', fast: 1.4 }; if (snail.obj && dist(snail, P()) > 160) placeSnail(38, 52); if (snail.obj && dist(snail, P()) < 2.2) { snail.stop = 8; return true; } },
      goal() { return { x: snail.x, z: snail.z, label: 'a snail', e: '🐌' }; }, left: () => '',
    },
    diary: { begin() {}, step(id) { const r = R(id); if (r.ok) return true; if (!r.busy && !G.rt.busy && !U.isOpen()) { r.busy = 1; question().then(v => { r.busy = 0; if (v) { r.ok = 1; placeSnail(SN.rest[0], SN.rest[1]); } }); } }, goal: () => null, left: () => '' },
    // the slowest rescue: it walks to you, so lead it; the Club wants it in a jar
    rescue: {
      begin(id, step, ms) { ms.k = 0; },
      step(id, step, ms, dt) {
        const r = R(id), p = P(), c = ms.tg && G.xz(ms.tg); if (!c) return;
        const A = S.snailAct = { id, kind: 'rescue', held: r.held || 0, fast: 1 };
        if (!r.on) { if (dist(c, p) > 30) { A.held = 1; return; } r.on = 1; r.nets = []; r.cd = 5; const q = W.nearestWalk(c.x, c.z, 30) || c; S.putSnail(q.x, q.z); r.m0 = snail.moved; U.toast('🐌 It follows you. Walk ahead, not too far, and keep the pink ones off it (F)!'); }
        if (dist(snail, p) > 16) { A.held = 1; if (!(r.wait > G.rt.t)) { r.wait = G.rt.t + 9; U.toast('It has stopped to look for you. Go back a bit.'); } }
        const got = r.nets.find(n => n.has);
        if (got) { A.held = 1; r.held = 1; got.hold += dt; if (got.hold > 5) { ms.k = Math.max(0, ms.k - 6); got.has = false; got.stun = 3; U.toast('They got a few metres back towards the jar!'); } } else r.held = 0;
        if (!A.held) ms.k += snail.moved - r.m0; r.m0 = snail.moved;
        r.cd -= dt; if (r.cd <= 0 && r.nets.length < 3 && !calm()) { r.cd = rnd(7, 11); const q = W.randomWalkSpot(snail.x, snail.z, 14, 26); if (q) { const o = wash(body(T.SIDES.club.staff[r.nets.length % 2]), T.SIDES.club.wash); W.scene.add(o); r.nets.push({ obj: o, x: q.x, z: q.z, stun: 0, hold: 0, hits: 0 }); W.say(o, pick(T.SIDES.club.npc), 2.5); } }
        for (let i = r.nets.length - 1; i >= 0; i--) {
          const n = r.nets[i], d = dist(n, snail); n.stun -= dt; let sp = 0;
          if (n.hits >= 2) { W.burst(n.x, n.obj.position.y + 1, n.z, '🧖', 6, { spread: 2, up: 3 }); W.removeObj(n.obj); r.nets.splice(i, 1); continue; }
          if (n.stun > 0) n.obj.rotation.y += dt * 9;
          else if (d > 1) { sp = 2.7; n.has = false; const e = { x: n.x + (snail.x - n.x) / d * sp * dt, z: n.z + (snail.z - n.z) / d * sp * dt }; W.collide(e, 0.4); n.x = e.x; n.z = e.z; n.obj.rotation.y = Math.atan2(n.x - snail.x, n.z - snail.z); }
          else if (!n.has && !r.nets.some(x => x.has)) { n.has = true; n.hold = 0; W.say(n.obj, 'Into the jar, sweetheart!', 2.5); word('THEY\'VE GOT THE SNAIL!', 'red', 'bonk them!'); }
          n.obj.position.set(n.x, W.standAt(n.x, n.z), n.z); W.animate(n.obj, sp, dt);
        }
        if (ms.k >= step.n) return true;
      },
      hit(id, p, f, reach) {
        let any = false;
        for (const n of R(id).nets || []) { const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz); if (d > reach + 0.6 || (d > 0.8 && (dx * f.x + dz * f.z) / d < 0.2)) continue; n.hits++; n.has = false; n.stun = 1.6; n.x += f.x * 1.4; n.z += f.z * 1.4; W.say(n.obj, pick(T.SIDES.club.hit), 2); W.pop(n.x, n.obj.position.y + 2.4, n.z, 'BONK!', '#ff9a7a'); G.sfx.bonk(); any = true; }
        return any;
      },
      goal(id, step, ms) { if (!R(id).on) { const q = ms.tg && G.xz(ms.tg); return q && { x: q.x, z: q.z, label: ms.tg.name, e: '🐌' }; } return { x: snail.x, z: snail.z, label: 'your snail', e: '🐌' }; },
      left: (id, step, ms) => Math.max(0, Math.ceil(step.n - (ms.k || 0))),
      end(id) { for (const n of R(id).nets || []) W.removeObj(n.obj); },
    },
    // stand still, for once
    lastmetre: {
      begin() {},
      step(id, step, ms) {
        const r = R(id), p = P(); if (!ms.tg) return;
        S.snailAct = { id, kind: 'last', fast: 1.15 };
        if (!r.on) { if (!near(ms, 16) || !snail.obj) return; r.on = 1; r.x0 = p.x; r.z0 = p.z; placeSnail(15, 18); r.d = dist(snail, p); U.toast('🌅 It\'s fifteen metres away. You could stay where you are.'); r.i = 0; r.said = 0; }
        const d = dist(snail, p), m = st().diary;
        if (r.i < Math.min(3, m.length) && d < r.d - 4 * (r.i + 1)) { ticker('Day ' + m[m.length - 1 - r.i].day + ': ' + m[m.length - 1 - r.i].t, 'You, once', '📔'); r.i++; }
        if (d > 45 && !r.said) { r.said = 1; U.toast('"It\'s all right," says the snail. "I\'ll come to you."'); }
        if (d < 2) { snail.stop = 20; return true; }
      },
      goal(id, step, ms) { if (R(id).on) return { x: snail.x, z: snail.z, label: 'the snail', e: '🐌' }; const q = ms.tg && G.xz(ms.tg); return q && { x: q.x, z: q.z, label: ms.tg.name, e: '🌅' }; }, left: () => '',
    },
  };
  S.ACTS = ACTS; S.run = run;
  S.begin = function (id, step, ms) { endAct(id); going[id] = step.act; ACTS[step.act].begin(id, step, ms); };
  S.step = function (id, step, ms, dt) {
    if (G.rt.busy || U.isOpen() || G.dreaming()) return;
    going[id] = step.act;
    if (ms.k === undefined && ms.p === undefined) ACTS[step.act].begin(id, step, ms);
    if (ACTS[step.act].step(id, step, ms, dt)) { endAct(id); G.completeStep(id); }
  };
  S.goal = (id, step, ms) => ACTS[step.act].goal(id, step, ms) || null;
  S.left = (id, step, ms) => ACTS[step.act].left(id, step, ms);
  const going = {};   // which act each mission is in: only that one tidies up
  function endAct(id) { if (run[id]) { const a = ACTS[going[id]]; if (a && a.end) a.end(id); delete run[id]; } delete going[id]; if (S.snailAct && S.snailAct.id === id) S.snailAct = null; }
  S.endAct = endAct;
  function acting(fn) { for (const id of G.activeMissions()) { const q = G.curStep(id); if (q && q.do === 'story') { const v = fn(id, q, save().m[id]); if (v) return v; } } return null; }

  // ------------------------------------------------------------------ hitting things, E, the map
  const nearest = (p, r) => { let best = null, bd = r; for (const key in live) for (const q of live[key].props) { if (q.fall) continue; const d = dist(q, p); if (d < bd) { bd = d; best = { key, q }; } } return best; };
  S.interaction = function (p) {
    if (!onFoot()) return null;
    const a = acting((id, step, ms) => ACTS[step.act].interact && ACTS[step.act].interact(id, step, ms, p)); if (a) return a;
    const n = nearest(p, 3); if (n) return { t: T.SIDES[st().blocks[n.key].side].verb, fn: () => { const dx = n.q.x - p.x, dz = n.q.z - p.z, l = Math.hypot(dx, dz) || 1; pull(n.key, n.q.i, { x: dx / l, z: dz / l }); } };
    return null;
  };
  function hitAt(p, f, reach) {
    if (acting((id, step) => ACTS[step.act].hit && ACTS[step.act].hit(id, p, f, reach))) return true;
    for (const key in live) {
      const L = live[key], d = T.SIDES[st().blocks[key] ? st().blocks[key].side : 'fine'];
      for (const q of L.props) { if (q.fall) continue; const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz); if (l < reach + 0.9 && (l < 1 || (dx * f.x + dz * f.z) / l > 0.4)) return pull(key, q.i, f); }
      for (const n of L.npcs) { const dx = n.x - p.x, dz = n.z - p.z, l = Math.hypot(dx, dz); if (l < reach + 0.5 && (l < 0.8 || (dx * f.x + dz * f.z) / l > 0.4)) { n.stun = 1.4; W.say(n.obj, pick(d.hit), 2.6); W.burst(n.x, n.obj.position.y + 1.4, n.z, key && L.kiosk ? '📄' : '✨', 6, { spread: 2, up: 4 }); G.sfx.bonk(); return true; } }
    }
    return false;
  }
  S.meleeHit = (p, f, w) => hitAt(p, f, w.reach || 1.6);
  S.shotHit = (s, o) => { const v = Math.hypot(s.vx || 0, s.vz || 0) || 1; return o.y < P().y + 6 && hitAt({ x: o.x, z: o.z }, { x: (s.vx || 0) / v, z: (s.vz || 0) / v }, 0.4); };
  S.markers = function (out) {
    const s = st(), p = P();
    for (const key in s.blocks) { const b = s.blocks[key], d = T.SIDES[b.side]; const on = key === W.blockOf(p.x, p.z).key, near = on && nearProp(b, p);   // in a taken block all of them, however far; the nearest also on the rim of the round map
      b.props.forEach(q => { if (q[2]) return; const a = xz(q), one = near && near.q === q; if (on || dist(a, p) < 700) out.push({ x: a.x, z: a.z, color: one ? '#e0301e' : '#ffffff', r: one ? 10 : 8, emoji: d.e, ring: one ? '#ffffff' : '#e0301e', edge: !!one, kind: 'keep', top: true }); }); }
    if (snail.obj && dist(snail, p) < 400) out.push({ x: snail.x, z: snail.z, color: '#c06a90', r: 7, emoji: '🐌', ring: ended('club') ? '#20c997' : '#ff3b30', edge: dist(snail, p) < SN.warn });
  };
  function nearProp(b, p) { let r = null; for (const q of b.props) { if (q[2]) continue; const a = xz(q), d = dist(a, p); if (!r || d < r.d) r = { q, x: a.x, z: a.z, d }; } return r; }
  // while you are in a taken block: who has it, what is left to do and where (2027-01-02, the user: "just a text hint (while in the area) and map markers")
  let hintT = 0;
  S.takenNear = () => { const p = P(), b = !G.dreaming() && st().blocks[W.blockOf(p.x, p.z).key], n = b && left(b) > 0 && nearProp(b, p); return n ? { x: n.x, z: n.z, d: n.d, e: T.SIDES[b.side].e } : null; };
  function takenHint(dt) {
    hintT -= dt; if (hintT > 0) return; hintT = 0.15;
    const p = P(), b = !G.dreaming() && st().blocks[W.blockOf(p.x, p.z).key], n = b && left(b) > 0 && nearProp(b, p); if (!n) return U.taken(null);
    const d = T.SIDES[b.side], k = left(b), m = Math.round(n.d / 5) * 5;
    U.taken({ e: d.e, t: d.n + ' took over', s: d.verb.replace(/^\S+ /, '').replace(/ the .*$/, '') + ' ' + k + (downs(b) ? ' more ' : ' ') + d.prop + (k > 1 ? 's' : '') + ' to get your colours back', d: n.d < 8 ? 'here' : m + ' m', a: Math.atan2(n.x - p.x, -(n.z - p.z)) + W.cam.yaw });
  }
  S.rects = function (out) { const s = st(); for (const key in s.blocks) { const [bx, bz] = parse(key), c = W.blockCentre(bx, bz), h = W.BLOCK / 2, col = T.SIDES[s.blocks[key].side].col; out.push({ x0: c.x - h, z0: c.z - h, x1: c.x + h, z1: c.z + h, fill: col + '4d', stroke: col }); } };

  // ------------------------------------------------------------------ what the endings (and the villains) do to the numbers
  const loud = () => { const e = ended('fine'); return e === 'smash' ? 1.3 : e === 'keep' ? [0.35, 1, 1.6][st().knob + 1] : 1; };
  S.figMul = function (night) { const p = P(), b = st().blocks[W.blockOf(p.x, p.z).key]; return loud() * (b && b.side === 'fine' ? (night ? 1.4 : 0.35) : 1); };   // calm days, loud cupboards
  S.xpMul = () => (loud() > 1.1 ? 1.15 : 1) * (ended('star') === 'swap' ? 1.2 : 1) * (ended('green') === 'goat' ? 1.1 : 1) * (ended('buzz') === 'birds' ? 1.1 : 1);
  S.speedMul = () => (ended('club') === 'run' && !save().equip.ride ? 1.06 : 1);
  S.dmgMul = () => (ended('star') === 'home' ? 1.12 : 1);

  // ------------------------------------------------------------------ the phone's page
  S.view = function (esc) {
    const s = st(), p = P();
    const btn = (v, t, c) => '<button type="button" class="cft-btn sm ' + (c || '') + '" data-act="story" data-v="' + v + '">' + t + '</button>';
    const card = side => {
      const d = T.SIDES[side], l = T.LINES[side], n = l.filter(done).length, e = ended(side), nx = l.find(id => !done(id)), name = side === 'club' ? 'The Snail' : d.n, em = side === 'club' ? '🐌' : d.e;
      const m = nx && save().m[nx];
      const line = e ? T.ENDS[side][e][1] : m && m.s === 'active' ? '📜 ' + G.stepText(nx) : m ? '❗ ' + D.CAST[G.getM(nx).giver].n + ' has something for you: "' + G.getM(nx).title + '"' : n ? 'They are resting. Reach level ' + ((nx && G.getM(nx).req.lvl) || 1) + ' for the next part.' : 'Nothing yet. Somebody is measuring the pavement.', own = G.blocks && G.blocks.on() && G.blocks.open(side) && !e && D.BLOCKS.byId[side], c = own && G.blocks.count(side);
      return '<div class="cft-pcard"><b>' + em + ' ' + esc(name) + (e ? ' · finished' : '') + '</b><span>' + esc((own && !G.blocks.here().includes(side) ? '🚇 In ' + own.n + (G.blocks.dir(side) !== 'here' ? ', to the ' + G.blocks.dir(side) : '') + ' (' + c[0] + ' of ' + c[1] + ' missions). ' : '') + line) + '</span><div class="cft-bar"><i style="width:' + Math.round(n / 6 * 100) + '%;background:' + d.col + '"></i></div>' +
        (e === 'keep' ? '<div class="cft-row">' + [[-1, '🔈 Quiet'], [0, '🔉 Medium'], [1, '🔊 Loud']].map(k => btn('knob:' + k[0], k[1], s.knob === k[0] ? 'primary' : '')).join('') + '</div>' : e === 'club' ? '<div class="cft-row">' + btn('jar', '🫙 Open the jar', 'primary') + '</div>' : m && !e && m.s !== 'done' ? '<div class="cft-row">' + btn('go:' + nx, '🎯 Show me') + '</div>' : '') + '</div>';
    };
    const bl = Object.keys(s.blocks).map(k => { const b = s.blocks[k], d = T.SIDES[b.side], q = xz(b.x); return '<div class="cft-li"><span>' + d.e + '</span><div><b>Near ' + esc(b.street) + '</b><small>' + left(b) + ' more ' + d.prop + (left(b) === 1 ? '' : 's') + ' to pull down · ' + Math.round(dist(q, p)) + ' m</small></div>' + btn('mark:' + k, '🎯') + '</div>'; }).join('');
    const back = s.helped.filter(id => save().m[id] && save().m[id].by === 'star');
    return ['fine', 'star', 'club'].concat(['care', 'green', 'buzz'].filter(k => ended(k) || T.LINES[k].some(id => save().m[id]))).map(card).join('') +
      '<div class="cft-sec"><h4>Taken streets</h4>' + (bl || '<p class="muted small">None. Every street is its own colour.</p>') + (s.today ? '<p class="muted small">Latest: ' + esc(s.today) + '</p>' : '') + '</div>' +
      (s.best && !ended('star') ? '<div class="cft-sec"><h4>Best stunt</h4><p class="muted small">🌟 Them: ' + s.best.toLocaleString() + ' · You: ' + ((save().stunt && save().stunt.best.pts) || 0).toLocaleString() + '</p></div>' : '') +
      (back.length ? '<div class="cft-sec"><h4>Finished without you</h4>' + back.slice(-8).map(id => '<div class="cft-li"><span>🌟</span><div><b>' + esc(G.getM(id).title) + '</b><small>The page is blank.</small></div>' + btn('redo:' + id, 'Do it myself') + '</div>').join('') + '</div>' : '') +
      (s.diary.length ? '<div class="cft-sec"><h4>What the snail wrote down</h4>' + s.diary.slice(-12).reverse().map(x => '<p class="muted small">Day ' + x.day + ' · ' + esc(x.t) + '</p>').join('') + '</div>' : '') +
      (s.letters.length ? '<div class="cft-sec"><h4>Notes from the gaps</h4>' + s.letters.map(x => '<p class="muted small">' + esc(text(x)) + '</p>').join('') + '</div>' : '') +
      '<div class="cft-sec"><h4>Tired?</h4><p class="muted small">' + (s.quiet ? 'The villains are having the week off too. The missions wait.' : 'No new takeovers and no snail bites until you say so. Nothing is lost.') + '</p><div class="cft-row">' + btn('quiet', s.quiet ? '▶️ Let them move again' : '🌙 Not tonight') + '</div></div>';
  };
  S.act = function (v) {
    const s = st(), i = v.indexOf(':'), a = i < 0 ? v : v.slice(0, i), b = v.slice(i + 1);
    if (a === 'knob') { s.knob = +b; G.sfx.pick(); }
    if (a === 'quiet') s.quiet = !s.quiet;
    if (a === 'jar') { s.end.club = 'run'; s.snail.runs = 0; placeSnail(260, 320); U.toast('🫙 The lid comes off. It is seven o\'clock. Somewhere, somebody finishes an ice cream.'); }
    if (a === 'redo') { delete save().m[b]; s.helped = s.helped.filter(x => x !== b); G.refreshAvailability(); U.toast('📖 The page is yours again.'); }
    if (a === 'go') G.track(b);
    if (a === 'mark') { const q = nextProp(b); if (q && G.markAt) G.markAt(q.x, q.z); }
    G.dirty(true);
    return a === 'go' || a === 'mark';   // true: close the phone
  };

  // ------------------------------------------------------------------ every frame
  let deco = null;
  function decoTick() {   // Ms. Fine stands behind a kiosk in the first scene
    const id = active('f1') && G.curStep('f1') && G.curStep('f1').key === 'kiosk' ? 'f1' : null, a = id && actorOf0('fine', 200);
    if (!a) { if (deco) { W.removeObj(deco); deco = null; } return; }
    if (!deco) { deco = kioskModel(); W.scene.add(deco); }
    const y = a.userData.standYaw || 0; deco.position.set(a.position.x + Math.sin(y) * 1.5, a.position.y, a.position.z + Math.cos(y) * 1.5); deco.rotation.y = y;
  }
  S.tick = function (dt, paused) {
    if (!alive) return;
    if (G.dreaming()) { blocksTick(dt, false); snailGone(); return; }
    if (!paused && ended('care') === 'aid' && F.hp() > 0 && F.hp() < F.maxHp() * 0.4) { F.heal(dt * F.maxHp() * 0.03); if (!(S.aidT > G.rt.t)) { S.aidT = G.rt.t + 45; U.toast('🩹 Somebody in one helmet sticks a dinosaur plaster on you.'); } }
    if (!paused) for (let i = laterList.length - 1; i >= 0; i--) { const q = laterList[i]; q[0] -= dt; if (q[0] <= 0) { laterList.splice(i, 1); q[1](); } }
    slowT -= dt; const slow = slowT <= 0; if (slow) slowT = 0.5;
    blocksTick(paused ? 0 : dt, slow); takenHint(dt);
    snailTick(dt, paused);
    if (slow) decoTick();
    for (const who in S.figs) { const f = S.figs[who]; if (!f.obj.userData.cine && isPerson(f.obj)) W.animate(f.obj, 0, dt); else if (f.obj.userData.mkind) W.animateMonster(f.obj, dt, 0);   // (the goose)
      if (!paused) f.t += dt; if (f.t > 14 && !W.cine) { W.burst(f.x, f.obj.position.y + 1, f.z, '💨', 4, { spread: 1.5, up: 2 }); dropFig(who); } }
    if (hereT > 0) hereT -= dt;
    if (slow && !paused && hereT <= 0) for (const id of G.activeMissions()) { const q = G.curStep(id); if (q && q.do === 'choice' && q.at === 'here') { hereT = 6; G.triggerStep(id); break; } }
    const b = save().stunt && save().stunt.best, s = save().story;
    if (slow && s && s.best && b && b.pts > s.best && !ended('star')) { s.best = 0; U.banner('🏁 You took the record back', 'The Main Character is standing next to your car, clapping. It looks like it hurts.', 'done'); G.dirty(); }
  };
  S.sample = function () { const g = new THREE.Group(); g.add(propModel('fine'), propModel('club'), kioskModel(), S.office()); return g; };
  S.destroy = function () { alive = false; for (const k in live) clearLive(k); for (const id in run) endAct(id); for (const w in S.figs) dropFig(w); snailGone(); if (snail.shade) W.scene.remove(snail.shade); if (snail.chip) snail.chip.remove(); if (snail.edge) snail.edge.remove(); if (deco) W.removeObj(deco); G.actorOf = actorOf0; W.skyTint.k = 0; };
  S.kit = { shape, wash, body, front, figure, dropFig, near, R, later, tailTo, roof, isPerson, word, ticker, shake, xz, ll, clearLive };   // cft-rogues.js
  S.test = { live, tints, finish, spots, lines, placeSnail, propModel, kioskModel, awake, help, later: () => { const l = laterList; laterList = []; l.forEach(q => q[1]()); } };
  return S;
}

window.CFTStory = { attach };
})();
