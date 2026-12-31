// Like drive.mjs, but Chrome renders WebGL in software (SwiftShader), so the 3D game draws in tests and screenshots.
// node tools/live/drive.mjs <url> <steps.json> <outdir>   (outdir gets log.txt, screenshots and a fresh Chrome profile)
// steps: [{wait: ms} | {eval: "js"} | {profile: "js"} (an eval with a CPU profile: where the time goes) | {shot: "name", full: true} | {waitFor: "js expr", timeout: ms}
//         | {size: [w, h, devicePixelRatio]} (the window from now on) | {click: "js expr -> [x, y]"} (a real mouse click there)]
// env CFT_GPU=1 draws on the real graphics card instead (much faster; frame rates mean something).
// env WINDOW="390,844" sets the window size (default 1280,1000); SCALE=2 takes full-page shots at 2x pixels.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';

const [url, stepsFile, outDir] = process.argv.slice(2);
// "$TEST_PASSWORD" in a steps file is replaced by the test account's password (tools/live/.test-account-password.txt).
const pwFile = new URL('./.test-account-password.txt', import.meta.url);
const testPw = fs.existsSync(pwFile) ? fs.readFileSync(pwFile, 'utf8').trim() : '';
// (the generated password only uses letters, digits, "-" and "_", so it is safe inside a JSON string)
const steps = JSON.parse(fs.readFileSync(stepsFile, 'utf8').split('$TEST_PASSWORD').join(testPw));
fs.mkdirSync(outDir, { recursive: true });
// a port nobody listens on: two test runs that drew the same number drove each other's browser (2026-12-31)
const freePort = async () => { for (;;) { const p = 9300 + Math.floor(Math.random() * 500); if (await new Promise(r => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(p, '127.0.0.1', () => s.close(() => r(true))); })) return p; } };
const port = process.env.CDP_PORT ? +process.env.CDP_PORT : await freePort();
const chrome = process.env.CDP_PORT ? { kill() {} } : spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', ...(process.env.CFT_GPU ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--enable-webgl-draft-extensions', '--disable-features=UseEcoQoSForBackgroundProcess,CalculateNativeWinOcclusion'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), `--remote-debugging-port=${port}`, `--user-data-dir=${path.resolve(outDir, 'profile')}`,
  `--window-size=${process.env.WINDOW || '1280,1000'}`, '--no-first-run', '--disable-extensions', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = [];
const say = s => { log.push(s); console.log(s); };

let ws, id = 0; const pending = new Map();
function send(method, params = {}) {
  return new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) return 'EVAL ERROR: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
try {
  let target;
  for (let i = 0; i < 150 && !target; i++) {
    try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); target = list.find(t => t.type === 'page'); if (!target && i > 10) target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(); } catch (e) { if (i % 25 === 24) say('[wait] ' + e.message + ' ' + (e.cause && e.cause.code)); }
    if (!target) await sleep(200);
  }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
    if (m.method === 'Runtime.consoleAPICalled') {
      const text = m.params.args.map(a => a.value ?? a.description ?? a.type).join(' ');
      if (!/JQMIGRATE|Message not recognised|Service Worker/.test(text)) say(`[console.${m.params.type}] ${text}`);
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails; say(`[EXCEPTION] ${d.exception?.description || d.text}`);
      if (process.env.CFT_FAILFAST) { chrome.kill(); process.exit(1); }   // stop at the first crash instead of waiting out every timeout
    } else if (m.method === 'Log.entryAdded') {
      const e = m.params.entry; if (e.level === 'error') say(`[log.${e.level}] ${e.text} ${e.url || ''}`);
    }
  });
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  if (process.env.CFT_NARROW) { const [w, h] = process.env.CFT_NARROW.split(',').map(Number); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); }   // a real window is never narrower than 500 px: CFT_NARROW=390,844 is
  // env CFT_PHONE=1: a touch phone (coarse pointer); CFT_PHONE=crashed: the same, and its last start never got through
  if (process.env.CFT_PHONE) {
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (process.env.CFT_PHONE === 'crashed') await send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('cityfuntime.gfxboot', '1'); } catch (e) {}" });
  }
  await send('Page.navigate', { url });
  for (const st of steps) {
    if (st.cpu) await send('Emulation.setCPUThrottlingRate', { rate: st.cpu });
    if (st.wait) await sleep(st.wait);
    if (st.size) await send('Emulation.setDeviceMetricsOverride', { width: st.size[0], height: st.size[1], deviceScaleFactor: st.size[2] || 1, mobile: false });
    if (st.click) { const at = await evaluate(st.click); if (!Array.isArray(at)) say('[eval] ' + JSON.stringify(['FAIL nothing to click: ' + at])); else for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 }); }
    if (st.waitFor) {
      const end = Date.now() + (st.timeout || 15000); let ok = false;
      while (Date.now() < end) { if (await evaluate(`!!(${st.waitFor})`) === true) { ok = true; break; } await sleep(300); }
      say(`[waitFor] ${st.waitFor} -> ${ok ? 'ok' : 'TIMEOUT'}`);
    }
    if (st.profile) { // a CPU profile of one eval: the functions that take the time (self ms, then inclusive ms)
      await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 200 }); await send('Profiler.start');
      say(`[eval] ${JSON.stringify(await evaluate(st.profile))}`.slice(0, 60000));
      const { profile } = (await send('Profiler.stop')); try { fs.writeFileSync(path.join(outDir, 'cpu.cpuprofile'), JSON.stringify(profile)); } catch (e) { /* no out dir */ } const N = new Map(profile.nodes.map(n => [n.id, n])), self = new Map();
      profile.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + (profile.timeDeltas[i] || 0) / 1000));
      const nm = n => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop().split('?')[0]}:${n.callFrame.lineNumber + 1}`, S = {}, I = {};
      const walk = (n, seen) => { let t = self.get(n.id) || 0; const k = nm(n), first = !seen.has(k); S[k] = (S[k] || 0) + t; const s2 = first ? new Set(seen).add(k) : seen; for (const c of n.children || []) t += walk(N.get(c), s2); if (first) I[k] = (I[k] || 0) + t; return t; };
      walk(profile.nodes[0], new Set());
      for (const [h, o] of [['self', S], ['inclusive', I]]) say(`[profile ${h}]\n` + Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, +(process.env.PROFILE_TOP || 32)).map(([k, v]) => `${v.toFixed(0).padStart(7)} ms  ${k}`).join('\n'));
    }
    if (st.eval) say(`[eval] ${JSON.stringify(await evaluate(st.eval))}`.slice(0, 60000));
    if (st.shot) {
      let opts = { format: 'png' };
      if (st.full) {
        const m = await send('Page.getLayoutMetrics');
        const [w] = (process.env.WINDOW || '1280,1000').split(',').map(Number);
        const h = Math.min(6000, Math.ceil(m.cssContentSize.height));
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: Number(process.env.SCALE || 1), mobile: w < 600 });
        await sleep(300);
        opts = { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } };
      }
      const r = await send('Page.captureScreenshot', opts);
      if (st.full) await send('Emulation.clearDeviceMetricsOverride');
      fs.writeFileSync(path.join(outDir, st.shot + '.png'), Buffer.from(r.data, 'base64')); say(`[shot] ${st.shot}`);
    }
  }
} catch (e) { say('[driver error] ' + e.stack); }
fs.writeFileSync(path.join(outDir, 'log.txt'), log.join('\n'));
chrome.kill(); process.exit(0);
