/* City Fun Time: voiced cinematic missions (2026-11-20). The user: "city-fun-time needs to have cinematic voiced over
   sections for the missions. That would give the missions more gravitas. Using my local text to speech voice all
   missions, and put the sounds in cloudflare. Animate the mission giving too in a way you choose."
   - EVERY MISSION LINE IS VOICED: the intro (when you take a mission), the lines said during it (step `say` with a
     speaker) and the outro. Each cast member has their own Kokoro voice (tools/voice_missions.py renders them on this
     PC; the MP3s live on Cloudflare R2 behind the arkvital-media Worker, under vo/cft/). The clip list is cft-vo.js
     (window.CFT_VO): key -> [file, seconds, mouth envelope], or {gf, bf} for lines that change with who you date.
   - A SCENE: letterbox bars slide in, the HUD fades out, the music dips, and the camera cuts between shots of the
     speaker and you (establishing two-shot, close-up, over your shoulder, low hero angle), drifting slowly during
     each line. The speaker turns to you, gestures and their mouth moves with the voice (W.mouth, pose 'talk'); you
     turn to face them. Subtitles come in word by word with the voice. Intros open with a title card (chapter + mission
     title), outros close with a MISSION COMPLETE stamp, and the first mission of each chapter opens with a narrator
     card over a crane shot. A speaker who isn't nearby calls you instead (phone card, you hold the phone to your ear).
   - CONTROLS: click / tap / Space / Enter / E = next line, Esc or the Skip button = skip the scene. Settings: "Voiced
     missions" (settings.voice) and "Cinematic scenes" (settings.cine; off = the old dialogue box, with the voice).
   - The givers also celebrate when you accept a mission (actor userData.cheerT -> pose 'cheer' in cft-game updateActors).

   CFTCine.speaker / key / paired / introPlace / chapterRaw / chapterSay are pure and also run at build time
   (tools/vo_lines.mjs), so the game and the voice script agree on which clip a line has.
   const Cn = CFTCine.attach(G)   by cft-game.js after G.stunt (G.cine = Cn).
   Cn.play({who, raw, ctx, vplace, kind: 'intro'|'outro'|'say', m, actor}) -> Promise (true)   Cn.playing   Cn.clip(id, raw, place)
   Cn.skip() (tests)   Cn.destroy()
   World hooks (cft-world.js): W.cine {pos, look, fov, face, pose} overrides the camera; W.mouth(fig, 0..1); poses talk,
   cheer, phone. State: save.cine {ch: {chapterId: 1}} (narrator cards seen). Tests: tools/live/cinetest.js (--cine). */
