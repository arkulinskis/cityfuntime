// The engine without running it (under a second): node tools/js_check.cjs [--unused]
//   1. every cft-*.js parses                    2. no name that exists nowhere (a typo in a branch no test walks through)
//   3. every file with attach(G ...) has a row in cft-parts.js, every row a file in ALL (cft-kit.js), needs / before name real rows
//   4. G.<part>.<method>( anywhere: the method exists in that part (or something adds it)
// --unused also lists what is declared and never read. Parser: tools/vendor/acorn.js (MIT). Run by tools/quick.py and tools/check.py.
'use strict';
const acorn = require('./vendor/acorn.js'), fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'theme', 'assets'), unused = process.argv.includes('--unused'), bad = [];
const BROWSER = new Set(('window document console performance navigator location localStorage sessionStorage indexedDB history screen self globalThis require module ' +
  'requestAnimationFrame cancelAnimationFrame setTimeout clearTimeout setInterval clearInterval requestIdleCallback queueMicrotask structuredClone getComputedStyle getSelection matchMedia ' +
  'addEventListener removeEventListener devicePixelRatio innerWidth innerHeight fetch atob btoa createImageBitmap crypto CSS THREE URL URLSearchParams Image Audio AudioContext OfflineAudioContext Blob Worker ' +
  'FontFace Event CustomEvent KeyboardEvent MouseEvent PointerEvent Element HTMLElement Node NodeFilter ResizeObserver IntersectionObserver MutationObserver AbortController AbortSignal TextDecoder TextEncoder ' +
  'OffscreenCanvas ImageData Path2D Response Request Headers DecompressionStream FileReader DOMParser IDBKeyRange MediaMetadata SpeechSynthesisUtterance speechSynthesis alert confirm').split(' ')
  .concat(vm.runInNewContext('Object.getOwnPropertyNames(globalThis)')));

function analyse(src) {   // -> {free: [[name, line]], scopes}
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', locations: true }), scopes = [], refs = [];
  const Scope = p => { const s = { p, v: new Map() }; scopes.push(s); return s; };
  const decl = (s, name, node, kind) => { if (!s.v.has(name)) s.v.set(name, { line: node.loc.start.line, kind, used: false }); };
  const names = (n, f) => {
    if (!n) return;
    if (n.type === 'Identifier') f(n); else if (n.type === 'ObjectPattern') n.properties.forEach(p => names(p.type === 'RestElement' ? p.argument : p.value, f));
    else if (n.type === 'ArrayPattern') n.elements.forEach(e => names(e, f)); else if (n.type === 'AssignmentPattern') names(n.left, f); else if (n.type === 'RestElement') names(n.argument, f);
  };
  const declare = (d, s) => names(d.id, i => decl(s, i.name, i, 'var'));
  const block = (body, s) => { for (const n of body) { if (n.type === 'VariableDeclaration' && n.kind !== 'var') n.declarations.forEach(d => declare(d, s)); if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') decl(s, n.id.name, n, 'function'); } };
  const vars = (n, s) => {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(x => vars(x, s)); return; } if (/Function/.test(n.type || '')) return;
    if (n.type === 'VariableDeclaration' && n.kind === 'var') n.declarations.forEach(d => declare(d, s));
    for (const k in n) if (k !== 'loc' && typeof n[k] === 'object') vars(n[k], s);
  };
  const target = (n, s, write) => {   // the left side of = or a parameter: what is written, and the defaults inside it are read
    if (!n) return;
    if (n.type === 'Identifier') { if (write) refs.push([n, s, true]); } else if (n.type === 'ObjectPattern') n.properties.forEach(p => { if (p.type === 'RestElement') target(p.argument, s, write); else { if (p.computed) walk(p.key, s); target(p.value, s, write); } });
    else if (n.type === 'ArrayPattern') n.elements.forEach(e => target(e, s, write)); else if (n.type === 'AssignmentPattern') { walk(n.right, s); target(n.left, s, write); }
    else if (n.type === 'RestElement') target(n.argument, s, write); else walk(n, s);
  };
  function walk(n, s) {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(x => walk(x, s)); return; }
    switch (n.type) {
      case 'Identifier': refs.push([n, s, false]); return;
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
        const f = Scope(s); if (n.type === 'FunctionExpression' && n.id) decl(f, n.id.name, n, 'self'); if (n.type !== 'ArrowFunctionExpression') decl(f, 'arguments', n, 'self');
        n.params.forEach(p => names(p, i => decl(f, i.name, i, 'param'))); n.params.forEach(p => target(p, f, false));
        if (n.body.type === 'BlockStatement') { vars(n.body.body, f); block(n.body.body, f); n.body.body.forEach(x => walk(x, f)); } else walk(n.body, f); return; }
      case 'BlockStatement': { const b = Scope(s); block(n.body, b); n.body.forEach(x => walk(x, b)); return; }
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': {
        const b = Scope(s), i = n.init || n.left; if (i && i.type === 'VariableDeclaration') block([i], b);
        if (n.type === 'ForStatement') { walk(n.init, b); walk(n.test, b); walk(n.update, b); } else { if (i.type === 'VariableDeclaration') walk(i, b); else target(i, b, true); walk(n.right, b); }
        walk(n.body, b); return; }
      case 'SwitchStatement': { walk(n.discriminant, s); const b = Scope(s); n.cases.forEach(c => block(c.consequent, b)); n.cases.forEach(c => { walk(c.test, b); c.consequent.forEach(x => walk(x, b)); }); return; }
      case 'CatchClause': { const b = Scope(s); names(n.param, i => decl(b, i.name, i, 'param')); walk(n.body, b); return; }
      case 'VariableDeclaration': n.declarations.forEach(d => { target(d.id, s, false); walk(d.init, s); }); return;
      case 'AssignmentExpression': target(n.left, s, true); if (n.operator !== '=' && n.left.type === 'Identifier') refs.push([n.left, s, false]);   // (t -= dt) <= 0 reads it
        walk(n.right, s); return;
      case 'UpdateExpression': walk(n.argument, s); return;
      case 'MemberExpression': walk(n.object, s); if (n.computed) walk(n.property, s); return;
      case 'Property': case 'MethodDefinition': case 'PropertyDefinition': if (n.computed) walk(n.key, s); walk(n.value, s); return;
      case 'LabeledStatement': walk(n.body, s); return;
      case 'BreakStatement': case 'ContinueStatement': return;
      case 'UnaryExpression': if (n.operator === 'typeof' && n.argument.type === 'Identifier') return;
    }
    for (const k in n) if (k !== 'loc' && k !== 'type' && n[k] && typeof n[k] === 'object') walk(n[k], s);
  }
  const top = Scope(null), free = []; vars(ast.body, top); block(ast.body, top); ast.body.forEach(x => walk(x, top));
  for (const [n, s, write] of refs) { let q = s; while (q && !q.v.has(n.name)) q = q.p; if (!q) free.push([n.name, n.loc.start.line]); else if (!write) q.v.get(n.name).used = true; }
  return { free, scopes };
}

