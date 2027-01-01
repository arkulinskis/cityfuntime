/* cft-rest.js (2027-01-01): sleep, and what hangs on it. The user: "It would suck to run through all of them right away by just destroying everything, so
   between every monster there needs to be a nap. After a nap about 60 seconds in there should be a menacing "do you think we forgot all the X you
   destroyed??" and then the monster appears" ... "the player has to go to sleep at least once every 3 days" ... "if you defeated the boss of the destroyed
   object, then the object you were previously destroying now respawns almost immediately" ... "if you have a spouse or a partner they can tell you how to
   defeat the boss that attacks you ... If there is no girlfriend then god helps out with that".

     G.rest = CFTRest.attach(G, api)   its row: cft-parts.js     words and numbers: D.REST (cft-rest-data.js)     test: --rest (tools/live/resttest.js)
     WHO COMES: cft-payback.js watch() puts a boss on the list (S.listed); nextOne() asks S.ready() (slept since the last one, and awake for D.REST.call s),
       takes the longest waiting one (S.order), has him speak first (S.taunt) and enter as a giant (intro there); S.met() = that was the one for this sleep.
       The Tax Man keeps his own calendar (cft-taxman.js). Tests of the fights (CFT_TEST.payback) go without this unless CFT_TEST.pace.
     HOW TIRED: S.hours() awake -> S.level() 0 fresh, 1 yawns, 2 tired, 3 heavy eyes; at awake.drop you fall asleep where you stand, never in a fight, a mission
       scene, a race or a vehicle. S.drain() how fast running tires you · S.woke(o) from G.sleep (cft-game.js) · S.interaction(p) a nap on a bench · S.say() for the home panel
     WHAT COMES BACK: S.back(kind) = its boss is beaten; W.broken, W.regrow (cft-world.js), G.wreck.hurry for houses
     WHO TELLS YOU: S.rumor(boss): your sweetheart (voice sam), else the voice from above ('above', recorded in a cathedral: tools/voice_missions.py)
   In the save: G.save.rest {at: gameMin of waking up, call: one may come, list: [who waits], told} made on first use (st()), so older saves need nothing. */
