// How much does the game say in ten minutes? Paste into (or eval in) a running page: __clutter.start({name: 'Kyle'}), wait, __clutter.report().
// A small bot plays with real key events: it fights what is near, walks to its goal (far ones: it is put 25 m away), presses E, clicks through
// talks, hits a wall now and then and opens the phone every two minutes. Counted: headlines, banners, tips, answers (toasts), ticker lines,
// compliments (out loud), the feed, texts shown more than once, boxes on screen at the same time, boxes in a fight, apps and badges.
// Used for the toxic round 4, N11 + K10 (2026-12-25).
(() => {
  const G = window.__cft, W = G.W, D = G.D, S = window.__clutter = { on: false, log: [], samples: 0, two: 0, three: 0, fightS: 0, fightBox: 0, phone: [] };
  const shell = document.querySelector('.cft'), now = () => performance.now() / 1000; let t0 = 0, iv = 0;
  const rx = l => l.map(t => t.replace(/\{name\}/gi, '~')), nice = new Set([].concat(...['flirts', 'welcome'].map(k => rx(D.HYPE[k])), ...Object.values(D.PRAISE).map(p => rx(p.say)))), plain = t => String(t).split(G.save.name || '~').join('~').split((G.save.name || '~').toUpperCase()).join('~');
  const note = (k, t) => { if (S.on) S.log.push([+(now() - t0).toFixed(1), k, t, G.dreaming() ? 'dream' : '']); };
  const say0 = W.say; W.say = function (o, text) { const n = W.scene ? o.children.length : 0, r = say0.apply(this, arguments); if (nice.has(plain(text)) && o.children.length >= n) note('compliment', text); return r; };
  new MutationObserver(l => { for (const m of l) for (const e of m.addedNodes) { if (e.nodeType !== 1) continue; const k = e.classList.contains('cft-hw') ? 'headline' : e.classList.contains('cft-banner') ? 'banner' : e.classList.contains('cft-tk') ? 'ticker' : e.classList.contains('cft-fi') ? 'feed' : 0; if (k) setTimeout(() => note(k, e.textContent), 0); } }).observe(shell, { childList: true, subtree: true });
  const toast = shell.querySelector('[data-toast]'); let was = '';
  const key = (code, up) => document.dispatchEvent(new KeyboardEvent(up ? 'keyup' : 'keydown', { code, bubbles: true }));
  const vis = q => { const e = shell.querySelector(q); return !!e && !e.hidden && e.getClientRects().length > 0; };
  let step = 0, eT = 0, spawnT = 40, phoneT = 110, clickT = 0, wallT = 25;
  function tick() {
    if (!S.on) return;
    const t = now() - t0, p = W.player.pos, F = G.fun; step++;
    const show = toast.classList.contains('show') ? toast.textContent : ''; if (show && show !== was) note(toast.classList.contains('tip') ? 'tip' : 'answer', show); was = show;
    const fight = F.monsters.some(m => !m.dead && Math.hypot(m.x - p.x, m.z - p.z) < 12), boxes = (show ? 1 : 0) + (vis('.cft-banner') ? 1 : 0) + (vis('.cft-tk') ? 1 : 0) + (vis('[data-timer]') ? 1 : 0);
    if (G.state() === 'play') { S.samples++; if (boxes > 1) S.two++; if (boxes > 2) S.three++; if (fight) { S.fightS++; if (show || vis('.cft-banner') || vis('.cft-tk')) S.fightBox++; } }
    const f = G.save.fun; if (f && f.hp < 25) f.hp = 60;
    if (G.ui.isOpen()) { W.input.f = 0; if (t - clickT < 1.1) return; clickT = t;
      const ph = shell.querySelector('.cft-phone'); if (ph) { S.phone.push([Math.round(t), shell.querySelectorAll('.cft-app').length, shell.querySelectorAll('.cft-app i').length, [...shell.querySelectorAll('.cft-app')].map(e => e.dataset.app + (e.querySelector('i') ? '(' + e.querySelector('i').textContent + ')' : '')).join(' ')]); G.ui.closeAll(); return; }
      const b = shell.querySelector('.cft-askf button[type=submit], .cft-quiz [data-done], .cft-choose [data-k], .cft-dlg [data-k]:not(.lock)') || shell.querySelector('.cft-dlg'); if (b) b.click(); else G.ui.closeAll(); return; }
    if (G.state() !== 'play' || G.rt.busy) return;
    if (t > phoneT && !G.dreaming()) { phoneT = t + 120; G.ui.phone(); clickT = t; return; }
    if (t > spawnT && !G.dreaming()) { spawnT = t + 55; const k = ['slime', 'rat', 'cone', 'pigeon'].filter(q => D.MONSTERS[q]); for (let i = 0; i < 3; i++) F.spawnMonster(k[i % k.length], p.x + 7 * Math.cos(i * 2), p.z + 7 * Math.sin(i * 2), { lvl: G.level() }); }
    let to = null, d = 1e9; for (const m of F.monsters) if (!m.dead) { const q = Math.hypot(m.x - p.x, m.z - p.z); if (q < Math.min(d, 14)) { d = q; to = m; } }
    const goal = to ? null : G.rt.goal; if (goal) { d = Math.hypot(goal.x - p.x, goal.z - p.z); if (d > 60 && !G.dreaming()) { const q = W.nearestWalk(goal.x + 18, goal.z + 12, 40) || { x: goal.x + 18, z: goal.z + 12 }; W.teleport(q.x, q.z); return; } to = goal; }
    if (to) W.cam.yaw = Math.atan2(-(to.x - p.x), -(to.z - p.z)); else if (step % 40 === 0) W.cam.yaw += 1.3;
    W.input.f = !to || d > 1.6 ? 1 : 0; W.input.sprint = step % 100 < 50; if (step % 37 === 0) W.input.jump = true;
    if (step % 230 === 0) { const q = 'Digit' + (1 + Math.floor(Math.random() * 3)); key(q); key(q, true); }
    if ((goal ? G.dreaming() : to && d < 3) || t > wallT) { if (step % 4 === 0) { key('KeyF'); key('KeyF', true); } if (t > wallT + 2) wallT = t + 30; }
    else if (goal && d < 6 && t - eT > 2) { eT = t; key('KeyE'); key('KeyE', true); }
  }
  S.start = () => { t0 = now(); S.on = true; clearInterval(iv); iv = setInterval(tick, 100); };
  S.report = () => { const n = {}, late = {}, rep = {}; for (const [, k, t, dr] of S.log) { n[k] = (n[k] || 0) + 1; if (!dr) late[k] = (late[k] || 0) + 1; const q = k + ': ' + t; rep[q] = (rep[q] || 0) + 1; }
    const nc = S.log.filter(l => l[1] === 'compliment').map(l => l[0]);
    return JSON.stringify({ secs: Math.round(now() - t0), level: G.level(), all: n, awake: late, twoBoxes: +(100 * S.two / S.samples).toFixed(1), threeBoxes: +(100 * S.three / S.samples).toFixed(1), boxInFight: +(100 * S.fightBox / Math.max(1, S.fightS)).toFixed(1), fightSecs: Math.round(S.fightS / 10), phone: S.phone, tipsTwice: Object.entries(rep).filter(e => e[1] > 1 && /^tip/.test(e[0])), answersTwice: Object.entries(rep).filter(e => e[1] > 1 && /^answer/.test(e[0])).map(e => [e[0].slice(0, 90), e[1]]), closestCompliments: nc.length > 1 ? Math.min(...nc.slice(1).map((x, i) => +(x - nc[i]).toFixed(1))) : null }); };
})();
