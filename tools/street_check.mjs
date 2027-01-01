// Checks the four street-life files (docs/dev/street-life.md) without a browser: names that don't exist, scenes with nobody in them,
// lines that are too long, twice there or not recorded yet.   node tools/street_check.mjs   -> "STREET OK ..." or a list of problems
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { street } from './street_lines.mjs';

const assets = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'theme', 'assets'), bad = [], warn = [];
const { D, A, M, O, V, lines } = street(assets), S = D.STREET, POSES = new Set([...Object.keys(A.poses), 'wave', 'cheer', 'dance', 'sit', 'phone', 'talk', 'air', 'ground']);
// what missions talk about (cft-doing.js): its things and poses are there for everybody
{ const w = {}; new Function('window', readFileSync(path.join(assets, 'cft-doing.js'), 'utf8'))(w); const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any });
  const p = w.CFTDoing.props({}), q = w.CFTDoing.poses(any); for (const k in p) A.props[k] = A.props[k] || p[k]; for (const k in q) POSES.add(k); }
const pose = (p, w) => { if (!POSES.has(p)) bad.push(`${w}: no pose "${p}"`); }, prop = (p, w) => { if (p && !A.props[p] && p !== 'blanket') bad.push(`${w}: no prop "${p}"`); }, outfit = (o, w) => { if (o && !O[o]) bad.push(`${w}: no outfit "${o}"`); };
for (const k of A.low) pose(k, 'low');
for (const l of ['errands', 'bench']) A[l].forEach((e, i) => { pose(e.pose, `${l}[${i}]`); prop(e.prop, `${l}[${i}]`); if (!(e.w > 0)) bad.push(`${l}[${i}]: no weight`); if (l === 'errands' && !(e.secs > 0)) bad.push(`${l}[${i}]: no secs`); });
A.habits.forEach((h, i) => { if (h.id && !A.looks[h.id]) bad.push(`habits[${i}]: no look "${h.id}"`); prop(h.prop, `habits[${i}]`); });
for (const [id, s] of Object.entries(A.scenes)) {
  const w = 'scene ' + id;
  if (!['pave', 'park'].includes(s.where)) bad.push(w + ': where?'); if (!(s.w > 0) || !(s.r > 0)) bad.push(w + ': w or r missing'); if (!s.who || !s.who.length) bad.push(w + ': nobody in it');
  for (const p of s.who || []) { pose(p[2], w); prop(p[3], w); if (!['walk', 'kid', 'elder'].includes(p[4])) bad.push(`${w}: who is a "${p[4]}"?`); if (typeof p[5] !== 'number' && !['in', 'mid', 'out'].includes(p[5])) bad.push(`${w}: looks "${p[5]}"?`); prop(p[6], w); outfit(p[7], w); }
  for (const t of s.things || []) prop(t[0], w); if (s.game) pose(s.game, w);
  for (const l of s.say || []) if (Array.isArray(l) && !(s.who || [])[l[0]]) bad.push(`${w}: line for person ${l[0]}, who isn't there`);
  if (s.talk && s.who.length < 2) bad.push(w + ': a talk needs two people');
}
for (const [id, m] of Object.entries(M)) for (const k of ['secs', 'start', 'tick']) if (!m[k]) bad.push(`moment ${id}: no ${k}`);
for (const [id, o] of Object.entries(O)) { if (o.w == null) bad.push(`outfit ${id}: no w`); if (!o.head && !o.body && !o.hips) bad.push(`outfit ${id}: nothing to wear`); if (o.who && !['kid', 'elder'].includes(o.who)) bad.push(`outfit ${id}: who "${o.who}"?`); }
for (const t of [...S.talks, ...S.kidtalks]) if (!Array.isArray(t) || t.length < 2 || t.length > 6) bad.push('talk with ' + (t && t.length) + ' lines: ' + t);
for (const k of Object.keys(S.when)) if (!['rain', 'umbrella', 'night', 'morning', 'evening', 'park', 'dog', 'elder', 'jog', 'skate', 'bike', 'bench', 'run', 'wheels', 'roof'].includes(k) && !A.looks[k]) bad.push(`lines.when.${k}: nothing asks for that`);
const vo = readFileSync(path.join(assets, 'cft-npcvo.js'), 'utf8'), seen = new Map(); let quiet = 0;
for (const { t, w, thing } of lines) {
  if (t.length > 170) bad.push(`${w}: ${t.length} characters: ${t}`); if (/figment|monster|slime|\bdie[sd]?\b|\bdead\b|\bdeath\b/i.test(t)) bad.push(`${w}: a word nobody in the street says: ${t}`); if (/[—–]/.test(t)) bad.push(`${w}: a dash: ${t}`);
  if (thing) continue;
  if (seen.has(t) && w.startsWith('lines')) bad.push(`twice: ${t} (${seen.get(t)}, ${w})`); seen.set(t, w); if (/[a-z]/i.test(t) && !new RegExp('[ \'"]' + V.key(t) + '[ \'"]').test(vo)) { quiet++; if (process.argv.includes('--quiet')) console.log('not recorded: ' + t); }
}
// the big scenes (cft-show-scenes.js): poses, props and names that don't exist
{
  const src = readFileSync(path.join(assets, 'cft-show-scenes.js'), 'utf8'), shows = K => K.CFTShows(new Proxy({ TAU: 6.28 }, { get: (t, k) => (k in t ? t[k] : any) })), any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any, construct: () => any });
  const box = { window: {} }; new Function('window', src)(box.window); const X = shows(box.window); for (const p in X.poses) POSES.add(p);
  { // every thing and pose the missions name (cft-doing-data.js)
    if (!D.DOING) new Function('window', readFileSync(path.join(assets, 'cft-doing-data.js'), 'utf8'))({ CFT_DATA: D });
    const T = D.DOING, L = [...Object.values(T.item || {}), ...Object.values(T.visit || {}).map(act => ({ act })), ...Object.values(T.m || {}), ...Object.values(T.jobs || {}), ...Object.values(T.collect || {}), ...Object.values(T.buy || {}), ...Object.values(T.loose || {})];
    for (const o of L) { if (!o || typeof o !== 'object') continue; const a = o.act || (o.pose || o.prop ? o : {}), at = 'doing ' + JSON.stringify(o).slice(0, 70); for (const k of [o.carry && o.carry[0], a.prop, typeof a.give === 'string' && a.give, a.mail, a.withProp, a.withBack, ...(a.set || []).map(q => q[0])]) if (k && !X.props[k] && !A.props[k]) bad.push(`${at}: no prop "${k}"`); for (const k of [a.pose, a.with]) if (k && !['ground'].includes(k)) pose(k, at); }
  }
  for (const f of ['show-scenes', 'street-acts', 'street-moments', 'street-outfits']) for (const m of readFileSync(path.join(assets, `cft-${f}.js`), 'utf8').matchAll(/\bG\.([A-Z][A-Z0-9]{2,})\b/g)) if (!['SPHERE', 'CYL', 'CYL6', 'CONE', 'RING'].includes(m[1])) bad.push(`cft-${f}.js: no shape G.${m[1]}`);
  const pr = (k, w) => { if (k && !X.props[k] && !A.props[k]) bad.push(`${w}: no prop "${k}"`); }, NAMES = new Set(Object.keys(D.CAST).concat('me', 'sam', 'kid', 'busker'));
  for (const [id, s] of Object.entries(X.scenes)) {
    const w = 'big scene ' + id; if (!s.who && !D.MISSIONS.find(m => m.id === id.split(':')[0])) bad.push(w + ': no such mission');
    for (const [n, c] of Object.entries(s.cast)) { if (!c.animal && c.extra == null && !c.who && !NAMES.has(n)) bad.push(`${w}: who is ${n}?`); if (c.pose) pose(c.pose, w); pr(c.hold, w); if (c.outfit) outfit(c.outfit, w); if (c.wear && c.wear !== 'wedding') outfit(c.wear, w); }
    for (const t of s.things) pr(t[1], w); s.lines.forEach((l, i) => { if (!s.beats.some(b => b.line === i)) bad.push(`${w}: no beat for line ${i}`); }); for (const b of s.beats) if (!(b.secs > 0) && b.line == null) bad.push(w + ': a beat without secs or line'); else if (!b.cam) bad.push(w + ': a beat without a camera');
  }
  for (const m of src.matchAll(/S\.pose\((?:[^()]|\([^()]*\))*?, '(\w+)'\)/g)) pose(m[1], 'big scenes'); for (const m of src.matchAll(/S\.go\([^()]*'(\w+)'\)/g)) if (m[1].length > 3) pose(m[1], 'big scenes'); for (const m of src.matchAll(/S\.hold\('\w+', '(\w+)'/g)) pr(m[1], 'big scenes');
  for (const m of src.matchAll(/S\.mood\((?:[^()]|\([^()]*\))*?, '(\w+)'\)/g)) if (!new RegExp('\\b' + m[1] + ': ').test(readFileSync(path.join(assets, 'cft-faces.js'), 'utf8'))) bad.push('big scenes: no mood ' + m[1]);
  console.log(`big scenes: ${Object.keys(X.scenes).length}, ${Object.values(X.scenes).reduce((n, s) => n + s.beats.length, 0)} beats, ${Object.keys(X.poses).length} poses, ${Object.keys(X.props).length} props`);
}
if (quiet) warn.push(`${quiet} lines have no voice yet: python tools/voice_npcs.py, then upload (docs/dev/street-life.md)`);
for (const w of warn) console.log('note: ' + w);
if (bad.length) { console.log('STREET PROBLEMS\n  ' + bad.join('\n  ')); process.exit(1); }
console.log(`STREET OK (${lines.length} lines, ${S.talks.length + S.kidtalks.length} talks, ${Object.keys(A.poses).length} poses, ${A.errands.length + A.bench.length + A.habits.length} errands and habits, ${Object.keys(A.scenes).length} scenes, ${Object.keys(M).length} moments, ${Object.keys(O).length} outfits)`);
