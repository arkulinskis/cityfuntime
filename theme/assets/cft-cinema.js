/* City Fun Time: the cinemas (2026-12-29, the user: "Cinemas! Make cinemas a visitable location with a screen ... select 'see a movie' A or B
   from a menu then the character watches a movie in a chair with others ... cinema icon very prominent and special on the map ... take someone
   there on a date and sit together"). The films are the user's own: Sunday at Nine, Forty Thousand Over, The Width of the Street.
     G.cinema = CFTCinema.attach(G, {bump})
     .menu(place)      the ticket window: film A, B or C, who comes along       .watch(film, guest, place)  the visit itself, resolves on the street
     .guests()         everybody you could bring    .near(x, z, r)  a cinema by that spot of the map    .goal()  the nearest one, for the arrow
     .markers(list)    its own icon on the maps     .task()  a row in the map's list       .tick(dt, paused)  the marquees on the street
   Films, words and numbers: D.CINEMA (end of this file: DATA). The room is drawn by cft-inside.js. The mp4s (480p) are on the media
   server: films/cft/<file>, made with the commands in docs/dev/modules/cft-cinema.md.
   Keys inside: Space pause, C other view, P popcorn, H cuddle (a date), left / right 10 seconds, Esc leave.
   State: save.cinema = {n: visits, seen: {film: times}, at: {film: seconds}, made: {block: 1}}. Counters: films, filmdates, samfilm.
   Test: tools/live/cinematest.js (--cinema). */
