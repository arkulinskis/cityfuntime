// The engine's loader (cft-kit.js chain): all files are asked for at once, in the order they must run, and "try again" after a
// failed one fetches it and everything behind it again. Node, no browser: node tools/testing/loader_test.js. Run by tools/check.py.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const asked = [], tick = () => new Promise(r => setTimeout(r, 5));
const document = { querySelectorAll: () => [], createElement: () => ({}), head: { appendChild: s => asked.push(s) }, documentElement: { style: { setProperty() {} } }, addEventListener() {}, removeEventListener() {} };
const win = { document, location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, setTimeout, clearTimeout, console, addEventListener() {}, removeEventListener() {} };
win.window = win; vm.createContext(win);
const src = fs.readFileSync(path.join(__dirname, '../../theme/assets/cft-kit.js'), 'utf8');
vm.runInContext(src, win);
const list = [...src.match(/var ALL = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map(m => m[1]), name = s => s.src.replace('_/theme/', '');
(async () => {
  let r = win.CFT.load(); await tick();
  ok(asked.length === list.length && asked.every(s => s.async === false), 'all ' + list.length + ' files are asked for at once, kept in order');
  ok(asked.map(name).join() === list.join(), 'in the order of ALL');
  const bad = list.indexOf('cft-world.js');
  asked.forEach((s, i) => (i === bad ? s.onerror() : s.onload()));
  const err = await r.then(() => null, e => e);
  ok(err && /cft-world\.js/.test(err.message), 'a failed file says which one');
  asked.length = 0; r = win.CFT.load(); await tick();
  ok(asked.map(name).join() === list.slice(bad).join(), 'trying again fetches it and everything behind it, nothing else');
  asked.forEach(s => s.onload());
  ok(await r.then(() => true, () => false), 'and then the game loads');
  asked.length = 0; await win.CFT.load();
  ok(!asked.length, 'a second start fetches nothing');
  console.log(fails ? 'LOADER TEST FAILED' : 'LOADER TEST PASSED'); process.exit(fails ? 1 : 0);
})();
