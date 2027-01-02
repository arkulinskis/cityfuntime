/* cft-villains.js (2027-01-01, the user: "for villains, i would like there to be a dex like for other things. and it should suggest what to destroy to get it"):
   the Villain Dex on the phone (Dexes > Villains): everybody who comes when you wreck the city, how close each one is, what to smash next and where.

     G.villains = CFTVillains.attach(G, api)   its row: cft-parts.js     words and numbers: D.VILLAINS (cft-villains-data.js)     test: --villains (tools/live/villainstest.js)
     .list()        [{id, t, n, need, left, state: 'call' | 'due' | 'on' | 'done', met}]   the counting is done by cft-payback.js (Y.count, Y.words), the Tax Man by cft-taxman.js
     .next()        who is the least work to call: the suggestion at the top of the page
     .view(esc)     the page (cft-ui.js VIEWS.vdex)      .act(v)  its buttons: 'see:<id>', 'hunt:<id>', 'stop'; true = close the phone
     .hunt(id)      the gold arrow leads to the nearest thing to smash, then to the next, until that one is called   .goal() is asked by currentGoal (cft-game.js), .card() by the quest card when none is near
     .started()     you have smashed something that counts: the page turns up on the phone     .waiting()  how many wait for you to sleep (the badge)
   Following a mission, a map marker or a pin ends the hunt. What a kind of thing calls: D.REST.KIND and D.RUBBLE.BOSS.<id>.OF.
   In the save: save.villains = {hunt: id, back: the mission you followed before}; older saves need nothing. */
