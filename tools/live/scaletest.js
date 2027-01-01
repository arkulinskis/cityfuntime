// Big screens (2026-12-24), run inside the game page by tools/live/game_test.py (--scale, and in the full run): the driver
// makes the window laptop, 1080p, 1440p, 4K and phone sized and calls these at each size. Every function returns PASS / FAIL lines.
window.__scaleTest = (() => {
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, $ = q => document.querySelector(q), T = {};
  const at = () => innerWidth + 'x' + innerHeight + '@' + devicePixelRatio + ': ';
  const list = fn => async () => { const out = [], ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + at() + m); try { await fn(ok); } catch (e) { ok(false, 'crashed: ' + (e.stack || e)); } return out; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const real = el => el.getBoundingClientRect(), inside = r => r.left > -2 && r.top > -2 && r.right < innerWidth + 2 && r.bottom < innerHeight + 2;
  const phone = () => innerWidth <= 1000 || innerHeight <= 560;
  const quiet = () => { window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { calm: true, norender: false }); U.closeAll(); U.clearBanners(); G.rt.busy = false; };

  // a phone in the hand (2026-12-26, a play-test on phones): the picker over nothing you press, the words of the buttons on the
  // screen instead of keys, the step on the mission card, a long subtitle and a MEGA's warning in full
  const KEYS = /\b([Pp]ress|[Hh]it|[Hh]old|[Tt]ap|with) (E|F|V|C|Q|M|B|R|Space|Shift|Tab)\b|\bA or D\b|[a-z,] Space\b|\b[Ss]croll|\bmouse (wheel|button)|\b([Ll]eft|LEFT|[Rr]ight|RIGHT|[Mm]iddle|MIDDLE) (click|button|mouse)|\((press )?[EFVQCBPM]\)|\(E |lightning \(1\)/;
  async function thumbs(ok) {
    const shell = $('.cft'), had = shell.classList.contains('touch'), over = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    shell.classList.add('touch');
    try {
      const act = $('[data-act]'), hid = act.hidden; act.hidden = false; $('[data-acttext]').textContent = '💬 Talk to Cousin Max';
      G.aim.select('elem', true); G.aim.showPick(true); await sleep(60);
      const pk = $('[data-hbpick]'), r = real(pk), on = [...document.querySelectorAll('.cft-act, .cft-hb, .cft-btns button')].filter(e => real(e).width && over(real(e), r));
      ok(inside(r) && !on.length, 'the picker stands above every button, ' + Math.round(real($('.cft-br')).top - r.bottom) + ' px clear' + (on.length ? ', over ' + on.map(e => e.textContent.trim()).join(' ') : ''));
      const tab = real($('.cft-pk-tabs button')), hits = (e, y) => { const q = real(e), t = document.elementFromPoint(q.left + q.width / 2, y); return !!t && (t === e || e.contains(t)); };
      ok(hits($('.cft-pk-tabs button.on'), tab.top - 4) && hits($('.cft-pk-tabs button.on'), tab.bottom + 4), 'its tabs take a finger: ' + Math.round(tab.height + 10) + ' px');
      $('[data-bonk]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); $('[data-bonk]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      ok(pk.hidden, 'the big button puts the picker away'); pk.hidden = true; act.hidden = hid;
      // every written line of the game, as a phone shows it
      const D = window.CFT_DATA, seen = new Set(), bad = [], line = t => { const q = U.touchWords(/\bphone: /.test(t) ? G.hintText(t) : t); if (KEYS.test(q.replace(/Space Needle/g, ''))) bad.push(q.slice(0, 70)); };
      (function walk(o, d) { if (typeof o === 'string') { if (o.length < 900 && o.includes(' ')) line(o); } else if (o && typeof o === 'object' && d < 9 && !seen.has(o)) { seen.add(o); for (const k in o) walk(o[k], d + 1); } })(D, 0);
      ok(!bad.length, 'no written line asks a thumb for a key' + (bad.length ? ': ' + bad.length + ' left, ' + bad.slice(0, 5).join(' | ') : ''));
      const say = [['FLURRY: hit F as fast as you can!', 'the big button'], ['Hold Space in the air', '⤒'], ['Dodge: A or D + Space.', '🤸'], ['any shot, or lightning (1).', '⇄'], ['snap it with E', '📸'], ['Press E at the stairs.', 'Talk button'], ['Look at a fire and hold Q: foam.', document.querySelector('[data-smart]').textContent], ['Scroll to one, hold the right button to aim, left click to fire.', '⇄']].filter(q => { const t = U.touchWords(q[0]); return !t.includes(q[1]) || KEYS.test(t); });
      ok(!say.length && U.touchWords('He hit Frank. Night Shift, one (1) baguette. A mouse!') === 'He hit Frank. Night Shift, one (1) baguette. A mouse!', 'the common phrases name the buttons, other words stay ' + say.map(q => U.touchWords(q[0])).join(' | '));
      U.toast('FLURRY: hit F as fast as you can!'); ok(/big button/.test($('[data-toast]').textContent), 'a toast says so too');
      // the mission card
      const st = $('[data-qstep]'); G.stepSim(4); U.hud.frame(1); st.textContent = 'Point at a wall and hold the 🕸️ button: throw 2 webs, then let go'; const s = real(st), q = real($('.cft-quest')), rc = ['.cft-clock', '.cft-boro', '.cft-colour', '[data-mmwrap]'].filter(x => $(x) && real($(x)).width && over(real($(x)), q));
      ok(s.width > 120 && s.height > 12 && s.height < 40 && inside(s) && !rc.length, 'the card says what to do (' + Math.round(s.width) + ' x ' + Math.round(s.height) + ')' + (rc.length ? ', under ' + rc.join(' ') : ''));
      // a long line of a talk
      const ov = U.overlay('<div class="cft-cine in"><div class="cft-cine-bar bot"><div class="cft-cine-sub"><b class="cft-cine-who">Cousin Max</b><p></p></div></div></div>', 'cft-cine-wrap'); ov.el.querySelector('p').textContent = 'The middle button is the clever one. Point it at a wall and it throws a web. Point it at a fire and it is an extinguisher. I do not know how it knows. Let go in mid-air, throw the next one, and you are basically weather. No middle button? The R key does the same.';
      await sleep(700); const sr = real(ov.el.querySelector('.cft-cine-sub')); ok(inside(sr) && sr.height < innerHeight * 0.45, 'a long subtitle is whole: ends ' + Math.round(innerHeight - sr.bottom) + ' px above the edge'); ov.close();
      // a MEGA's warning
      const bar = $('[data-boss]'), nm = $('[data-bossname]'), was = bar.hidden, keep = setInterval(() => { bar.hidden = false; }, 5); nm.textContent = '⚠️ Its shadow is on you: run out of the dark ring before it lands on the whole street!'; await sleep(400); bar.hidden = false;
      const br = real(bar), ro = $('.cft-boro'); ok(inside(br) && nm.scrollWidth <= nm.clientWidth + 1 && nm.scrollHeight <= nm.clientHeight + 1 && !(ro && real(ro).width && over(real(ro), br)), 'a MEGA\'s warning is whole (' + Math.round(br.height) + ' px high)'); clearInterval(keep); bar.hidden = was;
    } finally { if (!had) shell.classList.remove('touch'); quiet(); await sleep(500); }
  }

  T.layout = list(async ok => {
    quiet();
    const want = phone() ? 1 : Math.max(1, Math.min(3, innerWidth / 1536, innerHeight / 820));
    ok(Math.abs(U.k - want) < 0.021 && (!phone() || U.k === 1), 'the interface is drawn x' + U.k);
    const pr = W.renderer.getPixelRatio(), cv = W.renderer.domElement, c = real(cv);
    ok(Math.abs(c.width - innerWidth) < 1 && Math.abs(c.height - innerHeight) < 1, 'the 3D picture fills the window, not scaled');
    ok(cv.width * cv.height <= 5.7e6 || W.perf().preset === 'gorgeous', 'it draws ' + (cv.width * cv.height / 1e6).toFixed(1) + ' million pixels (x' + pr.toFixed(2) + ')');
    G.stepSim(4); await sleep(60);
    const lost = ['.cft-me', '[data-ring]', '.cft-quest', '[data-mmwrap]', '.cft-clock', '.cft-hotbar', '.cft-btns'].filter(q => !$(q) || !real($(q)).width || !inside(real($(q))));
    ok(!lost.length, 'the HUD is inside the window ' + lost.join(' '));
    const name = real($('.cft-me')).width / innerWidth;
    ok(phone() || (name > 0.13 && name < 0.25), 'your card takes ' + (name * 100).toFixed(0) + '% of the width');
    const mm = $('[data-mm]'), need = real(mm).width * Math.min(devicePixelRatio, 2);
    ok(Math.abs(mm.width - need) < 3, 'the minimap is sharp: ' + mm.width + ' pixels for ' + need.toFixed(0));
    // the race clock (toxic round 4): big, at the top in the middle, over nothing else, the middle of the screen stays free
    { U.raceClock({ t: 83.4, line: '🏁 2/4  ·  🥇 0:31' }); const r = real($('.cft-raceclock')), hit = ['.cft-tl', '.cft-tr'].filter(q => { const o = real($(q)); return o.left < r.right - 1 && o.right > r.left + 1 && o.top < r.bottom - 1 && o.bottom > r.top + 1; }), px = real($('.cft-raceclock b')).height / U.k;
      ok(inside(r) && !hit.length && r.bottom < innerHeight * 0.4 && px >= 24, 'the race clock is whole and free: ' + Math.round(r.width) + ' x ' + Math.round(r.height) + ' at ' + Math.round(r.left) + ', ' + Math.round(r.top) + (hit.length ? ', over ' + hit.join(' ') : '')); U.raceClock(null); }
    // panels: open, whole, and taking a fair share of the window
    for (const [n, open, q] of [['phone', () => U.phone(), '.cft-phone'], ['graphics panel', () => U.gfxPanel(), '.cft-gfx'], ['choices', () => { U.choose({ who: 'max', text: 'So?', opts: [{ t: 'Yes', v: 1 }, { t: 'No', v: 2 }] }); }, '.cft-choose'], ['wardrobe', () => U.wardrobe('hat'), '.cft-ward']]) {
      open(); await sleep(420);
      const r = $(q) && real($(q)); ok(r && r.width > 100 && inside(r), 'the ' + n + ' is whole' + (r ? ': ' + Math.round(r.width) + ' x ' + Math.round(r.height) + ' at ' + Math.round(r.left) + ', ' + Math.round(r.top) : ' (not there)'));
      if (n === 'phone' && r) ok(phone() || r.height / innerHeight > 0.6, 'the phone is ' + (r.height / innerHeight * 100).toFixed(0) + '% of the height');
      quiet();
    }
    if (G.aim) { G.aim.select('elem', true); G.aim.showPick(true); const pk = real($('[data-hbpick]')), it = [...document.querySelectorAll('.cft-pk-row button')].map(real); ok(inside(pk) && it.length >= 4 && it.every(q => inside(q) && q.width >= 44), 'the picker is whole, its ' + it.length + ' icons are big enough (' + Math.round(it[0].width) + ' px)'); $('[data-hbpick]').hidden = true; }
    if (phone()) await thumbs(ok);
    // a pointer over something in the city: where three.js draws the point, computed without W.project
    const P = W.player.pos, f = { x: -Math.sin(W.cam.yaw), z: -Math.cos(W.cam.yaw) }, g = { x: P.x + f.x * 60, z: P.z + f.z * 60 }, ll = G.ll(g.x, g.z), track = s.track;
    s.track = null; G.marks().nav = null; W.cam.pitch = 0.05; G.rt.pinGoal = { lat: ll.lat, lon: ll.lon, name: 'Test' }; G.rt.goal = G.currentGoal(); G.stepSim(3); W.render(); G.hero.test.updatePointers();
    const v = new THREE.Vector3(G.rt.goal.x, W.groundAt(G.rt.goal.x, G.rt.goal.z) + 3.2, G.rt.goal.z).project(W.camera), px = (v.x + 1) / 2 * innerWidth, py = (1 - v.y) / 2 * innerHeight;
    const b = $('.cft-blip.goal'), m = b && getComputedStyle(b), r = b && real(b), cx = r && r.left + r.width / 2, cy = r && r.top - parseFloat(m.marginTop) * U.k;
    const off = b && b.classList.contains('off');
    ok(b && !b.hidden && Math.abs(cx - px) < 3 && (off || Math.abs(cy - py) < 3), 'the pointer stands over its place: ' + (r ? Math.round(cx) + ', ' + Math.round(cy) : 'none') + ' for ' + Math.round(px) + ', ' + Math.round(py));
    G.rt.pinGoal = null; s.track = track; G.rt.goal = G.currentGoal();
  });

  // the director's lanes (cft-ui.js, 2026-12-25): ticker, headline, banner, toast and the timer never lie on each other or on your card
  T.lanes = list(async ok => {
    quiet(); const wd = U.words, box = $('[data-hype]'); if (!box) return ok(false, 'no headline lane');
    for (let i = 0; i < 80 && (wd.test.cur.word || wd.test.cur.banner || wd.test.note() || $('.cft-tk') || wd.level()); i++) await sleep(150);
    U.timer('12 in the line · best 15', 42);
    G.hero.ticker('Because you have got "fine" written all over you, and I mean every single bit of you.', 'Jamie', '💬'); G.hero.word('SOMETHING WEIRD NEARBY', 'pink', 'find the ❓ on the minimap · snap it with E', true);
    U.banner('🌀 HURRICANE OF NONSENSE', 'Everything is chasing you. Good news: you can\'t die. Survive 90 seconds of total chaos!', 'fail'); U.toast('🎯 Three sections: 1 elements, 2 distance weapons, 3 tools.');
    await sleep(700);
    const parts = { ticker: '.cft-tk', headline: '.cft-hw b', line: '.cft-hw span', banner: '.cft-banner', toast: '.cft-toast.show', timer: '[data-timer]', card: '.cft-me', quest: '.cft-quest', map: '[data-mmwrap]' }, r = {}, bad = [];
    for (const k in parts) { const e = $(parts[k]); if (e && real(e).width) r[k] = real(e); else if (!(phone() && k === 'ticker')) bad.push('no ' + k); }
    const ks = Object.keys(r); ks.forEach((a, i) => ks.slice(i + 1).forEach(b => { const A = r[a], B = r[b]; if (a !== 'headline' || b !== 'line') if (A.left < B.right - 8 && B.left < A.right - 8 && A.top < B.bottom - 8 && B.top < A.bottom - 8) bad.push(a + ' on ' + b); }));
    for (const k of ks) if (!inside(r[k])) bad.push(k + ' cut off');
    ok(!bad.length, 'ticker, headline, banner, toast and timer have a lane each ' + bad.join(', '));
    ok(phone() || r.line && r.line.bottom < innerHeight * 0.36, 'the headline stays in the upper third (ends at ' + (r.line ? (r.line.bottom / innerHeight * 100).toFixed(0) : '?') + '%)');
    U.timer(null); quiet();
  });

  // a MEGA's bar, the rank pill, the headline and your cards never lie on each other; the key card and a tip stand apart (2026-12-25)
  T.boss = list(async ok => {
    quiet(); const wd = U.words, bar = $('[data-boss]'), pill = $('.cft-mayhem'), hid = [bar.hidden, pill.hidden];
    const low = innerHeight <= 500, kc = low ? null : U.keysCard();   // a window this low is a phone on its side: there the card is a touch one, higher up
    const force = setInterval(() => { bar.hidden = pill.hidden = false; }, 5);
    $('[data-bossname]').textContent = '\ud83e\udebf Honkzilla, Terror of the Boulevard \u00b7 level 12';
    for (let i = 0; i < 40 && (wd.test.cur.word || wd.test.note()); i++) await sleep(150);
    G.hero.word('SOMETHING WEIRD NEARBY', 'pink', 'find it', true); U.banner('THE BANNER', 'With a second line of words to make it a bit bigger.', 'fail'); U.toast('\ud83d\udca5 Its glowing heart popped out! Hit it NOW: F, any shot, or lightning (1).');
    await sleep(650);
    bar.hidden = pill.hidden = false;
    const parts = { bar: '[data-boss]', rank: '.cft-mayhem', headline: '.cft-hw b', card: '.cft-me', vitals: '[data-ring]', quest: '.cft-quest', map: '[data-mmwrap]', clock: '.cft-clock', keys: '.cft-keycard', toast: '.cft-toast.show', banner: '.cft-banner' }, r = {}, bad = [];
    for (const k in parts) { const e = $(parts[k]); if (e && real(e).width) r[k] = real(e); else if (k !== 'keys' || kc) bad.push('no ' + k); }
    const ks = Object.keys(r); ks.forEach((a, i) => ks.slice(i + 1).forEach(b => { const A = r[a], B = r[b]; if (['card on clock', 'vitals on map'].includes(a + ' on ' + b)) return;   /* by design since 2026-12-31: the clock is on the ticket, the bars are round the map */ if (A.left < B.right - 6 && B.left < A.right - 6 && A.top < B.bottom - 6 && B.top < A.bottom - 6) bad.push(a + ' on ' + b); }));
    for (const k of ks) if (!inside(r[k])) bad.push(k + ' cut off');
    ok(!bad.length, 'the MEGA bar, the rank, the headline, the key card, banner and toast have a place each ' + bad.join(', '));
    clearInterval(force); [bar.hidden, pill.hidden] = hid; if (kc) kc.close(); quiet();
  });

  // the full map: a real click (the driver's mouse) 14% right of and 11% above the middle drops a marker exactly there
  let spot = null;
  T.mapOpen = list(async ok => {
    quiet(); G.marks().list.length = 0; G.marks().nav = null;
    U.fullMap(); await sleep(250); const cv = $('[data-fm]'), r = real(cv), q = Math.min(devicePixelRatio, 2);
    ok(Math.abs(r.width - innerWidth) < 2 && Math.abs(cv.width - r.width * q) < 3, 'the full map covers the window and is sharp: ' + cv.width + ' pixels');
    ok([...document.querySelectorAll('.cft-fm-top, .cft-fm-btns, .cft-fm-tasks, .cft-fmap .cft-mbs button')].every(e => inside(real(e))), 'its title, buttons, list and letters are inside');
  });
  T.mapSpot = () => (spot = [Math.round(innerWidth * 0.64), Math.round(innerHeight * 0.39)]);
  T.mapCheck = list(async ok => {
    const cv = $('[data-fm]'), l = G.marks().list, q = l.length === 1 ? G.xz(l[0]) : null, P = W.player.pos;
    ok(!!q, 'a click on the map drops one marker (' + l.length + ')'); if (!q) return U.closeAll();
    // the marker's own colour is painted where the mouse was
    const k = cv.width / innerWidth, d = cv.getContext('2d').getImageData(Math.round((spot[0] - 14) * k), Math.round((spot[1] - 14) * k), Math.round(28 * k), Math.round(28 * k)).data;
    let pink = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] < 90 && d[i + 2] > 110 && d[i + 2] < 170) pink++;
    const dx = q.x - P.x, dz = q.z - P.z, wx = spot[0] - innerWidth / 2, wz = spot[1] - innerHeight / 2;
    ok(pink > 20 && Math.abs(dx / dz - wx / wz) < 0.05, 'and it lies where you clicked (' + Math.round(dx) + ' m, ' + Math.round(dz) + ' m)');
    G.marks().list.length = 0; G.marks().nav = null; U.closeAll();
  });

  T.sizes = list(async ok => {
    quiet(); const base = U.k, got = {};
    U.phone('settings'); await sleep(200);
    for (const id of ['s', 'l', 'xl', 'm']) { const b = $('[data-act="uisize"][data-id="' + id + '"]'); if (b) b.click(); await sleep(120); got[id] = U.k; if (s.settings.uiSize !== id) ok(false, id + ' is not saved'); }
    ok(got.s < base && got.l > base && got.xl > got.l && got.m === base, 'Interface size: Small x' + got.s + ', Normal x' + got.m + ', Large x' + got.l + ', Extra large x' + got.xl);
    ok($('[data-act="uisize"].on').dataset.id === 'm', 'the choice is marked'); U.closeAll();
    const F = window.CFT.fit;
    ok(F(1366, 768, 1) === 1 && F(1536, 730, 1) === 1 && F(390, 844, 1.3) === 1 && F(844, 390, 1.3) === 1 && F(3840, 2020, 1) > 2.4 && F(1920, 950, 1) > 1.1, 'laptops and phones stay at 1, big windows grow');
    ok(2 * F(1280, 650, 1, 2) > 1.3 * F(2560, 1300, 1, 1), 'zooming in with the browser still makes everything bigger');
  });
  // the 3D picture on 4K: starts under a limit, every pixel once the card keeps up, back again when it doesn't
  T.sharp = list(async ok => {
    G.setGfx({ preset: 'smooth', sw: {} }); const sm = W.perf().pixelRatio; G.setGfx({ preset: 'auto', sw: {} });
    const p0 = W.perf(); W.perfTest(1 / 100, 1500); const p1 = W.perf(); W.perfTest(1 / 30, 60); const p2 = W.perf();
    ok(p0.igpu || (p0.level === 0 && p0.pixelRatio > 0.7 && p0.pixelRatio < 0.95), 'Auto starts at x' + p0.pixelRatio.toFixed(2));
    ok(p0.igpu || p1.pixelRatio === 1, 'fast frames bring every pixel (x' + p1.pixelRatio.toFixed(2) + ')');
    ok(p0.igpu || (p2.level === 0 && p2.pixelRatio === p0.pixelRatio), 'slow ones take only that back: level ' + p2.level + ', x' + p2.pixelRatio.toFixed(2));
    ok(sm < p0.pixelRatio, 'Smooth draws fewer (x' + sm.toFixed(2) + ')');
    G.setGfx({ preset: 'gorgeous', sw: {} }); ok(W.perf().pixelRatio === 1, 'Gorgeous by hand draws them all');
  });
  return T;
})();
[]
