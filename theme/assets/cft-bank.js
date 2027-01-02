/* cft-bank.js (2027-01-01): where every dollar you earn goes: pocket, savings, investments, Nonna Rosa's kitchen. The user: "not have any money come into
   my account anymore ... instead it goes into nona rosa's when enabled. to see how much accumulated I can visit a bank. also i want to automatically
   deposit money into my bank savings and investments too".

     G.bank = CFTBank.attach(G, api)   its row: cft-parts.js     words and numbers: D.BANK (cft-bank-data.js)     test: --bank (tools/live/banktest.js)
     G.earn(n)          THE gate for income (cft-game.js): shares it out, returns what reached the pocket. Never write save.money += for something
                        earned. Your own money coming back (a found wallet, a withdrawal) is not income and goes straight to the pocket
     .split(n)          {save, inv, rosa, pocket}: the two shares first, then the rest to your pocket, or to Nonna Rosa while her order is on
     .share(k, pct)     k = 'save' | 'inv'        .move(k, part)  part > 0: that part of the pocket goes in, < 0: that part comes out
     .newDay(parts)     interest, and the day of the fund (called once per game day by cft-game.js)
     .panel(place)      the bank's page (U.bankPanel)
     .rosa()            is her order on? (save.taxman.auto, G.taxman.standing; what she got so far: save.taxman.given)
   In the save: save.savings, save.invest (the fund), save.bank {save, inv: shares in %, hist: [[day, change]], got: paid out by the fund so far}. */