(function () {
'use strict';
window.CFTVillains = { attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, V = D.VILLAINS, L = V.T, { P, dist } = CFTParts.tools(G), S = {};
  const st = () => G.save.villains || (G.save.villains = {}), Y = () => G.payback, say = (s, o) => s.replace(/\{(\$|\w+)\}/g, (m, k) => (o[k] == null ? m : o[k]));
  const KINDS = { agent: ['car'], belle: ['house'] };
  for (const k in D.REST.KIND) (KINDS[D.REST.KIND[k]] = KINDS[D.REST.KIND[k]] || []).push(k);
  for (const id in D.RUBBLE.BOSS) KINDS[id] = D.RUBBLE.BOSS[id].OF.slice();
  let picked = null, aim = null, lookT = 0;

  S.list = () => {
    const s = Y().save();
    return Y().ids().filter(id => V.BOSS[id]).map(id => { const t = Y().words(id), need = t.after + 1, n = Math.min(need, Y().count(id)), state = s[id] || 'call'; return { id, t, n, need, left: Math.max(1, need - n), state, met: state === 'on' || state === 'done' }; });
  };
  const tax = () => { if (!G.taxman) return null; const x = G.save.taxman || {}, g = G.taxman.giving(), won = x.won > 0; return { id: 'tax', t: D.TAXMAN.t, n: Math.min(g.limit, G.save.money), need: g.limit, state: g.late ? 'on' : won ? 'done' : 'call', met: won || x.lost > 0 || g.late }; };
  // the least work first; one you have started on wins from one you have not
  S.next = () => S.list().filter(q => q.state === 'call').sort((a, b) => a.left - b.left || b.n - a.n)[0] || null;
  S.started = () => S.list().some(q => q.n > 0 || q.state !== 'call') || !!(tax() || {}).met;
  S.waiting = () => S.list().filter(q => q.state === 'due').length;
  const many = (id, n) => V.BOSS[id].what[n === 1 ? 0 : 1];

  // ------------------------------------------------------------------ the arrow
  const clear = () => !G.save.track && !G.rt.pinGoal && !(G.save.marks && G.save.marks.nav != null);
  const alive = e => (e.k === 'house' ? !e.b.gone : e.k === 'car' ? !e.c.gone && !(e.c.prop && W.isSmashed(e.c.prop.key)) : !W.isSmashed(e.key));
  S.find = id => {
    const p = P(); let best = null, bd = 1e9; const take = e => { const d = dist(e, p); if (d < bd) { bd = d; best = e; } };
    for (const k of KINDS[id] || []) {
      if (k === 'house') { const b = W.standingNear(p.x, p.z, V.houses)[0]; if (b) take({ k, x: b.cx, z: b.cz, b }); } else if (k === 'car') { const c = W.nearestCar(p.x, p.z, V.look); if (c) take({ k, x: c.x, z: c.z, c }); } else { const e = W.nearestKind(p.x, p.z, V.look, k); if (e) take({ k, x: e.x, z: e.z, key: e.key }); }
    }
    return best;
  };
  S.hunt = id => {
    const s = st(); if (G.save.track) s.back = G.save.track;
    G.save.track = null; G.marks().nav = null; G.rt.pinGoal = null; s.hunt = id; aim = S.find(id); lookT = V.again; G.dirty();
    U.toast(say(aim ? L.found : '🎯 ' + L.none, { what: many(id, aim ? 1 : 2), where: V.BOSS[id].where }));
  };
  S.stop = () => { const s = st(), b = s.back; s.hunt = null; s.back = null; aim = null; if (b && clear() && G.save.m[b] && G.save.m[b].s === 'active') G.track(b); G.dirty(); };
  S.hunting = () => st().hunt || null;
  S.goal = () => {
    const id = G.save.villains && G.save.villains.hunt; if (!id || !aim) return null;
    const q = S.list().find(x => x.id === id); return q ? { x: aim.x, z: aim.z, e: '🔨', label: say(L.goal, { what: many(id, 2) }), sub: say(L.sub, { n: q.left }) } : null;
  };
  S.card = () => { const id = S.hunting(); return id && !aim ? { t: say(L.look, { what: many(id, 2) }), s: V.BOSS[id].where } : null; };   // none near: the quest card says where they are
  S.tick = function (dt, still) {
    const s = G.save.villains; if (still || !s || !s.hunt) return;
    if (!clear()) { s.hunt = s.back = null; aim = null; return; }   // you follow something else now
    const q = S.list().find(x => x.id === s.hunt); if (!q || q.state !== 'call') return void S.stop();
    if (aim && !alive(aim)) { aim = null; lookT = 0; }
    if ((lookT -= dt) > 0) return; lookT = V.again;
    const e = S.find(s.hunt), p = P(); if (!e) { if (aim && dist(aim, p) > V.look * 1.5) aim = null; return; } if (!aim || dist(e, p) < dist(aim, p) * V.nearer) aim = e;
  };

  // ------------------------------------------------------------------ the page
  const face = (id, c) => { const i = V.FACES.indexOf(id); return '<i class="cft-vface ' + (c || '') + '" style="background-position:' + (i % 6) * 20 + '% ' + (Math.floor(i / 6) * 100 / 3).toFixed(2) + '%"></i>'; };
  S.face = face;
  const bar = (n, all) => '<div class="cft-bar"><i style="width:' + Math.min(100, n / all * 100).toFixed(1) + '%"></i></div>', up = s => s.charAt(0).toUpperCase() + s.slice(1);
  const gift = q => V.WON[q.id] || (q.t.won && q.t.won[1]) || '';
  function big(q, esc) {   // the one you look at, at the top
    const id = q.id, isTax = id === 'tax', on = S.hunting() === id, know = q.met, p = s => '<p>' + esc(s) + '</p>';
    const head = q.state === 'done' ? L.won : q.state === 'on' ? L.here : q.state === 'due' ? L.due : isTax ? '💰' : picked ? '🔨' : L.next;
    let h = '';
    if (isTax) h += p(q.state === 'on' ? L.taxOn : say(L.tax, { $: G.fmt$(q.need) })) + (q.state === 'on' ? '' : bar(q.n, q.need) + '<small>' + G.fmt$(q.n) + ' / ' + G.fmt$(q.need) + '</small>' + p(L.taxNo));
    else if (q.state === 'call') h += '<p class="do">' + esc(say(L.smash, { n: q.left, what: many(id, q.left) })) + '</p>' + bar(q.n, q.need) + '<small>' + q.n + ' / ' + q.need + '</small>' + p(V.BOSS[id].where);
    else if (q.state === 'due') h += p(L.dueD + (S.waiting() > 1 ? ' ' + L.dueN : ''));
    else if (q.state === 'on') h += p(L.onD);
    if (id === 'watts' && q.state !== 'done') h += p('🌙 ' + L.night);
    if (know && !isTax && q.state !== 'done' && D.REST.BOSS[id]) h += p(L.how + up(D.REST.BOSS[id].rumor.replace(/^I heard a rumor that /, '')));
    if (gift(q) && know) h += p((q.state === 'done' ? L.keep : L.present) + gift(q));
    return '<section class="cft-pcard cft-vbig" aria-live="polite">' + face(id, know ? '' : 'dark') + '<div><small class="k">' + head + '</small><b>' + esc(know ? q.t.n : L.some + ' you have not met') + '</b>' + h +
      (q.state === 'call' && !isTax ? '<div class="cft-row">' + (on ? '<button type="button" class="cft-btn sm" data-act="villain" data-v="stop">' + L.stop + '</button>' : '<button type="button" class="cft-btn sm primary" data-act="villain" data-v="hunt:' + id + '">' + L.hunt + '</button>') + '</div>' : '') + '</div></section>';
  }
  const ORDER = { on: 0, due: 1, call: 2, done: 3 };
  S.view = function (esc) {
    const l = S.list(), x = tax(), all = x ? l.concat(x) : l, won = all.filter(q => q.state === 'done').length, nx = S.next();
    const top = all.find(q => q.id === picked) || l.find(q => q.id === S.hunting() && q.state === 'call') || all.find(q => q.state === 'on') || l.find(q => q.state === 'due') || nx || null;
    const small = q => '<button type="button" class="cft-dexp cft-vcard ' + (q.met ? 'got ' : '') + q.state + (top && top.id === q.id ? ' sel' : '') + '" data-act="villain" data-v="see:' + q.id + '">' + face(q.id, q.met ? '' : 'dark') +
      '<b>' + esc(q.met ? q.t.short || q.t.n : '???') + '</b><small>' + esc(q.state === 'done' ? L.won : q.state === 'on' ? L.here : q.state === 'due' ? L.due : q.id === 'tax' ? 'Carry ' + G.fmt$(q.need) : say(L.smash, { n: q.left, what: many(q.id, q.left) })) + '</small>' + (q.state === 'call' ? bar(q.n, q.need) : '') + '</button>';
    const near = (a, b) => ORDER[a.state] - ORDER[b.state] || (a.state === 'call' ? (a.id === 'tax') - (b.id === 'tax') || a.left - b.left || b.n - a.n : 0);
    return '<div class="cft-pcard cft-dexhead"><b>🦹 ' + won + ' / ' + all.length + ' villains beaten</b>' + bar(won, all.length) + '<small>' + esc(won === all.length ? L.all : L.head) + '</small></div>' +
      (top ? big(top, esc) : '') + '<div class="cft-dexg cft-vgrid">' + all.slice().sort(near).map(small).join('') + '</div>' +
      (G.story && U.appShown('story') ? '<div class="cft-sec cft-vcity"><h4>' + L.city + '</h4><p class="muted small">' + esc(L.cityD) + '</p><button type="button" class="cft-btn sm" data-app="story">' + L.cityB + '</button></div>' : '');
  };
  S.act = v => { const [a, id] = v.split(':'); if (a === 'see') { picked = id; return 'top'; } if (a === 'hunt') { picked = null; S.hunt(id); return true; } if (a === 'stop') S.stop(); return false; };
  S.opened = () => { picked = null; };   // the phone opens the page afresh: the suggestion is on top again
  S.destroy = function () {};
  return S;
} };
})();