(function () {
'use strict';

const C = {};
// FNV-1a over UTF-16 code units, base 36: short and the same in every browser and in node
C.fnv = function (s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
// who says a raw content line ("Rosa: ..." = Rosa, "{kid}: ..." = your kid, otherwise the mission's giver); mirrors cft-ui speakerOf
// kind 'say' (a line during a mission step) without a name in front = the narrator ("The cashier hands you a bag")
C.speaker = function (raw, who, D, kind) {
  const m = /^([^:]{2,24}):\s(.*)$/s.exec(String(raw || ''));
  if (m) {
    const name = m[1].trim().replace(/\s*\([^)]*\)$/, '');   // "Sam (in a text)" = Sam
    if (name === '{kid}') return { id: 'kid', text: m[2] };
    if (name === 'Narrator') return { id: 'narrator', text: m[2] };
    if (name === 'Everyone') return { id: 'everyone', text: m[2] };
    const id = Object.keys(D.CAST).find(k => D.CAST[k].n === name || D.CAST[k].n.split(' ').pop() === name || D.CAST[k].n.split(' ')[0] === name || k === name.toLowerCase());
    if (id) return { id, text: m[2] };
  }
  return { id: kind === 'say' ? 'narrator' : who || null, text: String(raw || '') };
};
C.key = (id, raw, place) => 'k' + C.fnv((id || '') + '|' + raw + '|' + (place || ''));
// lines recorded twice: Sam (a woman or a man, by who you date) and anything with {pt} / {he} / {him} / {his}
C.paired = (id, raw) => id === 'sam' || /\{(pt|he|He|him|his)\}/.test(raw);
// what {place} says at a mission's intro (cft-game talkTo builds the same words)
C.introPlace = function (m, D) {
  const place = m.steps[0] && (m.steps[0].at || m.steps[0].to);
  return place && D.KINDS[place] ? 'a ' + D.KINDS[place].n.toLowerCase() + ' nearby' : 'a spot nearby';
};
const ORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
C.chapterRaw = ch => 'Chapter ' + ch.id + ': ' + ch.n + '. ' + ch.blurb;
C.chapterSay = ch => (ch.id === 10 ? 'And around the block... ' : ch.id > 10 ? ch.n + '. ' : 'Chapter ' + ORD[ch.id] + '. ' + ch.n + '. ') + ch.blurb;
C.NUM = ORD;

// ------------------------------------------------------------------ the announcer (2026-11-24)
// The user: "every time you get an achievement, or do something, a voice should announce what you did and that you are
// amazing or great. Link it to the notifications that show up when you liberate a store and discover something."
// Every good-news banner (U.banner) gets a voice: first WHAT you did ("Achievement unlocked: Local!", "Mission complete:
// Bread Run!", "Store liberated!"), then a cheer ("You're amazing!"). Lines are pre-voiced with Kokoro like the missions
// (speaker 'announcer', tools/voice_missions.py), so these must stay pure: tools/vo_lines.mjs lists them at build time.
// SHOUT.ev: id -> [what the announcer says, priority]. SHOUT.match turns a banner into an event id (or null = silent).
C.SHOUT = {
  ev: {
    liberated: ['Store liberated! The people are free!', 3], metro: ['Metro station freed!', 3], secret: ['Secret found!', 3],
    dex: ['New discovery for the Dex!', 2], level: ['Level up!', 3], colour: ['The colour is coming back!', 3],
    block: ['Block restored! Full colour!', 3], friend: ['You made a new friend!', 2], crush: ['Somebody has a crush on you!', 2],
    date: ['What a lovely date!', 2], set: ['Sticker set complete!', 3], feat: ['New feat unlocked!', 2],
    borough: ['New borough discovered!', 2], discover: ['New block discovered!', 2], mega: ['Mega figment defeated!', 3],
    boss: ['King Blob is defeated!', 3], rare: ['Rare monster down!', 2], turf: ['This block is yours now!', 3],
    home: ['Welcome to your new home!', 2], biz: ['Grand opening! Your business is open!', 3], crown: ['All hail the new royalty of the streets!', 3],
    shooter: ['New shooter unlocked!', 2], star: ['You were the star of the show!', 2], loot: ['Epic loot!', 2],
    monsters: ['Monster hunter!', 2], rep: ['Your reputation is growing!', 2], ride: ['New ride! Time to cruise!', 2],
    pet: ['A new best friend!', 2], tuned: ['Tuned in! The whole neighbourhood is on your map!', 2], ufo: ['Close encounter!', 1],
    crate: ['Look what was in the crate!', 1], foe: ['You figured that one out!', 3], generic: ['Nice work!', 1],
  },
  praise: ["You're amazing!", "You're incredible!", 'Absolute legend!', 'The city loves you!', "You're on fire!", 'Unstoppable!',
    "Who's awesome? You're awesome!", 'Brilliant work!', 'Superstar!', 'You make this city shine!', 'Look at you go!',
    'Hero of the block!', 'Outstanding!', 'Pure greatness!', "You're the best!", 'What a champion!'],
};
C.SHOUT.achRaw = n => 'Achievement unlocked: ' + n + '!';
C.SHOUT.missionRaw = t => 'Mission complete: ' + t + '!';
// banner (title, kind) -> {id, raw, pri} or null. Bad news (fail), plain notices (day) and borough greetings stay silent.
C.SHOUT.match = function (title, kind, D) {
  const t = String(title || ''), k = String(kind || ''), bare = t.replace(/^\S+\s+/, '');
  const ev = id => ({ id, raw: C.SHOUT.ev[id][0], pri: C.SHOUT.ev[id][1] });
  if (k === 'fail' || k === 'day' && !/^🗺️ Discovered/.test(t)) return null;
  if (k === 'ach') { const a = D && D.RPG && D.RPG.ACH.find(x => x.n === bare); return a ? { id: 'ach', raw: C.SHOUT.achRaw(a.n), pri: 4 } : ev('generic'); }
  if (/^🏆 /.test(t) && D) { const m = D.MISSIONS.find(x => x.title === bare); if (m) return { id: 'mission', raw: C.SHOUT.missionRaw(m.title), pri: 4 }; }
  if (/^🚇 .* is free!$/.test(t)) return ev('metro');
  if (/ is free!$/.test(t)) return ev('liberated');
  if (/^👾 Figured out/.test(t)) return ev('foe');
  if (/^🔍 Secret/.test(t)) return ev('secret');
  if (/New in the Dex/.test(t)) return ev('dex');
  if (/^Level \d+!$/.test(t)) return ev('level');
  if (/BLOCK RESTORED/.test(t)) return ev('block');
  if (/in full colour!$/.test(t)) return ev('colour');
  if (/New friend!/.test(t)) return ev('friend');
  if (/likes you!$/.test(t)) return ev('crush');
  if (/lovely date/.test(t)) return ev('date');
  if (/Set complete!/.test(t)) return ev('set');
  if (/^\S+ Feat: /.test(t)) return ev('feat');
  if (/New borough:/.test(t)) return ev('borough');
  if (/^🗺️ Discovered/.test(t)) return ev('discover');
  if (/MEGA DOWN/.test(t)) return ev('mega');
  if (/King Blob is no more/.test(t)) return ev('boss');
  if (/^💀 .* is down!$/.test(t)) return ev('rare');
  if (/ is yours!$/.test(t)) return ev('turf');
  if (/Home sweet home/.test(t)) return ev('home');
  if (/Grand opening/.test(t)) return ev('biz');
  if (/ of the Streets!$/.test(t)) return ev('crown');
  if (/New shooter/.test(t)) return ev('shooter');
  if (/You were the star/.test(t)) return ev('star');
  if (/New best friend/.test(t)) return ev('pet');
  if (/Tuned in/.test(t)) return ev('tuned');
  if (/Close encounter/.test(t)) return ev('ufo');
  if (/It was in the crate|was in the crate/.test(t)) return ev('crate');
  if (/^loot/.test(k)) { const q = +(/q(\d)/.exec(k) || [0, 0])[1]; return q >= 3 ? ev('loot') : null; }
  if (k === 'boro') return null;                       // "Welcome to <borough>" (the new-borough banner matched above)
  if (k === 'level' && /monsters bonked/.test(t + '')) return ev('monsters');
  if (k === 'friend' && /: /.test(t)) return ev('rep');
  if (k === 'done' && /!$/.test(t) && /Press V|ride/i.test(t)) return ev('ride');
  return k === 'done' || k === 'level' || k === 'friend' ? ev('generic') : null;
};
// every line the announcer can say (for tools/vo_lines.mjs)
C.SHOUT.lines = function (D) {
  const out = Object.keys(C.SHOUT.ev).map(id => C.SHOUT.ev[id][0]).concat(C.SHOUT.praise);
  for (const a of D.RPG.ACH) out.push(C.SHOUT.achRaw(a.n));
  for (const m of D.MISSIONS) out.push(C.SHOUT.missionRaw(m.title));
  return [...new Set(out)];
};

C.attach = function (G) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE;
  const Cn = { playing: false };
  const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let scene = null, alive = true;
  if (G.rpg && G.rpg.onLevel && U.afterTalk) { const light = G.rpg.onLevel; G.rpg.onLevel = n => U.afterTalk(() => { if (alive) light(n); }); }   // the gold light of a new level washed out the scene that follows a mission
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const testing = () => !!window.CFT_TEST;
  const enabled = () => G.save.settings.cine !== false && (!testing() || !!window.CFT_TEST.cine);
  const voiceOn = () => G.save.settings.voice !== false && !(testing() && window.CFT_TEST.mute !== false);
  // the media Worker's root (ArkMusic.base is its music/ folder): clips are <root>vo/cft/<file>.mp3
  const base = () => window.CFT_VO_BASE || ((window.ArkMusic && window.ArkMusic.base) || 'https://arkvital-media.addanapp.workers.dev/').replace(/music\/?$/, '');
  function st() {
    const s = G.save;
    if (!s.cine || typeof s.cine !== 'object') s.cine = {};
    if (!s.cine.ch || typeof s.cine.ch !== 'object') s.cine.ch = {};
    return s.cine;
  }
  st();

  Cn.clip = function (id, raw, place) {
    const V = window.CFT_VO;
    if (!V || !V.clips) return null;
    let c = V.clips[C.key(id, raw, place)];
    if (c && !Array.isArray(c)) c = c[G.save.pref === 'bf' ? 'bf' : 'gf'] || c.gf;
    return c ? { url: base() + (V.dir || 'vo/cft/') + c[0] + '.mp3', dur: c[1], env: c[2] || '' } : null;
  };

  // ------------------------------------------------------------------ little sounds (Web Audio, no files)
  let actx = null;
  function sfx(kind) {
    if (!G.save.settings.sound || testing()) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime, out = actx.createGain();
      out.connect(window.CFTVolume.out(actx, 'sfx'));
      if (kind === 'whoosh' || kind === 'swish') { // filtered noise sweeping up
        const len = kind === 'whoosh' ? 0.7 : 0.35, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
        const src = actx.createBufferSource(), bp = actx.createBiquadFilter();
        src.buffer = buf; bp.type = 'bandpass'; bp.Q.value = 1.4;
        bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(kind === 'whoosh' ? 2600 : 4200, t + len);
        out.gain.value = kind === 'whoosh' ? 0.22 : 0.12;
        src.connect(bp); bp.connect(out); src.start(t);
      } else if (kind === 'pop') { // a firework opens, far away
        const len = 0.9, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 5);
        const src = actx.createBufferSource(), lp = actx.createBiquadFilter(); src.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = 700; out.gain.value = 0.3; src.connect(lp); lp.connect(out); src.start(t);
      } else if (kind === 'boom') { // a low hit under a title card
        const o = actx.createOscillator();
        o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.9);
        out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.5, t + 0.02); out.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
        o.connect(out); o.start(t); o.stop(t + 1.3);
      } else if (kind === 'stamp') { // MISSION COMPLETE: a thump and a bright chord
        const o = actx.createOscillator();
        o.type = 'triangle'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.3);
        out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.45, t + 0.01); out.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o.connect(out); o.start(t); o.stop(t + 0.6);
        [523, 659, 784, 1046].forEach((f, i) => {
          const oo = actx.createOscillator(), g = actx.createGain();
          oo.type = 'triangle'; oo.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t + 0.05 + i * 0.03); g.gain.exponentialRampToValueAtTime(0.07, t + 0.08 + i * 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
          oo.connect(g); g.connect(window.CFTVolume.out(actx, 'sfx')); oo.start(t + 0.05 + i * 0.03); oo.stop(t + 1.2);
        });
      } else if (kind === 'ring') { // a phone ringing twice
        [0, 0.42].forEach(dl => [[1318, 0], [1046, 0.09]].forEach(([f, d2]) => {
          for (let k = 0; k < 2; k++) {
            const o = actx.createOscillator(), g = actx.createGain(), s0 = t + dl + d2 + k * 0.18;
            o.type = 'sine'; o.frequency.value = f;
            g.gain.setValueAtTime(0.0001, s0); g.gain.exponentialRampToValueAtTime(0.06, s0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s0 + 0.08);
            o.connect(g); g.connect(window.CFTVolume.out(actx, 'sfx')); o.start(s0); o.stop(s0 + 0.1);
          }
        }));
      }
    } catch (e) { /* no audio */ }
  }

  // ------------------------------------------------------------------ geometry
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = y => V3(0, y, 0);
  const ME = () => W.myBody && W.myBody();
  // Where a face is, how big, which way it looks: {p, k (size: 1 = a tall adult), r (metres), f (flat direction) or null}
  const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _b = new THREE.Box3();
  function headOf(fig) {
    const u = fig.userData || {}, bone = (u.model && u.model.bones && u.model.bones.Head) || u.head, p = V3(0, 0, 0);
    if ((u.kind === 'person' && bone) || (u.kind === 'tale' && u.head)) {
      fig.updateWorldMatrix(true, false); bone.getWorldPosition(p); const k = fig.getWorldScale(_s).y; p.y += 0.1 * k;
      const f = V3(0, 0, -1).applyQuaternion(fig.getWorldQuaternion(_q)); f.y = 0; f.normalize();
      return { p, k, r: 0.11 * k, f };
    }
    _b.setFromObject(fig); if (_b.isEmpty()) { fig.getWorldPosition(p); p.y += 1; return { p, k: 0.77, r: 0.1, f: null }; }   // a goose, a snail: the upper part of it
    _b.getCenter(p); const h = _b.max.y - _b.min.y; p.y = _b.min.y + h * 0.68;
    return { p, k: Math.max(0.4, h / 1.75), r: Math.min(0.3, h * 0.1), f: null };
  }
  function myHead() { const b = ME(), P = W.player.pos; if (b) return headOf(b); const k = W.CHAR_K || 1; return { p: V3(P.x, P.y + 1.62 * k, P.z), k, r: 0.11 * k, f: null }; }
  const flat = v => { v.y = 0; const l = Math.hypot(v.x, v.z) || 1; v.x /= l; v.z /= l; return v; };
  const faceYaw = (from, to) => Math.atan2(to.x - from.x, to.z - from.z) + Math.PI;   // a figure faces along its -z
  // pull the camera in front of a wall that stands between it and what it looks at
  function fit(look, cam) {
    if (!W.rayCast) return cam;
    const d = cam.clone().sub(look), len = d.length();
    if (len < 0.3) return cam;
    d.divideScalar(len);
    const h = W.rayCast(look.x, look.y, look.z, d.x, d.y, d.z, len, 0.3);
    return h ? look.clone().addScaledVector(d, Math.max(0.3, h.d - 0.35)) : cam;
  }
  function groundY(v) { const g = W.surfaceAt ? W.surfaceAt(v.x, v.z) : W.groundAt(v.x, v.z); if (v.y < g + 0.3) v.y = g + 0.3; return v; }
  const aspectNow = () => (W.renderer && W.renderer.domElement.clientWidth / Math.max(1, W.renderer.domElement.clientHeight)) || (innerWidth / innerHeight);

  // A shot = camera from a -> b and look-at from la -> lb over the line, fov fa -> fb. v = {side, up, turn, near}: the same shot from
  // the other side, higher, further round, closer.
  function makeShot(kind, S, v) {
    const H = S.fig ? headOf(S.fig) : null, sp = H && H.p, me = myHead(), ph = me.p, side = v.side || 1, up = UP;
    const yaw0 = W.cine && W.cine.still && W.cine.face != null ? W.cine.face : W.player.face || 0;
    const toS = sp ? flat(sp.clone().sub(ph)) : V3(Math.sin(yaw0), 0, Math.cos(yaw0));
    const right = V3(-toS.z, 0, toS.x).multiplyScalar(side);   // the side of the line we stay on (the 180-degree rule)
    let s;
    if (kind === 'two' && sp) {
      const M = sp.clone().lerp(ph, 0.5); M.y -= 0.15;
      s = { a: M.clone().addScaledVector(right, 4.4).add(up(1.1)).addScaledVector(toS, -0.8), b: M.clone().addScaledVector(right, 3.5).add(up(0.55)).addScaledVector(toS, -0.4), la: M, lb: M.clone(), fa: 50, fb: 44 };
    } else if (kind === 'close' && sp) {   // the speaker, from just past your shoulder
      const F = toS.clone().negate();
      s = { a: sp.clone().addScaledVector(F, 1.55).addScaledVector(right, 0.62).add(up(-0.05)), b: sp.clone().addScaledVector(F, 1.3).addScaledVector(right, 0.5).add(up(-0.02)), la: sp.clone().add(up(-0.06)), lb: sp.clone().add(up(-0.04)), fa: 36, fb: 32 };
    } else if (kind === 'ots' && sp) {     // past your shoulder at the speaker (well to the side: you stand close, and your hair would hide them)
      s = { a: ph.clone().addScaledVector(toS, -0.62).addScaledVector(right, 1.12).add(up(0.12)), b: ph.clone().addScaledVector(toS, -0.5).addScaledVector(right, 0.95).add(up(0.08)), la: sp.clone().add(up(-0.1)), lb: sp.clone().add(up(-0.08)), fa: 44, fb: 41 };
    } else if (kind === 'low' && sp) {     // a low hero angle on both of you (from the side: from behind you, your back hid the speaker)
      const M = sp.clone().lerp(ph, 0.5), F = toS.clone().negate();
      const a = M.clone().addScaledVector(F, 0.9).addScaledVector(right, 3); a.y = M.y - 1.15;
      const b = M.clone().addScaledVector(F, 0.7).addScaledVector(right, 2.5); b.y = M.y - 1.05;
      s = { a, b, la: M.clone().add(up(0.05)), lb: M.clone().add(up(0.1)), fa: 50, fb: 47 };
    } else if (kind === 'crane') {         // the chapter card: high above you, rising and turning
      const yaw = (W.player.face || 0) + 0.6 * side;
      s = { a: ph.clone().add(V3(Math.sin(yaw) * 11, 5.5, Math.cos(yaw) * 11)), b: ph.clone().add(V3(Math.sin(yaw + 0.5 * side) * 13, 11, Math.cos(yaw + 0.5 * side) * 13)), la: ph.clone().add(up(-0.6)), lb: ph.clone().add(up(-1)), fa: 55, fb: 50, wide: true };
    } else if (kind === 'win') {           // your face, close, from beside whoever you talk to: the mission is done
      const F = toS, r2 = V3(-F.z, 0, F.x).multiplyScalar(side); if (!sp) F.set(-Math.sin(yaw0), 0, -Math.cos(yaw0)), r2.set(-F.z * side, 0, F.x * side);
      s = { a: ph.clone().addScaledVector(F, 1.25).addScaledVector(r2, 0.72).add(up(0.02)), b: ph.clone().addScaledVector(F, 1.02).addScaledVector(r2, 0.55).add(up(0.03)), la: ph.clone().add(up(-0.09)), lb: ph.clone().add(up(-0.05)), fa: 42, fb: 38 };
    } else {                               // 'hero': you, from the front (phone calls, or nobody to look at)
      const F = sp ? toS : V3(-Math.sin(yaw0), 0, -Math.cos(yaw0)), r2 = V3(-F.z, 0, F.x).multiplyScalar(side);
      kind = 'hero';
      s = { a: ph.clone().addScaledVector(F, 2.5).addScaledVector(r2, 0.9).add(up(-0.05)), b: ph.clone().addScaledVector(F, 2).addScaledVector(r2, 0.6).add(up(0)), la: ph.clone().add(up(-0.14)), lb: ph.clone().add(up(-0.1)), fa: 40, fb: 36 };
    }
    s.kind = kind;
    // characters are drawn at W.CHAR_K (2026-11-28): the camera comes in by the same factor so faces fill the shot as before
    // (around what it looks at; over-the-shoulder around your head, so your shoulder stays in the frame). Somebody bigger: further back.
    const ck = Math.max(W.CHAR_K || 1, kind === 'hero' || kind === 'win' || kind === 'crane' ? me.k : Math.max(me.k * (kind === 'close' ? 0 : 1), H ? H.k : 0));
    if (kind !== 'crane') for (const [k, l] of [['a', 'la'], ['b', 'lb']]) { const o = kind === 'ots' ? ph : s[l]; s[k] = o.clone().add(s[k].clone().sub(o).multiplyScalar(ck * (v.near || 1))); }
    // a tall phone screen sees less from side to side: wide shots step back so both people stay in the frame
    const aspect = aspectNow();
    if ((kind === 'two' || kind === 'low') && aspect < 1.25) {
      const k = Math.min(2.4, 1.25 / Math.max(0.4, aspect));
      s.a = s.la.clone().add(s.a.clone().sub(s.la).multiplyScalar(k));
      s.b = s.lb.clone().add(s.b.clone().sub(s.lb).multiplyScalar(k));
    }
    for (const [k, l] of [['a', 'la'], ['b', 'lb']]) {
      const d = s[k].clone().sub(s[l]);
      if (v.turn) { const c = Math.cos(v.turn * side), n = Math.sin(v.turn * side), x = d.x; d.x = x * c + d.z * n; d.z = -x * n + d.z * c; }
      if (v.up) d.y += v.up * Math.hypot(d.x, d.z);
      s[k] = groundY(fit(s[l], s[l].clone().add(d)));
    }
    return s;
  }

  // ------------------------------------------------------------------ is it a good picture? (2026-12-25, toxic round 4: "cutscenes shot
  // by a drunk pigeon"). No shot is used before it was looked at: whose face it is about must be in the picture, between the black
  // bars, turned to us, big enough, with nothing in front of it, and nothing may fill the lens. First by sums (walls, cars, people),
  // then on a very small picture of the real street (W.shotDepth), which also sees trees, signs, hair and whatever you carry.
  const TC = Object.assign({ wait: 0.35, air: 8, near: 12, high: 2.6, seen: 0.5, lens: 0.25, again: 0.5, looks: 5 }, D.TUNE.cine), pcam = new THREE.PerspectiveCamera();
  function people() {   // everybody whose body could be in the way
    const out = [], P = W.player.pos, add = o => { if (o && o.visible !== false && o.position && Math.hypot(o.position.x - P.x, o.position.z - P.z) < 12 && !out.includes(o)) out.push(o); };
    for (const p of (W.peds && W.peds()) || []) add(p.obj);
    for (const a of G.rt.actors.values()) add(a.obj);
    for (const f of G.rt.followers || []) add(f.obj);
    if (scene) scene.figs.forEach(add);
    return out;
  }
  function covered(cam, h, own, list) {   // something solid between the lens and a face
    const d = h.p.clone().sub(cam), len = d.length(); if (len < 0.2) return true; d.divideScalar(len);
    if (W.rayCast && W.rayCast(h.p.x, h.p.y, h.p.z, -d.x, -d.y, -d.z, len, 0.1)) return true;
    for (let t = 0.1; t < len - 0.15; t += 0.12) {
      const x = cam.x + d.x * t, y = cam.y + d.y * t, z = cam.z + d.z * t;
      if (y < W.groundAt(x, z) + 1.55 && ((W.carAt && W.carAt(x, z, 0.12)) || (W.trafficAt && W.trafficAt(x, z, 0.12)))) return true;
      for (const o of list) { if (o === own) continue; const up = y - o.position.y, k = o.userData.kk || W.CHAR_K || 1, r = up < 1.38 * k ? 0.25 * k : up < 1.95 * k ? 0.2 * k : 0; if (r && up > -0.1 && Math.hypot(x - o.position.x, z - o.position.z) < r) return true; }
    }
    return false;
  }
  function faceIn(cam, h, wide) {   // the whole head in the picture, between the bars, and not from behind
    const p = h.p.clone().project(cam), d = h.p.distanceTo(cam.position), ry = h.r / (Math.tan(cam.fov * Math.PI / 360) * d), rx = ry / cam.aspect;
    const bar = 2 * Math.min(0.17, (scene && scene.bar) || 0.12);
    if (p.z > 1 || Math.abs(p.x) > 0.97 - rx * 1.5 || p.y + ry * 1.7 > 1 - bar || p.y - ry * 1.3 < -1 + bar || (!wide && ry < 0.025)) return null;
    if (h.f && !wide) { const c = flat(cam.position.clone().sub(h.p)); if (h.f.x * c.x + h.f.z * c.z < 0.02) return null; }
    return { p, d, rx, ry };
  }
  // S = whose shot, need = the faces that must be seen
  let why = '';
  function goodAt(pos, look, fov, kind, need, list, deep) {
    pcam.fov = fov; pcam.aspect = aspectNow(); pcam.near = 0.1; pcam.far = 400; pcam.position.copy(pos); pcam.lookAt(look); pcam.updateProjectionMatrix(); pcam.updateMatrixWorld(true);
    const wide = kind === 'crane', at = [];
    for (const [h, own] of need) { const q = faceIn(pcam, h, wide); why = q ? 'covered' : 'frame'; if (!q || covered(pos, h, own, list)) return false; at.push([h, q]); }
    if (!wide) for (const o of list) { const k = W.CHAR_K || 1, up = pos.y - o.position.y; if (up > -0.2 && up < 2 * k && Math.hypot(pos.x - o.position.x, pos.z - o.position.z) < 0.45 * k) { why = 'body'; return false; } }
    const m = deep && W.shotDepth ? W.shotDepth(pos, look, fov) : null; if (!m) return true;
    scene && (scene.looks = (scene.looks || 0) + 1);
    for (const [h, q] of at) {
      let n = 0, ok = 0;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { if (x * x + y * y > 10) continue; n++; const px = Math.floor((q.p.x + q.rx * x / 3 + 1) / 2 * m.w), py = Math.floor((q.p.y + q.ry * y / 3 + 1) / 2 * m.h), z = m.at(px, py); if (z > q.d - 0.35 * h.k - 0.05 && (wide || !h.f || z < q.d + 0.4 * h.k)) ok++; }
      if (ok < n * TC.seen) { why = 'seen ' + (ok / n).toFixed(2); return false; }
    }
    const lim = Math.min(0.75, at[0][1].d * 0.6), y0 = Math.floor(m.h * 0.12); let n = 0, full = 0;
    for (let y = y0; y < m.h - y0; y += 3) for (let x = 0; x < m.w; x += 3) { n++; if (m.at(x, y) < lim) full++; }
    why = 'lens ' + (full / n).toFixed(2);
    return full < n * TC.lens;
  }
  const TRIES = [[1], [-1], [1, 0.3], [-1, 0.3], [1, 0, 0.45], [-1, 0, 0.45], [1, 0.1, 0, 0.75], [-1, 0.1, 0, 0.75], [1, 0.55], [-1, 0.55], [1, 0.35, -0.4], [-1, 0.35, -0.4]];
  // the shot asked for, or the nearest thing to it that shows the face: the other side, higher, closer, then a calmer kind; null = no good one
  function plan(kind, S, side, only) {
    const me = ME(), mine = myHead(), H = S.fig ? headOf(S.fig) : null, list = people(); let looks = 0;
    if (S.fig) { if (!list.includes(S.fig)) list.push(S.fig); S.fig.userData.kk = H.k; }
    if (me) { me.userData.kk = mine.k; list.push({ position: W.player.pos, userData: { kk: mine.k }, me: true }); }
    const own = list[list.length - 1];
    const log = Cn.looked = [];   // what was tried and why not (tests, the sweep)
    const kinds = only || !S.fig ? [kind] : [kind].concat(['close', 'two', 'ots'].filter(k => k !== kind));
    for (const k of kinds) {
      const need = !S.fig || k === 'crane' ? [[mine, own]] : k === 'two' ? [[H, S.fig], [mine, own]] : [[H, S.fig]];
      if (k === 'two') { mine.f = null; if (Math.abs(mine.p.y - H.p.y) > 1.2) continue; }   // a profile will do
      let bad = 0;
      for (const [sd, up, turn, near] of TRIES) {
        if (looks >= TC.looks || bad > 1) break;   // twice no good on the real picture: another kind of shot
        const s = makeShot(k, S, { side: sd * side, up, turn, near });
        if (!goodAt(s.a, s.la, s.fa, k, need, list, false) || !goodAt(s.b, s.lb, s.fb, k, need, list, false)) { log.push(k + ':' + why); continue; }
        looks++;
        if (!goodAt(s.a, s.la, s.fa, k, need, list, true)) { bad++; log.push(k + ':real ' + why); continue; }
        s.side = sd * side; s.need = S.fig ? [S.fig] : [];
        return s;
      }
    }
    return null;
  }

  // ------------------------------------------------------------------ the overlay
  function castInfo(id) {
    if (id === 'kid') { const k = G.save.kids && G.save.kids[0]; return { n: k ? k.name : 'Kid', e: '🧒' }; }
    if (id === 'narrator') return { n: '', e: '🎬' };
    const c = D.CAST[id];
    return c ? { n: c.n, e: c.e, key: id } : { n: '', e: '💬' };
  }
  function buildOverlay() {
    const ov = U.overlay(
      '<div class="cft-cine" data-cine-root>' +
        '<div class="cft-cine-dark" data-cdark hidden><div class="cft-cine-pic"><b data-cpic></b><span data-cpicn></span></div></div>' +
        '<div class="cft-cine-bar top"><button type="button" class="cft-cine-skip" data-cskip aria-label="Skip the scene">Skip <kbd>Esc</kbd></button></div>' +
        '<div class="cft-cine-card" data-ccard hidden></div>' +
        '<div class="cft-cine-call" data-ccall hidden><div class="cft-cine-ring"><i></i><i></i><i></i><b data-ccface></b></div><div><small>📞 On the phone</small><strong data-ccname></strong></div></div>' +
        '<div class="cft-cine-bar bot"><div class="cft-cine-sub" data-csub hidden aria-live="polite"><b class="cft-cine-who" data-cwho></b><p data-ctext></p></div><span class="cft-cine-next" data-cnext aria-hidden="true">▶</span></div>' +
      '</div>', 'cft-cine-wrap');
    return ov;
  }

  // ------------------------------------------------------------------ playing a scene
  // o: {first (the first line's shot), who, raw: [content lines], ctx (G.text tokens), vplace (the voice's {place}), kind, m, actor (the giver's figure)}
  Cn.play = async function (o) {
    let lines = (o.raw || []).filter(Boolean);
    if (!lines.length && !o.chapter) return true;
    // you are in a shop, on the phone, at the map: the scene waits until you close it (2026-12-26: buying the smartphone started Max's call
    // behind the shop window). Only sheets you can always close yourself; a question or a fade that leads here is no sheet.
    while (alive && U.sheetOpen && U.sheetOpen()) await sleep(120);
    while (scene && enabled()) { const old = scene; Cn.skip(); await old.ended; }   // one scene at a time: the old one wraps up first
    if (!enabled() || scene || !W || !alive) {
      // the old dialogue box (tests, "Cinematic scenes" off), still voiced when there is a clip
      const vo = !testing() && voiceOn() ? new VoiceQueue(lines.map(raw => { const sp = C.speaker(raw, o.who, D, o.kind); return Cn.clip(sp.id, raw, o.vplace); })) : null;
      return U.dialog({ who: o.who, lines: lines.map(l => G.text(l, o.ctx)), onLine: vo ? i => vo.play(i) : null, onClose: vo ? () => vo.stop() : null });
    }
    const sc = scene = { o, lines, i: -1, skipAll: false, next: null, t: 0, side: 1, figs: new Set(), done: false };
    sc.ended = new Promise(r => { sc.endRes = r; });
    Cn.playing = true;
    let show = null;   // a big scene (cft-show-scenes.js) with its own set, people and words
    const held = await stand(o);   // a roll or a jump ends first (at most TC.wait); a web pull, a climb or a drive goes on afterwards
    if (!held && G.show) try { show = sc.show = G.show.open(o); } catch (e) { console.error('[cft] show', e); }
    if (show) lines = sc.lines = show.lines;
    const ov = sc.ov = buildOverlay(), el = ov.el;
    const $ = s => el.querySelector(s);
    const root = $('[data-cine-root]'), card = $('[data-ccard]'), call = $('[data-ccall]'), sub = $('[data-csub]'), who = $('[data-cwho]'), tx = $('[data-ctext]');
    U.cineMode(true);
    if (window.ArkMusic) window.ArkMusic.duck(0.32);
    sfx('whoosh');
    setTimeout(() => root.classList.add('in'), 20);
    // the people in the scene
    const main = { id: o.who, fig: held || show ? null : o.actor || (G.actorOf ? G.actorOf(o.who) : null) };
    if (main.fig && !close(main.fig)) main.fig = null;   // too far off to talk to: a call
    // face to face: you step to a set spot right in front of them, half a person apart (W.TALK_GAP) (2026-11-24, the user: the main character stood
    // "weirdly placed", wherever E was pressed: beside them, too close or metres away)
    if (main.fig && W.stageBefore && !W.stageBefore(main.fig)) turnTo(main.fig);
    sc.side = 1;
    if (main.fig) sc.figs.add(main.fig);
    const figOf = id => show ? show.fig(id) : (id === o.who ? main.fig : held || !G.actorOf ? null : (f => (f && close(f) ? f : null))(G.actorOf(id, TC.near)));
    // input: next line / skip all
    const next = () => { if (sc.next) sc.next(); };
    const skipAll = () => { sc.skipAll = true; next(); };
    el.addEventListener('click', e => { if (e.target.closest('[data-cskip]')) { skipAll(); return; } next(); });
    const key = e => {
      if (!U.isTop(ov)) return;
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); skipAll(); return; }
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') { e.preventDefault(); e.stopPropagation(); next(); }
    };
    document.addEventListener('keydown', key, true);
    // the camera + animation loop
    let shot = null, shotT = 0, shotDur = 3, speaker = null, envFn = () => 0, last = performance.now(), raf = 0, pose = null;
    // every frame (requestAnimationFrame; a timer stands in when frames stall, e.g. a hidden or headless tab)
    const loop = now => { if (sc.done) return; raf = requestAnimationFrame(loop); frame(now); };
    const watchdog = setInterval(() => { if (!sc.done && performance.now() - last > 90) frame(performance.now()); }, 50);
    const frame = now => {
      if (sc.done) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; sc.t += dt;
      shotT += dt;
      if (show) { if (sc.live) try { show.frame(dt, speaker && speaker.id, envFn()); } catch (e) { if (!sc.bad) console.error('[cft] show ' + show.id, e); sc.bad = 1; } }
      else if (shot) {
        const k = REDUCED ? 0 : Math.min(1, shotT / shotDur), e = k * k * (3 - 2 * k);
        const pos = shot.a.clone().lerp(shot.b, e), look = shot.la.clone().lerp(shot.lb, e);
        const fov = shot.fa + (shot.fb - shot.fa) * e;
        W.cine = { pos, look, fov, face: faceNow(), pose, still: true };
        if (!sc.dark && shot.kind !== 'win' && shot.need && (sc.lookT = (sc.lookT || 0) + dt) > TC.again) {   // somebody walked, or a car drove, into the picture: another shot
          sc.lookT = 0;
          if (goodAt(pos, look, fov, 'crane', shot.need.length ? shot.need.map(f => [headOf(f), f]) : [[myHead(), null]], people(), false)) sc.lost = 0;
          else if (++sc.lost > 1) { sc.lost = 0; const s2 = plan(shot.need.length ? 'close' : 'hero', { fig: shot.need[0] || null }, shot.side || 1); if (s2) { shot = s2; shotT = 0; } }
        }
      } else if (held) W.cine = null;
      const env = envFn();
      for (const f of sc.figs) {
        const talking = speaker && f === speaker.fig;
        f.userData.talk = talking ? env : 0;
        f.rotation.y = faceYaw(f.position, W.player.pos);   // everybody in the scene looks at you
        W.animate(f, 0, dt, f.userData.cheerT > 0 ? 'cheer' : 'talk');
        if (f.userData.cheerT > 0) f.userData.cheerT -= dt;
        if (W.mouth) W.mouth(f, talking ? env : 0);
      }
      if (sc.callOn) {   // the caller's portrait talks: it bobs with the voice and the rings swell
        call.style.setProperty('--ring', (1 + env * 0.5).toFixed(2));
        call.querySelector('b').style.transform = 'scale(' + (1 + env * 0.12).toFixed(3) + ') rotate(' + (Math.sin(sc.t * 9) * env * 6).toFixed(1) + 'deg)';
      }
      if (sc.words) {
        const n = Math.ceil(sc.words.length * Math.min(1, (sc.lineT() + 0.15) / Math.max(0.6, sc.lineDur * 0.9)));
        for (let i = sc.shown; i < n; i++) sc.words[i].classList.add('on');
        sc.shown = Math.max(sc.shown, n);
      }
    };
    const addFig = f => { if (f && !show && !f.userData.cine) { sc.figs.add(f); f.userData.cine = true; f.rotation.y = faceYaw(f.position, W.player.pos); f.updateMatrixWorld(true); } };
    if (main.fig) addFig(main.fig);
    raf = requestAnimationFrame(loop);
    const faceNow = () => { const tgt = speaker && speaker.fig ? speaker.fig.position : main.fig ? main.fig.position : null; return tgt && pose !== 'phone' ? faceYaw(W.player.pos, tgt) : sc.yaw != null ? sc.yaw : W.player.face || 0; };   // you face whoever talks
    const darkEl = $('[data-cdark]');
    // the dark card: a face or a little picture instead of a shot of something else
    const dark = q => { sc.dark = !!q; root.classList.toggle('dark', !!q); darkEl.hidden = !q; if (q) { $('[data-cpic]').innerHTML = q.face; $('[data-cpicn]').textContent = q.n || ''; darkEl.querySelector('.cft-cine-pic').classList.toggle('call', !!q.call); } };
    const faceCard = (ci, isCall) => ({ face: G.face(ci.key, ci.e), n: isCall ? '📞 ' + ci.n : ci.n, call: isCall });
    // picks and sets a shot that was looked at first; without a good one: the card q
    const setShot = (kind, S, dur, q) => {
      if (show) return true;
      let s = held ? null : plan(kind, S, sc.side);
      if (!s && !held && kind === 'hero' && W.cine && W.cine.still) {   // your nose to a wall: turn round for the call
        const f0 = W.cine.face == null ? W.player.face || 0 : W.cine.face;
        for (const q of [Math.PI, Math.PI / 2, -Math.PI / 2]) { W.cine.face = W.avatar.rotation.y = f0 + q; W.avatar.updateMatrixWorld(true); s = plan(kind, S, sc.side); if (s) { sc.yaw = f0 + q; break; } }
      }
      shotT = 0; shotDur = dur; sc.lost = sc.lookT = 0;
      if (s) { shot = s; sc.side = s.side; dark(null); } else dark(q || { face: '🎬' });
      return !!s;
    };
    if (show) { dark({ face: esc(show.def.card[0]), n: show.def.card[1] }); try { await show.ready(); } catch (e) { console.error('[cft] show ' + show.id, e); } sc.live = true; await sleep(200); dark(null); }   // built behind a card
    // the first picture: names, marks and beams leave the street before the first shot is looked at
    if (!held && !show) { const c = W.camera.position.clone(), d = W.camera.getWorldDirection(V3(0, 0, 0)).add(c); W.cine = { pos: c, look: d, fov: W.camera.fov, face: faceNow(), pose: null, still: true }; }
    await new Promise(r => { const tm = setTimeout(r, 90); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(tm); r(); })); });
    sc.bar = root.querySelector('.cft-cine-bar.bot').offsetHeight / Math.max(1, innerHeight);
    // wait for a line's time to pass (or a click); resolves 'next' | 'skip'
    const hold = () => testing() && window.CFT_TEST.cineHold;   // screenshots: nothing moves on until a click
    const wait = ms => new Promise(res => { let tm = 0; const done = v => { clearTimeout(tm); sc.next = null; res(v); }; sc.next = () => done('next'); if (!hold()) tm = setTimeout(() => done('time'), ms); });
    const vq = new VoiceQueue([]);
    try {
      // ---- the narrator's chapter card (first mission of a chapter)
      if (o.chapter && !sc.skipAll) {
        const ch = o.chapter, raw = C.chapterRaw(ch), clip = Cn.clip('narrator', raw, '');
        card.hidden = false;
        card.className = 'cft-cine-card chapter';
        card.innerHTML = '<small>' + (ch.side || ch.id === 10 ? ch.side || 'Side stories' : ch.id > 13 ? 'The last chapter' : ch.id > 10 ? 'A villain' : 'Chapter ' + C.NUM[ch.id]) + '</small><strong><span>' + esc(ch.e) + '</span> ' + esc(ch.n) + '</strong><p>' + esc(ch.blurb) + '</p>';
        setTimeout(() => card.classList.add('in'), 20);
        sfx('boom');
        speaker = null; pose = null;
        const dur = (clip ? clip.dur : 4.2) + 0.9;
        setShot('crane', main, dur + 1, { face: esc(ch.e) });
        darkEl.hidden = true;   // the chapter card has its own words and picture
        sub.hidden = true;
        const h = voiceOn() ? vq.playClip(clip) : null;
        envFn = () => 0;
        await wait(dur * 1000);
        vq.stop();
        card.classList.remove('in');
        await sleep(REDUCED ? 0 : 260);
        card.hidden = true;
        void h;
      }
      // ---- the intro's title card
      if (o.kind === 'intro' && o.m && !sc.skipAll) {
        const ch = D.CHAPTERS.find(c => c.id === o.m.ch);
        const ci = castInfo(o.who);
        card.hidden = false;
        card.className = 'cft-cine-card title';
        card.innerHTML = '<small>' + esc(ch ? (ch.id === 10 ? 'Around the Block' : ch.id > 10 ? ch.e + ' ' + ch.n : 'Chapter ' + ch.id + ' · ' + ch.n) : 'Mission') + '</small><strong>' + esc(o.m.title) + '</strong><em>' + G.face(ci.key, ci.e) + esc(' with ' + ci.n) + '</em>';
        setTimeout(() => card.classList.add('in'), 20);
        sfx('boom');
        pose = main.fig ? null : 'phone';
        setShot(main.fig ? 'two' : 'hero', main, 3.2, faceCard(ci, !main.fig));
        sub.hidden = true;
        if (await wait(1900) === 'next') { /* clicked: straight to the lines */ }
        card.classList.remove('in');
      }
      // ---- the lines
      const kinds = o.kind === 'outro' ? ['low', 'close', 'ots', 'close', 'two'] : o.kind === 'say' ? ['close', 'ots', 'close', 'low'] : ['close', 'ots', 'close', 'low', 'ots', 'two'];
      let firstLine = true, logged = 0;
      const logLine = raw => { logged++; const q = C.speaker(raw, o.who, D, o.kind), c = castInfo(q.id); U.log.add({ kind: 'talk', e: c.e, k: c.key, who: c.n, text: U.touchWords(G.text(q.text, o.ctx)) }); };   // the phone's Messages
      for (let i = 0; i < lines.length && !sc.skipAll; i++) {
        if (show) { sub.hidden = true; speaker = null; envFn = () => 0; await show.before(i, wait, () => sc.skipAll); if (sc.skipAll) break; }
        const raw = lines[i], sp = C.speaker(raw, o.who, D, o.kind), ci = castInfo(sp.id);
        logLine(raw);
        const fig = sp.id ? figOf(sp.id) : null;
        if (fig) addFig(fig);
        speaker = { id: sp.id, fig };
        const mood = window.CFTFaces && sp.id && sp.id !== 'narrator' ? window.CFTFaces.moodOf(sp.text, sp.id, o.kind) : 'calm';   // their face says what the line says, yours answers (cft-faces.js)
        if (W.mood) { if (fig) W.mood(fig, mood); W.mood(null, mood === 'calm' ? 'calm' : window.CFTFaces.back(mood)); }
        const clip = sp.id && sp.id !== 'everyone' ? Cn.clip(sp.id, raw, o.vplace) : null;
        const text = U.touchWords(G.text(sp.text, o.ctx));   // the clip above is found by the written line, this is only what you read
        const dur = clip && voiceOn() ? clip.dur : Math.max(2.2, text.length * 0.058);
        // the shot
        const callOff = () => { sc.callOn = false; call.hidden = true; call.classList.remove('in'); };
        if (show) show.line(i, dur + 0.5);
        else if (fig) { pose = null; callOff(); setShot(firstLine && o.first ? o.first : o.kind === 'intro' && firstLine && !o.m ? 'two' : kinds[i % kinds.length], speaker, dur + 0.6, faceCard(ci)); }
        else if (sp.id && sp.id !== 'everyone' && sp.id !== 'narrator') { // nobody here to look at: a phone call, with the caller's face
          const again = sc.callOn; if (!again) sfx('ring');
          sc.callOn = true; pose = 'phone';
          $('[data-ccface]').innerHTML = G.face(ci.key, ci.e); $('[data-ccname]').textContent = ci.n;
          if (!(firstLine && o.first && plan(o.first, { fig: null }, sc.side) && setShot(o.first, { fig: null }, dur + 0.6))) setShot('hero', { fig: null }, dur + 0.6, faceCard(ci, true));   // o.first: this call opens with the city (the roof of the first mission)
          call.hidden = false; if (!again) setTimeout(() => call.classList.add('in'), 20);
        } else if (main.fig && (sp.id === 'everyone' || o.kind === 'scene')) { pose = null; callOff(); setShot('two', main, dur + 0.6, faceCard(castInfo(o.who))); }   // about the two of you, here
        else { pose = null; callOff(); dark(storyCard(o, raw)); }   // told: a barista, a cashier, a girl with a cake. They are not in this street, so no street
        firstLine = false;
        // subtitles, word by word
        sub.hidden = false;
        who.innerHTML = ci.n ? G.face(ci.key, ci.e) + ' ' + esc(ci.n) : '';
        who.hidden = !ci.n;
        who.style.setProperty('--who', colorOf(sp.id));
        tx.innerHTML = text.split(/(\s+)/).map(w => /^\s+$/.test(w) ? w : '<span>' + esc(w) + '</span>').join('');
        sc.words = [...tx.querySelectorAll('span')]; sc.shown = 0;
        sub.classList.remove('pop'); void sub.offsetWidth; sub.classList.add('pop');
        // the voice (or the clock when there's none)
        const t0 = performance.now();
        sc.lineDur = dur;
        sc.lineT = () => (performance.now() - t0) / 1000;
        const h = voiceOn() && clip ? vq.playClip(clip) : null;
        envFn = () => {
          if (h && h.ok()) return h.env();
          const t = sc.lineT();
          return t < dur - 0.2 ? Math.max(0, Math.sin(t * 13) * 0.5 + Math.sin(t * 7.3) * 0.35) : 0;   // no audio: a plausible flap
        };
        const end = await new Promise(res => {
          let tm = 0, settled = false;
          const fin = v => { if (settled) return; settled = true; clearTimeout(tm); sc.next = null; res(v); };
          sc.next = () => { if (sc.words && sc.shown < sc.words.length && !sc.skipAll) { sc.words.forEach(w => w.classList.add('on')); sc.shown = sc.words.length; if (!h || !h.ok()) { fin('next'); return; } } fin('next'); };
          const check = () => { if (settled) return; if (hold()) { tm = setTimeout(check, 200); return; } const t = sc.lineT(); if ((h && h.ok()) ? h.ended() || t > dur + 4 : t > dur + 0.25) { tm = setTimeout(() => fin('time'), 380); return; } tm = setTimeout(check, 60); };
          check();
        });
        void end;
        vq.stop();
        speaker = { id: sp.id, fig };
      }
      if (show && !sc.skipAll) { sub.hidden = true; speaker = null; envFn = () => 0; await show.before(-1, wait, () => sc.skipAll); }
      while (logged < lines.length) logLine(lines[logged]);   // you skipped the rest: it can be read later
      envFn = () => 0;
      // ---- the outro's stamp
      if (o.kind === 'outro' && o.m && !sc.skipAll) {
        sub.hidden = true; call.hidden = true; sc.callOn = false; pose = null; speaker = null;
        card.hidden = false;
        card.className = 'cft-cine-card stamp';
        card.innerHTML = '<strong>Mission complete</strong><small>' + esc(o.m.title) + '</small>';
        setTimeout(() => card.classList.add('in'), 20);
        sfx('stamp');
        if (main.fig) main.fig.userData.cheerT = 1.6;
        if (W.mood) { W.mood(null, 'joy', 7); if (main.fig) W.mood(main.fig, 'joy', 5); }
        pose = 'cheer';
        if (!setShot('win', { fig: null }, 2.2, { face: '🏆' }) && !setShot('hero', { fig: null }, 2.2, { face: '🏆' }) && main.fig) setShot('low', main, 2.2, { face: '🏆' });   // you did it: your own face, for once (2026-12-28)
        await wait(1700);
      }
    } finally {
      vq.stop();
      sc.done = true; for (const s of sc.osc || []) try { s.stop(); } catch (e) { /* over */ }
      cancelAnimationFrame(raf);
      clearInterval(watchdog);
      document.removeEventListener('keydown', key, true);
      if (show) try { show.close(); } catch (e) { console.error('[cft] show', e); }
      for (const f of sc.figs) { f.userData.cine = false; f.userData.talk = 0; if (W.mouth) W.mouth(f, 0); if (W.mood && f.userData.mood) W.mood(f, f.userData.mood, 2.5); }
      if (W.mood) W.mood(null, o.kind === 'outro' ? 'joy' : 'smile', o.kind === 'outro' ? 6 : 2);
      root.classList.remove('in');
      root.classList.add('out');
      if (window.ArkMusic) window.ArkMusic.duck(1);
      await sleep(REDUCED || testing() ? 0 : 280);
      W.cine = talk;   // back to the talk it came out of, or to your own camera
      U.cineMode(false);
      ov.close();
      scene = null;
      Cn.playing = false;
      sc.endRes();
      if (G.dirty) G.dirty();
    }
    return true;
  };
  // ---- the calm before it: who may be in it, and you on your feet
  const close = f => { const p = W.player.pos; return Math.hypot(f.position.x - p.x, f.position.z - p.z) < TC.near && Math.abs(f.position.y - p.y) < TC.high && (W.ride ? W.ride().mode !== 'drive' : true); };
  function turnTo(f) { W.player.face = W.player.heading = faceYaw(W.player.pos, f.position); f.rotation.y = faceYaw(f.position, W.player.pos); W.settle && W.settle(); }
  // true = you are in the middle of something that must not be cut (at the wheel, on a wall, on a web, high in the air): the world
  // stops as it is, the scene is told on the dark card, and you go on exactly where you were
  async function stand(o) {
    const p = W.player, busy = () => !p.grounded || p.dodge || p.climb || W.tether || (W.swinging && W.swinging()), driving = () => !!W.ride && W.ride().mode === 'drive';
    if (o.actor && !driving() && close(o.actor)) { W.settle && W.settle(); return false; }   // you pressed E: here and now
    const up = () => p.climb || W.tether || (W.swinging && W.swinging()) || (!p.grounded && p.pos.y - W.surfaceAt(p.pos.x, p.pos.z, p.pos.y + 0.3) > 2.2);
    for (const t0 = performance.now(); up() && !driving() && !G.rt.busy && !U.isOpen() && performance.now() - t0 < TC.air * 1000;) await sleep(50);
    for (const t0 = performance.now(); busy() && !driving() && !G.rt.busy && !U.isOpen() && performance.now() - t0 < TC.wait * 1000;) await sleep(25);
    if (driving() || p.climb || W.tether) return true;
    const y = W.surfaceAt(p.pos.x, p.pos.z, p.pos.y + 0.3), roof = W.roofAt ? W.roofAt(p.pos.x, p.pos.z) : null, floor = roof != null && roof < p.pos.y + 0.5 ? Math.max(y, roof) : y;
    if (!p.grounded) { if (p.pos.y - floor > 2.2) return true; p.pos.y = floor; }
    if (W.settle && !(W.ride && W.ride().kind)) W.settle();   // on a board or a bike you keep your speed for afterwards
    return false;
  }
  function storyCard(o, raw) {   // the place this step was about, else the chapter
    const st = o.m && (o.m.steps || []).find(q => (q.say || []).includes(raw)), at = st && D.KINDS[st.at || st.to], ch = o.m && D.CHAPTERS.find(c => c.id === o.m.ch);
    return { face: esc(at ? at.e : ch ? ch.e : '🎬'), n: at ? (o.ctx && o.ctx.place) || at.n : '' };
  }
  // ---- while you choose an answer or a quiz runs: the two of you, face to face, beside the card. Returns "stop".
  let talk = null;
  Cn.frame = function (fig) {
    if (!enabled() || scene || !fig || !close(fig) || aspectNow() < 1.3) return () => {};
    turnTo(fig); fig.updateMatrixWorld(true);
    let s = null; W.cine = { pos: W.camera.position.clone(), look: fig.position, fov: 50, face: W.player.face, still: true };
    for (const sd of [1, -1]) {   // the pair in the left part of the picture, the card has the middle
      const q = plan('two', { fig }, sd, true); if (!q) continue;
      const v = q.la.clone().sub(q.a), l = v.length(), fov = q.fa + 8, half = Math.tan(fov * Math.PI / 360) * l * aspectNow(), side = V3(-v.z, 0, v.x).normalize().multiplyScalar(half * 0.63);
      s = { pos: q.a, look: q.la.clone().add(side), fov }; break;
    }
    if (!s) { W.cine = null; return () => {}; }
    const mine = talk = W.cine = Object.assign(s, { face: W.player.face, pose: null, still: true });
    return () => { if (talk === mine) talk = null; if (W.cine === mine) W.cine = null; };
  };
  Cn.sfx = sfx;
  // a tune out of nothing: [[note (semitones from A4, null = rest), beats], ...], o = {bpm, wave, vol, down}
  Cn.tune = function (notes, q) {
    q = q || {}; if (!G.save.settings.sound || testing()) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); let t = actx.currentTime + 0.05; const b = 60 / (q.bpm || 100), mine = scene;
      for (const [n, l] of notes) { const len = l * b; for (const c of n == null ? [] : [].concat(n)) for (const [h, v] of [[1, 1], [2, 0.28], [3, 0.1]]) { const s = actx.createOscillator(), g = actx.createGain(); s.type = q.wave || 'triangle'; s.frequency.value = 440 * Math.pow(2, (c + (q.down || 0)) / 12) * h; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime((q.vol || 0.07) * v, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + len * 1.15 + 0.12); s.connect(g); g.connect(window.CFTVolume.out(actx, 'music')); s.start(t); s.stop(t + len * 1.15 + 0.2); if (mine) mine.osc = (mine.osc || []).concat(s); } t += len; }
    } catch (e) { /* no audio */ }
  };
  Cn.on = enabled;   // scenes play (Settings, and not in the tests)
  Cn.skip = () => { if (scene) { scene.skipAll = true; if (scene.next) scene.next(); } };
  // the first mission of a chapter opens with the narrator (once per save)
  Cn.chapterFor = function (m) {
    if (!m || !enabled()) return null;
    const ch = D.CHAPTERS.find(c => c.id === m.ch), s = st();
    if (!ch || s.ch[ch.id]) return null;
    s.ch[ch.id] = 1;
    return ch;
  };
  Cn.destroy = () => { alive = false; talk = null; Cn.skip(); shoutVq.stop(); clearTimeout(shoutT); if (U.banner === shoutBanner) U.banner = rawBanner; };

  // ---- the announcer: every good-news banner is said out loud, then a cheer (C.SHOUT above)
  // One at a time; while a mission scene talks it waits; a backlog keeps only the two most important (and none older than 12 s).
  // Cn.shoutLog = what it said (tests read it, also when voices are muted). settings.announcer false = silent.
  const shoutVq = new VoiceQueue([]), shoutQ = [];
  let shoutBusy = false, shoutT = 0, lastPraise = -1;
  Cn.shoutLog = []; Cn.voiceLog = [];
  Cn.sample = () => { if (!Cn.playing) shoutVq.playClip(Cn.clip('announcer', C.SHOUT.praise[0], '')); };   // a word to judge the speech slider by
  const shoutOn = () => G.save.settings.announcer !== false;
  // Somebody else's recorded line (your sweetheart, Percy, Gnorbert), in the announcer's queue: two of them never talk at once.
  // o: {pri (the announcer's are 1-3), keep: seconds it may wait before it is old news}
  Cn.tell = function (id, raw, o) {
    if (!alive) return null; o = o || {};
    const e = { own: id, clip: Cn.clip(id, raw, ''), raw, pri: o.pri || 2, keep: (o.keep || 12) * 1000, at: Date.now() };
    Cn.tellLog.push({ id, raw, clip: !!e.clip, at: Date.now() }); if (Cn.tellLog.length > 40) Cn.tellLog.shift();
    if (!e.clip) return e; shoutQ.push(e); if (shoutQ.length > 2) { shoutQ.sort((a, b) => b.pri - a.pri || b.at - a.at); shoutQ.length = 2; }
    if (!shoutBusy) nextShout(); return e;
  };
  // how wide somebody's mouth is open right now, 0..1 (cft-rubble.js). With the voices off: as long as the line would take
  let own = null; Cn.voiceOf = id => { if (own && own.id === id && !own.h.ended()) return own.h.env(); const l = Cn.tellLog[Cn.tellLog.length - 1]; return !voiceOn() && l && l.id === id && Date.now() - l.at < 600 + l.raw.length * 55 ? Math.abs(Math.sin(Date.now() / 90)) : 0; };
  Cn.tellLog = []; Cn.talking = () => shoutBusy || shoutQ.length > 0;
  Cn.shout = function (title, kind) {
    if (!alive || !shoutOn()) return null;
    const e = C.SHOUT.match(title, kind, D);
    if (!e) return null;
    let p;
    const n = C.SHOUT.praise.length;   // never the same praise twice in a row, without a retry loop (a stubbed Math.random froze the page, 2026-11-27)
    p = n > 1 && lastPraise != null && lastPraise >= 0 ? (lastPraise + 1 + Math.floor(Math.random() * (n - 1))) % n : Math.floor(Math.random() * n);
    lastPraise = p;
    e.praise = C.SHOUT.praise[p]; e.at = Date.now();
    U.log.add({ kind: 'street', e: '📣', who: 'A voice from above', text: e.praise });
    Cn.shoutLog.push({ id: e.id, raw: e.raw, praise: e.praise });
    if (Cn.shoutLog.length > 30) Cn.shoutLog.shift();
    shoutQ.push(e);
    if (shoutQ.length > 2) { shoutQ.sort((a, b) => b.pri - a.pri || b.at - a.at); shoutQ.length = 2; }
    if (!shoutBusy) nextShout();
    return e;
  };
  function nextShout() {
    clearTimeout(shoutT);
    if (!alive) return;
    while (shoutQ.length && Date.now() - shoutQ[0].at > (shoutQ[0].keep || 12000)) shoutQ.shift();
    const e = shoutQ.shift();
    if (!e) { shoutBusy = false; return; }
    shoutBusy = true;
    if (Cn.playing) { shoutQ.unshift(e); shoutT = setTimeout(nextShout, 600); return; }   // a mission scene is talking: after it
    if (e.own && G.jokes && G.jokes.now) { shoutQ.unshift(e); shoutT = setTimeout(nextShout, 500); return; }   // it can wait
    const a = e.own ? e.clip : Cn.clip('announcer', e.raw, ''), b = e.own ? null : Cn.clip('announcer', e.praise, '');
    if (!voiceOn() || (!a && !b) || (!e.own && G.learn && G.learn.speaking())) { shoutT = setTimeout(nextShout, 300); return; }
    if (window.ArkMusic) window.ArkMusic.duck(0.45);
    if (e.own && G.learn) G.learn.duck(true);   // over the lesson, which gets softer meanwhile
    const done = () => { if (G.learn) G.learn.duck(false); if (window.ArkMusic && !Cn.playing) window.ArkMusic.duck(1); shoutT = setTimeout(nextShout, 700); };
    const play = (clip, then) => {
      if (!clip) { then(); return; }
      const h = shoutVq.playClip(clip);
      Cn.voiceLog.push({ who: e.own || 'announcer', t0: Date.now(), dur: clip ? clip.dur : 0 }); if (Cn.voiceLog.length > 40) Cn.voiceLog.shift();
      if (!h) { then(); return; }
      own = { id: e.own, h };
      const t0 = Date.now(), lim = (clip.dur + 1.5) * 1000;
      const tick = () => { if (!alive) return; if (h.ended() || Date.now() - t0 > lim || Cn.playing) then(); else shoutT = setTimeout(tick, 120); };
      shoutT = setTimeout(tick, 150);
    };
    play(a, () => { shoutT = setTimeout(() => play(b, done), a ? 120 : 0); });
  }
  const rawBanner = U.banner;
  const shoutBanner = function (title, sub, kind, color) { const r = rawBanner.apply(this, arguments); try { Cn.shout(title, kind); } catch (err) { /* never break a banner */ } return r; };
  U.banner = shoutBanner;

  const COLS = { max: '#8fd14f', rosa: '#ff7aa2', kim: '#ff8a5c', okafor: '#b49bff', priya: '#9fb4ff', dmitri: '#6fb7ff', luna: '#3fe0c5', kai: '#ffd23f', jay: '#c79bff',
    noor: '#f4f1ea', benny: '#ffa45c', zoe: '#e58cff', ollie: '#b6e35a', sam: '#ff9ccc', vera: '#ffd27a', coco: '#ff8fd0', tomas: '#ffffff', bouchard: '#8fb3ff', chad: '#ffd166', mayor: '#ffc21f', kid: '#ffe08a', tiny: '#7fe0ff', toaster: '#ffb14f' };
  const colorOf = id => COLS[id] || '#ffc21f';
  return Cn;
};

