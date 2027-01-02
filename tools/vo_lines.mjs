// Every spoken mission line, as the voice should say it. Used by tools/voice_missions.py (Kokoro) - not shipped.
//   node tools/vo_lines.mjs --tales    the storybook missions and battle only (cft-tale-data.js, tools/voice_tales.py); without it they are left out
//   node tools/vo_lines.mjs            -> JSON on stdout: {lines: [{key, variant, speaker, raw, say}], caps: [...]}
// The clip key comes from cft-cine.js (CFTCine.speaker / CFTCine.key), the same code the game uses to find a clip,
// so a line's voice is found again as long as its text, speaker and voice context ({place} at the intro) are unchanged.
import { DATA } from './engine_files.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.join(here, '..', 'theme', 'assets');
const TALES = process.argv.includes('--tales');
const ctx = { console };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of [...DATA.filter(f => !/street/.test(f) && (TALES || !/tale/.test(f))), 'cft-cine.js']) vm.runInContext(readFileSync(path.join(assets, f), 'utf8'), ctx, { filename: f });
const D = ctx.CFT_DATA, C = ctx.CFTCine;

// Words in capitals: true acronyms keep a spoken form, everything else is shouting and is said as a normal word
// (Kokoro spells out capitals: "FINE" would come out as "F-I-N-E").
const ACR = { DJ: 'DJ', TV: 'TV', OK: 'okay', XP: 'experience', UFO: 'UFO', ID: 'ID', VIP: 'VIP', ATM: 'cash machine', HQ: 'headquarters',
  MR: 'Mister', SUV: 'SUV', BBQ: 'barbecue', DIY: 'do it yourself', CEO: 'boss', PR: 'publicity', GPS: 'map', AI: 'robot brain', WIFI: 'wifi' };
const NUM = ['midnight', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'noon'];
const hour = h => h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? NUM[h] + ' in the morning' : h < 18 ? NUM[h - 12] + ' in the afternoon' : NUM[h - 12] + ' at night';
const caps = new Set();

