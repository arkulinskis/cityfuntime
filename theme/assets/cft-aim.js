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
   - THE SHOOTERS (2026-11-21) sit on a belt (save.aim.guns, .gun = the chosen one) and never replace the bonk weapon in your
     hand. They also lie around town (D.TUNE.aim.gunDrops), spinning on an orange beam.
   - TWO HANDS, NO MIXING (2026-12-26, the user: "hit with hand or hand weapon is on left click permanently, unless you are aiming in
     which case the distance weapon is used"; "close range is selected from the weapon wheel and can't be selected on the fly by
     scrolling. Distance weapons should be selectable by scrolling, along with powers, and tools. web and extinguisher should be on
     R and Q"; "in settings you can select which distance weapons you want to equip"; "only show crosshair when aiming"):
       left click     always your close weapon.
       right held     aim: over the shoulder, the crosshair shows, and the left click fires the distance thing instead.
       scroll         walks through the distance things you carry: 🎯 distance weapons, 🔮 elements, 🌀 powers. 2-4 jump to a group,
                      again = its next thing. The picker (big icons, one group at a time) shows for a moment.
       middle held    THE WHEEL (or hold 1): time slows, move the mouse to a close weapon, let go to take it (A.wheel).
       R held / Q held  the web (let go = it lets go at once and you keep your speed, so swings chain) / the extinguisher.
       Settings (L)   which distance weapons, elements and powers are in the scroll (save.aim.off, A.carry).
     A phone has no right button: there the big button uses whatever ⇄ chose, and one 🕸️ button is web or extinguisher,
     whichever you point at (A.smart without a kind).
     The camera zooms with Ctrl + scroll. save.aim: {slot 'hand' | 'gun' | 'elem' | 'tool' (powers), last, elem, tool, gun, off}.
     st() keeps slot honest: with a mouse it is 'hand' unless you aim.

   const A = CFTAim.attach(G, api)   by cft-game.js after G.wild (G.aim = A). api: {bump}
   A.on() · A.setAim(on) · A.select(group) · A.cycle(dir) · A.wheel(open) · A.carry(id, on) · A.fire(down) · A.quick(down) (a phone's big button) · A.smart(down, 'web' | 'foam') · A.slot() · A.tick(dt, paused) · A.destroy()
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
  const SECTIONS = ['hand', 'gun', 'elem', 'tool'];   // tool = powers: the house gun, telekinesis (cft-house.js)
  const FARS = ['gun', 'elem', 'tool'];   // what the scroll wheel walks through
  const ELEMS = D.ELEMENTS.map(e => e.id);
  const NAMES = { water: '💧 Water', volt: '🌩️ Lightning', ice: '❄️ Ice', fire: '🔥 Fire', earth: '🪨 Earth', spirit: '👻 Spirit', foam: '🧯 Extinguisher', web: '🕸️ Web grapple', gun: '🎯 Shooter', house: '🏠 House gun', tk: '🌀 Telekinesis' };
  const nm = k => NAMES[k] || '❔ ' + k;   // a save can list a tool before its module has named it (launch crash 2026-12-18)
  const SEC_NAME = { hand: 'Close', gun: 'Distance', elem: 'Elements', tool: 'Powers' }, SEC_ICON = { hand: '✊', gun: '🎯', elem: '🔮', tool: '🌀' };
  const secOf = k => SECTIONS.includes(k) ? k : ELEMS.includes(k) ? 'elem' : k === 'gun' ? 'gun' : 'tool';
  const PATHS = Object.keys(D.PATHS);   // the distance weapons are sorted by how they fly
  const HAND_MAX = 11;   // close weapons in the wheel: the best ones (the others wait in the wardrobe)
  const shell = U.canvas.parentElement, thumbs = () => shell.classList.contains('touch');
  const A = {};
  let alive = true, aiming = false, foamDown = false, webCd = 0, strand = null, scanT = 0, guideCd = 0;
  let soft = false;   // aiming only because you pressed the big button (a phone): no camera move, no slower walk
  let gunDown = false, toolDown = null, gunCd = 0, wheelAcc = 0, wheelT = 0, cacheT = 0, quickT = 0, smartT = 0, smartNow = '', pend = null, pendT = 0;
  const caches = [];
  const isShooter = w => !!(w && (w.ranged === 'proj' || w.ranged === 'shot'));
  const announced = new WeakSet(), tagged = new Set();
  const dreaming = () => !!(G.camp && G.camp.inIntro && G.camp.inIntro());   // the nightmare: your fists, nothing else
  const quiet = () => G.rt.busy || U.isOpen() || G.state() !== 'play' || dreaming();
  const onFoot = () => W.ride().mode === 'foot';
  function st() {
    const s = save();
    if (!s.aim || typeof s.aim !== 'object') s.aim = {};
    if (!s.aim.v2) { s.aim.v2 = 1; s.aim.slot = 'hand'; }   // 2026-12-26: one choice for everything; an older save starts with the weapon in its hand
    if (!SECTIONS.includes(s.aim.slot)) s.aim.slot = 'hand';
    if (!ELEMS.includes(s.aim.elem)) s.aim.elem = 'water';
    s.aim.tools = Array.isArray(s.aim.tools) ? s.aim.tools.filter(t => t !== 'foam' && t !== 'web') : [];   // those two are the smart middle button now
    const off = s.aim.off && typeof s.aim.off === 'object' ? s.aim.off : (s.aim.off = {});   // what you left at home (Settings)
    if (off[s.aim.elem]) s.aim.elem = ELEMS.find(k => !off[k]) || s.aim.elem;
    if (!s.aim.tools.includes(s.aim.tool) || off[s.aim.tool]) s.aim.tool = s.aim.tools.find(k => !off[k]) || null;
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
    if (!s.aim.gun || off[s.aim.gun]) { const b = belt().filter(id => !off[id]); s.aim.gun = b.length ? b[b.length - 1] : null; }
    const a = s.aim, can = k => k === 'gun' ? !!a.gun : k === 'elem' ? !off[a.elem] : k === 'tool' && !!a.tool;
    if (a.slot !== 'hand' && can(a.slot)) a.last = a.slot;
    if (!can(a.last)) a.last = FARS.find(can) || 'gun';
    // with a mouse the left click is your close weapon, always; the distance thing only while you aim
    if (!thumbs()) a.slot = aiming && !soft && can(a.last) ? a.last : 'hand'; else if (!can(a.slot)) a.slot = 'hand';
    return a;
  }
  function tools(a) { return (a || st()).tools; }
  // every shooter you own, cheapest first (the order the scroll wheel walks)
  function belt() {
    const s = save();
    return Object.keys(s.owned || {}).filter(id => s.owned[id] && D.ITEMS[id] && D.ITEMS[id].type === 'gear' && isShooter(D.ITEMS[id].weapon)).sort((a, b) => D.ITEMS[a].p - D.ITEMS[b].p);
  }
  st();
  const tip = (k, text) => { const a = st(); if (a.tips[k]) return; a.tips[k] = 1; U.tip(text, () => { delete a.tips[k]; }); G.dirty(); };
  const sight = shell.querySelector('[data-sight]'), sightLbl = shell.querySelector('[data-sightlbl]');

  // ------------------------------------------------------------------ slots + the sight
  A.on = () => aiming;
  const thingOf = (a, sec) => sec === 'elem' ? a.elem : sec === 'tool' ? a.tool : sec;
  const thing = a => thingOf(a, a.slot);
  A.slot = () => thing(st());          // what a left click uses: 'hand', 'gun', 'water' ... 'spirit', 'house', 'tk'
  A.far = () => { const a = st(); return a.slot === 'hand' ? a.last : a.slot; };   // the group the focus fires
  A.section = () => st().slot;         // 'hand' | 'gun' | 'elem' | 'tool'
  A.elem = () => st().elem;
  A.tool = () => st().tool;
  A.tools = () => tools();
  A.names = NAMES;
  // a new power (the house gun, telekinesis: cft-house.js)
  A.addTool = function (k, name, chooseIt) {
    const a = st();
    if (name) NAMES[k] = name;
    if (!a.tools.includes(k)) a.tools.push(k);
    if (chooseIt) { delete a.off[k]; a.tool = k; a.slot = a.last = 'tool'; st(); picked = { sec: 'tool', id: k }; markSlot(); showPick(); }
    G.dirty();
  };
  A.dropTool = function (k) { const a = st(); a.tools = a.tools.filter(t => t !== k); if (a.tool === k) { a.tool = a.tools[0] || null; st(); markSlot(); } G.dirty(); };
  A.toolUse = {};   // k -> fn(down) for tools other modules add
  A.isShooter = isShooter;
  A.guns = () => belt();
  A.gun = () => st().gun;
  function gunWeapon() { const id = st().gun, it = D.ITEMS[id]; return it && isShooter(it.weapon) ? Object.assign({ e: it.e, n: it.n, id }, it.weapon) : null; }
  A.gunWeapon = gunWeapon;
  // choose a shooter for slot 5 (the wardrobe, the Chaos app, the wheel, a pickup)
  A.pickGun = function (id, quiet) {
    if (!D.ITEMS[id] || !isShooter(D.ITEMS[id].weapon) || !save().owned[id]) return false;
    const a = st(); delete a.off[id]; a.gun = id; G.dirty(); syncGun(); if (pickEl && !pickEl.hidden && a.slot === 'gun') showPick();
    if (!quiet) { const it = D.ITEMS[id], w = it.weapon; U.feed(it.e, it.n + ' · ' + w.reach + ' m · ' + (w.ammo || 1) + ' ammo a shot'); const p = P(); if (!aiming) W.pop(p.x, p.y + 2.3, p.z, it.e + ' ' + it.n.toUpperCase(), '#ffb26b', 0.7); }   // (over the shoulder the word would fill the screen)
    return true;
  };
  // everything in one group: [{id, e, n, sub, on, path, off}]; items() is what you carry, everything() also what you left at home
  const items = sec => everything(sec).filter(x => !x.off);
  function everything(sec) {
    const a = st(), cutN = k => nm(k).slice(nm(k).indexOf(' ') + 1), ic = k => nm(k).split(' ')[0];
    if (sec === 'elem') return ELEMS.map(k => ({ sec, id: k, e: ic(k), n: cutN(k), sub: '1 🔮 each', on: a.elem === k, off: !!a.off[k] }));
    if (sec === 'tool') return tools(a).map(k => ({ sec, id: k, e: ic(k), n: cutN(k), sub: k === 'house' ? 'knocks a building down' : 'lift it, let go to throw', on: a.tool === k, off: !!a.off[k] }));
    if (sec === 'gun') return belt().sort((x, y) => PATHS.indexOf(D.pathOf(D.ITEMS[x].weapon)) - PATHS.indexOf(D.pathOf(D.ITEMS[y].weapon))).map(id => { const it = D.ITEMS[id], w = it.weapon, path = D.pathOf(w); return { sec, id, e: it.e, n: it.n, path, sub: D.PATHS[path].n + ' · ' + w.reach + ' m' + (w.splash ? ' · splash' : ''), on: a.gun === id, off: !!a.off[id] }; });
    const dmg = o => (o.it.weapon ? o.it.weapon.dmg : o.it.dmg) || 0, seen = new Set();
    const all = G.slotOptions('weapon').slice().sort((x, y) => dmg(y) - dmg(x) || (y.on ? 1 : 0) - (x.on ? 1 : 0)), cur = all.find(o => o.on);
    const best = all.filter(o => { if (o === cur) return true; if (seen.has(o.n) || (cur && o.n === cur.n)) return false; seen.add(o.n); return true; });
    let list = best.slice(0, HAND_MAX); if (cur && !list.includes(cur)) list = list.slice(0, HAND_MAX - 1).concat(cur);
    return [{ sec, id: '', src: 'fist', e: '👊', n: 'Bare hands', sub: 'always with you', on: !cur }].concat(list.map(o => ({ sec, id: o.id, src: o.src, e: o.e, n: o.n, sub: 'hits ' + Math.round(dmg(o) * 10) / 10, on: !!o.on })));
  }
  A.items = items;
  A.everything = everything;
  // Settings: carry it or leave it at home (id: a distance weapon, an element or a power)
  A.carry = function (id, on) { const a = st(); if (on) delete a.off[id]; else a.off[id] = 1; pend = picked = null; st(); markSlot(); syncGun(); G.dirty(); return !a.off[id]; };
  const groups = () => SECTIONS.filter(s => s === 'hand' || items(s).length);
  A.groups = groups;
  // what the scroll wheel walks through: the distance things. On a phone ⇄ holds everything
  const walk = () => thumbs() ? groups() : FARS.filter(s => items(s).length);
  let picked = null;   // the thing the picker is showing (with a mouse it isn't in your hand until you aim)
  const own = sec => { const l = items(sec); return l.find(i => i.on) || l[0] || null; };
  const curOf = () => pend || (picked && items(picked.sec).find(x => x.id === picked.id)) || own(thumbs() ? st().slot : A.far());
  // The scroll wheel: the next thing, over the edge of a group into the next group. It is yours a blink after you stop scrolling
  // (or at once when you use it), so running past ten things doesn't dress you ten times.
  A.cycle = function (dir, inside) {
    const gs = walk(); let c = curOf(); if (!gs.length) { U.toast('🎯 Nothing to scroll through: everything is switched off in Settings (L).'); return false; }
    if (!c || !gs.includes(c.sec)) c = own(gs.includes(A.far()) ? A.far() : gs[0]);
    let g = Math.max(0, gs.indexOf(c.sec)), list = items(gs[g]), i = list.findIndex(x => x.id === c.id) + (dir > 0 ? 1 : -1);
    if (i < 0 || i >= list.length) { if (!inside) { g = (g + (dir > 0 ? 1 : -1) + gs.length) % gs.length; list = items(gs[g]); } i = i < 0 ? list.length - 1 : 0; }
    choose(list[i]);
    return true;
  };
  function choose(it) { if (!it) return; pend = it; pendT = 0.16; A.fire(false); showPick(); if (G.sfx && G.sfx.tick) G.sfx.tick(); }
  A.choose = (sec, id) => { const it = items(sec).find(x => x.id === id); if (it) { pend = it; commit(); if (sec !== 'hand' || thumbs()) showPick(); } return !!it; };
  function commit() {
    const it = pend; if (!it) return; pend = null; pendT = 0;
    const a = st(), was = a.slot + a.last, had = (own(it.sec) || {}).id;
    a.slot = it.sec; if (it.sec !== 'hand') a.last = it.sec;
    if (it.sec === 'elem' || it.sec === 'tool') a[it.sec] = it.id;
    else if (it.sec === 'gun') A.pickGun(it.id, true);
    else if (!it.on) { if (it.src === 'fist') G.takeOff('weapon'); else if (it.src === 'loot') G.rpg.equip(it.id); else G.wearShop(it.id); }
    st(); picked = it.sec === 'hand' && !thumbs() ? null : { sec: it.sec, id: it.id };
    if (had !== it.id || was !== a.slot + a.last) api.bump('wheelpicks');
    markSlot(); syncGun(); G.dirty();
    if (leftDown && a.slot !== 'hand') { if (A.focus()) A.fire(true); else A.quick(true); }   // still holding the button
  }
  let leftDown = false;
  A.commit = commit;
  // a new shooter (bought or found): onto the belt, chosen, with a tip the first time
  A.addGun = function (id, how) {
    const s = save(), it = D.ITEMS[id];
    if (!it || !isShooter(it.weapon)) return false;
    s.owned[id] = true;
    A.pickGun(id, true);
    const n = belt().length;
    if (n === 1) { st().last = 'gun'; st(); }   // your first one: that is what aiming fires now
    tip('belt', W.TOUCH ? '🎯 A distance weapon! Tap ⇄ to choose it, then hold the big button to fire.' : '🎯 A distance weapon! Hold the RIGHT button to aim, then LEFT click fires it. Scroll changes it.');
    if (n >= 5) tip('many', W.TOUCH ? '🎒 ' + n + ' distance weapons! Phone, Settings: choose which ones ⇄ shows.' : '🎒 ' + n + ' distance weapons! Press L to choose which ones the scroll wheel shows.');
    U.feed(it.e, (how === 'found' ? 'Found: ' : 'Got: ') + it.n + ' (' + n + ' distance weapon' + (n === 1 ? '' : 's') + ')');
    G.dirty();
    return true;
  };
  // the big button shows what a left click does; with a mouse a second one shows what it does while you aim
  const mainEl = shell.querySelector('[data-bonk]'), farEl = shell.querySelector('[data-farhb]');
  const setTxt = (el, t) => { if (el && el.textContent !== t) el.textContent = t; }, setSec = (el, t) => { if (el && el.dataset.sec !== t) el.dataset.sec = t; };
  function markSlot() {
    if (!mainEl) return;
    const t = thumbs(), a = st(), it = t ? curOf() : own('hand'), fr = t ? null : (pend && pend.sec !== 'hand' ? pend : own(A.far()));
    if (it) setTxt(mainEl.querySelector('[data-bonkicon]'), it.e);
    setSec(mainEl, t ? a.slot : 'hand');
    mainEl.title = it ? it.n + (t ? '' : ' (left click). Hold the middle mouse button to change it') : 'Attack';
    if (farEl) { farEl.hidden = !fr; if (fr) { setTxt(farEl.querySelector('[data-faricon]'), fr.e); setSec(farEl, fr.sec); farEl.title = fr.n + ' (hold the right button and left click). Scroll to change it'; } }
  }
  // the picker: four groups, the things of the one you are in as big icons, the name of the one you have
  const pickEl = shell.querySelector('[data-hbpick]');
  let pickT = 0;
  const escq = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function showPick(stay) {
    if (!pickEl) return;
    const c = curOf(); if (!c) return;
    const t = thumbs(), gs = t ? groups() : walk(), all = items(c.sec), i = Math.max(0, all.findIndex(x => x.id === c.id)), N = shell.clientWidth < 560 ? 5 : 9;
    const from = Math.max(0, Math.min(all.length - N, i - (N >> 1))), list = all.slice(from, from + N);
    pickEl.innerHTML = '<div class="cft-pk-tabs">' + SECTIONS.map((s, k) => s === 'hand' && !t ? '' : '<button type="button" data-psec="' + s + '" class="' + (s === c.sec ? 'on' : '') + '"' + (gs.includes(s) ? '' : ' disabled') + '><kbd>' + (k + 1) + '</kbd>' + SEC_ICON[s] + ' ' + SEC_NAME[s] + '</button>').join('') + '</div>' +
      '<div class="cft-pk-row">' + (from ? '<i>‹</i>' : '') + list.map(x => '<button type="button" data-pick="' + escq(x.id) + '" class="' + (x.id === c.id ? 'on' : '') + '" aria-label="' + escq(x.n) + '">' + escq(x.e) + '</button>').join('') + (from + N < all.length ? '<i>›</i>' : '') + '</div>' +
      '<div class="cft-pk-name"><b>' + escq(c.n) + '</b><small>' + D.pathIcon(c.path) + escq(c.sub) + '</small></div>' +
      (t ? '' : '<div class="cft-pk-how">' + (A.focus() ? '<b>Left click</b> fires it' : 'Hold <b>right</b> to aim, <b>left</b> click fires it') + '</div>');
    pickEl.hidden = false; pickT = stay ? (shell.classList.contains('touch') ? 3 : 6) : 1.8;   // thumbs: it is in the middle of the picture
    markSlot();
  }
  A.showPick = showPick; A.picking = () => pickT > 0 && !!pickEl && !pickEl.hidden;
  if (pickEl) pickEl.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-pick],[data-psec]'); if (!b || b.disabled) return;
    e.preventDefault(); e.stopPropagation();
    if (b.dataset.psec) { const l = items(b.dataset.psec); choose(l.find(x => x.on) || l[0]); } else { const l = items(curOf().sec); choose(l.find(x => x.id === b.dataset.pick)); }
    commit(); showPick(true);
  });
  // a group ('hand', 'gun', 'elem', 'tool') or a thing by name ('water', 'house', 'gun'). quietly: the game chose it, not you
  A.select = function (k, quietly) {
    if (k === 'web' || k === 'foam') return;   // the smart button does those
    const sec = secOf(k), group = SECTIONS.includes(k), l = items(sec);
    if (!l.length) { if (!quietly) U.toast(everything(sec).length ? '🎒 You left all of those at home. Settings (L) brings them back.' : sec === 'gun' ? '🎯 No distance weapon yet: they lie around town (🎯 on the map), and toy, gift and hardware shops sell them.' : '🌀 No powers yet. Beat a MEGA figment and it drops one.'); return; }
    if (sec === 'hand' && !thumbs() && !quietly) return;   // close weapons: the wheel
    if (group && !quietly && curOf() && curOf().sec === sec && pickT > 0) { A.cycle(1, true); return; }
    pend = (group ? l.find(x => x.on) : l.find(x => x.id === k)) || l[0]; commit(); if (!quietly) showPick(); else picked = null;
  };
  const show = () => { const on = aiming && !soft; sight.hidden = !on; shell.classList.toggle('cft-aiming', on); W.aimSoft = aiming && soft; };   // the crosshair: only while you aim
  A.setAim = function (on) {
    on = !!on && alive && !quiet() && onFoot() && !F.dying;
    if (on) quickT = 0;
    if (on === aiming && !(on && soft)) return;
    aiming = on; W.aiming = on; soft = false; st(); show(); markSlot();
    if (!on) { A.fire(false); W.aimPoint = null; if (quiet()) leftDown = false; }
    syncGun();
    if (on) { commit(); aimTick(); tip('aim', '🎯 Aiming: left click fires ' + (A.far() === 'gun' ? 'your shot' : nm(thingOf(st(), A.far()))) + ' where the crosshair points. Scroll changes it. Let go of the right button and left click is your close weapon again.'); }
  };
  // a phone's big button with something chosen that flies: it goes where the middle of the screen points (held = keeps going)
  A.quick = function (down) {
    if (!down) { if (aiming && soft) { A.fire(false); quickT = 0.45; } return false; }
    commit();
    if (quiet() || F.dying || !alive) return false;
    if (!onFoot()) { U.toast('Hop off your ride first (V).'); return false; }
    if (!aiming) { aiming = true; soft = true; W.aiming = true; show(); syncGun(); }
    quickT = 0; W.faceFor && W.faceFor(W.cam.yaw);
    return A.fire(true);
  };
  A.fire = function (down) {
    if (!down) { gunDown = false; if (toolDown) { const t = toolDown; toolDown = null; if (A.toolUse[t]) A.toolUse[t](false); } return false; }
    commit();
    if (!aiming) return false;
    aimTick();
    const a = st(); let sec = A.far(); if (sec === 'gun' && !gunWeapon()) sec = soft ? 'gun' : 'hand';
    if (sec === 'hand') return G.attack(W.cam.yaw);   // no shooter yet: bonk where you look
    api.bump('aimshots');
    return use(thingOf(a, sec));
  };
  // any left click: your close weapon, or the distance thing while you aim. A phone's big button: what you chose
  // nothing left to fire: the click bonks instead, so no click is ever wasted
  let dryT = -9;
  function dry() {
    const a = { slot: A.focus() ? A.far() : st().slot, elem: st().elem }, c = G.camp && G.camp.charges ? G.camp.charges() : null;
    if (!c || (window.CFT_TEST && !window.CFT_TEST.ammo && a.slot === 'gun')) return false;
    const no = a.slot === 'gun' ? c.ammo < ((gunWeapon() || {}).ammo || 1) : a.slot === 'elem' ? c.elem <= 0 && !(a.elem === 'volt' && G.camp.storm) : false;
    if (no && G.rt.t - dryT > 6) { dryT = G.rt.t; const p = P(); W.pop(p.x, p.y + 2.5, p.z, a.slot === 'gun' ? 'NO AMMO! 🎯' : 'NO TOKENS! 🔮', '#b0a9c8', 0.8); }
    return no;
  }
  A.focus = () => aiming && !soft;
  A.main = function (down) { leftDown = false; commit(); leftDown = !!down; if (!down && aiming && soft) A.quick(false); if (A.focus()) { if (down && dry()) { G.attack(W.cam.yaw); if (F.hold) F.hold(true); return; } A.fire(!!down); if (!down && F.hold) F.hold(false); return; } if (st().slot === 'hand' || (down && dry())) { if (down) G.attack(W.isLocked && W.isLocked() ? W.cam.yaw : null); if (F.hold) F.hold(!!down); return; } A.quick(down); };
  function use(k) {
    if (A.toolUse[k]) { toolDown = k; return A.toolUse[k](true); }
    if (k === 'gun') { gunDown = true; return fireGun(); }
    return G.camp ? G.camp.power(k, true) : false;
  }

  // ------------------------------------------------------------------ the smart hand: middle mouse, R, the 🕸️ button
  // what it would do right now: 'foam' (a fire in front of you), 'web' (a wall in reach), 'foe' (web that figment) or ''
  function smartLook(only) {   // only: 'web' (no fires) or 'foam' (nothing else)
    if (!W.aimRay) return { k: '' };
    const r = W.aimRay, p = P(), y0 = p.y + W.charH(1.4);
    let best = null, ba = 0.14, bd = 1e9;
    if (only !== 'web') for (const f of (G.camp && G.camp.fires) || []) {
      const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz); if (d > T.foamR) continue;
      const vx = f.x - r.ox, vy = gyOf(f) + 0.7 - r.oy, vz = f.z - r.oz, l = Math.hypot(vx, vy, vz) || 1, an = Math.acos(Math.max(-1, Math.min(1, (vx * r.dx + vy * r.dy + vz * r.dz) / l)));
      const off = an - Math.min(0.5, 0.8 / l); if (off < ba) { ba = off; best = f; bd = d; }
    }
    if (only === 'foam') return best ? { k: 'foam', f: best } : { k: '' };
    const ap = aimAt(), d = ap ? Math.hypot(ap.x - p.x, ap.y - y0, ap.z - p.z) : 1e9;
    if (best && !(ap && ap.kind === 'foe' && d < bd + 1)) return { k: 'foam', f: best };   // the dot on a figment that stands nearer means the figment
    if (ap && ap.kind === 'foe' && d <= T.webRange) return { k: 'foe', p: ap };
    if (ap && ap.kind === 'wall' && d <= T.webRange) return { k: 'web', p: ap };
    // nearly: the wall nearest to the dot is meant, whichever side that is (2027-01-01, the user: "the web or hook often attaches to the
    // left ... the invisible crosshair should guide where it attaches"): rings round the dot, and the first ring with a wall in it
    // (with a wall at your back the camera looks down on you: then the search starts level, still straight ahead)
    const L0 = Math.hypot(r.dx, r.dz) || 1e-6, by = Math.max(r.dy, 0.1), L = Math.sqrt(1 - Math.min(0.98, by * by)), bx = r.dx / L0 * L, bz = r.dz / L0 * L, rx = -bz / L, rz = bx / L, ux = -by * bx / L, uz = -by * bz / L, i = W.input, lean = (i.r ? 1 : 0) - (i.l ? 1 : 0), from = Math.max(0.5, r.from + 0.4);
    for (const t of by > r.dy ? [0].concat(T.webRing) : T.webRing) {
      let hit = null, hs = 1e9; const c = Math.cos(t), s = Math.sin(t);
      for (let n = 0; n < 8; n++) {
        const a = n * Math.PI / 4, R = Math.sin(a) * s, U2 = Math.cos(a) * s, h = W.rayCast(r.ox, r.oy, r.oz, bx * c + rx * R + ux * U2, by * c + L * U2, bz * c + rz * R + uz * U2, T.webRange + from, from);
        if (!h || h.kind !== 'wall' || Math.hypot(h.x - p.x, h.y - y0, h.z - p.z) > T.webRange || h.y < p.y + 1) continue;
        const v = h.d * 0.02 + (U2 < -0.01 ? 0.4 : 0) - Math.sign(Math.round(R * 100)) * lean * 0.5; if (v < hs) { hs = v; hit = h; }
      }
      if (hit) return { k: 'web', p: hit };
    }
    return { k: '', p: ap };
  }
  const gyOf = f => W.standAt(f.x, f.z);
  A.smartLook = smartLook;
  // kind: 'web' (R) or 'foam' (Q); without one (the 🕸️ button on a phone) it is whichever you point at
  A.smart = function (down, kind) {
    if (!down) {
      if (kind !== 'foam') webHeld = false;
      if (foamDown && kind !== 'web') { foamDown = false; if (G.camp) G.camp.power('foam', false); }
      if (strand && kind !== 'foam') letGo();
      return false;
    }
    if (quiet() || F.dying || !alive) return false;
    if (!onFoot()) { U.toast('Hop off your ride first (V).'); return false; }
    const q = smartLook(kind);
    api.bump('tooluses');
    if (q.k === 'foam' || kind === 'foam') { W.faceFor && W.faceFor(q.f ? Math.atan2(-(q.f.x - P().x), -(q.f.z - P().z)) : W.cam.yaw); foamDown = !!G.camp.power('foam', true); return foamDown; }
    if (!A.webbing()) return shootWeb(q);   // the hook: straight to where the dot is
    webHeld = true;
    if (q.k === 'foe') return shootWeb(q);
    const sw = swingSpot(); return sw ? shootWeb(q, sw) : shootWeb({ k: '', p: q.p });   // the web never pulls you to a wall: no place to hang from = a miss
  };
  // ---- two tools, one button (2027-01-01, the user: "a setting between grappling hook and web ... by default the grappling hook"):
  // save.settings.swing = 'hook' (or nothing): R reels you straight to the wall under the dot. 'web': R hangs you from a wall and you
  // swing (cft-world swingTick, a pendulum); it never reels you in, also not when you fall or find no wall.
  const RIG = { hook: { e: '🪝', n: 'Grappling hook', col: 0xe8c48a, say: ['CLANK!', 'FWIP!', 'HOOKED!', 'ZIP!'] }, web: { e: '🕸️', n: 'Web', col: 0xffffff, say: ['THWIP!', 'THWIP!', 'FWSSH!', 'PEW-WEB!'] } };
  const SWK = Object.assign({ on: false }, T.swing || {});
  A.webbing = () => SWK.on && !!save().settings && save().settings.swing === 'web';
  A.rig = () => RIG[A.webbing() ? 'web' : 'hook'];
  A.setRig = id => { save().settings.swing = id === 'web' ? 'web' : 'hook'; smartNow = null; if (strand) letGo(); webHeld = false; G.dirty(); };
  // Where a web would hang: {h = the wall it sticks to, x y z = where the rope really hangs (a little nearer to the middle of the
  // street, and higher on low houses, so you fly along the street and not round a lamp post), sd = which side}. The dot decides: on a
  // wall it is that wall; looking towards one side of the street it is that side; only straight down the middle do the sides take turns.
  let webHeld = false, swSide = 1, swN = 0, againT = 0;
  function swingSpot() {
    const pl = W.player, p = pl.pos, r = W.aimRay; if (!r || !A.webbing() || pl.vault) return null;
    const yaw = Math.atan2(-r.dx, -r.dz), fx = -Math.sin(yaw), fz = -Math.cos(yaw), y0 = p.y + W.charH(1.4), far = h => (h ? h.d : 80); let best = null, bs = -1e9;
    const score = (h, a, sd) => { if (!h || h.kind !== 'wall' || h.y - p.y < SWK.high) return; const f = (h.x - p.x) * fx + (h.z - p.z) * fz, s = Math.min(9, h.y - p.y) - Math.abs(f - 15) * 0.4 - Math.abs(a) * SWK.near; if (f > 2 && s > bs) { bs = s; best = { h, f, sd }; } };
    const ray = (a, e, m) => { const c = Math.cos(e); return W.rayCast(p.x, y0, p.z, -Math.sin(yaw - a) * c, Math.sin(e), -Math.cos(yaw - a) * c, m, 0.5); };   // a > 0 = to the right
    const ap = aimAt(), lat0 = ap ? (ap.x - p.x) * -fz + (ap.z - p.z) * fx : 0; if (ap && ap.kind === 'wall' && Math.hypot(ap.x - p.x, ap.y - y0, ap.z - p.z) <= SWK.range) score(ap, -1.5, lat0 < 0 ? -1 : 1);
    if (!best) {
      let sides = [swSide, -swSide]; const mid = ray(0, 0.05, 60);
      if (mid && mid.kind === 'wall') { const dl = far(ray(-0.12, 0.05, 80)), dr = far(ray(0.12, 0.05, 80)); if (Math.abs(dl - dr) > 1) sides = [dr < dl ? 1 : -1]; }   // you look towards a side: the one where the wall comes nearer
      for (const sd of sides) { for (const a of [0.02, 0.16, 0.32, 0.48, 0.64, 0.82]) for (const e of [0.2, 0.42, 0.75, 1.05]) score(ray(a * sd, e, SWK.range), a, sd); if (best) break; }
    }
    if (!best) return null;
    const { h, f, sd } = best, go = Math.max(7, Math.min(20, f)), lat = (h.x - p.x) * -fz + (h.z - p.z) * fx, gy = W.groundAt(p.x, p.z);   // lat: metres to your right
    return { h, sd, x: p.x + fx * go - fz * lat * SWK.mid, y: Math.min(h.y + SWK.lift, Math.max(h.y, p.y + 9, gy + 12)), z: p.z + fz * go + fx * lat * SWK.mid };
  }
  A.swingSpot = swingSpot; A.swings = () => swN;
  function swingOn(s) {   // the web stuck: off the ground, and into the arc
    const pl = W.player, yaw = W.cam.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), w = s.sw, v = pl.vel, go = v.x * fx + v.z * fz;
    if (go < SWK.kick) { v.x += fx * (SWK.kick - Math.max(0, go)); v.z += fz * (SWK.kick - Math.max(0, go)); }
    if (pl.grounded) { pl.pos.y += 0.1; pl.vy = Math.max(pl.vy, 7.5); pl.grounded = false; swN = 0; }
    const L = Math.hypot(w.x - pl.pos.x, w.y - pl.pos.y - W.charH(1.1), w.z - pl.pos.z);
    W.tether = { swing: true, x: w.x, y: w.y, z: w.z, L, L0: L, t: 0 }; pl.jumps = 1; swSide = -w.sd;
  }
  function swung() {   // one arc done
    swN++; api.bump('webswings'); if (G.chaos) G.chaos.add('bounce');
    if (swN === 3 || swN === 6 || swN % 10 === 0) { const p = P(); W.pop(p.x, p.y + 2.3, p.z, swN + ' SWINGS!', '#ffc21f', 0.9); G.addXp(Math.min(30, 3 * swN), 'explore'); }
  }
  function swingTick(dt) {
    const pl = W.player; if (swN && pl.grounded) swN = 0;
    if (!webHeld || !A.webbing()) return;
    if (quiet() || !onFoot() || F.dying) { webHeld = false; return; }
    if (W.tether || strand || pl.climb || pl.vault || (pl.grounded && !W.input.f && !(W.input.jy > 0.3))) { againT = SWK.again; return; }   // on the ground: running on with R down swings you up again
    if ((againT -= dt) > 0 || webCd > 0) return;
    const sw = swingSpot(); if (sw) shootWeb({ k: '' }, sw); else againT = 0.12;   // nothing to hang from just now: keep looking
  }
  // the web lets go the moment you do (2026-12-26, "that will allow the user to chain web swinging"): you keep your speed and a bit of lift
  function letGo() {
    const pulling = strand && strand.tether && W.tether === strand.tether, how = strand && strand.kind;
    if (pulling) { const sg = strand.tether.swing; if (sg) { W.webLetGo(Math.max(1.5, T.webHop)); W.player.webAir = 2; swung(); dropStrand(); webCd = Math.min(webCd, T.webAgain); return; } W.webLetGo(T.webHop); if (G.chaos) G.chaos.add('bounce'); api.bump('webswings'); }
    if (pulling || how === 'wall') dropStrand();
    webCd = Math.min(webCd, T.webAgain);
  }
  // Where the crosshair points: a figment under it (within reach of the ray), else the first wall or ground, else the sky
  function aimAt() {
    const r = W.aimRay;
    if (!r) return null;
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
    if (foe) return { x: foe.x, y: foe.y, z: foe.z, kind: 'foe', m: foe.m };
    if (h) return { x: h.x, y: h.y, z: h.z, kind: h.kind };
    const t = Math.min(maxD, 45); return { x: r.ox + r.dx * t, y: r.oy + r.dy * t, z: r.oz + r.dz * t, kind: 'sky' };
  }
  function aimTick() {
    const at = aimAt(); if (!at) return;
    W.aimPoint = at;
    // the crosshair: red on a figment; what flies, and how far it is
    const a = st(), sec = A.far(), gw = gunWeapon(), ap = W.aimPoint, p = P(), d = Math.hypot(ap.x - p.x, ap.y - p.y - 1.4, ap.z - p.z);
    const cls = 'cft-sight ' + (ap.kind === 'foe' ? 'foe' : '');
    if (sight.className !== cls) sight.className = cls;
    const ic = sec === 'gun' ? (gw ? gw.e : '👊') : nm(thingOf(a, sec)).split(' ')[0], lbl = ic + (ap.kind === 'foe' ? ' ' + Math.round(d) + ' m' : sec === 'gun' && gw ? ' ' + D.PATHS[D.pathOf(gw)].n : '');
    if (sightLbl.textContent !== lbl) sightLbl.textContent = lbl;
  }
  // no dot in the middle of the picture (2026-12-26, "constant green crosshair is no good"): the 🕸️ button lights up when a wall or a
  // figment is in reach, the 🧯 button when you look at a fire. On a phone one button is both and changes its picture.
  const smartEl = shell.querySelector('[data-smart]'), foamEl = shell.querySelector('[data-foamicon]'), foamN = shell.querySelector('[data-foamn]'), smartN = shell.querySelector('[data-smartn]');
  const smartBtn = shell.querySelector('[data-smartbtn]');
  const handNow = only => { const k = smartLook(only).k; return !A.webbing() || k === 'foe' || k === 'foam' ? k : swingSpot() ? 'web' : ''; };   // what the button would do
  function lampTick(dt) {
    const ok = alive && onFoot() && !quiet() && !F.dying && !W.cine && !W.showOff && !(G.build && G.build.on());
    if (sight.hidden === (ok && A.focus())) sight.hidden = !sight.hidden;
    smartT -= dt; if (smartT > 0) return;
    smartT = 0.14;
    const t = thumbs(), web = ok ? handNow(t ? null : 'web') : '', foam = foamDown || (ok && (t ? web === 'foam' : smartLook('foam').k === 'foam')), now = web + foam + t;
    if (smartNow === now) return; smartNow = now;
    if (smartEl) { const rg = A.rig(); smartEl.textContent = t && foam ? '🧯' : rg.e; if (smartBtn) { smartBtn.title = rg.n + (A.webbing() ? ': hold it and you swing, let go to fly on (R)' : ': hold it at a wall, let go to fly on (R)'); smartBtn.setAttribute('aria-label', rg.n); } smartEl.classList.toggle('ready', !!web || (t && foam)); }
    if (foamEl) foamEl.classList.toggle('ready', foam);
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
    const want = (aiming ? A.far() : st().slot) === 'gun' ? (gunWeapon() || {}).mesh || null : null;   // the shooter you chose is in your hand
    if (want !== handOn) { handOn = want; F.handOverride = want; }
  }
  // the number on the big button: ammo, tokens, or what a power says itself (A.toolCount[k]())
  A.toolCount = {};
  function mainHud() {
    const t = thumbs(), n = mainEl && mainEl.querySelector('[data-ammo]'), fn = farEl && farEl.querySelector('[data-farammo]'); if (!n) return;
    const a = st(), sec = t ? a.slot : A.far(), c = G.camp && G.camp.charges ? G.camp.charges() : null, free = !!(sec === 'elem' && a.elem === 'volt' && G.camp && G.camp.storm);
    const txt = sec === 'gun' ? (free ? '∞' : c ? String(c.ammo) : '') : sec === 'elem' ? (free ? '∞' : c ? String(c.elem) : '') : sec === 'tool' && A.toolCount[a.tool] ? A.toolCount[a.tool]() : '';
    const low = !free && !!c && ((sec === 'gun' && c.ammo <= 5) || (sec === 'elem' && c.elem <= 0));
    setTxt(n, t ? txt : ''); n.classList.toggle('low', t && low);
    if (fn) { setTxt(fn, txt); fn.classList.toggle('low', low); farEl.classList.toggle('live', A.focus()); mainEl.classList.toggle('rest', !t && A.focus()); }
    if (foamN && smartN && c) {   // how much foam is left: on the Q button, on a phone on the 🕸️ button while it is the extinguisher
      const ft = Math.ceil(c.foam) + '%', lo = c.foam < D.TUNE.camp.foamLow;
      setTxt(foamN, ft); foamN.classList.toggle('low', lo); foamN.parentNode.classList.toggle('empty', c.foam <= 0);
      setTxt(smartN, smartEl && smartEl.textContent === '🧯' ? ft : ''); smartN.classList.toggle('low', lo);
    }
    if ((hudT -= 1) <= 0) { hudT = 12; markSlot(); }   // also when a shop or a find changed it
  }
  let hudT = 0;
  // scroll = the next distance thing you carry (Ctrl + scroll, or in a car: the camera). One notch = one step: a wheel that
  // spins on cannot run past what you wanted (T.wheelGap seconds between two steps)
  let stepT = -1e9;
  W.onWheel = function (dy, e) {
    if (!alive || (e && e.ctrlKey) || quiet() || !onFoot() || (G.build && G.build.on())) return false;
    const now = performance.now();
    if (now - wheelT > 250 || now - stepT < T.wheelGap * 1000) wheelAcc = 0;
    wheelT = now; if (now - stepT < T.wheelGap * 1000) return true;
    wheelAcc += dy;
    if (Math.abs(wheelAcc) >= 60) { A.cycle(wheelAcc > 0 ? 1 : -1); wheelAcc = 0; stepT = now; }
    tip('scroll', '🖱️ Scroll chooses what you fire while aiming: distance weapons, elements, powers. Hold the MIDDLE button for your close weapons. Press L to choose what is in the scroll.');
    return true;
  };

  // ------------------------------------------------------------------ the wheel: your close weapons in a ring (middle mouse or 1, held)
  const wheelEl = document.createElement('div'), WHEEL_K = 0.2;
  wheelEl.className = 'cft-wheel'; wheelEl.hidden = true; shell.appendChild(wheelEl);
  let wheel = null;   // {x, y: how far the mouse went, items, on}
  A.wheel = function (open, cancel) {
    if (open) {
      if (wheel || quiet() || !onFoot() || F.dying || !alive || W.cine) return false;
      const list = items('hand'), n = Math.max(6, list.length), R = Math.min(170, shell.clientHeight * 0.27);
      wheel = { x: 0, y: 0, items: list, on: null };
      list.forEach((it, i) => { const an = i / n * 6.2832 - Math.PI / 2; it.an = an; it.x = Math.cos(an) * R; it.y = Math.sin(an) * R; });
      wheelEl.innerHTML = '<div class="cft-wh-ring" style="width:' + (R * 2 + 96) + 'px;height:' + (R * 2 + 96) + 'px"></div>' +
        list.map((it, i) => '<span class="cft-wh-i' + (it.on ? ' cur' : '') + '" data-i="' + i + '" style="left:calc(50% + ' + it.x.toFixed(1) + 'px);top:calc(50% + ' + it.y.toFixed(1) + 'px)">' + escq(it.e) + '</span>').join('') +
        '<i class="cft-wh-dot"></i><div class="cft-wh-name"><b></b><small></small></div>';
      wheelEl.hidden = false; shell.classList.add('cft-wheeling'); wheelName();
      W.lookHook = (dx, dy) => { wheelDrag(dx, dy); return true; };
      wheelTick();
      return true;
    }
    if (!wheel) return false;
    const it = cancel ? null : wheel.on, p = P();
    wheel = null; W.lookHook = null; wheelEl.hidden = true; shell.classList.remove('cft-wheeling');
    if (G.rt.slowK === WHEEL_K) G.rt.slowmo = 0;
    if (!it) return false;
    if (!it.on) W.pop(p.x, p.y + 2.3, p.z, it.e + ' ' + it.n.toUpperCase(), '#ffc21f', 0.7);
    pend = it; commit();
    if (G.sfx && G.sfx.pick) G.sfx.pick();
    return true;
  };
  A.wheeling = () => !!wheel;
  function wheelTick() {
    if (!wheel) return;
    if (quiet() || !onFoot() || F.dying) { A.wheel(false, true); return; }
    if (!(G.wild && G.wild.flurryOn && G.wild.flurryOn())) { G.rt.slowmo = Math.max(G.rt.slowmo || 0, 0.15); G.rt.slowK = WHEEL_K; }   // time slows while you choose
  }
  function wheelName() {
    const it = wheel.on || wheel.items.find(x => x.on) || wheel.items[0], el = wheelEl.querySelector('.cft-wh-name');
    el.firstChild.textContent = it.n; el.lastChild.textContent = wheel.on ? it.sub + ' · let go to take it' : wheel.items.length > 1 ? 'in your hand · move the mouse to another' : 'your only one so far: shops sell more';
  }
  function wheelDrag(dx, dy) {
    const w = wheel; w.x += dx; w.y += dy;
    const l = Math.hypot(w.x, w.y); if (l > 90) { w.x *= 90 / l; w.y *= 90 / l; }
    let best = null, bd = 9; const an = Math.atan2(w.y, w.x);
    if (l > 28) for (const it of w.items) { const d = Math.abs(Math.atan2(Math.sin(an - it.an), Math.cos(an - it.an))); if (d < bd) { bd = d; best = it; } }
    wheelEl.querySelector('.cft-wh-dot').style.transform = 'translate(' + w.x.toFixed(0) + 'px,' + w.y.toFixed(0) + 'px)';
    if (best === w.on) return;
    w.on = best; const i = w.items.indexOf(best);
    for (const el of wheelEl.querySelectorAll('.cft-wh-i')) el.classList.toggle('on', +el.dataset.i === i);
    wheelName(); if (best && G.sfx && G.sfx.tick) G.sfx.tick();
  }

  // ------------------------------------------------------------------ the path of the next shot (2026-12-24, see D.PATHS)
  // While you focus: a straight shot is a thin glowing line to where it hits, a lob a trail of dots marching to a ring as
  // wide as its splash, a spread a fan of lines, a boomerang the loop it flies. The path itself is the real one
  // (G.chaos.aimPath, 20 times a second); five pooled meshes, nothing made while you play.
  const PATH = (() => {
    const mat = o => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, fog: false }, o));   // painted, not added light: added light is nothing on a sunlit street (2026-12-30)
    const g = new THREE.Group(), DOTS = 46, LINES = 20;
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat({ opacity: 0.95 }), DOTS), lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 0.35, 1, 6, 1, true).translate(0, 0.5, 0), mat({ opacity: 0.9 }), LINES);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), mat({ opacity: 0.95, side: THREE.DoubleSide, depthTest: false })), disc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40), mat({ opacity: 0.26, side: THREE.DoubleSide, depthTest: false })), mark = new THREE.Mesh(new THREE.RingGeometry(0.62, 1, 24), mat({ opacity: 0.95, side: THREE.DoubleSide, depthTest: false }));
    ring.add(disc); g.add(dots, lines, ring, mark); g.visible = false;
    for (const m of [dots, lines, ring, disc, mark]) { m.frustumCulled = false; m.renderOrder = 6; }
    W.scene.add(g);
    return { g, dots, lines, ring, disc, mark, DOTS, LINES, t: 0, path: null };
  })();
  const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _ps = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function pathTick(dt) {
    const E = elemReach(), w = E ? E.w : aiming && !soft && A.far() === 'gun' && !quiet() && G.chaos && G.chaos.aimPath ? gunWeapon() : null;
    if (!w || !W.aimPoint) { PATH.g.visible = false; PATH.path = null; PATH.t = 0; return; }
    PATH.t -= dt;
    if (PATH.t <= 0) { PATH.t = 0.05; PATH.path = E ? Object.assign(bubblePath(w), E.R.splash ? { kind: 'lobbed' } : null) : w.ranged === 'shot' ? bubblePath(w) : G.chaos.aimPath(w); PATH.path.r = w.splash || 0; }
    const q = PATH.path, tt = performance.now() / 1000, dotted = q.kind === 'lobbed' || q.kind === 'returns', col = E ? E.R.c : D.PATHS[q.kind].c;
    PATH.g.visible = true;
    for (const m of [PATH.dots, PATH.lines, PATH.ring, PATH.disc, PATH.mark]) m.material.color.set(col);
    PATH.dots.visible = dotted; PATH.lines.visible = !dotted;
    const main = q.lines[q.lines.length >> 1], hit = main && main.hit;
    if (dotted) { // evenly spaced along the path, marching the way it flies
      const pts = main.pts, L = [0]; for (let i = 3; i < pts.length; i += 3) L.push(L[L.length - 1] + Math.hypot(pts[i] - pts[i - 3], pts[i + 1] - pts[i - 2], pts[i + 2] - pts[i - 1]));
      const all = L[L.length - 1], gap = Math.max(0.42, all / (PATH.DOTS - 1)), ph = (tt * 3.2) % gap; let n = 0, i = 1;
      for (let d = ph + 0.35; d < all && n < PATH.DOTS; d += gap) {
        while (i < L.length - 1 && L[i] < d) i++;
        const k = Math.min(1, Math.max(0, (d - L[i - 1]) / Math.max(1e-5, L[i] - L[i - 1]))), a = (i - 1) * 3, r = (0.05 + 0.05 * d / all) * Math.min(1, d / 1.2);
        _pm.makeScale(r, r, r).setPosition(pts[a] + (pts[a + 3] - pts[a]) * k, pts[a + 1] + (pts[a + 4] - pts[a + 1]) * k, pts[a + 2] + (pts[a + 5] - pts[a + 2]) * k);
        PATH.dots.setMatrixAt(n++, _pm);
      }
      PATH.dots.count = n; PATH.dots.instanceMatrix.needsUpdate = true;
    } else {
      let n = 0; const per = Math.max(1, Math.floor(PATH.LINES / q.lines.length)), segs = Math.min(3, per);
      for (const l of q.lines) { const m = l.pts.length / 3 - 1; if (m < 1) continue;
        for (let s = 0; s < segs && n < PATH.LINES; s++) {
          const a = Math.round(m * s / segs) * 3, b = Math.round(m * (s + 1) / segs) * 3; if (a === b) continue;
          _pa.set(l.pts[a], l.pts[a + 1], l.pts[a + 2]); _pb.set(l.pts[b], l.pts[b + 1], l.pts[b + 2]).sub(_pa); const len = _pb.length(), r = (q.kind === 'spread' ? 0.026 : 0.04) + 0.005 * Math.sin(tt * 9);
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
  // a power has a range too: a fan on the ground as far and as wide as it really goes, in its colour, and the line to where it lands
  function elemReach() { if (!aiming || soft || A.far() !== 'elem' || quiet() || !G.camp || !G.camp.reach) return null; const R = G.camp.reach(st().elem); return R ? { R, w: { reach: R.r, splash: R.splash || 0 } } : null; }
  A.reachInfo = function () {
    const E = elemReach(); if (!E) return null; const p = P(), fx = -Math.sin(W.cam.yaw), fz = -Math.cos(W.cam.yaw);
    return { r: E.R.r, arc: Math.acos(E.R.dot) * 360 / Math.PI, near: true, aim: true, col: E.R.c, hot: F.monsters.some(m => { if (m.dead) return false; const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1; return d < E.R.r + m.r && (dx * fx + dz * fz) / d > E.R.dot; }) };
  };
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
      U.banner(it.e + ' New shooter: ' + it.n + '!', W.TOUCH ? 'Tap ⇄ to choose it.' : 'Scroll to it. Hold the right button to aim, left click fires.', 'done');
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
  function cutWeb() { if (!strand) return; if (strand.tether && W.tether === strand.tether) W.tether = null; dropStrand(); }
  A.cutWeb = cutWeb;
  function dropStrand() {
    if (!strand) return;
    W.scene.remove(strand.line); W.scene.remove(strand.end); if (strand.end.material) strand.end.material.dispose();
    strand = null;
  }
  function shootWeb(q, sw) {   // q: what smartLook saw; sw: a place to swing from (swingSpot)
    if (webCd > 0) return false;
    q = q || smartLook();
    const p = P(), hp = handPos();
    let target = q.p, kind = q.k === 'foe' ? 'foe' : q.k === 'web' ? 'wall' : 'miss';
    if (kind === 'miss') { const ap = target || { x: p.x, y: p.y + 8, z: p.z }, d = Math.hypot(ap.x - hp.x, ap.y - hp.y, ap.z - hp.z), k = Math.min(1, T.webRange / Math.max(1, d)); target = { x: hp.x + (ap.x - hp.x) * k, y: hp.y + (ap.y - hp.y) * k, z: hp.z + (ap.z - hp.z) * k }; }
    if (sw) { target = sw.h; kind = 'wall'; }
    dropStrand();
    if (W.tether) { W.tether = null; }
    const rg = A.rig(); strandMat.color.setHex(rg.col);
    const line = new THREE.Mesh(strandGeo, strandMat), end = W.emojiSprite(rg.e, kind === 'wall' ? 1.1 : 0.7);
    line.renderOrder = 4; end.visible = false;
    W.scene.add(line); W.scene.add(end);
    strand = { line, end, x: target.x, y: target.y, z: target.z, kind, m: target.m || null, len: 0, t: 0, stuck: false, fade: 0, sw: sw || null };
    webCd = T.webCd;
    W.castPose('web');
    if (G.sfx) G.sfx.swing();
    W.pop(hp.x, hp.y + 0.6, hp.z, pick(rg.say), '#ffffff', 0.6);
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
          const pl = W.player, on = pl.climb;
          if (on) { pl.climb = null; pl.noGrab = 0.3; pl.noClimb = Math.max(pl.noClimb || 0, 0.3); pl.pos.x += on.nx * 0.25; pl.pos.z += on.nz * 0.25; }   // off the wall and into the next swing
          if (s.sw) {
            swingOn(s); s.tether = W.tether; api.bump('webpulls');
            tip('swing', '🕸️ You are swinging! Keep R down and the webs go out by themselves, on the side you look at. The mouse and A / D steer, W pushes, Space jumps off.');
            return;
          }
          const v0 = Math.max(T.webV0, Math.min(T.webMax, on ? 0 : Math.hypot(pl.vel.x, pl.vel.z, Math.max(0, pl.vy))));   // never slower than you were
          W.tether = { x: s.x, y: s.y, z: s.z, v0, acc: T.webAcc, max: T.webMax, life: T.webLife, t: 0 };
          s.tether = W.tether;
          api.bump('webpulls');
          tip('web', '🪝 Hold R and the hook pulls you in. Let go halfway and you fly on with all that speed: throw it again, and again. (Phone, Settings, Controls: swap it for a web.)');
        } else if (s.kind === 'foe' && s.m && !s.m.dead) {
          s.m.stun = Math.max(s.m.stun || 0, T.webStun); s.m.webbed = G.rt.t + T.webStun;
          W.pop(s.m.x, s.y + 1.2, s.m.z, A.webbing() ? 'WEBBED!' : 'HOOKED!', '#ffffff', 1);
          W.burst(s.m.x, s.y, s.m.z, A.rig().e, 4, { spread: 1.5, up: 1, size: 0.5, life: 0.6 });
          api.bump('webbed');
          s.fade = 0.35;
        } else {
          { const p = P(); W.pop(p.x, p.y + 2.5, p.z, 'NO WALL!', '#b0a9c8', 0.8); }
          if (A.webbing()) tip('nohang', '🕸️ A web needs a wall higher than you, on the side you look at. When the button lights up, there is one.'); else tip('nowall', '🪝 The hook needs a wall: when its button lights up, there is one in reach.');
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
    if (strand && strand.sw && (how === 'swing' || how === 'jump')) { swung(); dropStrand(); againT = SWK.again; if (how === 'jump') webHeld = false; else return; }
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
    if (foamDown && (quiet() || !onFoot() || F.dying)) A.smart(false);
    if (pend && (pendT -= dt) <= 0) commit();
    if (aiming && soft && quickT > 0 && (quickT -= dt) <= 0) A.setAim(false);
    if (aiming) aimTick();
    lampTick(dt); wheelTick();
    if (foamDown && W.faceFor) W.faceFor(W.cam.yaw);   // the foam goes where you look
    if (pickT > 0 && (pickT -= dt) <= 0 && pickEl) { pickEl.hidden = true; picked = null; }
    if (webCd > 0) webCd -= dt;
    if (gunCd > 0) gunCd -= dt;
    if (gunDown && (aiming || W.TOUCH) && gunCd <= 0) fireGun();
    if (toolDown && A.toolUse.tick) A.toolUse.tick(toolDown, dt);   // hold the left button: keep firing
    strandTick(dt); swingTick(dt); pathTick(dt);
    syncGun(); mainHud();
    if (paused || dreaming()) return;
    cacheTick(dt);
    if (guideCd > 0) guideCd -= dt;
    scanT -= dt;
    if (scanT <= 0) { scanT = 0.4; scanTick(); }
  };
  A.wheelTest = { drag: (x, y) => { if (wheel) wheelDrag(x, y); }, items: () => (wheel ? wheel.items : []) };
  A.test = { st, aimTick, shootWeb, smartLook, letGo, guideTo, belt, fireGun, cacheTick, takeCache, get strand() { return strand; }, get guideCd() { return guideCd; }, set guideCd(v) { guideCd = v; }, get gunCd() { return gunCd; }, set gunCd(v) { gunCd = v; }, get gunDown() { return gunDown; }, announced };
  A.destroy = function () {
    alive = false;
    W.scene.remove(PATH.g); for (const m of [PATH.dots, PATH.lines, PATH.ring, PATH.disc, PATH.mark]) { m.geometry.dispose(); m.material.dispose(); } PATH.dots.dispose(); PATH.lines.dispose();
    dropStrand();
    for (const c of caches.slice()) dropCache(c);
    if (wheel) A.wheel(false, true); wheelEl.remove();
    F.handOverride = null; W.onWheel = null;
    for (const c of tagged) if (c.newTag) { c.obj.remove(c.newTag); c.newTag = null; }
    W.aiming = W.aimSoft = false; W.aimPoint = null; W.tether = null; W.onTetherEnd = null;
    shell.classList.remove('cft-aiming'); sight.hidden = true;
  };
  show(); markSlot();
  return A;
}

window.CFTAim = { attach };
})();
