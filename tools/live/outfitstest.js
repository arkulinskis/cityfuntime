// The cast's own clothes (2027-01-02), run inside the game page by tools/live/game_test.py --suite=outfits:
// everybody who gives missions and every crew boss has an outfit, it is sewn without a fault in both cuts (near / far), follows the bones, costs one
// draw call, the shirt symbol is painted out, a costume still wins, and somebody who is not in D.CAST yet breaks nothing.
// Results in window.__outfitsOut, done flag window.__outfitsDone.
window.__outfitsOut = []; window.__outfitsDone = false;
(async () => {
  const out = window.__outfitsOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m), sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, D = G.D, T = W.tailor;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true });
  const sewn = o => [].concat((o.userData.model || {}).clothes || []);
  try {
    ok(!!T, 'the tailor is there (W.tailor)');
    const all = window.CFTCastOutfits(), people = k => { const c = D.CAST[k]; return c && !c.animal && !c.tale && !c.me && !['snail', 'goose', 'machine'].includes(k); };
    const givers = [...new Set(D.MISSIONS.map(m => m.giver))].filter(people), miss = givers.filter(k => !all[k]);
    ok(givers.length > 10 && !miss.length, givers.length + ' people give missions, all have clothes of their own' + (miss.length ? ', but not ' + miss.join() : ''));
    const rest = Object.keys(D.CAST).filter(people).filter(k => !all[k]); ok(!rest.length, 'so does everybody else with a name' + (rest.length ? ', but not ' + rest.join() : ''));
    ok(T.of('nobody') === null && T.style({ shirt: 1 }, 'nobody').shirt === 1, 'somebody without an outfit keeps what they have on');
    info('not in the city yet: ' + (Object.keys(all).filter(k => !D.CAST[k] && !/^crew:/.test(k)).join() || 'nobody'));
    if (!W.modelsOn() || !W.renderer.shadowMap.enabled) { info('low quality: the simple figures wear the nearest colours'); const o = G.makeCastObj('rosa'); ok(!!o, 'rosa is there'); window.__outfitsDone = true; return; }
    { const bare = D.CREWS.filter(c => !all['crew:' + c.id]).map(c => c.id), lost = Object.keys(all).filter(k => /^crew:/.test(k) && !D.CREWS.some(c => 'crew:' + c.id === k)); ok(D.CREWS.length === 12 && !bare.length && !lost.length, 'the bosses of all ' + D.CREWS.length + ' crews have clothes of their own' + bare.concat(lost).join()); }
    const pp = W.player.pos, made = {}, crewOf = k => /^crew:/.test(k) && D.CREWS.find(c => 'crew:' + c.id === k), names = Object.keys(all).filter(k => people(k) || crewOf(k)); let t0 = performance.now();
    names.forEach((k, i) => { const o = made[k] = crewOf(k) ? G.bossObj(crewOf(k)) : G.makeCastObj(k); o.position.set(pp.x + (i % 8) * 1.2 - 4, pp.y, pp.z - 5 - Math.floor(i / 8) * 1.2); W.scene.add(o); });
    for (let i = 0; i < 300 && names.some(k => !W.hasModel(made[k])); i++) await sleep(100);
    const late = names.filter(k => !W.hasModel(made[k])); ok(!late.length, names.length + ' bodies came' + (late.length ? ', not ' + late.join() : ''));
    ok(!T.broken, 'nothing went wrong at the sewing table ' + JSON.stringify(T.broken || {}).slice(0, 200));
    const bad = [], heavy = [], none = []; let most = 0, sum = 0; const fine = { n: 0, sum: 0, most: 0, bad: [] }, WASHED = k => !crewOf(k) && JSON.stringify(D.CAST[k]).includes('"wash"');
    for (const k of names) {
      const l = sewn(made[k]); if (l.length !== 1) { none.push(k + ' ' + l.length); continue; }
      const g = l[0].geometry, P = g.attributes.position.array, N = g.attributes.normal.array, sw = g.attributes.skinWeight; let f = true; for (const A of [P, N]) for (let i = 0; i < A.length; i++) if (!isFinite(A[i])) { f = false; break; }
      let w = true; for (let i = 0; i < sw.count; i++) { const q = sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i); if (Math.abs(q - (sw.normalized && q > 2 ? 255 : 1)) > 0.03) { w = false; break; } } if (!f || !w) bad.push(k + (f ? ' weights' : ' positions'));
      const n = g.index.count / 3; sum += n; most = Math.max(most, n); if (n > 14000) heavy.push(k + ' ' + n);
    }
    ok(!none.length, 'each wears exactly one sewn piece = one draw call' + (none.length ? ': ' + none.join() : '')); ok(!bad.length, 'every corner is a number and hangs on bones' + (bad.length ? ': ' + bad.join() : ''));
    ok(!heavy.length, 'at most 14,000 triangles each (most ' + most + ', mean ' + Math.round(sum / names.length) + ')' + heavy.join());
    { const mats = new Set(names.map(k => sewn(made[k])[0]).filter(Boolean).map(q => q.material.uuid)); info(mats.size + ' materials: one shared, the tinted villains have a copy'); ok(mats.size <= 1 + names.filter(k => WASHED(k)).length, 'everybody who is not tinted shares one material'); }
    { const was = G.save.pref, two = []; for (const pf of ['gf', 'bf']) { G.save.pref = pf; const o = G.makeCastObj('sam'); W.scene.add(o); two.push(o); } for (let i = 0; i < 100 && two.some(o => !W.hasModel(o)); i++) await sleep(100); G.save.pref = was; two.forEach(o => W.scene.remove(o)); }   // Sam has two bodies; each is cut by itself
    { const nan = []; for (const [key, pair] of T.made) { const near = pair[0]; for (const g of [near, pair[1]]) { const P = g.attributes.position.array; for (let i = 0; i < P.length; i++) if (!isFinite(P[i])) { nan.push(key + (g === near ? ' near' : ' far')); break; } } } ok(!nan.length, 'no broken corner in any cut, near or far, of ' + T.made.size + ' (' + [...T.made.keys()].filter(k => /^sam/.test(k)).join() + ')' + (nan.length ? ': ' + nan.join() : '')); }
    for (const [key, pair] of T.made) { const g = pair[0], P = g.attributes.position.array; let f = true; for (let i = 0; i < P.length; i++) if (!isFinite(P[i])) { f = false; break; } const n = g.index.count / 3; fine.n++; fine.sum += n; fine.most = Math.max(fine.most, n); if (!f || n > 16000) fine.bad.push(key + ' ' + n); }
    ok(fine.n >= names.length && !fine.bad.length && !T.broken, 'the fine cut too: ' + fine.n + ', most ' + fine.most + ', mean ' + Math.round(fine.sum / fine.n) + ' triangles ' + fine.bad.join());
    ok(D.CREWS.every(c => made['crew:' + c.id].userData.modelId === D.OWN_LOOK['crew:' + c.id].b), 'a crew boss keeps the body they had');
    const healed = names.filter(k => { let h = null; made[k].traverse(o => { const m = o.isSkinnedMesh && o.material.map, id = made[k].userData.modelId; if (m && window.CFTClothes.MARKED[id] && m.image && m.image.getContext) h = true; }); return window.CFTClothes.MARKED[made[k].userData.modelId] && !h; });
    ok(!healed.length, 'the symbol is painted out on every body that had it' + (healed.length ? ', not on ' + healed.join() : ''));
    { const l = G.castLook('rosa'); if (!l.model) W.crowdFor(l, null, { match: true, own: D.OWN_LOOK.rosa }); l.outfit = 'bride'; const o = W.person(l); o.position.set(pp.x, pp.y, pp.z - 3); W.scene.add(o); for (let i = 0; i < 100 && !W.hasModel(o); i++) await sleep(100); const M = o.userData.model || {}; ok(!sewn(o).length && (M.outfit || []).length > 0, 'a wedding dress wins over the apron'); W.scene.remove(o); }
    { const p = G.save.pref; G.save.pref = 'bf'; const o = G.makeCastObj('sam'); G.save.pref = p; o.position.set(pp.x + 2, pp.y, pp.z - 3); W.scene.add(o); for (let i = 0; i < 100 && !W.hasModel(o); i++) await sleep(100); ok(sewn(o).length === 1, 'Sam is dressed as a man too (' + o.userData.modelId + ')'); W.scene.remove(o); }
    const st = T.stats.map(q => q.ms).filter(isFinite); if (st.length) info('sewing: ' + st.length + ' cuts, mean ' + (st.reduce((a, b) => a + b, 0) / st.length).toFixed(1) + ' ms, worst ' + Math.max(...st).toFixed(1) + ' ms');
    for (const k of names) W.scene.remove(made[k]);
  } catch (e) { out.push('FAIL exception: ' + (e && e.stack || e)); }
  window.__outfitsDone = true;
})();