(function () {
'use strict';
window.CFTBank = { attach(G) {
  const U = G.ui, D = G.D, B = D.BANK, { pick, rnd } = CFTParts.tools(G), S = {}, F$ = n => G.fmt$(Math.floor(n || 0));
  const st = () => G.save.bank || (G.save.bank = { save: 0, inv: 0, hist: [], got: 0 });
  let jar = 0, jarT = 0;   // what went into her jar since the counters last heard of it: income drips in every frame

  S.rosa = () => !!(G.taxman && G.taxman.giving().auto);
  S.split = function (n) {
    const s = st(), a = n * (s.save || 0) / 100, b = n * (s.inv || 0) / 100, c = n - a - b, r = S.rosa();
    return { save: a, inv: b, rosa: r ? c : 0, pocket: r ? 0 : c };
  };
  S.take = function (n) {
    const q = S.split(n), s = G.save; s.savings = (s.savings || 0) + q.save; s.invest = (s.invest || 0) + q.inv;
    if (q.rosa) { s.taxman.given = (s.taxman.given || 0) + q.rosa; jar += q.rosa; }
    return q.pocket;
  };
  S.share = function (k, pct) { st()[k] = pct; G.dirty(true); };
  S.move = function (k, part) {
    const s = G.save, key = k === 'inv' ? 'invest' : 'savings', from = part > 0 ? Math.floor(s.money) : Math.floor(s[key] || 0), v = Math.floor(from * Math.abs(part)); if (!(v > 0)) return 0;
    s[key] = (s[key] || 0) + (part > 0 ? v : -v); s.money += part > 0 ? -v : v; G.dirty(true); return v;
  };
  S.newDay = function (parts) {
    const s = G.save, b = st();
    if (s.savings > 0) { const i = Math.round(s.savings * (B.interest + (G.rpg ? G.rpg.bonus('interest') : 0)) * (G.taxman ? G.taxman.interest() : 1)); s.savings += i; if (i) parts.push('interest +' + G.fmt$(i)); }
    const good = Math.random() < B.fund.up, c = rnd(...(good ? B.fund.good : B.fund.bad)); b.hist.push([s.day, +c.toFixed(4)]); while (b.hist.length > B.fund.keep) b.hist.shift();   // the fund has its days whether you are in it or not
    b.news = pick(B.news[good ? 'good' : 'bad']);
    if (s.invest >= B.fund.min) { const d = Math.round(s.invest * c); s.invest = Math.max(0, s.invest + d); b.got = (b.got || 0) + d; if (d) { parts.push('investments ' + (d > 0 ? '+' : '') + G.fmt$(d)); G.log('The fund: ' + b.news + '. Your investments ' + (d > 0 ? 'made ' : 'lost ') + G.fmt$(Math.abs(d)), good ? '📈' : '📉'); } }
  };

  // ------------------------------------------------------------------ the bank's page
  const bars = () => { const h = st().hist; if (!h.length) return '<p class="muted small">The fund opens tomorrow morning.</p>'; const top = 0.08; return '<div class="cft-fund" role="img" aria-label="The fund, the last ' + h.length + ' days: ' + h.map(q => (q[1] * 100).toFixed(1) + ' %').join(', ') + '">' + h.map(q => '<i class="' + (q[1] < 0 ? 'dn' : 'up') + '" title="Day ' + q[0] + ': ' + (q[1] > 0 ? '+' : '') + (q[1] * 100).toFixed(1) + ' %"><b style="height:' + Math.max(6, Math.abs(q[1]) / top * 50).toFixed(0) + '%"></b></i>').join('') + '</div>'; };
  function html() {
    const s = G.save, b = st(), last = b.hist[b.hist.length - 1], can = G.taxman && G.taxman.canGive(), q = S.split(100), box = (l, v, sub) => '<div class="cft-mini"><small>' + l + '</small><b>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
    const row = (k, name) => '<div class="cft-bk-row"><span>' + name + '</span><span class="cft-seg" role="group" aria-label="' + name + '">' + B.shares.map(v => '<button type="button" data-share="' + k + '" data-v="' + v + '" aria-pressed="' + ((b[k] || 0) === v) + '">' + v + '%</button>').join('') + '</span></div>';
    const mv = (k, have) => '<div class="cft-row"><button type="button" class="cft-btn sm" data-mv="' + k + '" data-v="0.5">Put in half</button><button type="button" class="cft-btn sm" data-mv="' + k + '" data-v="1">Put in all</button>' + (have >= 1 ? '<button type="button" class="cft-btn sm" data-mv="' + k + '" data-v="-0.5">Take out half</button><button type="button" class="cft-btn sm" data-mv="' + k + '" data-v="-1">Take out all</button>' : '') + '</div>';
    const to = [[q.pocket, 'your pocket'], [q.save, 'savings'], [q.inv, 'investments'], [q.rosa, 'Nonna Rosa\'s kitchen']].filter(v => v[0] > 0).map(v => '<b>$' + Math.round(v[0]) + '</b> to ' + v[1]).join(', ');
    return '<div class="cft-grid2">' + box('💵 Pocket', F$(s.money)) + box('🐷 Savings', F$(s.savings), '+' + ((B.interest + (G.rpg ? G.rpg.bonus('interest') : 0)) * 100).toFixed(1).replace('.0', '') + '% a day, safe') + box('📈 Investments', F$(s.invest), last ? 'last night ' + (last[1] > 0 ? '+' : '') + (last[1] * 100).toFixed(1) + '%' : 'up and down') + (can ? box('🫙 Nonna Rosa\'s kitchen', F$(s.taxman.given), 'all you gave so far') : '') + '</div>' +
      '<h4 class="cft-bk-h">Everything you earn, by itself</h4>' + row('save', '🐷 Into savings') + row('inv', '📈 Into investments') +
      '<div class="cft-bk-row"><span>💵 The rest</span><span class="cft-seg" role="group" aria-label="The rest"><button type="button" data-rest="0" aria-pressed="' + !S.rosa() + '">My pocket</button>' + (can ? '<button type="button" data-rest="1" aria-pressed="' + S.rosa() + '">🫙 Nonna Rosa</button>' : '') + '</span></div>' +
      '<p class="muted small">Of every $100 you earn: ' + to + '.' + (S.rosa() ? ' Nothing reaches your pocket until you switch it back.' : '') + '</p>' +
      '<h4 class="cft-bk-h">🐷 Savings</h4>' + mv('save', s.savings) +
      '<h4 class="cft-bk-h">📈 Investments</h4>' + bars() + (b.news ? '<p class="muted small">In the paper: “' + b.news + '”. More good days than bad, but never safe.</p>' : '') + mv('inv', s.invest) +
      '<p class="muted small">You pay in shops and missions from your pocket. ' + (can ? 'The Tax Man counts only the pocket too: what lies in the bank is none of his business.' : '') + '</p>' +
      (can ? '<div class="cft-row"><button type="button" class="cft-btn sm" data-give>🫙 Give some now</button></div>' : '');
  }
  S.panel = function (pl) {
    const draw = ov => { const el = ov.el.querySelector('.cft-card'), y = el.scrollTop; ov.el.querySelector('[data-body]').innerHTML = html(); el.scrollTop = y; };
    const ov = U.overlay('<div class="cft-card cft-shop"><div class="cft-shop-h"><span>🏦</span><div><b>' + U.esc((pl && pl.name) || 'Bank') + '</b><small>Savings, investments, and where your money goes</small></div><button type="button" class="cft-pbtn" data-x aria-label="Close">✕</button></div><div data-body></div></div>', 'cft-center', { dismiss: true });
    ov.el.querySelector('[data-x]').onclick = () => ov.close();
    ov.el.addEventListener('click', e => {
      const b = e.target.closest('[data-share], [data-rest], [data-mv], [data-give]'); if (!b) return; const d = b.dataset;
      if ('give' in d) { ov.close(); U.givePanel(); return; }
      if (d.share) S.share(d.share, +d.v); else if (d.rest) G.taxman.standing(d.rest === '1'); else if (S.move(d.mv, +d.v)) { G.sfx.cash(); U.hud.bump('money'); }
      draw(ov);
    });
    draw(ov); return ov;
  };

  S.tick = function (dt) { if ((jarT += dt) > 1) { jarT = 0; if (jar) { G.bump('given', jar); jar = 0; } } };
  S.destroy = function () {};
  return S;
} };
})();