(function () {
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, pick = l => l[Math.random() * l.length | 0], rnd = (a, b) => a + Math.random() * (b - a);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = s => { s = Math.max(0, Math.round(s)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };

// the icon on every map: a burgundy disc in a ring of running bulbs, a strip of film with a play button, a soft gold glow
function icon(g, x, y, r, name) {
  const t = performance.now() / 260 | 0; g.save(); g.translate(x, y);
  const q = g.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.75); q.addColorStop(0, 'rgba(255,196,60,.75)'); q.addColorStop(1, 'rgba(255,196,60,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r * 1.75, 0, 6.3); g.fill();
  g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fillStyle = '#ffc93d'; g.fill(); g.lineWidth = r * 0.12; g.strokeStyle = '#1f1a3d'; g.stroke();
  g.beginPath(); g.arc(0, 0, r * 0.72, 0, 6.3); g.fillStyle = '#9c1230'; g.fill();
  if (r > 7) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.arc(Math.cos(a) * r * 0.855, Math.sin(a) * r * 0.855, r * 0.085, 0, 6.3); g.fillStyle = (i + t) % 3 ? '#fffbe8' : '#e8590c'; g.fill(); }
  const w = r * 0.98, h = r * 0.72; g.rotate(-0.1); g.fillStyle = '#fffaf0'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#1f1a3d';
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.fillRect(-w / 2 + w * (0.06 + i * 0.195), s < 0 ? -h / 2 + h * 0.06 : h / 2 - h * 0.19, w * 0.1, h * 0.13);
  g.beginPath(); g.moveTo(-r * 0.13, -r * 0.2); g.lineTo(r * 0.22, 0); g.lineTo(-r * 0.13, r * 0.2); g.closePath(); g.fillStyle = '#d9184a'; g.fill(); g.rotate(0.1);
  if (name) { g.font = '700 ' + Math.round(r * 0.8) + 'px Fredoka, Nunito, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = r * 0.3; g.strokeStyle = '#fffaf0'; g.strokeText(name, 0, r * 1.65); g.fillStyle = '#9c1230'; g.fillText(name, 0, r * 1.65); }
  g.restore();
}

function attach(G, api) {
  const W = G.W, U = G.ui, THREE = W.THREE, D = G.D, C = D.CINEMA = D.CINEMA || DATA, V = window.CFTVolume, S = { on: false }, still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let alive = true;
  const st = () => { const s = G.save; if (!s.cinema) s.cinema = {}; const c = s.cinema; c.seen = c.seen || {}; c.at = c.at || {}; c.made = c.made || {}; c.n = c.n || 0; return c; };
  const P = () => W.player.pos, film = id => C.films.find(f => f.id === id);
  const base = () => window.CFT_FILM_BASE || ((window.ArkMusic && window.ArkMusic.base) || 'https://arkvital-media.addanapp.workers.dev/').replace(/music\/?$/, '') + 'films/cft/';
  const pic = f => new URL((window.CFT_ASSET_BASE || '_/theme/') + f.pic + '?v=1', document.baseURI).href;

  // ------------------------------------------------------------------ the places
  const cinemas = () => G.placesOf('cinema');
  const byNear = () => { const p = P(); return cinemas().map(q => ({ q, d: Math.hypot(q.pin.x - p.x, q.pin.z - p.z) })).sort((a, b) => a.d - b.d); };
  const door = q => { const f = G.frontOf(q); return { x: f.x, z: f.z }; };
  S.near = (x, z, r) => { let b = null, bd = r; for (const q of cinemas()) { const d = Math.hypot(q.pin.x - x, q.pin.z - z); if (d < bd) { bd = d; b = q; } } return b && Object.assign(door(b), { name: b.name || 'Cinema' }); };
  S.goal = () => { const b = byNear()[0]; return b ? Object.assign(door(b.q), { label: b.q.name || 'the cinema', e: '🎬' }) : null; };
  S.task = () => { const b = byNear()[0]; return b ? [Object.assign(door(b.q), { id: 'cinema', e: '🎬', n: 'See a film at ' + (b.q.name || 'the cinema'), d: b.d })] : []; };
  S.markers = function (list) {
    const shown = [];
    for (const { q, d } of byNear().slice(0, 40)) {
      if (shown.some(s => Math.hypot(s.x - q.pin.x, s.z - q.pin.z) < 70)) continue;   // two halls under one roof: one icon
      shown.push(q.pin); list.push({ x: q.pin.x, z: q.pin.z, r: 13, paint: icon, name: q.name || 'Cinema', color: '#ffc93d', edge: shown.length === 1 && d < 2500, kind: 'keep', top: true });
    }
  };
  // no cinema on this part of the map: one is made up, once per 2 km block
  let lookT = 4;
  function makeSure() {
    const p = P(), key = W.blockOf(p.x, p.z).key, c = st(); if (c.made[key] || (G.dreaming && G.dreaming()) || G.state() !== 'play') return;
    const l = W.loadStatus(p.x, p.z, 350); if (!l.total || l.built < l.total) return;
    c.made[key] = 1; G.findPlace('cinema', p.x, p.z, { min: 0, max: 1000 }); G.dirty();
  }

  // ------------------------------------------------------------------ who comes along
  S.guests = function () {
    const s = G.save, out = [], F = G.fun, walking = F && F.sweet ? [...F.sweet.values()].find(a => a.date > 0) : null;
    if (s.partner && D.CAST[s.partner]) out.push({ id: s.partner, name: D.CAST[s.partner].n, kind: 'partner', love: true });
    for (const c of (s.fun && s.fun.crushes) || []) out.push({ id: 'crush:' + c.id, name: c.name, kind: 'crush', love: true, c, here: !!walking && walking.c === c });
    for (const id of Object.keys(s.friends || {})) if (s.friends[id] && id !== s.partner && D.CAST[id] && !D.CAST[id].animal && !D.CAST[id].kid) out.push({ id, name: D.CAST[id].n, kind: 'friend', here: s.settings.follow.friend === id });
    return out.sort((a, b) => (b.here ? 1 : 0) - (a.here ? 1 : 0));
  };
  const figureOf = q => q.c ? W.realPerson(Object.assign(W.randomLook(q.c.id.length * 77 + q.c.name.charCodeAt(0)), q.c.look)) : G.makeCastObj(q.id);
  const price = n => (st().n ? G.priceOf('movie') : 0) * n;   // the very first visit is on the house

  // ------------------------------------------------------------------ the ticket window
  S.menu = function (place) {
    const list = S.guests(), here = list.find(q => q.here) || (G.wants && G.wants('samfilm') && list.find(q => q.id === 'sam')); let who = here ? here.id : '';
    const c = st(), name = place && place.name || 'The cinema';
    const poster = (f, i) => { const at = c.at[f.id] || 0; return '<button type="button" class="cft-poster" data-film="' + f.id + '" style="--pic:url(\'' + pic(f) + '\')"><kbd>' + 'ABC'[i] + '</kbd>' + (c.seen[f.id] ? '<i>✓ Seen</i>' : '<i class="new">New!</i>') + '<span><b>“' + esc(f.n) + '”</b><small>' + esc(f.line) + '</small><em>' + esc(f.kind) + ' · ' + Math.round(f.secs / 60) + ' min' + (at > 20 ? ' · carries on at ' + clock(at) : '') + '</em></span></button>'; };
    const ov = U.overlay('<div class="cft-card cft-tickets"><div class="cft-tk-top"><i></i><div><small>Now showing, all day, at</small><b>' + esc(name) + '</b></div><button type="button" class="cft-x" data-x aria-label="Close">✕</button></div>' +
      '<h3>See a movie <small>Come whenever you like: it starts when you sit down.</small></h3><div class="cft-posters">' + C.films.map(poster).join('') + '</div>' +
      '<div class="cft-tk-who"><b>Who are you going with?</b><div role="group" aria-label="Who comes along">' + [{ id: '', name: 'Just me', kind: '' }].concat(list.slice(0, 11)).map(q => '<button type="button" class="cft-chipb" data-who="' + esc(q.id) + '">' + (q.love ? '💕 ' : q.kind ? '🤝 ' : '🙂 ') + esc(q.name) + '</button>').join('') + '</div>' +
      (list.length ? '' : '<small>Make a friend or charm somebody in the street, and you can bring them.</small>') + '</div><p class="cft-tk-pay" data-pay></p><details class="cft-tk-cred"><summary>Film credits</summary><p>' + C.credits + '</p></details></div>', 'cft-center', { dismiss: true, onclose: () => document.removeEventListener('keydown', key, true) });
    const draw = () => { for (const b of ov.el.querySelectorAll('[data-who]')) { const on = b.dataset.who === who; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
      const q = list.find(x => x.id === who), n = q ? 2 : 1, p = price(n); ov.el.querySelector('[data-pay]').textContent = '🍿 ' + (p ? G.fmt$(p) + (n > 1 ? ' for two tickets, popcorn included' : ', popcorn included') : 'Your first visit is on the house, popcorn included') + (q && q.love ? '. It\'s a date!' : '.'); };
    const go = id => { const q = list.find(x => x.id === who) || null, p = price(q ? 2 : 1); if (G.save.money < p) { U.toast('That is ' + G.fmt$(p) + '. You have ' + G.fmt$(G.save.money) + '.'); return; } ov.close(); S.watch(id, q, place); };
    const key = e => { if (!U.isTop(ov)) return; const i = { KeyA: 0, KeyB: 1, KeyC: 2, Digit1: 0, Digit2: 1, Digit3: 2 }[e.code]; if (i != null && C.films[i]) { e.preventDefault(); e.stopPropagation(); go(C.films[i].id); } else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); ov.close(); } };
    document.addEventListener('keydown', key, true);
    ov.el.addEventListener('click', e => { if (e.target.closest('[data-x]')) return ov.close(); const w = e.target.closest('[data-who]'), f = e.target.closest('[data-film]'); if (w) { who = w.dataset.who; draw(); } else if (f) go(f.dataset.film); });
    draw(); return ov;
  };

  // ------------------------------------------------------------------ the visit
  S.watch = async function (id, guest, place) {
    const f = film(id); if (!f || S.on || !G.inside || G.inside.on) return null;
    if (W.ride().mode !== 'foot') { if (G.save.equip.ride || W.ride().mode === 'drive') G.toggleRide(); }
    const c = st(), pay = price(guest ? 2 : 1); if (pay) G.addMoney(-pay, ''); G.sfx.cash(); S.on = true;
    const room = hall(f, guest, place), t0 = G.save.clock; let r = null;
    try { r = await G.inside.enter(room); } finally { S.on = false; }
    if (!alive || !r) return r;
    c.n++; c.at[f.id] = r.end ? 0 : Math.round(r.at);
    if (r.broken && r.watched < C.min) { if (pay) G.addMoney(pay, ''); c.n--; U.banner('🎞️ The projector gave up', pay ? 'They gave you your money back.' : 'Try again in a moment.', 'info'); G.dirty(true); return r; }
    const real = r.watched >= C.min, whole = r.end && r.watched >= f.secs * 0.5; void t0;
    G.passTime(clamp(r.watched / f.secs, 0.05, 1) * 2);
    if (real) {
      api.bump('films'); api.bump('buy_movie'); G.addHappy(whole ? 12 : 6); if (guest && guest.id === 'sam') api.bump('samfilm');
      if (whole) { const first = !c.seen[f.id]; c.seen[f.id] = (c.seen[f.id] || 0) + 1; G.addXp(first ? 250 : 60); G.log('Saw "' + f.n + '"' + (guest ? ' with ' + guest.name : '') + ' at ' + (place && place.name || 'the cinema'), '🎬'); }
      if (guest) await after(f, guest, place, r, whole);
      else U.banner('🎬 ' + f.n, whole ? pick(C.out) : 'You left before the end. Your seat remembers where you were.', 'done');
    } else U.toast('🎬 You left early. The film carries on where you stopped.');
    G.dirty(true); return r;
  };
  async function after(f, q, place, r, whole) {
    const v = await U.choose({ who: q.c ? null : q.id, name: q.c ? q.name : undefined, e: '💕', title: q.name, text: pick(q.love ? C.askLove : C.askFriend), opts: (q.love ? C.sayLove : C.sayFriend).map((x, i) => ({ t: x[0], v: i })) });
    const a = (q.love ? C.sayLove : C.sayFriend)[v == null ? 0 : v], k = (whole ? 1 : 0.6) * (r.cuddle ? 1.25 : 1);
    if (q.c && G.fun) G.fun.filmDate(q.c, Math.round((14 + a[2]) * k)); else { G.addRel(q.id, Math.round((8 + a[2]) * k)); if (q.love) api.bump('dates'); }
    if (q.love) { api.bump('filmdates'); G.addStat('charm', 0.2, true); }
    U.banner((q.love ? '💕 A film with ' : '🎬 A film with ') + q.name, '"' + a[1] + '"', 'friend'); G.sfx.done();
  }

  // ------------------------------------------------------------------ the hall
  const ROWS = 8, SEATS = 16, PITCH = 0.68, ROW0 = 6.4, ROWD = 1.12, STEP = 0.25, MY = 4, SW = 12, SH = 6, SY = 1.3, SZ = 0.32, HW = 7.6, BACK = 17.4, TOP = 8.2;
  const sx = i => (i - (SEATS - 1) / 2) * PITCH, rz = r => ROW0 + r * ROWD, ry = r => r * STEP;
  function hall(f, guest, place) {
    const vid = document.createElement('video'), mine = guest ? 7 : 8, theirs = 8;   // seats; a date sits on your right
    const o = { name: place && place.name || 'The cinema', cls: 'cft-hall', result: null };
    let K = null, tex = null, scr = null, lead = null, curt = null, L = null, crew = [], me = null, pal = null, glow = [], beam = null, dust = null, hearts = [], phase = 'house', t = 0, pt = 0, house = 1, open = 0, watched = 0, view = 'us', vk = null, shown = 0, idle = 0, broken = false, ended = false, cud = 0, cudOn = false, wasCud = false, corn = 0, sayT = 40, said = 0, col = new THREE.Color(0.2, 0.25, 0.4), colT = 0, ax = 0, ay = 0, lx = 0, ly = 0, leaving = false, waits = 0, clap = 0, moodWas = null;
    const avg = document.createElement('canvas'); avg.width = 12; avg.height = 6; const ag = avg.getContext('2d', { willReadFrequently: true });
    const btn = (a, e, n, k) => '<button type="button" data-a="' + a + '" title="' + n + (k ? ' (' + k + ')' : '') + '" aria-label="' + n + '"><span aria-hidden="true">' + e + '</span><small>' + n + '</small>' + (k ? '<kbd>' + k + '</kbd>' : '') + '</button>';
    o.html = '<p class="cft-hall-say" data-say hidden></p><div class="cft-hall-bar" data-bar><div class="cft-hall-t"><b>' + esc(f.n) + '</b><span data-time>0:00</span><input type="range" min="0" max="' + f.secs + '" step="1" value="0" data-seek aria-label="Place in the film"><span>' + clock(f.secs) + '</span></div><div class="cft-hall-b">' +
      btn('play', '⏸️', 'Pause', 'Space') + btn('view', '🎥', 'Other view', 'C') + btn('corn', '🍿', 'Popcorn', 'P') + (guest && guest.love ? btn('cuddle', '💕', 'Cuddle', 'H') : '') + '<label title="How loud the film is"><span aria-hidden="true">🔊</span><input type="range" min="0" max="100" step="5" value="' + Math.round(V.get('film') * 100) + '" data-loud aria-label="How loud the film is"></label>' + btn('leave', '🚪', 'Leave', 'Esc') + '</div></div><div class="cft-hall-wait" data-wait hidden>🎞️ The film is on its way...</div>';
    const $ = q => K.el.querySelector(q), say = (who, s) => { const e = $('[data-say]'); e.innerHTML = '<b>' + esc(who) + ':</b> ' + esc(s); e.hidden = false; clearTimeout(said); said = setTimeout(() => { e.hidden = true; }, 4600); };
    const loud = () => { vid.volume = clamp(V.gain('film') * (leaving ? 0 : 1), 0, 1); }, offV = V.on(k => { if (k === 'film') loud(); });
    const hush = () => { if (document.hidden && !vid.paused) { vid.pause(); vid.dataset.held = '1'; } else if (!document.hidden && vid.dataset.held) { delete vid.dataset.held; roll(); } };
    function roll() { if (phase !== 'film' || leaving) return; const p = vid.play(); if (p && p.catch) p.catch(() => { sync(); }); }
    const sync = () => { const b = $('[data-a="play"]'); if (b) { b.firstChild.textContent = vid.paused ? '▶️' : '⏸️'; b.children[1].textContent = vid.paused ? 'Play' : 'Pause'; } };
    const seek = s => { try { vid.currentTime = clamp(s, 0, f.secs - 1); } catch (e) { /* not loaded yet */ } };
    const wake = () => { idle = 0; K.el.querySelector('.cft-in').classList.remove('quiet'); };
    vid.crossOrigin = 'anonymous'; vid.preload = 'auto'; vid.playsInline = true; vid.setAttribute('playsinline', '');
    vid.addEventListener('error', () => { broken = true; }); vid.addEventListener('ended', () => { ended = true; }); vid.addEventListener('play', () => sync()); vid.addEventListener('pause', () => sync());
    vid.src = base() + f.file; const from = st().at[f.id] || 0; if (from > 20 && from < f.secs - 25) vid.addEventListener('loadedmetadata', () => seek(from - 3), { once: true });

    o.build = function (k) {
      K = k; S.kit = K; const { scene, camera, parts, rbox, canvasTex } = K, lam = p => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, p)); camera.near = 0.08; camera.updateProjectionMatrix();
      const RED = 0x8e1526, DARK = 0x3a0a16, GOLD = 0xd9a441, WOOD = 0x4a2a1c, NAVY = 0x1b1c3a, low = y => 0.45 + 0.55 * clamp(y / 2.4, 0, 1);
      L = { hemi: new THREE.HemisphereLight(0xffdcae, 0x4a2030, 0.7), film: new THREE.DirectionalLight(0x8fb0ff, 0), rim: new THREE.DirectionalLight(0xffd9b0, 0.25) };
      L.film.position.set(0, 3.4, -6); L.film.target.position.set(0, 0, 4); L.rim.position.set(1.5, 7, 9); scene.add(L.hemi, L.film, L.film.target, L.rim);
      // ---- floor, steps, aisles, walls, ceiling
      const carpet = canvasTex(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 64 + 32, Y = y * 64 + 32; g.strokeStyle = 'rgba(80,20,30,.28)'; g.lineWidth = 3; for (const r of [9, 17, 25]) { g.beginPath(); g.arc(X, Y + 12, r, Math.PI, 0); g.stroke(); } g.fillStyle = 'rgba(80,20,30,.25)'; g.beginPath(); g.arc(X, Y + 12, 4, 0, 7); g.fill(); } }); carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping;
      const fl = parts(), box = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i), Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)); return g; };
      fl.add(box(HW * 2, 0.1, ROW0), 0x6b1a28, 0, -0.05, ROW0 / 2 - 0.4);
      for (let r = 0; r < ROWS; r++) { const h = ry(r) + 0.3; fl.add(box(HW * 2, h, ROWD), 0x6b1a28, 0, ry(r) - h / 2, rz(r) + 0.02); fl.add(new THREE.BoxGeometry(HW * 2, 0.03, 0.05), GOLD, 0, ry(r) - 0.014, rz(r) - ROWD / 2 + 0.02); }
      fl.add(box(HW * 2, 0.3, 2.4), 0x6b1a28, 0, ry(ROWS - 1) - 0.15, rz(ROWS - 1) + ROWD / 2 + 1.2); scene.add(fl.mesh(lam({ map: carpet })));
      const wall = parts(), pleat = canvasTex(64, 8, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + 105 * Math.pow(0.5 + 0.5 * Math.cos(x / w * Math.PI * 2), 0.8) | 0; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(x, 0, 1, h); } }); pleat.wrapS = THREE.RepeatWrapping;
      const cloth = parts();
      for (const s of [-1, 1]) {
        const pl = new THREE.PlaneGeometry(BACK + 0.6, TOP), u = pl.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * 62); cloth.add(pl, 0x7a1830, s * HW, TOP / 2, BACK / 2 - 0.3, 0, -s * Math.PI / 2, 0, (x, y) => low(y));
        wall.add(new THREE.BoxGeometry(0.1, 1.05, BACK), WOOD, s * (HW - 0.04), 0.5, BACK / 2, 0, 0, 0, (x, y) => low(y)); 
        for (let i = 0; i < 5; i++) { const z = 2.6 + i * 3.4; wall.add(rbox(0.3, TOP, 0.62, 0.07), NAVY, s * (HW - 0.12), TOP / 2, z, 0, 0, 0, (x, y) => low(y)); for (const dz of [-0.36, 0.36]) wall.add(new THREE.BoxGeometry(0.12, TOP, 0.05), GOLD, s * (HW - 0.12), TOP / 2, z + dz); 
          for (let j = 0; j < 3; j++) wall.add(rbox(0.16 - j * 0.03, 0.12, 0.44 - j * 0.09, 0.03), GOLD, s * (HW - 0.3 - j * 0.02), 3.3 - j * 0.15, z); wall.add(rbox(0.14, 0.4, 0.3, 0.06), 0xffe3b0, s * (HW - 0.34), 3.6, z); }
      }
      const bw = new THREE.PlaneGeometry(HW * 2, TOP), bu = bw.attributes.uv; for (let i = 0; i < bu.count; i++) bu.setX(i, bu.getX(i) * 54); cloth.add(bw, 0x5e1226, 0, TOP / 2, BACK, 0, Math.PI, 0, (x, y) => low(y));
      wall.add(new THREE.BoxGeometry(HW * 2, 0.12, BACK + 1), 0x14132c, 0, TOP + 0.05, BACK / 2);
      for (const [w, d, y] of [[11, 12, 0.02], [9.4, 10.4, 0.14], [7.6, 8.6, 0.26]]) { for (const s of [-1, 1]) { wall.add(rbox(0.16, 0.14, d, 0.05), GOLD, s * w / 2, TOP - y, 9.2); wall.add(rbox(w, 0.14, 0.16, 0.05), GOLD, 0, TOP - y, 9.2 + s * d / 2); } }
      wall.add(rbox(0.9, 0.55, 0.12, 0.03), 0x0c0c10, 0, 6.1, BACK - 0.05); 
      // ---- the stage and the golden frame round the screen
      wall.add(new THREE.BoxGeometry(HW * 2, TOP, 0.1), 0x08070c, 0, TOP / 2, 0); wall.add(rbox(HW * 2 - 0.4, 0.75, 1.5, 0.06), WOOD, 0, 0.3, 0.7); wall.add(new THREE.BoxGeometry(HW * 2 - 0.5, 0.05, 0.06), GOLD, 0, 0.66, 1.47);
      for (let i = 0; i < 3; i++) { const w = SW + 1.1 + i * 0.42, h = SH + 0.5 + i * 0.36, d = 0.5 + i * 0.22; for (const s of [-1, 1]) wall.add(rbox(0.2, h, 0.3, 0.05), i === 1 ? 0x7a1428 : GOLD, s * w / 2, SY + SH / 2 + (h - SH) / 2 - 0.4, d + 0.45); wall.add(rbox(w + 0.2, 0.2, 0.3, 0.05), i === 1 ? 0x7a1428 : GOLD, 0, SY + SH + 0.24 + i * 0.36, d + 0.45); }
      for (let i = -3; i <= 3; i++) { const h = 0.95 - Math.abs(i) * 0.13; wall.add(rbox(0.26, h, 0.14, 0.05), i % 2 ? GOLD : 0xf2c766, i * 0.3, SY + SH + 0.62 + h / 2, 1.5); }   // a fan of rays on top, art deco
      scene.add(wall.mesh(lam()), cloth.mesh(lam({ map: pleat, side: THREE.DoubleSide })));
      const lampT = canvasTex(64, 128, (g, w, h) => { const q = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, h / 2); q.addColorStop(0, 'rgba(255,200,120,.95)'); q.addColorStop(0.35, 'rgba(255,160,80,.35)'); q.addColorStop(1, 'rgba(255,120,60,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
      const add = (map, c, op) => new THREE.MeshBasicMaterial({ map, color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const cones = parts(); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) cones.add(new THREE.PlaneGeometry(2.3, 4.4), 0xffffff, s * (HW - 0.32), 3.7, 2.6 + i * 3.4, 0, -s * Math.PI / 2, 0); const cm = cones.mesh(Object.assign(add(lampT, 0xffffff, 0.8), { vertexColors: true })); scene.add(cm); L.cones = cm.material;
      const spot = parts(); for (let r = 0; r < ROWS; r++) for (const s of [-1, 1]) spot.add(new THREE.PlaneGeometry(0.9, 0.5), 0xffffff, s * (sx(SEATS - 1) + 0.75), ry(r) + 0.015, rz(r) - 0.3, -Math.PI / 2, 0, 0); scene.add(spot.mesh(Object.assign(add(lampT, 0xffb060, 0.5), { vertexColors: true })));
      const stars = new Float32Array(330); for (let i = 0; i < 110; i++) { stars[i * 3] = rnd(-3.7, 3.7); stars[i * 3 + 1] = TOP - 0.02; stars[i * 3 + 2] = rnd(5, 13.4); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(stars, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 0.05, transparent: true, opacity: 0.8 })));
      for (const s of [-1, 1]) { const ex = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.36), new THREE.MeshBasicMaterial({ map: canvasTex(256, 84, (g, w, h) => { g.fillStyle = '#0c2b18'; g.fillRect(0, 0, w, h); g.fillStyle = '#7dffa8'; g.font = '800 52px Fredoka, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SORTIE', w / 2, h / 2 + 3); }), color: 0x9a9a9a })); ex.position.set(s * (HW - 0.3), 2.5, 4.3); ex.rotation.y = -s * Math.PI / 2; scene.add(ex); }
      // ---- the seats: one chair, drawn 128 times
      const seat = parts(), sh = (x, y) => 0.55 + 0.45 * clamp(y / 0.7, 0, 1);
      seat.add(rbox(0.54, 0.16, 0.5, 0.06), RED, 0, 0.38, 0.0, 0.05, 0, 0, sh); seat.add(rbox(0.56, 0.8, 0.13, 0.06), DARK, 0, 0.72, 0.34, 0.14, 0, 0, sh);
      for (const x of [-0.18, 0, 0.18]) seat.add(rbox(0.175, 0.7, 0.11, 0.05), RED, x, 0.75, 0.27, 0.14, 0, 0, sh); seat.add(rbox(0.5, 0.17, 0.12, 0.055), 0x9e1c30, 0, 1.08, 0.33, 0.14);
      for (const s of [-1, 1]) { seat.add(rbox(0.05, 0.5, 0.46, 0.02), 0x1a1015, s * 0.32, 0.33, 0.06, 0, 0, 0, sh); seat.add(rbox(0.08, 0.05, 0.5, 0.022), WOOD, s * 0.32, 0.6, 0.03); } seat.add(new THREE.CylinderGeometry(0.045, 0.04, 0.08, 12, 1, true), 0x0c0c10, 0.32, 0.62, -0.17);
      seat.add(rbox(0.12, 0.05, 0.02, 0.008), GOLD, 0, 1.0, 0.43, 0.14);
      const sm = new THREE.InstancedMesh(seat.geo(), lam(), ROWS * SEATS), m4 = new THREE.Matrix4(); let n = 0; for (let r = 0; r < ROWS; r++) for (let i = 0; i < SEATS; i++) { m4.makeTranslation(sx(i), ry(r), rz(r)); sm.setMatrixAt(n++, m4); } sm.frustumCulled = false; scene.add(sm);
      // ---- the screen: the film's picture without its black bars, the countdown before it, and its light on the walls
      tex = new THREE.VideoTexture(vid); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.repeat.set(1, C.crop[1]); tex.offset.set(0, C.crop[0]);
      lead = canvasTex(1024, 512, g => leader(g, 3, 0)); scr = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: lead, fog: false })); scr.position.set(0, SY + SH / 2, SZ); scene.add(scr);
      const soft = canvasTex(128, 128, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.4, 'rgba(255,255,255,.36)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
      for (const [w, h, x, y, z, rx, r2, k2] of [[19, 12, 0, SY + SH / 2, SZ - 0.05, 0, 0, 0.55], [12, 8, 0, 0.72, 1.1, -Math.PI / 2, 0, 0.5], [11, 9, -HW + 0.4, 3.6, 3, 0, Math.PI / 2, 0.34], [11, 9, HW - 0.4, 3.6, 3, 0, -Math.PI / 2, 0.34], [13, 8, 0, 0.02, 4, -Math.PI / 2, 0, 0.4]]) { const a = new THREE.Mesh(new THREE.PlaneGeometry(w, h), add(soft, 0xffffff, 0)); a.position.set(x, y, z); a.rotation.set(rx, r2, 0); a.userData.k = k2; scene.add(a); glow.push(a); }
      const bg = new THREE.BufferGeometry(), a0 = [0, 6.1, BACK - 0.12], q4 = [[-SW / 2, SY], [SW / 2, SY], [SW / 2, SY + SH], [-SW / 2, SY + SH]], bp = [], bc = []; for (let i = 0; i < 4; i++) { const a = q4[i], b = q4[(i + 1) % 4]; bp.push(...a0, a[0], a[1], SZ, b[0], b[1], SZ); bc.push(1, 1, 1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05); } bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
      beam = new THREE.Mesh(bg, Object.assign(add(null, 0xffffff, 0), { vertexColors: true })); scene.add(beam);
      const dp = new Float32Array(420); for (let i = 0; i < 140; i++) { const z = rnd(1, BACK - 1), w = 1 - z / BACK; dp[i * 3] = rnd(-1, 1) * SW / 2 * w; dp[i * 3 + 1] = mix(6.1, rnd(SY, SY + SH), w); dp[i * 3 + 2] = z; } const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: soft, color: 0xffffff, size: 0.045, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(dust);
      // ---- velvet curtains: folds that gather when they open
      curt = [-1, 1].map(s => { const g = new THREE.PlaneGeometry(SW / 2 + 0.7, SH + 0.9, 90, 1), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), k3 = Math.sin(x * 9.5) * 0.7 + Math.sin(x * 23 + 1) * 0.3; p.setZ(i, k3 * 0.13); const v = 0.62 + 0.38 * (k3 * 0.5 + 0.5), hem = p.getY(i) < -SH / 2 ? 0.8 : 1; c[i * 3] = 0.68 * v * hem; c[i * 3 + 1] = 0.07 * v * hem; c[i * 3 + 2] = 0.13 * v * hem; } g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.translate(-s * (SW / 2 + 0.7) / 2, 0, 0); const m = new THREE.Mesh(g, lam({ side: THREE.DoubleSide })); m.position.set(s * (SW / 2 + 0.65), SY + SH / 2 + 0.05, 0.78); scene.add(m); return m; });
      const val = new THREE.PlaneGeometry(SW + 1.4, 1.0, 160, 1), vp = val.attributes.position, vc = new Float32Array(vp.count * 3); for (let i = 0; i < vp.count; i++) { const x = vp.getX(i), a = Math.abs(Math.sin(x * 0.72 + Math.PI / 2 * 0)), lowr = vp.getY(i) < 0; if (lowr) vp.setY(i, -0.12 - 0.42 * a); vp.setZ(i, Math.sin(x * 14) * 0.05); const v = (0.7 + 0.3 * Math.sin(x * 14)) * (lowr ? 1.15 : 0.75); vc[i * 3] = 0.72 * v; vc[i * 3 + 1] = (lowr ? 0.3 : 0.07) * v; vc[i * 3 + 2] = 0.12 * v; } val.computeVertexNormals(); val.setAttribute('color', new THREE.BufferAttribute(vc, 3)); const vm = new THREE.Mesh(val, lam({ side: THREE.DoubleSide })); vm.position.set(0, SY + SH + 0.42, 0.98); scene.add(vm);
      // ---- people
      const y = r => ry(r) + C.sit; me = K.me(); if (me) { me.visible = true; K.seat(me, sx(mine), y(MY), rz(MY) + 0.02, 0); W.animate(me, 0, 0, 'sit'); }
      if (guest) { pal = figureOf(guest); K.seat(pal, sx(theirs), y(MY), rz(MY) + 0.02, 0); W.animate(pal, 0, 0, 'sit'); }
      moodWas = me ? me.userData.moodRest : null; if (me) me.userData.moodRest = 'joy'; if (pal) pal.userData.moodRest = 'joy';
      bucket(sx(mine), ry(MY) + 0.62, rz(MY) - 0.34, me);
      const free = []; for (let r = 0; r < ROWS; r++) for (let i = 1; i < SEATS - 1; i++) { if (r === MY && Math.abs(i - 7.5) < 3) continue; if (r > MY && Math.abs(i - 7.5) < 3.4) continue; if (r === MY - 1 && (i === mine || (guest && i === theirs))) continue; free.push([r, i]); }
      const all = W.renderer.shadowMap.enabled ? C.crowd : 6; free.sort(() => Math.random() - 0.5); const near = free.filter(q => q[0] === MY - 1 || q[0] === MY - 2).slice(0, 5), seats = near.concat(free.filter(q => !near.includes(q))).slice(0, all);
      seats.forEach(([r, i], n2) => { const look = Object.assign(W.randomLook(Math.random() * 1e6 | 0), { hat: null, silly: null, balloon: null, bag: null }); if (W.isKid(look, 'walk')) look.h = 0.95; W.crowdFor(look, 'walk'); const g = W.person(look); g.visible = false; K.seat(g, sx(i), y(r), rz(r) + 0.02, 0); W.animate(g, 0, 0, 'sit'); crew.push({ g, r, i, x: Math.random() * 9, yaw: 0, look: 0, next: rnd(3, 20), corn: 0, eat: n2 % 3 === 0 }); if (n2 % 3 === 0) bucket(sx(i), ry(r) + 0.62, rz(r) - 0.34, g); });
      vk = shot('us');
      K.el.addEventListener('pointermove', e => { wake(); const r = K.el.getBoundingClientRect(); ax = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); ay = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1); });
      K.el.addEventListener('pointerdown', wake);
      K.el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { act(b.dataset.a); b.blur(); } });
      K.el.addEventListener('input', e => { wake(); if (e.target.matches('[data-seek]')) seek(+e.target.value); if (e.target.matches('[data-loud]')) V.set('film', e.target.value / 100); });
      document.addEventListener('visibilitychange', hush); loud();
    };
    function bucket(x, y, z, fig) {
      const p = K.parts(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, g = new THREE.CylinderGeometry(0.105, 0.075, 0.2, 3, 1, true, a, 6.283 / 16); p.add(g, i % 2 ? 0xf7f2e8 : 0xd3182f, 0, 0, 0); }
      for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 0.095; p.add(new THREE.IcosahedronGeometry(0.018 + Math.random() * 0.012, 0), i % 3 ? 0xfff3cf : 0xf6d884, Math.cos(a) * r, 0.1 + Math.random() * 0.035 * (1 - r * 6) + 0.012, Math.sin(a) * r, a, r * 40, 0); }
      const m = p.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.position.set(x, y, z); K.scene.add(m); m.userData.fig = fig; (o.buckets = o.buckets || []).push(m);
    }
    function leader(g, n, k) {   // the old film countdown
      const w = 1024, h = 512, x = w / 2, y = h / 2; g.fillStyle = '#b9b3a4'; g.fillRect(0, 0, w, h); g.fillStyle = '#8d8779'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 700, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.closePath(); g.fill();
      g.strokeStyle = '#2a2723'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.lineWidth = 7; for (const r of [205, 178]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
      g.fillStyle = '#1d1a17'; g.font = '700 270px Fredoka, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x, y + 14); g.strokeStyle = 'rgba(40,36,30,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const q = Math.random() * w; g.beginPath(); g.moveTo(q, 0); g.lineTo(q + rnd(-8, 8), h); g.stroke(); }
    }
    // where the camera stands. us = your faces, seat = over your shoulders, eyes = your own eyes, film = the picture and nothing else
    function shot(v) {
      const z = rz(MY), y = ry(MY), cx = guest ? 0 : sx(mine) / 2, asp = K ? K.camera.aspect : 1.7;
      if (v === 'us') return { p: [cx + 0.55, y + 1.5, z - 2.15], l: [cx + (guest ? 0 : sx(mine) / 2), y + 1.0, z], f: 44, sw: 0.18 };
      if (v === 'seat') return { p: [cx, y + 2.12, z + 2.75], l: [cx * 0.5, 3.35, 0], f: asp < 1 ? 74 : 56, sw: 0.35 };
      if (v === 'eyes') return { p: [sx(mine), y + 1.36, z - 0.16], l: [0, SY + SH / 2 - 0.25, 0], f: asp < 1 ? 80 : 50, sw: 0.7, eyes: true };
      const tn = Math.max(SH / 2 * 1.02, SW / 2 * 1.02 / asp), d = tn / Math.tan(25 * Math.PI / 180); return { p: [0, SY + SH / 2, SZ + d], l: [0, SY + SH / 2, SZ], f: 50, sw: 0, eyes: true, all: true };
    }
    const VIEWS = ['seat', 'eyes', 'film', 'us'];
    function setView(v, cut) { view = v; if (cut) vk = shot(v); }
    function act(a) {
      wake();
      if (a === 'play') { if (phase === 'house' || phase === 'dim') { skip(); return; } if (vid.paused) roll(); else vid.pause(); }
      else if (a === 'view') setView(VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length], true);
      else if (a === 'corn') { if (corn <= 0) { corn = 1.7; G.sfx.feet('step'); } }
      else if (a === 'cuddle') { if (guest && guest.love) { cudOn = !cudOn; if (cudOn && !wasCud) { wasCud = true; say(guest.name, pick(C.cuddle)); heart(6); } } }
      else if (a === 'leave') G.inside.leave();
    }
    const skip = () => { if (phase === 'house') { phase = 'dim'; pt = 0; } else if (pt < 3) pt = 3; };
    function heart(n) { const T = o.heartT || (o.heartT = K.canvasTex(64, 64, g => { g.font = '46px "cft-emoji", "Segoe UI Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💕', 32, 36); })); for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T, transparent: true, depthWrite: false })); s.scale.setScalar(0.17); s.position.set(rnd(-0.3, 0.3), ry(MY) + rnd(1.3, 1.5), rz(MY) - 0.1); s.userData = { t: -i * 0.16, x: s.position.x }; s.visible = false; K.scene.add(s); hearts.push(s); } }
    o.ready = () => (G.inside.quick ? true : t > 0.6 && [me, pal].every(g => !g || !g.userData.modelId || g.userData.model) && crew.filter(q => q.g.userData.model || !q.g.userData.modelId).length >= crew.length * 0.6);
    o.key = e => {
      if (e.repeat && !/^Arrow/.test(e.code)) return true;
      const a = { Space: 'play', KeyC: 'view', KeyV: 'view', KeyP: 'corn', KeyE: 'corn', KeyH: 'cuddle', Escape: 'leave' }[e.code]; if (a) { act(a); return true; }
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { if (phase === 'film') { seek(vid.currentTime + (e.code === 'ArrowLeft' ? -10 : 10)); wake(); } return true; }
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { V.set('film', clamp(V.get('film') + (e.code === 'ArrowUp' ? 0.05 : -0.05), 0, 1)); $('[data-loud]').value = Math.round(V.get('film') * 100); wake(); return true; }
      return /^(Key|Digit|Tab)/.test(e.code) && e.code !== 'Tab';   // nothing else reaches the street
    };
    // ---- one person's moment: on top of the sitting pose
    function sitting(g, q, dt) {
      const u = g.userData; W.animate(g, 0, dt, 'sit'); if (!u.head) return; const H = u.head.rotation, tw = q.x + t * 0.5;
      H.y = q.yaw + Math.sin(tw * 0.7) * 0.05; H.x = (q.r == null ? 0.1 : clamp(0.16 - q.r * 0.02, 0, 0.16)) + Math.sin(tw) * 0.02; u.body.rotation.x = -0.1;
      if (q.corn > 0) { const k = Math.sin(clamp(1 - q.corn / 1.7, 0, 1) * Math.PI); u.armR.rotation.x = mix(0.62, 1.0, k); u.armR.rotation.z = mix(0, -0.38, k); u.elbowR.rotation.x = mix(0.75, 2.25, k); H.x -= 0.1 * k; q.corn -= dt; }
      if (clap > 0 && g.visible) { const c = Math.sin(t * 17 + q.x * 5); u.armL.rotation.x = u.armR.rotation.x = 1.0; u.armL.rotation.z = 0.28 + c * 0.13; u.armR.rotation.z = -0.28 - c * 0.13; u.elbowL.rotation.x = u.elbowR.rotation.x = 1.15; u.clap = Math.max(0, 0.07 - c * 0.085); }
    }
    const meQ = { x: 1, yaw: 0, corn: 0 }, palQ = { x: 5, yaw: 0, corn: 0 };
    o.tick = function (dt) {
      t += dt; pt += dt; idle += dt; if (G.inside.kit() !== K) return;
      // ---- the evening: lights on, lights down, film, lights up
      if (phase === 'house' && !K.el.querySelector('.cft-in-cover').classList.contains('on') && pt > C.house) { phase = 'dim'; pt = 0; }
      else if (phase === 'house' && K.el.querySelector('.cft-in-cover').classList.contains('on')) pt = 0;
      if (phase === 'dim') {
        if (view === 'us') { setView('seat'); }
        if (pt > 0.2 && pt < 3.2) { const n = 3 - Math.floor((pt - 0.2) / 1), k = (pt - 0.2) % 1; lead.userData.paint(g => leader(g, clamp(n, 1, 3), k)); }
        if (pt >= 3.2) { if (vid.readyState >= 3 || broken) { phase = 'film'; pt = 0; roll(); } else if (Math.floor(pt * 12) !== shown) { shown = Math.floor(pt * 12); lead.userData.paint(g => leader(g, 1, (pt / 2) % 1)); } }
      }
      if (phase === 'film' && !scr.userData.film && vid.readyState >= 2 && vid.currentTime > 0) { scr.userData.film = true; scr.material.map = tex; scr.material.needsUpdate = true; }
      if (phase === 'film') { if (!vid.paused && vid.readyState >= 3) { watched += Math.min(dt, 0.1); waits = 0; } else if (!vid.paused) waits += dt; if (ended || broken) { phase = 'end'; pt = 0; if (!broken) { clap = 6; say(pick(C.others), pick(C.bravo)); } } }
      $('[data-wait]').hidden = !(waits > 0.8 || (phase === 'dim' && pt > 6));
      if (phase === 'end') { if (clap > 0) clap -= dt; if (pt > 1.2 && view !== 'us') setView('us', true); if (pt > (broken ? 1.5 : 7)) G.inside.leave(); }
      house += ((phase === 'house' || phase === 'end' ? 1 : 0) - house) * Math.min(1, dt * 1.1); open += clamp((phase === 'house' || (phase === 'end' && pt > 0.6) ? 0 : 1) - open, -dt / 2.4, dt / 2.4); const op = ease(open);
      for (const c of curt) c.scale.x = mix(1, 0.1, op);
      // ---- the light of the picture falls on everybody
      if ((colT -= dt) <= 0) { colT = 0.09; let r = 150, g = 150, b = 140; if (scr.userData.film) try { ag.drawImage(vid, 0, vid.videoHeight * 0.06, vid.videoWidth, vid.videoHeight * 0.8, 0, 0, 12, 6); const d = ag.getImageData(0, 0, 12, 6).data; r = g = b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } r /= 72; g /= 72; b /= 72; } catch (e) { r = 90; g = 100; b = 130; } o.avg = [r | 0, g | 0, b | 0]; o.want = [r / 255, g / 255, b / 255]; }
      const w = o.want || [0.5, 0.5, 0.5], kk = Math.min(1, dt * 9); col.r += (w[0] - col.r) * kk; col.g += (w[1] - col.g) * kk; col.b += (w[2] - col.b) * kk; const lum = Math.max(0.02, (col.r + col.g + col.b) / 3), up = Math.pow(lum, 0.62);
      L.film.color.setRGB(col.r / lum * 0.7 + 0.3, col.g / lum * 0.7 + 0.3, col.b / lum * 0.7 + 0.32); L.film.intensity = op * (0.16 + up * 1.15); L.hemi.intensity = mix(0.2 + up * 0.13, 0.82, house); L.rim.intensity = mix(0.1, 0.3, house); L.hemi.color.setRGB(mix(0.6, 1, house), mix(0.62, 0.86, house), mix(0.85, 0.7, house)); L.cones.opacity = mix(0.1, 0.8, house);
      for (const a of glow) { a.material.color.copy(L.film.color); a.material.opacity = a.userData.k * op * up; } beam.material.color.copy(L.film.color); beam.material.opacity = op * 0.055 * (0.5 + up); dust.material.opacity = op * 0.5 * (0.3 + up); dust.position.y = Math.sin(t * 0.13) * 0.12; dust.position.x = Math.sin(t * 0.09) * 0.2;
      // ---- people
      cud += ((cudOn ? 1 : 0) - cud) * Math.min(1, dt * 2.4); if (corn > 0) { meQ.corn = corn; corn -= dt; } else meQ.corn = 0;
      if (me) { sitting(me, meQ, dt); const u = me.userData; if (u.head && pal && cud > 0.01) { const h = C.hug; u.armR.rotation.z = mix(u.armR.rotation.z, h[0], cud); u.armR.rotation.y = h[1] * cud; u.armR.rotation.x = mix(u.armR.rotation.x, h[2], cud); u.elbowR.rotation.x = mix(u.elbowR.rotation.x, h[3], cud); u.head.rotation.z = -0.14 * cud; u.body.rotation.z = -0.03 * cud; } if (u.head && pal && (phase === 'house' || phase === 'end')) u.head.rotation.y = -0.45 * house; me.visible = view !== 'eyes'; }
      if (pal) { sitting(pal, palQ, dt); const u = pal.userData; if (u.head) { if (cud > 0.01) { u.body.rotation.z = 0.13 * cud; u.head.rotation.z = 0.3 * cud; } if (phase === 'house' || phase === 'end') u.head.rotation.y = 0.5 * house; } if ((palQ.next = (palQ.next || 14) - dt) <= 0) { palQ.next = rnd(12, 34); palQ.corn = 1.7; } pal.visible = !pal.userData.modelId || !!pal.userData.model || t > 7; }
      for (const q of crew) { if (!q.g.visible && (!q.g.userData.modelId || q.g.userData.model || t > 7)) q.g.visible = true; if ((q.next -= dt) <= 0) { q.next = rnd(6, 26); if (q.eat) q.corn = 1.7; else q.look = q.look ? 0 : rnd(-0.5, 0.5); } if (q.look && q.next < 4) q.look = 0; q.yaw += ((phase === 'house' && !q.look ? Math.sin(q.x) * 0.5 : q.look) - q.yaw) * Math.min(1, dt * 2.5); if (q.g.visible) sitting(q.g, q, dt); }
      for (const b of o.buckets || []) b.visible = !b.userData.fig || b.userData.fig.visible;
      if (cudOn && Math.random() < dt * 0.12) heart(1); for (let i = hearts.length - 1; i >= 0; i--) { const h = hearts[i], d = h.userData; d.t += dt; h.visible = d.t > 0; h.position.y += dt * 0.28 * (d.t > 0); h.position.x = d.x + Math.sin(d.t * 3) * 0.06; h.material.opacity = clamp(2.4 - d.t, 0, 1); if (d.t > 2.4) { K.scene.remove(h); h.material.dispose(); hearts.splice(i, 1); } }
      if (guest && phase === 'house' && pt > 0.8 && !o.hello) { o.hello = true; say(guest.name, pick(guest.love ? C.sitLove : C.sitFriend)); }
      if (guest && phase === 'film' && !vid.paused && (sayT -= dt) <= 0) { sayT = rnd(130, 210); say(guest.name, pick(C.whisper)); }
      // ---- the camera
      const s = shot(view), e = view === 'seat' && phase === 'dim' ? Math.min(1, dt * 1.7) : Math.min(1, dt * 6), A = vk.p, B = vk.l; for (let i = 0; i < 3; i++) { A[i] += (s.p[i] - A[i]) * e; B[i] += (s.l[i] - B[i]) * e; } vk.f += (s.f - vk.f) * e; lx += (ax * s.sw - lx) * Math.min(1, dt * 3); ly += (ay * s.sw * 0.5 - ly) * Math.min(1, dt * 3);
      const sway = still || s.all ? 0 : 0.012, cam = K.camera; cam.position.set(A[0] + (s.eyes ? 0 : lx * 0.6) + Math.sin(t * 0.5) * sway, A[1] - (s.eyes ? 0 : ly * 0.4) + Math.sin(t * 0.37) * sway, A[2]); if (cam.fov !== vk.f) { cam.fov = vk.f; cam.updateProjectionMatrix(); } cam.lookAt(B[0] + (s.eyes ? lx * 5 : lx * (view === 'us' ? -0.3 : 1.4)), B[1] - (s.eyes ? ly * 4 : ly), B[2]);
      // ---- the bar
      if (idle > 3 && !vid.paused) K.el.querySelector('.cft-in').classList.add('quiet'); const sec = Math.floor(vid.currentTime || 0); if (sec !== o.sec) { o.sec = sec; $('[data-time]').textContent = clock(sec); const sk = $('[data-seek]'); if (document.activeElement !== sk || idle > 1) sk.value = sec; }
    };
    o.stop = () => { if (me) me.userData.moodRest = moodWas; o.result = { film: f.id, watched, at: vid.currentTime || 0, end: ended, broken, cuddle: wasCud }; leaving = true; const v0 = vid.volume, n = 8; let i = 0; const fade = setInterval(() => { vid.volume = v0 * Math.max(0, 1 - ++i / n); if (i >= n) { clearInterval(fade); vid.pause(); } }, 50); };
    o.close = () => { document.removeEventListener('visibilitychange', hush); offV(); clearTimeout(said); if (tex) tex.dispose(); if (lead) lead.dispose(); vid.pause(); vid.removeAttribute('src'); vid.load(); };
    o.test = { vid, act, setView: v => setView(v, true), skip, state: () => ({ phase, view, watched, house, open, cud, crowd: crew.length, seen: crew.filter(q => q.g.visible).length, me: !!me, pal: !!pal, avg: o.avg, film: !!(scr && scr.userData.film), broken, ended }), end: () => { ended = true; }, add: s => { watched += s; } };
    S.room = o; return o;
  }

  // ------------------------------------------------------------------ on the street: a marquee with running bulbs, posters, a golden reel, searchlights at night
  const fronts = new Map(), pics = {}; let shared = null, frontT = 0, chase = 0;
  function kitOf() {
    if (shared) return shared; const ins = G.inside, rb = (w, h, d, r) => ins.rbox(w, h, d, r);
    const line = ins.canvasTex(1536, 192, (g, w, h) => { g.fillStyle = '#fff7df'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,90,40,.28)'; g.lineWidth = 3; for (const y of [h * 0.63, h - 10]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = '#1d1420'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#b3122f'; g.fillRect(0, 0, w, h * 0.27); g.fillStyle = '#fff3d0'; g.font = '700 40px Fredoka, Nunito, system-ui'; g.fillText('NOW SHOWING, ALL DAY', w / 2, h * 0.145, w - 60);
      const T2 = i => '“' + C.films[i].n.toUpperCase() + '”'; g.font = '800 62px Fredoka, Nunito, system-ui'; g.fillStyle = '#1d1420'; g.fillText(T2(2), w / 2, h * 0.46, w - 60); g.fillStyle = '#b3122f'; g.fillText(T2(0) + '  ' + T2(1), w / 2, h * 0.8, w - 60); });   // in quotes: "Sunday at Nine" is a title, not a time
    const blade = ins.canvasTex(128, 640, (g, w, h) => { g.fillStyle = '#8e1129'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd257'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#fff3d0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 84px Fredoka, Nunito, system-ui'; 'CINEMA'.split('').forEach((c, i) => { g.shadowColor = '#ffb02e'; g.shadowBlur = 16; g.fillText(c, w / 2, 74 + i * 98); }); });
    const reel = new THREE.Shape(); reel.absarc(0, 0, 0.72, 0, 6.2832); for (let i = 0; i < 5; i++) { const h = new THREE.Path(); h.absarc(Math.cos(i * 1.2566) * 0.42, Math.sin(i * 1.2566) * 0.42, 0.17, 0, 6.2832, true); reel.holes.push(h); } const rg = new THREE.ExtrudeGeometry(reel, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 26 }); rg.translate(0, 0, -0.07);
    shared = { rb, line, blade, rg, bulb: new THREE.SphereGeometry(0.055, 8, 6), gold: new THREE.MeshLambertMaterial({ color: 0xf0b93a, emissive: 0x5a3a08 }), red: new THREE.MeshLambertMaterial({ color: 0x9c1230, emissive: 0x2a040c }), dark: new THREE.MeshLambertMaterial({ color: 0x241018 }), lit: [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0xffe9a8 })), face: new THREE.MeshBasicMaterial({ map: line }), bface: new THREE.MeshBasicMaterial({ map: blade }), cone: new THREE.MeshBasicMaterial({ color: 0xfff0c4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, fog: false }) };
    const cg = new THREE.CylinderGeometry(3.6, 0.35, 70, 20, 1, true), p = cg.attributes.position, cc = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) cc.fill(p.getY(i) > 0 ? 0 : 1, i * 3, i * 3 + 3); cg.translate(0, 35, 0); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); shared.cg = cg;
    for (const g of [rg, shared.bulb, cg]) W.keepGeo(g); for (const k of ['gold', 'red', 'dark', 'face', 'bface']) if (W.seeThrough && W.renderer.shadowMap.enabled) W.seeThrough(shared[k]);
    return shared;
  }
  function posterMat(f) {
    if (pics[f.id]) return pics[f.id]; const im = new Image(), t = G.inside.canvasTex(400, 600, g => { g.fillStyle = f.col; g.fillRect(0, 0, 400, 600); }); im.crossOrigin = 'anonymous';
    const paint = g => { if (im.width) g.drawImage(im, 0, 0, 400, 600); const q = g.createLinearGradient(0, 330, 0, 600); q.addColorStop(0, 'rgba(12,8,16,0)'); q.addColorStop(0.55, 'rgba(12,8,16,.92)'); q.addColorStop(1, 'rgba(12,8,16,1)'); g.fillStyle = q; g.fillRect(0, 330, 400, 270); g.fillStyle = '#ffe7b3'; g.textAlign = 'center'; g.font = '700 54px Georgia, serif'; f.two.forEach((s, i) => g.fillText(s, 200, 478 + i * 56, 370)); g.strokeStyle = '#e0ad45'; g.lineWidth = 12; g.strokeRect(6, 6, 388, 588); };
    im.onload = () => { if (alive) t.userData.paint(paint); }; im.src = pic(f); t.userData.paint(paint); return pics[f.id] = new THREE.MeshBasicMaterial({ map: t });
  }
  function front(q) {
    const s = kitOf(), f = G.frontOf(q), w = f.wall, g = new THREE.Group(), cw = w ? clamp(w.hw * 2, 3.4, 6.4) : 4.2, top = 2.95, h = 0.92, d = 1.45, add = (geo, m, x, y, z, a) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (a) o.rotation.y = a; g.add(o); return o; };
    const x0 = w ? w.x : f.x, z0 = w ? w.z : f.z, nx = w ? w.nx : 0, nz = w ? w.nz : 1; g.position.set(x0, W.groundAt(x0 + nx * 1.2, z0 + nz * 1.2), z0); g.rotation.y = Math.atan2(nx, nz);
    add(s.rb(cw, h, d, 0.05), s.red, 0, top + h / 2, d / 2 + 0.04); add(s.rb(cw + 0.12, 0.1, d + 0.08, 0.03), s.gold, 0, top, d / 2 + 0.05); add(s.rb(cw + 0.12, 0.1, d + 0.08, 0.03), s.gold, 0, top + h, d / 2 + 0.05);
    add(new THREE.PlaneGeometry(cw - 0.3, h - 0.22), s.face, 0, top + h / 2, d + 0.055); if (!w) for (const sx2 of [-1, 1]) add(s.rb(0.16, top, 0.16, 0.04), s.gold, sx2 * (cw / 2 - 0.2), top / 2, d - 0.2);
    const nm = G.inside.canvasTex(768, 150, (c, W0, H0) => { c.fillStyle = '#23101c'; c.fillRect(0, 0, W0, H0); c.strokeStyle = '#ffcf4d'; c.lineWidth = 7; c.strokeRect(9, 9, W0 - 18, H0 - 18); c.fillStyle = '#ffe9b8'; c.shadowColor = '#ff9d2e'; c.shadowBlur = 20; c.font = '700 84px Fredoka, Nunito, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(q.name || 'Cinema', W0 / 2, H0 / 2 + 5, W0 - 60); }), nw = Math.min(cw * 0.86, 4.6), nmat = new THREE.MeshBasicMaterial({ map: nm });
    add(s.rb(nw + 0.12, nw * 0.195 + 0.12, 0.16, 0.05), s.gold, 0, top + h + 0.55, d - 0.12); add(new THREE.PlaneGeometry(nw, nw * 0.195), nmat, 0, top + h + 0.55, d - 0.03);
    const bx = cw / 2 - 0.2, by = top + h + 0.3; add(s.rb(0.24, 3.7, 0.86, 0.06), s.gold, bx, by + 1.85, 0.62); for (const a of [-1, 1]) add(new THREE.PlaneGeometry(0.72, 3.5), s.bface, bx + a * 0.126, by + 1.85, 0.62, a * Math.PI / 2);
    const reel = add(s.rg, s.gold, -cw / 2 + 0.75, top + h + 1.75, d - 0.2); reel.scale.setScalar(1.0);
    [C.films[2], C.films[1], C.films[0]].forEach((fm, i) => { if (i === 2 && cw < 5.2) return; const px = i === 2 ? 1.72 - cw / 2 : (i ? 1 : -1) * (cw / 2 - 0.62); add(s.rb(0.98, 1.42, 0.09, 0.03), s.gold, px, 1.45, 0.07); add(new THREE.PlaneGeometry(0.86, 1.3), posterMat(fm), px, 1.45, 0.125); });
    const bulbs = [[], [], []]; let n = 0; const put = (x, y, z) => bulbs[n++ % 3].push([x, y, z]); for (let x = -cw / 2; x <= cw / 2 + 0.01; x += cw / Math.round(cw / 0.3)) put(x, top - 0.02, d + 0.1); for (let x = cw / 2; x >= -cw / 2 - 0.01; x -= cw / Math.round(cw / 0.3)) put(x, top + h + 0.02, d + 0.1); for (const a of [-1, 1]) for (let z = 0.25; z < d; z += 0.3) { put(a * (cw / 2 + 0.05), top - 0.02, z); put(a * (cw / 2 + 0.05), top + h + 0.02, z); }
    const m4 = new THREE.Matrix4(); bulbs.forEach((l, i) => { const m = new THREE.InstancedMesh(s.bulb, s.lit[i], l.length); l.forEach((p, k) => m.setMatrixAt(k, m4.makeTranslation(p[0], p[1], p[2]))); m.frustumCulled = false; g.add(m); });
    const cones = [-1, 1].map(a => { const c = add(s.cg, s.cone, a * (cw / 2 - 0.5), top + h + 1, 0.5); c.frustumCulled = false; return c; });
    W.scene.add(g); return { g, reel, cones, q, nmat, nm, wall: !!w, t: Math.random() * 9 };
  }
  const drop = k => { const e = fronts.get(k); fronts.delete(k); e.nm.dispose(); e.nmat.dispose(); W.removeObj(e.g); };
  S.shown = () => [...fronts.values()];
  let told = 0;
  S.tick = function (dt, paused) {
    if ((lookT -= dt) <= 0) { lookT = 5; if (!(window.CFT_TEST && !window.CFT_TEST.cinema)) makeSure(); }
    if ((frontT -= dt) <= 0) {
      frontT = 0.7; const l = byNear(); let made = 0;
      for (const [k, e] of fronts) { const d = Math.hypot(e.q.pin.x - P().x, e.q.pin.z - P().z); if (d > 260 || e.q.gone || !e.wall && d < 60 && G.frontOf(e.q).wall) drop(k); }
      for (const { q, d } of l) { if (d > 210 || made) break; if (!fronts.has(q.id) && W.loadStatus(q.pin.x, q.pin.z, 30).built) { fronts.set(q.id, front(q)); made++; } }
      const n = l[0]; if (n && n.d < 45 && !paused && !st().n && told < 1 && !(G.dreaming && G.dreaming())) { told++; U.tip ? U.tip('🎬 ' + (n.q.name || 'A cinema') + '! Go up to the door and press E to see a movie. You can bring somebody.') : 0; }
    }
    if (!fronts.size) return; chase += dt * 5; const s = shared, on = chase % 3 | 0, night = W.night || 0;
    s.lit.forEach((m, i) => m.color.setHex(i === on ? 0xfff6d8 : 0xc77a1e).multiplyScalar(i === on ? 1 + night * 0.9 : 0.95)); s.face.color.setScalar(0.98 + night * 0.25); s.cone.opacity = 0.075 * clamp((night - 0.25) * 1.6, 0, 1);
    for (const e of fronts.values()) { e.t += dt; e.reel.rotation.z -= dt * 0.8; e.cones.forEach((c, i) => { c.visible = night > 0.25; c.rotation.set(0.28 + Math.sin(e.t * 0.31 + i * 2) * 0.2, 0, (i ? -1 : 1) * (0.2 + Math.sin(e.t * 0.42 + i) * 0.35)); }); }
  };
  // E at its door
  S.interaction = pl => ({ t: '🎬 See a movie · ' + (pl.name || 'Cinema'), fn: () => S.menu(pl) });
  S.destroy = () => { alive = false; for (const k of [...fronts.keys()]) drop(k); if (shared) for (const k of ['line', 'blade']) shared[k].dispose(); for (const k in pics) { pics[k].map.dispose(); pics[k].dispose(); } };
  S.icon = icon; S.films = C.films; return S;
}

