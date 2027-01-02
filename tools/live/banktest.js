// Where every dollar you earn goes: pocket, savings, investments, Nonna Rosa's kitchen (2027-01-01), run inside the game page by tools/live/game_test.py (--bank). Lines: PASS / FAIL count, INFO is only shown.
window.__bankOut = []; window.__bankDone = false;
(async () => {
  const out = window.__bankOut, ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m), G = window.__cft, U = G.ui, s = G.save, K = G.bank, near = (a, b) => Math.abs(a - b) < 0.01;
  window.CFT_TEST = { norender: true, calm: true, outposts: false }; U.closeAll(); G.debugGod = true;
  const keep = JSON.parse(JSON.stringify({ money: s.money, savings: s.savings, invest: s.invest, bank: s.bank || null, taxman: s.taxman || null })), zero = () => { s.money = 1000; s.savings = 0; s.invest = 0; s.bank = { save: 0, inv: 0, hist: [], got: 0 }; s.taxman = { paid: 0, given: 1 }; };
  try {
    ok(!!K, 'the part is there'); G.stepSim(5); ok(!G.parts.broken.some(b => b.part === 'bank'), 'and ticks');
    delete s.bank; delete s.invest; s.money = 1000; s.savings = 0; G.earn(100); ok(s.money === 1100 && !s.savings, 'an old save: everything to the pocket');
    zero(); K.share('save', 25); K.share('inv', 10); G.addMoney(200, 'test'); ok(near(s.money, 1130) && near(s.savings, 50) && near(s.invest, 20), '25 % and 10 % go by themselves: ' + [s.money, s.savings, s.invest]);
    G.addMoney(-30); ok(near(s.money, 1100) && near(s.savings, 50), 'what you pay comes out of the pocket only');
    G.taxman.standing(true); G.earn(100); ok(near(s.money, 1100) && near(s.savings, 75) && near(s.invest, 30) && near(s.taxman.given, 66), 'her order: the shares first, the rest to Rosa, nothing to the pocket');
    K.share('save', 0); K.share('inv', 0); const m0 = s.money, g0 = s.taxman.given; G.applyReward ? G.applyReward({ money: 400 }, 'x') : G.addMoney(400); G.earn(50); ok(s.money === m0 && s.taxman.given >= g0 + 400, 'a mission pays her too');
    const c0 = s.counters.given || 0; K.tick(2); ok((s.counters.given || 0) > c0, 'and it counts as given');
    G.taxman.standing(false); G.earn(10); ok(near(s.money, m0 + 10), 'switched off: the pocket again');
    zero(); ok(K.move('save', 0.5) === 500 && s.savings === 500 && s.money === 500, 'put in half'); K.move('save', -1); ok(s.money === 1000 && s.savings === 0, 'take it all out'); K.share('save', 50); K.move('inv', 1); ok(s.invest === 1000 && s.money === 0, 'into the fund'); K.move('inv', -1); ok(s.money === 1000 && s.savings === 0, 'your own money is not income');
    s.invest = 10000; s.savings = 1000; let up = 0, dn = 0; for (let i = 0; i < 400; i++) { const a = s.invest; s.invest = 10000; K.newDay([]); if (s.invest > 10000) up++; else dn++; if (s.invest < 9300 || s.invest > 10900) ok(false, 'a wild day ' + s.invest); } ok(up > 200 && dn > 80, 'good days and bad days: ' + up + ' / ' + dn); ok(s.bank.hist.length === G.D.BANK.fund.keep, 'the last days are kept'); ok(s.savings > 1000, 'savings grow');
    zero(); s.money = 5; s.savings = 1e6; const apt = s.apt && s.apt.tier; ok(apt != null, 'a home');
    const ov = K.panel({ name: 'Test bank' }), el = ov.el, q = x => el.querySelector(x); ok(el.textContent.includes('Nonna Rosa') && el.textContent.includes('Investments'), 'the page'); q('[data-share="inv"][data-v="25"]').click(); ok(s.bank.inv === 25 && q('[data-share="inv"][data-v="25"]').getAttribute('aria-pressed') === 'true', 'a share is chosen'); q('[data-rest="1"]').click(); ok(G.taxman.giving().auto && /Nothing reaches your pocket/.test(el.textContent), 'the rest to Rosa'); q('[data-mv="save"][data-v="-0.5"]').click(); ok(s.money === 500005 && s.savings === 500000, 'half comes out, and none of it goes to Rosa'); ov.close();
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  for (const k in keep) { if (keep[k] == null) delete s[k]; else s[k] = keep[k]; }
  G.debugGod = false; window.__bankDone = true;
})();