(function () {
'use strict';
window.CFTRest = { attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, F = G.fun, T = D.REST, { P, pick, rnd, clamp, gy, dist, onFoot, busy, calm, synth } = CFTParts.tools(G), S = { log: [] };
  const st = () => { const r = G.save.rest || (G.save.rest = {}); if (r.at == null || r.at > G.save.gameMin) r.at = G.save.gameMin; if (!Array.isArray(r.list)) r.list = []; return r; };
  const Y = () => G.payback, test = () => window.CFT_TEST || null, think = t => { W.say(W.avatar, '💭 ' + t, 4.5, true); S.log.push(t); };
  let callT = 0, yawnT = 20, blinkT = 8, scanT = 0, boingT = 0, dozing = false, fight = null, alive = true;
  const OF = Object.assign({}, T.KIND); if (D.RUBBLE) for (const id in D.RUBBLE.BOSS) for (const k of D.RUBBLE.BOSS[id].OF) OF[k] = id;

  // ------------------------------------------------------------------ one boss per sleep
  S.paced = () => !(test() && test().payback && !test().pace);
  S.listed = function (id) {   // you broke one too many: he waits until you have slept
    const r = st(), b = T.BOSS[id]; if (!b) return; if (!r.list.includes(id)) r.list.push(id); G.dirty();
    const t = T.SAY.list.replace('{what}', b.what); U.log.add({ kind: 'street', e: '📝', who: '', text: t }); if (G.hero) G.hero.ticker(t, 'The street', '📝');
    if (!r.told) { r.told = 1; U.tip('📝 One of them comes per sleep. Sleep at home, or take a nap on a bench, and about a minute after you wake up somebody has a word with you.'); }
  };
  S.order = () => { const s = Y().save(), r = st(); r.list = r.list.filter(id => s[id] === 'due'); for (const id of Y().ids()) if (s[id] === 'due' && !r.list.includes(id) && T.BOSS[id]) r.list.push(id); return r.list; };
  S.ready = () => !!st().call && callT >= T.call && !(G.camp && G.camp.megaNear(80)) && !busy() && !U.words.level();
  S.met = () => { const r = st(); r.call = 0; callT = 0; G.dirty(); };
  S.taunt = function (id, voice) {
    const t = T.BOSS[id].taunt; U.banner('👁️ ' + t, '', 'fail'); U.log.add({ kind: 'street', e: '👁️', who: '???', text: t }); if (G.cine && G.cine.tell) G.cine.tell(voice, t, { pri: 5, keep: 14 }); S.log.push(t);
    synth().chirp(74, 38, 2.4, 'sine', 0.15); synth().noise(2.2, 0.05, 120, 0.6);
  };

  // ------------------------------------------------------------------ how tired you are
  S.hours = () => Math.max(0, (G.save.gameMin - st().at) / 60);
  S.level = () => { const h = S.hours(), a = T.awake; return h >= a.heavy ? 3 : h >= a.tired ? 2 : h >= a.yawn ? 1 : 0; };
  S.drain = () => T.drain[S.level()];
  S.say = () => { const h = Math.floor(S.hours()), d = Math.floor(h / 24), n = S.order().length; return 'Awake for ' + (d ? d + (d > 1 ? ' days ' : ' day ') : '') + h % 24 + ' h. Fills your energy, and you earn double XP for a while.' + (n ? ' ' + (n > 1 ? n + ' of them are' : 'Somebody is') + ' waiting for you to wake up.' : ''); };
  S.woke = function (o) { const r = st(), g = G.save.gameMin; r.at = o && o.back ? Math.min(g, Math.max(r.at, g - S.hours() * 60 + o.back * 60)) : g; r.call = S.order().length ? 1 : 0; r.warned = 0; callT = 0; yawnT = T.yawnEvery; blinkT = T.blinkEvery; G.dirty(); };
  // a nap: on a bench that still stands, when you have been up for a while and nobody is after you
  const foeNear = r => F.monsters.some(m => !m.dead && Math.hypot(m.x - P().x, m.z - P().z) < r);
  S.interaction = function (p) {
    if (!onFoot() || S.hours() < T.nap.from || G.rt.race || G.rt.chase || (Y() && Y().boss) || F.chasers.length || !W.nearestKind(p.x, p.z, T.nap.r, 'bench') || foeNear(12)) return null;
    return { t: '😴 Nap on the bench', fn: S.nap };
  };
  S.nap = async function () { if (dozing) return; dozing = true; try { await G.sleep({ hours: T.nap.hours, fill: T.nap.fill, rough: true, back: T.nap.back, text: pick(T.SAY.nap) }); api.bump('naps'); } finally { dozing = false; } };
  S.doze = async function () {   // three days: you sleep where you stand
    if (dozing) return; dozing = true; api.bump('dozes'); const s = G.save, take = Math.min(T.drop.most, Math.floor(s.money * T.drop.pigeon));
    try { await G.sleep({ fill: T.drop.fill, rough: true, text: pick(T.SAY.drop) }); if (!alive) return; if (take > 0) { s.money -= take; U.hud.bump('money'); } U.banner('😴 Three days awake was too long', 'You slept on the street.' + (take > 0 ? ' A pigeon helped itself to $' + take + '.' : '') + ' A bed fills you up, a bench does too.', 'day'); } finally { dozing = false; }
  };
  const lids = [0, 1].map(i => { const e = document.createElement('div'); e.className = 'cft-lid'; e.dataset.lid = i; e.setAttribute('aria-hidden', 'true'); e.hidden = true; U.canvas.parentElement.appendChild(e); return e; });
  let lidT = 0; const blink = () => { lidT = 0.62; for (const e of lids) { e.hidden = false; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); } };
  function yawn() { synth().chirp(240, 420, 0.5, 'sine', 0.05); setTimeout(() => { if (alive) synth().chirp(430, 130, 1.1, 'sine', 0.05); }, 480); }
  function tired(dt) {
    if (lidT > 0 && (lidT -= dt) <= 0) for (const e of lids) e.hidden = true;
    const l = S.level(), waits = S.order().length > 0 && !st().call; if ((!l && !waits) || calm()) return;
    const quiet = !foeNear(14) && !(Y() && Y().boss) && !F.chasers.length && !G.rt.race && !G.rt.chase && !W.cine && !(G.cine && (G.cine.playing || G.cine.talking()));
    if ((yawnT -= dt) <= 0 && quiet) { yawnT = T.yawnEvery * rnd(0.8, 1.3) / Math.max(1, l * 0.8); if (l) yawn(); think(pick(waits && Math.random() < 0.5 ? T.SAY.wait : l ? [T.SAY.yawn, T.SAY.tired, T.SAY.heavy][l - 1] : T.SAY.wait)); if (l > 1 && !st().warned) { st().warned = 1; U.tip('😴 You sleep at least once in three days, or you fall asleep where you stand. Your bed is best, a bench will do.'); } }
    if (l === 3 && (blinkT -= dt) <= 0 && quiet) { blinkT = T.blinkEvery * rnd(0.7, 1.2); if (W.ride().mode !== 'drive') blink(); }
    if (S.hours() >= T.awake.drop && quiet && onFoot() && W.player.grounded && !dozing && !G.activeMissions().some(id => ['race', 'chase', 'escort'].includes((G.curStep(id) || {}).do))) S.doze();
  }

  // ------------------------------------------------------------------ what comes back once its boss is beaten
  S.back = kind => { const id = OF[kind]; return !!id && !!Y() && Y().has(id); };
  W.comesBack = S.back;
  function boing(x, z, big) {   // quiet, and quieter further away
    const d = Math.hypot(x - P().x, z - P().z); if (boingT > 0 || d > T.back.hear) return; boingT = 0.11; const v = T.back.loud * (1 - d / T.back.hear) * (big ? 1.5 : 1), f = (big ? 95 : 170) * rnd(0.9, 1.15);
    synth().chirp(f, f * 2.9, 0.13, 'sine', v); setTimeout(() => { if (alive) synth().chirp(f * 2.5, f * 1.4, 0.16, 'sine', v * 0.8); }, 120); setTimeout(() => { if (alive) synth().chirp(f * 1.5, f * 2, 0.14, 'sine', v * 0.5); }, 270); S.boings = (S.boings || 0) + 1;
  }
  function scan() {
    const p = P(), B = T.back, now = W.lifeT();
    for (const e of W.broken) {
      if (!S.back(e.k) || now - e.brokeAt < (B.hold[e.k] || B.wait)) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < B.gap + (B.wide[e.k] || 0.3)) continue;
      if (Y().boss && !Y().boss.leaving && d < 3.5) continue;
      if (W.regrow(e, d < 70 ? B.secs : 0) && d < 70) boing(e.x, e.z);
    }
    if (G.wreck && S.back('house')) for (const r of G.wreck.downs) if (!r.fast && r.t > B.house && r.phase !== 'act' && W.buildingNear(r.b, p.x, p.z) > B.gap && G.wreck.hurry(r)) { boing(r.b.cx, r.b.cz, true); setTimeout(() => { if (alive) boing(r.b.cx, r.b.cz, true); }, 800); }
  }

  // ------------------------------------------------------------------ "I heard a rumor that..."
  S.rumor = function (b) {
    const q = T.BOSS[b.id]; if (!q) return null; const who = G.save.partner; let t = q.god, e = '☁️', name = 'A voice from above', voice = 'above';
    if (who) {
      t = q.rumor; e = '💗'; name = D.CAST[who] ? D.CAST[who].n : 'Sam'; voice = who; const f = (G.rt.followers || []).find(o => o.who === who), near = (G.actorOf && G.actorOf(who, 14)) || (f && dist({ x: f.obj.position.x, z: f.obj.position.z }, P()) < 14 ? f.obj : null);
      if (near) { const u = near.userData, was = u.ownVoice; u.ownVoice = true; W.say(near, t, clamp(1.5 + t.length * 0.06, 4, 8), true); u.ownVoice = was; }
    }
    U.words.ticker(t, name, e); U.log.add({ kind: 'street', e, who: name, text: t }); if (G.cine && G.cine.tell) G.cine.tell(voice, t, { pri: 4, keep: 16 }); S.log.push(t); S.said = { id: b.id, voice, t }; return t;
  };
  function whisper(dt) {
    const b = Y() && Y().boss; if (!b || b.leaving || b.intro) { fight = null; return; }
    if (!fight || fight.b !== b) fight = { b, t: 0, done: false }; if (fight.done) return; fight.t += dt;
    if (fight.t > T.rumor && (!(G.cine && G.cine.talking()) || fight.t > T.rumor + 9)) { fight.done = true; S.rumor(b); }
  }

  S.tick = function (dt, still) {
    if (!alive || !dt) return; if (boingT > 0) boingT -= dt;
    if (still) return; if (st().call && !(calm() && !test().payback) && !G.dreaming()) callT += dt;
    if ((scanT -= dt) <= 0) { scanT = 0.15; scan(); }
    whisper(dt); tired(dt);
  };
  S.test = { get callT() { return callT; }, set callT(v) { callT = v; }, blink, scan, boing, get lids() { return !lids[0].hidden; } };
  S.destroy = function () { alive = false; W.comesBack = null; for (const e of lids) e.remove(); };
  if (st().call == null) st().call = Y() && S.order().length ? 1 : 0;   // a life from before this, with one of them on his way: he comes a minute after you start
  return S;
} };
})();