// ------------------------------------------------------------------ DATA: films, words, numbers
const DATA = {
  films: [
    { id: 'nine', n: 'Sunday at Nine', two: ['Sunday', 'at Nine'], file: 'sunday-at-nine-365fa7e6.mp4', pic: 'cft-film-nine.jpg', secs: 621, col: '#1d2a44', kind: 'Drama', line: 'Two women wait for a phone call. Each one is protecting the other.' },
    { id: 'forty', n: 'Forty Thousand Over', two: ['Forty Thousand', 'Over'], file: 'forty-thousand-over-646dc3b6.mp4', pic: 'cft-film-forty.jpg', secs: 688, col: '#5a1a14', kind: 'Heist', line: 'Three friends break into a bank. They are not there to take anything.' },
    { id: 'width', n: 'The Width of the Street', two: ['The Width', 'of the Street'], file: 'the-width-of-the-street-8696a1ef.mp4', pic: 'cft-film-width.jpg', secs: 695, col: '#4a1a16', kind: 'Romance', line: 'Two old dance partners inherit one dance hall. Their daughters go to war over it.' },
  ],
  credits: 'Clothes and hair from the MakeHuman Community (CC BY): Elvaerwyn, Mindfront (Sweden), punkduck. Models and surfaces: Poly Haven. Some movement: CMU Graphics Lab Motion Capture Database. Music from Audiio. Sunday at Nine: Matthew L Fisher, NSee, SOSRY. Forty Thousand Over: LiamBack, Henry Bloomfield, Matthew Gabriel Romero, Marscott. The Width of the Street: Bob Barr, Matthew Gabriel Romero, Matthew L Fisher.',
  crop: [60 / 1080, 960 / 1080],   // the part of the video with a picture in it: from (share of the height), how much
  min: 60,       // seconds you have to watch for it to count: a date, a mission, the good mood
  house: 4.5,    // seconds of light before the film
  hug: [1.35, -0.6, 0, 0.9],   // your arm round their shoulders: up, back, forward, elbow
  crowd: 18,     // other people in the hall (6 on small phones)
  sit: 0.0,      // how high people sit, on top of their row
  sitLove: ['You picked the good seats. Of course you did.', 'If I squeeze your hand, it is not the film. Well. Maybe.', 'I put on my nice shoes. For the dark.', 'One bucket of popcorn. Two of us. Dangerous.'],
  sitFriend: ['Best seats in the house!', 'If you talk during the film, I will allow it.', 'I am only here for the popcorn. And you. And the popcorn.'],
  whisper: ['Shh. This is the good part.', 'I did not see that coming.', 'Pass the popcorn?', 'I would have done the same.', 'Do you think they know?', 'I am not crying. There is butter in my eye.'],
  cuddle: ['Your shoulder is better than the seat.', 'Smooth. Very smooth.', 'I was wondering when you would do that.'],
  others: ['Row three', 'Somebody at the back', 'The usher'], bravo: ['Bravo!', 'Again! From the start!', 'Now THAT was a film!'],
  out: ['You blink at the daylight. The city looks a little more like a film.', 'You walk out slower than you walked in. Good film.', 'You are still in there a little. It wears off by supper.'],
  askLove: ['So? What did you like best?', 'I am still thinking about it. What about you?'], askFriend: ['Well? Give me your review.', 'Out of ten? Go.'],
  sayLove: [['The ending got me.', 'Me too. Walk me home the long way?', 6], ['You. I was mostly looking at you.', 'You are ridiculous. Do it again next week.', 8], ['The popcorn deserves a prize.', 'Best supporting snack. No question.', 5]],
  sayFriend: [['Ten. The ending got me.', 'I saw you wipe your eye. I said nothing.', 4], ['Nine. One point off for the seat squeak.', 'That was me. Sorry.', 5], ['I need to see it again.', 'Same time next week. I will bring the snacks.', 5]],
};
if (window.CFT_DATA) window.CFT_DATA.CINEMA = DATA;
window.CFTCinema = { attach, icon, DATA };
})();