function voiceText(text, place, variant) {
  const bf = variant === 'bf';
  let s = text;
  s = s.replace(/And \{name\}:/g, 'And listen:').replace(/,\s*\{name\}/g, '').replace(/\{name\},\s*/g, '').replace(/\{name\}/g, 'friend');
  s = s.replace(/\{kid\}/g, 'our little one');
  s = s.replace(/\{place\}/g, place || 'the spot');
  s = s.replace(/\{pt\}/g, bf ? 'boyfriend' : 'girlfriend').replace(/\{he\}/g, bf ? 'he' : 'she').replace(/\{He\}/g, bf ? 'He' : 'She')
    .replace(/\{him\}/g, bf ? 'him' : 'her').replace(/\{his\}/g, bf ? 'his' : 'her');
  s = s.replace(/\{biz\}/g, 'the business').replace(/\{home\}/g, 'home').replace(/\{street\}/g, 'this street').replace(/\{\w+\}/g, '');
  s = s.replace(/\b(\d{1,2}):00\b/g, (m, h) => hour(+h));
  s = s.replace(/\*[^*]+\*/g, '').replace(/\s*\(or [^)]*\)/g, '').replace(/\s&\s/g, ' and ');   // *stage directions*, "(or tap 📱)"
  s = s.replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu, '');
  s = s.replace(/\bM[Rr]\.\s*/g, 'Mister ');
  s = s.replace(/\b[A-Z][A-Z']*[A-Z]\b/g, w => { caps.add(w); return ACR[w] || w.toLowerCase(); });
  s = s.replace(/\.{3,}|…/g, '... ').replace(/\s+/g, ' ').trim();
  s = s.replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  return s.replace(/\bi\b/g, 'I').replace(/\bi'(m|ll|ve|d)\b/g, "I'$1");
}

const out = [], seen = new Set();
function add(id, raw, place, kind) {
  if (!id || id === 'everyone') return;           // a crowd cheering: no voice
  const sp = C.speaker(raw, id, D, kind);
  if (!sp.id || sp.id === 'everyone') return;
  const key = C.key(sp.id, raw, place);
  for (const variant of C.paired(sp.id, raw) ? ['gf', 'bf'] : [null]) {
    const k = key + (variant || '');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ key, variant, speaker: sp.id === 'sam' && variant === 'bf' ? 'sam_b' : sp.id, raw, say: voiceText(sp.text, place, variant) });
  }
}
const had = new Set();   // --tales: what the announcer says already without them
if (TALES) { const tl = D.MISSIONS.filter(m => m.tale), ch = D.CHAPTERS.filter(c => c.id === D.TALE.CH), M = D.MISSIONS, H = D.CHAPTERS; D.MISSIONS = M.filter(m => !m.tale); D.CHAPTERS = H.filter(c => c.id !== D.TALE.CH); for (const l of C.SHOUT.lines(D)) had.add(l); D.MISSIONS = tl; D.CHAPTERS = ch; }
// the big scenes have words of their own (cft-show-scenes.js)
if (!TALES) {
  vm.runInContext(readFileSync(path.join(assets, 'cft-show-scenes.js'), 'utf8'), ctx, { filename: 'cft-show-scenes.js' });
  const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any, construct: () => any });
  const shows = ctx.CFTShows(new Proxy({ D, TAU: Math.PI * 2 }, { get: (t, k) => (k in t ? t[k] : any) })).scenes;
  for (const id in shows) { const m = D.MISSIONS.find(q => q.id === id.split(':')[0]); const who = shows[id].who || (m && m.giver); if (!who) throw new Error('cft-show-scenes.js: no mission ' + id); for (const l of shows[id].all || shows[id].lines) add(who, l, ''); }
}
for (const m of D.MISSIONS) {
  const pl = C.introPlace(m, D);
  for (const l of m.intro || []) add(m.giver, l, pl);
  for (const l of m.outro || []) add(m.giver, l, '');
  for (const s of m.steps) {
    for (const l of s.scene || []) add('alice', l, '', 'scene');   // the talk before a wave (cft-tale.js)
    if (s.do !== 'choice') { for (const l of s.say || []) add(m.giver, l, '', 'say'); continue; }
    // a voiced scene (cft-story.js): whoever stands there speaks, and every answer has a reply; {place} never appears in them
    for (const l of (s.say || []).concat(...(s.opts || []).map(o => o.reply))) if (l !== '{diary}') add(s.who, l.replace(/^\?\w+=\w+\|/, ''), '', 'scene');
  }
}
if (!TALES) for (const w in D.ALREADY) for (const l of D.ALREADY[w]) add(w, l, '', 'say');   // you had done it before they asked (cft-game.js finish)
if (TALES) for (const w in D.TALE.BARK) for (const l of D.TALE.BARK[w]) add(w, l, '', 'scene');   // what they shout in the battle
if (!TALES) for (const k in D.CAMPAIGN.ROOF) for (const l of D.CAMPAIGN.ROOF[k]) add('max', l, '', 'scene');   // from the pavement, while you climb (cft-camp.js)
if (!TALES) for (const l of D.CAMPAIGN.WAKE) add('max', l, '', 'scene');   // the first thing anybody says to you (cft-camp.js endIntro)
for (const ch of D.CHAPTERS) {
  const raw = C.chapterRaw(ch);
  out.push({ key: C.key('narrator', raw, ''), variant: null, speaker: 'narrator', raw, say: voiceText(C.chapterSay(ch), '', null) });
}
// Percy Premium, King Gnorbert, and your sweetheart on what you have done (cft-payback-data.js)
if (!TALES && D.PAYBACK) {
  for (const k in D.FAMILY.LINES) for (const l of D.FAMILY.LINES[k]) add('sam', l, '', 'scene');   // cft-family.js
  for (const [id, b] of [['percy', D.PAYBACK.agent], ['gnorbert', D.PAYBACK.king], ['barkimedes', D.PAYBACK.tree]]) for (const k in b.LINES) for (const l of b.LINES[k]) add(id, l, '', 'scene');
  for (const id in D.GRUDGE.BOSS) { const b = D.GRUDGE.BOSS[id]; for (const k in b.LINES) for (const l of b.LINES[k]) add(id, l, '', 'scene'); }   // cft-grudge-data.js
  for (const id in D.RUBBLE.BOSS) { const b = D.RUBBLE.BOSS[id]; for (const k in b.LINES) for (const l of b.LINES[k]) add(id, l, '', 'scene'); }   // cft-rubble-data.js
  for (const id in D.REST.BOSS) { const b = D.REST.BOSS[id], v = D.REST.VOICE[id] || id; add(v, b.taunt, '', 'scene'); add(v, D.REST.see, '', 'scene'); add('sam', b.rumor, '', 'scene'); add('above', b.god, '', 'scene'); }   // cft-rest-data.js
if (!TALES && D.SPOT) for (const id in D.SPOT.SCOLD) for (const l of D.SPOT.SCOLD[id]) add({ agent: 'percy', king: 'gnorbert', tree: 'barkimedes' }[id] || id, l, '', 'scene');   // what a boss thinks of you (cft-spot-data.js)
for (const k in D.TAXMAN.t.LINES) for (const l of D.TAXMAN.t.LINES[k]) add('taxman', l, '', 'scene');   // the tax man (cft-taxman-data.js)
  for (const k in D.SWEET.EV) for (const l of D.SWEET.EV[k].l) add('sam', l, '', 'scene');
  for (const l of D.PARADE.SAY) { add('sam', l, '', 'scene'); add('max', l, '', 'scene'); } for (const l of D.PARADE.COCO) add('coco', l, '', 'scene');   // cft-parade-data.js
}
if (!TALES && D.CLUB) for (const id in D.CLUB.SAY) for (const l of D.CLUB.SAY[id]) add(id, l, '', 'scene');   // inside a dance club (cft-club.js)
// the announcer (C.SHOUT): every good-news banner said out loud, then a cheer
for (const raw of C.SHOUT.lines(D)) if (!had.has(raw)) out.push({ key: C.key('announcer', raw, ''), variant: null, speaker: 'announcer', raw, say: voiceText(raw, '', null) });
process.stdout.write(JSON.stringify({ lines: out, caps: [...caps].sort() }));
