/* City Fun Time: learn while you play (2026-12-30, the user: "yourupskill.com has all those classes, and now we have the audio. Wouldn't it
   be awesome if you could learn and listen while playing? ... make it replace regular music. it should come with some text from those
   classes running at the bottom of the screen. the voice and text should pause at appropriate moments. it can be turned on or off through
   the menu of the phone", and "let's make the person log into the other app as well. so we can control the information distribution").

   The lessons belong to the course's own app (server_code/PlayAlong.py there): the player signs in THERE and says yes, this game gets a
   key that app can take back, and asks it for the list, and for each lesson a link to the recording + its captions. Nothing of the
   courses is stored in this game, and who may listen is decided over there. Another course = another line in COURSES.

     G.learn = CFTLearn.attach(G)   .tick(dt) every frame, also while the phone is open   .on()  switched on and connected
       .active()  a lesson has the floor: no music, no jokes, no chatter from passers-by (it may be waiting for a talk to end)
       .speaking()  the voice is heard right now   .view(esc) the phone app   .act(v) its buttons   .key() the K key   .why  what it waits for
   It waits by itself (reason() below) while there is something to READ: a talk, a scene, a menu. Sounds never stop it: people shouting,
   fights, races (2026-12-30, the user: "if it is a sound don't pause it, if it is text then pause it"). It goes on from the start of the
   sentence it stopped in. save.learn = {c: course, key, on, cls: 'en' | 'fr', at: {en: [lesson, ms]}, done: {lesson: 1}, told}.
   Knobs: D.TUNE.learn. window.CFT_LEARN_HOST = another address for the course app (tests). */