const files = fs.readdirSync(dir).filter(f => /^cft-.*\.js$/.test(f)), src = {}, made = new Set();
for (const f of files) src[f] = fs.readFileSync(path.join(dir, f), 'utf8');
for (const f of files) for (const m of src[f].matchAll(/\b(?:window|root|self|globalThis)\.([A-Za-z_]\w*) = /g)) made.add(m[1]);
for (const f of files) {
  let r; try { r = analyse(src[f]); } catch (e) { bad.push(f + ': ' + e.message); continue; }
  const seen = new Set(); for (const [n, line] of r.free) if (!BROWSER.has(n) && !made.has(n) && !seen.has(n)) { seen.add(n); bad.push(f + ':' + line + ' ' + n + ' exists nowhere'); }
  if (unused) for (const s of r.scopes) for (const [n, v] of s.v) if (!v.used && (v.kind === 'var' || v.kind === 'function')) console.log('unused ' + f + ':' + v.line + ' ' + n);
}
// the table of parts
const box = { window: {} }; vm.runInNewContext(src['cft-parts.js'], box); const LIST = box.window.CFTParts.LIST, all = /var ALL = \[(.*?)\]/s.exec(src['cft-kit.js'])[1], at = {};
LIST.forEach((r, i) => {
  const f = files.find(q => src[q].includes('window.' + r.is + ' = ')); if (!f) { bad.push('cft-parts.js: no file sets window.' + r.is); return; } at[r.name] = f;
  if (!all.includes("'" + f + "'")) bad.push('cft-parts.js: ' + f + ' is not in ALL (cft-kit.js), so it never loads');
  for (const n of (r.needs || '').split(' ').filter(Boolean)) if (!LIST.slice(0, i).some(q => q.name === n)) bad.push('cft-parts.js: ' + r.name + ' needs ' + n + ', which is not above it');
  if (r.before && !LIST.some(q => q.name === r.before && q.tick)) bad.push('cft-parts.js: ' + r.name + ' ticks before ' + r.before + ', which does not tick');
  if (r.tick && !['play', 'menu', 'zero', 'zeroMenu', 'always'].includes(r.tick)) bad.push('cft-parts.js: ' + r.name + ': no tick called ' + r.tick);
  if (r.pins && !/\.markers = |\bmarkers[(:,]/.test(src[f])) bad.push('cft-parts.js: ' + r.name + ' has pins but no markers()');
});
for (const f of files) { const m = /window\.(CFT\w+) = [^;]*\battach\b/.exec(src[f]); if (m && !LIST.some(r => r.is === m[1])) bad.push(f + ': ' + m[1] + '.attach has no row in cft-parts.js, so it never runs'); }
const added = new Set(); for (const f of files) for (const m of src[f].matchAll(/\.(\w+) = /g)) added.add(m[1]);
for (const f of files) for (const m of src[f].matchAll(/\bG\.(\w+)\.(\w+)\(/g)) {
  const own = at[m[1]]; if (!own || added.has(m[2]) || new RegExp('\\b' + m[2] + '\\b').test(src[own]) || ['push', 'filter', 'forEach', 'find', 'map', 'some'].includes(m[2])) continue;
  bad.push(f + ': G.' + m[1] + '.' + m[2] + '() is not in ' + own);
}
console.log(bad.join('\n') + (bad.length ? '\nJS CHECK FAILED: ' + bad.length : 'JS CHECK OK (' + files.length + ' files, ' + LIST.length + ' parts)'));
process.exit(bad.length ? 1 : 0);
