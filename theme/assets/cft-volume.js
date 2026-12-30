/* City Fun Time: how loud (2026-12-28, the user: "add an option in the settings to change music and sfx volume as well as speech ... saved
   locally not to the online save"). Four sliders under Settings: music, sfx (effects and the sounds of the city), speech, film (the cinemas).
   They belong to this device: localStorage "cityfuntime.volume", never G.save.
     CFTVolume.get(kind) 0..1   .set(kind, v)   .on(fn) -> off(); fn(kind, v)
     CFTVolume.out(ctx, 'sfx')  the node to connect to INSTEAD OF ctx.destination: it follows its slider
     CFTVolume.play(audio, vol) an <audio> that speaks: its loudness is vol x speech and follows the slider (call again to change vol)
   A new sound: never connect to ctx.destination yourself. */
(function () {
'use strict';
const KEY = 'cityfuntime.volume', KINDS = ['music', 'sfx', 'speech', 'film'], vol = { music: 1, sfx: 1, speech: 1, film: 1 }, outs = new Map(), fns = new Set(), talking = new Map();
const fit = v => Math.max(0, Math.min(1, +v || 0));
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; for (const k of KINDS) if (typeof s[k] === 'number') vol[k] = fit(s[k]); } catch (e) { /* blocked: full volume */ }
// half way on a slider should sound like half as loud: the ear needs the square
const gain = k => vol[k] * vol[k];
const level = (a, v) => { a.volume = fit(v * gain('speech')); a.muted = !vol.speech; };   // (an iPhone ignores .volume, not .muted)
window.CFTVolume = {
  KEY, KINDS, gain, get: k => vol[k],
  set(k, v) {
    if (!(k in vol)) return; vol[k] = fit(v);
    try { localStorage.setItem(KEY, JSON.stringify(vol)); } catch (e) { /* full or blocked: until the page closes */ }
    for (const [ctx, m] of outs) { if (ctx.state === 'closed') outs.delete(ctx); else if (m[k]) m[k].gain.setTargetAtTime(gain(k), ctx.currentTime, 0.03); }
    if (k === 'speech') for (const [a, v0] of talking) level(a, v0);
    for (const f of fns) f(k, vol[k]);
  },
  on(f) { fns.add(f); return () => fns.delete(f); },
  out(ctx, k) {
    let m = outs.get(ctx); if (!m) outs.set(ctx, m = {});
    if (!m[k]) { m[k] = ctx.createGain(); m[k].gain.value = gain(k); m[k].connect(ctx.destination); }
    return m[k];
  },
  play(a, v) {
    if (!talking.has(a)) for (const e of ['ended', 'error', 'pause']) a.addEventListener(e, () => talking.delete(a));
    talking.set(a, v == null ? 1 : v); level(a, talking.get(a)); return a;
  },
};
})();