// One voice at a time: plays a clip, says how far it got and how open the mouth is right now.
function VoiceQueue(clips) { this.clips = clips || []; this.cur = null; }
VoiceQueue.prototype.playClip = function (clip) {
  this.stop();
  if (!clip) return null;
  const a = new Audio();
  a.preload = 'auto';
  a.src = clip.url; window.CFTVolume.play(a);
  let failed = false, started = false, ended = false;
  a.addEventListener('playing', () => { started = true; });
  a.addEventListener('ended', () => { ended = true; });
  a.addEventListener('error', () => { failed = true; });
  const p = a.play();
  if (p && p.catch) p.catch(() => { failed = true; });
  const env = clip.env || '';
  const h = {
    a,
    ok: () => !failed && (started || a.currentTime > 0 || !a.paused),
    ended: () => ended || failed,
    env: () => { if (!started || ended) return 0; const i = Math.floor(a.currentTime * 20); const c = env.charCodeAt(i); return c >= 48 && c <= 57 ? (c - 48) / 9 : 0; },
  };
  this.cur = h;
  return h;
};
VoiceQueue.prototype.play = function (i) { return this.playClip(this.clips[i]); };
VoiceQueue.prototype.stop = function () { if (this.cur) { try { this.cur.a.pause(); this.cur.a.src = ''; } catch (e) { /* gone */ } this.cur = null; } };

C.VoiceQueue = VoiceQueue;
window.CFTCine = C;
})();
