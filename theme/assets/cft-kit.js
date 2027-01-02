/* cft-kit.js: window.CFT, the glue between the Python Forms and City Fun Time's JavaScript engine.

   - Loads the engine files on demand (their addresses with ?v= hashes are <meta name="cft-asset"> tags in head_html,
     kept current by tools/assets.py): CFT.data() = content + rules (Life, Quests, Album), CFT.load() = the whole 3D game.
   - Keeps the save in two places: this browser (always, localStorage "cityfuntime.save.<user id|guest>", the same key as
     the old JavaScript app, so saves survive the conversion) and the server (signed in: get_save / put_save).
   - Server calls go through Python: window.CFT_HOST.call(fn, argsJson, quiet) is set by client_code/cft.py and returns
     JSON text {result} or {error}. CFT.me is set by cft.py too ({id, name, ...} or null).
   - CFT.viewJSON(name, arg) turns the save into plain JSON for the Forms pages (life, quests, mission, album), so Python
     never walks the engine's objects.
   - CFT.mountGame(root, hooks) mounts the 3D game (Components/Game). */
(function () {
  'use strict';
  var loaded = {};
  var STORE = 'cityfuntime.';

  function assetUrl(name) {
    var metas = document.querySelectorAll('meta[name="cft-asset"]');
    for (var i = 0; i < metas.length; i++) {
      var c = metas[i].getAttribute('content') || '';
      if (c.indexOf('_/theme/' + name + '?') === 0) return c;
    }
    return '_/theme/' + name;
  }
  function script(name) {
    if (!loaded[name]) loaded[name] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = assetUrl(name);
      s.async = false;
      s.onload = res;
      s.onerror = function () { delete loaded[name]; rej(new Error('Couldn\'t load ' + name + '. Check your connection and try again.')); };
      document.head.appendChild(s);
    });
    return loaded[name];
  }
  // Emoji this device can't draw come out as empty boxes: Windows 10 knows none newer than 2019 (2026-12-28, the user: "some items have a
  // square box instead of an icon"). Where one of these has no colour in it, a small font with the newer ones is fetched
  // (tools/emoji_font.py); "cft-emoji" stands in every font list and does nothing until then. Resolves when the font can be used.
  function emojiFont(force) {
    try {
      var c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 36; g.textBaseline = 'middle'; g.font = "26px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
      var drawn = function (e) { g.clearRect(0, 0, 36, 36); g.fillStyle = '#000'; g.fillText(e, 2, 19); var d = g.getImageData(0, 0, 36, 36).data; for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 60 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 24) return true; return false; };
      if (!window.FontFace || (!force && ['\u{1F7E2}', '\u{1FA99}', '\u{1FA9F}', '\u{1FAD8}', '\u{1FAA9}', '\u{1FABF}', '\u{1FAE8}'].every(drawn))) return Promise.resolve(false);
      var f = new FontFace('cft-emoji', 'url(' + assetUrl('cft-emoji.woff2') + ')'), slow = new Promise(function (r) { setTimeout(r, 4000, false); });
      return Promise.race([slow, f.load().then(function (x) { document.fonts.add(x); return true; }, function () { return false; })]);
    } catch (e) { return Promise.resolve(false); }
  }
  var emoji = emojiFont(/[?&]emojifont=1/.test(location.search));
  // All files are asked for at once and still run in the order of the list (async = false); one after the other, each of the 60 cost
  // a trip to the server (2026-12-28). When one fails, those behind it ran without it: forget them, so "try again" runs them again.
  function chain(list, step) {   // step(done, all): for a bar
    var n = 0;
    return Promise.all(list.map(function (x) { return script(x).then(function () { if (step) step(++n, list.length); }); })).catch(function (e) {
      var i = 0; while (i < list.length && loaded[list[i]]) i++;
      list.slice(i).forEach(function (n) { delete loaded[n]; });
      throw e;
    });
  }
  var DATA = ['cft-content.js', 'cft-foes-mid.js', 'cft-quiz-data.js', 'cft-story-data.js', 'cft-rogues-data.js', 'cft-payback-data.js', 'cft-tale-data.js', 'cft-doing-data.js', 'cft-family-data.js', 'cft-grudge-data.js', 'cft-taxman-data.js', 'cft-club-data.js', 'cft-foes-late.js', 'cft-encore-data.js', 'cft-rubble-data.js', 'cft-rest-data.js', 'cft-bank-data.js', 'cft-villains-data.js', 'cft-tower-data.js', 'cft-parade-data.js', 'cft-spot-data.js', 'cft-blocks-data.js', 'cft-street-lines.js', 'cft-game.js'];
  var ALL = ['three.min.js', 'cft-volume.js', 'cft-water.js', 'cft-post.js', 'cft-windows.js', 'cft-gfx.js', 'cft-air.js', 'cft-drift.js', 'cft-bits.js', 'cft-looks.js', 'cft-faces.js', 'cft-hair.js', 'cft-cape.js', 'three-gltf.js', 'cft-content.js', 'cft-foes-mid.js', 'cft-quiz-data.js', 'cft-story-data.js', 'cft-rogues-data.js', 'cft-payback-data.js', 'cft-tale-data.js', 'cft-doing-data.js', 'cft-family-data.js', 'cft-grudge-data.js', 'cft-taxman-data.js', 'cft-club-data.js', 'cft-foes-late.js', 'cft-encore-data.js', 'cft-rubble-data.js', 'cft-rest-data.js', 'cft-bank-data.js', 'cft-villains-data.js', 'cft-tower-data.js', 'cft-parade-data.js', 'cft-spot-data.js', 'cft-blocks-data.js', 'cft-street-lines.js', 'cft-tiles.js', 'cft-addr.js', 'cft-levels.js', 'cft-streets.js', 'cft-street-acts.js', 'cft-crowd.js', 'cft-motion.js', 'cft-street-outfits.js', 'cft-clothes.js', 'cft-cast-outfits.js', 'cft-trees.js', 'cft-strike.js', 'cft-ground.js', 'cft-figures.js', 'cft-world.js', 'cft-ui.js', 'cft-fun.js', 'cft-rpg.js', 'cft-hero.js', 'cft-chaos.js', 'cft-camp.js', 'cft-wild.js', 'cft-roofs.js', 'cft-jokevo.js', 'cft-jokes.js', 'cft-finder.js', 'cft-snag-more.js', 'cft-snag.js', 'cft-npcvo.js', 'cft-voices.js', 'cft-city.js', 'cft-moves.js', 'cft-foes.js', 'cft-weird.js', 'cft-wacky.js', 'cft-aim.js', 'cft-blocks.js', 'cft-color.js', 'cft-story.js', 'cft-payback.js', 'cft-focus.js', 'cft-partner.js', 'cft-super.js', 'cft-street-moments.js', 'cft-rogues.js', 'cft-surprise.js', 'cft-inside.js', 'cft-cinema.js', 'cft-home.js', 'cft-tale.js', 'cft-life.js', 'cft-stunt.js', 'cft-wreck.js', 'cft-house.js', 'cft-build.js', 'cft-babies.js', 'cft-vo.js', 'cft-talevo.js', 'cft-show-scenes.js', 'cft-show.js', 'cft-cine.js', 'cft-dance.js', 'cft-learn.js', 'cft-debug.js', 'cft-doing.js', 'cft-family.js', 'cft-grudge.js', 'cft-taxman.js', 'cft-club.js', 'cft-encore.js', 'cft-rubble.js', 'cft-rest.js', 'cft-bank.js', 'cft-villains.js', 'cft-tower.js', 'cft-parade.js', 'cft-spot.js', 'cft-parts.js', 'cft-game.js'];

  function get(k, dflt) { try { var v = localStorage.getItem(STORE + k); return v == null ? dflt : JSON.parse(v); } catch (e) { return dflt; } }
  function set(k, v) { try { localStorage.setItem(STORE + k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } }
  function esc(s) { return String(s == null ? '' : s); }
  function money(n) { return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n || 0)).toLocaleString('en-US'); }
  function pct(v, max) { return Math.max(0, Math.min(100, max ? v / max * 100 : 0)); }
  function initials(name) {
    var p = String(name || '?').trim().split(/\s+/);
    return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }
  function ago(ms) {
    var s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    var steps = [[60, 'minute'], [24, 'hour'], [30, 'day'], [12, 'month'], [1e9, 'year']], n = s / 60;
    for (var i = 0; i < steps.length; i++) {
      if (n < steps[i][0]) { n = Math.floor(n); return n + ' ' + steps[i][1] + (n === 1 ? '' : 's') + ' ago'; }
      n = n / steps[i][0];
    }
    return '';
  }

  var CFT = window.CFT = {
    me: null,
    adopt: null,
    save: null,
    api: function (fn, args, quiet) {
      var host = window.CFT_HOST;
      if (!host) return Promise.reject(new Error('Not ready yet'));
      return Promise.resolve(host.call(fn, JSON.stringify(args || []), !!quiet)).then(function (text) {
        var r = JSON.parse(text);
        if (r.error) throw new Error(r.error);
        return r.result;
      });
    },
    // The server's backup copy of the map tiles (server_code/Tiles.py), used by the 3D world (cft-world.js).
    tiles: {
      archive: function (keys) { return CFT.api('tile_archive', [keys], true); },
      backup: function (key) { return CFT.api('tile_backup', [key], true); }
    },
    // How much bigger everything is drawn on a big screen (2026-12-24): 1 up to a laptop's window (1536 x 820), then in step
    // with the window, so 1080p, 1440p and 4K keep the same proportions. size = the player's "Interface size" (Settings).
    // Phones and small windows: always exactly 1. Zooming in with the browser still makes things bigger: z takes the
    // browser's zoom out of the window size. Never so big that less than 1024 x 560 is left to lay things out in.
    fit: function (w, h, size, z) {
      if (w <= 1000 || h <= 560 || !(window.CSS && CSS.supports && CSS.supports('zoom', '2'))) return 1;
      var auto = function (z) { return Math.max(1, Math.min(3, w * z / 1536, h * z / 820)); };
      var base = auto(1), k = auto(z || 1) * (size || 1);
      if (k > base) k = Math.max(base, Math.min(k, w / 1024, h / 560));
      return Math.abs(k - 1) < 0.02 ? 1 : Math.round(k * 1000) / 1000;
    },
    // The browser's own zoom (Ctrl +), 1 when unknown. Only the usual steps count: a docked side panel also makes the page narrower.
    browserZoom: function () {
      var z = window.outerWidth / Math.max(1, window.innerWidth), steps = [1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
      for (var i = 0; i < steps.length; i++) if (z >= steps[i] - 0.004 && z < steps[i] + 0.02) return steps[i];
      return 1;
    },
    data: function () { return chain(DATA); },
    // The published balance values (Admin > Balance): {path: number}. Never blocks the game: no answer = the defaults.
    balance: function () {
      return CFT.api('get_balance', [], true).then(function (r) { return (r && r.values) || {}; }, function () { return {}; });
    },
    wiki: function () { return chain(['cft-content.js', 'cft-foes-mid.js', 'cft-game.js', 'cft-wiki.js']); },
    // Admin > Balance (client_code/Pages/Admin): the wiki of characters and numbers, editable live (cft-wiki.js)
    mountWiki: function (root) {
      var ctl = { destroy: function () { if (ctl.w) ctl.w.destroy(); ctl.w = null; ctl.dead = true; } };
      ctl.ready = CFT.wiki().then(function () { if (!ctl.dead) ctl.w = window.CFTWiki.mount(root, { api: CFT.api }); }, function (e) {
        root.textContent = (e && e.message) || 'The wiki could not load. Check your connection and try again.';
      });
      return ctl;
    },
    emojiFont: emojiFont,
    load: function (step) { return emoji.then(function () { return chain(ALL, step); }); },   // the 3D icons are drawn once: the font first
    warm: function () {   // the visitor is about to play: have the engine's files come already, without running them yet
      if (CFT._warm) return; CFT._warm = true;
      ALL.forEach(function (n) { if (loaded[n]) return; var l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = assetUrl(n); document.head.appendChild(l); });
    },
    load3d: function () { return chain(['three.min.js', 'three-gltf.js', 'cft-honk.js']); },   // the live goose on the landing page (cft-land.js)
    key: function () { return 'save.' + (CFT.me ? CFT.me.id : 'guest'); },
    local: function (who) { return get(who ? 'save.' + who : CFT.key(), null); },
    // The player's save: the server copy for signed-in players (or this device's copy if it is newer), else this device's.
    loadSave: function () {
      var local = CFT.local();
      if (!CFT.me) return Promise.resolve(local);
      return CFT.api('get_save', [], true).then(function (r) {
        var srv = r && r.save;
        if (srv && local && (local.updated || 0) > (srv.updated || 0) + 1000) { CFT.push(local, true); return local; }
        if (srv) { set(CFT.key(), srv); return srv; }
        if (local) { CFT.push(local, true); return local; }
        var guest = CFT.local('guest');
        if (guest) { CFT.adopt = guest; }  // a game played before signing in: the page offers to keep it
        return null;
      }, function (e) {
        // Server unreachable: play this device's copy. With no copy here, don't start a blank life (its first
        // sync would overwrite the real save on the server): fail so the page says so.
        if (local) return local;
        throw new Error('Your saved game could not be loaded (' + ((e && e.message) || 'no connection') + '). Check your connection and try again.');
      });
    },
    // Called by the game whenever something changes (debounced there). Writes locally at once, to the server every 20 s.
    persist: function (save, reason) {
      if (CFT.wiping) return;  // "Start over" in progress: the old life must not write itself back
      set(CFT.key(), save);
      if (!CFT.me) return;
      var now = Date.now();
      if (reason === 'exit' || reason === 'now' || now - (CFT._last || 0) > 20000) CFT.push(save);
      else { clearTimeout(CFT._t); CFT._t = setTimeout(function () { CFT.push(save); }, 20000 - (now - CFT._last)); }
    },
    push: function (save, quiet) {
      if (!CFT.me || CFT.wiping) return Promise.resolve();
      CFT._last = Date.now();
      clearTimeout(CFT._t);
      return CFT.api('put_save', [save], true).then(function (r) { CFT.lastSync = Date.now(); return r; },
        function (e) { if (!quiet) console.warn('save', e && e.message); });
    },
    // "Start over": forget the life everywhere. Call it with saving already stopped (CFT.wiping) and the game torn
    // down, or the game's last "exit" save writes the old life straight back (the 2026-11-23 bug). Also clears this
    // device's guest life (or loadSave would offer it back as "a game played before signing in"), the photos and the
    // creature snapshots.
    reset: function () {
      clearTimeout(CFT._t);
      var who = CFT.me ? CFT.me.id : 'guest';
      [CFT.key(), 'save.guest', 'photos.' + who].forEach(function (k) { try { localStorage.removeItem(STORE + k); } catch (e) { /* blocked */ } });
      try { localStorage.removeItem('cityfuntime.dexpics.' + who); } catch (e) { /* blocked */ }
      CFT.save = null; CFT.adopt = null;
      return CFT.me ? CFT.api('reset_save', [], true) : Promise.resolve();
    },
    photos: function () { return get('photos.' + (CFT.me ? CFT.me.id : 'guest'), []); },
    addPhoto: function (url, meta) {
      var list = CFT.photos();
      list.unshift({ url: url, caption: meta.caption, day: meta.day, street: meta.street, at: Date.now() });
      while (list.length > 24) list.pop();
      set('photos.' + (CFT.me ? CFT.me.id : 'guest'), list);
    },
    money: money,

    // ---- for the Forms pages: load content + the save once, then ask for plain JSON views of it
    prepare: function () {
      return CFT.data().then(function () {
        return CFT.loadSave().catch(function (e) { console.warn('save', e && e.message); return null; });  // pages only read it
      }).then(function (s) {
        CFT.save = s ? window.CFTGame.migrate(s) : null;
        return true;
      });
    },
    track: function (id) {
      var s = CFT.save;
      if (!s) return false;
      s.track = id; s.updated = Date.now();
      CFT.persist(s, 'now');
      return true;
    },
    viewJSON: function (name, arg) { return JSON.stringify(VIEWS[name](CFT.save, arg)); },

    // ---- the 3D game (Components/Game): hooks = {exit(), reload()} from Python
    mountGame: function (root, hooks) {
      var game = null, dead = false;
      function hide() { if (document.hidden && game && game.G.saveNow) game.G.saveNow('now'); }
      document.addEventListener('visibilitychange', hide);
      var ctl = {
        destroy: function () {
          dead = true;
          document.removeEventListener('visibilitychange', hide);
          if (game) game.destroy();
          game = null; window.CFT_GAME = null;
        }
      };
      var balance = {}, bar = root.querySelector('.cf-load'), step = function (n, all) { if (bar) { bar.classList.add('is-known'); bar.style.setProperty('--p', Math.round(n / all * 100)); } };
      ctl.ready = CFT.load(step).then(function () { return CFT.balance().then(function (b) { balance = b || {}; }); }).then(function () { return CFT.loadSave(); }).then(function (save) {
        if (dead) return;
        if (!save && CFT.adopt) { save = CFT.adopt; CFT.adopt = null; CFT.push(save); }
        root.innerHTML = '';
        game = window.CFTGame.mount(root, {
          save: save, me: CFT.me, balance: balance,
          onSave: function (s, reason) { CFT.persist(s, reason); },
          onPhoto: function (url, meta) { CFT.addPhoto(url, meta); },
          onExit: function () { hooks.exit(); },
          onReset: function () {
            CFT.wiping = true;  // no more saves from the old life, not even the one destroy() makes on the way out
            if (game) { game.destroy(); game = null; window.CFT_GAME = null; }
            CFT.reset().then(function () { CFT.wiping = false; hooks.reload(); }, function (e) {
              CFT.wiping = false;
              alert('Your life could not be wiped on the server (' + ((e && e.message) || 'no connection') + '). Please try again.');
              hooks.reload();
            });
          }
        });
        window.CFT_GAME = game;
      }, function (e) {
        if (dead) return;
        root.innerHTML = '';
        var p = document.createElement('p');
        p.className = 'cft-fail';
        p.textContent = (e && e.message) || 'The city couldn\'t load. Check your connection and try again.';
        root.appendChild(p);
      });
      return ctl;
    }
  };

  // The Anvil pages and dialogs grow with the window too (--pg in app.css); the game does its own (cft-ui.js U.fit).
  function fitPages() { document.documentElement.style.setProperty('--pg', CFT.fit(window.innerWidth, window.innerHeight, 1, CFT.browserZoom())); }
  fitPages();
  window.addEventListener('resize', fitPages);

  // ------------------------------------------------------------------ plain JSON views for the Forms pages
  // GTA-style disclosure (2026-11-17): a locked mission is only named when everything it needs is done or under way
  // (one step away); further ones stay "???" until you get there.
  function mystery(id, stat, save) {
    var G = window.CFTGame, M = G.MISSION[id], req = (M && M.req && M.req.m) || [];
    if (stat && stat[id] !== 'locked') return false;
    for (var i = 0; i < req.length; i++) {
      var r = req[i], s = stat ? stat[r] : (save && save.m[r] ? save.m[r].s : (save && G.MISSION[r] && G.reqMet(save, G.MISSION[r]) ? 'open' : 'locked'));
      if (s === 'locked' || s == null) return true;
    }
    return false;
  }
  function stepText(s, id, M) {
    var ms = s.m[id], st = M.steps[ms.st] || {}, bf = s.pref === 'bf';
    var left = st.do === 'deliver' ? (st.n || 1) - (ms.p || 0) : '';
    return String(st.text || '').replace(/\{place\}/g, (ms.tg && ms.tg.name) || 'a spot nearby').replace(/\{n\}/g, left)
      .replace(/\{pt\}/g, bf ? 'boyfriend' : 'girlfriend').replace(/\{kid\}/g, s.kids[0] ? s.kids[0].name : 'your kid').replace(/\{name\}/g, s.name)
      .replace(/\{he\}/g, bf ? 'he' : 'she').replace(/\{him\}/g, bf ? 'him' : 'her').replace(/\{his\}/g, bf ? 'his' : 'her');
  }
  function stepLabel(st, s) {
    var t = (st.text || st.do).replace(/\{place\}/g, 'a nearby spot').replace(/\{n\}/g, st.do === 'story' ? st.n || '' : '').replace(/\{pt\}/g, s && s.pref === 'bf' ? 'boyfriend' : 'girlfriend')
      .replace(/\{kid\}/g, s && s.kids[0] ? s.kids[0].name : 'your kid').replace(/\{he\}/g, 'they').replace(/\{him\}|\{his\}/g, 'them').replace(/\{name\}/g, s ? s.name : 'you');
    return t.replace(/\s*\(\s*left\)/, '');
  }
  function openCount(s) {
    return window.CFT_DATA.MISSIONS.filter(function (m) { return !s.m[m.id] && window.CFTGame.reqMet(s, m) || (s.m[m.id] && s.m[m.id].s === 'open'); }).length;
  }
  var STATUS = { done: 'Done', active: 'Active', open: 'New', locked: 'Locked' };

  var VIEWS = {
    life: function (s) {
      var G = window.CFTGame, D = window.CFT_DATA;
      if (!s) {
        var a = CFT.adopt;
        return { welcome: true, adopt: a ? { name: a.name || 'Player', level: G.levelOf(a.xp || 0) } : null };
      }
      var S = G.summary(s), lv = S.level, x0 = G.xpAt(lv), x1 = G.xpAt(lv + 1);
      var track = s.track && s.m[s.track] && s.m[s.track].s === 'active' ? s.track : null;
      var M = track ? (G.MISSION[track] || (s.dyn || {})[track]) : null;
      var apt = D.APARTMENTS[s.apt.tier] || D.APARTMENTS[0];
      var love;
      if (s.partner) {
        love = { title: D.CAST[s.partner].e + ' ' + D.CAST[s.partner].n, sub: s.married ? 'Married 💒' : s.engaged ? 'Engaged 💍' : 'Your ' + (s.pref === 'bf' ? 'boyfriend' : 'girlfriend') };
      } else love = { title: '', sub: 'Single, for now. Nonna Rosa has opinions about that.' };
      love.kids = (s.kids || []).map(function (k, i) { return { text: (window.CFT_DATA.calc.baby(s, i) ? '👶' : '🧒') + ' ' + esc(k.name), tone: '' }; });
      love.pets = (s.pets || []).map(function (p) { return { text: (p.kind === 'dog' ? '🐕' : '🐈') + ' ' + esc(p.name), tone: '' }; });
      // street life (cft-fun.js): sweethearts around town, the cardboard crown, monsters bonked
      var fun = s.fun || {}, bonks = (s.counters || {}).bonks || 0;
      (fun.crushes || []).forEach(function (c) { love.pets.push({ text: '💕 ' + esc(c.name), tone: 'pink' }); });
      if (fun.king) love.pets.push({ text: '👑 ' + esc(fun.king) + ' of the Streets', tone: 'gold' });
      else if (fun.hearts) love.pets.push({ text: '🧡 ' + fun.hearts + ' street hearts', tone: '' });
      if (bonks) love.pets.push({ text: '👾 ' + bonks + ' monsters bonked', tone: 'grape' });
      var rp = s.rpg || {}, ach = window.CFT_DATA.RPG ? window.CFT_DATA.RPG.ACH.reduce(function (a, x) { return a + ((rp.ach || {})[x.id] ? x.pts : 0); }, 0) : 0;
      if (rp.title) love.pets.push({ text: '🎖️ ' + esc(s.name) + ', ' + esc(rp.title), tone: 'gold' });
      if (ach) love.pets.push({ text: '🏆 ' + ach + ' achievement points', tone: '' });
      return {
        welcome: false, name: s.name, initials: initials(s.name), sub: '⭐ Level ' + lv + ' · Day ' + s.day + ' · ' + (S.home || ''),
        xp: pct(s.xp - x0, x1 - x0), money: money(s.money), worth: 'Net worth ' + money(S.worth),
        now: M ? { on: true, title: M.title, text: 'Step ' + (s.m[track].st + 1) + ' of ' + M.steps.length + ': ' + stepText(s, track, M) }
          : { on: false, title: 'Free roaming', text: (openCount(s) === 1 ? '1 person in the neighbourhood has' : openCount(s) + ' people in the neighbourhood have') + ' a mission for you.' },
        home: { e: apt.e, title: apt.n, label: s.apt.label || '', note: (apt.rent ? money(apt.rent) + ' rent / day' : 'Owned, no rent') + ' · +' + apt.happy + ' 😊' },
        love: love,
        stats: D.STATS.map(function (st) { var v = s.stats[st.id] || 0; return { e: st.e, name: st.name, pct: pct(v % 1, 1), value: String(Math.floor(v)), tone: 'mint' }; })
          .concat([{ e: '😊', name: 'Happiness', pct: pct(s.happy, 100), value: Math.round(s.happy) + '%', tone: 'pink' }]),
        friends: Object.keys(s.friends || {}).map(function (id) { var c = D.CAST[id] || { e: '🙂', n: id }; return { e: c.e, title: c.n, sub: D.FRIEND_PERKS[id] || '' }; }),
        biz: Object.keys(s.biz || {}).map(function (id) {
          var d = G.BIZ[id] || { e: '💼', n: id }, b = s.biz[id];
          return { e: d.e, title: b.name + ' ' + '★'.repeat(b.lvl || 1), sub: d.n + (b.mgr ? ' · managed' : '') };
        }),
        turfs: S.turfs + ' block' + (S.turfs === 1 ? '' : 's') + ' won',
        turfsNote: S.turfs ? 'The crews have respect for you. Watch for rival tags.' : 'Pigeon Mafia, Skate Rats, Bingo Grannies... Every block has a crew to win over.',
        stickers: S.stickers + ' / ' + S.stickersTotal + ' stickers', stickersPct: pct(S.stickers, S.stickersTotal),
        missions: S.missions + ' of ' + S.missionsTotal + ' missions done',
        diary: (s.log || []).slice(0, 16).map(function (l) { return { e: esc(l.e), text: esc(l.t), day: 'Day ' + l.d }; }),
        saved: 'Saved ' + (s.updated ? ago(s.updated) : 'just now')
      };
    },
    quests: function (s, filter) {
      var G = window.CFTGame, D = window.CFT_DATA, board = G.missionBoard(s), all = [];
      board.forEach(function (c) { all = all.concat(c.missions); });
      var stat = {}; all.forEach(function (m) { stat[m.id] = m.status; });
      var counts = { all: all.length };
      ['active', 'open', 'done', 'locked'].forEach(function (k) { counts[k] = all.filter(function (m) { return m.status === k; }).length; });
      return {
        lead: D.MISSIONS.length + ' missions across ' + D.CHAPTERS.length + ' chapters. Missions happen at real places around your home.',
        started: !!s, counts: counts,
        chapters: board.map(function (c) {
          var list = c.missions.filter(function (m) { return filter === 'all' || m.status === filter; });
          var done = c.missions.filter(function (m) { return m.status === 'done'; }).length;
          return {
            e: c.ch.e, title: (c.ch.id < 10 ? 'Chapter ' + c.ch.id + ': ' : '') + c.ch.n, blurb: c.ch.blurb || '',
            count: done + ' / ' + c.missions.length, pct: pct(done, c.missions.length),
            missions: list.map(function (m) {
              if (mystery(m.id, stat)) return { id: m.id, e: '❔', title: '???', sub: 'A story for later. Keep playing.', status: m.status, label: STATUS[m.status] };
              return { id: m.id, e: m.status === 'locked' ? '🔒' : m.giver.e, title: m.title, sub: m.giver.n + (m.tracked ? ' · 🎯 tracking' : ''),
                status: m.status, label: STATUS[m.status] };
            })
          };
        }).filter(function (c) { return c.missions.length; })
      };
    },
    mission: function (save, id) {
      var G = window.CFTGame, D = window.CFT_DATA, M = G.MISSION[id], c = D.CAST[M.giver];
      var st = save && save.m[id], status = st ? st.s : (save && G.reqMet(save, M) ? 'open' : 'locked');
      if (status === 'locked' && mystery(id, null, save)) return { id: id, e: '❔', title: '???', who: 'Someone you have not met yet', status: status, reqs: ['🔒 Finish the missions before it first'],
        quote: '"Keep playing. This part of the story shows itself when you get closer."', steps: [], rewards: [], canTrack: false };
      var cur = st && st.s === 'active' ? st.st : st && st.s === 'done' ? 99 : -1;
      var req = M.req || {}, reqs = [];
      (req.m || []).forEach(function (r) { var x = G.MISSION[r]; reqs.push((save && save.m[r] && save.m[r].s === 'done' ? '✅ ' : '⬜ ') + (x ? x.title : r)); });
      if (req.lvl) reqs.push('⭐ Level ' + req.lvl);
      if (req.partner) reqs.push('💘 Be in a relationship');
      if (req.stat) Object.keys(req.stat).forEach(function (k) { reqs.push('📊 ' + k + ' ' + req.stat[k]); });
      if (!save) reqs.unshift('🎮 Start a game: press Play and move in');
      var r = G.payOf(save, M.reward), out = [];
      if (r.money) out.push({ text: '💵 ' + money(r.money), tone: 'gold' });
      if (r.xp) out.push({ text: '⭐ ' + G.xpPay(save, r.xp) + ' XP', tone: 'grape' });
      Object.keys(r.stats || {}).forEach(function (k) { var x = D.STATS.filter(function (y) { return y.id === k; })[0] || { e: '📊', name: k }; out.push({ text: x.e + ' +' + r.stats[k] + ' ' + x.name, tone: '' }); });
      Object.keys(r.items || {}).forEach(function (k) { if (r.items[k] > 0 && D.ITEMS[k]) out.push({ text: D.ITEMS[k].e + ' ' + D.ITEMS[k].n, tone: '' }); });
      if (r.friend) out.push({ text: '🤝 New friend', tone: 'pink' });
      if (r.partner) out.push({ text: '💘 Love', tone: 'pink' });
      if (r.married) out.push({ text: '💒 Wedding', tone: 'pink' });
      if (r.kid) out.push({ text: '👶 Baby', tone: 'pink' });
      if (r.happy) out.push({ text: '😊 +' + r.happy, tone: '' });
      return {
        id: id, e: c.e, title: M.title, who: c.n + ' · ' + c.role, status: status, reqs: reqs,
        quote: '"' + String(M.intro[0] || '').replace(/^[^:]{2,24}:\s/, '').replace(/\{place\}/g, 'a place nearby').replace(/\{name\}/g, save ? save.name : 'friend') + '"',
        steps: M.steps.map(function (x, i) { return { text: stepLabel(x, save), state: i < cur ? 'done' : i === cur ? 'now' : '' }; }),
        rewards: out, canTrack: status === 'active' && !!save && save.track !== id
      };
    },
    album: function (s) {
      var G = window.CFTGame, D = window.CFT_DATA, st = (s && s.stickers) || {};
      var have = Object.keys(st).filter(function (k) { return st[k] > 0; }).length, total = G.STICKERS.length;
      return {
        lead: have + ' of ' + total + ' stickers. Find sticker packs 🎴 on the street, buy them at bookshops and gift shops, or chat with strangers. Each full set gives a bonus forever.',
        pct: pct(have, total),
        sets: D.STICKER_SETS.map(function (set) {
          var done = set.items.every(function (x) { return st[x[0]] > 0; });
          return {
            title: set.n + (set.rare ? ' ✨' : ''), bonus: (done ? '✅ ' : '🎁 ') + set.bonusText, done: done,
            stickers: set.items.map(function (x, i) { var n = st[x[0]] || 0; return { e: n > 0 ? x[1] : '?', got: n > 0, count: n > 1 ? '×' + n : '', name: x[2], odd: i % 2 === 1 }; })
          };
        }),
        photos: CFT.photos().map(function (p) { return { url: p.url, caption: p.caption || '', meta: 'Day ' + p.day + (p.street ? ' · ' + p.street : '') }; })
      };
    }
  };
})();
