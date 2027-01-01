/* The landing page's little game (#landing): the hero from the real engine runs over the page's own pictures and bonks
   the monsters standing on them. Scrolling down is one day in your city: the hours of .land-day pass (one street, one camera),
   the clock in the corner follows, and a clip plays while you can see it.
     CFTLand.mount(root) / unmount()     client_code/Pages/Landing
     data-ledge="from,to"  the top edge of this element is ground, between these two parts of its width
     data-mons="duck,cone" who stands there first      data-hour="from,to": the clock
   Pictures: land-figures.webp + .json (tools/live/landing_shots.py takes them, landing_pack.py packs them).
   The goose at the top starts as a picture and comes alive (wake, cft-honk.js).
   Pictures carry data-src / data-srcset / data-poster / data-bg and are fetched here when they are about a screen and a half away
   (fetchPic); the hours of the day one after the other, as soon as the hero is there or you scroll. The hero itself is on the screen
   before this page exists (CFT_FIRST, the script in anvil.yaml's head) and is handed over in mount.
   Reduced motion or data saver: nothing moves, the clips get play buttons, the day is one picture and a list.
   Knobs: T below. */
(function () {
  var T = {
    unit: 70, unitPhone: 48,        // pixels a metre
    run: 6.2, walk: 0.8, chase: 1.7, // metres a second: hero, monsters strolling, monsters coming at you
    reach: 1.75,                    // metres a swing reaches
    again: 6.5, most: 3,            // seconds before another one shows up on a cleared ledge; the most by themselves
    crowd: 14                       // the most at once, clicks included
  };
  var KIND = { duck: 1, rat: 1, cone: 1, tomato: 1, goose: 1, bin: 2, cart: 2, hermit: 2, pothole: 2, stoplight: 3 };
  var WORDS = { chicken: ['SQUEAK!', 'BONK!', 'SQUAWK!'], guitar: ['KERRANG!', 'TWANG!', 'ENCORE!'] };
  var SWING = { chicken: [0.22, 0.68, 1.16], guitar: [0.2] };
  var on = null;

  function Land(root) {
    var self = this, still = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
    var data = null, sheet = null, layer = null, hud = null, ledges = [], mons = [], bits = [], hero = null, raf = 0, last = 0, U = 60, dead = false, paused = still, count = 0, off = [], measureT = 0, live = null;
    var listen = function (el, ev, fn, o) { el.addEventListener(ev, fn, o); off.push(function () { el.removeEventListener(ev, fn, o); }); };
    var rnd = function (a, b) { return a + Math.random() * (b - a); }, pick = function (a) { return a[Math.random() * a.length | 0]; }, clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

    var hoursNow = function () {};

    /* ---- "it is coming": a small sign on anything that is not there yet (.cf-wait in app.css) ---- */
    function sign(el, text) { if (el._wait) return; var s = el._wait = document.createElement('span'); s.className = 'cf-wait'; s.setAttribute('role', 'status'); s.textContent = text; el.appendChild(s); }
    function unsign(el) { clearTimeout(el._waitT); if (el._wait) el._wait.remove(); el._wait = null; }
    function soon(el, text, ms) { clearTimeout(el._waitT); el._waitT = setTimeout(function () { if (!dead) sign(el, text); }, ms); }   // only when it takes longer than a blink
    function fetchPic(im) {   // an <img data-src>, with the phone's <source data-srcset> beside it
      if (!im.dataset.src) return; var so = im.parentNode.querySelector('source[data-srcset]'); if (so) { so.srcset = so.dataset.srcset; so.removeAttribute('data-srcset'); }
      if (im.dataset.srcset) im.srcset = im.dataset.srcset; im.src = im.dataset.src; im.removeAttribute('data-srcset'); im.removeAttribute('data-src');
    }
    function fetchBlob(el, url, use) {   // a clip's first picture, or one sheet many elements show: fetched once, with a sign until it is there
      sign(el, 'Loading the picture'); fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) { if (dead) return; var u = URL.createObjectURL(b); off.push(function () { URL.revokeObjectURL(u); }); use(u); unsign(el); }).catch(function () { unsign(el); if (!dead) use(url); });
    }
    function near(el) {
      if (el.dataset.bg) { var bg = '_/theme/' + el.dataset.bg; el.removeAttribute('data-bg'); fetchBlob(el, bg, function (u) { el.style.setProperty('--pic', 'url("' + new URL(u, document.baseURI).href + '")'); }); }
      else if (el.dataset.poster) { var ps = el.dataset.poster; el.removeAttribute('data-poster'); fetchBlob(el.parentNode, ps, function (u) { el.poster = u; }); }
      else fetchPic(el);
    }
    function pictures() {
      var hours = [].slice.call(root.querySelectorAll('.land-stage img')), io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); near(e.target); } }); }, { rootMargin: '150% 0px' });
      off.push(function () { io.disconnect(); });
      root.querySelectorAll('.land-shot img, img.land-art').forEach(function (im) {
        var el = im.closest('.land-shot, .land-stage, section'); if (el.classList.contains('lp-hero')) { fetchPic(im); return; }   // the goose has its own sign (goose below)
        if (im.complete && im.naturalWidth) return; var done = function () { unsign(el); }; listen(im, 'load', done); listen(im, 'error', done); sign(el, 'Loading the picture');
        if (hours.indexOf(im) < 0) io.observe(im);
      });
      root.querySelectorAll('[data-poster], [data-bg]').forEach(function (el) { io.observe(el); });
      if (still) { if (hours[3]) fetchPic(hours[3]); return; }   // the day is one picture then (.is-still in app.css)
      var n = 0, next = function () { var im = hours[n++]; if (!im || dead) return; listen(im, 'load', next); listen(im, 'error', next); fetchPic(im); }, begun = false, begin = function () { if (begun || dead) return; begun = true; next(); next(); };
      hoursNow = begin; listen(window, 'scroll', begin, { passive: true }); setTimeout(begin, 4000);
      root.querySelectorAll('video[data-src]').forEach(function (v) {
        var el = v.parentNode; if (still) return;
        listen(v, 'play', function () { if (v.readyState < 3) soon(el, 'Loading the clip', 250); }); listen(v, 'waiting', function () { soon(el, 'Loading the clip', 250); });
        ['playing', 'pause', 'error'].forEach(function (ev) { listen(v, ev, function () { unsign(el); }); });
      });
    }
    var top = root.querySelector('.lp-hero'), goose = function (on) { if (!top) return; if (on) sign(top, 'The goose is waking up...'); else unsign(top); };

    /* ---- the clips: fetched when they are about one screen away, playing while you see them ---- */
    var vids = [];
    function clips() {
      vids = [].slice.call(root.querySelectorAll('video[data-src]')); vids.forEach(function (v) { v.muted = true; if (still) { v.controls = true; v.src = v.dataset.src; } }); if (still) return;
      var near = new IntersectionObserver(function (es) { es.forEach(function (e) { var v = e.target; if (e.isIntersecting && !v.getAttribute('src')) { v.preload = 'auto'; v.src = v.dataset.src; } }); }, { rootMargin: '100% 0px' });
      var seen = new IntersectionObserver(function (es) { es.forEach(function (e) { var v = e.target; v._seen = e.isIntersecting; if (!v._seen) v.pause(); else if (!paused) v.play().catch(function () {}); }); }, { threshold: 0.2 });
      vids.forEach(function (v) { near.observe(v); seen.observe(v); }); off.push(function () { near.disconnect(); seen.disconnect(); });
    }

    /* ---- one street, one camera: the hours pass as you scroll, and the clock in the corner says what time it is ---- */
    function day() {
      var el = root.querySelector('.land-day'); if (still) { root.classList.add('is-still'); return; } if (!el) return;
      var st = el.firstElementChild, pics = el.querySelectorAll('picture'), says = el.querySelectorAll('.land-says li'), H = el.dataset.hours.split(',').map(Number), n = H.length, now = -1, queued = false;
      var clock = document.createElement('div'); clock.className = 'land-clock'; clock.setAttribute('aria-hidden', 'true'); clock.innerHTML = '<i></i><span></span>'; root.appendChild(clock); off.push(function () { clock.remove(); });
      var marks = [].map.call(root.querySelectorAll('[data-hour]'), function (e) { return { el: e, h: e.dataset.hour.split(',').map(Number) }; }), shown = '';
      function tick() {
        queued = false; if (dead) return; var mid = innerHeight / 2, r = el.getBoundingClientRect(), hour = null, room = r.height - st.getBoundingClientRect().height, p = clamp(-r.top / room, 0, 1) * (n - 1), k = Math.min(n - 2, Math.floor(p)), t = clamp((p - k - 0.28) / 0.44, 0, 1); t = t * t * (3 - 2 * t);
        for (var i = 1; i < n; i++) pics[i].style.opacity = i <= k ? 1 : i === k + 1 ? t : 0;   // each hour fades in over the one before: always a whole picture underneath
        var s = Math.round(p); if (s !== now) { now = s; says.forEach(function (li, i) { li.classList.toggle('on', i === s); }); }
        if (r.top < mid && r.bottom > mid) hour = H[k] + (H[k + 1] - H[k]) * t;
        else { var a = null, b = null, ay = 0, by = 0; marks.forEach(function (m) { var q = m.el.getBoundingClientRect(); [[q.top, m.h[0]], [q.bottom, m.h[1]]].forEach(function (e) { if (e[0] <= mid) { a = e[1]; ay = e[0]; } else if (b === null) { b = e[1]; by = e[0]; } }); }); hour = a === null ? b : b === null ? a : a + (b - a) * (mid - ay) / Math.max(1, by - ay); }
        var h = ((hour % 24) + 24) % 24, txt = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 12) * 5).padStart(2, '0'); if (txt === shown) return; shown = txt;
        clock.lastChild.textContent = txt; clock.firstChild.style.setProperty('--sun', ((h - 12) * 15).toFixed(1) + 'deg'); clock.className = 'land-clock' + (h > 20.3 || h < 5.4 ? ' night' : h > 17 || h < 7 ? ' gold' : '');
      }
      var ask = function () { if (!queued) { queued = true; requestAnimationFrame(tick); } }; listen(window, 'scroll', ask, { passive: true }); listen(window, 'resize', ask); tick();
    }

    /* ---- the ground ---- */
    function measure() {
      var R = root.getBoundingClientRect(); U = innerWidth < 760 ? T.unitPhone : T.unit;
      ledges.forEach(function (l) { var r = l.el.getBoundingClientRect(), w = r.width; l.top = r.top - R.top; l.y = l.top; l.l = r.left - R.left; l.x1 = l.l + w * l.from + U * 0.3; l.x2 = l.l + w * l.to - U * 0.3; });
      self.w = R.width; self.h = R.height;
    }
    function view() { var t = -root.getBoundingClientRect().top; return { t: t, b: t + innerHeight, h: innerHeight }; }

    /* ---- a figure: one small canvas that moves over the page ---- */
    function Fig(size) {
      this.c = document.createElement('canvas'); this.g = this.c.getContext('2d'); this.size = size || 1; this.x = this.y = 0; this.dir = 1; this.mv = 'idle'; this.t = 0; this.rot = 0; this.a = 1; layer.appendChild(this.c); this.fit();
    }
    Fig.prototype.fit = function () { var d = Math.min(2, devicePixelRatio || 1); this.W = 4.4 * U * this.size; this.H = 3.5 * U * this.size; this.c.width = this.W * d; this.c.height = this.H * d; this.c.style.width = this.W + 'px'; this.c.style.height = this.H + 'px'; this.d = d; this.key = ''; this.u = U; };
    Fig.prototype.play = function (mv, t) { if (this.mv !== mv || t != null) { this.mv = mv; this.t = t || 0; } };
    Fig.prototype.done = function () { var m = data.moves[this.mv]; return !m.loop && this.t * m.fps >= m.f.length; };
    Fig.prototype.draw = function () {
      if (this.u !== U) this.fit();
      var m = data.moves[this.mv], n = m.f.length, i = Math.floor(this.t * m.fps); i = m.loop ? i % n : Math.min(n - 1, i);
      var key = this.mv + i + this.dir, g = this.g, f = m.f[i];
      if (key !== this.key) { this.key = key; var k = U * this.d * this.size / m.m; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); g.setTransform(this.dir * k, 0, 0, k, this.c.width / 2, this.c.height * 0.82); g.imageSmoothingQuality = 'high'; g.drawImage(sheet, f[0], f[1], f[2], f[3], f[4], f[5], f[2], f[3]); }
      this.c.style.transform = 'translate3d(' + (this.x - this.W / 2).toFixed(1) + 'px,' + (this.y - this.H * 0.82).toFixed(1) + 'px,0)' + (this.rot ? ' rotate(' + this.rot.toFixed(2) + 'rad)' : '');
      if (this.a !== this.a0) { this.a0 = this.a; this.c.style.opacity = this.a; }
    };
    Fig.prototype.gone = function () { this.c.remove(); };

    /* ---- monsters ---- */
    function add(kind, l, x, y) {
      if (mons.length >= T.crowd) return null;
      var m = new Fig(1.12); m.kind = kind; m.play(kind, Math.random() * 2); m.l = l; m.x = clamp(x, l.x1, l.x2); m.y = y == null ? l.y : y; m.vy = 0; m.vx = 0; m.hp = KIND[kind] || 1; m.dir = Math.random() < 0.5 ? 1 : -1; m.fall = y != null; m.wait = 0; m.push = 0; mons.push(m); return m;
    }
    function fill(l) { l.met = true; l.mons.forEach(function (k, i) { add(k, l, l.x2 - (l.x2 - l.x1) * (0.08 + i * 0.2)); }); }
    function here(l) { return mons.filter(function (m) { return m.l === l && !m.out && !m.fall; }); }
    function monTick(m, dt, h) {
      m.t += dt * (m.out ? 0.3 : m.near ? 1.5 : 1);
      if (m.out) { m.vy += 26 * U * dt / 1.4; m.x += m.vx * dt; m.y += m.vy * dt; m.rot += m.spin * dt; m.age += dt; m.a = m.age > 0.75 ? Math.max(0, 1 - (m.age - 0.75) / 0.35) : 1; if (m.age > 1.1) { m.gone(); mons.splice(mons.indexOf(m), 1); } return; }
      if (m.fall) { m.vy += 22 * U * dt; m.y += m.vy * dt; if (m.y >= m.l.y) { m.y = m.l.y; m.fall = false; m.vy = 0; puff(m.x, m.y); } return; }
      m.y = m.l.y; m.near = false;
      if (m.push) { m.x = clamp(m.x + m.push * dt, m.l.x1, m.l.x2); m.push *= Math.pow(0.002, dt); if (Math.abs(m.push) < 8) m.push = 0; return; }
      if (h && h.l === m.l && h.st !== 'air') { var d = h.x - m.x; m.dir = d > 0 ? 1 : -1; if (Math.abs(d) > 1.15 * U && Math.abs(d) < 7 * U) { m.x += m.dir * T.chase * U * dt; m.near = true; } return; }
      m.wait -= dt; if (m.wait < 0) { m.x += m.dir * T.walk * U * dt; if (m.x > m.l.x2) { m.dir = -1; m.wait = rnd(0, 0.8); } if (m.x < m.l.x1) { m.dir = 1; m.wait = rnd(0, 0.8); } m.x = clamp(m.x, m.l.x1 - 2, m.l.x2 + 2); }
    }

    /* ---- words, coins and dust: small elements with a CSS flight ---- */
    function bit(cls, x, y, text, o) {
      if (bits.length > 60) return; var b = document.createElement('span'); b.className = 'land-bit ' + cls; if (text) b.textContent = text; b.style.left = x + 'px'; b.style.top = y + 'px'; for (var k in o || {}) b.style.setProperty(k, o[k]);
      layer.appendChild(b); bits.push(b); b.addEventListener('animationend', function () { b.remove(); bits.splice(bits.indexOf(b), 1); });
    }
    function puff(x, y) { for (var i = 0; i < 4; i++) bit('dust', x, y, '', { '--x': rnd(-46, 46) + 'px', '--y': rnd(-26, -4) + 'px' }); }
    function hit(m, w) {
      m.hp--; var y = m.y - U * 0.9; bit('ring', m.x, y); bit('word', m.x, y - U * 0.9, pick(WORDS[w]), { '--r': rnd(-10, 10) + 'deg' });
      if (m.hp > 0) { m.push = hero.dir * 5 * U; return; }
      m.out = true; m.age = 0; m.vx = hero.dir * rnd(5, 9) * U; m.vy = -rnd(8, 11) * U; m.spin = hero.dir * rnd(7, 13); count++;
      for (var i = 0; i < 6; i++) bit(i % 2 ? 'coin' : 'star', m.x, y, '', { '--x': rnd(-90, 90) + 'px', '--y': rnd(-120, -40) + 'px' });
      m.l.clear = 0; score();
    }
    function score() { if (!hud) return; hud.hidden = false; hud.querySelector('b').textContent = count; }

    /* ---- the hero ---- */
    function go(l, x) {   // to another ledge: a glide down, a web up, or a jump across
      var h = hero, v = view(); l = l || h.l; x = clamp(x, l.x1, l.x2);
      if (h.y < v.t - U * 2) { h.y = v.t - U * 1.2; h.x = clamp(x + (x > self.w / 2 ? -1 : 1) * Math.min(self.w * 0.45, 7 * U), 0, self.w); }
      if (h.y > v.b + U * 2) { h.y = v.b + U; h.x = clamp(x - 3 * U, 0, self.w); }
      var dx = x - h.x, dy = l.y - h.y; h.dir = dx >= 0 ? 1 : -1; h.st = 'air'; h.l = l;
      h.fly = { x0: h.x, y0: h.y, x1: x, y1: l.y, t: 0, kind: dy > U * 2.2 ? 'glide' : dy < -U * 1.6 ? 'web' : 'jump' };
      var dist = Math.hypot(dx, dy); h.fly.dur = h.fly.kind === 'glide' ? clamp(dist / (8.5 * U), 0.7, 1.9) : h.fly.kind === 'web' ? clamp(dist / (13 * U), 0.5, 1.1) : clamp(dist / (7.5 * U), 0.55, 1);
      h.play(h.fly.kind === 'glide' ? 'glide' : 'jump', 0);
      if (h.fly.kind === 'web') { h.line = document.createElement('i'); h.line.className = 'land-web'; layer.appendChild(h.line); }
    }
    function best() {   // the ledge to be on: in sight, with somebody to bonk, close to the middle of the window
      var v = view(), b = null, bs = 1e9;
      ledges.forEach(function (l) { var k = (l.y - v.t) / v.h; if (k < 0.16 || k > 0.97 || l.x2 - l.x1 < U * 2) return; if (!l.met) fill(l); var s = Math.abs(k - 0.55) - (here(l).length ? 0.6 : 0) - (l === hero.l ? 0.12 : 0); if (s < bs) { bs = s; b = l; } });
      return b;
    }
    function heroTick(dt) {
      var h = hero, l = h.l; h.t += dt; h.rest = Math.max(0, (h.rest || 0) - dt);
      if (h.st === 'air') {
        var f = h.fly; f.t += dt; var k = Math.min(1, f.t / f.dur), e = k * k * (3 - 2 * k); f.y1 = h.l.y;
        h.x = f.x0 + (f.x1 - f.x0) * (f.kind === 'glide' ? k : e);
        h.y = f.y0 + (f.y1 - f.y0) * (f.kind === 'glide' ? 0.35 * k + 0.65 * k * k * (3 - 2 * k) : f.kind === 'web' ? 1 - Math.pow(1 - k, 2.2) : k) - Math.sin(k * Math.PI) * U * (f.kind === 'jump' ? 1.5 : f.kind === 'web' ? 0.9 : 0);
        if (f.kind !== 'glide') h.t = Math.min(h.t, 1.2) , h.t = Math.max(h.t, k * 0.95);
        if (h.line) { var hx = h.x + h.dir * U * 0.25, hy = h.y - U * 1.9, ax = f.x1 + h.dir * U, ay = f.y1 - U * 3.2, len = Math.hypot(ax - hx, ay - hy); h.line.style.width = len + 'px'; h.line.style.transform = 'translate(' + hx + 'px,' + hy + 'px) rotate(' + Math.atan2(ay - hy, ax - hx) + 'rad)'; if (k > 0.8) { h.line.remove(); h.line = null; } }
        if (k >= 1) { if (h.line) { h.line.remove(); h.line = null; } h.y = h.l.y; h.st = 'free'; puff(h.x, h.y); h.play('idle', 0); h.idle = 0; }
        return;
      }
      h.y = l.y;
      if (h.st === 'swing') {
        var w = h.mv, ms = here(l), hits = SWING[w];
        while (h.n < hits.length && h.t >= hits[h.n]) { h.n++; ms.forEach(function (m) { var d = (m.x - h.x) * h.dir; if (d > -0.4 * U && d < T.reach * U) { hit(m, w); h.stop = 0.07; } }); if (!here(l).some(function (m) { return Math.abs(m.x - h.x) < T.reach * 1.5 * U; })) h.stopAt = h.t + 0.34; }
        if (h.done() || (h.stopAt && h.t > h.stopAt)) { h.st = 'free'; h.stopAt = 0; h.play('idle', 0); h.rest = 0.12; if (!here(l).length) { h.st = 'cheer'; h.play('jump', 0.12); } }
        return;
      }
      if (h.st === 'cheer') { var c = h.t - 0.12; h.y = l.y - Math.max(0, Math.sin(Math.min(1, c / 0.62) * Math.PI)) * U * 0.75; if (c > 0.62) { h.y = l.y; h.st = 'free'; h.play('idle', 0); h.idle = 0; } return; }
      if (h.st === 'roll') { h.x = clamp(h.x + h.dir * 5.6 * U * dt, l.x1, l.x2); if (h.done()) { h.dir *= -1; h.st = 'free'; h.play('idle', 0); } return; }
      if (h.rest) return;
      h.look = (h.look || 0) - dt;
      if (h.look <= 0) { h.look = 0.35; var b = best(); if (b && b !== l) { var t0 = here(b)[0], tx = t0 ? t0.x + (t0.x > h.x ? -1.5 : 1.5) * U : clamp(h.x, b.x1, b.x2); go(b, tx); return; } }
      var foes = here(l).sort(function (a, b) { return Math.abs(a.x - h.x) - Math.abs(b.x - h.x); }), m = foes[0];
      if (m) {
        var d = m.x - h.x, ad = Math.abs(d); h.dir = d >= 0 ? 1 : -1; h.idle = 0;
        if (ad < T.reach * 0.86 * U) {
          if (!m.dodged && Math.random() < 0.3 && h.x + h.dir * 3 * U > l.x1 && h.x + h.dir * 3 * U < l.x2) { m.dodged = true; h.st = 'roll'; h.play('roll', 0); return; }
          m.dodged = true; h.st = 'swing'; h.n = 0; h.stopAt = 0; h.play(++h.turns % 3 ? 'chicken' : 'guitar', 0); return;
        }
        h.x = clamp(h.x + h.dir * T.run * U * dt, l.x1, l.x2); h.play('run'); return;
      }
      h.idle = (h.idle || 0) + dt; l.clear = (l.clear || 0) + dt;   // nobody left: a breather, a stroll, and somebody new drops in
      if (l.clear > T.again) { l.clear = 0; var n = 1 + (Math.random() < 0.4); while (n--) add(pick(Object.keys(KIND)), l, rnd(l.x1, l.x2), l.y - innerHeight * 0.6 - n * 90); }
      if (h.to != null) { var q = h.to - h.x; if (Math.abs(q) < 6) { h.to = null; h.play('idle', 0); h.idle = 0; } else { h.dir = q > 0 ? 1 : -1; h.x += h.dir * Math.min(Math.abs(q), T.run * 0.6 * U * dt); h.play('run'); } }
      else if (h.idle > 2.4) h.to = rnd(l.x1, l.x2); else h.play('idle');
      h.x = clamp(h.x, l.x1, l.x2);
    }

    function frame(now) {
      if (dead) return; raf = requestAnimationFrame(frame); var dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; if (paused || document.hidden) return;
      if (now - measureT > 500) { measureT = now; measure(); }
      if (hero.stop > 0) { hero.stop -= dt; return; }   // a blow lands: everything holds for a blink
      heroTick(dt); hero.draw(); var v = view();
      for (var i = mons.length - 1; i >= 0; i--) { var m = mons[i]; if (!m.out && !m.fall && (m.y < v.t - 300 || m.y > v.b + 300)) continue; monTick(m, dt, hero); if (mons[i] === m) m.draw(); }
    }

    /* ---- your part: click the page and somebody drops out of the sky ---- */
    function drop(e) {
      if (paused || !hero || e.target.closest('a, button, input, summary, details, form, label, iframe, .land-hud') || String(getSelection())) return;
      if (live && live.poke(e.clientX, e.clientY)) return;   // you poked the goose
      var R = root.getBoundingClientRect(), x = e.clientX - R.left, y = e.clientY - R.top, l = null, bd = 1e9, v = view();
      ledges.forEach(function (q) { var d = q.y - y; if (q.y < v.t || q.y > v.b + 40) return; d = d < 0 ? 1000 - d : d; if (d < bd) { bd = d; l = q; } });
      if (!l) return; l.met = true; l.clear = 0; add(pick(Object.keys(KIND)), l, x, Math.min(y, l.y - U)); bit('word small', clamp(x, l.x1, l.x2), Math.min(y, l.y - U) - 20, pick(['QUACK?', 'HONK!', 'UH-OH', 'WHEE!', 'OI!']), { '--r': rnd(-8, 8) + 'deg' });
    }
    function setPaused(v) { paused = v; if (live) live.pause(v); root.classList.toggle('is-paused', v); var b = hud && hud.querySelector('button'); if (b) { b.textContent = v ? 'Play' : 'Pause'; b.setAttribute('aria-label', v ? 'Start the moving figures and clips again' : 'Stop the moving figures and clips'); } vids.forEach(function (x) { if (v) x.pause(); else if (x._seen) x.play().catch(function () {}); }); }

    /* ---- Honkzilla: the picture at the top comes alive (cft-honk.js); what it does to the page is here ---- */
    function wake() {
      var net = navigator.connection || {}; if (still || dead || !top || !window.CFT || !CFT.load3d || /2g|3g/.test(net.effectiveType || '') || navigator.deviceMemory < 3 || !window.WebGL2RenderingContext) { goose(false); return; }
      var at = function () { var a = top.getBoundingClientRect(), b = root.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top }; };
      CFT.load3d().then(function () {
        if (dead) return;
        live = CFTHonk.mount(top, {
          awake: function () { goose(false); if (hud) hud.hidden = false; },
          say: function (x, y, text, cls) { var o = at(); bit('word goose ' + cls, x + o.x, y + o.y, text, { '--r': rnd(-9, 9) + 'deg' }); },
          stomp: function () { mons.forEach(function (m) { if (m.l === ledges[0] && !m.out && !m.fall) { m.fall = true; m.vy = -rnd(6, 9) * U; m.y -= 1; } }); if (hero.l === ledges[0] && hero.st === 'free') { hero.st = 'cheer'; hero.play('jump', 0.12); } },
          snack: function () {   // somebody small at the front, if there is anybody
            var l = ledges[0], a = here(l).filter(function (m) { return m.x < self.w * 0.45; }); if (!a.length) { l.met = true; var n = add('duck', l, l.x1 + (l.x2 - l.x1) * 0.25); if (n) a = [n]; } a.sort(function (p, q) { return p.x - q.x; }); var m = a[0]; if (!m) return null;
            return { at: function () { var o = at(); return mons.indexOf(m) < 0 || m.out ? null : { x: m.x - o.x, y: m.y - o.y - U * 0.7 }; }, eat: function () { var i = mons.indexOf(m); if (i < 0) return; puff(m.x, m.y); m.gone(); mons.splice(i, 1); } };
          }
        });
        live.pause(paused); if (live.went) live.went.catch(function () { goose(false); });
      }).catch(function () { goose(false); /* the picture stays a picture */ });
    }
    function start() {
      layer = document.createElement('div'); layer.className = 'land-layer'; layer.setAttribute('aria-hidden', 'true'); root.appendChild(layer);
      root.querySelectorAll('[data-ledge]').forEach(function (el) { var f = (el.dataset.ledge || '0,1').split(','); ledges.push({ el: el, from: +f[0] || 0, to: +f[1] || 1, mons: (el.dataset.mons || '').split(',').filter(Boolean) }); });
      measure(); hero = new Fig(1); hero.turns = 0; hero.c.className = 'land-me'; var l = ledges[0]; hero.l = l; hero.st = 'free';
      if (still) {   // a picture instead of a game
        hero.x = l.x1 + (l.x2 - l.x1) * 0.18; hero.y = l.y; hero.play('idle'); hero.draw(); ledges.forEach(function (q) { fill(q); }); mons.forEach(function (m) { m.dir = -1; m.draw(); });
        listen(window, 'resize', function () { measure(); hero.y = l.y; hero.draw(); mons.forEach(function (m) { m.x = clamp(m.x, m.l.x1, m.l.x2); m.y = m.l.y; m.draw(); }); }); return;
      }
      hud = document.createElement('div'); hud.className = 'land-hud'; hud.hidden = true; hud.innerHTML = '<span><b>0</b> bonked</span><small>' + (matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click') + ' the page to drop one in</small><button type="button"></button>'; root.appendChild(hud); var fo = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target._in = e.isIntersecting; }); var at = [].some.call(root.querySelectorAll('[data-land-form], .land-again'), function (f) { return f._in; }); hud.classList.toggle('up', at); root.classList.toggle('at-form', at); }); root.querySelectorAll('[data-land-form], .land-again').forEach(function (f) { fo.observe(f); }); off.push(function () { fo.disconnect(); }); hud.querySelector('button').onclick = function () { setPaused(!paused); };
      setPaused(false); hero.y = -1e6; fill(l); var v = view(); if (l.y > v.t && l.y < v.b + 200) { hero.y = v.t - U; hero.x = l.x1 + U; } go(l, l.x1 + (l.x2 - l.x1) * 0.34);
      listen(root, 'click', drop); listen(window, 'resize', measure); last = performance.now(); raf = requestAnimationFrame(frame); wake();
    }
    this.debug = function () { return { hero: hero, mons: mons, ledges: ledges, count: count, U: U, still: still, frame: frame, add: add, layer: layer, live: live }; };
    this.end = function () { dead = true; if (live) live.end(); live = null; cancelAnimationFrame(raf); off.forEach(function (f) { f(); }); if (layer) layer.remove(); if (hud) hud.remove(); root.classList.remove('is-still', 'at-form'); root.querySelectorAll('.land-shot, .land-stage, section').forEach(unsign); };

    /* ---- the address box: what you typed waits on the start screen (cft-ui.js U.startScreen). The engine is fetched once you use the box,
       not before: it is over a megabyte ---- */
    root.querySelectorAll('[data-land-form]').forEach(function (f) { listen(f, 'focusin', function () { CFT.warm(); }); });
    try { if (localStorage.getItem('cityfuntime.save.guest')) root.classList.add('has-life'); } catch (e) { /* blocked */ }
    root.querySelectorAll('[data-land-form]').forEach(function (f) { listen(f, 'submit', function (e) { e.preventDefault(); var b = f.querySelector('button'); if (b) { b.textContent = 'Opening...'; b.disabled = true; } try { sessionStorage.setItem('cityfuntime.addr', f.elements.q.value.trim().slice(0, 160)); } catch (x) { /* blocked */ } CFT.warm(); location.hash = '#play'; }); });

    if (window.CFT_FIRST) window.CFT_FIRST.give(root);
    if (!still) root.classList.add('at-form');   // the clock and the counter stay off the address box until the observer in start() knows
    pictures(); clips(); day(); if (!still) goose(true);
    var base = '_/theme/', im = new Image(), load = function () { if (dead) return; fetch(base + 'land-figures.json?v=5').then(function (r) { return r.json(); }).then(function (d) { data = d; im.onload = function () { if (!dead) { sheet = im; start(); hoursNow(); } }; im.src = base + 'land-figures.webp?v=5'; }).catch(function () { goose(false); /* the page is fine without them */ }); };
    if (document.readyState === 'complete') setTimeout(load, 60); else listen(window, 'load', function () { setTimeout(load, 60); });
  }

  window.CFTLand = {
    mount: function (root) { this.unmount(); on = new Land(root); this.on = on; },
    unmount: function () { if (on) on.end(); on = this.on = null; }
  };
})();
