// Every line people, drivers, animals and figments say in a speech bubble (W.say), for tools/voice_npcs.py - not shipped.
//   node tools/npc_lines.mjs   -> JSON on stdout: {lines: [{key, raw, say, cast}]}   cast: 'folk' or 'soft' (rendered twice, a woman and
//   a man) or 'beast' (not rendered since 2026-12-28: creatures make noises, tools/creature_noises.py). Key = CFTVoices.key (cft-voices.js), the same code the game uses.
// Sources: the street-life files (street_lines.mjs), lists of cft-content.js (below) and every piece of text inside a W.say( / sayAt( / chatter( call.
import { DATA } from './engine_files.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { street } from './street_lines.mjs';

const assets = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'theme', 'assets');
const read = f => readFileSync(path.join(assets, f), 'utf8');
const ctx = { console };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of [...DATA.filter(f => !/tale|street/.test(f)), 'cft-voices.js']) vm.runInContext(read(f), ctx, { filename: f });
const D = ctx.CFT_DATA, V = ctx.CFTVoices, out = new Map();

function spoken(t) {
  let s = t.replace(/\{NAME\}/g, '{name}').replace(/,\s*\{name\}/g, '').replace(/\{name\},\s*/g, '').replace(/\{name\}(\.\.\.)?/g, 'friend$1').replace(/\{place\}/g, 'that place on the corner').replace(/\{pt\}/g, 'sweetheart')
    ;
  s = s.replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu, '').replace(/[*\[\]"]/g, ' ').replace(/\+(\d)/g, 'plus $1').replace(/\bNPC\.exe\b/, 'N P C dot exe');
  // capitals are shouting, not letters; keep real short forms
  const keep = new Set(['TV', 'DJ', 'UFO', 'NPC', 'ID', 'VIP', 'POV', 'XP']);
  s = s.replace(/\b[A-Z][A-Z']+\b/g, w => (keep.has(w) ? w : w.toLowerCase())).replace(/(^|[.!?]\s+)([a-z])/g, (m, a, c) => a + c.toUpperCase()).replace(/\bi\b/g, 'I').replace(/\bi'(m|ll|ve|d)\b/g, "I'$1");
  s = s.replace(/([a-z])\1{3,}/gi, '$1$1$1').replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
  return /[.!?]$/.test(s) ? s : s + '.';
}
function add(raw, cast) {
  if (typeof raw !== 'string' || !/[a-z]{2}/i.test(raw) || raw.length > 170 || /^💭|<|^#|^[a-z]+$/.test(raw)) return;
  if (/\{(?!name\}|place\}|pt\})/i.test(raw)) return;   // a number or a title in it: the words are never the same twice
  const key = V.key(raw);
  const was = out.get(key);
  if (!was || (was.cast === 'beast' && cast !== 'beast')) out.set(key, { key, raw, say: spoken(raw), cast });
}
const all = (v, cast) => { if (typeof v === 'string') add(v, cast); else if (v && typeof v === 'object') Object.values(v).forEach(x => all(x, cast)); };

// the lists. A line both use is a person's: the creature makes its noise anyway
all(D.KIND_LINES, 'beast'); all(D.MONSTER_LINES, 'beast');
for (const l of [D.CHAOS.CRITTERS, D.CHAOS.BRAINROT]) for (const c of l) all(c.say, 'beast');
for (const k of ['don', 'goons', 'strike', 'tickle', 'settled', 'hand']) all(D.WACKY.LINES[k], 'beast');
all(D.STORY.SNAIL.bites, 'beast');
for (const k in D.MOVES.kinds) if (D.MOVES.kinds[k] && D.MOVES.kinds[k].say) all(D.MOVES.kinds[k].say, 'beast');
for (const k in D.MOVES.list || {}) if (D.MOVES.list[k] && D.MOVES.list[k].say) all(D.MOVES.list[k].say, 'beast');
// 'soft': kind or worried words about you. The voices are still odd, but nobody clowns with these lines
for (const s of D.LIFE.STAGES) { all(s.calm, 'soft'); all(s.tense, 'soft'); }
all(D.LIFE.HEALED, 'soft'); for (const k in D.PRAISE) all(D.PRAISE[k].say, 'soft');
// the street-life files: every line in them (docs/dev/street-life.md). The things in cft-street-moments.js that aren't people make a noise
for (const { t, thing } of street(assets).lines) if (!thing) add(t, 'folk');
for (const k of ['STATIC_LINES', 'JOKE_REPLIES', 'BONKED', 'PILLOW_FIGHT', 'FOLK_THANKS', 'FOLK_SNUB', 'FOLK_KING', 'FOLK_RUDE', 'KEEPER_LINES', 'KEEPER_GIVEUP', 'RIVAL_LINES']) all(D[k], 'folk');
for (const k of ['yes', 'no', 'taken', 'sweet', 'miss', 'date', 'drama']) all(D.FLIRT[k], 'folk');
for (const k of ['flirts', 'cheers', 'welcome', 'gift', 'selfie', 'mainLines', 'outpost', 'borrow']) all(D.HYPE[k], 'folk');
all(D.FIRE_LINES, 'folk'); all(D.WACKY.LINES, 'folk'); all(D.CHAOS.FART, 'folk');
for (const k in D.STORY.SIDES) for (const q of ['say', 'npc', 'hit']) all(D.STORY.SIDES[k][q], 'folk');
for (const k of ['wrapped', 'popped', 'slow', 'torch', 'phone', 'lookup', 'bump', 'held']) all(D.STORY.ACTLINES[k], 'folk'); for (const q of D.STORY.ACTLINES.hold) add(q[0], 'folk');   // cft-rogues.js
all(D.ENCORE, 'folk');   // cft-encore.js: what people say while you do the 19 missions
all(D.SUPER.LIST.find(x => x.id === 'crew').say, 'folk');   // cft-surprise.js, cft-super.js
all(D.STORY.TAUNT, 'folk'); all(D.BUILD.DRIVERS, 'folk');
for (const k in D.WRECK) if (/^(CHAIN|LOVED|MEH|HATED|INSIDE|CAUGHT)$/.test(k)) all(D.WRECK[k], 'folk');

// the text inside the calls themselves
const BEASTS = /['"](MEOW|WOOF|Woof|Quack|QUACK|\*pur|\*happy wig|Hug|\*plays dead|HONK!|Ptoo|SKRAAA|One bar|Catch!|Boys\.|Bada|Pleasure)/;
function strings(s) { const r = []; const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g; let m; while ((m = re.exec(s))) r.push((m[1] != null ? m[1] : m[2]).replace(/\\(['"\\])/g, '$1')); return r; }
for (const f of readdirSync(assets).filter(f => /^cft-.*\.js$/.test(f) && !/content|story-data|voices|vo\.js|debug|street-/.test(f))) {
  const src = read(f);
  for (const m of src.matchAll(/(?:\bW\.say|\bsayAt|\bsnailSay|\bchatter)\(/g)) {
    let i = m.index + m[0].length, d = 1, q = null; const a = i;
    for (; i < src.length && d; i++) { const c = src[i]; if (q) { if (c === '\\') i++; else if (c === q) q = null; } else if (c === '\'' || c === '"' || c === '`') q = c; else if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; }
    const arg = src.slice(a, i - 1); if (/^W\.avatar/.test(arg)) continue;
    for (const s of strings(arg)) if (/[A-Z*]|\s/.test(s)) add(s, BEASTS.test(arg) ? 'beast' : 'folk');
  }
  for (const m of src.matchAll(/const (?:CHATTER|DRIVER) = ([\[{][\s\S]*?[\]}]);/g)) for (const s of strings(m[1])) add(s, f === 'cft-babies.js' ? 'beast' : 'folk');
  for (const m of src.matchAll(/(?:taunt: |line = pick\(\[)([^\n]*?)(?:\]\)|,\s*\w+:|\})/g)) for (const s of strings(m[1])) if (/\s|!/.test(s)) add(s, 'folk');
}
process.stdout.write(JSON.stringify({ lines: [...out.values()] }));
