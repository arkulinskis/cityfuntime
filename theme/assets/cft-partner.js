/* City Fun Time: what your sweetheart thinks of it (2026-12-30). The user: "girlfriend or boyfriend or spouse needs to react to your
   exploits. not too often, but for big events always. Also make sure her voice doesn't interfere with a narrator. Our goal is for her or
   him to be supportive." Lines and numbers: D.SWEET (cft-payback-data.js), recorded twice (Sam is who you date).
   const Q = CFTPartner.attach(G)   by cft-game.js (G.partner = Q). Nothing without save.partner.
   It watches counters (WATCH): a change is an exploit. Big ones (always: 1) are always answered, the rest at most every D.SWEET.gap seconds.
   One line waits its turn: no fight, no mission scene, no course, no joke from above, and the voice goes through the announcer's own
   queue (cft-cine.js Cn.tell), so two of them never talk at once. Next to you: a speech bubble; else a message with a heart.
   Q.on(ev) an exploit by hand · Q.log what was said · Tests: tools/live/paybacktest.js */
(function () {
'use strict';
function attach(G) {
  const D = G.D, W = G.W, U = G.ui, T = D.SWEET, last = {}, was = {}, Q = { log: [] };
  let alive = true, due = [], quietT = 0, small = G.rt.t - T.gap * 0.5, lookT = 0, helloT = 0;
  const c = k => (G.save.counters || {})[k] || 0, homes = () => (Array.isArray(G.save.homes) ? G.save.homes.length : 0), biz = () => (Array.isArray(G.save.biz) ? G.save.biz.length : Object.keys(G.save.biz || {}).length);
  const chapters = () => { const m = G.save.m || {}, by = {}; for (const q of D.MISSIONS) if (q.ch != null && !q.side) (by[q.ch] = by[q.ch] || []).push(m[q.id] && (m[q.id].s === 'done' || m[q.id].done)); return Object.values(by).filter(l => l.length > 1 && l.every(Boolean)).length; };
  const WATCH = { mega: () => c('megas'), boss: () => c('boss'), agent: () => c('agentdown'), king: () => c('kingdown'), block: () => c('blocks'), turf: () => c('turfs'), film: () => c('films'), blackout: () => c('deaths'), store: () => c('liberated'), secret: () => c('secrets'), hero: () => Math.floor(c('fires_out') / 5),
    level: () => Math.floor(G.level() / 5), home: homes, biz, dex: () => (G.save.focus ? 1 : 0), friend: () => Object.values(G.save.friends || {}).filter(Boolean).length, chapter: chapters };
  const have = () => !!G.save.partner && !G.dreaming();
  Q.on = function (ev) {
    const e = T.EV[ev]; if (!e || !have()) return false;
    if (!e.always) { if (G.rt.t - small < T.gap || due.length || Math.random() > T.chance) return false; small = G.rt.t; }
    if (due.some(q => q.ev === ev)) return false;
    due.push({ ev, t: T.wait, at: G.rt.t }); if (due.length > 2) due.shift(); return true;
  };
  function speak(ev) {
    const l = T.EV[ev].l; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === last[ev]) i = (i + 1) % l.length; last[ev] = i;
    const t = l[i], who = G.save.partner, near = G.actorOf ? G.actorOf(who, 14) : null, f = (G.rt.followers || []).find(q => q.who === who), obj = near || (f && Math.hypot(f.obj.position.x - W.player.pos.x, f.obj.position.z - W.player.pos.z) < 14 ? f.obj : null);
    if (obj) { const was2 = obj.userData.ownVoice; obj.userData.ownVoice = true; W.say(obj, t, Math.min(7, 1.5 + t.length * 0.06), true); obj.userData.ownVoice = was2; } else U.words.ticker(t, D.CAST[who] ? D.CAST[who].n : 'Sam', '💗');
    if (G.cine && G.cine.tell) G.cine.tell(who, t, { pri: 2, keep: T.keep }); Q.log.push({ ev, t, at: G.rt.t }); if (Q.log.length > 30) Q.log.shift(); G.addHappy(2);
    quietT = 9; helloT = 0;
  }
  // may somebody talk now? not over a fight, a scene, a course, a joke from above, or another voice
  const free = () => G.state() === 'play' && !G.rt.busy && !U.isOpen() && !W.cine && !(G.cine && (G.cine.playing || (G.cine.talking && G.cine.talking()))) && !(G.learn && G.learn.speaking && G.learn.speaking()) && !(G.jokes && G.jokes.now) && !(G.fun && G.fun.dying) && !(G.payback && G.payback.boss);
  Q.tick = function (dt, paused) {
    if (!alive || !dt) return; if (quietT > 0) quietT -= dt;
    if ((lookT -= dt) <= 0) { lookT = 1; for (const k in WATCH) { const v = WATCH[k](); if (was[k] == null) { was[k] = v; continue; } const up = v > was[k]; was[k] = v; if (up) Q.on(k); } if (have() && !paused) { helloT += 1; if (helloT > T.gap * 3) { helloT = 0; Q.on('hello'); } } }
    if (paused || !due.length) return; const q = due[0]; q.t -= dt;
    if (q.t <= 0 && quietT <= 0 && free() && (!U.words.level() || G.rt.t - q.at > 25)) { due.shift(); speak(q.ev); }
  };
  Q.waiting = () => due.length; Q.free = free; Q.destroy = () => { alive = false; };
  return Q;
}
window.CFTPartner = { attach };
})();
