/* City Fun Time: the street talks out loud (2026-12-28). Second round the same day (the user: "the pedestrian voices need to be normal
   and encouraging. the creatures can make noises that are weird and whimsical. the sound too raspy"): people have plain, friendly
   voices with nothing on top; everything that isn't a person makes a small round noise and never says a word.
   Every speech bubble near you (W.say in cft-world.js -> W.onSay) is heard. The clips are made on the user's PC: people by
   tools/voice_npcs.py (Kokoro; lines from tools/npc_lines.mjs), noises by tools/creature_noises.py. They live next to the mission
   voices on the media Worker: vo/cftnpc2/<key><f|m>.mp3 and c-<family><0-7>.mp3 (the Worker serves no underscores). cft-npcvo.js (window.CFT_NPCVO) lists the keys.
   A person keeps one voice height (children higher), a creature keeps one family of noises, higher the smaller it is.
   CFTVoices.key(text) · CFTVoices.NOISES · CFTVoices.attach(G) -> G.voices {who(obj), clip(text), on(), stats, stop(), destroy()}
   Knobs: D.TUNE.voices. Setting: "People talk out loud" (settings.street, on unless switched off; silent when sound is off). */
(function () {
'use strict';
const V = {};
V.NOISES = ['coo', 'burble', 'squee', 'hum', 'trill', 'hoot', 'wow', 'giggle'];   // eight clips each
// emoji, spaces and capitals don't matter: the same words are the same clip
V.key = function (t) {
  const s = String(t).toLowerCase().replace(/[^a-z0-9{}'?!.]+/g, ' ').trim();
  let a = 2166136261, b = 5381;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
  return (a >>> 0).toString(36) + ((b >>> 0) % 1296).toString(36);
};

V.attach = function (G) {
  const W = G.W, T = G.D.TUNE.voices, set = {}, N = window.CFT_NPCVO || {}, bufs = new Map(), live = [], stats = { said: 0, noises: 0, missed: 0, last: null };
  for (const c of ['folk', 'soft']) for (const k of (N[c] || '').split(' ')) if (k) set[k] = c;
  const root = () => window.CFT_VO_BASE || ((window.ArkMusic && window.ArkMusic.base) || 'https://arkvital-media.addanapp.workers.dev/').replace(/music\/?$/, '');
  const S = { stats, live, muted: () => !!(window.CFT_TEST && window.CFT_TEST.mute !== false) };
  let ax = null, bus = null, alive = true;
  S.on = () => alive && G.save.settings.sound && G.save.settings.street !== false && !S.muted();
  function audio() {
    if (!ax) {
      ax = new (window.AudioContext || window.webkitAudioContext)();
      const c = ax.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 2.5; bus = ax.createGain(); bus.gain.value = T.vol; bus.connect(c); c.connect(window.CFTVolume.out(ax, 'speech'));
    }
    if (ax.state === 'suspended') ax.resume();
    return ax;
  }

  // ---- who talks, and how. The same one always sounds the same: everything comes from the number of their figure
  S.who = function (obj) {
    if (obj.userData.voice) return obj.userData.voice;
    const u = obj.userData, fig = u.kind === 'person' ? obj : obj.children.find(c => c.userData && c.userData.kind === 'person'), h = (Math.imul(obj.id + 11, 2654435761) >>> 8), r = (h % 997) / 997, r2 = (h % 613) / 613;
    const car = !fig && W.life.cars.some(c => c.obj === obj), v = { r, person: !!fig, car, noise: null };
    if (fig || car) {
      const m = (fig && W.crowdModels && W.crowdModels()[fig.userData.modelId]) || null, kid = fig && (fig.userData.kid || (m && m.kid)), old = m && m.age >= 60;
      v.sex = kid ? 'f' : m && m.g != null ? (m.g === 0 ? 'f' : 'm') : r2 < 0.5 ? 'f' : 'm';
      v.pitch = kid ? 1.15 + 0.07 * r : old ? 0.95 + 0.03 * r : 0.98 + 0.05 * r;   // further than this and it stops sounding like a person
    } else { const big = (u.h || 1.2) * (u.size || 1); v.noise = V.NOISES[h % V.NOISES.length]; v.pitch = Math.max(0.6, Math.min(1.45, 1.4 - big * 0.17)) * (0.94 + 0.12 * r); }   // a small one peeps, a big one hums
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
  function chain(v, src, out) {   // people come as they are; a driver sits behind glass
    if (!v.car) { src.connect(out); return; }
    const b = ax.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 3400; b.Q.value = 0.5; src.connect(b); b.connect(out);
  }

  const _p = new W.THREE.Vector3();
  function place(o) {   // how loud and on which side, from where the figure and the camera are
    o.obj.getWorldPosition(_p); const p = W.player.pos, d = Math.hypot(_p.x - p.x, _p.y - p.y, _p.z - p.z), a = Math.atan2(_p.x - W.camera.position.x, _p.z - W.camera.position.z) - W.cam.yaw - Math.PI;
    const far = Math.max(0, 1 - d / T.range); o.g.gain.setTargetAtTime(o.v.car ? far * 1.25 : far * (0.35 + 0.65 * far), ax.currentTime, 0.06);
    if (o.pan) o.pan.pan.setTargetAtTime(Math.max(-0.75, Math.min(0.75, -Math.sin(a) * 0.8)) * Math.min(1, d / 4), ax.currentTime, 0.06);
  }
  // a speech bubble appears: b = the bubble ({t: seconds left}), it stays until the voice is done
  W.onSay = function (obj, text, b, answer, raw) {
    if (!S.on() || obj === W.avatar || (obj.userData && obj.userData.ownVoice) || /^💭/.test(text) || !/[a-z]{2}/i.test(text) || document.hidden || (G.cine && G.cine.playing) || (!answer && G.learn && G.learn.active())) return;   // passers-by keep it down during a lesson
    obj.getWorldPosition(_p); if (_p.distanceTo(W.player.pos) > T.range * 0.9) return;
    if (live.length >= T.max) { if (!answer) return; end(live[0]); }
    const v = S.who(obj), c = v.noise ? null : S.clip(text, raw), pitch = c && c.c === 'soft' ? 1 + (v.pitch - 1) * 0.7 : v.pitch;
    if (!v.noise && !c) { stats.missed++; return; }   // words nobody recorded: only the bubble
    const file = v.noise ? 'c-' + v.noise + (parseInt(V.key(text).slice(0, 5), 36) + obj.id) % 8 : c.k + v.sex, o = { obj, b, v, t: performance.now(), file }; live.push(o);
    try { audio(); } catch (e) { live.pop(); return; }
    load(file).then(buf => {
      if (!alive || !live.includes(o) || !obj.parent || performance.now() - o.t > T.late * 1000) { end(o); return; }   // too late to be the same moment
      const s = o.s = ax.createBufferSource(), g = o.g = ax.createGain(), len = buf.duration / pitch;
      s.buffer = buf; s.playbackRate.value = pitch; g.gain.value = 0; o.pan = ax.createStereoPanner ? ax.createStereoPanner() : null;
      chain(v, s, g); if (o.pan) { g.connect(o.pan); o.pan.connect(bus); } else g.connect(bus);
      b.t = Math.max(b.t, len + 0.25); place(o); s.onended = () => setTimeout(() => end(o), 700); s.start();   // (the echo rings out)
      stats.said++; if (v.noise) stats.noises++; stats.last = { text, file, noise: v.noise, pitch: +pitch.toFixed(2), len: +len.toFixed(2) };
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
