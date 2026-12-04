// ==UserScript==
// @name         RSI Hangar – Arrow follows cursor on open cards
// @namespace    stefanw1337
// @version      1.0.0
// @description  On an expanded pledge card, the expand/collapse arrow slides along the top edge under the mouse cursor, so it can be closed from anywhere.
// @match        https://robertsspaceindustries.com/*/account/pledges*
// @match        https://robertsspaceindustries.com/account/pledges*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // ===== Settings =====
  const ARROW_SELECTOR = '.js-expand-arrow, .arrow'; // the expand/collapse arrow inside each card
  const EDGE = 10;     // distance from the card's right edge (px), same as the CSS
  const GAP = 16;      // grid gap (px), same as the CSS
  const COLUMNS = 3;   // an open card spans this many columns

  // Smooth sliding
  const style = document.createElement('style');
  style.textContent = `
    #billing ul.list-items > li:has(> .row.active) :is(${ARROW_SELECTOR}) {
      transition: left 0.08s linear !important;
    }`;
  document.head.appendChild(style);

  let current = null; // { li, arrow }

  function openCardAt(target) {
    const li = target.closest && target.closest('ul.list-items > li');
    if (!li || !li.querySelector(':scope > .row.active')) return null;
    const arrow = li.querySelector(ARROW_SELECTOR);
    return arrow ? { li, arrow } : null;
  }

  function reset(card) {
    if (!card) return;
    // Remove our inline position so the CSS pinned position applies again
    card.arrow.style.removeProperty('left');
    card.arrow.style.removeProperty('transform');
  }

  document.addEventListener('mousemove', (e) => {
    const card = openCardAt(e.target);

    if (!card) {
      if (current) { reset(current); current = null; }
      return;
    }
    if (current && current.li !== card.li) reset(current);
    current = card;

    const liRect = card.li.getBoundingClientRect();
    const arrowW = card.arrow.offsetWidth || 20;

    // Range: from the corner of the card column (pinned spot) to the far right corner
    const colW = (liRect.width - GAP * (COLUMNS - 1)) / COLUMNS;
    const minX = colW - EDGE - arrowW;
    const maxX = liRect.width - EDGE - arrowW;

    // Centre the arrow under the cursor, clamped to the range
    let x = e.clientX - liRect.left - arrowW / 2;
    x = Math.max(minX, Math.min(maxX, x));

    card.arrow.style.setProperty('left', x + 'px', 'important');
    card.arrow.style.setProperty('transform', 'none', 'important');
  }, { passive: true });
})();
