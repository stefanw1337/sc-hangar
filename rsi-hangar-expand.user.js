// ==UserScript==
// @name         RSI Hangar – Pledge window & image viewer
// @namespace    stefanw1337
// @version      3.62.8
// @description  Companion to the hangar grid style: when a pledge is expanded, its contents are shown in a centred window. Close with the ✕ button, Esc, or by clicking outside. Clicking a card or item image opens it in a zoomable full-resolution viewer.
// @match        https://robertsspaceindustries.com/*/account/pledges*
// @match        https://robertsspaceindustries.com/account/pledges*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @connect      starcitizen.tools
// @connect      media.starcitizen.tools
// ==/UserScript==

(function () {
  'use strict';

  const ACTIVE = 'ul.list-items > li > .row.active';

  let backdrop = null;

  // Properties that make an ancestor the containing block / stacking context for a
  // position:fixed child – these trap the window inside the card and under the backdrop.
  const TRAP_PROPS = ['transform', 'filter', 'backdrop-filter', 'perspective', 'will-change', 'contain', 'isolation', 'z-index'];
  const NEUTRAL = { transform: 'none', filter: 'none', 'backdrop-filter': 'none', perspective: 'none', 'will-change': 'auto', contain: 'none', isolation: 'auto', 'z-index': 'auto' };
  const saved = new Map(); // element -> { prop: [value, priority] }

  // Temporarily neutralise trapping properties on every ancestor of an open window
  function freeAncestors(items) {
    for (let el = items.parentElement; el && el !== document.body; el = el.parentElement) {
      if (saved.has(el)) continue;
      const before = {};
      for (const prop of TRAP_PROPS) {
        before[prop] = [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)];
        el.style.setProperty(prop, NEUTRAL[prop], 'important');
      }
      saved.set(el, before);
    }
  }

  // Restore everything we changed
  function restoreAncestors() {
    for (const [el, before] of saved) {
      for (const prop of TRAP_PROPS) {
        const [value, priority] = before[prop];
        if (value) el.style.setProperty(prop, value, priority);
        else el.style.removeProperty(prop);
      }
    }
    saved.clear();
  }

  // Close every open pledge by clicking RSI's own arrow (keeps RSI's state consistent)
  // Closed directly (no "active": RSI shows the contents by that class alone). Clicking RSI's arrow for it also
  // reached HangarXPLOR, which selected the card behind the window. RSI keeps its own open/closed state and still
  // thinks it is open, so the next click on its arrow is helped along (below).
  function closeAll() {
    document.querySelectorAll(ACTIVE).forEach((row) => {
      row.classList.remove('active');
      row.dataset.hxClosedByUs = '1';
    });
    sync();
  }
  // RSI's arrow after we closed the window ourselves: RSI's first click only "closes" it in its own mind
  document.addEventListener('click', (e) => {
    const arrow = e.target && e.target.closest && e.target.closest('.js-expand-arrow');
    const row = arrow && arrow.closest('li') && arrow.closest('li').querySelector(':scope > .row');
    if (!row || !row.dataset.hxClosedByUs || !e.isTrusted) return;
    delete row.dataset.hxClosedByUs;
    setTimeout(() => { if (!row.classList.contains('active')) { row.classList.add('active'); sync(); } }, 80);
  }, true);
  // The ✕ and the dark area around the window: handled before anything else on the page sees the click
  // (HangarXPLOR selects the card under it otherwise, and may stop the click from reaching us)
  ['pointerdown', 'mousedown', 'mouseup', 'pointerup', 'click'].forEach((t) => window.addEventListener(t, (e) => {
    const hit = e.target && e.target.closest && e.target.closest('.hx-modal-close, .hx-modal-backdrop');
    if (!hit) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (t === 'click') closeAll();
  }, true));

  // Clicks inside the window must not reach the card behind it (HangarXPLOR would select that card).
  // RSI's own buttons and links in the window still work: those clicks are let through.
  // RSI dialogs (Exchange, Gift, Rename ship …) opened from inside the window would end up behind it.
  // Lifting them above it was unreliable (RSI's dark full-screen layers came along too), so instead
  // the window simply closes when one of RSI's own buttons in it is clicked: the dialog then shows
  // exactly as RSI intended.
  function shieldClicks(items) {
    if (items.dataset.hxShield) return;
    items.dataset.hxShield = '1';
    items.addEventListener('click', (e) => {
      const ctl = e.target.closest('a, button, [role="button"], [class*="js-"]');
      if (!ctl || ctl === items || !items.contains(ctl)) return;
      if (ctl.closest('.hx-toggle, .hx-modal-close, .item, .hx-lb')) return; // our own controls and item links
      setTimeout(closeAll, 60); // after RSI has handled the click and opened its dialog
    }, true);
    const stop = (e) => {
      // Only controls *inside* the window count (the window itself has a js-* class too)
      const ctl = e.target.closest('a, button, input, select, textarea, label, [role="button"], [class*="js-"]');
      if (ctl && ctl !== items && items.contains(ctl)) return;
      e.stopPropagation();
    };
    ['click', 'mousedown', 'mouseup', 'dblclick'].forEach((t) => items.addEventListener(t, stop));
  }

  // Each card gets a strip of free space on top, above the picture. RSI's own expand arrow is moved
  // into that strip (top-right corner), next to RSI's "Upgrades" icon, which already sits there.
  const openStyle = document.createElement('style');
  openStyle.textContent = `
    #billing ul.list-items > li > .row { position: relative !important; padding-top: 52px !important; }
    ul.list-items .title-col h3 .hx-prefix { display: none !important; }
    ul.list-items .items .hx-set-note { margin: -6px 0 10px; font: 13px/1.4 'Electrolize', system-ui, sans-serif;
      letter-spacing: .5px; text-transform: uppercase; color: #25e4ff; opacity: .85; }
    /* RSI's corner pieces of the window's frame reach 4px above its top line: cut that off */
    #billing ul.list-items > li > .row.active .content-block1 > .corner-top-left,
    #billing ul.list-items > li > .row.active .content-block1 > .corner-top-right { clip-path: inset(4px 0 0 0); }
    /* the window's ✕, fixed to the window's top-right corner (the window is fixed: top 6vh, width min(1200px, 90vw)) */
    #billing ul.list-items > li > .row.active > .hx-modal-close-fixed { position: fixed !important; top: calc(6vh + 4px) !important;
      right: auto !important; left: calc(50% + min(1200px, 90vw) / 2 - 46px) !important; z-index: 10003 !important; }
    #billing ul.list-items > li > .row:not(.active) > .hx-modal-close-fixed { display: none !important; }
    /* small pictures of the ships/vehicles that come with the ship (not their own pledge) */
    ul.list-items > li .items .item .image:has(> .hx-included) { position: relative !important; }
    ul.list-items > li .hx-included { position: absolute; left: 8px; bottom: 8px; z-index: 4; display: flex; gap: 6px; pointer-events: auto; }
    ul.list-items > li .hx-included .hx-inc { position: relative; display: block; width: 96px; height: 54px;
      background: #0b1218 var(--hx-inc-pic) center / cover no-repeat; border: 1px solid rgba(37, 228, 255, .7);
      box-shadow: 0 2px 8px rgba(0, 0, 0, .7); }
    ul.list-items > li .hx-included .hx-inc-name { position: absolute; left: 0; right: 0; bottom: 0; padding: 1px 4px;
      font: 600 10px/1.3 system-ui, sans-serif; color: #fff; background: rgba(0, 0, 0, .65);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #billing ul.list-items > li > .row .js-expand-arrow {
      position: absolute !important; top: 16px !important; right: 22px !important; left: auto !important; bottom: auto !important;
      margin: 0 !important; transform: none !important; z-index: 8 !important; /* above the Upgrades label */
      opacity: 1 !important; pointer-events: auto !important; box-shadow: none !important;
    }
    /* RSI's "Upgrades" button (a.js-upgrade-log, only on upgraded pledges): left of the arrow, with room
       for its label to slide out on hover without reaching the arrow */
    #billing ul.list-items > li > .row a.js-upgrade-log {
      /* top 11px: its icon on the same line as the gift and the arrow (it sat 3px higher) */
      position: absolute !important; top: 11px !important; left: calc(100% - 84px) !important; right: auto !important; bottom: auto !important;
      margin: 0 !important; transform: none !important; z-index: 6 !important;
    }
    /* The button itself is only 11px wide; its pieces stick out of it. Let the pieces catch the mouse too,
       so the expanded button counts as "hovered" and doesn't flick open/closed under the pointer */
    #billing ul.list-items > li > .row a.js-upgrade-log * { pointer-events: auto !important; cursor: pointer; }
    #billing ul.list-items > li > .row a.js-upgrade-log::before,
    #billing ul.list-items > li > .row a.js-upgrade-log::after { pointer-events: auto !important; }
    /* RSI's "giftable" badge (span.giftable): in the same strip, left of the arrow */
    #billing ul.list-items > li > .row .hx-gift {
      position: absolute !important; display: block !important; top: 15px !important;
      left: calc(100% - 72px) !important; right: auto !important; bottom: auto !important;
      /* above the Upgrades button's sliding pieces, so its own hover (RSI's "Giftable" label) works */
      margin: 0 !important; transform: none !important; z-index: 9 !important; pointer-events: auto !important; cursor: help;
    }
    /* the gift always right beside the arrow; on upgraded pledges the Upgrades button moves left of the gift
       instead (its label opens to the left, so it has room there) - the gift no longer sits in the middle */
    /* (106px: the same 17px gap between the Upgrades button and the gift as between the gift and the arrow) */
    /* With both: Upgrades right beside the arrow, the gift left of it (same gap); its label opens to the left over
       the gift, so the gift steps aside while it is open */
    /* (its framed icon is drawn 6-36px right of its left edge: 90px leaves 12px to the arrow) */
    #billing ul.list-items > li > .row a.js-upgrade-log { left: calc(100% - 90px) !important; }
    #billing ul.list-items > li > .row:has(a.js-upgrade-log) .hx-gift { left: calc(100% - 128px) !important; transition: left .2s ease; }
    /* while the Upgrades label is slid out, the gift slides along to the left of it (instead of being covered) */
    /* (":has(...)" here too: the rule above has it, and it weighs more than the class alone - the gift never moved) */
    #billing ul.list-items > li > .row.hx-upg-open:has(a.js-upgrade-log) .hx-gift { left: calc(100% - 226px) !important; }
    /* Both are placed against the card (.row). Without HangarXPLOR they sit inside RSI's title box, which is
       itself positioned, so they ended up in the middle of the card: make the boxes around them neutral */
    #billing ul.list-items > li > .row .basic-infos:has(a.js-upgrade-log, .hx-gift),
    #billing ul.list-items > li > .row .basic-infos *:has(a.js-upgrade-log, .hx-gift) { position: static !important; }
    /* Anchored by its LEFT edge so its box never slides away from the pointer (that caused the flicker).
       It naturally opens to the right, towards the arrow, so it is mirrored around the icon: it opens
       to the left instead. The text is mirrored back so it reads normally. ('scale' is used rather
       than 'transform' so RSI's own hover animations keep working.) */
    #billing ul.list-items > li > .row a.js-upgrade-log { scale: -1 1; transform-origin: 5.5px 50% !important; }
    #billing ul.list-items > li > .row a.js-upgrade-log .label { display: inline-block; scale: -1 1; } /* scale needs a box, not plain inline text */
  `;
  document.head.appendChild(openStyle);

  // ----- Better card pictures for pledges that only show a generic event logo -----
  // Some pledges (e.g. "2950 BIS … Gear Pack") all use the same picture, here the IAE 2950 logo.
  // A picture shared by several pledges with different names is generic: use the best picture of
  // something inside the pledge instead (a paint/skin first). Works for any pledge, not just these.
  const bgOf = (el) => { const m = (el && el.style.backgroundImage || '').match(/url\(["']?(.*?)["']?\)/); return m ? m[1] : ''; };
  const mediaKey = (u) => { const m = (u || '').match(/media\.robertsspaceindustries\.com\/(?:media\/)?([a-z0-9]+)\//i); return m ? m[1] : (u || ''); };
  const cardImg = (li) => li.querySelector(':scope > .row > .basic-infos [style*="background-image"]');
  const origUrl = (el) => (el.dataset.hxOrigThumb || el.dataset.hiresSrc || bgOf(el));

  // Card pictures that are really small (RSI's pixelated "?" placeholders): measured once per picture
  const tinyCache = new Map(); // url -> true/false, or null while loading
  // measured on the full-size ("source") version: RSI's normal thumbnails are all small, the placeholder's source too
  const SRC_VARIANTS = 'subscribers_vault_thumbnail|heap_infobox|store_small|store_slideshow_small|product_thumb_large|product_thumb_medium|product_thumb_small|post_section_header';
  const toSource = (u) => u
    .replace(new RegExp(`(media\\.robertsspaceindustries\\.com/[a-z0-9]+/)(?:${SRC_VARIANTS})\\.(jpe?g|png|webp)`, 'i'), '$1source.$2')
    .replace(new RegExp(`(/media/[a-z0-9]+/)(?:${SRC_VARIANTS})(/)`, 'i'), '$1source$2');
  function isTiny(thumb) {
    if (!thumb || thumb.startsWith('blob:')) return false;
    const url = new URL(toSource(thumb), location.href).href;
    if (tinyCache.has(url)) return !!tinyCache.get(url);
    tinyCache.set(url, null);
    const im = new Image();
    im.onload = () => { tinyCache.set(url, im.naturalWidth > 0 && im.naturalWidth < 400); if (tinyCache.get(url)) fixGenericThumbs(); };
    im.onerror = () => tinyCache.set(url, false);
    im.src = url;
    return false;
  }

  // pictures that come with the add-on (Firefox add-on only)
  const CLEAN_PICS = [
    [/^(paints?\s*-\s*)?(rsi\s+)?scorpius\s*-\s*stinger\s+paint$/i, 'content/img/scorpius-stinger.jpg'],
    [/^(paints?\s*-\s*)?railen\s*-\s*hyaotan\s+paint$/i, 'content/img/railen-hyaotan.jpg'],
  ];
  function cleanPicture(li) {
    const rt = typeof browser !== 'undefined' && browser.runtime && browser.runtime.getURL ? browser.runtime : null;
    if (!rt) return null;
    const hidden = li.querySelector('input.js-pledge-name');
    const h3 = li.querySelector('.title-col h3');
    const name = ((hidden && hidden.value) || (h3 && h3.textContent) || '').replace(/\s+/g, ' ').trim();
    const hit = CLEAN_PICS.find(([re]) => re.test(name));
    return hit ? rt.getURL(hit[1]) : null;
  }

  let thumbTimer = null;
  fixGenericThumbs.told = new Set(); // cards already explained in the console
  function fixGenericThumbs() {
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(() => {
      const cards = [...document.querySelectorAll('ul.list-items > li')];
      const byKey = new Map();
      for (const li of cards) {
        const img = cardImg(li);
        if (!img) continue;
        const key = mediaKey(img.dataset.hxOrigThumb || origUrl(img));
        const t = (li.querySelector('.title-col') || li).textContent.replace(/\[#?\d+\]/g, '').replace(/\s+/g, ' ').trim();
        if (!byKey.has(key)) byKey.set(key, new Set());
        byKey.get(key).add(t);
      }
      for (const li of cards) {
        const img = cardImg(li);
        if (!img) continue;
        if (img.dataset.hxUpgradeUrl) continue; // the upgrade script has put the right ship there
        // Two Chairman's Club paints whose store picture has the club's banner/badge painted into it: the add-on
        // brings a copy without it (the card gets the club's badge from the sort script instead)
        const clean = cleanPicture(li);
        if (clean) {
          if (bgOf(img) !== clean) {
            if (!img.dataset.hxOrigThumb) img.dataset.hxOrigThumb = origUrl(img);
            img.style.backgroundImage = `url("${clean}")`;
            img.dataset.hiresSrc = clean; // also in the zoom viewer
          }
          continue;
        }
        // "Harbinger Battlefield Upgrade Kit" turns a Vanguard into a Vanguard Harbinger: show that ship
        // (RSI only gives these kits a "Visual unavailable" picture)
        const kitTitle = ((li.querySelector('input.js-pledge-name') || {}).value || (li.querySelector('.title-col h3') || li).textContent || '');
        const kit = kitTitle.match(/\b([a-z0-9][a-z0-9-]*)\s+battlefield\s+upgrade\s+kit\b/i);
        if (kit) {
          const pic = matrixPic(kit[1]);
          if (pic && mediaKey(img.dataset.hiresSrc || bgOf(img)) !== mediaKey(pic)) {
            if (!img.dataset.hxOrigThumb) img.dataset.hxOrigThumb = origUrl(img);
            img.style.backgroundImage = `url("${pic}")`;
          }
          continue;
        }
        // The first group of the pledge window holds one picture ("Skin (1)" before "Hangar decoration (1)"):
        // that is the card's picture. Not when that group is the ship: RSI's ship picture stays.
        // Not for bundles/packs/kits either: RSI often makes one picture showing everything in them ("Gear - Hazard -
        // Patch Bundle"), which shows more than any one item.
        const pkgName = ((li.querySelector('input.js-pledge-name') || {}).value || (li.querySelector('.title-col h3') || {}).textContent || '');
        if (!/\b(bundles?|packs?|packages?|kits?|collections?|sets?|combos?)\b/i.test(pkgName)) {
          const seen = new Map();
          li.querySelectorAll('.items .item').forEach((it) => {
            const t = ((it.querySelector('.title') || it.querySelector('h3, h4, strong') || it).textContent || '').replace(/\s+/g, ' ').trim();
            const im = it.querySelector('.image');
            const url = (im && (im.dataset.hiresSrc || bgOf(im))) || '';
            if (!t || seen.has(t.toLowerCase())) return; // once by name (the window keeps hidden originals)
            seen.set(t.toLowerCase(), { t, kind: kindOf(it, t), url });
          });
          const list = [...seen.values()];
          if (list.length > 1) { // a pledge of one item (a paint pledge): RSI's picture already shows it
            const first = Math.min(...list.map((x) => catRank(x.kind)));
            const group = list.filter((x) => catRank(x.kind) === first);
            const one = group.length === 1 && group[0];
            if (one && one.url && !one.url.startsWith('blob:') && !/^(ship|vehicle)$/i.test(one.kind)) {
              const cur = mediaKey(img.dataset.hiresSrc || bgOf(img));
              if (cur !== mediaKey(one.url)) {
                if (!img.dataset.hxOrigThumb) img.dataset.hxOrigThumb = origUrl(img);
                img.style.backgroundImage = `url("${one.url}")`; // the high-res script then loads its full-size version
              }
              continue;
            }
          }
        }
        // Ship pledges share RSI's ship picture on purpose (every Endeavor pledge has the same one): keep it.
        // This is only for gear/event packs that all got the same event logo.
        const hasShip = [...li.querySelectorAll('.items .item .kind')].some((k) => /^(ship|vehicle)$/i.test(k.textContent.trim()));
        if (hasShip) continue;
        const orig = img.dataset.hxOrigThumb || origUrl(img);
        const key = mediaKey(orig);
        // A pledge with one paint and no ship ("2954 BIS Reclaimer Reward": the paint and a poster): the card shows
        // the paint, the first picture in its pledge window - not the poster RSI gave the card. The name comes from
        // RSI's hidden field (HangarXPLOR adds text around the title that could look like "Pack" or "Gear").
        const pledgeName = ((li.querySelector('input.js-pledge-name') || {}).value || (li.querySelector('.title-col h3') || {}).textContent || '').replace(/\s+/g, ' ').trim();
        const title = pledgeName;
        // each paint once, by name: the pledge window keeps hidden originals next to the items it sorted into groups
        const itemTitle = (it) => ((it.querySelector('.title') || it).textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
        const itemUrl = (it) => { const im = it.querySelector('.image'); return (im && (im.dataset.hiresSrc || bgOf(im))) || ''; };
        const allItems = [...li.querySelectorAll('.items .item')];
        const skins = [...new Map(allItems
          .filter((it) => /paint|skin|livery/i.test(((it.querySelector('.kind') || {}).textContent || '')))
          .map((it) => [itemTitle(it), it])).values()];
        // the card's picture is one of the pledge's OTHER items (the poster)
        const showsOtherItem = allItems.some((it) => !skins.includes(it) && !/paint|skin|livery/i.test(((it.querySelector('.kind') || {}).textContent || ''))
          && itemUrl(it) && mediaKey(itemUrl(it)) === key);
        const oneSkinReward = skins.length === 1 && !/\b(gear|bundle|kit|pack|package|collection)\b/i.test(title)
          && (showsOtherItem || /\b(reward|backers?|veteran|original)\b/i.test(title));
        if (skins.length === 1 && /\b(reward|bis|best in show)\b/i.test(title) && !oneSkinReward && !fixGenericThumbs.told.has(title)) {
          fixGenericThumbs.told.add(title);
          console.info('[hx-expand] card picture kept for', JSON.stringify(title), { showsOtherItem, key, items: allItems.map((it) => [itemTitle(it), mediaKey(itemUrl(it))]) });
        }
        // a small, blown-up placeholder picture: only checked for one-paint pledges (measuring costs a download)
        // (not for paint pledges themselves: their card IS the paint's picture)
        const tiny = skins.length === 1 && !/\b(gear|bundle|kit|pack|package|collection|paint|skin|livery)\b/i.test(title) && isTiny(orig);
        if (!oneSkinReward && !tiny && (byKey.get(key) || new Set()).size < 3) continue; // used by fewer than 3 different pledges: keep it
        // Best picture inside the pledge: paint/skin first, then any other item picture
        const inner = [...li.querySelectorAll('.items .item')]
          .map((it) => ({ it, kind: ((it.querySelector('.kind') || {}).textContent || '').toLowerCase(), url: (it.querySelector('.image') && (it.querySelector('.image').dataset.hiresSrc || bgOf(it.querySelector('.image')))) || '' }))
          .filter((x) => x.url && !x.url.startsWith('blob:') && mediaKey(x.url) !== key);
        const pick = inner.find((x) => /paint|skin|livery/.test(x.kind)) || inner[0];
        if (!pick) continue;
        if (mediaKey(img.dataset.hiresSrc || bgOf(img)) === mediaKey(pick.url)) continue; // already swapped
        img.dataset.hxOrigThumb = orig;
        img.style.backgroundImage = `url("${pick.url}")`; // the high-res script then loads its full-size version
      }
    }, 400);
  }

  // ----- Remember what you own, for the "Owned" labels in the RSI store (rsi-store-owned) -----
  // Saved in localStorage, which the store pages share (same website).
  const normName = (t) => t.toLowerCase().replace(/[‘’´`]/g, "'").replace(/[“”]/g, '"')
    .replace(/[^a-z0-9]+/g, ' ').trim();
  let ownedTimer = null;
  // Words RSI puts in front of pledge names: "Gear - …", "Standalone Ship - …", "Package - …"
  const PLEDGE_KIND = /^(gear|standalone ships?|ships?|vehicles?|packages?|packs?|paints?|skins?|add-?ons?|combo|upgrades?|flair|hangar|digital|subscribers?( exclusive| store)?|merch(andise)?|game packages?)$/i;

  function recordOwned() {
    clearTimeout(ownedTimer);
    ownedTimer = setTimeout(() => {
      const names = new Set();
      // With HangarXPLOR: every pledge it loaded, also those its filter or page hides right now
      let inventory = null;
      try {
        const pw = window.wrappedJSObject || (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
        const inv = pw.HangarXPLOR && pw.HangarXPLOR._inventory;
        if (inv && inv.length) {
          inventory = [];
          for (let i = 0; i < inv.length; i++) {
            try {
              const e = inv[i];
              let el = e && (e.querySelector ? e : (e[0] && e[0].querySelector ? e[0] : null)); // element or jQuery
              if (!el) continue;
              // Firefox: the page's own element can't be looked through from here ("Permission denied");
              // XPCNativeWrapper gives the add-on's safe view of it
              if (typeof XPCNativeWrapper === 'function') el = XPCNativeWrapper(el);
              [...el.querySelectorAll('.items .item')]; // throws now, not halfway through, if still unreadable
              inventory.push(el);
            } catch { /* skip this one */ }
          }
          if (!inventory.length) inventory = null;
        }
      } catch { inventory = null; }
      (inventory || [...document.querySelectorAll('ul.list-items > li')]).forEach((li) => { try {
        // The pledge itself: "Gear - Ultimate Ascension Kit" is "Ultimate Ascension Kit" in the store
        const src = li.querySelector('.basic-infos .title-col');
        const hidden = li.querySelector('input.js-pledge-name');
        // An upgraded pledge gets the new ship's name ("Endeavor - LTI"); HangarXPLOR shows the original
        // as "Base Pledge: Endeavor Master Set Anniversary 2018"
        // the smallest element with both the label and the name in it
        const base = [...li.querySelectorAll(':scope > .row > .basic-infos *')]
          .filter((el) => /^\s*base pledge\s*:\s*\S/i.test(el.textContent) && el.textContent.length < 160)
          .sort((a, b) => a.textContent.length - b.textContent.length)[0];
        const baseName = base && base.textContent.replace(/^\s*base pledge\s*:\s*/i, '');
        // An upgraded pledge no longer holds what its base pledge was (a Dragonfly upgraded to an Ursa is an Ursa):
        // only its current name counts then
        const upgraded = !!(baseName || li.querySelector('a.js-upgrade-log'));
        (upgraded ? [src && (src.querySelector('h3, .title, strong') || src).textContent]
          : [hidden && hidden.value, src && (src.querySelector('h3, .title, strong') || src).textContent]).forEach((raw) => {
          if (!raw) return;
          const name = raw.replace(/\[#?\d+\]/g, '').replace(/\s+/g, ' ').trim().replace(/\s+upgrades$/i, '');
          const n = normName(name);
          if (n.length > 2 && n.length < 90) names.add(n);
          // Event versions: "Endeavor Master Set Anniversary 2018" is "Endeavor Master Set" in the store
          const plain = normName(name.replace(/\b(anniversary|\d{4})\b/gi, ' '));
          if (plain !== n && plain.length > 2) names.add(plain);
          // Without the kind in front ("Package - …"), and without extras at the end ("… - Warbond", "… - LTI"):
          // "Package - Endeavor Master Set - Warbond" also counts as "Endeavor Master Set"
          let parts = name.split(/\s+[-–]\s+/);
          if (parts.length > 1 && PLEDGE_KIND.test(parts[0].trim())) parts = parts.slice(1);
          const EXTRA = /^(warbond|lti|ltl|\d+\s*(year|month|y|mo)s?( insurance)?|.*\binsurance\b.*|.*\bedition\b.*|bonus items?)$/i;
          for (;;) {
            const n2 = normName(parts.join(' - '));
            if (n2.length > 2) names.add(n2);
            if (parts.length < 2 || !EXTRA.test(parts[parts.length - 1].trim())) break;
            parts = parts.slice(0, -1);
          }
        });
        // Item cards inside each pledge
        li.querySelectorAll('.items .item').forEach((it) => {
          if (/\bnam(e|ing|eable)\b|reservation/i.test(((it.querySelector('.kind') || {}).textContent || ''))) return; // (a name reservation is not the ship)
          const t = (it.querySelector('.title') || it.querySelector('h3, h4, strong'));
          const n = normName((t || it).textContent.split('\n')[0] || '');
          if (n.length > 2) names.add(n);
        });
        // Text lines ("Also contains", digital items …)
        li.querySelectorAll('.items li:not(.item)').forEach((row) => {
          const n = normName(row.textContent);
          if (n.length > 2 && n.length < 90) names.add(n);
        });
      } catch { /* one unreadable pledge doesn't stop the rest */ } });
      if (!names.size) return;
      let prev = [];
      try { prev = (JSON.parse(localStorage.getItem('hx-owned2') || '{}').names) || []; } catch { /* ignore */ }
      // With HangarXPLOR's full list the names are complete: replace them.
      // Otherwise only what is on screen is known: add to what was saved before.
      const all = inventory ? [...names] : [...new Set([...prev, ...names])];
      try { localStorage.setItem('hx-owned2', JSON.stringify({ t: Date.now(), names: all })); } catch { /* ignore */ }
      try { localStorage.removeItem('hx-owned'); } catch { /* ignore */ } // (the old list counted base pledges of upgraded pledges as owned)
    }, 3000);
  }

  // ----- Width of the "Created" column -----
  // The cards' text is a two-column table (see the stylesheet). The first column is made exactly as wide
  // as the longest "Created: …" in the hangar, so every card has the same columns and "Contains" gets
  // all the room that's left (a fixed width wasted space and broke "Contains" lines too early).
  let dateTimer = null;
  let dateMax = 0;
  const dateWidth = new WeakMap();
  function measureDates() {
    clearTimeout(dateTimer);
    dateTimer = setTimeout(() => {
      let max = 0;
      document.querySelectorAll('ul.list-items > li .wrapper-col > .date-col').forEach((col) => {
        const text = col.textContent.replace(/\s+/g, ' ').trim();
        let w = dateWidth.get(col);
        if (!w || w.text !== text) {
          const probe = col.cloneNode(true); // same classes = same font; measured on one line, off-screen
          probe.style.cssText = 'position:absolute!important;left:-9999px!important;top:0!important;visibility:hidden!important;white-space:nowrap!important;width:auto!important';
          col.parentElement.appendChild(probe);
          const px = probe.getBoundingClientRect().width;
          probe.remove();
          // a hidden card (another filter, "Show Luminalia" off) measures 0: measured again once it shows
          if (!px) return;
          w = { text, px: Math.ceil(px) + 2 };
          dateWidth.set(col, w);
        }
        if (w.px > max) max = w.px;
      });
      if (max >= 60 && max !== dateMax) { // (a few pixels would only be a half-rendered card)
        dateMax = max;
        document.documentElement.style.setProperty('--hx-date-w', `${max}px`);
      }
    }, 300);
  }

  // ----- Ships and vehicles that come WITH a ship (a Carrack's Pisces, a Constellation's Merlin) -----
  // They have no card of their own, so they are easy to forget: small pictures of them on the ship's card.
  const SHIPLIKE = /^(ship|vehicle)$/i;
  const NOT_ONE_SHIP = /\b(packs?|packages?|bundles?|combos?|collections?|sets?|fleet|starter)\b/i;
  const incWords = (t) => (t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  // RSI's own list ("Included Vessels - Snub Fighters and Rovers", RSI Knowledge Base): these never show in the
  // hangar at all, so they are added from here. Names as RSI writes them; keys are the parent ship's name.
  const INCLUDED = {
    '600i executive edition': ['G12 (Cyclone for now)'],
    '600i explorer': ['G12 (Cyclone for now)'],
    '890 jump': ['85X'],
    'carrack': ['C8 Pisces', 'Ursa Rover'],
    'carrack expedition': ['C8 Pisces', 'Ursa Rover'],
    'carrack w c8x': ['C8X Pisces Expedition', 'Ursa Rover'],
    'carrack expedition w c8x': ['C8X Pisces Expedition', 'Ursa Rover'],
    'constellation andromeda': ['P-52 Merlin'],
    'constellation aquila': ['Ursa Rover', 'P-52 Merlin'],
    'constellation phoenix': ['P-72 Archimedes', 'Lynx Rover'],
    'constellation phoenix emerald': ['P-72 Archimedes', 'Lynx Rover'],
    'idris m': ['MPUV Personnel'],
    'idris p': ['MPUV Personnel'],
    'javelin': ['MPUV Cargo'],
  };
  const keyOf = (t) => incWords(t).join(' ');
  const parentKey = (name) => {
    const k = keyOf(name).replace(/\s+frigate$/, '').replace(/^(aegis|anvil|origin|rsi)\s+/, '');
    return INCLUDED[k] ? k : null;
  };
  // pictures from RSI's ship list (cached by the upgrade-pictures script)
  function matrixPic(name) {
    let list = [];
    try { list = (JSON.parse(localStorage.getItem('hx-shipmatrix1') || 'null') || {}).list || []; } catch { /* none */ }
    const want = incWords(name.replace(/\(.*?\)/g, '').replace(/\brover\b/i, ''));
    if (!want.length || !list.length) return '';
    const exact = list.find(([n]) => keyOf(n) === want.join(' '));
    if (exact) return exact[1];
    const hit = list.filter(([n]) => { const w = new Set(incWords(n)); return want.every((x) => w.has(x)); })
      .sort((a, b) => a[0].length - b[0].length)[0];
    return hit ? hit[1] : '';
  }
  function includedShips() {
    document.querySelectorAll('ul.list-items > li').forEach((li) => {
      const img = cardImg(li);
      if (!img) return;
      const hidden = li.querySelector('input.js-pledge-name');
      const h3 = li.querySelector('.title-col h3');
      const title = (hidden && hidden.value) || (h3 && h3.textContent) || '';
      const items = [...li.querySelectorAll('.items .item')].filter((it) => {
        const k = it.querySelector('.kind');
        return k && SHIPLIKE.test(k.textContent.trim());
      });
      let extra = [];
      if (items.length > 1 && !NOT_ONE_SHIP.test(title)) {
        // the main ship is the one named in the pledge's title; the others came with it
        const tw = new Set(incWords(title));
        const score = (it) => incWords((it.querySelector('.title') || {}).textContent).filter((w) => tw.has(w)).length;
        const main = items.reduce((a, b) => (score(b) > score(a) ? b : a));
        extra = items.filter((it) => it !== main);
      }
      // [name, picture, why]
      const shown = extra.map((it) => {
        const name = ((it.querySelector('.title') || {}).textContent || '').replace(/\s+/g, ' ').trim();
        const pic = it.querySelector('.image');
        return [name, pic && (pic.dataset.hiresSrc || bgOf(pic)), 'Comes with this ship (in this pledge)'];
      });
      // and RSI's included vessels of each parent ship in the pledge (never listed in the hangar)
      items.forEach((it) => {
        const k = parentKey((it.querySelector('.title') || {}).textContent);
        if (!k) return;
        // also on the ship's own tile in the pledge's window
        const tile = it.querySelector('.image');
        if (tile && !tile.querySelector(':scope > .hx-included')) {
          const tb = document.createElement('div');
          tb.className = 'hx-included';
          INCLUDED[k].forEach((name) => tb.appendChild(incThumb(name, matrixPic(name), 'Included with this ship by RSI (not listed in the hangar)')));
          tile.appendChild(tb);
        }
        INCLUDED[k].forEach((name) => {
          if (shown.some(([n]) => keyOf(n) === keyOf(name))) return;
          shown.push([name, matrixPic(name), 'Included with this ship by RSI (not listed in the hangar)']);
        });
      });
      const sig = shown.map(([n, u]) => n + (u ? '+' : '')).join('|');
      const box = img.querySelector(':scope > .hx-included');
      if (box && box.dataset.sig === sig) return;
      if (box) box.remove();
      if (!shown.length) return;
      const b = document.createElement('div');
      b.className = 'hx-included';
      b.dataset.sig = sig;
      shown.forEach(([name, url, why]) => b.appendChild(incThumb(name, url, why)));
      img.appendChild(b);
    });
  }
  function incThumb(name, url, why) {
    const t = document.createElement('span');
    t.className = 'hx-inc';
    t.title = `${name}: ${why}`;
    if (url) t.style.setProperty('--hx-inc-pic', `url("${url}")`);
    const label = document.createElement('span');
    label.className = 'hx-inc-name';
    label.textContent = name;
    t.appendChild(label);
    return t;
  }

  function sync() {
    hidePrefixes();
    // a tooltip on RSI's gift icon (RSI's own hover label may sit under other things)
    // RSI's gift icon, whatever its markup is now (span.giftable, or another element with "gift" in its class):
    // marked .hx-gift so it can be placed in the icon strip, with a tooltip
    document.querySelectorAll('ul.list-items > li > .row').forEach((row) => {
      // while the Upgrades label is slid out (over the gift's place), the gift steps aside
      const up = row.querySelector('a.js-upgrade-log');
      if (up && !up.dataset.hxHover) {
        up.dataset.hxHover = '1';
        up.addEventListener('mouseenter', () => row.classList.add('hx-upg-open'));
        up.addEventListener('mouseleave', () => row.classList.remove('hx-upg-open'));
      }
      if (row.querySelector('.hx-gift')) return;
      const g = [...row.querySelectorAll('.giftable, [class*="gift" i]')].find((e) => !e.closest('a.js-upgrade-log, .items, .hx-gift') && !e.parentElement.closest('.giftable, [class*="gift" i]'));
      if (!g) return;
      g.classList.add('hx-gift');
      if (!g.title) g.title = 'Giftable';
    });
    measureDates();
    fixGenericThumbs();
    recordOwned();
    includedShips();
    const open = document.querySelectorAll(ACTIVE);

    if (open.length) {
      // Backdrop behind the window
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.className = 'hx-modal-backdrop';
        backdrop.addEventListener('click', closeAll);
        document.body.appendChild(backdrop);
        document.documentElement.style.overflow = 'hidden'; // no page scrolling behind the window
      }
      // Close button inside each open window, and free it from its trapping ancestors
      open.forEach((row) => {
        const items = row.querySelector(':scope > .items');
        if (items) { freeAncestors(items); sortItems(items); shieldClicks(items); refreshAlsoHeading(items); }
        // The ✕ sits outside the scrolling window (fixed on its top-right corner), so it stays in view
        if (items && !row.querySelector(':scope > .hx-modal-close')) {
          items.querySelectorAll(':scope > .hx-modal-close').forEach((b) => b.remove());
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hx-modal-close hx-modal-close-fixed';
          btn.title = 'Close (Esc)';
          btn.textContent = '✕';
          // none of the pointer events may reach the card (HangarXPLOR selects the card on them)
          ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'dblclick'].forEach((t) => btn.addEventListener(t, (e) => e.stopPropagation()));
          btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); closeAll(); });
          items.after(btn);
        }
      });
    } else if (backdrop) {
      backdrop.remove();
      backdrop = null;
      document.documentElement.style.overflow = '';
      restoreAncestors();
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.querySelector(ACTIVE)) closeAll();
  });

  // React when RSI toggles a card open/closed, or HangarXPLOR re-renders the list
  let timer = null;
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(sync, 30);
  }).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class'],
  });



  // =====================================================================
  // ===== Sort the contents of an open pledge: by category, A–Z, images first =====
  // =====================================================================

  // Preferred category order; anything not listed comes after, alphabetically
  // the ship's paint before the gear that came with it ("2954 BIS F8C Lightning Reward": paint, then poster)
  const CATEGORY_ORDER = ['ship', 'vehicle', 'skin', 'paint', 'component', 'weapon', 'fps equipment',
    'hangar', 'hangar decoration', 'decoration', 'flair', 'credits', 'insurance', 'other', 'game'];

  const catRank = (c) => {
    const i = CATEGORY_ORDER.indexOf(c.toLowerCase());
    // Unknown categories go just before 'other' and 'game', which stay last
    return i === -1 ? CATEGORY_ORDER.indexOf('other') - 0.5 : i;
  };
  const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

  // An item's group in the pledge window (also used for the card picture, so both agree)
  function kindOf(item, title) {
    const kindEl = item.querySelector('.kind');
    let kind = (item.dataset.hxKind || (kindEl ? kindEl.textContent : '') || '').replace(/\s+/g, ' ').trim();
    if (!kind) kind = /digital download|game package/i.test(title) ? 'Game' : 'Other';
    if (/^other$/i.test(kind)) kind = guessKind(title) || kind; // e.g. "Top Hat" -> FPS Equipment
    if (/^(hangar\s+)?decorations?$/i.test(kind) || (/^hangar$/i.test(kind) && !/\bhangar\b/i.test(title))) kind = 'Hangar decoration';
    if (/^(fps equipment|other)$/i.test(kind) && /\b(poster|flag|pennant|banner|plushie|trophy|statue|figurine|model|painting)\b/i.test(title)) kind = 'Hangar decoration';
    return kind;
  }

  function itemInfo(item) {
    const kindEl = item.querySelector('.kind');
    const titleEl = item.querySelector('.title') || item.querySelector('h3, h4, strong');
    const lines = item.innerText.split('\n').map((t) => t.trim()).filter(Boolean);
    const title = (titleEl ? titleEl.textContent : lines[0] || '').replace(/\s+/g, ' ').trim();
    let kind = (item.dataset.hxKind || (kindEl ? kindEl.innerText : '') || '').trim();
    if (!kind) kind = /digital download|game package/i.test(title) ? 'Game' : 'Other';
    if (/^other$/i.test(kind)) kind = guessKind(title) || kind; // e.g. "Top Hat" -> FPS Equipment
    // RSI calls plushies, telescopes and trophies "Hangar"; real hangars have "hangar" in their name.
    // One group for all of them: "Hangar decoration"
    if (/^(hangar\s+)?decorations?$/i.test(kind) || (/^hangar$/i.test(kind) && !/\bhangar\b/i.test(title))) kind = 'Hangar decoration';
    // RSI files posters, flags and pennants under "FPS Equipment": they hang in the hangar
    if (/^(fps equipment|other)$/i.test(kind) && /\b(poster|flag|pennant|banner|plushie|trophy|statue|figurine|model|painting)\b/i.test(title)) kind = 'Hangar decoration';
    const imgEl = item.querySelector('.image');
    const hasImage = !!(imgEl && /url\(/.test(imgEl.style.backgroundImage || ''));
    return { item, title, kind, hasImage };
  }

  // The element that holds the item cards of an open pledge
  function itemGrid(items) {
    // Prefer the container of the picture cards: RSI's "Also contains" list can use .item rows too
    const pic = [...items.querySelectorAll('.item')].find((i) => i.querySelector('.image'));
    if (pic) return pic.parentElement;
    const parents = [...items.querySelectorAll('.item')].map((i) => i.parentElement);
    return parents.find((p) => parents.filter((x) => x === p).length > 1) || parents[0] || null;
  }

  // RSI's category in front of a pledge's name ("Equipment - ", "Gear - ", "Ship - "): not every pledge has one and
  // they don't always fit, so it is hidden on the cards (still in the text, so sorting and searching see it) and left
  // out of the window's title
  const PREFIX = /^(\s*(?:standalone\s+)?(?:ships?|vehicles?|packages?|gear|equipment|paints?|skins?|add-?ons?|upgrades?|(?:hangar\s+)?decorations?|flair|subscribers?(?:\s+(?:exclusive|store|exclusives))?|combos?|bundles?|extras?)\s+[-–]\s+)(?=\S)/i;
  function hidePrefixes() {
    document.querySelectorAll('ul.list-items > li > .row .title-col h3').forEach((h3) => {
      if (h3.querySelector('.hx-prefix')) return;
      const tn = [...h3.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      const m = tn && tn.textContent.match(PREFIX);
      if (!m) return;
      const span = document.createElement('span');
      span.className = 'hx-prefix';
      span.textContent = m[1];
      tn.textContent = tn.textContent.slice(m[1].length);
      h3.insertBefore(span, tn);
    });
  }

  // Show the pledge's own name at the top of the window instead of RSI's generic "Items"
  function titleWindow(items) {
    const h = items.querySelector('h2, h3');
    const row = items.closest('.row');
    const src = row && row.querySelector('.basic-infos .title-col');
    if (!h || !src || h.dataset.hxTitled) return;
    const name = (src.querySelector('h3, .title, strong') || src).textContent
      .replace(/\[#?\d+\]/g, '')          // drop the pledge numbers, e.g. [#15456110]
      .replace(/\s+/g, ' ').trim().replace(PREFIX, '');
    if (!name) return;
    h.dataset.hxTitled = '1';
    h.textContent = name;
    h.classList.add('hx-window-title');
  }

  // Armour pieces the sort script put together on one card ("5-part set"): the window of that card shows the
  // pieces of the other pledges too (copies: exchanging or gifting is done on each piece's own card), and the
  // window is called a "constructed pack"
  function mergeParts(items) {
    const li = items.closest('li');
    if (!li || !li.dataset.hxParts || items.dataset.hxMerged) return;
    const grid = itemGrid(items);
    if (!grid) return;
    items.dataset.hxMerged = '1';
    li.dataset.hxParts.split(',').forEach((id) => {
      const other = [...document.querySelectorAll('ul.list-items > li')]
        .find((o) => o !== li && ((o.querySelector(':scope > .row input.js-pledge-id') || {}).value === id));
      if (!other) return;
      other.querySelectorAll(':scope > .row .items .item').forEach((it) => {
        const c = it.cloneNode(true);
        c.classList.add('hx-part-copy');
        c.querySelectorAll('a, button, [class*="js-"]').forEach((x) => { if (!x.classList.contains('image')) x.removeAttribute('href'); });
        c.title = 'From its own pledge: click "x-part set" on the card to see the pieces one by one (to exchange or gift one)';
        grid.appendChild(c);
      });
    });
    const h = items.querySelector('.hx-window-title, h2, h3');
    const n = li.dataset.hxParts.split(',').length + 1;
    if (h && li.dataset.hxSetLabel) {
      h.textContent = li.dataset.hxSetLabel;
      const note = document.createElement('div');
      note.className = 'hx-set-note';
      note.textContent = `Constructed pack - ${n} pledges`;
      h.after(note);
    }
    // the window may already have been sorted into groups: sort again with the pieces in it
    if (grid.dataset.hxSorted) layoutGrid(grid);
  }

  function sortItems(items) {
    titleWindow(items);
    mergeParts(items);
    const grid = itemGrid(items);
    if (!grid || grid.dataset.hxSorted) return;
    grid.dataset.hxSorted = '1';

    // Pull .item rows that live in other lists (RSI's "Also contains" uses li.item for some pledges)
    // into the card grid, so everything is sorted into one set of categories
    items.querySelectorAll('.item').forEach((it) => {
      if (it.parentElement !== grid && !it.closest('.hx-group, .hx-also')) grid.appendChild(it);
    });

    const all = [...grid.children].filter((c) => c.classList.contains('item')).map(itemInfo);

    // Lifetime insurance (LTI) overrides any other insurance in the same pledge: hide the rest
    const ins = all.filter((i) => /insurance/i.test(i.kind) || /insurance/i.test(i.title));
    if (ins.some((i) => /lifetime|\blti\b/i.test(i.title))) {
      ins.filter((i) => !/lifetime|\blti\b/i.test(i.title)).forEach((i) => i.item.classList.add('hx-hidden'));
    }

    // Items without an image are moved down into the "Also contains" text list
    // (not the games: those go to "Digital downloads" with the other game, not into a "Game" group of their own)
    const isGame = (i) => IS_GAME.test(i.title) || i.kind.toLowerCase() === 'game';
    const noImg = all.filter((i) => !i.hasImage && !i.item.classList.contains('hx-hidden') && !isGame(i)).sort((a, b) => byName(a.title, b.title));
    if (noImg.length) moveToAlsoContains(items, grid, noImg);
    groupAlsoContains(items, grid, all);
    mergeDescriptiveRows(items, grid);
    refreshAlsoHeading(items);
    requestAnimationFrame(() => alignAlsoContains(items, grid));
    const ac = findAlsoContains(items);
    if (ac) {
      ac.heading.classList.add('hx-toggle', 'hx-toggle-rsi');
      ac.heading.dataset.hxKey = 'also contains';
      applyCollapse(ac.heading);
    }

    layoutGrid(grid);
    promoteFromAlsoContains(items, grid);
  }

  // (Re)build the grid: visible cards grouped by category, A–Z, with a header per category
  function layoutGrid(grid) {
    grid.querySelectorAll(':scope > .hx-cat').forEach((h) => h.remove());
    const infos = [...grid.children]
      .filter((c) => c.classList.contains('item') && !c.classList.contains('hx-hidden') && !c.classList.contains('hx-hidden-row'))
      .map(itemInfo);
    if (!infos.length) return;

    // Merge categories that differ only in letter case ("FPS Equipment" / "FPS equipment")
    const label = {};
    for (const i of infos) label[i.kind.toLowerCase()] ??= i.kind;

    infos.sort((a, b) =>
      catRank(a.kind) - catRank(b.kind) ||
      byName(a.kind.toLowerCase(), b.kind.toLowerCase()) ||
      (b.hasImage - a.hasImage) ||                       // within a category: pictures first
      byName(a.title, b.title));

    const first = [...grid.children].find((c) => c.classList.contains('item'));
    const anchor = first ? first.previousSibling : null;
    const frag = document.createDocumentFragment();
    let last = null;
    for (const info of infos) {
      const key = info.kind.toLowerCase();
      if (key !== last) {
        const h = document.createElement('div');
        h.className = 'hx-cat hx-toggle';
        h.dataset.hxKey = key;
        h.textContent = `${label[key]} (${infos.filter((x) => x.kind.toLowerCase() === key).length})`;
        frag.appendChild(h);
        last = key;
      }
      info.item.classList.toggle('hx-noimg', !info.hasImage);
      frag.appendChild(info.item);
    }
    grid.insertBefore(frag, anchor ? anchor.nextSibling : grid.firstChild);
    grid.querySelectorAll(':scope > .hx-toggle').forEach(applyCollapse);
  }

  // ----- RSI's "Also contains" list -----

  const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();

  // Returns { rows, template } for the "Also contains" list of this pledge, or null
  // Class list without our own hx-* classes, so moved/hidden rows still compare equal
  const baseClass = (el) => el.className.split(/\s+/).filter((c) => c && !c.startsWith('hx-')).sort().join(' ');
  const alsoShape = new WeakMap(); // scope -> { heading, tag, cls, template }

  // Returns { rows, template, heading } for the "Also contains" list of this pledge, or null.
  // rows = RSI's own rows (not the ones we moved in).
  function findAlsoContains(items) {
    const scope = items.closest('li') || items;
    let shape = alsoShape.get(scope);
    if (!shape || !shape.heading.isConnected) {
      const heading = [...scope.querySelectorAll('*')].find((el) =>
        !el.closest('.hx-group, .hx-also') && /^also\s*contains:?$/i.test(ownText(el)));
      if (!heading) return null;

      // First piece of text after the heading (ignoring rows we added) = the first entry
      const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
      let firstEl = null, n;
      while ((n = walker.nextNode())) {
        if (heading.contains(n)) continue;
        if (!(heading.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        if (n.parentElement.closest('.hx-moved, .hx-group, .hx-also')) continue;
        if (!n.textContent.trim()) continue;
        // Some pledges have an (empty) "Also contains" heading above the item cards: the first
        // text after it is then a card, not a text row – there is no text list to work on
        if (n.parentElement.closest('.item')) {
          shape = { heading, tag: null, cls: null, template: null, noRows: true };
          alsoShape.set(scope, shape);
          return { rows: [], template: null, heading };
        }
        firstEl = n.parentElement; break;
      }
      if (!firstEl) return null;

      // Climb to the "row": the ancestor that has siblings of the same kind
      let row = firstEl;
      while (row.parentElement && row.parentElement !== scope) {
        const p = row.parentElement;
        if ([...p.children].some((c) => c !== row && c.tagName === row.tagName && baseClass(c) === baseClass(row))) break;
        row = p;
      }
      shape = { heading, tag: row.tagName, cls: baseClass(row), template: row.cloneNode(true) };
      alsoShape.set(scope, shape);
    }
    if (shape.noRows) return { rows: [], template: null, heading: shape.heading };
    // All rows of that kind after the heading (handles lists split into two columns)
    const rows = [...scope.querySelectorAll(shape.tag)].filter((r) =>
      baseClass(r) === shape.cls && !r.classList.contains('hx-moved') && !r.closest('.hx-group, .hx-also, .item') &&
      !r.querySelector('.item') &&
      (shape.heading.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING) &&
      r.textContent.trim());
    return { rows, template: shape.template, heading: shape.heading };
  }

  // Put text into a cloned row, keeping its markup (bullet etc.)
  function setRowText(row, text, kind) {
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    let target = null, n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.trim()) continue;
      if (!target) target = n; else n.textContent = '';
    }
    if (target) target.textContent = text; else row.append(text);
    if (kind && kind !== 'Other') {
      const k = document.createElement('span');
      k.className = 'hx-kind';
      k.textContent = ` (${kind})`;
      (target ? target.parentNode : row).appendChild(k);
    }
  }

  const movedItem = new WeakMap(); // moved text row -> the hidden RSI item card it came from

  function moveToAlsoContains(items, grid, infos) {
    const found = findAlsoContains(items);
    let insert;
    if (found && found.rows.length) {
      const first = found.rows[0] || found.template;
      insert = (info) => {
        const row = found.template.cloneNode(true);
        row.classList.add('hx-moved');
        setRowText(row, info.title);
        first.parentNode.insertBefore(row, first);
        return row;
      };
    } else {
      // No "Also contains" in this pledge: make our own right under the item cards
      const box = document.createElement('div');
      box.className = 'hx-also';
      box.innerHTML = '<div class="hx-cat">Also contains</div><ul class="hx-also-list"></ul>';
      grid.after(box);
      const ul = box.querySelector('ul');
      insert = (info) => {
        const li = document.createElement('li');
        li.className = 'hx-moved';
        setRowText(li, info.title);
        ul.appendChild(li);
        return li;
      };
    }
    for (const info of infos) {
      const row = insert(info);
      movedItem.set(row, info);
      info.item.classList.add('hx-hidden'); // hide rather than delete, so RSI's own scripts stay happy
    }
  }

  // Line the "Also contains" block (and our lists inside it) up with the category headers above
  function alignAlsoContains(items, grid) {
    const ac = findAlsoContains(items);
    const firstCat = grid.querySelector(':scope > .hx-cat');
    if (!ac || !firstCat) return;
    let blk = ac.heading;
    while (blk.parentElement && !blk.parentElement.contains(grid)) blk = blk.parentElement;
    if (blk.dataset.hxAligned) return;
    const delta = ac.heading.getBoundingClientRect().left - firstCat.getBoundingClientRect().left;
    if (Math.abs(delta) < 2) return;
    const cs = getComputedStyle(blk);
    blk.style.marginLeft = `${parseFloat(cs.marginLeft) - delta}px`;
    blk.style.marginRight = `${parseFloat(cs.marginRight) - delta}px`;
    blk.dataset.hxAligned = '1';
    // Our own lists live inside RSI's list box: pull their headers out to the same line
    requestAnimationFrame(() => {
      const ref = (ac.heading.classList.contains('hx-hidden-row') ? firstCat : ac.heading).getBoundingClientRect().left;
      (items.closest('li') || items).querySelectorAll('.hx-group').forEach((g) => {
        const d = g.getBoundingClientRect().left - ref;
        if (Math.abs(d) >= 2) g.style.marginLeft = `${parseFloat(getComputedStyle(g).marginLeft) - d}px`;
      });
    });
  }

  // A text line like "H-DECO - Jacopo Top Hat & Monocle" is just the full name of cards that are already
  // shown ("Top Hat", "Monocle"): give those cards the full name and drop the line
  function mergeDescriptiveRows(items, grid) {
    const found = findAlsoContains(items);
    if (!found) return;
    const cards = [...grid.querySelectorAll('.item:not(.hx-hidden)')].map(itemInfo).filter((i) => i.title.length >= 4);
    const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const row of found.rows) {
      if (row.classList.contains('hx-hidden-row')) continue;
      const text = row.textContent.replace(/\s+/g, ' ').trim();
      const name = text.includes(' - ') ? text.slice(text.lastIndexOf(' - ') + 3) : text;
      const hits = cards.filter((c) => new RegExp(`\\b${esc(c.title)}\\b`, 'i').test(name));
      if (!hits.length) continue;
      // Brand = the words before the first matched item name ("Jacopo")
      const firstPos = Math.min(...hits.map((c) => name.toLowerCase().indexOf(c.title.toLowerCase())));
      const brand = name.slice(0, firstPos).trim();
      for (const c of hits) {
        const t = (c.item.querySelector('.title') || c.item.querySelector('h3, h4, strong'));
        if (t && brand && !t.textContent.toLowerCase().startsWith(brand.toLowerCase())) t.textContent = `${brand} ${c.title}`;
        c.item.title = text;
      }
      row.classList.add('hx-hidden-row');
      row.dataset.hxChecked = '1';
    }
    refreshAlsoHeading(items);
    layoutGrid(grid);
  }

  // Hide RSI's "Also contains" heading when nothing visible is left under it
  function refreshAlsoHeading(items) {
    const sc = items.closest('li') || items;
    sc.querySelectorAll('.hx-also:not(.hx-group)').forEach((box) => {
      const left = [...box.querySelectorAll('li')].some((li) => !li.classList.contains('hx-hidden-row'));
      box.classList.toggle('hx-hidden-row', !left);
    });
    const found = findAlsoContains(items);
    if (!found) {
      // Heading whose list has been emptied (all rows moved into the categories): hide it
      const scope = items.closest('li') || items;
      const h = [...scope.querySelectorAll('*')].find((el) =>
        !el.closest('.hx-group, .hx-also') && /^also\s*contains:?$/i.test(ownText(el)));
      if (h && !scope.querySelector('.hx-moved:not(.hx-hidden-row)')) h.classList.add('hx-hidden-row');
      return;
    }
    const scope = items.closest('li') || items;
    // a row that really shows something: not hidden by us, not empty, and on screen (or only folded away)
    const visible = (r) => !r.classList.contains('hx-hidden-row') && !!r.textContent.trim()
      && (!!r.closest('.hx-collapsed') || r.getClientRects().length > 0);
    const any = found.rows.some(visible) || [...scope.querySelectorAll('.hx-moved')].some(visible);
    found.heading.classList.toggle('hx-hidden-row', !any);
  }

  // ----- Collapsible categories (click a header; remembered across pledges and visits) -----

  const COLLAPSE_KEY = 'hx-collapsed';
  let collapsed;
  try { collapsed = new Set(JSON.parse(localStorage.getItem(COLLAPSE_KEY) || '[]')); } catch { collapsed = new Set(); }
  const saveCollapsed = () => { try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...collapsed])); } catch { /* ignore */ } };

  // What a header controls
  function collapseTargets(h) {
    if (h.closest('.hx-group')) return [h.closest('.hx-group').querySelector('ul')];
    if (h.classList.contains('hx-toggle-rsi')) {
      const scope = h.closest('li') || document;
      const ac = findAlsoContains(scope.querySelector('.items') || scope);
      return [...(ac ? ac.rows : []), ...scope.querySelectorAll('.hx-moved')];
    }
    const out = [];
    for (let el = h.nextElementSibling; el && !el.classList.contains('hx-cat'); el = el.nextElementSibling) out.push(el);
    return out;
  }

  function applyCollapse(h) {
    if (!h) return;
    const on = collapsed.has(h.dataset.hxKey);
    h.classList.toggle('hx-is-collapsed', on);
    collapseTargets(h).forEach((el) => el && el.classList.toggle('hx-collapsed', on));
  }

  document.addEventListener('click', (e) => {
    const h = e.target.closest && e.target.closest('.hx-toggle');
    if (!h) return;
    e.preventDefault();
    e.stopPropagation(); // don't let HangarXPLOR treat it as a card click
    const key = h.dataset.hxKey;
    if (collapsed.has(key)) collapsed.delete(key); else collapsed.add(key);
    saveCollapsed();
    // Same category in every open pledge
    document.querySelectorAll('.hx-toggle').forEach((x) => { if (x.dataset.hxKey === key) applyCollapse(x); });
  }, true);

  // ----- Split "Also contains" into Digital downloads and Name reservations -----

  const IS_GAME = /^(star citizen|squadron 42)\b.*digital download|game package/i;
  const IS_DIGITAL = /\bdigital\b|soundtrack|novella|\bmanual\b|star map|making of|\balpha\b|\bbeta\b/i;
  // Real-world items sent by mail (more can be added here)
  const IS_PHYSICAL = /physical|collector'?s box|\busb\b|lithograph|cloth (?:star )?map|art ?book|keychain|lanyard|challenge coin|mouse ?pad|\bmug\b/i;
  const IS_RESERVATION = /name reservation/i;

  function gameName(t) {
    if (/squadron 42/i.test(t)) return 'Squadron 42 (Game)';
    if (/star citizen/i.test(t)) return 'Star Citizen (Game)';
    return t;
  }

  function textSection(title, entries) {
    const box = document.createElement('div');
    box.className = 'hx-also hx-group';
    const h = document.createElement('div');
    h.className = 'hx-cat hx-toggle';
    h.dataset.hxKey = title.toLowerCase();
    h.textContent = `${title} (${entries.reduce((n, e) => n + e.count, 0)})`;
    const ul = document.createElement('ul');
    ul.className = 'hx-also-list';
    for (const e of entries) {
      const li = document.createElement('li');
      li.textContent = e.name;
      if (e.count > 1) {
        const k = document.createElement('span');
        k.className = 'hx-kind';
        k.textContent = ` ×${e.count}`;
        li.appendChild(k);
      }
      ul.appendChild(li);
    }
    box.append(h, ul);
    return box;
  }

  // Count duplicates ("Idris Name Reservation" twice -> Idris ×2)
  function tally(names) {
    const m = new Map();
    for (const n of names) m.set(n, (m.get(n) || 0) + 1);
    return [...m].map(([name, count]) => ({ name, count }));
  }

  function groupAlsoContains(items, grid, infos) {
    const scope = items.closest('li') || items;
    if (scope.querySelector('.hx-group')) return;
    const found = findAlsoContains(items);
    const rows = found ? found.rows : [];

    const games = [], digital = [], physical = [], reservations = [];

    // Game download cards in the grid
    for (const i of infos) {
      if (i.item.classList.contains('hx-hidden')) continue;
      if (IS_GAME.test(i.title) || i.kind.toLowerCase() === 'game') {
        games.push(gameName(i.title));
        i.item.classList.add('hx-hidden');
      }
    }
    // Text rows
    for (const row of rows) {
      const name = row.textContent.replace(/\s+/g, ' ').trim();
      if (IS_RESERVATION.test(name)) {
        reservations.push(name.replace(/\s*name reservation\s*/i, '').trim());
      } else if (IS_GAME.test(name)) {
        games.push(gameName(name));
      } else if (IS_PHYSICAL.test(name)) {
        physical.push(name);
      } else if (IS_DIGITAL.test(name)) {
        digital.push(name);
      } else continue;
      row.classList.add('hx-hidden-row');
      row.dataset.hxChecked = '1'; // no wiki lookup for these
    }
    if (!games.length && !digital.length && !physical.length && !reservations.length) return;


    const sections = [];
    const dl = [...tally(games).sort((a, b) => byName(a.name, b.name)),
                ...tally(digital).sort((a, b) => byName(a.name, b.name))];
    if (dl.length) sections.push(textSection('Digital downloads', dl));
    if (physical.length) sections.push(textSection('Physical items', tally(physical).sort((a, b) => byName(a.name, b.name))));
    // Keep only reservations for ships that are actually in this pledge ("Idris" -> Idris-P / Idris-M)
    const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const ships = infos.filter((i) => /^ship$/i.test(i.kind)).map((i) => norm(i.title));
    const owned = (r) => ships.some((sh) => (' ' + sh + ' ').includes(' ' + norm(r) + ' ') || sh.startsWith(norm(r)));
    const keep = tally(reservations.filter(owned))
      .map((e) => ({ ...e, count: Math.min(e.count, ships.filter((sh) => sh.startsWith(norm(e.name)) || (' ' + sh + ' ').includes(' ' + norm(e.name) + ' ')).length) }))
      .sort((a, b) => byName(a.name, b.name));
    if (keep.length) sections.push(textSection('Name reservations', keep));

    // Order: item categories (… Insurance), then these lists, then whatever is left in "Also contains"
    if (found) found.heading.before(...sections);
    else grid.after(...sections);
    sections.forEach((sec) => applyCollapse(sec.querySelector('.hx-toggle')));
  }

  // ----- Give "Also contains" entries a picture card when the wiki has an image -----

  // Text-only entries that are real in-game things, and the category they belong in
  function guessKind(name) {
    if (/name reservation|digital|soundtrack|manual|novella|star map|download|credits|insurance|\balpha\b|\bbeta\b/i.test(name) || IS_PHYSICAL.test(name)) return null;
    if (/skin|paint|livery/i.test(name)) return 'Skin';
    if (/sidearm|pistol|rifle|smg|shotgun|sniper|launcher|baton|knife|dagger|blade|\bweapon\b|restraint|coat|jacket|helmet|armou?r|undersuit|backpack|multi-?tool|grenade|medpen|suit\b|\bhat\b|\barms\b|\bcore\b|\blegs\b|\btorso\b|monocle|glasses|goggles|boots|gloves|pants|shirt|hoodie|vest|cap\b|bandana|mask\b/i.test(name)) return 'FPS Equipment';
    if (/hangar/i.test(name)) return 'Hangar';
    if (/poster|plushie|model|trophy|statue|decoration|figurine|banner|rug|lamp/i.test(name)) return 'Hangar decoration';
    return null;
  }

  const WIKI = 'https://starcitizen.tools';
  const WIKI_TTL = 30 * 24 * 3600 * 1000; // remember results (also misses) for 30 days

  const wlog = (...a) => console.log('[hx-wiki]', ...a);

  // Resolves to the parsed JSON, or undefined on a network/permission error (so misses and errors differ)
  function gmJson(url) {
    return new Promise((resolve) => {
      GM_xmlhttpRequest({
        method: 'GET', url, timeout: 20000,
        onload: (r) => {
          if (r.status !== 200) { wlog('HTTP', r.status, url); return resolve(undefined); }
          try { resolve(JSON.parse(r.responseText)); } catch { wlog('bad JSON', url); resolve(undefined); }
        },
        onerror: (e) => { wlog('network error (permission?)', url, e && e.error); resolve(undefined); },
        ontimeout: () => { wlog('timeout', url); resolve(undefined); },
      });
    });
  }

  const pagesOf = (data) => (data && data.query && data.query.pages) ? Object.values(data.query.pages) : [];

  // The page's lead image (PageImages extension)
  const pageImage = (data) => {
    for (const p of pagesOf(data)) {
      const img = (p.thumbnail && p.thumbnail.source) || (p.original && p.original.source);
      if (img) return { img, full: (p.original && p.original.source) || img, title: p.title };
    }
    return null;
  };

  const words = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  const API = `${WIKI}/api.php?action=query&format=json&redirects=1`;
  const PI = '&prop=pageimages&piprop=thumbnail|original&pithumbsize=1280';

  // Fallback: first real picture used on the page (skips icons, logos and SVGs)
  // mustHave: words that must all appear in the picture's file name (e.g. ['arms', 'starchaser'])
  async function firstPageFile(title, mustHave = []) {
    const d = await gmJson(`${API}&generator=images&gimlimit=50&prop=imageinfo&iiprop=url|size&iiurlwidth=1280&titles=${encodeURIComponent(title)}`);
    if (d === undefined) return undefined;
    const files = pagesOf(d)
      .filter((p) => p.imageinfo && p.imageinfo[0] && !/\.svg$/i.test(p.title) && !/icon|logo|flag|badge|symbol/i.test(p.title))
      .filter((p) => { const fw = words(p.title); return mustHave.every((w) => fw.includes(w)); })
      .map((p) => ({ p, ii: p.imageinfo[0] }))
      .filter(({ ii }) => (ii.width || 0) >= 400)
      .sort((a, b) => (b.ii.width || 0) - (a.ii.width || 0));
    if (!files.length) return null;
    const { ii } = files[0];
    return { img: ii.thumburl || ii.url, full: ii.url, title };
  }

  // Pledge lines that are really several items
  const EXPAND = {
    'set of campaign skins': [
      'Exploration Skin', 'Military Skin', 'Blackbeard Stealth Skin', 'False Colors Skin',
      'Shut Up and Take My Money! Skin', 'Dread Pirate Skin', 'Operation Pitchfork Skin',
      'SXSW 2015 Skin', 'Skull and Crossbones Skin',
    ],
  };

  // Pledge names that differ from the wiki page title
  const WIKI_ALIAS = {
    'model ii arclight sidearm': 'Arclight Pistol',
    'model ii arclight': 'Arclight Pistol',
    'e&i m34 restraint system': 'M34 Restraint System',
    // CitizenCon 2949 Digital Goodies Pack: the pledge names differ from the in-game names
    'citizencon 2949 suit': 'Novikov "Expo" Exploration Suit',
    'citizencon 2949 helmet': 'Novikov "Expo" Helmet',
    'military skin': 'UEE Distinguished Service',
    'blackbeard stealth skin': 'Dread Pirate',
  };

  async function lookup(name) {
    name = WIKI_ALIAS[name.toLowerCase()] || name;
    // 1) exact page title
    const exact = await gmJson(`${API}${PI}&titles=${encodeURIComponent(name)}`);
    if (exact === undefined) return undefined;
    let hit = pageImage(exact);
    let page = pagesOf(exact).find((p) => p.missing === undefined && p.pageid);

    // 2) search, accepting the hit only if it shares a meaningful word with the name
    const want = words(name).filter((w) => !['skin', 'skins', 'paint', 'set', 'model', 'system', 'the', 'and'].includes(w));
    const queries = [name];
    if (/\bskin\b/i.test(name)) queries.push(name.replace(/\s*\bskin\b\s*/i, ' ').trim() + ' paint');
    for (const q of queries) {
      if (hit || page) break;
      const s = await gmJson(`${API}${PI}&generator=search&gsrlimit=1&gsrsearch=${encodeURIComponent(q)}`);
      if (s === undefined) return undefined;
      const sp = pagesOf(s)[0];
      // e.g. "… 'Starchaser' Arms" must not take the picture of the "… 'Starchaser'" set page (a helmet):
      // the last word of the name (Arms, Core, Legs, Helmet, Shotgun …) has to be in the page title too
      const last = words(name).slice(-1)[0];
      const tw = sp ? words(sp.title) : [];
      if (sp && tw.some((w) => want.includes(w)) && (!last || tw.includes(last))) { page = sp; hit = pageImage(s); }
      // The hit is the page of the whole set (e.g. "Aves Starchaser"): look on that page for a picture
      // whose file name has the part ("Arms") and the set's own words ("Starchaser")
      else if (sp && last && tw.some((w) => want.includes(w))) {
        const shared = want.filter((w) => w !== last && tw.includes(w)); // words the name and the set page share
        const named = await firstPageFile(sp.title, [last, ...shared.slice(-1)]);
        if (named === undefined) return undefined;
        if (named) return named;
      }
    }
    // 3) page exists but has no lead image: take the biggest picture on it
    if (!hit && page) hit = await firstPageFile(page.title);
    return hit;
  }

  async function wikiImage(name) {
    const key = 'hx-wiki4:' + name; // bumped: older answers are ignored
    try {
      const c = JSON.parse(localStorage.getItem(key) || 'null');
      if (c && Date.now() - c.t < WIKI_TTL) { wlog('cached', name, c.v ? c.v.img : 'no image'); return c.v; }
    } catch { /* ignore */ }

    const hit = await lookup(name);
    if (hit === undefined) return null; // error: don't remember, try again next time
    wlog(hit ? 'found' : 'no image', name, hit ? hit.img : '');
    try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v: hit })); } catch { /* ignore */ }
    return hit;
  }

  // ----- Picture style on the cards -----
  // Default: the whole picture, with a blurred copy filling the space around it (widescreen look).
  // Option: fill the whole card, cutting off the edges of the picture.
  const FILL_KEY = 'hx-pic-fill';
  const applyPicStyle = () => document.documentElement.classList.toggle('hx-pic-fill', localStorage.getItem(FILL_KEY) === '1');
  applyPicStyle();
  window.addEventListener('storage', (e) => { if (e.key === FILL_KEY) applyPicStyle(); });

  const setWhole = (on) => { localStorage.setItem(FILL_KEY, on ? '0' : '1'); applyPicStyle(); };
  if (typeof hxRegisterToggle === 'function') {
    // Firefox add-on: an on/off switch in the toolbar popup
    hxRegisterToggle('Widescreen pictures (whole image, blurred edges)', () => localStorage.getItem(FILL_KEY) !== '1', setWhole);
  } else if (typeof GM_registerMenuCommand === 'function') {
    // Tampermonkey: a menu command that switches between the two
    GM_registerMenuCommand('Pictures: widescreen ↔ fill the card', () => setWhole(localStorage.getItem(FILL_KEY) === '1'));
  }

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Clear wiki image lookups', () => {
      Object.keys(localStorage).filter((k) => k.startsWith('hx-wiki')).forEach((k) => localStorage.removeItem(k));
      alert('Wiki image lookups cleared. Reload the page.');
    });
  }

  function makeCard(grid, name, kind, hit) {
    const template = [...grid.querySelectorAll('.item')].find((i) => itemInfo(i).hasImage) || grid.querySelector('.item');
    if (!template) return null;
    const card = template.cloneNode(true);
    card.classList.remove('hx-hidden');
    card.dataset.hxKind = kind;
    const img = card.querySelector('.image');
    if (!hit) {
      if (img) { img.style.backgroundImage = 'none'; delete img.dataset.hiresSrc; }
    } else if (img) {
      card.dataset.hxWiki = hit.title;
      img.style.backgroundImage = `url("${hit.img}")`;
      img.dataset.hiresSrc = hit.full; // the viewer opens the wiki original
      img.title = `Image: starcitizen.tools – ${hit.title}`;
    }
    const titleEl = card.querySelector('.title') || card.querySelector('h3, h4, strong');
    let kindEl = card.querySelector('.kind');
    // the copied card had no kind line: add one in RSI's style, under the title
    if (!kindEl && titleEl) { kindEl = document.createElement('div'); kindEl.className = 'kind'; titleEl.after(kindEl); }
    // Remove other text (manufacturer etc.) copied from the template
    card.querySelectorAll('*').forEach((el) => {
      if (el === titleEl || el === kindEl || el.contains(titleEl) || el.contains(kindEl) || (img && (el === img || img.contains(el) || el.contains(img)))) return;
      if (el.textContent.trim()) el.remove();
    });
    if (titleEl) titleEl.textContent = name;
    if (kindEl) kindEl.textContent = kind;
    if (hit) {
      const badge = document.createElement('span');
      badge.className = 'hx-wiki-badge';
      badge.textContent = 'wiki image';
      card.appendChild(badge);
    }
    return card;
  }

  async function promoteFromAlsoContains(items, grid) {
    if (typeof GM_xmlhttpRequest !== 'function') return;
    const found = findAlsoContains(items);
    const rows = [...(items.closest('li') || items).querySelectorAll('.hx-moved'), ...(found ? found.rows : [])];
    for (const row of new Set(rows)) {
      if (row.dataset.hxChecked) continue;
      row.dataset.hxChecked = '1';

      // A pledge item RSI shows without a picture: give the original card the wiki image and show it again
      const moved = movedItem.get(row);
      if (moved) {
        const hit = await wikiImage(moved.title);
        if (!row.isConnected) continue;
        if (!hit) {
          // No picture anywhere: still put it back in its own category (sorted after the pictures)
          moved.item.classList.remove('hx-hidden');
          row.classList.add('hx-hidden-row');
          layoutGrid(grid);
          continue;
        }
        let img = moved.item.querySelector('.image');
        if (!img) { img = document.createElement('div'); img.className = 'image'; moved.item.prepend(img); }
        img.style.backgroundImage = `url("${hit.img}")`;
        img.dataset.hiresSrc = hit.full;
        img.title = `Image: starcitizen.tools – ${hit.title}`;
        moved.item.dataset.hxWiki = hit.title;
        const badge = document.createElement('span');
        badge.className = 'hx-wiki-badge';
        badge.textContent = 'wiki image';
        moved.item.appendChild(badge);
        moved.item.classList.remove('hx-hidden');
        row.classList.add('hx-hidden-row');
        layoutGrid(grid);
        continue;
      }
      if (row.classList.contains('hx-moved')) continue;

      const name = row.textContent.replace(/\s+/g, ' ').trim();
      const kind = guessKind(name);
      if (!kind) continue;

      // A bundle line ("Set of Campaign Skins") becomes one card per item in it
      const bundle = EXPAND[name.toLowerCase()];
      if (bundle) {
        row.classList.add('hx-hidden-row');
        for (const part of bundle) {
          const hit = await wikiImage(part);
          const card = makeCard(grid, part, kind, hit);
          if (card) { grid.appendChild(card); layoutGrid(grid); }
        }
        continue;
      }
      const hit = await wikiImage(name);
      if (!row.isConnected) continue;
      const card = makeCard(grid, name, kind, hit); // hit may be null: card without picture
      if (!card) continue;
      grid.appendChild(card);
      row.classList.add('hx-hidden-row');
      layoutGrid(grid);
      refreshAlsoHeading(items);
    }
    refreshAlsoHeading(items);
  }

  const sortStyle = document.createElement('style');
  sortStyle.textContent = `
    .hx-cat { grid-column: 1 / -1; margin: 18px 0 2px; padding-bottom: 6px; border-bottom: 1px solid rgba(37, 228, 255, 0.3); color: #25e4ff; font-size: 15px; letter-spacing: 1px; text-transform: uppercase; }
    .hx-cat:first-child { margin-top: 0; }
    .item.hx-hidden, .hx-hidden-row, .hx-collapsed, .item.hx-noimg .image { display: none !important; }
    .hx-toggle { cursor: pointer; user-select: none; }
    .hx-cat ~ li.item { list-style: none !important; }
    .hx-cat ~ li.item::before, .hx-cat ~ li.item::after { display: none !important; content: none !important; }
    /* Items without any picture: a compact text line in their category (like the "Also contains"
       list), after the picture cards, instead of an empty card */
    .hx-cat ~ .item.hx-noimg { background: none !important; border: none !important; box-shadow: none !important;
      min-height: 0 !important; height: auto !important; align-self: start; position: relative;
      grid-column: 1 / -1 !important; /* one line each, as a list down the left side under the cards */
      margin: -8px 0 0 !important; padding: 4px 0 4px 22px !important; }
    .hx-cat ~ .item.hx-noimg > *:not(.hx-wiki-badge) { min-height: 0 !important; height: auto !important;
      margin: 0 !important; padding: 0 !important; background: none !important; border: none !important; }
    .hx-cat ~ .item.hx-noimg .kind, .hx-cat ~ .item.hx-noimg .hx-wiki-badge { display: none !important; }
    /* the whole name (RSI's card title is cut to the card's width with "…") */
    .hx-cat ~ .item.hx-noimg, .hx-cat ~ .item.hx-noimg * { white-space: normal !important; overflow: visible !important;
      text-overflow: clip !important; max-width: none !important; -webkit-line-clamp: none !important; }
    .hx-cat ~ .item.hx-noimg .title, .hx-cat ~ .item.hx-noimg .text { width: auto !important; height: auto !important; max-height: none !important; }
    .hx-cat ~ .item.hx-noimg::before { display: block !important; content: '' !important; position: absolute;
      left: 0; top: 50%; width: 10px; height: 4px; margin-top: -2px; background: #25e4ff; box-shadow: 0 0 6px #25e4ff; }
    .hx-window-title { text-transform: none !important; padding-right: 150px; }
    /* RSI's own "Also contains" heading: same size and spacing as the other category headers */
    .hx-toggle-rsi { font-size: 15px !important; letter-spacing: 1px !important; line-height: 1.3 !important;
      font-weight: normal !important; text-transform: uppercase !important; color: #25e4ff !important;
      margin: 18px 0 2px !important; padding: 0 0 6px !important; }
    .hx-toggle::before { content: '▾'; display: inline-block; width: 1.1em; transition: transform .15s; }
    .hx-toggle.hx-is-collapsed::before { transform: rotate(-90deg); }
    .hx-toggle:hover { color: #9fefff; }
    .hx-moved .hx-kind { opacity: .55; font-style: italic; text-transform: none; }
    .item[data-hx-wiki] { position: relative; }
    .hx-wiki-badge { position: absolute; top: 6px; right: 6px; padding: 1px 6px; font-size: 10px; letter-spacing: .5px; text-transform: uppercase; color: #9fefff; background: rgba(0, 0, 0, .55); border: 1px solid rgba(37, 228, 255, .4); pointer-events: none; }
    .hx-also { margin-top: 24px; }
    .hx-group .hx-cat { margin-top: 0; }
    .hx-also-list { columns: 2 320px; column-gap: 40px; list-style: none; padding: 0; margin: 12px 0 0; }
    .hx-also-list li { padding: 8px 0 8px 22px; position: relative; break-inside: avoid; }
    .hx-also-list li::before { content: ''; position: absolute; left: 0; top: 50%; width: 10px; height: 4px; background: #25e4ff; box-shadow: 0 0 6px #25e4ff; }
  `;
  document.head.appendChild(sortStyle);

  // =====================================================================
  // ===== Full-resolution image viewer (lightbox with zoom and pan) =====
  // =====================================================================

  // Images that can be opened: the card image and the item images inside a pledge
  // ... and the pictures of the cards "Skins per ship" / "Complete sets" add (Owned, Missing, From package), and of
  // its package window
  const IMG_SEL = 'ul.list-items .basic-infos [style*="background-image"], ul.list-items .item .image, ul.list-items > li.hx-missing .hx-miss-pic, .hx-pw-pic[style*="background-image"]';

  const VARIANTS = 'subscribers_vault_thumbnail|heap_infobox|store_small|store_slideshow_small|product_thumb_large|product_thumb_medium|product_thumb_small|post_section_header';
  const NEW_FMT = new RegExp(`(media\\.robertsspaceindustries\\.com/[a-z0-9]+/)(?:${VARIANTS})\\.(jpe?g|png|webp)`, 'i');
  const OLD_FMT = new RegExp(`(/media/[a-z0-9]+/)(?:${VARIANTS})(/)`, 'i');
  const abs = (u) => new URL(u, location.href).href;

  function bgUrl(el) {
    if (el.tagName === 'IMG') return el.currentSrc || el.src || null;
    const m = (el.style.backgroundImage || '').match(/url\(["']?(.*?)["']?\)/);
    return m ? m[1] : null;
  }

  // Best full-resolution URL for an element:
  // 1) remembered by the high-res script, 2) derived from the thumbnail URL, 3) whatever is shown
  function fullUrl(el) {
    if (el.dataset.hiresSrc) return el.dataset.hiresSrc;
    const u = bgUrl(el);
    if (!u) return null;
    if (NEW_FMT.test(u)) return abs(u.replace(NEW_FMT, '$1source.$2'));
    if (OLD_FMT.test(u)) return abs(u.replace(OLD_FMT, '$1source$2'));
    return abs(u);
  }

  const lbStyle = document.createElement('style');
  lbStyle.textContent = `
    .hx-lb { position: fixed; inset: 0; z-index: 2147483600; background: rgba(0, 0, 0, 0.92); overflow: hidden; cursor: zoom-out; }
    .hx-lb img { position: absolute; left: 0; top: 0; transform-origin: 0 0; cursor: grab; user-select: none; -webkit-user-drag: none; max-width: none; max-height: none; }
    .hx-lb.hx-dragging img { cursor: grabbing; }
    .hx-lb-close { position: absolute; top: 14px; right: 18px; width: 38px; height: 38px; z-index: 2; border: 1px solid rgba(37, 228, 255, 0.5); background: rgba(12, 30, 45, 0.9); color: #25e4ff; font-size: 20px; line-height: 36px; text-align: center; cursor: pointer; }
    .hx-lb-close:hover { background: rgba(37, 228, 255, 0.2); }
    .hx-lb-cc { position: absolute; left: 0; top: 0; z-index: 1; pointer-events: none; clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
      background: #141110 url("https://cdn.robertsspaceindustries.com/static/images/account/concierge/ChairmansClub_logo.png") center / 100% 100% no-repeat; }
    .hx-lb-cctoggle { position: absolute; left: 50%; bottom: 52px; transform: translateX(-50%); z-index: 2; padding: 5px 12px; cursor: pointer;
      border: 1px solid rgba(37, 228, 255, 0.5); background: rgba(12, 30, 45, 0.9); color: #9fdcef; font: 12px/1.4 sans-serif; }
    .hx-lb-cctoggle:hover { background: rgba(37, 228, 255, 0.2); }
    .hx-lb-info { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 2; padding: 6px 14px; background: rgba(12, 30, 45, 0.85); border: 1px solid rgba(37, 228, 255, 0.3); color: #9fdcef; font: 12px/1.4 sans-serif; pointer-events: none; white-space: nowrap; }
  `;
  document.head.appendChild(lbStyle);

  let lb = null; // current viewer state

  // the Chairman's Club badge on the picture in the viewer (only for cards that have it), can be switched off
  const LB_CC_KEY = 'hx-lb-cc';
  const lbCcOn = () => localStorage.getItem(LB_CC_KEY) !== '0';
  function openViewer(previewUrl, full, cc) {
    closeViewer();

    const root = document.createElement('div');
    root.className = 'hx-lb';
    const img = document.createElement('img');
    img.draggable = false;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'hx-lb-close';
    close.title = 'Close (Esc)';
    close.textContent = '✕';
    const info = document.createElement('div');
    info.className = 'hx-lb-info';
    info.textContent = 'Scroll to zoom · drag to move · double-click to zoom in/out';
    root.append(img, close, info);
    let badge = null;
    if (cc) {
      badge = document.createElement('div');
      badge.className = 'hx-lb-cc';
      const tg = document.createElement('button');
      tg.type = 'button';
      tg.className = 'hx-lb-cctoggle';
      const label = () => {
        tg.textContent = `Chairman's Club badge: ${lbCcOn() ? 'on' : 'off'}`;
        badge.style.display = lbCcOn() ? '' : 'none';
      };
      label();
      tg.addEventListener('click', (e) => { e.stopPropagation(); localStorage.setItem(LB_CC_KEY, lbCcOn() ? '0' : '1'); label(); });
      root.append(badge, tg);
    }
    document.body.appendChild(root);

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    // Tell the high-res script to pause its background queue while the viewer is open
    document.documentElement.dataset.hxPause = '1';

    const st = { root, img, info, scale: 1, tx: 0, ty: 0, baseW: 0, baseH: 0, moved: false, prevOverflow };
    lb = st;

    const render = () => {
      img.style.transform = `translate(${st.tx}px, ${st.ty}px) scale(${st.scale})`;
      if (badge) {
        // in the picture's top-right corner, as on the card, growing with the zoom
        const w = st.baseW * st.scale;
        const size = Math.round(w * 0.075);
        const gap = w * 0.012;
        badge.style.width = badge.style.height = size + 'px';
        badge.style.transform = `translate(${st.tx + w - size - gap}px, ${st.ty + gap}px)`;
      }
    };

    // Fit the image to the screen; displayed size stays fixed when the full-res version swaps in
    const fit = () => {
      const vw = window.innerWidth, vh = window.innerHeight;
      const ratio = img.naturalWidth / img.naturalHeight || 16 / 9;
      st.baseW = Math.min(vw * 0.94, vh * 0.9 * ratio);
      st.baseH = st.baseW / ratio;
      img.style.width = st.baseW + 'px';
      img.style.height = st.baseH + 'px';
      st.scale = 1;
      st.tx = (vw - st.baseW) / 2;
      st.ty = (vh - st.baseH) / 2;
      render();
    };

    img.addEventListener('load', () => { if (!st.baseW) fit(); }, { once: true });
    img.src = previewUrl || full;

    // Swap in the full-resolution original when it arrives (can take a while on RSI's servers)
    if (full && full !== abs(previewUrl || '')) {
      const t = setTimeout(() => { if (lb === st) info.textContent = 'Loading full resolution…'; }, 300);
      const hi = new Image();
      hi.fetchPriority = 'high'; // ask the browser to prioritise this download
      hi.onload = () => {
        clearTimeout(t);
        if (lb !== st) return;
        img.src = full;
        const r = hi.naturalWidth / hi.naturalHeight;
        if (!st.baseW) fit();
        else if (r && Math.abs(r - st.baseW / st.baseH) > 0.01) {
          // the original has another shape than the preview (RSI's 1920x1080 version of a 21:9 picture):
          // new frame in the original's shape, same zoom, same middle - else the picture is squeezed
          const cx = st.tx + (st.baseW * st.scale) / 2, cy = st.ty + (st.baseH * st.scale) / 2;
          const vw = window.innerWidth, vh = window.innerHeight;
          st.baseW = Math.min(vw * 0.94, vh * 0.9 * r);
          st.baseH = st.baseW / r;
          img.style.width = st.baseW + 'px';
          img.style.height = st.baseH + 'px';
          st.tx = cx - (st.baseW * st.scale) / 2;
          st.ty = cy - (st.baseH * st.scale) / 2;
          render();
        }
        info.textContent = `${hi.naturalWidth} × ${hi.naturalHeight} · scroll to zoom · drag to move · double-click to zoom`;
      };
      hi.onerror = () => { clearTimeout(t); if (lb === st) info.textContent = 'Full resolution not available – showing preview'; };
      hi.src = full;
    }

    const zoomAt = (cx, cy, factor) => {
      const ns = Math.max(1, Math.min(12, st.scale * factor));
      const k = ns / st.scale;
      st.tx = cx - (cx - st.tx) * k;
      st.ty = cy - (cy - st.ty) * k;
      st.scale = ns;
      if (ns === 1) { fit(); return; }
      render();
    };

    root.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.2 : 1 / 1.2);
    }, { passive: false });

    img.addEventListener('dblclick', (e) => {
      e.preventDefault();
      if (st.scale > 1.01) fit();
      else zoomAt(e.clientX, e.clientY, 3);
    });

    // Drag to pan
    img.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      st.moved = false;
      const sx = e.clientX, sy = e.clientY, ox = st.tx, oy = st.ty;
      root.classList.add('hx-dragging');
      const move = (ev) => {
        if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 3) st.moved = true;
        st.tx = ox + ev.clientX - sx;
        st.ty = oy + ev.clientY - sy;
        render();
      };
      const up = () => {
        root.classList.remove('hx-dragging');
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseup', up);
      };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
    });

    // Click on the dark area (not the image) closes
    root.addEventListener('click', (e) => {
      if (e.target === root) closeViewer();
    });
    close.addEventListener('click', closeViewer);

    st.onResize = () => fit();
    window.addEventListener('resize', st.onResize);
  }

  function closeViewer() {
    if (!lb) return;
    window.removeEventListener('resize', lb.onResize);
    lb.root.remove();
    document.documentElement.style.overflow = lb.prevOverflow;
    lb = null;
    // Let the background queue continue
    delete document.documentElement.dataset.hxPause;
    document.dispatchEvent(new CustomEvent('hx-resume'));
  }

  // Open the viewer when a card or item image is clicked (capture phase, so the click
  // doesn't also select the pledge in HangarXPLOR)
  document.addEventListener('click', (e) => {
    let el = e.target.closest && e.target.closest(IMG_SEL);
    if (!el) return;
    // (the whole picture of our cards, also its "Missing" label and Chairman's logo: the picture in it)
    if (el.classList.contains('hx-miss-pic')) { el = el.querySelector('img'); if (!el) return; }
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const host = el.closest('.item-image-wrapper') || el.closest('.hx-miss-pic') || el;
    openViewer(bgUrl(el), fullUrl(el), !!host.querySelector('.hx-cc-badge'));
  }, true);

  // Esc closes the viewer first (and only the viewer)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lb) {
      e.stopImmediatePropagation();
      closeViewer();
    }
  }, true);
  sync();
})();
