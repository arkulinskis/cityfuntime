// Loads the four street-life files the way the game does, without a browser, and collects every line in them.
// Used by street_check.mjs and npc_lines.mjs (the voices).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const THING = /^moment (cloud|door|letter|echo|postbox|dandelion wishes)$/;   // words of things (they make a noise) or words you only read
export function street(assets) {
  const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
  for (const f of ['cft-content.js', 'cft-tower-data.js', 'cft-parade-data.js', 'cft-voices.js', 'cft-street-lines.js', 'cft-street-acts.js', 'cft-street-moments.js', 'cft-street-outfits.js']) vm.runInContext(readFileSync(path.join(assets, f), 'utf8'), ctx, { filename: f });
  const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any, construct: () => any });   // stands in for the game: the lists only need it when they run
  const D = ctx.CFT_DATA, K = Object.assign({}, { TAU: Math.PI * 2, sin: Math.sin, cos: Math.cos }), kit = new Proxy(K, { get: (t, k) => (k in t ? t[k] : any) });
  const A = ctx.CFTStreetActs(kit), M = ctx.CFTStreetMoments(kit), O = ctx.CFTStreetOutfits(kit), lines = [];
  const add = (v, w) => { if (typeof v === 'string') lines.push({ t: v, w, thing: THING.test(w) || w === 'moment button' }); else if (v && typeof v === 'object') Object.values(v).forEach(x => add(x, w)); };
  const S = D.STREET; for (const k in S) add(S[k], 'lines.' + k);
  for (const e of [...A.errands, ...A.bench]) add(e.say, 'acts ' + e.pose);
  for (const id in A.scenes) { add(A.scenes[id].say, 'scene ' + id); add(A.scenes[id].talk, 'scene ' + id); }
  for (const id in M) { add(M[id].lines, 'moment ' + id); add(M[id].folk, 'moment ' + id + ' folk'); }
  return { D, A, M, O, V: ctx.CFTVoices, lines };
}