(function () {
'use strict';
const COURSES = { innovationlead: { n: 'Innovation leadership', by: 'yourupskill.com', host: 'https://innovation.yourupskill.com', cls: [['en', 'English'], ['fr', 'Français (Québec)']] } };
const WAITS = { talk: 'until you are done talking', scene: 'until the scene is over', menu: 'while a menu is open' };
function attach(G) {
  const D = G.D, W = G.W, U = G.ui, T = D.TUNE.learn, V = window.CFTVolume, s = G.save, shell = U.canvas.parentElement;
  try { const k = sessionStorage.getItem('cft.learn'); if (k) { sessionStorage.removeItem('cft.learn'); if (!s.learn) s.learn = JSON.parse(k); } } catch (e) { /* blocked: connect again */ }   // a new life keeps your lessons (G.reset)
  const L = s.learn = Object.assign({ c: 'innovationlead', key: null, on: false, cls: /^fr/i.test(navigator.language || '') ? 'fr' : 'en', at: {}, done: {} }, s.learn || {});
  const C = COURSES[L.c] || COURSES.innovationlead, host = () => window.CFT_LEARN_HOST || C.host;
  const S = { why: null, COURSES, state: L }; let alive = true;
  let list = null, groups = [], who = '', loading = null, err = '';   // the lesson list, once it is here
  let pair = null;                                                   // connecting: {code, secret, url, t}
  let cur = null, wantT = 0, calm = 9, held = false, group = null, tries = 0;   // cur = {id, title, group, secs, says, au, i, heard}
  const el = document.createElement('div'); el.className = 'cft-learn'; el.hidden = true;
  el.innerHTML = '<button type="button" data-p aria-label="Pause the lesson"></button><div><small><b data-t></b> <span data-w></span></small><p data-x></p></div><i data-b></i>';
  shell.insertBefore(el, shell.querySelector('.cft-layer')); const q = n => el.querySelector('[data-' + n + ']');
  q('p').addEventListener('click', () => S.act('pause'));

  // ---- the course's app. Always an answer: {ok: false, why: 'net'} when nobody picks up
  async function ask(path, o) {
    try {
      const r = await fetch(host() + '/_/api/play/' + path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(o || {}), signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
      if (!r.ok) return { ok: false, why: 'net', error: r.status === 404 ? 'The course can\'t be connected yet. Try again another day.' : 'The course doesn\'t answer (' + r.status + ').' };
      return await r.json();
    } catch (e) { return { ok: false, why: 'net', error: 'No connection to the course. Try again in a moment.' }; }
  }
  const fail = r => { err = r.error || 'That did not work.'; if (r.why === 'key') { L.key = null; L.on = false; list = null; drop(); G.dirty(); U.toast('🎓 ' + err); } paint(); };
  const paint = () => { if (U.phoneOn() === 'learn') U.refreshPhone(); };

  // ---- connecting: a code here, a yes over there
  async function connect() {
    const w = window.open('', '_blank');   // right now, inside the click: later the browser would block it
    if (w) { try { w.opener = null; w.document.title = 'Opening the course'; w.document.body.textContent = 'Opening the course…'; } catch (e) { /* the page is on its way */ } }
    err = ''; pair = { t: 0, n: 0 }; paint();
    const r = await ask('start', { app: 'cityfuntime' });
    if (!alive || !pair) { if (w) w.close(); return; }
    if (!r.ok) { pair = null; if (w) w.close(); return fail(r); }
    pair = { code: r.code, secret: r.secret, url: host() + '/' + r.page, t: 2, end: Date.now() + r.minutes * 60000 };
    if (w) w.location = pair.url; else pair.blocked = true;
    paint();
  }
  let asking = false;
  async function look() {
    if (!pair || !pair.secret || asking) return; asking = true; const p = pair;
    const r = await ask('claim', { secret: p.secret }); asking = false;
    if (!alive || pair !== p) return; p.t = 2.5;
    if (r.ok && r.status === 'ready') { pair = null; L.key = r.key; L.on = true; held = false; err = ''; G.dirty(true); U.toast('🎓 Connected! Your first lesson starts by itself.'); fetchList(); paint(); }
    else if ((r.ok && r.status === 'gone') || Date.now() > p.end) { pair = null; err = 'That code ran out. Connect again.'; paint(); }
  }
  function fetchList() {
    if (loading || !L.key) return loading;
    return (loading = ask('lessons', { key: L.key }).then(r => { loading = null; if (!alive) return; if (!r.ok) { wantT = T.retry; return fail(r); } err = ''; list = r.lessons; groups = r.groups; who = r.name; paint(); }));
  }

  // ---- one lesson
  const mine = () => (list || []).filter(l => l.lang === L.cls), open = () => mine().filter(l => l.open);
  function drop() { if (cur && cur.au) { cur.au.pause(); cur.au.removeAttribute('src'); cur.au.load(); } cur = null; strip(); }
  async function load(id, ms) {
    drop(); const l = (list || []).find(x => x.id === id); if (!l) return;
    const c = cur = { id, title: l.title, group: groups[l.group] || '', secs: l.secs, says: [], i: -1, heard: 0, wait: true }; paint();
    const r = await ask('lesson', { key: L.key, id });
    if (!alive || cur !== c) return;
    if (!r.ok) { cur = null; wantT = r.why === 'net' ? T.retry : 1e9; return fail(r); }
    c.says = r.says; c.wait = false; const a = c.au = new Audio(); a.preload = 'auto'; a.src = r.url;
    c.from = ms > 0 && ms < l.secs * 1000 - 3000 ? ms : 0;
    a.addEventListener('ended', () => { if (cur === c) finish(); });
    a.addEventListener('error', () => { if (cur !== c) return; const at = pos(); cur = null; if (++tries > 3) { held = true; tries = 0; err = 'The recording doesn\'t load. Try again in a moment.'; paint(); } else { wantT = 2 * tries; L.at[L.cls] = [id, at]; } strip(); });   // the link ran out, or the line dropped: a fresh one
    err = ''; L.at[L.cls] = [id, c.from]; G.dirty(); paint();
  }
  const pos = () => (cur && cur.au ? (cur.au.currentTime * 1000 || cur.from || 0) : 0);
  const step = d => { const o = open(); if (!o.length) return null; const i = o.findIndex(l => l.id === ((cur && cur.id) || (L.at[L.cls] || [])[0])); return o[(i + d + o.length) % o.length]; };
  function finish() {
    const c = cur, first = !L.done[c.id] && c.heard > c.secs * T.count; tries = 0;
    if (first) { L.done[c.id] = 1; G.addXp(T.xp); G.addStat('smarts', T.smarts); U.toast('🎓 Lesson done: ' + c.title); }
    const n = step(1); if (n) { L.at[L.cls] = [n.id, 0]; load(n.id, 0); } else drop();
    G.dirty();
  }
  function choose(id) { held = false; err = ''; tries = 0; L.on = true; wantT = 0; load(id, 0); }

  // ---- when it is polite to keep quiet
  function reason() {
    const F = G.fun, rt = G.rt, app = U.phoneOn();
    if (document.hidden || G.state() !== 'play' || G.dreaming() || (F && F.dying)) return 'scene';
    if (U.isOpen() && app !== 'learn') return U.talking() ? 'talk' : 'menu';
    if (W.cine || (G.cine && G.cine.playing) || (G.show && G.show.now)) return 'scene';
    if (U.talking() || (rt.busy && !rt.painting)) return 'talk';   // busy = a question, a quiz, the arrow game; paint is only a sound
    return null;
  }
  // a boss or your sweetheart says something out loud: the lesson goes on, softer, until they are done
  let soft = false; const loud = () => (window.CFT_TEST && window.CFT_TEST.mute !== false ? 0 : T.vol * (soft ? T.soft : 1));
  S.duck = on => { soft = !!on; if (S.speaking()) V.play(cur.au, loud()); };
  S.on = () => alive && !!L.key && !!L.on;
  S.active = () => S.on() && !held && (!!cur || !!loading || !list);
  S.speaking = () => !!(cur && cur.au && !cur.au.paused);
  S.tick = function (dt) {
    if (pair && pair.secret && (pair.t -= dt) <= 0) { pair.t = 99; look(); }
    if (!L.told && G.save.playMs > T.tellAt * 60000 && !L.key) { L.told = 1; U.tip('🎓 Learn while you play: real lessons in your ears instead of the music. Phone (Tab) → Learn.'); G.dirty(); }
    if (!S.on()) { if (cur) drop(); return; }
    wantT -= dt;
    if (!cur && !held && wantT <= 0) {
      if (!list) { wantT = 1; fetchList(); }
      else { const at = L.at[L.cls] || [], l = open().find(x => x.id === at[0]) || open().find(x => !L.done[x.id]) || open()[0]; if (l) load(l.id, at[0] === l.id ? at[1] : 0); else { wantT = 30; err = mine().length ? 'These lessons are not open to your account.' : 'No lessons here yet.'; } }
    }
    const c = cur, w = held ? 'you' : reason();
    calm = w ? 0 : calm + dt; if (w !== S.why) { S.why = w; strip(); }
    if (!c || !c.au) return strip();
    const a = c.au;
    if (w) { if (!a.paused) { a.pause(); L.at[L.cls] = [c.id, lineAt()]; G.dirty(); } }
    else if (a.paused && !a.ended && calm > T.calm && !c.starting) {
      c.starting = true; const t = (c.i >= 0 ? c.says[c.i][0] : c.from) / 1000; if (Math.abs(a.currentTime - t) > 0.05) a.currentTime = t;   // from the start of the sentence
      V.play(a, loud());
      a.play().then(() => { c.starting = false; tries = 0; }, () => { setTimeout(() => { c.starting = false; }, 1500); });   // no click yet on this page: again in a moment
    } else if (!a.paused) {
      c.heard += dt; const ms = a.currentTime * 1000; let i = Math.max(0, c.i); if (c.says[i] && c.says[i][0] > ms) i = 0;
      while (i + 1 < c.says.length && c.says[i + 1][0] <= ms) i++;
      if (i !== c.i) { c.i = i; if ((i & 3) === 0) { L.at[L.cls] = [c.id, c.says[i][0]]; G.dirty(); } }
    }
    strip();
  };
  const lineAt = () => (cur && cur.i >= 0 && cur.says[cur.i] ? cur.says[cur.i][0] : cur ? cur.from || 0 : 0);

  // ---- the words along the bottom: one sentence at a time, each word as it is said
  let shown = null, spans = [], lit = -1, seenW = '';
  function strip() {
    const c = cur, vis = S.on() && !held && G.state() === 'play' && !(U.isOpen() && U.phoneOn() !== 'learn') && S.why !== 'scene' && !!(c || (loading && !list));
    if (el.hidden === vis) { el.hidden = !vis; shell.classList.toggle('learning', vis); }
    if (!vis) return;
    const word = !c || !c.au ? 'loading…' : S.why && WAITS[S.why] ? '⏸ waits ' + WAITS[S.why] : c.au.paused || c.au.readyState < 3 && !c.au.currentTime ? 'loading…' : '';
    if (word !== seenW) { seenW = word; q('w').textContent = word; el.classList.toggle('wait', !!word); q('p').textContent = '⏸'; }
    const say = c && c.says[Math.max(0, c.i)], id = c ? c.id + c.i : '';
    if (id !== shown) {
      shown = id; lit = -1; q('t').textContent = c ? '🎓 ' + c.title : '🎓 ' + C.n; q('x').innerHTML = say ? say[1].split(/\s+/).map(w => '<span>' + U.esc(w) + '</span>').join(' ') : ''; spans = [...q('x').children];
    }
    if (!c || !c.au || !say) return;
    const next = c.says[c.i + 1], end = Math.min(next ? next[0] : c.secs * 1000, say[0] + say[1].length * T.perChar), k = Math.max(0, Math.min(1, (c.au.currentTime * 1000 - say[0]) / Math.max(300, end - say[0]))) * say[1].length;
    let n = 0, at = 0; if (c.i >= 0) for (const w of spans) { if (at > k) break; at += w.textContent.length + 1; n++; }
    if (n !== lit) { lit = n; spans.forEach((w, i) => w.classList.toggle('on', i < n)); }
    q('b').style.transform = 'scaleX(' + Math.min(1, c.au.currentTime / c.secs) + ')';
    const live = phoneBits(); if (live) { live[0].style.transform = 'scaleX(' + Math.min(1, c.au.currentTime / c.secs) + ')'; live[1].textContent = clock(c.au.currentTime) + ' / ' + clock(c.secs); }
  }
  const phoneBits = () => { if (U.phoneOn() !== 'learn') return null; const a = shell.querySelector('[data-lbar]'), b = shell.querySelector('[data-ltime]'); return a && b ? [a, b] : null; };
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

  // ---- the phone app
  const btn = (v, t, c) => '<button type="button" class="cft-btn ' + (c || 'sm') + '" data-act="learn" data-v="' + v + '">' + t + '</button>';
  S.view = function (esc) {
    const bad = err ? '<p class="cft-lerr" role="alert">' + esc(err) + '</p>' : '';
    if (!L.key) {
      return '<div class="cft-sec cft-lhead"><span>🎓</span><h4>' + C.n + '</h4><p>Real lessons in your ears while you run around the city, instead of the music. The words run along the bottom of the screen. The voice waits while there is something to read: a talk, a scene, a menu.</p></div>' +
        (pair ? '<div class="cft-sec cft-lpair">' + (pair.code ? '<p>Sign in on the page that opened (' + C.by + '), check that it shows this code and press Connect:</p><b class="cft-lcode">' + esc(pair.code) + '</b><p class="cft-lwait"><i></i> Waiting for your yes…</p>' +
          (pair.blocked ? '<p>Your browser kept the page shut. Open it yourself:</p>' : '') + '<div class="cft-row"><a class="cft-btn sm' + (pair.blocked ? ' primary' : '') + '" target="_blank" rel="noopener" href="' + esc(pair.url) + '">Open the page</a>' + btn('cancel', 'Cancel') + '</div>'
          : '<p class="cft-lwait"><i></i> Asking the course…</p>') + '</div>'
          : '<div class="cft-sec">' + bad + '<p>The lessons come from ' + C.by + '. Sign in there once, it is free, and connect this game.</p>' + btn('connect', 'Connect my account', 'primary big') + '</div>');
    }
    const all = mine(), done = all.filter(l => L.done[l.id]).length, c = cur;
    let h = '<div class="cft-sec"><label class="cft-check cft-lon"><input type="checkbox" data-lon ' + (L.on ? 'checked' : '') + '> Lessons instead of music</label>' +
      '<div class="cft-row"><span>Class</span><div class="cft-chips">' + C.cls.map(k => '<button type="button" class="cft-chipb ' + (L.cls === k[0] ? 'on' : '') + '" data-act="learn" data-v="cls:' + k[0] + '">' + k[1] + '</button>').join('') + '</div></div></div>' + bad;
    if (!list) return h + (err ? btn('retry', 'Try again') : '<p class="cft-lwait"><i></i> Getting the lessons…</p>');
    if (L.on) h += '<div class="cft-lnow"><small>' + esc(c ? c.group : C.n) + '</small><b>' + esc(c ? c.title : 'Press play') + '</b><div class="cft-bar"><i data-lbar style="transform:scaleX(0)"></i></div><span data-ltime>' + (c && c.wait ? 'loading…' : c ? clock(pos() / 1000) + ' / ' + clock(c.secs) : '') + '</span>' +
      '<div class="cft-row">' + btn('prev', '⏮') + btn('pause', held || !c ? '▶ Play' : '⏸ Pause', 'primary') + btn('next', '⏭') + '</div></div>';
    h += '<div class="cft-sec"><h4>' + done + ' of ' + all.length + ' lessons done</h4>';
    const here = group != null ? group : c ? (all.find(l => l.id === c.id) || {}).group : (all[0] || {}).group;
    groups.forEach((g, i) => { const ls = all.filter(l => l.group === i); if (!ls.length) return; const is = here === i, n = ls.filter(l => L.done[l.id]).length;
      h += '<button type="button" class="cft-lgroup" aria-expanded="' + is + '" data-act="learn" data-v="group:' + (is ? -1 : i) + '"><b>' + esc(g) + '</b><small>' + n + '/' + ls.length + '</small></button>';
      if (is) h += ls.map(l => '<button type="button" class="cft-lles' + (c && c.id === l.id ? ' on' : '') + '" ' + (l.open ? '' : 'disabled') + ' data-act="learn" data-v="play:' + esc(l.id) + '"><span>' + (!l.open ? '🔒' : L.done[l.id] ? '✅' : c && c.id === l.id ? '🔊' : '▶') + '</span><b>' + esc(l.title) + '</b><small>' + clock(l.secs) + '</small></button>').join(''); });
    return h + '</div><div class="cft-sec"><p class="muted small">Connected as ' + esc(who) + ' on ' + C.by + '. How loud: Settings → Speech. K pauses and plays.</p>' + btn('leave', 'Disconnect') + '</div>';
  };
  S.act = function (v) {
    const [a, b] = [v.split(':')[0], v.slice(v.indexOf(':') + 1)];
    if (a === 'connect') connect();
    else if (a === 'cancel') pair = null;
    else if (a === 'on') { L.on = b === '1'; held = false; wantT = 0; err = ''; if (!L.on) { if (cur) L.at[L.cls] = [cur.id, lineAt()]; drop(); } }
    else if (a === 'pause') { held = cur ? !held : false; wantT = 0; tries = 0; calm = 9; if (held && cur) L.at[L.cls] = [cur.id, lineAt()]; paint(); }
    else if (a === 'next' || a === 'prev') { const l = step(a === 'next' ? 1 : -1); if (l) choose(l.id); }
    else if (a === 'play') choose(b);
    else if (a === 'cls') { if (L.cls !== b) { if (cur) L.at[L.cls] = [cur.id, lineAt()]; L.cls = b; group = null; drop(); wantT = 0; held = false; } }
    else if (a === 'group') group = +b;
    else if (a === 'retry') { err = ''; fetchList(); }
    else if (a === 'leave') { ask('leave', { key: L.key }); L.key = null; L.on = false; list = null; held = false; err = ''; drop(); }
    G.dirty(); if (G.music) G.music();
  };
  S.key = () => { if (!L.key) return U.phone('learn'); if (!L.on) { S.act('on:1'); U.toast('🎓 Lessons on'); return; } S.act('pause'); U.toast(held ? '⏸ Lesson paused. K goes on' : '🎓 The lesson goes on'); };
  const hid = () => { if (document.hidden) { if (cur && cur.au) { L.at[L.cls] = [cur.id, lineAt()]; cur.au.pause(); } } else if (pair) pair.t = 0; };
  document.addEventListener('visibilitychange', hid);
  S.now = () => cur; S.held = () => held; S.reason = reason; S.pair = () => pair;
  S.destroy = () => { drop(); alive = false; pair = null; document.removeEventListener('visibilitychange', hid); el.remove(); shell.classList.remove('learning'); };
  return S;
}
window.CFTLearn = { attach, COURSES };
})();
