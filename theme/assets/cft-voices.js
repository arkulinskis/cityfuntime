/* City Fun Time: the street talks out loud, and it is a bit weird (2026-12-28, the user: "voice tts style with different voices the
   things that NPCs in the game say. add some flair to how they say it, it needs to be a bit weird").
   Every speech bubble near you (W.say in cft-world.js -> W.onSay) is spoken. The clips are made on the user's PC by
   tools/voice_npcs.py (Kokoro; lines from tools/npc_lines.mjs) and live next to the mission voices on the media Worker, under
   vo/cftnpc1/<key><f|m|b>.mp3. cft-npcvo.js (window.CFT_NPCVO) lists the keys. Everybody keeps one way of talking: a pitch, a
   speed and a quirk (wobble, echo, tin can, giggle...) picked from who they are; children are high, giants low, drivers sound
   like they sit in a car, figments like something from under a bed. Lines with no clip get a bit of cheerful nonsense (BABBLE).
   CFTVoices.key(text) · CFTVoices.BABBLE · CFTVoices.attach(G) -> G.voices {who(obj), clip(text), on(), stats, stop(), destroy()}
   Knobs: D.TUNE.voices. Setting: "People talk out loud" (settings.street, on unless switched off; silent when sound is off). */
(function () {
'use strict';
const V = {};
V.BABBLE = ['Shnorbly wob dabba nee!', 'Bibbly bobbly? Hmm. Fwoop.', 'Oh, habba dabba, zim zam.', 'Wubba nubba plim plom!', 'Eeeh, snoodle. Snoodle doo.', 'Yabba plonk! Mimimi.'];
// emoji, spaces and capitals don't matter: the same words are the same clip
V.key = function (t) {
  const s = String(t).toLowerCase().replace(/[^a-z0-9{}'?!.]+/g, ' ').trim();
  let a = 2166136261, b = 5381;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
  return (a >>> 0).toString(36) + ((b >>> 0) % 1296).toString(36);
};

V.attach = function (G) {
  const W = G.W, T = G.D.TUNE.voices, set = {}, N = window.CFT_NPCVO || {}, bufs = new Map(), live = [], stats = { said: 0, babble: 0, missed: 0, last: null };
  for (const c of ['folk', 'soft', 'beast']) for (const k of (N[c] || '').split(' ')) if (k) set[k] = c;
  const root = () => window.CFT_VO_BASE || ((window.ArkMusic && window.ArkMusic.base) || 'https://arkvital-media.addanapp.workers.dev/').replace(/music\/?$/, '');
  const S = { stats, live, muted: () => !!(window.CFT_TEST && window.CFT_TEST.mute !== false) };
  let ax = null, bus = null, alive = true;
  S.on = () => alive && G.save.settings.sound && G.save.settings.street !== false && !S.muted();
  function audio() {
    if (!ax) {
      ax = new (window.AudioContext || window.webkitAudioContext)();
      const c = ax.createDynamicsCompressor(); c.threshold.value = -20; c.ratio.value = 5; bus = ax.createGain(); bus.gain.value = T.vol; bus.connect(c); c.connect(ax.destination);
    }
    if (ax.state === 'suspended') ax.resume();
    return ax;
  }

  // ---- who talks, and how. The same person always sounds the same: everything comes from the number of their figure
  const QUIRKS = ['plain', 'plain', 'tremble', 'bouncy', 'echo', 'tin', 'nasal', 'bubble'];
  S.who = function (obj) {
    if (obj.userData.voice) return obj.userData.voice;
    const u = obj.userData, fig = u.kind === 'person' ? obj : obj.children.find(c => c.userData && c.userData.kind === 'person'), h = (Math.imul(obj.id + 11, 2654435761) >>> 8), r = (h % 997) / 997, r2 = (h % 613) / 613;
    const v = { r, person: !!fig, quirk: QUIRKS[h % QUIRKS.length] };
    if (fig) {
      const m = (W.crowdModels && W.crowdModels()[fig.userData.modelId]) || null, kid = fig.userData.kid || (m && m.kid), old = m && m.age >= 60;
      v.sex = m && m.g != null ? (m.g === 0 ? 'f' : 'm') : r2 < 0.5 ? 'f' : 'm';
      v.pitch = kid ? 1.26 + 0.2 * r : old ? 0.84 + 0.12 * r : 0.88 + 0.28 * r;
      if (kid) { v.sex = 'f'; v.quirk = r2 < 0.5 ? 'bouncy' : 'plain'; } else if (old && r2 < 0.6) v.quirk = 'tremble';
    } else {
      const car = W.life.cars.some(c => c.obj === obj), big = (u.h || 1.2) * (u.size || 1);
      v.sex = r2 < 0.5 ? 'f' : 'm'; v.car = car;
      v.pitch = car ? 0.9 + 0.25 * r : Math.max(0.62, Math.min(1.5, 1.42 - big * 0.17)) * (0.92 + 0.16 * r);   // a small one squeaks, a big one rumbles
      if (car) v.quirk = 'car';
    }
    return (obj.userData.voice = v);
  };
  S.clip = function (text, raw) {
    let t = raw || text; const n = G.save.name;
    if (!raw && n && n.length > 1 && !set[V.key(t)]) t = t.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '{name}');
    const k = V.key(t); return set[k] ? { k, c: set[k] } : null;
  };
  function load(file) {
    if (bufs.has(file)) { const b = bufs.get(file); bufs.delete(file); bufs.set(file, b); return b; }
    const p = fetch(root() + N.dir + file + '.mp3').then(r => { if (!r.ok) throw new Error('voice ' + r.status); return r.arrayBuffer(); }).then(b => audio().decodeAudioData(b));
    bufs.set(file, p); p.catch(() => bufs.delete(file));
    if (bufs.size > T.keep) bufs.delete(bufs.keys().next().value);
    return p;
  }
  let curveT = null;
  function chain(v, src, out, soft, len) {   // src -> the quirk -> out. A kind or worried line keeps only the small ones
    const t = ax.currentTime, q = soft && !/^(plain|tremble|car)$/.test(v.quirk) ? 'plain' : v.quirk;
    const lfo = (f, cents, type) => { const o = ax.createOscillator(), g = ax.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.value = cents; o.connect(g); g.connect(src.detune); o.start(t); o.stop(t + len + 0.2); };
    const filt = (type, f, Q) => { const b = ax.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; return b; };
    if (q === 'tremble') lfo(5.6 + v.r * 1.6, soft ? 35 : 70);
    else if (q === 'bouncy') lfo(2.4 + v.r, 190, 'triangle');
    else if (q === 'bubble') lfo(9 + v.r * 5, 130);
    else if (q === 'echo') { const d = ax.createDelay(0.5), g = ax.createGain(); d.delayTime.value = 0.11 + v.r * 0.12; g.gain.value = 0.38; src.connect(d); d.connect(g); g.connect(d); g.connect(out); }
    else if (q === 'tin') {
      if (!curveT) { curveT = new Float32Array(257); for (let i = 0; i < 257; i++) curveT[i] = Math.tanh((i / 128 - 1) * 5) * 0.55; }
      const s = ax.createWaveShaper(), b = filt('bandpass', 1500 + v.r * 700, 1.1); s.curve = curveT; src.connect(b); b.connect(s); s.connect(out); return;
    } else if (q === 'nasal') { const b = filt('peaking', 1150, 2.2); b.gain.value = 13; const h = filt('highpass', 380, 0.7); src.connect(b); b.connect(h); h.connect(out); return; }
    else if (q === 'car') { const b = filt('lowpass', 1500, 2.5), h = filt('highpass', 240, 0.7); src.connect(b); b.connect(h); h.connect(out); return; }   // behind the windscreen
    src.connect(out);
  }

  const _p = new W.THREE.Vector3();
  function place(o) {   // how loud and on which side, from where the figure and the camera are
    o.obj.getWorldPosition(_p); const p = W.player.pos, d = Math.hypot(_p.x - p.x, _p.y - p.y, _p.z - p.z), a = Math.atan2(_p.x - W.camera.position.x, _p.z - W.camera.position.z) - W.cam.yaw - Math.PI;
    const far = Math.max(0, 1 - d / T.range); o.g.gain.setTargetAtTime(o.v.car ? far * 1.25 : far * (0.35 + 0.65 * far), ax.currentTime, 0.06);
    if (o.pan) o.pan.pan.setTargetAtTime(Math.max(-0.75, Math.min(0.75, -Math.sin(a) * 0.8)) * Math.min(1, d / 4), ax.currentTime, 0.06);
  }
  // a speech bubble appears: b = the bubble ({t: seconds left}), it stays until the voice is done
  W.onSay = function (obj, text, b, answer, raw) {
    if (!S.on() || obj === W.avatar || /^💭/.test(text) || !/[a-z]{2}/i.test(text) || document.hidden || (G.cine && G.cine.playing)) return;
    obj.getWorldPosition(_p); if (_p.distanceTo(W.player.pos) > T.range * 0.9) return;
    if (live.length >= T.max) { if (!answer) return; end(live[0]); }
    const v = S.who(obj); let c = S.clip(text, raw), pitch = v.pitch;
    if (!c) { stats.missed++; if (text.length < 8) return; const l = V.BABBLE[(text.length + obj.id) % V.BABBLE.length]; c = { k: V.key(l), c: set[V.key(l)] }; if (!c.c) return; stats.babble++; }
    if (c.c === 'soft') pitch = 1 + (pitch - 1) * 0.7;
    const file = c.k + (c.c === 'beast' ? 'b' : v.sex), o = { obj, b, v, t: performance.now(), file }; live.push(o);
    try { audio(); } catch (e) { live.pop(); return; }
    load(file).then(buf => {
      if (!alive || !live.includes(o) || !obj.parent || performance.now() - o.t > T.late * 1000) { end(o); return; }   // too late to be the same moment
      const s = o.s = ax.createBufferSource(), g = o.g = ax.createGain(), len = buf.duration / pitch;
      s.buffer = buf; s.playbackRate.value = pitch; g.gain.value = 0; o.pan = ax.createStereoPanner ? ax.createStereoPanner() : null;
      chain(v, s, g, c.c === 'soft', len); if (o.pan) { g.connect(o.pan); o.pan.connect(bus); } else g.connect(bus);
      b.t = Math.max(b.t, len + 0.25); place(o); s.onended = () => setTimeout(() => end(o), 700); s.start();   // (the echo rings out)
      stats.said++; stats.last = { text, file, quirk: v.quirk, pitch: +pitch.toFixed(2), len: +len.toFixed(2) };
    }).catch(() => end(o));
  };
  function end(o) { const i = live.indexOf(o); if (i >= 0) live.splice(i, 1); if (o.s) { try { o.s.onended = null; o.s.stop(); o.g.disconnect(); if (o.pan) o.pan.disconnect(); } catch (e) { /* it had stopped */ } } }
  S.stop = () => { while (live.length) end(live[0]); };
  S.tick = function () { if (!live.length) return; if (!S.on() || (G.cine && G.cine.playing) || document.hidden) return S.stop(); for (const o of live.slice()) { if (!o.obj.parent) end(o); else if (o.g) place(o); } };
  S.destroy = () => { alive = false; S.stop(); W.onSay = null; if (ax) ax.close().catch(() => {}); };
  return S;
};
window.CFTVoices = V;
})();
