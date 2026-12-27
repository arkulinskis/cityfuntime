/* The landing page in the real app (python -I tools/ui_test.py --only landing.js): the hero runs and bonks, nothing is left
   behind on the next page, and a typed address is waiting on the game's start screen. Resolves to {ok, log}. */
(async function () {
  const log = [], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s);
  async function until(fn, what, ms) { const end = Date.now() + (ms || 20000); while (Date.now() < end) { try { const v = fn(); if (v) { log.push('  ok   ' + what); return v; } } catch (e) {} await sleep(120); } throw new Error('timed out: ' + what); }
  try {
    location.hash = '#landing';
    await until(() => $('.lp-hero [data-land-form]'), 'landing drawn');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await until(() => $('.land-me'), 'hero on the page');
      await until(() => CFTLand.on.debug().count > 0, 'first monster bonked');
    }
    const f = $('.lp-hero [data-land-form]'), L = (e) => Math.round(e.getBoundingClientRect().left); if (Math.abs(L(f) - L($('.lp-hero h1'))) > 2) throw new Error('the address box is not under the headline: ' + L(f) + ' / ' + L($('.lp-hero h1'))); log.push('  ok   the address box sits under the headline');
    f.elements.q.value = 'Rue Saint-Denis, Montreal'; f.requestSubmit();
    await until(() => location.hash === '#play', 'the address form opens the game');
    await until(() => Array.from(document.querySelectorAll('input[name=q]')).some((i) => !i.closest('[data-land-form]') && i.value === 'Rue Saint-Denis, Montreal'), 'the address is on the start screen', 40000);
    await until(() => !$('.land-layer') && !$('.land-hud'), 'the landing cleaned up after itself');
    log.push('  PASSED'); return { ok: true, log };
  } catch (e) { log.push('  FAIL ' + e.message + ' at ' + location.hash); return { ok: false, log }; }
})()
