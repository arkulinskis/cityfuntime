// The Runaway Book (cft-tale.js + cft-tale-data.js), run inside the game page by tools/live/game_test.py (--tale): a bot plays every
// storybook mission through its real steps; the look comes and goes and leaves your own style alone; every line has its clip; the
// last mission opens by itself; three waves with everybody beside you, saved and loaded in between; nothing is left behind.
// Results in window.__taleOut, done flag window.__taleDone.
window.__taleOut = []; window.__taleDone = false;
(async () => {
  const out = window.__taleOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, S = G.story, T = G.tale, B = D.TALE, C = window.CFTCine, p = W.player.pos;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false }); delete window.CFT_TEST.campaign;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), sim = n => { for (let i = 0; i < n; i++) { if (!G.rt.busy) W.controls.enabled = true; F.heal(1e9); G.stepSim(1); } };
  async function drain() { for (let i = 0; i < 400; i++) { await sleep(6); const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg'); if (c) { const l = [...c.querySelectorAll('[data-k]:not(.off)')]; l[i % l.length].click(); continue; } if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; } if (!document.querySelector('.cft-ov')) { await sleep(20); if (!document.querySelector('.cft-ov') && !G.rt.busy) return; } else U.closeAll(); } }
  const clear = () => { for (const m of F.monsters.slice()) if (!m.ink) F.removeMonster(m); };
  const go = q => { const w = W.clearAt(q.x, q.z, 0.5) ? q : W.nearestWalk(q.x, q.z, 30) || q; W.teleport(w.x, w.z); };
  const open = id => { const m = G.MISSION[id]; for (const r of m.req.m) if (!s.m[r] || s.m[r].s !== 'done') s.m[r] = { s: 'done', done: 1 }; };
  const DO = {
    async choice(id, st, ms) { if (ms.tg && ms.tg.lat != null) go(G.xz(ms.tg)); sim(20); G.triggerStep(id); await drain(); return !st.key || !!s.story.ch[st.key]; },
    async collect(id, st) { for (let r = 0; r < 60 && G.curStep(id) === st; r++) { const k = G.rt.pickups.find(q => q.mission === id && !q.dead); if (k) W.teleport(k.x, k.z, 0); sim(12); await drain(); if (k && !k.dead && k.lift) { W.player.pos.y = k.gy; sim(3); } } return G.curStep(id) !== st; },
    async count(id, st) { s.counters[st.key] = (s.counters[st.key] || 0) + st.n; sim(40); return G.curStep(id) !== st; },
    async chat(id, st) { s.counters.chats = (s.counters.chats || 0) + st.n; sim(40); return G.curStep(id) !== st; },
    async walk(id, st) { W.player.footMoved += st.m + 1; sim(40); return G.curStep(id) !== st; },
    async deliver(id, st, ms) { go(G.xz(ms.tg)); sim(40); await drain(); if (G.curStep(id) === st) { G.interact(); await drain(); sim(20); } return G.curStep(id) !== st; },
    async chase(id, st, ms) { go(G.xz(ms.tg)); sim(20); for (let i = 0; i < 40 && G.curStep(id) === st; i++) { if (G.rt.chase) W.teleport(G.rt.chase.obj.position.x, G.rt.chase.obj.position.z); else { G.interact(); await drain(); } sim(6); } return G.curStep(id) !== st; },
    async story(id, st, ms) { return ACT[st.act](id, st, ms); },
  };
  const ACT = {
    async giants(id, st, ms) { go(G.xz(ms.tg)); sim(4); const r = S.run[id]; const n0 = r.list.length; let tooFast = 0; { const g = r.list[0]; g.t = 0; g.stun = 0; sim(5); W.teleport(g.x + 1.6, g.z); const h = g.hp; S.meleeHit(p, { x: -1, z: 0 }, { reach: 2 }); if (g.fast && g.hp === h) tooFast++; }
      for (let i = 0; i < 3000 && G.curStep(id) === st; i++) { const g = S.run[id] && S.run[id].list && S.run[id].list.find(q => !q.fall); if (g) { W.teleport(g.x + 1.6, g.z); const h = g.hp; S.meleeHit(p, { x: -1, z: 0 }, { reach: 2 }); if (g.fast && g.hp === h) tooFast++; } sim(8); } ok(n0 === 3 && tooFast > 0, 'giants: three of them, a hit counts only while the sails are slow (' + tooFast + ' too early)'); return G.curStep(id) !== st; },
    async hut(id, st, ms) { go(G.xz(ms.tg)); sim(4); const r = S.run[id], x0 = r.x, z0 = r.z; W.teleport(r.x + 14, r.z); sim(300); const ran = Math.hypot(r.x - x0, r.z - z0); let t = 0; for (; t < 500 && G.curStep(id) === st; t++) { const q = S.run[id]; if (q && q.obj && !(q.safe > 0)) W.teleport(q.x + 1.5, q.z + 1.5); sim(8); } ok(ran > 8, 'the hut runs (' + Math.round(ran) + ' m in 5 s) and is tagged three times'); return G.curStep(id) !== st; },
    async war(id, st, ms) {
      if (st.wave === 1) go(G.xz(ms.tg)); sim(4); await drain(); const n = T.test.crew.filter(c => c.who !== 'blank').length; let shakes = 0, most = 0, alive = 0; const sh = W.shake; W.shake = (...a) => { if (!/hurt/.test(new Error().stack || '')) shakes++; return sh(...a); };
      // friends alone first: they do harm, the picture stays still
      sim(200); const seen = F.monsters.filter(m => m.ink); let hit0 = 0; for (let i = 0; i < 60 && G.curStep(id) === st; i++) { F.heal(1e9); sim(12); hit0 = Math.max(hit0, F.monsters.filter(m => m.ink && m.hp < m.mhp).length + ms.k); most = Math.max(most, F.monsters.filter(m => m.ink).length); } const byFriends = G.curStep(id) === st ? ms.k : st.n; W.shake = sh;
      let boss = null, floor = 1;
      if (st.wave === 3) { for (let i = 0; i < 260 && !boss; i++) { boss = F.monsters.find(m => m.blot); if (!boss) { const m = F.monsters.find(q => q.ink); if (m) F.hitMonster(m, { dmg: 1e6, word: 'T' }, { x: 0, z: 1 }); sim(10); } } if (boss) { for (let i = 0; i < 40; i++) T.test.strike(boss, 5, 'T', {}, { x: 0, z: 1 }); floor = boss.hp / boss.mhp; } ok(!!boss && !boss.dead && floor > 0.05, 'the Great Blot comes, and the last blow is left for you (friends stop at ' + Math.round(floor * 100) + '%)'); }
      if (st.wave === 2) { s.m[id].k = Math.min(s.m[id].k || 0, 9); const js = JSON.parse(JSON.stringify(s.m[id])); S.endAct(id); for (const c of T.test.crew.slice()) T.test.leave(c, true); sim(6); ok(js.sc === 1 && !document.querySelector('.cft-ov') && T.test.crew.length === B.cast().length, 'saved and loaded in the middle: no second talk, everybody is back'); }
      for (let i = 0; i < 900 && G.curStep(id) === st; i++) { const m = F.monsters.find(q => q.ink && !q.dead); if (m) F.hitMonster(m, { dmg: 1e6, word: 'T' }, { x: 0, z: 1 }); sim(6); alive = Math.max(alive, F.monsters.filter(q => q.ink).length); }
      sim(4); ok(n === B.cast().length && (hit0 > 0) && G.curStep(id) !== st, 'wave ' + st.wave + ': ' + n + ' friends, they beat ' + byFriends + ' by themselves, at most ' + Math.max(most, alive) + ' figments at once'); ok(!shakes, 'the picture never shakes for a blow that is not yours (' + shakes + ')'); ok(!F.monsters.some(m => m.ink), 'no ink left after it'); return G.curStep(id) !== st; },
  };
  try {
    U.closeAll(); await sleep(100); await drain(); for (const id of G.activeMissions()) G.abandon(id); s.m['c1-couch'] = { s: 'done', done: 1 }; s.xp = 4000; s.clock = 12; s.settings.sound = false; G.rt.busy = false; clear(); sim(20);
    const TM = D.MISSIONS.filter(m => m.tale); ok(!!T && TM.length === 9 && TM.every(m => m.vil && m.ch === B.CH), 'nine storybook missions, ' + B.WHO.length + ' friends');
    ok(B.LIVE.test('cityfuntime.com') && B.LIVE.test('cityfuntime.arvifun.com') && B.LIVE.test('city-fun-time.anvil.app') && !B.LIVE.test('localhost') && B.LATER.pooh === Date.UTC(2027, 0, 1) && !B.free('pooh', Date.UTC(2026, 11, 28), 'America/Toronto') && B.free('pooh', Date.UTC(2027, 0, 2), 'America/Toronto') && !B.free('pooh', Date.UTC(2027, 0, 2), 'Europe/Madrid') && B.free('pooh', Date.UTC(2037, 0, 2), 'Europe/Madrid') && B.free('alice', 0, 'Europe/Madrid'), 'the bear waits for 1 January 2027 on the live address, in Spain for 2037');
    { // every line has a voice
      const no = [], has = (who, raw, place, kind) => { const sp = C.speaker(raw, who, D, kind); if (/[a-z]{2}/i.test(sp.text) && !(G.cine && G.cine.clip(sp.id, raw, place))) no.push(raw); return 1; }; let n = 0;
      for (const m of TM) { const pl = C.introPlace(m, D); for (const l of m.intro) n += has(m.giver, l, pl); for (const l of m.outro) n += has(m.giver, l, ''); for (const q of m.steps) { for (const l of q.scene || []) n += has('alice', l, '', 'scene'); for (const l of q.say || []) n += has(q.who || m.giver, l, '', q.do === 'choice' ? 'scene' : 'say'); for (const o of q.opts || []) for (const l of o.reply) n += has(q.who, l, '', 'scene'); } }
      for (const w in B.BARK) for (const l of B.BARK[w]) n += has(w, l, '', 'scene'); ok(!no.length, n + ' lines, every one has a clip' + (no.length ? ': missing ' + no.slice(0, 3).join(' / ') : ''));
      const files = Object.values(window.CFT_VO.clips).filter(c => Array.isArray(c) && /cfttale/.test(c[0])), u = files[7]; const r = await fetch(G.cine.clip('alice', TM[0].intro[0], C.introPlace(TM[0], D)).url).catch(() => null); ok(files.length > 160 && u[2].length > 5 && r && r.ok, files.length + ' clips with mouth movements, the first one loads');
    }
    G.setStyle({ id: null, k: 1 });
    for (const m of TM.filter(q => q.id !== B.WAR).sort((a, b) => a.req.m.length - b.req.m.length || B.WHO.indexOf(a.giver) - B.WHO.indexOf(b.giver))) {
      const id = m.id; open(id); G.refreshAvailability(); sim(4); const free = G.openMissions().includes(id); const sp = G.spotOf(m.giver, m.at), a = G.xz(sp); go(a); sim(60); const fig = G.actorOf(m.giver, 40);
      G.accept(id); s.track = id; await drain(); let bad = null; const seen = [];
      sim(200); const lk = T.look || {}; const lookOk = !W.post || !W.post.tale || (lk.id === m.giver && Math.abs(lk.k - B.LOOK_K) < 0.01 && !G.styleOf().id);
      for (let i = 0; i < 6 && s.m[id] && s.m[id].s === 'active'; i++) { const st = G.curStep(id), ms = s.m[id]; seen.push(st.do + (st.act ? ':' + st.act : '')); clear(); const r = await DO[st.do](id, st, ms); await drain(); if (!r) { bad = st.do + ' ' + (st.act || st.what || st.key || ''); break; } sim(10); await drain(); }
      ok(free && !!fig && fig.userData.kind === 'tale' && !bad && s.m[id].s === 'done', D.CAST[m.giver].n + ' "' + m.title + '": ' + seen.join(' > ') + (free ? '' : ' NOT OPEN') + (fig ? '' : ' NOBODY THERE') + (bad ? ' STUCK at ' + bad : ''));
      ok(lookOk, 'look "' + B.LOOKS[m.giver][1] + '" at ' + lk.k + ' over your own style');
    }
    s.track = null; sim(260); ok(!W.post || !W.post.tale || !T.look.id, 'the look fades out again'); if (!W.post || !W.post.tale) out.push('INFO no post-processing here: looks not drawn');
    G.refreshAvailability(); sim(4); ok(T.test.allDone() && G.openMissions().includes(B.WAR), 'everybody is helped: the last page opens by itself');
    { const id = B.WAR, m = G.MISSION[id], kids0 = W.scene.children.length; go(G.xz(G.spotOf(m.giver, m.at))); sim(40); G.accept(id); s.track = id; await drain(); let bad = null;
      for (let i = 0; i < 6 && s.m[id].s === 'active'; i++) { const st = G.curStep(id); clear(); const r = await DO[st.do](id, st, s.m[id]); await drain(); if (!r) { bad = st.do + (st.wave || ''); break; } }
      ok(!bad && s.m[id].s === 'done' && !!s.story.ch.tl_end, 'the war is won and the page has a story' + (bad ? ' STUCK at ' + bad : '')); s.track = null; sim(60 * 30); ok(!T.test.crew.length && !F.monsters.some(q => q.ink), 'half a minute later everybody has gone home (' + (W.scene.children.length - kids0) + ' things more in the scene)'); }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  window.__taleDone = true;
})();
