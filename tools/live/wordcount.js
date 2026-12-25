// How full of words is the screen? Paste into (or eval in) a running game page: __words.start(), fight for a while, __words.report().
// Every 100 ms it notes the short-lived words (headline, banner, toast or tip, ticker, feed, weapon strip, floating world words):
// how many at once, which share of the middle column (middle third of the width) and of the centre cell they cover, how often a
// word lies on the player's body, how often two of them overlap, and the strongest white flash. Used for the toxic round 1, K10 (2026-12-25).
(() => {
  const G = window.__cft, W = G.W, THREE = window.THREE, S = window.__words = { rows: [], on: false };
  const pop0 = W.pop, mine = new Set();
  W.pop = function () { const n = W.scene.children.length; pop0.apply(this, arguments); if (W.scene.children.length > n) mine.add(W.scene.children[W.scene.children.length - 1]); };
  const v = new THREE.Vector3(), rx = new THREE.Vector3();
  const px = (x, y, z) => { const q = W.project(x, y, z); return q.behind ? null : { x: q.x * W.uiK, y: q.y * W.uiK }; };
  function rects() {
    const out = [], op = e => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; };
    const lim = document.querySelector('.cft-ticker').getBoundingClientRect(), clip = getComputedStyle(document.querySelector('.cft-ticker')).overflow === 'hidden';
    for (const [k, q] of [['headline', '.cft-hw > *'], ['banner', '.cft-banner'], ['toast', '.cft-toast.show'], ['ticker', '.cft-tk'], ['feed', '.cft-fi'], ['strip', '.cft-hbpick']])
      for (const e of document.querySelectorAll(q)) {
        if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
        if (op(e) < 0.15) continue;
        let r = e.getBoundingClientRect(); r = { l: r.left, t: r.top, r: r.right, b: r.bottom };
        if (e.parentElement.classList.contains('cft-hw') && e.tagName === 'B') { const g = document.createRange(); g.selectNodeContents(e); const c = g.getBoundingClientRect(); r.l = c.left; r.r = c.right; }
        if (k === 'ticker' && clip) { r.l = Math.max(r.l, lim.left); r.r = Math.min(r.r, lim.right); }
        if (r.r - r.l < 6 || r.b - r.t < 6 || r.r < 0 || r.l > innerWidth) continue;
        out.push(Object.assign(r, { k, own: k === 'headline' ? e.parentElement : e }));
      }
    rx.setFromMatrixColumn(W.camera.matrixWorld, 0);
    for (const s of mine) {
      if (!s.parent) { mine.delete(s); continue; }
      if (s.material.opacity < 0.15) continue;
      const o = s.position, w = s.scale.x / 2 * 0.86, h = s.scale.y / 2 * 0.7, a = px(o.x - rx.x * w, o.y, o.z - rx.z * w), b = px(o.x + rx.x * w, o.y, o.z + rx.z * w), c = px(o.x, o.y + h, o.z), d = px(o.x, o.y - h, o.z);
      if (!a || !b || !c || !d || b.x < 0 || a.x > innerWidth || d.y < 0 || c.y > innerHeight) continue;
      out.push({ k: 'world', l: a.x, r: b.x, t: c.y, b: d.y, own: s });
    }
    return out;
  }
  function body() { const p = W.player.pos, a = px(p.x, p.y + 1.75, p.z), b = px(p.x, p.y, p.z); if (!a || !b) return null; const h = b.y - a.y; return { l: a.x - h * 0.17, r: a.x + h * 0.17, t: a.y, b: b.y }; }
  const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  function share(rs, x0, y0, x1, y1) { let n = 0; const N = 48; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + (i + 0.5) / N * (x1 - x0), y = y0 + (j + 0.5) / N * (y1 - y0); if (rs.some(r => x > r.l && x < r.r && y > r.t && y < r.b)) n++; } return n / N / N; }
  let last = 0;
  function tick(t) {
    if (!S.on) return;
    requestAnimationFrame(tick);
    if (t - last < 100) return;
    last = t;
    const rs = rects(), w = innerWidth, h = innerHeight, b = body(), els = new Set(rs.map(r => r.own)), f = document.querySelector('[data-flash]');
    let over = false; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (rs[i].own !== rs[j].own && hit(rs[i], rs[j])) over = true;
    const kinds = {}; for (const e of els) { const k = rs.find(r => r.own === e).k; kinds[k] = (kinds[k] || 0) + 1; }
    S.rows.push({ n: els.size, kinds, mid: share(rs, w / 3, 0, w * 2 / 3, h), cell: share(rs, w / 3, h / 3, w * 2 / 3, h * 2 / 3), body: !!b && rs.some(r => hit(r, b)), who: b ? [...new Set(rs.filter(r => hit(r, b)).map(r => r.k + ((b.b - b.t) > h * 0.6 ? ' (camera very close)' : '')))] : [], over, flash: +getComputedStyle(f).opacity });
  }
  S.start = () => { S.rows = []; S.on = true; requestAnimationFrame(tick); };
  S.report = () => {
    S.on = false; const R = S.rows, avg = f => R.reduce((a, r) => a + f(r), 0) / Math.max(1, R.length), pc = x => (100 * x).toFixed(1) + '%', kinds = {};
    for (const r of R) for (const k in r.kinds) kinds[k] = (kinds[k] || 0) + r.kinds[k];
    for (const k in kinds) kinds[k] = +(kinds[k] / R.length).toFixed(2);
    return JSON.stringify({ samples: R.length, words: +avg(r => r.n).toFixed(2), most: Math.max(...R.map(r => r.n)), kinds, middleColumn: pc(avg(r => r.mid)), middleColumnMost: pc(Math.max(...R.map(r => r.mid))), centreCell: pc(avg(r => r.cell)), onBody: pc(avg(r => +r.body)), onBodyWho: R.reduce((o, r) => { for (const k of r.who) o[k] = (o[k] || 0) + 1; return o; }, {}), overlapping: pc(avg(r => +r.over)), flash: Math.max(...R.map(r => r.flash)).toFixed(2), brightFlash: pc(avg(r => +(r.flash > 0.4))) });
  };
})();
