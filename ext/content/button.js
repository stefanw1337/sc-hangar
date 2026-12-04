// "Ship planner" in the RSI hangar, up in the row with RSI's "Ship upgrades" and "Hangar log" buttons: a copy of
// RSI's own "Ship upgrades" button (so it looks just like it), to the left of them. RSI's js- classes and data are
// taken off the copy, so only our click acts on it. Works with or without SC Hangar Improvement and HangarXPLOR.
'use strict';
(() => {
  function place() {
    const rsiButtons = [...document.querySelectorAll('.js-open-ship-upgrades, .js-pledge-log')];
    const model = document.querySelector('.js-open-ship-upgrades') || rsiButtons[0];
    if (!model) return;
    let btn = document.querySelector('.hx-planner-btn');
    if (!btn) {
      btn = model.cloneNode(true);
      [btn, ...btn.querySelectorAll('*')].forEach((n) => {
        [...n.attributes].filter((a) => a.name.startsWith('data-') || a.name === 'id').forEach((a) => n.removeAttribute(a.name));
        [...n.classList].filter((c) => c.startsWith('js-')).forEach((c) => n.classList.remove(c));
      });
      if (btn.tagName === 'A') btn.setAttribute('href', '#');
      const walker = document.createTreeWalker(btn, NodeFilter.SHOW_TEXT);
      let t;
      let done = false;
      while ((t = walker.nextNode())) {
        if (!t.nodeValue.trim()) continue;
        t.nodeValue = done ? '' : t.nodeValue.replace(/\S.*\S|\S/, 'Ship planner');
        done = true;
      }
      btn.classList.add('hx-planner-btn');
      btn.title = 'Plan the modules of the modular ships (Endeavor, Galaxy, Retaliator, Apollo, Aurora Mk II, Caterpillar, Redeemer, Carrack, 600i) and see what a layout costs - opens in a new tab';
    }
    // RSI's buttons float right: later in the page is further left on screen. HangarXPLOR's "Reload hangar" (moved
    // there by SC Hangar Improvement) stays next to RSI's buttons, ours goes after it.
    const reload = document.querySelector('.hx-reload-moved');
    const after = reload && reload.parentElement === model.parentElement ? reload : rsiButtons[rsiButtons.length - 1];
    if (btn.previousElementSibling !== after) after.after(btn);
  }
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest && e.target.closest('.hx-planner-btn');
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    browser.runtime.sendMessage({ type: 'open-planner' });
  }, true);
  place();
  // RSI and HangarXPLOR build the page bit by bit: keep the button in its place
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; place(); }, 300);
  }).observe(document.body, { childList: true, subtree: true });
})();
