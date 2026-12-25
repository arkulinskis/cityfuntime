/* City Fun Time: the aim update (2026-11-19). The user: "remove block on the right mouse key. Instead the right mouse key
   creates a way to target something, like a sight. Then depending on what is in your 1 2 3 panel that is activated, the left
   click will do it (as you are holding the right button). Releasing the right button goes back to bonk... There need to be
   light guides when something is being announced: when a monster is nearby a little wave of rainbow energy emanates towards
   it on the floor (the arrow on the head is for missions)... Another weapon: spiderwebs. Loaded into the right-left click
   combo it shoots out and then pulls you in its direction. It needs to attach to a wall to work."
   - THE SIGHT: hold the right mouse button = the camera slides over your shoulder (cft-world updateCamera, W.aiming), a
     crosshair sits in the middle of the screen and you face where it points. Left click uses the chosen slot; let go of the
     right button = left click bonks again. Blocking moved to G / the 🛡️ button only.
   - THE SLOTS: 1 water, 2 lightning, 3 extinguisher (hold the left button), 4 web. Number keys (and a mouse click on the
     hotbar) only CHOOSE; a finger on a hotbar button chooses and uses it (touch has no sight: it aims where you face).
     Water and lightning aim at the exact crosshair point (cft-camp aimDir reads W.aimPoint), and so do ranged weapons (F).
   - THE WEB: a strand flies to the crosshair (or, without the sight, to the wall you face); on a building it sticks and
     reels you in (W.tether in cft-world updatePlayer); arriving = you cling to the wall (climb) or, near the top, flip up
     onto the roof; Space lets go with a hop. Anything but a wall = "NO WALL!" (the user's rule). A figment under the
     crosshair gets webbed instead (stuck for a moment). Free, short cooldown.
   - RAINBOW GUIDES: the first time a figment, a MEGA, a weird creature or an animal missing from your Dex comes near, a
     wave of rainbow chevrons runs along the ground from you to it (W.guide). Missions keep the gold arrow.
   - DEX HINTS: animals and creatures missing from your Dex wear a "📸 NEW" tag.
   - SLOT 5, THE SHOOTER (2026-11-21): the shooters you own sit on a belt (save.aim.gun = the chosen one); key 5 chooses the
     slot, the scroll wheel switches shooters while aiming (or while slot 5 is chosen), left click fires, holding keeps firing.
     The hand keeps its bonk weapon. Shooters also lie around town (D.TUNE.aim.gunDrops), spinning on an orange beam.

   - THREE SECTIONS (2026-12-18, the user: "3 sections that are scrollable: Elemental attacks, Distance weapons, Useful
     tools"): 1 = the elements (💧 🌩️ ❄️ 🔥 🪨 👻, one elemental token a use, cft-camp K.power), 2 = the shooter belt, 3 =
     the tools (🧯 extinguisher, 🕸️ web grapple; later the house gun and telekinesis). The key of the section you already
     have steps to its next thing; the scroll wheel walks the section while you aim (or for 2.5 s after choosing one, while
     the strip of its choices shows above the hotbar; the shooter section keeps the wheel as before). save.aim: {slot
     'elem' | 'gun' | 'tool', elem, tool}. A.slot() still answers the thing in use ('water', 'web', 'gun'...), and
     A.select takes a section or a thing (old names still work).

   - BOTH HANDS (2026-12-24, the user: "left mouse click is attack, middle is weapon select, right button is focus. When right
     is held: left mouse click is weapon, and (NEW) middle button is tool use"): while you focus, LEFT = the shooter
     (A.fire; without one: a bonk where you look) and MIDDLE (or R) = the element or tool you chose last (A.useOff, A.off()).
   - THE WHEEL (A.wheel(open), same day: "holding middle mouse should open up a menu and by dragging you can select ... two
     arrows, one on each side. On the right all weapons, on the left all elements and tools. If you want to switch both you
     have to hold drag, then hold and drag again"): hold MIDDLE (or R) without the focus: time slows, drag right or left,
     the nearest thing lights up, letting go takes it. One side per drag. Letting go in the middle changes nothing.
     The mouse goes to the wheel through W.lookHook while it is open.

   const A = CFTAim.attach(G, api)   by cft-game.js after G.wild (G.aim = A). api: {bump}
   A.on() · A.setAim(on) · A.select(slot) · A.fire(down) · A.tap(slot, down) (touch) · A.slot() · A.tick(dt, paused) · A.destroy()
   World: W.aiming, W.aimPoint {x, y, z, kind: 'foe' | 'wall' | 'ground' | 'sky'}, W.aimRay, W.rayCast, W.tether, W.onTetherEnd,
   W.guide, W.swing(reach, arc), W.showReach. Data: D.TUNE.aim. State: save.aim {slot, tips}. Counters: webs, webpulls,
   webroofs, webbed, guides. Tests: tools/live/aimtest.js (game_test.py --aim). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, F = G.fun, T = D.TUNE.aim;
  const save = () => G.save;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const P = () => W.player.pos;
  const SECTIONS = ['elem', 'gun', 'tool'];
  const ELEMS = D.ELEMENTS.map(e => e.id);
  const TOOLS = ['foam', 'web'];   // + 'house' and 'tk' when the house gun / telekinesis are yours (A.addTool)
  const NAMES = { water: '💧 Water', volt: '🌩️ Lightning', ice: '❄️ Ice', fire: '🔥 Fire', earth: '🪨 Earth', spirit: '👻 Spirit', foam: '🧯 Extinguisher', web: '🕸️ Web grapple', gun: '🎯 Shooter', house: '🏠 House gun', tk: '🌀 Telekinesis' };
  const nm = k => NAMES[k] || '❔ ' + k;   // a save can list a tool before its module has named it (launch crash 2026-12-18)
  const SEC_NAME = { elem: 'Elemental attacks', gun: 'Distance weapons', tool: 'Useful tools' };
  const secOf = k => SECTIONS.includes(k) ? k : ELEMS.includes(k) ? 'elem' : k === 'gun' ? 'gun' : 'tool';
  const A = {};
  let alive = true, aiming = false, foamDown = false, webCd = 0, strand = null, scanT = 0, guideCd = 0, aimHit = null;
  let gunDown = false, toolDown = null, gunCd = 0, wheelAcc = 0, wheelT = 0, cacheT = 0;
  const caches = [];
  const isShooter = w => !!(w && (w.ranged === 'proj' || w.ranged === 'shot'));
  const announced = new WeakSet(), tagged = new Set();
  const quiet = () => G.rt.busy || U.isOpen() || G.state() !== 'play';
  const onFoot = () => W.ride().mode === 'foot';
  const word = (t, tone, sub) => { if (G.hero) G.hero.word(t, tone, sub); };
  function st() {
    const s = save();
    if (!s.aim || typeof s.aim !== 'object') s.aim = {};
    // the sections (2026-12-18): an older save's slot ('water', 'web'...) becomes its section with that thing chosen
    if (!SECTIONS.includes(s.aim.slot)) { const old = s.aim.slot; s.aim.slot = old ? secOf(old) : 'elem'; if (ELEMS.includes(old)) s.aim.elem = old; else if (TOOLS.includes(old)) s.aim.tool = old; }
    if (!ELEMS.includes(s.aim.elem)) s.aim.elem = 'water';
    if (!Array.isArray(s.aim.tools)) s.aim.tools = [];
    if (!tools(s.aim).includes(s.aim.tool)) s.aim.tool = 'foam';
    if (s.aim.slot !== 'gun') s.aim.off = s.aim.slot;   // what the middle button uses: the element or tool chosen last
    else if (s.aim.off !== 'elem' && s.aim.off !== 'tool') s.aim.off = 'elem';
    if (!s.aim.tips || typeof s.aim.tips !== 'object') s.aim.tips = {};
    // the shooter belt (2026-11-21): shooters live in slot 5, the hand keeps the bonk weapon. Old saves: a shooter worn in
    // the weapon slot moves to the belt once, and the best bonk weapon you own goes back in your hand.
    if (!s.aim.belt) {
      s.aim.belt = 1;
      const held = D.ITEMS[s.equip && s.equip.weapon];
      if (held && isShooter(held.weapon)) {
        s.aim.gun = s.equip.weapon; delete s.equip.weapon;
        const melee = Object.keys(s.owned || {}).filter(id => s.owned[id] && D.ITEMS[id] && D.ITEMS[id].weapon && !isShooter(D.ITEMS[id].weapon) && D.ITEMS[id].weapon.ranged !== 'cone').sort((a, b) => D.ITEMS[b].p - D.ITEMS[a].p)[0];
        if (melee && !(G.rpg && G.rpg.weapon())) s.equip.weapon = melee;
      }
    }
    if (s.aim.gun && !(s.owned && s.owned[s.aim.gun] && D.ITEMS[s.aim.gun] && isShooter(D.ITEMS[s.aim.gun].weapon))) s.aim.gun = null;
    if (!s.aim.gun) { const b = belt(); s.aim.gun = b.length ? b[b.length - 1] : null; }
    return s.aim;
  }
  function tools(a) { return TOOLS.concat((a || st()).tools.filter(t => !TOOLS.includes(t))); }
  // every shooter you own, cheapest first (the order the scroll wheel walks)
  function belt() {
    const s = save();
    return Object.keys(s.owned || {}).filter(id => s.owned[id] && D.ITEMS[id] && D.ITEMS[id].type === 'gear' && isShooter(D.ITEMS[id].weapon)).sort((a, b) => D.ITEMS[a].p - D.ITEMS[b].p);
  }
  st();
  const tip = (k, text) => { const a = st(); if (a.tips[k]) return; a.tips[k] = 1; U.tip(text, () => { delete a.tips[k]; }); G.dirty(); };
  const shell = U.canvas.parentElement;
  const sight = shell.querySelector('[data-sight]'), sightLbl = shell.querySelector('[data-sightlbl]');

  // ------------------------------------------------------------------ slots + the sight
  A.on = () => aiming;
  const thing = a => a.slot === 'elem' ? a.elem : a.slot === 'tool' ? a.tool : 'gun';
  A.slot = () => thing(st());          // what left click uses: 'water' ... 'spirit', 'gun', 'foam', 'web' (+ 'house', 'tk')
  const offThing = a => a.off === 'tool' ? a.tool : a.elem;
  A.off = () => offThing(st());        // what the middle button uses while you focus: an element or a tool, never the shooter
  A.section = () => st().slot;         // 'elem' | 'gun' | 'tool'
  A.elem = () => st().elem;
  A.tool = () => st().tool;
  A.tools = () => tools();
  A.names = NAMES;
  // a new tool (the house gun, telekinesis: cft-house.js): into section 3
  A.addTool = function (k, name, chooseIt) {
    const a = st();
    if (name) NAMES[k] = name;
    if (!a.tools.includes(k)) a.tools.push(k);
    if (chooseIt) { a.slot = 'tool'; a.tool = k; markSlot(); showPick(); }
    G.dirty();
  };
  A.dropTool = function (k) { const a = st(); a.tools = a.tools.filter(t => t !== k); if (a.tool === k) { a.tool = 'foam'; markSlot(); } G.dirty(); };
  A.toolUse = {};   // k -> fn(down) for tools other modules add
  A.isShooter = isShooter;
  A.guns = () => belt();
  A.gun = () => st().gun;
  function gunWeapon() { const id = st().gun, it = D.ITEMS[id]; return it && isShooter(it.weapon) ? Object.assign({ e: it.e, n: it.n, id }, it.weapon) : null; }
  A.gunWeapon = gunWeapon;
  // choose a shooter for slot 5 (the wardrobe, the Chaos app, the wheel, a pickup)
  A.pickGun = function (id, quiet) {
    if (!D.ITEMS[id] || !isShooter(D.ITEMS[id].weapon) || !save().owned[id]) return false;
    const a = st(); a.gun = id; G.dirty(); syncGun(); if (pickEl && !pickEl.hidden && a.slot === 'gun') showPick();
    if (!quiet) { const it = D.ITEMS[id], w = it.weapon; U.feed(it.e, it.n + ' in slot 2 · ' + w.reach + ' m · ' + (w.ammo || 1) + ' ammo a shot'); const p = P(); if (!aiming) W.pop(p.x, p.y + 2.3, p.z, it.e + ' ' + it.n.toUpperCase(), '#ffb26b', 0.7); }   // (over the shoulder the word would fill the screen)
    return true;
  };
  // the scroll wheel / the section's key again: the next thing in the chosen section
  A.cycle = function (dir) {
    const a = st();
    if (a.slot !== 'gun') {
      const list = a.slot === 'elem' ? ELEMS : tools(a), i = list.indexOf(thing(a)), k = list[((i < 0 ? 0 : i + (dir > 0 ? 1 : -1)) % list.length + list.length) % list.length];
      A.useOff(false);
      if (a.slot === 'elem') a.elem = k; else a.tool = k;
      markSlot(); showPick(); G.dirty();
      const p = P(); if (!aiming) W.pop(p.x, p.y + 2.3, p.z, nm(k).toUpperCase(), a.slot === 'elem' ? '#b79cff' : '#9fdcff', 0.6);
      if (G.sfx && G.sfx.swing) G.sfx.swing();
      return true;
    }
    const b = belt();
    if (!b.length) { U.toast('🎯 No shooters yet: they lie around town (🎯 on the map) and toy, gift and hardware shops sell them.'); return false; }
    const i = b.indexOf(st().gun), j = ((i < 0 ? 0 : i + (dir > 0 ? 1 : -1)) % b.length + b.length) % b.length;
    A.pickGun(b[j]);
    showPick();
    if (G.sfx && G.sfx.swing) G.sfx.swing();
    return true;
  };
  // a new shooter (bought or found): onto the belt, chosen, with a tip the first time
  A.addGun = function (id, how) {
    const s = save(), it = D.ITEMS[id];
    if (!it || !isShooter(it.weapon)) return false;
    s.owned[id] = true;
    A.pickGun(id, true);
    tip('belt', '🎯 Shooters go in slot 2 (key 2). Hold the RIGHT mouse button to focus, LEFT click to fire (hold it to keep firing). Hold the MIDDLE button and drag right to switch.');
    const n = belt().length;
    U.feed(it.e, (how === 'found' ? 'Found: ' : 'Got: ') + it.n + ' (slot 2 · ' + n + ' shooter' + (n === 1 ? '' : 's') + ')');
    G.dirty();
    return true;
  };
  function markSlot() {
    const a = st();
    for (const b of shell.querySelectorAll('[data-pw]')) { b.classList.toggle('sel', b.dataset.pw === a.slot); b.classList.toggle('mid', b.dataset.pw === a.off); }
    const ei = shell.querySelector('[data-pwicon="elem"]'), ti = shell.querySelector('[data-pwicon="tool"]');
    const ic = k => NAMES[k] ? NAMES[k].split(' ')[0] : '❔';
    if (ei && ei.textContent !== ic(a.elem)) ei.textContent = ic(a.elem);
    if (ti && ti.textContent !== ic(a.tool)) ti.textContent = ic(a.tool);
  }
  // the strip of a section's choices above the hotbar: shows for a moment after choosing or scrolling; click / tap a choice
  const pickEl = shell.querySelector('[data-hbpick]');
  let pickT = 0;
  function showPick() {
    if (!pickEl) return;
    const a = st(), list = a.slot === 'elem' ? ELEMS : a.slot === 'tool' ? tools(a) : belt(), cur = a.slot === 'gun' ? a.gun : thing(a);
    const label = k => a.slot === 'gun' ? (D.ITEMS[k] ? D.ITEMS[k].e + ' ' + D.ITEMS[k].n : k) : nm(k);
    pickEl.innerHTML = '<b>' + SEC_NAME[a.slot] + '</b>' + (list.length ? list.map(k => '<button type="button" data-pick="' + k + '" class="' + (k === cur ? 'on' : '') + '" title="' + label(k) + '">' + label(k).split(' ')[0] + '<small>' + label(k).slice(label(k).indexOf(' ') + 1) + '</small>' + (a.slot === 'gun' ? D.pathIcon(D.pathOf(D.ITEMS[k].weapon), true) : '') + '</button>').join('') : '<small>none yet</small>');
    pickEl.hidden = false; pickT = 2.5;
  }
  if (pickEl) pickEl.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const k = b.dataset.pick, a = st();
    if (a.slot === 'gun') A.pickGun(k); else { if (a.slot === 'elem') a.elem = k; else a.tool = k; markSlot(); G.dirty(); }
    showPick(); api.bump('wheelpicks');
  });
  A.select = function (k, quietly) {   // quietly: the game chose it, not you: no strip, no feed line
    if (!SECTIONS.includes(k) && !NAMES[k]) return;
    const a = st(), sec = secOf(k), again = SECTIONS.includes(k) && a.slot === k && pickT > 0;
    if (sec !== a.slot || !SECTIONS.includes(k)) A.useOff(false);
    if (again) { A.cycle(1); return; }   // the section's key again: its next thing
    a.slot = sec;
    if (!SECTIONS.includes(k)) { if (sec === 'elem') a.elem = k; else if (sec === 'tool') { if (!tools(a).includes(k)) return; a.tool = k; } }
    markSlot(); if (!quietly) showPick(); G.dirty();
    const now = thing(a);
    if (quietly) { /* nothing to say */ }
    else if (now === 'gun') { const gw = gunWeapon(); U.feed(gw ? gw.e : '🎯', gw ? gw.n + ' ready: hold the right mouse button, left click fires' : 'No shooter yet: find one around town (🎯 on the map)'); }
    else U.feed(nm(now).split(' ')[0], nm(now).slice(nm(now).indexOf(' ') + 1) + ' ready: hold the right mouse button, middle click (or R) uses it');
    syncGun();
    tip('sections', '🎯 Three sections: 1 elements, 2 distance weapons, 3 tools. Quicker: hold the MIDDLE mouse button (or R) and drag right for weapons, left for elements and tools. Hold RIGHT to focus: LEFT click fires, MIDDLE click uses the element or tool.');
  };
  A.setAim = function (on) {
    on = !!on && alive && !quiet() && onFoot() && !F.dying;
    if (on === aiming) return;
    if (on && wheel) A.wheel(false, true);
    aiming = on; W.aiming = on;
    if (!on) { A.fire(false); A.useOff(false); W.aimPoint = null; aimHit = null; cutWeb(); }   // letting go of the right button cuts the web (2026-11-19)
    sight.hidden = !on; shell.classList.toggle('cft-aiming', on);
    syncGun();
    if (on) { aimTick(); tip('aim', '🎯 Focus! LEFT click = your shooter, MIDDLE click (or R) = ' + nm(A.off()) + '. Let go of the right button to bonk again.'); }
  };
  A.fire = function (down) {
    if (!down) { gunDown = false; return false; }
    if (!aiming) return false;
    aimTick();
    if (!gunWeapon()) return G.attack(W.cam.yaw);   // no shooter yet: bonk where you look
    api.bump('aimshots');
    return use('gun');
  };
  // the middle button while you focus: the element or tool (hold it for the extinguisher and telekinesis)
  A.useOff = function (down) {
    if (!down) {
      if (toolDown) { const t = toolDown; toolDown = null; if (A.toolUse[t]) A.toolUse[t](false); }
      if (foamDown) { foamDown = false; if (G.camp) G.camp.power('foam', false); }
      return false;
    }
    if (!aiming) return false;
    aimTick(); api.bump('tooluses');
    return use(A.off());
  };
  A.tap = function (k, down) {   // touch: the hotbar button chooses AND uses it
    if (!down) { A.fire(false); A.useOff(false); return false; }
    const a = st(), sec = secOf(k);
    if (a.slot !== sec) { a.slot = sec; markSlot(); G.dirty(); }
    if (!SECTIONS.includes(k)) { if (sec === 'elem') a.elem = k; else if (sec === 'tool' && tools(a).includes(k)) a.tool = k; markSlot(); }
    showPick(); api.bump(sec === 'gun' ? 'aimshots' : 'tooluses');
    return use(A.slot());
  };
  function use(k) {
    if (A.toolUse[k]) { toolDown = k; return A.toolUse[k](true); }
    if (k === 'web') return shootWeb();
    if (k === 'gun') { gunDown = true; return fireGun(); }
    if (!G.camp) return false;
    if (k === 'foam') { foamDown = !!G.camp.power('foam', true); return foamDown; }
    return G.camp.power(k, true);
  }
  // Where the crosshair points: a figment under it (within reach of the ray), else the first wall or ground, else the sky
  function aimTick() {
    const r = W.aimRay;
    if (!r) return;
    const from = Math.max(0.5, r.from + 0.4), maxD = T.range + from;
    let foe = null, ft = Infinity;
    const scan = (list, yOf, rad) => {
      for (const m of list) {
        if (m.dead) continue;
        const y = yOf(m), dx = m.x - r.ox, dy = y - r.oy, dz = m.z - r.oz, t = dx * r.dx + dy * r.dy + dz * r.dz;
        if (t < from || t > maxD || t > ft) continue;
        const ex = dx - r.dx * t, ey = dy - r.dy * t, ez = dz - r.dz * t;
        if (Math.hypot(ex, ey, ez) < rad(m)) { ft = t; foe = { x: m.x, y, z: m.z, m }; }
      }
    };
    scan(F.monsters, m => m.obj.position.y + (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1) * 0.55, m => m.r + 0.5);
    if (G.camp) scan(G.camp.megas || [], m => W.groundAt(m.x, m.z) + m.h * 0.5, m => m.r + 1.5);
    const h = W.rayCast(r.ox, r.oy, r.oz, r.dx, r.dy, r.dz, Math.min(maxD, ft), from);
    aimHit = h;
    if (foe) W.aimPoint = { x: foe.x, y: foe.y, z: foe.z, kind: 'foe', m: foe.m };
    else if (h) W.aimPoint = { x: h.x, y: h.y, z: h.z, kind: h.kind };
    else { const t = Math.min(maxD, 45); W.aimPoint = { x: r.ox + r.dx * t, y: r.oy + r.dy * t, z: r.oz + r.dz * t, kind: 'sky' }; }
    // the crosshair: red on a figment, green on a wall the web can reach, grey otherwise
    const k = A.off(), gw = gunWeapon(), ap = W.aimPoint, p = P(), d = Math.hypot(ap.x - p.x, ap.y - p.y - 1.4, ap.z - p.z);
    const webOk = k === 'web' && ap.kind === 'wall' && d <= T.webRange;
    const cls = 'cft-sight ' + (ap.kind === 'foe' ? 'foe' : webOk ? 'wall' : k === 'web' ? 'miss' : '') + ' s-' + k;
    if (sight.className !== cls) sight.className = cls;
    const lbl = (gw ? gw.e : '👊') + (ap.kind === 'foe' ? ' ' + Math.round(d) + ' m' : gw ? ' ' + D.PATHS[D.pathOf(gw)].n : '') + '  ' + (NAMES[k] || '❔').split(' ')[0] + ' ' + (k === 'web' ? (ap.kind === 'foe' && d <= T.webRange ? 'web it!' : webOk ? Math.round(d) + ' m' : ap.kind === 'wall' ? 'too far' : 'no wall') : '');
    if (sightLbl.textContent !== lbl) sightLbl.textContent = lbl;
  }

  // ------------------------------------------------------------------ slot 5: the shooter (2026-11-21, the user: "add the distance
  // shooter there, selectable like the short range weapon slot; the scroll wheel changes that distance weapon; distance weapons
  // varied in the world"). Fires the chosen shooter from your belt (cft-fun F.shoot: ammo, damage growth, real projectiles);
  // holding the left button keeps firing at the shooter's own rate. The model shows in your hand while you aim with it.
  function fireGun() {
    if (gunCd > 0 || F.dying || quiet()) return false;
    if (!onFoot()) { U.toast('🎯 Hop off your ride first (V).'); gunCd = 0.5; return false; }
    const w = gunWeapon();
    if (!w) { U.toast('🎯 No shooter yet. Shooters lie around town (🎯 on the map), and toy, gift and hardware shops sell them.'); gunCd = 0.8; gunDown = false; return false; }
    gunCd = w.ranged === 'shot' ? 0.32 : (w.rate || 0.5);
    const ok = F.shoot(w);
    if (!ok) gunDown = false;   // out of ammo: stop the auto-fire (the *click* already showed)
    return ok;
  }
  A.fireGun = fireGun;
  let handOn = null;
  function syncGun() {
    const want = aiming ? (gunWeapon() || {}).mesh || null : null;
    if (want !== handOn) { handOn = want; F.handOverride = want; }
  }
  function gunHud() {
    const b = shell.querySelector('[data-pw="gun"]');
    if (!b) return;
    const w = gunWeapon(), ic = b.querySelector('[data-gunicon]'), n = b.querySelector('[data-pwn="gun"]');
    const icon = w ? w.e : '🎯';
    if (ic && ic.textContent !== icon) ic.textContent = icon;
    const c = G.camp && G.camp.charges ? G.camp.charges() : null, inf = !!(G.camp && G.camp.inIntro && G.camp.inIntro());
    const t = !w ? '' : inf ? '∞' : c ? String(c.ammo) : '';
    if (n && n.textContent !== t) n.textContent = t;
    if (n) n.classList.toggle('low', !!(w && c && !inf && c.ammo <= 5));
    const pk = w ? D.pathOf(w) : ''; if (b.dataset.path !== pk) { b.dataset.path = pk; const o = b.querySelector('.cft-path'); if (o) o.remove(); b.insertAdjacentHTML('beforeend', D.pathIcon(pk)); }
    b.classList.toggle('empty', !w);
    const ttl = w ? 'Distance weapons (2): ' + w.n + ' (' + D.PATHS[pk].n.toLowerCase() + ': ' + D.PATHS[pk].d + ')' + ' · scroll the wheel while aiming to switch (' + belt().length + ' owned)' : 'Distance weapons (2): none yet. Find one around town (🎯 on the map)';
    if (b.title !== ttl) b.title = ttl;
  }
  // section 3's count: the extinguisher's foam, the web is free, other tools say their own (A.toolCount[k]())
  A.toolCount = {};
  function toolHud() {
    const n = shell.querySelector('[data-pwn="tool"]'), b = shell.querySelector('[data-pw="tool"]'), k = st().tool;
    if (!n || !b) return;
    const c = G.camp && G.camp.charges ? G.camp.charges() : null, inf = !!(G.camp && G.camp.inIntro && G.camp.inIntro());
    const t = A.toolCount[k] ? A.toolCount[k]() : k === 'foam' ? (inf ? '∞' : c ? Math.round(c.foam) + '%' : '') : '∞';
    if (n.textContent !== t) n.textContent = t;
    b.classList.toggle('empty', k === 'foam' && !inf && !!c && !(c.foam > 0));
    const ttl = 'Useful tools (3): ' + nm(k) + ' · press 3 again or scroll while aiming to switch (' + tools().map(x => nm(x).split(' ')[0]).join(' ') + ')';
    if (b.title !== ttl) b.title = ttl;
  }
  // the scroll wheel switches shooters while you aim (or while slot 5 is chosen); otherwise it zooms the camera (Ctrl + wheel always zooms)
  W.onWheel = function (dy, e) {
    if (!alive || (e && e.ctrlKey) || quiet() || !onFoot()) return false;
    const a = st();
    if (!(aiming || a.slot === 'gun' || pickT > 0)) return false;
    if (a.slot === 'gun' && !belt().length) return false;
    const now = performance.now();
    if (now - wheelT > 250) wheelAcc = 0;
    wheelT = now; wheelAcc += dy;
    if (Math.abs(wheelAcc) >= 60) { A.cycle(wheelAcc > 0 ? 1 : -1); wheelAcc = 0; }
    return true;
  };

  // ------------------------------------------------------------------ the wheel (see THE WHEEL above)
  const wheelEl = document.createElement('div');
  wheelEl.className = 'cft-wheel'; wheelEl.hidden = true;
  shell.appendChild(wheelEl);
  let wheel = null;   // {x, y: the dragged point, side: '' | 'L' | 'R', items, on}
  const RINGS = [118, 176, 234, 292], GAP = 50;
  function wheelItems() {
    const a = st(), L = [], R = [];
    for (const k of tools(a)) L.push({ kind: 'tool', id: k, e: nm(k).split(' ')[0], n: nm(k).slice(nm(k).indexOf(' ') + 1), sub: 'tool', on: a.off === 'tool' && a.tool === k, g: 0 });
    for (const k of ELEMS) L.push({ kind: 'elem', id: k, e: nm(k).split(' ')[0], n: nm(k).slice(nm(k).indexOf(' ') + 1), sub: 'element · 1 🔮', on: a.off === 'elem' && a.elem === k, g: 1 });
    const hand = G.slotOptions('weapon'), dmg = o => (o.it.weapon ? o.it.weapon.dmg : o.it.dmg) || 0;
    R.push({ kind: 'fist', id: '', e: '👊', n: 'Bare hands', sub: 'close', on: !hand.some(o => o.on), g: 0 });
    for (const o of hand.slice().sort((x, y) => (y.on ? 1 : 0) - (x.on ? 1 : 0) || dmg(y) - dmg(x)).slice(0, 11)) R.push({ kind: o.src, id: o.id, e: o.e, n: o.n, sub: 'close · hits ' + Math.round(dmg(o) * 10) / 10, on: !!o.on, g: 0 });
    const PK = Object.keys(D.PATHS), pk = id => PK.indexOf(D.pathOf(D.ITEMS[id].weapon));   // the shooters stand together by how they fly
    for (const id of belt().sort((x, y) => pk(x) - pk(y))) { const it = D.ITEMS[id], w = it.weapon, path = D.pathOf(w); R.push({ kind: 'gun', id, e: it.e, n: it.n, path, sub: D.PATHS[path].n + ' · ' + w.reach + ' m' + (w.splash ? ' · splash ' + w.splash + ' m' : ''), on: a.gun === id, g: 1 }); }
    const k = Math.min(1, shell.clientHeight / 700, shell.clientWidth / 760);
    const place = (list, dir) => {
      let ring = 0;
      for (const g of [0, 1]) {
        let left = list.filter(i => i.g === g);
        while (left.length) {
          const r = RINGS[Math.min(ring, 3)] + Math.max(0, ring - 3) * 58, cap = Math.max(1, Math.floor(r * 2.44 / GAP) + 1), row = left.slice(0, cap), at = []; let c = 0; row.forEach((it, i) => { if (i) c += it.path && it.path !== row[i - 1].path ? 1.35 : 1; at.push(c); }); const step = Math.min(GAP * 1.25 / r, 2.6 / Math.max(1, c));   // a little air between the kinds
          left = left.slice(cap); ring++;
          row.forEach((it, i) => { const an = (at[i] - c / 2) * step; it.x = dir * Math.cos(an) * r * k; it.y = Math.sin(an) * r * k; it.side = dir < 0 ? 'L' : 'R'; });
        }
      }
    };
    place(L, -1); place(R, 1);
    return L.concat(R);
  }
  A.wheel = function (open, cancel) {
    if (open) {
      if (wheel || aiming || quiet() || !onFoot() || F.dying || !alive) return false;
      wheel = { x: 0, y: 0, side: '', items: wheelItems(), on: null };
      const arrow = '<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M2 14h34V3l26 17-26 17V26H2z"/></svg>', esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      wheelEl.innerHTML = '<div class="cft-wh-arrow l">' + arrow + '<b>Elements + tools</b></div><div class="cft-wh-arrow r">' + arrow + '<b>Weapons</b></div>' +
        wheel.items.map((it, i) => '<span class="cft-wh-i ' + it.side + (it.on ? ' cur' : '') + '" data-i="' + i + '" style="left:calc(50% + ' + it.x.toFixed(1) + 'px);top:calc(50% + ' + it.y.toFixed(1) + 'px)">' + esc(it.e) + D.pathIcon(it.path) + '</span>').join('') +
        '<i class="cft-wh-dot"></i><div class="cft-wh-name"><b>Drag left or right</b><small>let go to take it</small></div>';
      wheelEl.dataset.side = ''; wheelEl.hidden = false; shell.classList.add('cft-wheeling');
      W.lookHook = (dx, dy) => { wheelDrag(dx, dy); return true; };
      wheelTick();
      return true;
    }
    if (!wheel) return false;
    const it = cancel ? null : wheel.on;
    wheel = null; W.lookHook = null; wheelEl.hidden = true; shell.classList.remove('cft-wheeling');
    if (G.rt.slowK === WHEEL_K) G.rt.slowmo = 0;
    if (it) take(it);
    return !!it;
  };
  A.wheeling = () => !!wheel;
  const WHEEL_K = 0.2;
  function wheelTick() {
    if (!wheel) return;
    if (quiet() || !onFoot() || F.dying) { A.wheel(false, true); return; }
    if (!(G.wild && G.wild.flurryOn && G.wild.flurryOn())) { G.rt.slowmo = Math.max(G.rt.slowmo || 0, 0.15); G.rt.slowK = WHEEL_K; }   // time slows while you choose
  }
  function wheelDrag(dx, dy) {
    const w = wheel, max = 330;
    w.x += dx; w.y += dy;
    const l = Math.hypot(w.x, w.y); if (l > max) { w.x *= max / l; w.y *= max / l; }
    const side = w.x > 34 ? 'R' : w.x < -34 ? 'L' : '';
    let best = null, bd = Infinity;
    if (side) for (const it of w.items) if (it.side === side) { const d = Math.hypot(it.x - w.x, it.y - w.y); if (d < bd) { bd = d; best = it; } }
    wheelEl.querySelector('.cft-wh-dot').style.transform = 'translate(' + w.x.toFixed(0) + 'px,' + w.y.toFixed(0) + 'px)';
    if (best === w.on && side === w.side) return;
    w.on = best; w.side = side; wheelEl.dataset.side = side;
    const i = w.items.indexOf(best);
    for (const el of wheelEl.querySelectorAll('.cft-wh-i')) el.classList.toggle('on', +el.dataset.i === i);
    const nEl = wheelEl.querySelector('.cft-wh-name');
    nEl.firstChild.textContent = best ? best.n : 'Drag left or right'; nEl.lastChild.innerHTML = best ? D.pathIcon(best.path) + String(best.sub).replace(/</g, '&lt;') : 'let go to take it';
    if (best && G.sfx && G.sfx.tick) G.sfx.tick();
  }
  function take(it) {
    const a = st(), p = P();
    if (it.kind === 'elem' || it.kind === 'tool') { a.slot = it.kind; a[it.kind] = it.id; st(); }
    else if (it.kind === 'gun') { a.slot = 'gun'; A.pickGun(it.id, true); }
    else if (it.kind === 'fist') G.takeOff('weapon');
    else if (it.kind === 'loot') G.rpg.equip(it.id);
    else G.wearShop(it.id);
    markSlot(); syncGun(); G.dirty(); api.bump('wheelpicks');
    W.pop(p.x, p.y + 2.3, p.z, it.e + ' ' + it.n.toUpperCase(), it.side === 'L' ? '#9fdcff' : '#ffb26b', 0.7);
    if (G.sfx && G.sfx.pick) G.sfx.pick();
    tip('wheel', it.side === 'L' ? '🎡 Hold RIGHT to focus, then MIDDLE click (or R) uses ' + it.n + '.' : it.kind === 'gun' ? '🎡 Hold RIGHT to focus, then LEFT click fires it.' : '🎡 In your hand: LEFT click swings it.');
  }
  A.wheelTest = { drag: (x, y) => { if (wheel) wheelDrag(x, y); }, items: () => (wheel ? wheel.items : []), on: () => wheel && wheel.on };

  // ------------------------------------------------------------------ the path of the next shot (2026-12-24, see D.PATHS)
  // While you focus: a straight shot is a thin glowing line to where it hits, a lob a trail of dots marching to a ring as
  // wide as its splash, a spread a fan of lines, a boomerang the loop it flies. The path itself is the real one
  // (G.chaos.aimPath, 20 times a second); five pooled meshes, nothing made while you play.
  const PATH = (() => {
    const mat = o => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }, o));
    const g = new THREE.Group(), DOTS = 46, LINES = 20;
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat({ opacity: 0.95 }), DOTS), lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 0.35, 1, 6, 1, true).translate(0, 0.5, 0), mat({ opacity: 0.55 }), LINES);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), mat({ opacity: 0.95, side: THREE.DoubleSide, depthTest: false })), disc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40), mat({ opacity: 0.16, side: THREE.DoubleSide, depthTest: false })), mark = new THREE.Mesh(new THREE.RingGeometry(0.62, 1, 24), mat({ opacity: 0.95, side: THREE.DoubleSide, depthTest: false }));
    ring.add(disc); g.add(dots, lines, ring, mark); g.visible = false;
    for (const m of [dots, lines, ring, disc, mark]) { m.frustumCulled = false; m.renderOrder = 6; }
    W.scene.add(g);
    return { g, dots, lines, ring, disc, mark, DOTS, LINES, t: 0, path: null };
  })();
  const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _ps = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function pathTick(dt) {
    const w = aiming && !quiet() && G.chaos && G.chaos.aimPath ? gunWeapon() : null;
    if (!w || !W.aimPoint) { PATH.g.visible = false; PATH.path = null; PATH.t = 0; return; }
    PATH.t -= dt;
    if (PATH.t <= 0) { PATH.t = 0.05; PATH.path = w.ranged === 'shot' ? bubblePath(w) : G.chaos.aimPath(w); PATH.path.r = w.splash || 0; }
    const q = PATH.path, tt = performance.now() / 1000, dotted = q.kind === 'lobbed' || q.kind === 'returns', col = D.PATHS[q.kind].c;
    PATH.g.visible = true;
    for (const m of [PATH.dots, PATH.lines, PATH.ring, PATH.disc, PATH.mark]) m.material.color.set(col);
    PATH.dots.visible = dotted; PATH.lines.visible = !dotted;
    const main = q.lines[q.lines.length >> 1], hit = main && main.hit;
    if (dotted) { // evenly spaced along the path, marching the way it flies
      const pts = main.pts, L = [0]; for (let i = 3; i < pts.length; i += 3) L.push(L[L.length - 1] + Math.hypot(pts[i] - pts[i - 3], pts[i + 1] - pts[i - 2], pts[i + 2] - pts[i - 1]));
      const all = L[L.length - 1], gap = Math.max(0.42, all / (PATH.DOTS - 1)), ph = (tt * 3.2) % gap; let n = 0, i = 1;
      for (let d = ph + 0.35; d < all && n < PATH.DOTS; d += gap) {
        while (i < L.length - 1 && L[i] < d) i++;
        const k = Math.min(1, Math.max(0, (d - L[i - 1]) / Math.max(1e-5, L[i] - L[i - 1]))), a = (i - 1) * 3, r = (0.028 + 0.03 * d / all) * Math.min(1, d / 1.2);
        _pm.makeScale(r, r, r).setPosition(pts[a] + (pts[a + 3] - pts[a]) * k, pts[a + 1] + (pts[a + 4] - pts[a + 1]) * k, pts[a + 2] + (pts[a + 5] - pts[a + 2]) * k);
        PATH.dots.setMatrixAt(n++, _pm);
      }
      PATH.dots.count = n; PATH.dots.instanceMatrix.needsUpdate = true;
    } else {
      let n = 0; const per = Math.max(1, Math.floor(PATH.LINES / q.lines.length)), segs = Math.min(3, per);
      for (const l of q.lines) { const m = l.pts.length / 3 - 1; if (m < 1) continue;
        for (let s = 0; s < segs && n < PATH.LINES; s++) {
          const a = Math.round(m * s / segs) * 3, b = Math.round(m * (s + 1) / segs) * 3; if (a === b) continue;
          _pa.set(l.pts[a], l.pts[a + 1], l.pts[a + 2]); _pb.set(l.pts[b], l.pts[b + 1], l.pts[b + 2]).sub(_pa); const len = _pb.length(), r = (q.kind === 'spread' ? 0.017 : 0.028) + 0.005 * Math.sin(tt * 9);
          _pq.setFromUnitVectors(UP, _pb.divideScalar(len || 1)); PATH.lines.setMatrixAt(n++, _pm.compose(_pa, _pq, _ps.set(r, len, r)));
        } }
      PATH.lines.count = n; PATH.lines.instanceMatrix.needsUpdate = true;
    }
    // where it lands: the splash circle on the ground, or a small ring facing you
    const flat = !!hit && q.kind === 'lobbed' && hit.kind !== 'wall', small = !!hit && !flat;
    PATH.ring.visible = flat; PATH.mark.visible = small;
    if (flat) { const r = Math.max(0.55, q.r) * (1 + 0.03 * Math.sin(tt * 7)); PATH.ring.position.set(hit.x, W.standAt(hit.x, hit.z) + 0.07, hit.z); PATH.ring.rotation.set(-Math.PI / 2, 0, 0); PATH.ring.scale.setScalar(r); }
    if (small) { const c = W.camera.position, r = 0.012 * Math.hypot(c.x - hit.x, c.y - hit.y, c.z - hit.z) * (1.1 + 0.2 * Math.sin(tt * 9)); PATH.mark.position.set(hit.x, hit.y, hit.z); PATH.mark.quaternion.copy(W.camera.quaternion); PATH.mark.scale.setScalar(Math.max(0.09, r)); }
  }
  function bubblePath(w) { // cft-fun F.shoot's straight bubbles
    const p = P(), ap = W.aimPoint, y0 = p.y + W.charH(1.3), dx = ap.x - p.x, dz = ap.z - p.z, dd = Math.hypot(dx, dz) || 1, k = Math.min(1, w.reach / Math.hypot(dx, ap.y - y0, dz));
    return { kind: 'straight', lines: [{ pts: [p.x + dx / dd * 0.8, y0, p.z + dz / dd * 0.8, p.x + dx * k, y0 + (ap.y - y0) * k, p.z + dz * k], hit: k >= 1 && ap.kind !== 'sky' ? { x: ap.x, y: ap.y, z: ap.z, kind: ap.kind } : null }] };
  }
  A.pathTest = () => (PATH.g.visible && PATH.path ? { kind: PATH.path.kind, lines: PATH.path.lines, ring: PATH.ring.visible, ringR: PATH.ring.scale.x, dots: PATH.dots.visible ? PATH.dots.count : 0, drawn: PATH.lines.visible ? PATH.lines.count : 0 } : null);

  // shooters lying around town: a floating model of the real thing on a glowing ring, a beam you can see from afar
  function pickGunKind() {
    const L = G.level(), s = save(), list = Object.keys(D.ITEMS).filter(id => { const it = D.ITEMS[id]; return it.type === 'gear' && isShooter(it.weapon) && (s.owned[id] || !(it.req && it.req.lvl > L)); });   // the shops' ladder (D.ARSENAL) counts here too
    if (!list.length) return null;
    let tot = 0; const w = list.map(id => { const v = (s.owned[id] ? 1 : 3) / Math.sqrt(Math.max(10, D.ITEMS[id].p)); tot += v; return v; });
    let r = Math.random() * tot;
    for (let i = 0; i < list.length; i++) { if (r < w[i]) return list[i]; r -= w[i]; }
    return list[0];
  }
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffc21f, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beamGeo = new THREE.CylinderGeometry(0.18, 0.18, 26, 8, 1, true).translate(0, 13, 0), ringGeo = new THREE.RingGeometry(0.75, 0.95, 28).rotateX(-Math.PI / 2);
  function spawnCache(id, x, z) {
    const it = D.ITEMS[id], g = new THREE.Group(), y = W.standAt(x, z);
    const model = W.propMesh(it.weapon.mesh); model.scale.setScalar(1.7); model.rotation.z = 0.5;
    const spin = new THREE.Group(); spin.add(model); spin.position.y = 1.1; g.add(spin);
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.y = 0.08; g.add(ring);
    const beam = new THREE.Mesh(beamGeo, beamMat); g.add(beam);
    const tag = W.label(it.e + ' ' + it.n, { size: 28, height: 0.4, bg: 'rgba(255,138,61,.95)', fg: '#ffffff', border: '#1f1a3d' }); tag.position.y = 2.25; g.add(tag);
    g.position.set(x, y, z); W.scene.add(g);
    const c = { id, x, z, y, g, spin, t: Math.random() * 6 };
    caches.push(c);
    return c;
  }
  function dropCache(c) { const i = caches.indexOf(c); if (i >= 0) caches.splice(i, 1); W.scene.remove(c.g); }
  function takeCache(c) {
    const s = save(), it = D.ITEMS[c.id], p = P();
    dropCache(c);
    W.burst(c.x, c.y + 1.2, c.z, it.e, 6, { spread: 2, up: 3, size: 0.5 });
    if (G.sfx && G.sfx.pick) G.sfx.pick();
    api.bump('gunfinds');
    if (G.camp && G.camp.addAmmo) G.camp.addAmmo(T.gunAmmo);
    if (!s.owned[c.id]) {
      A.addGun(c.id, 'found');
      U.banner(it.e + ' New shooter: ' + it.n + '!', 'It went in slot 2. Hold the right mouse button to focus, left click to fire. Hold the middle button and drag right to switch.', 'done');
      W.pop(p.x, p.y + 2.5, p.z, 'NEW SHOOTER!', '#ff8a3d', 1.1);
    } else {
      U.feed(it.e, 'Another ' + it.n + ': +' + T.gunAmmo + ' ammo');
      W.pop(p.x, p.y + 2.4, p.z, '+' + T.gunAmmo + ' AMMO', '#ffb26b', 0.8);
    }
    G.dirty();
  }
  function cacheTick(dt) {
    const p = P(), tt = G.rt.t;
    for (const c of caches.slice()) {
      c.spin.rotation.y = tt * 1.8 + c.t; c.spin.position.y = 1.1 + Math.sin(tt * 2.4 + c.t) * 0.15;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d > 650) { dropCache(c); continue; }
      if (d < 1.9 && p.y - c.y < 2.6 && p.y - c.y > -1.5 && !F.dying) takeCache(c);
    }
    cacheT -= dt;
    if (cacheT > 0) return;
    cacheT = 1.5;
    if (!G.storyOn || !G.storyOn() || (window.CFT_TEST && window.CFT_TEST.calm && !window.CFT_TEST.guns)) return;
    if (caches.length < T.gunDrops) {
      const id = pickGunKind();
      const sp = id && W.randomWalkSpot(p.x, p.z, T.gunDropMin, T.gunDropMax, (x, z) => caches.every(c => Math.hypot(c.x - x, c.z - z) > 70));
      if (sp) spawnCache(id, sp.x, sp.z);
    }
  }
  A.caches = caches;
  A.spawnCache = (id, x, z) => spawnCache(id, x, z);
  A.markers = function (out) { for (const c of caches) out.push({ x: c.x, z: c.z, color: '#ff8a3d', r: 4, emoji: D.ITEMS[c.id].e, ring: '#1f1a3d' }); };

  // ------------------------------------------------------------------ the web
  const strandMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
  const strandGeo = new THREE.BoxGeometry(1, 1, 1);
  function handPos() {
    const p = P(), f = W.player.face, rx = Math.cos(f), rz = -Math.sin(f), fx = -Math.sin(f), fz = -Math.cos(f);
    return { x: p.x + rx * 0.32 + fx * 0.35, y: p.y + (W.tether ? 2.0 : 1.45), z: p.z + rz * 0.32 + fz * 0.35 };
  }
  // Cut: the strand vanishes and the pull stops; you keep your speed and fall (or keep clinging if you already arrived)
  function cutWeb() {
    if (!strand) return;
    const pulling = strand.tether && W.tether === strand.tether;
    if (pulling || !strand.stuck) { if (pulling) W.tether = null; const p = P(); W.pop(p.x, p.y + 2.2, p.z, 'SNIP!', '#ffffff', 0.7); }
    dropStrand();
  }
  A.cutWeb = cutWeb;
  function dropStrand() {
    if (!strand) return;
    W.scene.remove(strand.line); W.scene.remove(strand.end); if (strand.end.material) strand.end.material.dispose();
    strand = null;
  }
  // Without the sight (touch, or F-less tests): the wall you face, a few angles up
  function wallAhead() {
    const p = P(), f = W.player.face, fx = -Math.sin(f), fz = -Math.cos(f);
    for (const up of [0.35, 0.65, 0.15, 0.95]) {
      const c = Math.cos(up), dy = Math.sin(up);
      const h = W.rayCast(p.x, p.y + W.charH(1.5), p.z, fx * c, dy, fz * c, T.webRange, 0.3);
      if (h && h.kind === 'wall') return h;
    }
    return null;
  }
  function shootWeb() {
    if (webCd > 0 || F.dying || quiet()) return false;
    if (!onFoot()) { U.toast('🕸️ Hop off your ride first (V).'); webCd = 0.5; return false; }
    const p = P(), hp = handPos();
    let target = null, kind = 'miss';
    if (aiming && W.aimPoint) {
      const ap = W.aimPoint, d = Math.hypot(ap.x - hp.x, ap.y - hp.y, ap.z - hp.z);
      if (ap.kind === 'foe' && d <= T.webRange) { target = ap; kind = 'foe'; }
      else if (ap.kind === 'wall' && d <= T.webRange) { target = ap; kind = 'wall'; }
      else { const k = Math.min(1, T.webRange / Math.max(1, d)); target = { x: hp.x + (ap.x - hp.x) * k, y: hp.y + (ap.y - hp.y) * k, z: hp.z + (ap.z - hp.z) * k }; }
    } else {
      const h = wallAhead();
      if (h) { target = h; kind = 'wall'; }
      else { const f = W.player.face; target = { x: p.x - Math.sin(f) * T.webRange * 0.6, y: p.y + 6, z: p.z - Math.cos(f) * T.webRange * 0.6 }; }
    }
    dropStrand();
    if (W.tether) { W.tether = null; }
    const line = new THREE.Mesh(strandGeo, strandMat), end = W.emojiSprite('🕸️', kind === 'wall' ? 1.1 : 0.7);
    line.renderOrder = 4; end.visible = false;
    W.scene.add(line); W.scene.add(end);
    strand = { line, end, x: target.x, y: target.y, z: target.z, kind, m: target.m || null, len: 0, t: 0, stuck: false, fade: 0 };
    webCd = T.webCd;
    W.castPose('web');
    if (G.sfx) G.sfx.swing();
    W.pop(hp.x, hp.y + 0.6, hp.z, pick(['THWIP!', 'THWIP!', 'FWSSH!', 'PEW-WEB!']), '#ffffff', 0.6);
    api.bump('webs');
    return true;
  }
  function strandTick(dt) {
    if (!strand) return;
    const s = strand, hp = handPos();
    if (s.m && !s.m.dead) { s.x = s.m.x; s.z = s.m.z; }
    const dx = s.x - hp.x, dy = s.y - hp.y, dz = s.z - hp.z, d = Math.hypot(dx, dy, dz) || 1e-6;
    s.t += dt;
    if (!s.stuck) {
      s.len = Math.min(d, s.len + T.webSpeed * dt);
      if (s.len >= d - 0.01) { // it got there
        s.stuck = true; s.end.visible = true; s.end.position.set(s.x, s.y, s.z);
        if (s.kind === 'wall') {
          W.tether = { x: s.x, y: s.y, z: s.z, v0: T.webV0, acc: T.webAcc, max: T.webMax, life: T.webLife, t: 0 };
          s.tether = W.tether;
          api.bump('webpulls');
          tip('web', '🕸️ Stuck! The web pulls you to the wall: you cling on (push forward to climb, Space jumps off), or flip onto the roof if it caught near the top. Let go of the right button (or press Space) to cut it.');
        } else if (s.kind === 'foe' && s.m && !s.m.dead) {
          s.m.stun = Math.max(s.m.stun || 0, T.webStun); s.m.webbed = G.rt.t + T.webStun;
          W.pop(s.m.x, s.y + 1.2, s.m.z, 'WEBBED!', '#ffffff', 1);
          W.burst(s.m.x, s.y, s.m.z, '🕸️', 4, { spread: 1.5, up: 1, size: 0.5, life: 0.6 });
          api.bump('webbed');
          s.fade = 0.35;
        } else {
          W.pop(s.x, s.y + 0.4, s.z, 'NO WALL!', '#b0a9c8', 0.8);
          tip('nowall', '🕸️ The web only sticks to walls: aim at a building (the sight turns green).');
          s.fade = 0.3;
        }
      }
    } else if (s.tether && W.tether !== s.tether && !s.fade) s.fade = 0.25;   // the pull ended (arrived, let go, timed out)
    if (s.fade) { s.fade -= dt; s.line.material = strandMat; if (s.fade <= 0) { dropStrand(); return; } }
    const L = s.stuck ? d : s.len, ux = dx / d, uy = dy / d, uz = dz / d;
    s.line.scale.set(0.045, 0.045, Math.max(0.05, L));
    s.line.position.set(hp.x + ux * L / 2, hp.y + uy * L / 2, hp.z + uz * L / 2);
    s.line.lookAt(hp.x + ux * L, hp.y + uy * L, hp.z + uz * L);
  }
  W.onTetherEnd = function (how) {
    const p = P();
    if (how === 'roof') { W.pop(p.x, p.y + 2.4, p.z, pick(['UP AND OVER!', 'ROOFTOP!', 'PARKOUR!!']), '#9fe3d0', 1); api.bump('webroofs'); if (G.chaos) G.chaos.add('bounce'); }
    else if (how === 'wall') { W.pop(p.x, p.y + 2.4, p.z, pick(['CLING!', 'STICKY!', 'SPIDER MODE']), '#ffffff', 0.8); if (G.chaos) G.chaos.add('bounce'); }
    else if (how === 'jump') { W.pop(p.x, p.y + 2.2, p.z, pick(['YEET!', 'WHEEE!', 'SWING!']), '#ffc21f', 0.8); if (G.chaos) G.chaos.add('bounce'); }
  };

  // ------------------------------------------------------------------ rainbow guides + Dex tags
  function guideTo(x, z, hue, why) {
    if (!W.guide(x, z, { hue, max: T.guideMax })) return false;
    guideCd = T.guideCd; api.bump('guides');
    if (why) U.feed('🌈', why);
    return true;
  }
  function scanTick() {
    const p = P(), near = (o, r) => Math.hypot(o.x - p.x, o.z - p.z) < r;
    // MEGA figments: always
    if (G.camp) for (const m of G.camp.megas || []) if (!m.dead && !announced.has(m) && near(m, T.megaR)) { announced.add(m); guideTo(m.x, m.z, 0, null); }   // (the campaign already announces MEGAs)
    // figments: special ones always, others when the guides aren't busy
    for (const m of F.monsters) {
      if (m.dead || announced.has(m) || !near(m, T.guideR)) continue;
      announced.add(m);
      const special = m.def.boss || m.champ || m.guard || m.def.rare || m.outpost;
      if (special || guideCd <= 0) guideTo(m.x, m.z, special ? 0.8 : 0.55, special ? (m.def.e || '👾') + ' ' + m.def.n + ' nearby (level ' + (m.lvl || 1) + ')' : null);   // ordinary figments: the rainbow alone (the feed stays short)
    }
    // weird creatures, and animals not in your Dex yet
    if (G.chaos) {
      const dex = (save().chaos && save().chaos.dex) || {};
      for (const c of (G.chaos.rot || [])) if (!c.snapped && !announced.has(c) && near(c, T.rotR)) { announced.add(c); guideTo(c.x, c.z, 0.3, dex[c.d.id] ? null : 'Something weird is that way: snap it for the Dex'); }
      for (const c of (G.chaos.critters || [])) {
        const isNew = !dex[c.d.id];
        if (isNew && !announced.has(c) && near(c, T.critterR) && guideCd <= 0) { announced.add(c); guideTo(c.x, c.z, 0.15, c.d.e + ' ' + c.d.n + ': not in your Dex yet (E to snap)'); }
      }
      // "📸 NEW" tags over anything you could add to the Dex
      for (const c of (G.chaos.critters || []).concat(G.chaos.rot || [])) {
        const want = !dex[c.d.id] && near(c, 40);
        if (want && !c.newTag) {
          const tag = W.label('📸 NEW', { size: 30, height: 0.36, bg: 'rgba(255,92,138,.95)', fg: '#ffffff', border: '#1f1a3d' });
          const bb = new THREE.Box3().setFromObject(c.obj);
          tag.position.y = Math.max(0.8, (bb.max.y - c.obj.position.y) / (c.obj.scale.y || 1)) + 0.45;
          c.obj.add(tag); c.newTag = tag; tagged.add(c);
        } else if (!want && c.newTag) { c.obj.remove(c.newTag); c.newTag = null; tagged.delete(c); }
      }
      for (const c of tagged) if (!c.obj.parent) tagged.delete(c);
    }
  }

  // ------------------------------------------------------------------ the tick
  A.tick = function (dt, paused) {
    if (!alive) return;
    if (aiming && (quiet() || !onFoot() || F.dying)) A.setAim(false);
    if (aiming) aimTick();
    if (webCd > 0) webCd -= dt;
    if (gunCd > 0) gunCd -= dt;
    if (gunDown && (aiming || W.TOUCH) && gunCd <= 0) fireGun();
    if (toolDown && A.toolUse.tick) A.toolUse.tick(toolDown, dt);   // hold the left button: keep firing
    strandTick(dt); wheelTick(); pathTick(dt);
    syncGun(); gunHud(); toolHud();
    if (pickT > 0 && (pickT -= dt) <= 0 && pickEl) pickEl.hidden = true;
    if (!shell.querySelector('[data-pw].sel')) markSlot();
    if (paused) return;
    cacheTick(dt);
    if (guideCd > 0) guideCd -= dt;
    scanT -= dt;
    if (scanT <= 0) { scanT = 0.4; scanTick(); }
  };
  A.test = { st, aimTick, shootWeb, wallAhead, guideTo, belt, fireGun, cacheTick, takeCache, get strand() { return strand; }, get guideCd() { return guideCd; }, set guideCd(v) { guideCd = v; }, get gunCd() { return gunCd; }, set gunCd(v) { gunCd = v; }, get gunDown() { return gunDown; }, announced };
  A.destroy = function () {
    alive = false;
    W.scene.remove(PATH.g); for (const m of [PATH.dots, PATH.lines, PATH.ring, PATH.disc, PATH.mark]) { m.geometry.dispose(); m.material.dispose(); } PATH.dots.dispose(); PATH.lines.dispose();
    dropStrand();
    for (const c of caches.slice()) dropCache(c);
    if (wheel) A.wheel(false, true); wheelEl.remove();
    F.handOverride = null; W.onWheel = null;
    for (const c of tagged) if (c.newTag) { c.obj.remove(c.newTag); c.newTag = null; }
    W.aiming = false; W.aimPoint = null; W.tether = null; W.onTetherEnd = null;
    shell.classList.remove('cft-aiming'); sight.hidden = true;
  };
  markSlot();
  return A;
}

window.CFTAim = { attach };
})();
