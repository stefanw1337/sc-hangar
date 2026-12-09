// ==UserScript==
// @name         RSI Hangar – Sort by set or colour (with HangarXPLOR)
// @namespace    stefanw1337
// @version      1.53.2
// @description  Adds a "Sort" dropdown next to HangarXPLOR's filters: group paints by set (all "Lovestruck" paints
//               together), show only sets, or sort by the main colour of the picture, and a "Chairman's Club first"
//               checkbox (for Concierge members), and your real "Total spent" under HangarXPLOR's value. Works on what HangarXPLOR shows, so its own filters still apply
//               first. Only shown when HangarXPLOR is running.
// @match        https://robertsspaceindustries.com/*/account/pledges*
// @match        https://robertsspaceindustries.com/account/pledges*
// @grant        GM_xmlhttpRequest
// @connect      robertsspaceindustries.com
// @connect      media.robertsspaceindustries.com
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  const MODE_KEY = 'hx-sort-mode';
  const MODES = [
    ['', 'No extra sorting'],
    ['set', 'Group by set'],
    ['sets-only', 'Complete sets'],
    ['ships', 'Skins per ship'],
    ['colour', 'Sort by colour'],
  ];
  const mode = () => localStorage.getItem(MODE_KEY) || '';
  // Sets are paint sets, so those choices are only offered while HangarXPLOR shows Paints
  const SET_MODES = ['set', 'sets-only', 'ships'];
  const xplorType = () => {
    const i = document.querySelector('.js-custom-controls .selectlist input.js-custom-filter');
    return i ? i.value : '';
  };
  const showsPaints = () => xplorType() === 'IsSkin';
  const modes = () => MODES.filter(([v]) => showsPaints() || !SET_MODES.includes(v));
  // "Events" in HangarXPLOR's own type list (added by us): its "All Types" plus our filter on event items
  const EVENTS_KEY = 'hx-events-filter';
  const xplorFilterList = () => { const i = document.querySelector('.js-custom-controls input.js-custom-filter'); return i ? i.closest('.selectlist') : null; };
  // HangarXPLOR's options: every entry of its list but ours (not every one has RSI's js-option class)
  const xplorOpts = () => { const l = xplorFilterList(); return l ? [...l.querySelectorAll('ul li')].filter((o) => !o.classList.contains('hx-events-opt')) : []; };
  const allTypesOpt = () => xplorOpts().find((o) => /^\s*all(\s*types)?\s*$/i.test(o.textContent)) || null;
  const eventsOn = () => localStorage.getItem(EVENTS_KEY) === '1';
  const activeMode = () => { if (eventsOn()) return 'events'; const m = mode(); return modes().some(([v]) => v === m) ? m : ''; };

  const style = document.createElement('style');
  style.textContent = `
    /* as specific as the grid's "ul.list-items > li { display: flex !important }", and later, so this wins */
    ul.list-items > li.hx-sort-hide, ul.list-items > li.hx-sort-fold, ul.list-items > li.hx-sort-dup { display: none !important; }
    .hx-dup-badge { position: absolute; top: 12px; left: 40px; z-index: 6; padding: 2px 9px; cursor: pointer;
      font: 700 13px/1.4 'Electrolize', system-ui, sans-serif; color: #0b1520; background: #25e4ff; border: 0;
      border-radius: 10px; box-shadow: 0 0 6px rgba(0, 0, 0, .6); }
    .hx-dup-badge:hover { background: #7ff0ff; }
    .hx-dup-badge + .hx-part-badge { left: 100px; }
    /* Chairman's Club logo in the picture's top-right corner, on every card */
    /* like RSI's own badge: the lion on a dark diamond. The element is cut to a diamond and filled dark, with the logo
       (whose outline fills the whole square) on top. No data: picture: RSI's page doesn't allow those */
    .hx-cc-badge { position: absolute !important; inset: auto !important; top: 8px !important; right: 8px !important;
      width: 56px !important; height: 56px !important; min-width: 0 !important; max-width: none !important; margin: 0 !important;
      z-index: 5 !important; pointer-events: none; border: 0 !important; box-shadow: none !important;
      clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%) !important;
      background: #141110 url("https://cdn.robertsspaceindustries.com/static/images/account/concierge/ChairmansClub_logo.png") center / 100% 100% no-repeat !important; }
    /* top-right on every card; on a "Missing" card its label moves left of the logo */
    li.hx-missing:has(.hx-cc-badge) .hx-miss-tag { right: 72px; }
    ul.list-items > li .hx-cc-host { position: relative; }
    /* HangarXPLOR showing counts instead of money: no money from us either */
    .js-bulk-ui.count .value .hx-spent { display: none !important; }
    .hx-no-results-hidden { display: none !important; }
    .hx-inside-note.hx-inside-base { background: #3a4651 !important; color: #c9d1d7 !important; }
    ul.list-items > li.hx-base-only > .row { opacity: .55; }
    ul.list-items > li.hx-base-only > .row:hover { opacity: 1; }
    .js-bulk-ui .value .hx-spent { display: block; text-align: right; color: #6c84a2; font-size: 11px; font-family: 'Electrolize', sans-serif; margin: -4px 0 0; line-height: 1.3; }
    .hx-sort .selectlist { cursor: pointer; }
    /* the chosen value in HangarXPLOR's dropdowns (and ours) on one line: with other display scaling or fonts
       "Pledge Date" was too wide for the box and wrapped to a line under it */
    .js-custom-controls .selectlist > span, .hx-sort .selectlist > span {
      /* the arrow comes first and floats right; a block that cuts off its overflow takes exactly the room left
         beside it, whatever the arrow's width on that screen (a fixed width cut labels short on one PC and let
         them fall below the box on another) */
      display: block !important; box-sizing: border-box !important; max-width: none !important; width: auto !important;
      white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis; }
    .hx-fold-all { display: flex; flex-wrap: wrap; gap: 10px; margin-left: 10px; }
    .hx-fold-all .tag-wrapper .text, .hx-sort-cc .text, .hx-sort-dups .text, .hx-sort-lumi .text { white-space: nowrap; }
    /* narrow windows (phones): our controls on their own lines instead of floating over HangarXPLOR's */
    @media (max-width: 900px) {
      .hx-sort, .hx-sort-cc, .hx-sort-dups, .hx-sort-lumi, .hx-fold-all { float: none !important; clear: both; margin: 6px 0 !important; }
      .hx-fold-all { display: flex; }
      .hx-fold-all .tag-wrapper, .hx-sort-cc, .hx-sort-dups, .hx-sort-lumi { height: auto !important; }
    }
    .hx-inside-note { position: absolute; top: 12px; left: 14px; right: 60px; z-index: 6; padding: 4px 10px;
      font: 600 12px/1.3 system-ui, sans-serif; color: #0b1520; background: #25e4ff; border-radius: 3px; }
    ul.list-items > li.hx-set-head.hx-empty-set { color: #56657a; border-bottom-color: rgba(86, 101, 122, .3); }
    ul.list-items > li.hx-set-head.hx-empty-set small { color: #56657a; }
    ul.list-items > li.hx-set-head small .hx-no-ship { color: #e8a54a; }
    /* a paint you also have inside another pledge (a pack): a duplicate */
    ul.list-items > li > .row { position: relative; }
    .hx-also-in { position: absolute; left: 14px; right: 14px; bottom: 8px; z-index: 6; padding: 3px 10px; font: 600 12px/1.3 system-ui, sans-serif;
      color: #1a1206; background: #e8a54a; border-radius: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: auto; }
    /* the red step of "Ships I don't have": only the paints for ships you don't own */
    .hx-fold-all .tag.hx-only .left { background: #d62b2b !important; box-shadow: 0 0 8px rgba(214, 43, 43, .8) !important; }
    ul.list-items > li.hx-set-head {
      grid-column: 1 / -1 !important; display: block !important; list-style: none; margin: 10px 0 -4px !important;
      padding: 0 4px !important; border-bottom: 1px solid rgba(37, 228, 255, .25);
      font: 600 15px/1.8 system-ui, sans-serif; letter-spacing: .5px; text-transform: uppercase; color: #25e4ff;
    }
    ul.list-items > li.hx-set-head { cursor: pointer; user-select: none; }
    ul.list-items > li.hx-set-head:hover { color: #7ff0ff; }
    ul.list-items > li.hx-missing { opacity: .2; filter: grayscale(.7); transition: opacity .2s, filter .2s;
      border: 1px dashed rgba(159, 179, 200, .4); background: rgba(8, 16, 24, .5); list-style: none;
      /* the same measures as RSI's cards: a top row as tall as their icon row, the picture in a frame 24px in,
         11px inside it, and the text lined up with the picture */
      padding: 52px 24px 24px; }
    ul.list-items > li.hx-missing:hover { opacity: .8; filter: none; }
    ul.list-items > li.hx-missing { position: relative; }
    /* the ▷ on an "Owned" card (opens the pledge it is in), where RSI's cards have theirs */
    li.hx-missing .hx-open-pack { position: absolute; top: 16px; right: 20px; width: 18px; height: 20px; cursor: pointer; opacity: .7;
      background: center / contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 18 20'%3E%3Cpath d='M2 2 L16 10 L2 18 Z' fill='none' stroke='%235f8fb0' stroke-width='2'/%3E%3C/svg%3E"); }
    li.hx-missing .hx-open-pack:hover { opacity: 1; }
    /* a pledge put in the page only so RSI can open its window */
    ul.list-items > li.hx-pw-host:not(.hx-pw-shown) { display: none !important; }
    /* our window for a pledge that isn't on the page (what's in a package) */
    .hx-pw { position: fixed; inset: 0; z-index: 100000; background: rgba(0, 0, 0, .7); display: flex; align-items: center; justify-content: center; }
    .hx-pw-box { position: relative; width: min(1100px, 92vw); max-height: 86vh; overflow: auto; padding: 28px 32px; background: #07121c;
      border: 1px solid #1d4a5e; box-shadow: 0 0 30px rgba(0, 0, 0, .8); color: #9fb3c8; font-family: 'Electrolize', system-ui, sans-serif; }
    .hx-pw-box h2 { margin: 0 40px 4px 0; color: #fff; font: 400 24px/1.3 'Electrolize', system-ui, sans-serif; }
    .hx-pw-sub { margin-bottom: 18px; font-size: 13px; color: #5f8fb0; }
    .hx-pw-x { position: absolute; top: 18px; right: 22px; font-size: 22px; color: #25e4ff !important; cursor: pointer; text-decoration: none; }
    .hx-pw-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
    .hx-pw-grid.hx-pw-big { grid-template-columns: repeat(auto-fill, minmax(420px, 1fr)); gap: 18px; }
    .hx-pw-grid.hx-pw-big .hx-pw-t { font-size: 15px; padding: 10px 12px 3px; }
    .hx-pw-item { border: 1px solid #12384a; background: #0a1a26; }
    .hx-pw-pic { aspect-ratio: 16 / 9; background: #0b1218 center / cover no-repeat; }
    .hx-pw-t { padding: 8px 10px 2px; color: #dfe9f2; font-size: 13px; text-transform: uppercase; }
    .hx-pw-k { padding: 0 10px 8px; color: #25e4ff; font-size: 12px; font-style: italic; }
    .hx-pw-item.hx-pw-this { border-color: #25e4ff; box-shadow: 0 0 8px rgba(37, 228, 255, .5); }
    .hx-pw-fold { margin-top: 22px; }
    .hx-pw-fold > summary { cursor: pointer; color: #25e4ff; font-size: 15px; margin-bottom: 14px; }
    .hx-pw-more { display: inline-block; margin-top: 16px; padding: 6px 14px; border: 1px solid #25e4ff; color: #25e4ff !important; cursor: pointer;
      font: 600 13px/1.2 'Electrolize', system-ui, sans-serif; text-transform: uppercase; letter-spacing: .5px; text-decoration: none; }
    li.hx-missing a { display: block; color: #9fb3c8; text-decoration: none; }
    li.hx-missing .hx-miss-pic { position: relative; padding: 11px; margin-bottom: 22px; border: 1px solid rgba(37, 228, 255, .18); }
    li.hx-missing .hx-miss-pic img { width: 100%; aspect-ratio: 16 / 9; height: auto; object-fit: cover; display: block; background: #0b1218; }
    /* click the picture: the full-size viewer (as on RSI's own cards) */
    li.hx-missing .hx-miss-pic, li.hx-missing .hx-miss-pic *, .hx-pw-pic { cursor: zoom-in !important; }
    /* paint wishlist */
    html.hx-nofade ul.list-items > li.hx-missing { opacity: 1 !important; filter: none !important; }
    li.hx-missing .hx-wish { position: absolute; top: 12px; left: 16px; z-index: 7; font-size: 22px; line-height: 1; color: #9fb3c8; cursor: pointer; text-decoration: none; text-shadow: 0 1px 3px #000; }
    li.hx-missing .hx-wish:hover { color: #ffd34d; }
    li.hx-missing .hx-wish.on { color: #ffd34d; }
    ul.list-items > li.hx-missing.hx-wished { opacity: 1; filter: none; border-color: rgba(255, 211, 77, .55); }
    li.hx-missing .hx-miss-pic:not(:has(img))::before { content: ''; display: block; aspect-ratio: 16 / 9; background: #0b1218; }
    li.hx-missing .hx-miss-title, li.hx-missing .hx-miss-price, li.hx-missing a > .hx-miss-btn, li.hx-missing .hx-miss-btns { margin-left: 11px; margin-right: 11px; }
    li.hx-missing .hx-miss-tag { position: absolute; top: 11px; right: 11px; padding: 3px 10px 4px 14px; /* on the picture's corner */
      font: 700 12px/1.2 system-ui, sans-serif; letter-spacing: .3px; color: #fff; background: linear-gradient(90deg, #6b7c8c, #4d5b68);
      clip-path: polygon(0 0, 100% 0, 100% 100%, 8px 100%, 0 calc(100% - 8px)); }
    li.hx-missing .hx-miss-title { font: 600 15px/1.3 'Electrolize', system-ui, sans-serif; text-transform: uppercase; color: #25e4ff; margin-bottom: 6px; }
    li.hx-missing .hx-miss-price { font-size: 13px; }
    li.hx-missing .hx-miss-btn { display: inline-block; margin-top: 12px; padding: 6px 14px; border: 1px solid #25e4ff;
      color: #25e4ff; font: 600 13px/1.2 'Electrolize', system-ui, sans-serif; text-transform: uppercase; letter-spacing: .5px; }
    li.hx-missing a:hover .hx-miss-btn { background: #25e4ff; color: #0b1520; }
    li.hx-not-for-sale .hx-miss-btn { border-color: #6b7c8c; color: #9fb3c8; }
    li.hx-not-for-sale a:hover .hx-miss-btn { background: #6b7c8c; color: #0b1520; }
    /* yours (inside another pledge): like your other cards, full strength and no label - "Inside: …" says where */
    ul.list-items > li.hx-elsewhere { opacity: 1; filter: none; border-style: solid; border-color: rgba(37, 228, 255, .25); }
    li.hx-elsewhere .hx-miss-tag { display: none; }
    li.hx-elsewhere .hx-miss-tag { background: linear-gradient(90deg, #1f8a5a, #176b45); }
    li.hx-elsewhere a { cursor: default; }
    li.hx-not-for-sale .hx-miss-price { color: #6b7c8c; font-style: italic; }
    li.hx-missing .hx-miss-btns { display: flex; gap: 10px; flex-wrap: wrap; }
    li.hx-missing .hx-miss-btns .hx-miss-btn:hover { background: #25e4ff; color: #0b1520; }
    li.hx-missing .hx-miss-btns .hx-btn-buyback { border-color: #c9b27a; color: #e0cf9c; }
    li.hx-missing .hx-miss-btns .hx-btn-buyback:hover { background: #c9b27a; color: #0b1520; }
    li.hx-in-buyback .hx-miss-tag { background: linear-gradient(90deg, #8a6d1f, #6b5417) !important; }
    li.hx-in-buyback .hx-miss-price { color: #c9b27a; font-style: normal; }
    li.hx-in-buyback .hx-miss-btn { border-color: #c9b27a !important; color: #e0cf9c !important; }
    li.hx-in-buyback a:hover .hx-miss-btn { background: #c9b27a !important; color: #0b1520 !important; }
    li.hx-not-for-sale .hx-miss-tag { background: linear-gradient(90deg, #7a4b2a, #5c3820); }
    .hx-col-pick { position: absolute; top: 14px; left: 14px; z-index: 6; width: 16px; height: 16px; padding: 0;
      border-radius: 50%; border: 2px solid rgba(255, 255, 255, .55); cursor: pointer; box-shadow: 0 0 4px #000; }
    .hx-col-pick:hover { border-color: #fff; }
    .hx-col-menu { position: absolute; top: 34px; left: 14px; z-index: 20; background: #0b1520; border: 1px solid #2c4a63;
      padding: 4px 0; font: 13px/1.2 system-ui, sans-serif; color: #c8d6e5; box-shadow: 0 4px 14px rgba(0, 0, 0, .6); }
    .hx-col-item { padding: 5px 12px; cursor: pointer; white-space: nowrap; }
    .hx-col-item:hover { background: #163049; color: #fff; }
    .hx-col-head { padding: 5px 12px; color: #6ec6e8; font-size: 11px; text-transform: uppercase; letter-spacing: .5px; border-bottom: 1px solid #2c4a63; }
    .hx-fold-arrow { display: inline-block; width: 0; height: 0; margin: 0 10px 1px 2px; vertical-align: middle;
      border-style: solid; border-width: 5px 0 5px 8px; border-color: transparent transparent transparent currentColor;
      transform: rotate(90deg); transition: transform .15s; }
    li.hx-set-head.hx-folded .hx-fold-arrow { transform: rotate(0deg); }
    ul.list-items > li.hx-set-head small { color: #9fb3c8; font-weight: 400; text-transform: none; margin-left: 6px; }
    .hx-colour-dot { display: inline-block; width: 11px; height: 11px; border-radius: 50%; margin-right: 8px;
      vertical-align: 0; border: 1px solid rgba(255, 255, 255, .35); }
  `;
  document.head.appendChild(style);

  // HangarXPLOR is running when its filter row is on the page. Its dropdowns aren't <select>s but
  // div.selectlist boxes with a hidden input; the sort one ("Pledge Date / Name / Value") is input.js-custom-sort.
  const xplorSelect = () => {
    const input = document.querySelector('.js-custom-controls input.js-custom-sort, input.js-custom-sort');
    const list = input && input.closest('.selectlist');
    return list ? list.parentElement : null; // the dropdown's outer box
  };

  // ----- Sets: "Scorpius - Stinger Paint" -> set "Stinger", "Paints - M80 - Blaze Paint" -> "Blaze" -----
  const KIND = /^(paints?|skins?|liveries|livery|add-?ons?|gear|standalone ships?|packages?)$/i;
  function setOfName(raw) {
    const name = (raw || '').replace(/\s+/g, ' ').trim();
    // Best in Show: everything of one year is one set, paints and gear packs alike
    // ("2950 BIS Aegis Eclipse Gear Pack", "Corsair - Best in Show 2953 Paint", "Polaris - 2955 Best in Show Paint")
    const year = /\b(?:bis|best[\s-]+in[\s-]+show)\b/i.test(name) && name.match(/\b(29\d\d)\b/);
    if (year) return `Best in Show ${year[1]}`;
    // Lunar New Year: "2951 Auspicious Red", "Auspicious Red Pig", "2954/2024 Auspicious" are one family
    if (/\bauspicious\b/i.test(name)) return 'Auspicious Red';
    if (/\b(pack|collection|bundle)\b/i.test(name)) return null; // several paints in one pledge
    let parts = name.split(/\s+[-–]\s+/);
    if (parts.length > 1 && KIND.test(parts[0])) parts = parts.slice(1);
    const last = parts[parts.length - 1] || '';
    if (parts.length < 2 || !/\b(paint|livery|skin)s?\b/i.test(last)) return null;
    const set = last.replace(/\s*\b(paint|livery|skin)s?\b\s*$/i, '').trim();
    return set && /[a-z]/i.test(set) ? set : null;
  }
  // ----- Ships: "Cutlass - Stinger Paint" -> "Cutlass", "Paints - 600i Explorer - Frostbite Paint" -> "600i Explorer" -----
  function shipOfName(raw) {
    const name = (raw || '').replace(/\s+/g, ' ').trim();
    if (/\b(pack|collection|bundle|kit)\b/i.test(name)) return null; // several ships in one pledge
    let parts = name.split(/\s+[-–]\s+/);
    if (parts.length > 1 && KIND.test(parts[0])) parts = parts.slice(1);
    if (parts.length < 2 || !/\b(paint|livery|skin)s?\b/i.test(parts[parts.length - 1])) return null;
    const ship = parts.slice(0, -1).join(' ').trim();
    return /[a-z]/i.test(ship) ? ship : null;
  }
  // Only paints go in a set or a ship's group: a pledge with a paint in it ("Asgard - 2955 Best in Show Rewards" has
  // the paint and a pennant), not a poster, pennant or model that shares the set's name
  const PAINT_WORD = /\b(paints?|livery|liveries|skins?)\b/i;
  function hasPaint(li) {
    const hidden = li.querySelector(':scope > .row input.js-pledge-name');
    const h3 = li.querySelector(':scope > .row .title-col h3');
    if (PAINT_WORD.test((hidden && hidden.value) || (h3 && h3.textContent) || '')) return true;
    return [...li.querySelectorAll(':scope > .row .items .item')].some((it) => /^skins?$/i.test(((it.querySelector('.kind') || {}).textContent || '').trim())
      || PAINT_WORD.test((it.querySelector('.title') || {}).textContent || ''));
  }
  function shipOf(li) {
    if (!hasPaint(li)) return null;
    // what is inside counts first: RSI's pledge "MTC - Moonstone Paint" contains "MXC - Moonstone Paint"
    // (only for a paint pledge: a ship package with a paint in it stays where it was)
    const hidden = li.querySelector(':scope > .row input.js-pledge-name');
    const h3 = li.querySelector(':scope > .row .title-col h3');
    const own = shipOfName((hidden && hidden.value) || (h3 && h3.textContent) || '');
    if (!own) return null;
    const inside = [...li.querySelectorAll(':scope > .row .items .item .title')].map((t) => shipOfName(t.textContent)).filter(Boolean);
    return inside.length && new Set(inside.map((n) => n.toLowerCase())).size === 1 ? inside[0] : own;
  }
  function setOf(li) {
    if (!hasPaint(li)) return null;
    const hidden = li.querySelector(':scope > .row input.js-pledge-name');
    const h3 = li.querySelector(':scope > .row .title-col h3');
    return setOfName((hidden && hidden.value) || (h3 && h3.textContent) || '');
  }

  // ----- The store's paints, to show what is missing from a set (read at most every 12 hours) -----
  const STORE_KEY = 'hx-store-paints1'; // grows: paints that leave the store stay, as not for sale
  const STORE_AGE = 12 * 60 * 60 * 1000;
  const GENERIC_HASH = '7c00a99d486ed837f63885c2b75122237059ee40e08c4d3012559ed1f983bce1'; // GetBrowseSkusByFilter
  // the same name cleaning as the "Owned" list (hx-owned), so the two can be compared
  const normName = (t) => t.toLowerCase().replace(/[‘’´`]/g, "'").replace(/[“”]/g, '"').replace(/[^a-z0-9]+/g, ' ').trim();
  const setKey = (set) => normName(set).split(' ').sort().join(' '); // "Best in Show 2953" = "2953 Best in Show"
  let storePaints = null; // [{ name, url, img, cents, set }] or null while unknown
  let HX_KNOWN_IMG = null; // paint name -> a picture of it (store and known paints)
  let storeLoading = false;
  async function loadStorePaints() {
    if (storeLoading) return;
    storeLoading = true;
    let c = null;
    try { c = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch { /* ignore */ }
    if (!c || Date.now() - c.t >= STORE_AGE) {
      try {
        let products = [268];
        try { products = JSON.parse(localStorage.getItem('hx-store-products') || '{}').paints || products; } catch { /* ignore */ }
        const items = [];
        for (let page = 1; page <= 20; page++) {
          const op = {
            operationName: 'GetBrowseSkusByFilter',
            variables: { storeFront: 'pledge', query: {
              skus: { filtersFromTags: { tagIdentifiers: [], facetIdentifiers: ['paints'] }, products },
              sort: { field: 'weight', direction: 'desc' }, page, limit: 100,
            } },
            extensions: { persistedQuery: { version: 1, sha256Hash: GENERIC_HASH } },
          };
          const r = await pageFetch(location.origin + '/graphql', {
            method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify([op]),
          });
          const j = await r.json();
          const listing = j && j[0] && j[0].data && j[0].data.store && j[0].data.store.listing;
          if (!listing) throw new Error('no listing');
          listing.resources.forEach((x) => {
            const pic = (x.imageComposer || []).find((m) => m.slot === 'thumbnail');
            const price = x.price || x.nativePrice || {};
            items.push({
              name: x.title || x.name, url: x.url,
              img: (pic && pic.url) || (x.media && x.media.thumbnail && x.media.thumbnail.storeSmall) || '',
              cents: price.discounted ?? price.amount ?? 0,
            });
          });
          if (listing.resources.length < 100 || items.length >= (listing.totalCount || 0)) break;
        }
        // Keep paints seen before that the store doesn't sell any more, marked as not for sale:
        // from earlier visits, and from the list that comes with the add-on (paints-known.js)
        const now = new Set(items.map((x) => normName(x.name)));
        const known = (typeof HX_KNOWN_PAINTS !== 'undefined' ? HX_KNOWN_PAINTS : []).map(([name, path, media, cents]) => ({
          name, url: '/pledge/' + path, cents,
          img: media ? `https://media.robertsspaceindustries.com/${media}/store_small.jpg` : '',
        }));
        const goneMap = new Map();
        [...known, ...((c && c.items) || [])].forEach((x) => { if (!now.has(normName(x.name))) goneMap.set(normName(x.name), { ...x, onSale: false }); });
        const gone = [...goneMap.values()];
        c = { t: Date.now(), items: [...items.map((x) => ({ ...x, onSale: true })), ...gone] };
        try { localStorage.setItem(STORE_KEY, JSON.stringify(c)); } catch { /* full */ }
      } catch (e) {
        console.warn('[hx-sort] could not read the store paints', e);
        c = c || { t: 0, items: [] };
      }
    }
    // Chairman's Club paints are only sold in the Concierge page's Exclusive Store: add those (when you have access)
    let ccItems = [];
    try { const cc = JSON.parse(localStorage.getItem('hx-concierge2') || 'null'); if (cc && cc.access) ccItems = cc.items || []; } catch { /* ignore */ }
    const ccPaints = ccItems.filter((x) => /\b(paint|livery|skin)s?\b/i.test(x.name) || /paint|skin|livery/i.test(x.cat || ''))
      .map((x) => ({ name: x.name, url: x.url, img: x.img, cents: x.cents, onSale: true, cc: true }));
    const seen = new Set();
    let list = [...c.items, ...ccPaints].map((x) => ({ ...x, set: setOfName(x.name) }))
      .filter((x) => x.set && PAINT_WORD.test(x.name) && !seen.has(normName(x.name)) && seen.add(normName(x.name)));
    // A paint the store has renamed ("Hercules - Cerberus Paint" is now "Hercules Starlifter - Cerberus Paint"): the
    // old name kept as "not for sale" is the same paint - it went in twice, and the set said "complete: 2" for one
    const split = (n) => { const i = n.lastIndexOf(' - '); return i < 0 ? null : { ship: new Set(normName(n.slice(0, i)).split(' ').filter(Boolean)), paint: normName(n.slice(i + 3)) }; };
    const sub = (a, b) => [...a].every((w) => b.has(w));
    const onSaleNow = list.filter((x) => x.onSale !== false).map((x) => ({ x, p: split(x.name) })).filter((o) => o.p);
    list = list.filter((x) => {
      if (x.onSale !== false) return true;
      const me = split(x.name);
      return !me || !onSaleNow.some(({ p }) => p.paint === me.paint && (sub(me.ship, p.ship) || sub(p.ship, me.ship)));
    });
    // Show the store's paints right away; the Buy Back list (slower: one page per pack) is added when it is read
    storePaints = list;
    storeLoading = false;
    if (mode() === 'sets-only' || mode() === 'ships') apply();
    // Paints in your Buy Back list: they can be bought back, and old ones show sets the store forgot
    const byName = new Map(list.map((x) => [normName(x.name), x]));
    HX_KNOWN_IMG = new Map(list.filter((x) => x.img).map((x) => [normName(x.name), x.img]));
    (await loadBuyback()).forEach((b) => {
      const set = setOfName(b.name);
      if (!set || !PAINT_WORD.test(b.name)) return; // (a paint, not the set's pennant or poster)
      // (also under another name for the same ship: "Hercules Starlifter - Timberline Paint" in the Buy Back list is
      // the store's "Hercules - Timberline Paint")
      const me = split(b.name);
      const had = byName.get(normName(b.name))
        || (me && list.find((x) => { const p = split(x.name); return p && p.paint === me.paint && (sub(me.ship, p.ship) || sub(p.ship, me.ship)); }));
      if (had) { if (!had.buyback) { had.buyback = b.url; if (b.inPack && !had.inPack) had.inPack = b.inPack; } return; }
      // (no picture of its own: the known paints', else the pack's)
      const img = b.img || ((HX_KNOWN_IMG && HX_KNOWN_IMG.get(normName(b.name))) || '') || b.packImg || '';
      const x = { name: b.name, url: b.url, img, cents: 0, onSale: false, buyback: b.url, inPack: b.inPack, packImg: b.packImg, set };
      byName.set(normName(b.name), x);
      list.push(x);
    });
    storePaints = [...list];
    if (mode() === 'sets-only' || mode() === 'ships') apply();
  }
  // Your Buy Back list (read at most every 6 hours): [{ name, url, img }]
  const BUYBACK_KEY = 'hx-buyback4'; // 4: paints inside packs: their own picture, and the pack's
  const BB_PACKS_KEY = 'hx-buyback-packs2'; // 2: each item with its own picture, when the pack page has one
  async function loadBuyback() {
    let c = null;
    try { c = JSON.parse(localStorage.getItem(BUYBACK_KEY) || 'null'); } catch { /* ignore */ }
    if (c && Date.now() - c.t < 6 * 60 * 60 * 1000) return c.items;
    const items = [];
    const seenIds = new Set();
    try {
      for (let page = 1; page <= 300; page++) {
        const r = await pageFetch(`${location.origin}/en/account/buy-back-pledges?page=${page}&pagesize=100`, { credentials: 'include' });
        const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
        let added = 0;
        doc.querySelectorAll('article.pledge').forEach((a) => {
          const h = a.querySelector('h1');
          const link = a.querySelector('a[href*="/pledge/buyback/"]');
          const img = a.querySelector('figure img');
          if (!h || !link) return;
          const url = link.getAttribute('href');
          if (seenIds.has(url)) return;
          seenIds.add(url);
          let parts = (h.getAttribute('title') || h.textContent).replace(/\s+/g, ' ').trim().split(/\s+[-–]\s+/);
          if (parts.length > 1 && KIND.test(parts[0])) parts = parts.slice(1);
          const dd = [...a.querySelectorAll('dt')].find((d) => /contained/i.test(d.textContent));
          const cont = dd && dd.nextElementSibling ? dd.nextElementSibling.textContent.trim() : '';
          const n = cont.match(/^(\d+)\s+items?$/i);
          items.push({ name: parts.join(' - '), url, img: img ? new URL(img.getAttribute('src'), location.origin).href : '', contained: n ? +n[1] : 1 });
          added++;
        });
        if (!added) break; // past the last page
      }
      // Packs ("Paints - 2951 Auspicious Red Paint Pack", "Cutlass - 5 Paint Pack"): their paints are only listed on
      // the pack's own buy-back page. Read once per pack and kept (a pack's contents don't change).
      let packs = {};
      try { packs = JSON.parse(localStorage.getItem(BB_PACKS_KEY) || '{}'); } catch { packs = {}; }
      const packItems = items.filter((x) => x.contained !== 1 && /\b(pack|bundle|collection|set|kit)\b/i.test(x.name));
      const todo = packItems.filter((it) => !packs[it.url]);
      const readPack = async (it) => {
        try {
          const r = await pageFetch(new URL(it.url, location.origin).href, { credentials: 'include' });
          const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
          packs[it.url] = [...doc.querySelectorAll('.package-listing li')]
            .map((li) => {
              const sp = li.querySelector('.info span');
              const im = li.querySelector('img');
              return { n: (sp ? sp.textContent : li.textContent).replace(/\s+/g, ' ').trim(), img: im ? new URL(im.getAttribute('src'), location.origin).href : '' };
            })
            .filter((o) => o.n && o.n.length < 90);
        } catch { packs[it.url] = []; }
      };
      for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(readPack)); // 4 at a time
      // (the paint's own picture when the pack page has one; the pack's is kept to show the pack itself)
      packItems.forEach((it) => (packs[it.url] || []).forEach((o) => { const n = typeof o === 'string' ? o : o.n; items.push({ name: n, url: it.url, img: (o && o.img) || '', packImg: it.img || '', inPack: it.name }); }));
      try { localStorage.setItem(BB_PACKS_KEY, JSON.stringify(packs)); } catch { /* full */ }
      try { localStorage.setItem(BUYBACK_KEY, JSON.stringify({ t: Date.now(), items })); } catch { /* full */ }
    } catch (e) {
      console.warn('[hx-sort] could not read the Buy Back list', e);
      return (c && c.items) || [];
    }
    return items;
  }

  // Every pledge in your hangar with what is inside it, read from the hangar pages (at most every 15 minutes):
  // [{ name, items: [names] }]. Paints that came inside a pack count as yours.
  // ----- Has the hangar changed since the saved list was read? -----
  // Compared: how many hangar pages there are, and which pledges (number and name) are on the first and the last
  // page. Buying, buying back, melting, gifting or applying an upgrade changes at least one of them.
  const HANGAR_SIG_KEY = 'hx-hangar-sig1';
  async function hangarSig() {
    const read = async (p) => new DOMParser().parseFromString(
      await (await pageFetch(`${location.origin}/en/account/pledges?page=${p}`, { credentials: 'include' })).text(), 'text/html');
    const ids = (d) => [...d.querySelectorAll('ul.list-items > li')].map((li) => `${(li.querySelector('input.js-pledge-id') || {}).value || ''}:${
      ((li.querySelector('.title-col h3') || {}).textContent || '').replace(/\s+/g, ' ').trim()}`).join(',');
    const d1 = await read(1);
    if (!d1.querySelector('ul.list-items')) return null; // not signed in
    const last = Math.max(1, ...[...d1.querySelectorAll('.pager a[href*="page="]')].map((a) => Number((a.getAttribute('href').match(/page=(\d+)/) || [])[1]) || 1));
    return `${last}|${ids(d1)}|${last > 1 ? ids(await read(last)) : ''}`;
  }
  // The hangar's state now (checked at most every 15 seconds); null when it couldn't be read
  async function hangarNow() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(HANGAR_SIG_KEY) || 'null'); } catch { /* ignore */ }
    if (s && Date.now() - s.t < 15 * 1000) return s.sig;
    try {
      const sig = await hangarSig();
      if (sig) localStorage.setItem(HANGAR_SIG_KEY, JSON.stringify({ t: Date.now(), sig }));
      return sig;
    } catch { return null; }
  }
  // One hangar page, tried again (up to 4 times, waiting longer each time) when RSI answers with an error or a page
  // without the pledge list (it does when asked for many pages fast): a page that failed used to end the reading
  // there, and the saved list then lacked every older pledge
  async function hangarPage(p) {
    for (let i = 0; i < 4; i++) {
      try {
        const r = await pageFetch(`${location.origin}/en/account/pledges?page=${p}`, { credentials: 'include' });
        if (r.ok) {
          const d = new DOMParser().parseFromString(await r.text(), 'text/html');
          if (d.querySelector('ul.list-items > li')) return d;
        }
      } catch { /* try again */ }
      await new Promise((res) => setTimeout(res, 2000 * (i + 1)));
    }
    throw new Error(`hangar page ${p} could not be read`);
  }
  // the last page number in the page's pager
  const lastPageOf = (d) => Math.max(1, ...[...d.querySelectorAll('.pager a[href*="page="]')].map((a) => Number((a.getAttribute('href').match(/page=(\d+)/) || [])[1]) || 1));
  const HANGAR_KEY = 'hx-hangar-items3'; // 2: with the ships in each pledge; 3: upgraded pledges marked (title = current name); 4: no page missing
  let hangarList = null;
  let hangarLoading = false;
  async function loadHangar() {
    if (hangarLoading) return;
    hangarLoading = true;
    let c = null;
    try { c = JSON.parse(localStorage.getItem(HANGAR_KEY) || 'null'); } catch { /* ignore */ }
    if (c && c.list) hangarList = c.list;
    // (read again when the hangar has changed - or, when that can't be told, after 15 minutes; v2: without name reservations;
    // v3: every page - lists from before stopped at 600 pledges)
    const now = await hangarNow();
    if (c && c.list && c.v === 4 && c.by === 'sort' && c.im >= 2 && (now ? c.sig === now : Date.now() - c.t < 15 * 60 * 1000)) { hangarLoading = false; return; }
    const list = [];
    const seen = new Set();
    try {
      // (RSI shows 10 pledges a page whatever page size is asked for: a big hangar is many pages)
      let last = 1;
      for (let page = 1; page <= 500; page++) {
        const doc = await hangarPage(page);
        if (page === 1) last = lastPageOf(doc);
        let added = 0;
        doc.querySelectorAll('ul.list-items > li').forEach((li) => {
          const idEl = li.querySelector('input.js-pledge-id');
          const id = idEl ? idEl.value : '';
          if (id && seen.has(id)) return;
          if (id) seen.add(id);
          const name = nameOf(li);
          if (!name) return;
          // (not a name reservation: "600i Touring Module" as a name for a ship you may not have is not that ship)
          const NAMING = /\bnam(e|ing|eable)\b|reservation/i;
          const items = [...li.querySelectorAll('.items .item')]
            .filter((it) => !NAMING.test(((it.querySelector('.kind') || {}).textContent || '')))
            .map((it) => ((it.querySelector('.title') || {}).textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
          const ships = [...li.querySelectorAll('.items .item')]
            .filter((it) => /^(ship|vehicle)$/i.test(((it.querySelector('.kind') || {}).textContent || '').trim()))
            .map((it) => ((it.querySelector('.title') || {}).textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
          const h3 = li.querySelector(':scope > .row .title-col h3');
          const title = h3 ? h3.textContent.replace(/\s+/g, ' ').trim() : name;
          const upgraded = !!li.querySelector('a.js-upgrade-log') || /base pledge\s*:/i.test((li.querySelector(':scope > .row .basic-infos') || {}).textContent || '');
          // its melt value (what was paid): for a pledge of just one ship, the value of that ship when no other is known
          const mv = ((li.querySelector(':scope > .row') || li).textContent || '').match(/melt\s*value\s*:?\s*\$\s*([\d,]+(?:\.\d+)?)/i);
          const melt = mv ? parseFloat(mv[1].replace(/,/g, '')) : null;
          // the pictures of the paints in it (for paints inside packs, which have no card of their own)
          const imgs = {};
          li.querySelectorAll('.items .item').forEach((it) => {
            const t = ((it.querySelector('.title') || {}).textContent || '').replace(/\s+/g, ' ').trim();
            // (paints RSI lists without a kind too: "Mustang - Icebreak Paint" in a Luminalia pack)
            if (!/^skins?$/i.test(((it.querySelector('.kind') || {}).textContent || '').trim()) && !/\b(paint|livery|skin)s?\b/i.test(t)) return;
            const m = ((it.querySelector('.image') || {}).getAttribute ? it.querySelector('.image').getAttribute('style') || '' : '').match(/url\(['"]?([^'")]+)/);
            if (t && m) imgs[t] = m[1];
          });
          list.push({ name, items, ships, title, upgraded, melt, imgs });
          added++;
        });
        if (!added && page >= last) break; // past the last page
      }
      hangarList = list;
      try { localStorage.setItem(HANGAR_KEY, JSON.stringify({ v: 4, by: 'sort', im: 2, t: Date.now(), list, sig: now })); } catch { /* full */ }
      console.info(`[hx-sort] read ${list.length} pledges from the hangar pages`);
    } catch (e) {
      console.warn('[hx-sort] could not read the hangar pages', e);
      // (what was read is used for now, but not saved: next time it is read again)
      if (!hangarList || list.length > hangarList.length) hangarList = list;
    }
    hangarLoading = false;
    if (mode() === 'sets-only' || mode() === 'ships' || localStorage.getItem(EVENTS_KEY) === '1') apply();
  }

  const ownedNames = () => {
    try { return new Set((JSON.parse(localStorage.getItem('hx-owned2') || '{}').names) || []); } catch { return new Set(); }
  };
  const nameOf = (li) => {
    const hidden = li.querySelector(':scope > .row input.js-pledge-name');
    const h3 = li.querySelector(':scope > .row .title-col h3');
    let parts = ((hidden && hidden.value) || (h3 && h3.textContent) || '').replace(/\s+/g, ' ').trim().split(/\s+[-–]\s+/);
    if (parts.length > 1 && KIND.test(parts[0])) parts = parts.slice(1);
    return parts.join(' - ');
  };
  // A faint card for a paint of the set that you don't have, with a link to it in the store
  // A wishlist of paints you don't have: ☆ on a Missing card; the wished ones are also listed in a group at the top
  const PAINT_WISH_KEY = 'hx-paint-wish';
  const paintWishes = () => { try { return new Set(JSON.parse(localStorage.getItem(PAINT_WISH_KEY) || '[]')); } catch { return new Set(); } };
  function wishStar(li, x) {
    const on = paintWishes().has(normName(x.name));
    const star = document.createElement('a');
    star.className = 'hx-wish' + (on ? ' on' : '');
    star.textContent = on ? '★' : '☆';
    star.title = on ? 'On your paint wishlist - click to take it off' : 'Add to your paint wishlist';
    star.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const w = paintWishes();
      const k = normName(x.name);
      if (w.has(k)) w.delete(k); else w.add(k);
      try { localStorage.setItem(PAINT_WISH_KEY, JSON.stringify([...w])); } catch { /* ignore */ }
      // the page is drawn again (the Wishlist group at the top grows or shrinks): keep this card where it was on screen
      const fromWish = !!x.inWish;
      const before = li.getBoundingClientRect().top;
      const y = window.scrollY;
      apply();
      const sel = `ul.list-items > li.hx-missing[data-paint="${CSS.escape(k)}"]`;
      const again = document.querySelector(fromWish ? sel + '[data-wish]' : sel + ':not([data-wish])') || document.querySelector(sel + ':not([data-wish])');
      if (again) window.scrollBy(0, again.getBoundingClientRect().top - before);
      else window.scrollTo(0, y);
    });
    li.classList.toggle('hx-wished', on);
    li.appendChild(star);
  }
  // A paint's own picture from the Star Citizen Wiki, for paints with none here (inside a Buy Back pack, the pack's
  // picture is all RSI gives): its files are named "<Ship>_<Paint>_in_space_-_Isometric.jpg", stored under the
  // first characters of the name's md5
  function md5(str) {
    const s = unescape(encodeURIComponent(str));
    const K = [], r = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
    for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
    const n = ((s.length + 8) >> 6) + 1, w = new Array(n * 16).fill(0);
    for (let i = 0; i < s.length; i++) w[i >> 2] |= s.charCodeAt(i) << ((i % 4) * 8);
    w[s.length >> 2] |= 0x80 << ((s.length % 4) * 8);
    w[n * 16 - 2] = s.length * 8;
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (let j = 0; j < w.length; j += 16) {
      let a = a0, b = b0, c = c0, d = d0;
      for (let i = 0; i < 64; i++) {
        let f, g;
        if (i < 16) { f = (b & c) | (~b & d); g = i; }
        else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
        else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
        else { f = c ^ (b | ~d); g = (7 * i) % 16; }
        const t = d; d = c; c = b;
        const x = (a + f + K[i] + w[j + g]) >>> 0;
        b = (b + ((x << r[(i >> 4) * 4 + (i % 4)]) | (x >>> (32 - r[(i >> 4) * 4 + (i % 4)])))) >>> 0;
        a = t;
      }
      a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
    }
    return [a0, b0, c0, d0].map((v) => [0, 8, 16, 24].map((s) => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
  }
  function wikiPics(name) {
    const i = (name || '').lastIndexOf(' - ');
    if (i < 0) return [];
    const ship = name.slice(0, i).trim();
    const paint = name.slice(i + 3).replace(/\s+(paint|livery|skin)$/i, '').trim();
    if (!ship || !paint) return [];
    // (the wiki names some by their base variant: "Cutlass Black Ghoulish Green")
    const ships = [...new Set([ship, ship.split(/\s+/)[0], `${ship.split(/\s+/)[0]} Black`])];
    const out = [];
    ships.forEach((sh) => ['_in_space_-_Isometric.jpg', '_-_Landed_in_hangar.jpg', '_in_space_-_Isometric.png'].forEach((end) => {
      const f = `${sh} ${paint}`.replace(/\s+/g, '_') + end;
      const h = md5(f);
      const enc = encodeURIComponent(f);
      out.push(`https://media.starcitizen.tools/thumb/${h[0]}/${h.slice(0, 2)}/${enc}/640px-${enc}.webp`);
    }));
    return out;
  }
  function missingCard(x, order) {
    const li = document.createElement('li');
    li.className = 'hx-missing';
    li.dataset.paint = normName(x.name || '');
    if (x.inWish) li.dataset.wish = '1';
    li.style.order = String(order);
    const a = document.createElement('a');
    a.href = new URL(x.url, location.origin).href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.title = x.onSale === false ? 'Not in your hangar, and not sold in the store right now' : 'Not in your hangar - open it in the store';
    const pic = document.createElement('div');
    pic.className = 'hx-miss-pic';
    // no picture of its own (or only its Buy Back pack's): the wiki's, if it has one; else the pack's
    const tryWiki = !x.packCard && (!x.img || (x.packImg && x.img === x.packImg)) ? wikiPics(x.name) : [];
    if (x.img || tryWiki.length) {
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      const queue = [...tryWiki, ...(x.img ? [x.img] : [])];
      img.addEventListener('error', () => { if (queue.length) img.src = queue.shift(); else img.remove(); });
      img.src = queue.shift();
      pic.appendChild(img);
    }
    if (isCCName(x.name)) pic.appendChild(ccBadge());
    const tag = document.createElement('span');
    tag.className = 'hx-miss-tag';
    tag.textContent = x.buyback && x.onSale === false ? 'Missing · in your Buy Back'
      : x.onSale === false ? 'Missing · not for sale' : 'Missing';
    if (x.onSale === false) li.classList.add('hx-not-for-sale');
    pic.appendChild(tag);
    const t = document.createElement('div');
    t.className = 'hx-miss-title';
    t.textContent = x.name;
    const pr = document.createElement('div');
    pr.className = 'hx-miss-price';
    pr.textContent = x.onSale === false
      ? (x.cents ? `Not in the store right now · last seen at $${(x.cents / 100).toFixed(2)} USD` : 'Not in the store right now')
      : x.cents ? `$${(x.cents / 100).toFixed(2)} USD in the store` : 'In the store';
    if (x.onSale === false && x.cents) pr.title = 'The price when the store last sold it - it may have changed';
    const btn = document.createElement('span');
    btn.className = 'hx-miss-btn';
    btn.textContent = x.onSale === false ? 'View in store ↗' : 'Buy in store ↗';
    if (x.gone) {
      // a Twitch drop or an event gift you didn't get: nothing to buy or open
      li.classList.add('hx-not-for-sale');
      tag.textContent = x.gone.tag;
      pr.textContent = x.gone.note;
      a.removeAttribute('href');
      a.removeAttribute('target');
      a.title = `${x.gone.note} - it can't be bought`;
      a.append(pic, t, pr);
    } else if (x.dupOf) {
      // in "Duplicates": a paint pledge whose paint you also have inside another pledge; click to go to its card
      li.classList.add('hx-elsewhere', 'hx-dup-ref');
      tag.textContent = 'Duplicate';
      pr.textContent = x.dupMoved ? `Its card is under Duplicates - also in package: ${x.where}` : `Also in package: ${x.where}`;
      a.removeAttribute('href');
      a.removeAttribute('target');
      a.title = `You have this as a pledge of its own AND inside ${x.where} - click to go to its card`;
      a.style.cursor = 'pointer';
      a.addEventListener('click', (e) => { e.preventDefault(); x.dupOf.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      a.append(pic, t, pr);
    } else if (x.where !== undefined) {
      // you have it, but in a pledge that isn't shown here (a pack, a ship package, or filtered away)
      li.classList.add('hx-elsewhere');
      tag.textContent = 'Owned';
      // (a pledge of its own that isn't on the page - filtered away - is not a package)
      const own = x.where && normName(x.where).replace(/^(paints?|skins?)\s+/, '') === normName(x.name);
      pr.textContent = !x.where ? 'In your hangar' : own ? 'Your own pledge (not in this view)' : `From package: ${x.where}`;
      // ▷ like on RSI's cards: opens the pledge it is in
      if (x.where) {
        const open = document.createElement('a');
        open.className = 'hx-open-pack';
        open.title = `Open "${x.where}"`;
        open.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openPledge(x.where, x.name); });
        li.appendChild(open);
      }
      a.removeAttribute('href');
      a.removeAttribute('target');
      a.title = x.where ? `You have this inside "${x.where}"` : 'You have this in your hangar';
      a.append(pic, t, pr);
    } else if (x.packCard) {
      // a Buy Back pack with several of this group's paints: shown once, before them
      li.classList.add('hx-in-buyback', 'hx-bb-pack');
      a.href = new URL(x.buyback, location.origin).href;
      a.title = 'In your Buy Back list - open it there';
      tag.textContent = 'Pack · in your Buy Back';
      pr.textContent = `In your Buy Back list - ${x.packCard} of these paints are in it`;
      btn.textContent = 'Buy back ↗';
      a.append(pic, t, pr, btn);
    } else if (x.buyback && x.onSale === false && x.inPackAbove) {
      // a paint of the pack card before it
      li.classList.add('hx-in-buyback');
      a.href = new URL(x.buyback, location.origin).href;
      a.title = `In "${x.inPack}" in your Buy Back list - open it there`;
      pr.textContent = `In the pack: ${x.inPack}`;
      a.append(pic, t, pr);
    } else if (x.buyback && x.onSale === false) {
      // not in the store, but you can buy it back
      li.classList.add('hx-in-buyback');
      a.href = new URL(x.buyback, location.origin).href;
      a.title = 'In your Buy Back list - open it there';
      pr.textContent = x.inPack ? `In your Buy Back list, inside: ${x.inPack}` : 'You melted this one: it is in your Buy Back list';
      btn.textContent = 'Buy back ↗';
      a.append(pic, t, pr, btn);
    } else if (x.onSale === false) a.append(pic, t, pr); // nothing to buy: no button
    else if (x.buyback) {
      // in the store AND in your Buy Back list: a button for each
      a.append(pic, t, pr);
      const row = document.createElement('div');
      row.className = 'hx-miss-btns';
      const link = (href, text, cls) => {
        const l = document.createElement('a');
        l.href = new URL(href, location.origin).href;
        l.target = '_blank';
        l.rel = 'noopener';
        l.className = 'hx-miss-btn ' + cls;
        l.textContent = text;
        return l;
      };
      row.append(link(x.url, 'Buy in store ↗', ''), link(x.buyback, 'Buy back ↗', 'hx-btn-buyback'));
      li.appendChild(a);
      li.appendChild(row);
      wishStar(li, x);
      li.addEventListener('click', (e) => e.stopPropagation());
      ul0().appendChild(li);
      return li;
    } else a.append(pic, t, pr, btn);
    li.appendChild(a);
    // ☆ only on a paint you don't have (not on Owned, Duplicate or pack cards)
    // (also on a Buy Back pack's card: the pack goes on the wishlist)
    if (!x.dupOf && x.where === undefined) wishStar(li, x);
    li.addEventListener('click', (e) => e.stopPropagation()); // not a pledge: keep HangarXPLOR's selecting out of it
    ul0().appendChild(li);
    return li;
  }
  const ul0 = () => document.querySelector('ul.list-items');
  // Open a pledge's window by its name (the ▷ on "Owned" cards): its card's own ▷ if it is on the page or in
  // HangarXPLOR's list; otherwise HangarXPLOR's search is set to its name, which brings up its card
  function openPledge(name, paint) {
    const want = normName(name);
    const all = [...document.querySelectorAll('ul.list-items > li'), ...inventory()];
    const li = all.find((l) => { try { return !l.classList.contains('hx-missing') && normName(nameOf(l)) === want; } catch { return false; } });
    // RSI's own window (with Exchange, Gift ...) only for a card shown on the page: for one only in HangarXPLOR's
    // list it opens just a dark backdrop - also when that card is put in the page first (tried: same backdrop)
    const arrow = li && li.isConnected && li.closest('ul.list-items') && !li.classList.contains('hx-pw-host') && li.querySelector('.js-expand-arrow');
    if (arrow && getComputedStyle(li).display !== 'none') { arrow.click(); return; }
    // otherwise our own window with what is in it
    let items = [];
    if (li) {
      li.querySelectorAll('.items .item').forEach((it) => {
        const t = ((it.querySelector('.title') || {}).textContent || '').replace(/\s+/g, ' ').trim();
        const k = ((it.querySelector('.kind') || {}).textContent || '').trim();
        const im = it.querySelector('.image');
        const m = ((im && im.getAttribute('style')) || '').match(/url\(['"]?([^'")]+)/);
        if (t) items.push({ t, k, img: m ? m[1] : '' });
      });
    }
    if (!items.length) {
      const p = (hangarList || []).find((x) => normName(x.name) === want || normName(x.title || '') === want);
      if (p) items = p.items.map((t) => ({ t, k: (p.ships || []).includes(t) ? 'Ship' : (p.imgs && p.imgs[t]) ? 'Skin' : '', img: (p.imgs || {})[t] || '' }));
    }
    showPledgeWindow(name, items, paint);
  }
  // paint: the paint whose card was clicked - the window then shows that ship's paints in the package first, with
  // a button for all the rest
  function showPledgeWindow(name, items, paint) {
    document.querySelectorAll('.hx-pw').forEach((w) => w.remove());
    const back = document.createElement('div');
    back.className = 'hx-pw';
    const box = document.createElement('div');
    box.className = 'hx-pw-box';
    const x = document.createElement('a');
    x.className = 'hx-pw-x';
    x.textContent = '✕';
    const h = document.createElement('h2');
    h.textContent = name;
    const sub = document.createElement('div');
    sub.className = 'hx-pw-sub';
    sub.textContent = items.length ? `${items.length} items` : 'What is in it could not be read - reload the hangar';
    const grid = document.createElement('div');
    grid.className = 'hx-pw-grid';
    // paints first, then ships, then the rest
    const rank = (k) => (/skin|paint/i.test(k) ? 0 : /ship|vehicle/i.test(k) ? 1 : 2);
    let list = [...items].sort((a, b) => rank(a.k) - rank(b.k) || a.t.localeCompare(b.t));
    const ship = paint && shipOfName(paint);
    const more = document.createElement('a');
    if (ship) {
      // that ship's paints: "Aurora Mk I - …", and the ones named without the dash ("Aurora Electric Blue Livery")
      const sk = normName(ship);
      const first = sk.split(' ')[0];
      const mine = (it) => { const sh = shipOfName(it.t); return sh ? normName(sh) === sk : (rank(it.k) === 0 && normName(it.t).split(' ')[0] === first); };
      const own = list.filter(mine);
      if (own.length && own.length < list.length) {
        sub.textContent = `${own.length} ${ship} paint${own.length > 1 ? 's' : ''} in this package (of ${items.length} items)`;
        grid.classList.add('hx-pw-big');
        // the rest of the package, folded shut
        const rest = list.filter((it) => !mine(it));
        more.className = 'hx-pw-rest';
        more.dataset.n = String(rest.length);
        more.rest = rest;
        list = own;
      }
    }
    const add = (it) => {
      const c = document.createElement('div');
      c.className = 'hx-pw-item';
      const pic = document.createElement('div');
      pic.className = 'hx-pw-pic';
      if (it.img) pic.style.backgroundImage = `url("${it.img.replace(/"/g, '%22')}")`;
      const t = document.createElement('div');
      t.className = 'hx-pw-t';
      t.textContent = it.t;
      const k = document.createElement('div');
      k.className = 'hx-pw-k';
      k.textContent = it.k;
      c.append(pic, t, k);
      if (paint && normName(it.t) === normName(paint)) c.classList.add('hx-pw-this');
      grid.appendChild(c);
    };
    list.forEach(add);
    box.append(x, h, sub, grid);
    if (more.className) {
      const d = document.createElement('details');
      d.className = 'hx-pw-fold';
      const sm = document.createElement('summary');
      sm.textContent = `The rest of the package (${more.rest.length} items)`;
      const g2 = document.createElement('div');
      g2.className = 'hx-pw-grid';
      d.append(sm, g2);
      // filled when opened (122 pictures not loaded for nothing)
      d.addEventListener('toggle', () => { if (d.open && !g2.childElementCount) { const keep = grid; more.rest.forEach((it) => { add(it); g2.appendChild(keep.lastElementChild); }); } });
      box.appendChild(d);
    }
    back.appendChild(box);
    const close = () => { back.remove(); document.removeEventListener('keydown', esc, true); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    back.addEventListener('click', (e) => { if (e.target === back || e.target === x) close(); });
    document.addEventListener('keydown', esc, true);
    document.body.appendChild(back);
  }

  // ----- Colour: the main colour of the card's picture -----
  const COLOURS = [ // [name, css colour], in sort order
    ['Red', '#d33'], ['Orange', '#e8862a'], ['Yellow', '#e6c62e'], ['Green', '#3fae4f'], ['Teal', '#2bb3b0'],
    ['Blue', '#3b6fd8'], ['Purple', '#8a4fd1'], ['Pink', '#d64fa3'], ['White', '#eee'], ['Grey', '#888'],
    ['Black', '#222'], ['Unknown', 'transparent'],
  ];
  const COLOUR_KEY = 'hx-colour7'; // 5: black up to 30 %, white from 50 % brightness (tested on all store paints); 6: colour + grey/black
  let colourCache = {};
  try { colourCache = JSON.parse(localStorage.getItem(COLOUR_KEY) || '{}'); } catch { colourCache = {}; }
  const saveColours = () => { try { localStorage.setItem(COLOUR_KEY, JSON.stringify(colourCache)); } catch { /* full */ } };

  const bgOf = (el) => { const m = (el.style.backgroundImage || '').match(/url\(["']?(.*?)["']?\)/); return m ? m[1] : ''; };
  const pledgeId = (li) => { const i = li.querySelector(':scope > .row input.js-pledge-id'); return i ? i.value : null; };
  const cardImage = (li) => li.querySelector(':scope > .row > .basic-infos [style*="background-image"]');

  function loadBlobUrl(url) {
    if (url.startsWith('blob:')) return Promise.resolve(url);
    const abs = new URL(url, location.href).href;
    if (typeof GM_xmlhttpRequest !== 'function') return Promise.resolve(abs);
    return new Promise((resolve, reject) => GM_xmlhttpRequest({
      url: abs, responseType: 'blob', timeout: 20000,
      onload: (r) => (r.status === 200 && r.response ? resolve(URL.createObjectURL(r.response)) : reject(new Error(r.status))),
      onerror: reject, ontimeout: reject,
    }));
  }

  // The main colour of the SHIP, not of the whole picture: colours that fill the edges of the picture
  // (space, clouds, hangar) count as background and are left out, and the middle counts the most.
  // Strong colours win when they make up a fair part of the ship; otherwise White, Grey or Black.
  function classifyPixels(d, W, H) {
    const Q = 16, L = 256 / Q;
    const px = [];
    for (let i = 0, k = 0; i < d.length; i += 4, k++) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b), v = max, s = max ? (max - min) / max : 0;
      let cls;
      // dark pixels need more colour to count: the blue light of a hangar on a black ship is not a blue paint
      // bright and only a little tinted is white paint in coloured light (a white ship under a blue hangar light)
      const whiteish = v > 0.6 && s < 0.38;
      if (!whiteish && s >= 0.3 + Math.max(0, 0.45 - v) && v >= 0.22) {
        let h;
        if (max === r) h = ((g - b) / (max - min)) % 6;
        else if (max === g) h = (b - r) / (max - min) + 2;
        else h = (r - g) / (max - min) + 4;
        h = (h * 60 + 360) % 360;
        cls = h < 15 || h >= 345 ? 0 : h < 40 ? 1 : h < 66 ? 2 : h < 160 ? 3 : h < 195 ? 4 : h < 240 ? 5 : h < 290 ? 6 : 7;
      } else cls = v < 0.3 ? 10 : (v > 0.5 && s < 0.25) || whiteish ? 8 : 9; // Black (also dark paint in hangar light), White (also in shade), Grey
      const bin = (Math.floor(d[i] / L) * Q + Math.floor(d[i + 1] / L)) * Q + Math.floor(d[i + 2] / L);
      px.push({ x: k % W, y: (k / W) | 0, cls, s, bin });
    }
    const B = Math.max(2, Math.round(H * 0.1));
    const edge = new Map();
    let nEdge = 0;
    px.forEach((p) => {
      if (p.x < B || p.y < B || p.x >= W - B || p.y >= H - B) { edge.set(p.bin, (edge.get(p.bin) || 0) + 1); nEdge++; }
    });
    const bg = new Set();
    edge.forEach((c, bin) => { if (c >= nEdge * 0.01) bg.add(bin); });
    const sx = W * 0.32, sy = H * 0.38;
    const tally = (skipBg) => {
      const w = new Array(11).fill(0);
      let used = 0, all = 0;
      px.forEach((p) => {
        const c = Math.exp(-(((p.x - W / 2) ** 2) / (2 * sx * sx) + ((p.y - H / 2) ** 2) / (2 * sy * sy)));
        all += c;
        if (skipBg && bg.has(p.bin)) return;
        w[p.cls] += c * (p.cls < 8 ? 0.6 + p.s : 1);
        used += c;
      });
      return { w, part: used / all };
    };
    let t = tally(true);
    if (t.part < 0.08) t = tally(false); // the ship has the same colours as its background: judge the middle
    const total = t.w.reduce((a, b) => a + b, 0) || 1;
    const chroma = t.w.slice(0, 8).reduce((a, b) => a + b, 0);
    const pick = (from, to) => { let bi = from; for (let i = from; i < to; i++) if (t.w[i] > t.w[bi]) bi = i; return bi; };
    if (chroma / total <= 0.2) return COLOURS[pick(8, 11)][0];
    // Two strong colours of about the same amount: a mix, like "Blue + Purple"
    const a = pick(0, 8);
    let b = -1;
    for (let i = 0; i < 8; i++) if (i !== a && (b < 0 || t.w[i] > t.w[b])) b = i;
    if (b >= 0 && t.w[b] >= t.w[a] * 0.6) return `${COLOURS[Math.min(a, b)][0]} + ${COLOURS[Math.max(a, b)][0]}`;
    // A colour on a mostly grey or black (or white) ship - red stripes on a dark Scorpius: "Red + Grey" or
    // "Red + Black", whichever the dark parts read as in that picture's light
    const n = pick(8, 11);
    if (t.w[n] >= t.w[a]) return `${COLOURS[a][0]} + ${COLOURS[n][0]}`;
    return COLOURS[a][0];
  }

  function colourOfImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const W = 64, H = 36;
          const c = document.createElement('canvas'); c.width = W; c.height = H;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, W, H);
          resolve(classifyPixels(ctx.getImageData(0, 0, W, H).data, W, H));
        } catch { resolve('Unknown'); }
      };
      img.onerror = () => resolve('Unknown');
      img.src = src;
    });
  }

  // Pictures the measuring gets wrong, by set name (gold often reads as the hangar's blue light)
  const COLOUR_FIX = [
    [/^(2955 best in show|best in show 2955)$/i, 'Orange'], // (the set is called "Best in Show 2955")
    [/^(2953 best in show|best in show 2953)$/i, 'Teal + Purple'], // violet with teal: the violet reads as blue
    [/^lovestruck$/i, 'Pink'], // the red is the hangar's lights, not the paint
    [/^atls - foundation festival paint$/i, 'Teal + White'], // one paint (other Foundation Festival paints differ)
    [/^cutter - pyrite paint$/i, 'Black'], // dark paint in hangar light reads as grey
    [/^(gear - )?elysium - patch bundle$/i, 'Blue + Yellow'], // the ship in the picture, not the dusty ground
    [/^f8c? lightning - nightweaver paint$/i, 'Black + Green'], // muted camo green reads as grey
    [/^hy.n - chui.{1,2} paint$/i, 'Purple'], // pale lavender reads as grey
    [/\bkraken\b(?!.*\b(paint|livery|skin)\b)/i, 'Black'], // a black ship in front of fire (the fire read as orange)
  ];
  // Your own choice for a card (the small dot on each card in "Sort by colour")
  const USER_COLOUR_KEY = 'hx-colour-user';
  let userColour = {};
  try { userColour = JSON.parse(localStorage.getItem(USER_COLOUR_KEY) || '{}'); } catch { userColour = {}; }
  // Store paints the picture measuring gets wrong, each checked by eye (2026-11-25): mostly dark paint lit by the
  // hangar (reads as grey), olive and tan (too muted to count as a colour)
  const KNOWN_COLOURS = new Map([["Stinger - Insularis Paint", "Black"], ["890 Jump - 3 Paint Pack", "Black"], ["Keystone Paint Collection", "White"], ["Caterpillar - 2949 Best in Show Paint", "Black"], ["Hammerhead - 2949 Best in Show Paint", "Black"], ["Avenger - Shroud Paint", "Orange"], ["Eclipse - Knockout Paint", "Green"], ["Gladius - Timberline Paint", "Green"], ["Retaliator - Calico Paint", "Orange"], ["Retaliator - Underbrush Paint", "Green"], ["Sabre - Beyond Paint", "Blue"], ["Sabre - Landslide Paint", "Orange"], ["Sabre - Tribunal Paint", "Green"], ["Sabre - Windbreak Paint", "Orange"], ["Vanguard - Frostbite Paint", "White"], ["Vanguard - Timberline Paint", "Green"], ["Asgard - Sand Sea Paint", "Orange"], ["Asgard - Savannah Paint", "Green"], ["Centurion - Ice Storm Paint", "Black"], ["Hawk - Timberline Paint", "Green"], ["F7A Hornet Mk II - Simoom Paint", "Orange"], ["Hurricane - Waylay Paint", "Black"], ["Liberator - Brigade Paint", "Green"], ["Liberator - Last Light Paint", "Black"], ["Paladin - Galahad Paint", "White"], ["Spartan - Ranger Paint", "Green"], ["Spartan - Sidewinder Paint", "Black"], ["Khartu-al - Polar Paint", "White"], ["ATLS - Keystone Paint", "White"], ["RAFT - Keystone Paint", "White"], ["SRV - Overcast Paint", "White"], ["Ares - Outrider Paint", "Green"], ["Hercules - Argent Paint", "Grey"], ["Hercules - Draco Paint", "Green"], ["Hercules - Sylvan Paint", "Green"], ["Hercules - Timberline Paint", "Green"], ["Cutter - Noble Paint", "Grey"], ["Golem - Faultline Paint", "Black"], ["Vulture - Carbonide Paint", "White"], ["Ironclad - Sediment Paint", "Orange"], ["Ironclad - Wind Chill Paint", "Orange"], ["Prowler - Hamada Paint", "Grey"], ["MXC - Timberwolf Camo Paint", "Orange"], ["UTV - Resistor Camo Paint", "Grey"], ["Stingray - Protocol Paint", "Grey"], ["Fury - Templar Paint", "White"], ["Guardian - Stormburst Paint", "Grey"], ["Hull B - Dusk Paint", "Black"], ["Prospector - Nebula Paint", "Black"], ["Prospector - Polar Paint", "White"], ["Starlancer - Bonfire Paint", "Grey"], ["Starlancer - Tellus Paint", "Green"], ["Starlite - Bonfire Paint", "Black"], ["M50 - Polar Paint", "White"], ["Apollo - Delphi Paint", "Grey"], ["Apollo - Frontline Paint", "Grey"], ["Constellation Mk V - Blackthorn Paint", "Purple"], ["Constellation Mk V - Convergence Paint", "Blue"], ["Galaxy - Bravura Paint", "Grey"], ["Railen - Ch.iing Paint", "White"], ["Perseus - Aftermath Paint", "Green"], ["Perseus - Mariner Camo Paint", "Blue"], ["Perseus - Repute Paint", "Grey"], ["Perseus - Shoreline Camo Paint", "Orange"], ["Scorpius - Blight Paint", "Green"]]);
  // A colour in the paint's own name ("Freelancer - Black Paint", "Ghoulish Green") says more than the picture.
  // Only the paint part counts: "Cutlass Black - Stinger Paint" is the ship Cutlass Black.
  const NAME_COLOURS = [
    [/\b(red|crimson|scarlet|ruby)\b/i, 'Red'], [/\b(orange|amber|copper|bronze)\b/i, 'Orange'],
    [/\b(yellow|gold|golden)\b/i, 'Yellow'], [/\b(green|emerald|jade|olive|lime)\b/i, 'Green'],
    [/\b(teal|turquoise|cyan|aqua)\b/i, 'Teal'], [/\b(blue|azure|cobalt|navy|sapphire)\b/i, 'Blue'],
    [/\b(purple|violet|amethyst|lavender)\b/i, 'Purple'], [/\b(pink|magenta|rose)\b/i, 'Pink'],
    [/\b(white|ivory|pearl)\b/i, 'White'], [/\b(grey|gray|charcoal|graphite)\b/i, 'Grey'],
    [/\b(black|obsidian|onyx|coal\w*)\b/i, 'Black'],
  ];
  function nameColour(li) {
    const parts = nameOf(li).split(/\s+[-–]\s+/);
    if (parts.length < 2) return null;
    const paint = parts[parts.length - 1];
    if (!/\b(paint|livery|skin)s?\b/i.test(paint)) return null;
    const hits = [];
    NAME_COLOURS.forEach(([re, c]) => { if (re.test(paint) && !hits.includes(c)) hits.push(c); });
    if (!hits.length || hits.length > 2) return null;
    const rank = (c) => COLOURS.findIndex(([n]) => n === c);
    return hits.sort((a, b) => rank(a) - rank(b)).join(' + ');
  }
  // what you or the add-on decided, before the picture is measured
  function fixedColour(li) {
    const id = pledgeId(li);
    if (id && userColour[id]) return userColour[id];
    const set = setOf(li);
    const name = nameOf(li);
    const fix = COLOUR_FIX.find(([re]) => (set && re.test(set)) || re.test(name)); // a set, or one paint by its name
    if (fix) return fix[1];
    if (!knownColours) knownColours = new Map([...KNOWN_COLOURS].map(([n, c]) => [plain(n), c]));
    return knownColours.get(plain(name)) || nameColour(li);
  }
  let knownColours = null;
  function colourFor(li) {
    const id = pledgeId(li);
    const c = fixedColour(li) || (id ? colourCache[id] : null);
    // 2950 Best in Show: white with thin gold lines (too thin to measure); only the white ones (not every
    // 2950 BIS pledge is in that paint)
    if (c && /^white$|^white \+|\+ white$/i.test(c) && !(id && userColour[id]) && /^best in show 2950$/i.test(setOf(li) || '')) return 'Yellow + White';
    return c;
  }
  const cssOf = (name) => (COLOURS.find(([c]) => c === name) || [, 'transparent'])[1];
  const dotOf = (key) => {
    const [a, b] = key.split(' + ');
    return b ? `linear-gradient(90deg, ${cssOf(a)} 50%, ${cssOf(b)} 50%)` : cssOf(a);
  };
  const colourRank = (key) => {
    const idx = (n) => { const i = COLOURS.findIndex(([c]) => c === n); return i < 0 ? 99 : i; };
    const [a, b] = key.split(' + ');
    return idx(a) * 100 + (b ? 1 + idx(b) : 0); // each colour, then its mixes
  };
  // The small dot on a card: click it to pick the colour yourself
  function colourPicker(li, current) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hx-col-pick';
    btn.title = `Colour: ${current}${userColour[pledgeId(li)] ? ' (your choice)' : ''} - click to change`;
    btn.style.background = dotOf(current);
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      document.querySelectorAll('.hx-col-menu').forEach((m) => m.remove());
      const menu = document.createElement('div');
      menu.className = 'hx-col-menu';
      // first the colour, then (optional) a second one: "Red", or "Red + Grey"
      const save = (value) => {
        const id = pledgeId(li);
        if (value) userColour[id] = value; else delete userColour[id];
        try { localStorage.setItem(USER_COLOUR_KEY, JSON.stringify(userColour)); } catch { /* ignore */ }
        menu.remove();
        apply();
      };
      const item = (label, dot, onClick) => {
        const it = document.createElement('div');
        it.className = 'hx-col-item';
        if (dot) { const d = document.createElement('span'); d.className = 'hx-colour-dot'; d.style.background = dot; it.appendChild(d); }
        it.appendChild(document.createTextNode(label));
        it.addEventListener('click', (ev) => { ev.stopPropagation(); onClick(); });
        menu.appendChild(it);
      };
      const named = COLOURS.filter(([c]) => c !== 'Unknown').map(([c]) => c);
      const first = () => {
        menu.textContent = '';
        item('Automatic', null, () => save(null));
        named.forEach((c) => item(c, cssOf(c), () => second(c)));
      };
      const second = (c) => {
        menu.textContent = '';
        const head = document.createElement('div');
        head.className = 'hx-col-head';
        head.textContent = `${c} and …`;
        menu.appendChild(head);
        item(`Only ${c}`, cssOf(c), () => save(c));
        named.filter((x) => x !== c).forEach((x) => {
          const key = colourRank(c) < colourRank(x) ? `${c} + ${x}` : `${x} + ${c}`;
          item(`+ ${x}`, dotOf(key), () => save(key));
        });
        item('← Back', null, first);
      };
      first();
      btn.after(menu);
      setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }), 0);
    });
    li.appendChild(btn);
  }

  let colouring = false;
  async function measureColours(lis) {
    if (colouring) return;
    colouring = true;
    let measured = 0;
    try {
      for (const li of lis) {
        const id = pledgeId(li);
        if (!id || colourCache[id]) continue;
        // A pledge with a ship: the ship's own picture in the pledge (in a hangar, plain light) rather than the
        // card's artwork, where laser fire, explosions and a purple sky count as the ship's colour
        const shipPic = setOf(li) ? null : [...li.querySelectorAll(':scope > .row .items .item')]
          .filter((it) => /^(ship|vehicle)s?$/i.test(((it.querySelector('.kind') || {}).textContent || '').trim()))
          .map((it) => it.querySelector('[style*="background-image"]')).find((x) => x && bgOf(x));
        const el = shipPic || cardImage(li);
        const url = el && bgOf(el); // the cached high-res copy (blob:) when the image script has loaded it
        if (!url) continue;
        let src;
        try { src = await loadBlobUrl(url); } catch { colourCache[id] = 'Unknown'; measured++; continue; }
        colourCache[id] = await colourOfImage(src);
        measured++;
        if (src !== url) URL.revokeObjectURL(src);
      }
      saveColours();
    } finally { colouring = false; }
    // only when something changed: cards without a picture yet would otherwise loop (apply -> measure -> apply)
    if (measured && (mode() === 'colour' || mode() === 'sets-only' || mode() === 'ships')) apply();
  }

  // ----- Chairman's Club: the items in the Concierge page's "Exclusive Store" -----
  // Only Concierge members (from $1,000 spent) can open that page; RSI decides, so no access = no list.
  // Read at most once an hour, shared with the store script.
  const CC_KEY = 'hx-concierge2';
  const CC_AGE = 60 * 60 * 1000;
  const pageFetch = (typeof content !== 'undefined' && content && content.fetch) ? content.fetch.bind(content) : fetch.bind(window);
  const plain = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  let ccNames = null; // normalised names, or null while loading
  let ccLoading = false;
  async function loadConcierge() {
    if (ccLoading) return;
    ccLoading = true;
    let c = null;
    try { c = JSON.parse(localStorage.getItem(CC_KEY) || 'null'); } catch { /* ignore */ }
    if (!c || Date.now() - c.t >= (c.access ? CC_AGE : 5 * 60 * 1000)) {
      try {
        const r = await pageFetch(location.origin + '/en/account/concierge', { credentials: 'include' });
        const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
        const sec = doc.querySelector('#c-section--store');
        const items = sec ? [...sec.querySelectorAll('.product-item')].map((p) => {
          const a = p.querySelector('a[href]');
          const t = p.querySelector('.info .title');
          const span = t && t.querySelector('span');
          const price = p.querySelector('.final-price');
          const img = p.querySelector('img');
          const cart = p.querySelector('[data-sku]');
          return {
            name: t ? t.textContent.replace(span ? span.textContent : '', '').replace(/\s+/g, ' ').trim() : '',
            cat: span ? span.textContent.replace(/^\s*[-–]\s*/, '').trim() : '',
            url: a ? new URL(a.getAttribute('href'), location.origin).pathname : '',
            img: img ? new URL(img.getAttribute('src'), location.origin).href : '',
            cents: price ? +price.dataset.value || 0 : 0, sku: cart ? cart.dataset.sku : '',
          };
        }).filter((x) => x.name && x.url) : [];
        c = { t: Date.now(), access: !!sec, items };
        try { localStorage.setItem(CC_KEY, JSON.stringify(c)); } catch { /* ignore */ }
      } catch (e) {
        console.warn('[hx-sort] could not read the Concierge store', e);
        c = c || { t: 0, access: false, items: [] };
      }
    }
    // Every Chairman's item ever seen on the Concierge page is remembered: the page only lists what is on sale
    // now, and older Chairman's paints in your hangar should still be marked
    let seen = [];
    try { seen = JSON.parse(localStorage.getItem(CC_SEEN_KEY) || '[]'); } catch { /* ignore */ }
    const all = new Set(seen);
    if (c.access) c.items.forEach((x) => all.add(x.name.replace(/\s+/g, ' ').trim()));
    if (all.size !== seen.length) try { localStorage.setItem(CC_SEEN_KEY, JSON.stringify([...all])); } catch { /* full */ }
    ccRaw = [...all];
    ccNames = new Set(ccRaw.map(plain));
    ccLoading = false;
    apply();
  }
  // Chairman's Club paints sold before (the Concierge page only lists what is on sale now). Gathered 2026-11-25 from
  // the Star Citizen wiki (fandom) and resellers' "Chairman's Club" / "Concierge exclusive" listings; names only.
  const KNOWN_CC = [ "400i - Penumbra Paint", "Apollo - Olympian Paint", "Arrastra - Nocturne Paint", "Asgard - Valhalla Paint", "ATLS - Monsoon Paint", "ATLS - Thunderhead Paint", "Aurora Mk II - Cloudbuster Paint", "Basher - Corroded Paint", "C8 Pisces - Code Blue Paint", "Centurion - Beachhead Paint", "Clipper - Cerulean Paint", "Constellation Mk V - Magnitude Paint", "CSV - Granite Paint", "Cutter - Cliffhanger Paint", "Cutter - Groundswell Paint", "Cutter - Nightfall Paint", "Expanse - Stardust Paint", "F7 Hornet Mk II - Ironscale Paint", "F7 Hornet Mk II - Shikari Paint", "F8C Lightning - Shock Wave Paint", "Fortune - Sunspot Paint", "Fury - Black Star Paint", "Fury - Leatherback Paint", "Galaxy - Magnitude Paint", "Galaxy - Protector Paint", "Golem - Flashpoint Paint", "Golem - Sunstruck Paint", "Guardian - Harlequin Paint", "Guardian - Sovereign Paint", "Hermes - Tripline Paint", "Hull B - First Light Paint", "Hyun - Hyaotan Paint", "Intrepid - Oblivion Paint", "Ironclad - Aquamarine Paint", "Ironclad - Dauntless Paint", "Liberator - Valhalla Paint", "Lynx - Moonrise Paint", "M80 - Blaze Paint", "Marauder - Aquamarine Paint", "Meteor - Disco Paint", "MOTH - Dolomite Paint", "MPUV - Firebrand Paint", "MTC - Moonstone Paint", "MXC - Moonstone Paint", "MXC - Icefront Camo Paint", "Mule - Smokestack Paint", "Odyssey - Windrider Paint", "Paladin - Shadowfall Paint", "Paladin - Solaris Paint", "Perseus - Hieron Paint", "Perseus - Thundercloud Paint", "Pitbull - Aquamarine Paint", "Polaris - Quasar Paint", "Prowler - Silverado Paint", "Pulse - Dominion Paint", "Railen - Hyaotan Paint", "Railen - Uamchuai Paint", "Sabre - Ashcloud Paint", "Sabre - Blue Steel Paint", "Sabre - Starlight Paint", "Salvation - Eureka Paint", "San'tok.yai - Tuiping Paint", "Scorpius - Stinger Paint", "Scorpius - Tiburon Paint", "Shiv - Earthquake Paint", "Skylark - Magnitude Paint", "Spirit - Crimson Paint", "Spirit - Intrepid Paint", "Spirit - Olympia Paint", "Starlancer - Mojave Paint", "Starlancer - Pacific Paint", "Starlite - Mojave Paint", "Starlite - Vermillion Paint", "Stinger - Deathstalker Paint", "Stingray - Marina Paint", "Storm - Summit Paint", "STV - Blue Steel Paint", "Syulen - Tao'moa Paint", "Terrapin - Felicity Paint", "Tiburon - Vermillion Paint", "Tyilui - Uamchuai Paint", "Ursa - Moonrise Paint", "Ursa - Respite Paint", "UTV - Wilderness Camo Paint", "Wolf - Nighttide Camo Paint", "Wolf - Riftwalker Paint", "Zeus Mk II - Solstice Paint" ];
  const CC_ON_KEY = 'hx-sort-cc';
  const CC_SEEN_KEY = 'hx-cc-seen2'; // the names as written
  let ccRaw = [];
  // A Chairman's paint is recognised by its paint name plus one word of the ship's name, so "Paints - Guardian MX -
  // Sovereign Paint" and "F7C Hornet Mk II - Shikari Paint" are found too (names: Concierge page + KNOWN_CC)
  let ccIndex = null;
  let ccIndexFor = {}; // never equal to ccNames at first, so the index is always built (also before the Concierge page is read)
  const splitPaint = (name) => {
    let parts = (name || '').replace(/[’‘]/g, "'").split(/\s+[-–]\s+/);
    if (parts.length > 1 && KIND.test(parts[0].trim())) parts = parts.slice(1);
    if (parts.length < 2) return null;
    return { paint: plain(parts[parts.length - 1]).replace(/\s+(paint|livery|skin)$/, ''), ship: new Set(plain(parts.slice(0, -1).join(' ')).split(' ')) };
  };
  const isCCName = (name) => {
    if (ccIndexFor !== ccNames) {
      ccIndexFor = ccNames;
      ccIndex = new Map();
      [...KNOWN_CC, ...ccRaw].forEach((n) => {
        const x = splitPaint(n);
        if (!x) return;
        if (!ccIndex.has(x.paint)) ccIndex.set(x.paint, []);
        ccIndex.get(x.paint).push(x.ship);
      });
    }
    const me = splitPaint(name);
    if (me) {
      const ships = ccIndex.get(me.paint);
      if (ships && ships.some((sh) => [...sh].some((w) => me.ship.has(w)))) return true;
    }
    return !!(ccNames && (ccNames.has(plain(name)) || (me && ccNames.has(plain((name || '').replace(/^[^-–]+\s[-–]\s/, ''))))));
  };
  function ccBadge() {
    const b = document.createElement('div');
    b.className = 'hx-cc-badge';
    b.title = "Chairman's Club";
    // the logo is set in the style sheet (a CSS variable set from here didn't show in Firefox)
    return b;
  }
  // The logo on the pledge's picture when the pledge is a Chairman's Club item, or (a pack of paints and such, no
  // ship) has one in it. A ship pledge with a Chairman's paint in it ("Pulse LX plus Dominion Paint" upgraded to a
  // Meteor) keeps a plain picture: only the paint gets the logo, inside the pledge window.
  const itemTitle = (it) => ((it.querySelector('.title') || it).textContent || '').replace(/\s+/g, ' ').trim();
  const ccCards = new WeakSet(); // the cards that got the logo ("Chairman's first" puts these first)
  function markCC(lis) {
    lis.forEach((li) => {
      ccCards.delete(li);
      const row = li.querySelector(':scope > .row');
      if (!row) return;
      const items = [...row.querySelectorAll('.items .item')];
      // each Chairman's item in the pledge window gets the logo on its own picture
      items.forEach((it) => {
        const pic = it.querySelector('.item-image-wrapper, .image');
        if (!pic) return;
        const had = pic.querySelector(':scope > .hx-cc-badge');
        if (!isCCName(itemTitle(it))) { if (had) had.remove(); return; }
        pic.querySelectorAll(':scope > .hx-cc-badge').forEach((b, i) => { if (i) b.remove(); });
        if (had) return;
        pic.classList.add('hx-cc-host');
        pic.appendChild(ccBadge());
      });
      const hasShip = items.some((it) => /^(ship|vehicle)s?$/i.test(((it.querySelector('.kind') || {}).textContent || '').trim()));
      const h3 = row.querySelector('.title-col h3');
      const on = hasShip
        ? isCCName((h3 && h3.textContent || '').replace(/\s+/g, ' ').trim()) // the name it has now (not the one it was bought as)
        : isCC(li) || items.some((it) => isCCName(itemTitle(it)));
      const host = [...row.querySelectorAll('.item-image-wrapper, .basic-infos .image')].find((h) => !h.closest('.items'));
      // one logo per card: any other of ours on the pledge's own pictures goes
      row.querySelectorAll('.hx-cc-badge').forEach((b) => { if (!b.closest('.items') && b.parentElement !== host) b.remove(); });
      host && host.querySelectorAll(':scope > .hx-cc-badge').forEach((b, i) => { if (i) b.remove(); });
      const had = host && host.querySelector(':scope > .hx-cc-badge');
      if (!on || !host) { if (had) had.remove(); return; }
      ccCards.add(li);
      if (had) return;
      host.classList.add('hx-cc-host');
      host.appendChild(ccBadge());
    });
  }
  const ccOn = () => localStorage.getItem(CC_ON_KEY) === '1';
  function isCC(li) {
    const hidden = li.querySelector(':scope > .row input.js-pledge-name');
    const h3 = li.querySelector(':scope > .row .title-col h3');
    return isCCName((hidden && hidden.value) || (h3 && h3.textContent) || '');
  }

  // ----- Ordering the cards (CSS order on HangarXPLOR's list, so its own filters and sorting stay as they are) -----
  function clear(ul) {
    ul.querySelectorAll(':scope > li.hx-set-head, :scope > li.hx-missing, .hx-col-pick, .hx-col-menu, .hx-dup-badge, .hx-also-in').forEach((h) => h.remove());
    ul.querySelectorAll(':scope > li').forEach((li) => { li.style.order = ''; li.classList.remove('hx-sort-hide', 'hx-sort-fold', 'hx-sort-dup'); });
    // (the set's data stays while its window is open: it is set again on the same card right after this)
    ul.querySelectorAll(':scope > li[data-hx-parts]').forEach((li) => { if (!li.querySelector(':scope > .row.active')) { delete li.dataset.hxParts; delete li.dataset.hxSetLabel; } });
  }

  const distinct = (list) => new Set(list.map((li) => normName(nameOf(li)))).size;

  // The same pledge several times (3 x the same paint): one card with "x3" on it. Click the badge to see them all.
  const unstacked = new Set();
  // "Show all duplicates" (off by default): every copy gets its own card, so each one can be picked on its own (to melt one)
  const DUPS_KEY = 'hx-sort-show-dups';
  // "Show Luminalia" (off by default): Luminalia gifts and items are hidden in every view but "Luminalia by year"
  const LUMI_KEY = 'hx-sort-show-lumi';
  const showLumi = () => localStorage.getItem(LUMI_KEY) === '1';
  const LUMI = /\blum[ie]n?alia\b/i;
  const lumiTitles = (li) => [...(li.querySelector(':scope > .row') || li).querySelectorAll('.items .item .title')].map((t) => t.textContent.replace(/\s+/g, ' ').trim());
  const isLumi = (li) => LUMI.test(nameOf(li) || '') || lumiTitles(li).some((t) => LUMI.test(t));
  // In-game events a pledge comes from (by its name, or the names of the items in it)
  const EVENTS = [
    ['Luminalia', LUMI],
    ['CitizenCon', /\bcitizen\s*con\b/i],
    ['Invictus Launch Week', /\binvictus\b/i],
    ['IAE / Best in Show', /\biae\b|intergalactic aerospace|best in show|\bbis\b/i],
    ['Red Festival', /red festival|lunar new year/i],
    ['Coramor', /\bcoramor\b/i],
    ['Stella Fortuna', /stella fortuna/i],
    ['Day of the Vara', /day of the vara/i],
    ['Foundation Festival', /foundation festival/i],
    ['Alien Week', /alien week/i],
    ['Pirate Week', /pirate (?:week|swarm)/i],
    ['Ship Showdown', /ship showdown/i],
    ['Fleet Week', /fleet week/i],
    ['Free Fly', /free[\s-]*fly/i],
    ['XenoThreat', /xeno\s*threat/i],
    ['Siege of Orison', /siege of orison/i],
    ['Anniversary', /\banniversary\b/i],
  ];
  // Twitch Drops (rewards for watching Star Citizen streams; their names don't say so). From the Star Citizen wiki's
  // "Twitch drops" page; each with the words that find it in a pledge's or item's name.
  // (pictures: the campaigns' pictures on the wiki, where there is one)
  const WIKI_MEDIA = 'https://media.starcitizen.tools';
  const FF_PIC = `${WIKI_MEDIA}/thumb/8/8b/Foundation_Festival_Twitch_Drops.png/1280px-Foundation_Festival_Twitch_Drops.png.webp`;
  const TWITCH_DROPS = [
    ['Welcome to Nyx', 'Nov 2025', [["Geist 'Epoque' Armor Set", /geist.*epoque|epoque.*geist|aztalan.*epoque|csp-68l.*epoque/i, `${WIKI_MEDIA}/2/2b/Geist_Epoque_cropped.png`]]],
    ['DefenseCon 2956', 'May 2026', [["Tailwind 'Murray Cup' Set", /tailwind.*murray\s*cup|murray\s*cup.*tailwind/i, `${WIKI_MEDIA}/thumb/6/63/DefenseCon_2026_Twitch_Drops.webp/1280px-DefenseCon_2026_Twitch_Drops.webp`]]],
    ['Foundation Festival 2026', 'Jul 2026', [['ATLS - Foundation Festival Paint', /atls.*foundation\s*festival/i, FF_PIC], ['Banu Lockbox Replica', /banu\s*lockbox\s*replica/i, FF_PIC]]],
    ['RSI Discovery', 'Oct 2026', [['Phoenix Insignia Display', /phoenix\s*insignia\s*display/i]]],
    ['IAE 2956', 'Nov 2026', [['Venture Undersuit Black/Grey', /venture\s*undersuit\s*black\s*\/?\s*gr[ae]y/i], ['Venture Black Armor Set', /venture\s*black\s*armou?r/i], ['MacFlex Backpack Orange', /macflex\s*backpack\s*orange/i]]],
  ];
  const TWITCH_RE = TWITCH_DROPS.flatMap(([, , items]) => items.map(([, re]) => re));
  // Twitch drops are free: a pledge with a melt value is a store pack with the same items ("Epoque Geist - Bundle", $25)
  const meltCents = (li) => {
    const m = ((li.querySelector(':scope > .row') || li).textContent || '').match(/melt\s*value:?\s*\$\s*([\d,]+(?:\.\d+)?)/i);
    return m ? Math.round(parseFloat(m[1].replace(/,/g, '')) * 100) : 0;
  };
  const isDrop = (li) => !meltCents(li) && [nameOf(li) || '', ...lumiTitles(li)].some((t) => TWITCH_RE.some((re) => re.test(t)));
  const eventOf = (li) => {
    const texts = [nameOf(li) || '', ...lumiTitles(li)];
    if (isDrop(li)) return 'Twitch drops';
    const hit = EVENTS.find(([, re]) => texts.some((t) => re.test(t)));
    return hit ? hit[0] : null;
  };
  // Luminalia's daily gift calendars (RSI's posts and the wiki): days per year. Gifts are pledges called
  // "Luminalia 2955 Day 4"; a year whose gifts you have under that name gets a card for each day you don't have.
  // 2950 isn't here: its six days were mostly not hangar items (a badge, wallpapers, a Jump Point; Pico was one).
  const LUMI_DAYS = { 2951: 12, 2952: 12, 2953: 12, 2954: 11, 2955: 13 };
  // "Items I don't have" under Events (off by default): the Twitch drops and Luminalia gifts you didn't get
  const EV_MISS_KEY = 'hx-events-missing';
  const showEvMissing = () => localStorage.getItem(EV_MISS_KEY) === '1';
  const showDups = () => localStorage.getItem(DUPS_KEY) === '1';
  let dupExtras = new WeakSet();
  function stackSame(list) {
    dupExtras = new WeakSet();
    if (showDups()) return list;
    const byName = new Map();
    // The same pledge: same name AND the same title and contents now. Pledges bought as the same pack and then
    // upgraded to other ships keep their old name ("HoverQuad") but are not copies of each other.
    const dupKey = (li) => {
      const row = li.querySelector(':scope > .row') || li;
      const h3 = row.querySelector('.title-col h3');
      const items = [...row.querySelectorAll('.items .item .title')].map((t) => normName(t.textContent)).sort().join(',');
      const title = (h3 ? h3.textContent : '').replace(/[([]#?\d{5,}[)\]]/g, ' '); // not HangarXPLOR's pledge number
      // the melt value too: four pledges once bought as the same thing and upgraded along different paths can end
      // up with the same name and contents, but they aren't the same pledge bought four times
      const melt = ((row.textContent || '').match(/melt\s*value\s*:?\s*\$?\s*([\d,]+(?:\.\d+)?)/i) || [])[1] || '';
      return `${normName(nameOf(li))}|${normName(title)}|${items}|${melt}`;
    };
    list.forEach((li) => {
      if (!normName(nameOf(li))) return;
      const k = dupKey(li);
      if (!byName.has(k)) byName.set(k, []);
      byName.get(k).push(li);
    });
    byName.forEach((same, k) => {
      if (same.length < 2) return;
      const open = unstacked.has(k);
      same.slice(1).forEach((li) => dupExtras.add(li)); // not a piece of an armour set on their own
      if (!open) same.slice(1).forEach((li) => li.classList.add('hx-sort-dup'));
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hx-dup-badge';
      b.textContent = open ? `${same.length} shown` : `x${same.length}`;
      b.title = open ? 'Stack them into one card again' : `You have ${same.length} of these - click to show them all`;
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (unstacked.has(k)) unstacked.delete(k); else unstacked.add(k);
        apply();
      });
      same[0].appendChild(b);
    });
    return stackParts(list);
  }

  // Armour bought piece by piece ("RSI Venture Pathfinder Leg Armor", "… Torso Armor", "… Arms Armor"): one card for the
  // set with "3-part set" on it; click it to see the pieces. "Show all duplicates" shows every piece too.
  const PART = /^(.*?\S)\s+(?:helmet|helm|torso|core|chest|arms?|legs?|backpack|undersuit)(?:\s+armou?r)?$/i;
  function stackParts(list) {
    const bySet = new Map();
    list.forEach((li) => {
      if (li.classList.contains('hx-sort-dup') || dupExtras.has(li)) return;
      const m = nameOf(li).replace(/[‘’']/g, '').split(/\s+[-–]\s+/).pop().match(PART); // "Subscribers Exclusive - RSI Venture Voyager Helmet"
      if (!m || !/\S\s+\S/.test(m[1])) return; // at least a maker and a name ("RSI Venture Pathfinder")
      const k = 'part:' + normName(m[1]);
      if (!bySet.has(k)) bySet.set(k, [m[1], []]);
      bySet.get(k)[1].push(li);
    });
    bySet.forEach(([label, pieces], k) => {
      if (distinct(pieces) < 2) return;
      const open = unstacked.has(k);
      if (!open) pieces.slice(1).forEach((li) => li.classList.add('hx-sort-dup'));
      // the pledge window of the set's card shows every piece (the expand script reads these)
      if (!open) {
        const ids = pieces.slice(1).map(pledgeId).filter(Boolean).join(',');
        if (pieces[0].dataset.hxParts !== ids) pieces[0].dataset.hxParts = ids;
        if (pieces[0].dataset.hxSetLabel !== label) pieces[0].dataset.hxSetLabel = label;
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hx-dup-badge hx-part-badge';
      b.textContent = open ? `${pieces.length} pieces shown` : `${pieces.length}-part set`;
      b.title = open ? 'Put the pieces together into one card again'
        : `${label}: ${pieces.map((li) => nameOf(li).replace(/[‘’']/g, '').split(/\s+[-–]\s+/).pop().replace(label, '').trim()).join(', ')} - click to show them one by one`;
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (unstacked.has(k)) unstacked.delete(k); else unstacked.add(k);
        apply();
      });
      pieces[0].appendChild(b);
    });
    return list;
  }

  // Groups can be folded away (click the heading); remembered per sort mode and group
  const FOLD_KEY = 'hx-sort-folded';
  const folded = () => { try { return new Set(JSON.parse(localStorage.getItem(FOLD_KEY) || '[]')); } catch { return new Set(); } };
  function heading(ul, text, count, order, dot, list, extra, setCount) {
    const key = mode() + ':' + text;
    const h = document.createElement('li');
    h.className = 'hx-set-head';
    h.dataset.foldKey = key;
    // sets you have nothing of: grey, and folded until you open them (the stored key then means "opened")
    const empty = !!(setCount && setCount.have === 0 && !setCount.owned);
    if (empty) { h.classList.add('hx-empty-set'); h.dataset.defaultFold = '1'; }
    const isFolded = (f) => f.has(key) !== empty;
    h.style.order = String(order);
    h.title = 'Click to fold or unfold';
    const arrow = document.createElement('span');
    arrow.className = 'hx-fold-arrow';
    h.appendChild(arrow);
    if (dot) { const d = document.createElement('span'); d.className = 'hx-colour-dot'; d.style.background = dot; h.appendChild(d); }
    h.appendChild(document.createTextNode(text));
    const small = document.createElement('small');
    small.textContent = setCount ? (setCount.have >= setCount.total ? `(complete: ${setCount.total})` : `(you have ${setCount.have} of ${setCount.total})`) : `(${count})`;
    // Per ship: which ship (in which pledge) counts as yours - or that you don't own it
    if (setCount && setCount.ownedBy) h.title = `You own it: ${setCount.ownedBy} - click to fold or unfold`;
    if (setCount && setCount.owned === false && setCount.have > 0 && mode() === 'ships') {
      const ns = document.createElement('span');
      ns.className = 'hx-no-ship';
      ns.textContent = "you don't own this ship";
      small.append(' · ', ns);
    }
    h.appendChild(small);
    const show = (fold) => {
      h.classList.toggle('hx-folded', fold);
      [...list, ...(extra ? extra.flatMap((x) => [x.li, x.packLi]).filter(Boolean) : [])].forEach((li) => li.classList.toggle('hx-sort-fold', fold));
    };
    show(isFolded(folded()));
    h.addEventListener('click', (e) => {
      e.stopPropagation(); // not a pledge: keep HangarXPLOR's selecting out of it
      const f = folded();
      const fold = !isFolded(f);
      if (f.has(key)) f.delete(key); else f.add(key);
      try { localStorage.setItem(FOLD_KEY, JSON.stringify([...f])); } catch { /* ignore */ }
      show(fold);
    });
    ul.appendChild(h);
  }

  // A mistake in one mode must never leave the list half sorted with `busy` stuck on
  function apply() {
    try { fixXplorKinds(); } catch (e) { console.info('[hx-sort] kinds', e && e.message); }
    try { applyInner(); } catch (e) { console.warn('[hx-sort] sorting failed', e); busy = false; }
  }
  // HangarXPLOR's type filter (Equipment, Paints ...) goes by each item's kind, and RSI lists many items without one:
  // new armor and suits ("Mirai Racing Suit", "Quirinus Tech Artimex 'Canuto' Gear Pack"), paints inside packs. Those
  // pledges were under no type. The kind is guessed from the item's name (as newer HangarXPLOR versions do) and
  // HangarXPLOR's list is drawn again.
  const KIND_GUESS = [
    ['skin', /\b(paints?|livery|liveries|skins?)\b/i],
    ['equipment', /\b(helmets?|head ?gear|mask|hood|core|arms|legs|backpack|undersuit|armou?r|suit|jumpsuit|outfit|uniform|vest|jacket|coat|sweater|shirt|t-shirt|pants|boots?|gloves?|hat|rifle|pistol|smg|shotgun|sniper|lmg|crossbow|knife|grenade|magazine|ammo|optic|scope|multi-?tool|medical device|attachment|canister)\b/i],
    ['decoration', /\b(model|hologram|poster|trophy|statue|plush|plushie|figurine|painting|plant|flag|rug|lamp|coin|chair|bed|display|skull)\b/i],
  ];
  function fixXplorKinds() {
    const H = pageWin.HangarXPLOR;
    const inv = H && H._inventory;
    if (!inv || !inv.length) return;
    let changed = 0;
    for (let i = 0; i < inv.length; i++) {
      const raw = inv[i];
      if (!raw || raw.hxKinds) continue;
      let el = raw.querySelector ? raw : (raw[0] && raw[0].querySelector ? raw[0] : null);
      const f = raw.filters || (el && el.filters);
      if (!el || !f) continue;
      raw.hxKinds = 1;
      if (typeof XPCNativeWrapper === 'function') el = XPCNativeWrapper(el);
      const n = { skin: 0, equipment: 0, decoration: 0 };
      el.querySelectorAll('.items .item').forEach((it) => {
        if (it.querySelector('.kind')) return; // RSI gave it a kind: HangarXPLOR has it already
        const t = ((it.querySelector('.title') || {}).textContent || '').trim();
        const g = KIND_GUESS.find(([, re]) => re.test(t));
        if (g) n[g[0]]++;
      });
      if (n.equipment && !f.has_equipment) { f.has_equipment = true; f.is_equipment = n.equipment === 1; changed++; }
      // (only equipment: a pack's paints without a kind would put the whole pack under Paints)
    }
    if (changed && typeof H.Render === 'function') {
      console.info(`[hx-sort] gave HangarXPLOR ${changed} missing kinds (items RSI lists without one)`);
      try { H.Render(); } catch (e) { console.info('[hx-sort] HangarXPLOR redraw', e && e.message); }
    }
  }
  function applyInner() {
    const ul = document.querySelector('ul.list-items');
    if (!ul) return;
    busy = true;
    clear(ul);
    findInside(ul);
    const m = xplorSelect() ? activeMode() : '';
    const ccTag = document.querySelector('.hx-sort-cc .tag');
    if (ccTag) ccTag.classList.toggle('on', ccOn()); // always shows the saved state
    const dupTag = document.querySelector('.hx-sort-dups .tag');
    if (dupTag) dupTag.classList.toggle('on', showDups());
    const lumiBox = document.querySelector('.hx-sort-lumi');
    if (lumiBox) {
      if (lumiBox.style.display !== (m === 'events' ? 'none' : '')) lumiBox.style.display = m === 'events' ? 'none' : '';
      lumiBox.querySelector('.tag').classList.toggle('on', showLumi());
    }
    const fa = document.querySelector('.hx-fold-all');
    if (fa) {
      fa.style.display = m ? '' : 'none';
      const et = fa.querySelector('.hx-empty-toggle');
      et.style.display = m === 'sets-only' || m === 'ships' || m === 'events' ? '' : 'none';
      // only when it changes: writing it on every sort was itself a change on the page, which sorted again (a loop)
      const label = m === 'ships' ? "Ships I don't own" : m === 'events' ? "Items I don't have" : "Sets I don't have";
      const lt = et.querySelector('.text');
      if (lt && lt.textContent !== label) lt.textContent = label;
      // Per ship it has three steps: no light (the ships you own), blue (every ship you have paints for or own),
      // red (only the ships you have paints for but don't own)
      // ... and per set: no light, blue (also the sets you have none of), red (only the sets you haven't completed,
      // with the ones you have none of still there in grey)
      const only = (m === 'ships' && showNoShip()) || (m !== 'ships' && m !== 'events' && showSetRed());
      const nShips = new Set((hangarList || []).flatMap((p) => p.ships || [])).size;
      const tt = m === 'ships'
        ? `No light: the ships you own. Click: every ship you have paints for or own (blue) - again: only the ships you have paints for but don't own (red) - again: back to the ships you own.\nYour ships are read from the hangar: ${hangarList ? `${hangarList.length} pledges, ${nShips} different ships` : 'still reading…'}`
        : m === 'events' ? 'Also show the Twitch drops you didn\'t get (grey cards)'
          : 'Click: also list every set you have none of (blue, grey and folded) - again: only the sets you haven\'t completed, those you have none of still in grey (red) - again: off';
      if (et.title !== tt) et.title = tt;
      et.querySelector('.tag').classList.toggle('on', !only && (m === 'events' ? showEvMissing() : showEmpty()));
      et.querySelector('.tag').classList.toggle('hx-only', only);
      const nt = fa.querySelector('.hx-noship-toggle');
      if (nt) nt.remove(); // (was its own button; now the red step of the one above)
    }
    const cc = xplorSelect() && ccOn();
    if (ccNames === null) loadConcierge(); // also for the logo on Chairman's cards
    // the cards HangarXPLOR shows right now (its filters hide the others)
    let lis = [...ul.querySelectorAll(':scope > li')]
      .filter((li) => !li.classList.contains('hx-set-head') && !li.classList.contains('hx-missing') && getComputedStyle(li).display !== 'none');
    if (m !== 'events' && !showLumi()) {
      lis = lis.filter((li) => { if (!isLumi(li)) return true; li.classList.add('hx-sort-hide'); return false; });
    }
    if (m === 'events') { // only the events' items
      lis = lis.filter((li) => { if (eventOf(li)) return true; li.classList.add('hx-sort-hide'); return false; });
    }
    // Chairman's Club first: inside each group (or in the whole list), keeping the order otherwise
    markCC(lis);
    const ccFirst = (list) => (cc ? [...list.filter((li) => ccCards.has(li)), ...list.filter((li) => !ccCards.has(li))] : list);
    if (!m) {
      stackSame(lis); // also without our sorting: "x2" on the first card, the others hidden
      if (cc) ccFirst(lis).forEach((li, i) => { li.style.order = String(i); });
      busy = false;
      return;
    }

    // groups: [label, [li...], dot colour]
    let groups = [];
    if (m === 'set' || m === 'sets-only' || m === 'ships') {
      const ships = m === 'ships'; // "Skins per ship": the same as "Complete sets", grouped by ship instead of set
      // a ship's key: "F8C Lightning" and "F8 Lightning" (F7A/F7C, C8X/C8R, 600i) are one ship's paints
      // ... and a word's letters in order, so the store's misspelt "Tumrbil Cyclone" is the same ship as "Tumbril Cyclone"
      // ... and without the maker's name: the store's "Aegis Vanguard" paints are for the hangar's "Vanguard Warden"
      const MAKERS = /^(aegis|anvil|aopoa|argo|banu|crusader|drake|esperia|gatac|greycat|kruger|misc|mirai|origin|rsi|tumbril|tumrbil|consolidated|outland|cnou|roberts|space|industries|vanduul|krig)$/;
      // ... and Origin's series as one: "135c", "125a", "100i" are the store's "100 Series" (they share the paints)
      const SERIES = { 100: '100', 125: '100', 135: '100', 300: '300', 315: '300', 325: '300', 350: '300' };
      // ... and without accents: the store's "San'tok.yāi" and "San'tok.yai" are one ship
      const keyOf = (n) => ships ? setKey((n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')).split(' ').filter((t, i, all) => (!MAKERS.test(t) && t !== 'series') || all.length < 2).map((t) => t.replace(/^([a-z]*\d+)[a-z]$/, '$1'))
        .map((t) => SERIES[t] || t)
        .map((t) => (/^[a-z]{5,}$/.test(t) ? [...t].sort().join('') : t)).sort().join(' ') : setKey(n);
      let bySet = new Map();
      const rest = [];
      lis.forEach((li) => {
        const set = ships ? shipOf(li) : setOf(li);
        if (!set) { rest.push(li); return; }
        const k = keyOf(set);
        if (!bySet.has(k)) bySet.set(k, [set, []]);
        bySet.get(k)[1].push(li);
      });
      if (m === 'set') {
        // a set is at least two different paints (two of the same paint is a duplicate, not a set)
        const sets = [...bySet.values()].filter(([, l]) => distinct(l) > 1)
          .sort((a, b) => a[0].localeCompare(b[0], undefined, { sensitivity: 'base', numeric: true }));
        const singles = [...bySet.values()].filter(([, l]) => distinct(l) < 2).flatMap(([, l]) => l);
        groups = sets.map(([label, l]) => [label, l]);
        groups.push(['Other paints', singles], ['Everything else', rest]);
      } else {
        // Your sets, each with the store's paints of that set that you don't have (as faint "Missing" cards)
        if (storePaints === null) loadStorePaints();
        const owned = ownedNames();
        // a pledge's own name, and the names of what is inside it: an old pledge called
        // "Constellation - Black Heron Paint" contains "Constellation Mk IV - Heron Black Paint"
        const addPledge = (li) => {
          owned.add(normName(nameOf(li)));
          li.querySelectorAll('.items .item .title').forEach((t) => { const n = normName(t.textContent); if (n) owned.add(n); });
        };
        lis.forEach(addPledge);
        // every pledge HangarXPLOR loaded, also those on its other pages
        inventory().forEach((li) => { try { addPledge(li); } catch { /* skip */ } });
        // every pledge in the hangar, read from its pages (works without HangarXPLOR's list, and finds
        // paints inside packs such as "Wing Commander - LTI")
        if (hangarList === null) loadHangar();
        (hangarList || []).forEach((p) => { owned.add(normName(p.name)); p.items.forEach((n) => { const x = normName(n); if (x) owned.add(x); }); });
        // Names are compared as sets of words: the hangar says "Corsair - Best in Show 2953 Paint" where the
        // store says "Corsair - 2953 Best in Show Paint", and "600i Explorer - …" where the store says "600i - …"
        const bis = (n) => n.replace(/\bbis\b/g, 'best in show'); // "BIS" is short for "Best in Show"
        const ownedWords = [...owned].map((n) => new Set(bis(n).split(' ')));
        const words = (name) => bis(normName(name)).split(' ').filter(Boolean);
        const has = (big, small) => small.every((w) => big.has(w));
        const isOwned = (name) => { const w = words(name); return ownedWords.some((o) => has(o, w)); };
        const namesOf = (li) => [nameOf(li), ...[...li.querySelectorAll('.items .item .title')].map((t) => t.textContent)]
          .map((n) => new Set(words(n)));
        // every pledge we can see the contents of: the shown ones and HangarXPLOR's whole list
        const pledges = [];
        const seenLi = new Set();
        const rawOf = (li) => [nameOf(li), ...[...li.querySelectorAll('.items .item .title')].map((t) => t.textContent.replace(/\s+/g, ' ').trim())];
        const imgsOf = (li) => {
          const o = {};
          li.querySelectorAll('.items .item').forEach((it) => {
            const t = ((it.querySelector('.title') || {}).textContent || '').replace(/\s+/g, ' ').trim();
            const im = it.querySelector('.image');
            const m = ((im && im.getAttribute('style')) || '').match(/url\(['"]?([^'")]+)/);
            if (t && m) o[t] = m[1];
          });
          return o;
        };
        const addPl = (li) => { if (li && li.querySelector && !seenLi.has(li)) { seenLi.add(li); pledges.push({ li, label: nameOf(li), names: namesOf(li), raw: rawOf(li), imgs: imgsOf(li) }); } };
        lis.forEach(addPl);
        inventory().forEach((li) => { try { addPl(li); } catch { /* skip */ } });
        (hangarList || []).forEach((p) => pledges.push({ li: null, label: p.name, names: [p.name, ...p.items].map((n) => new Set(words(n))), raw: [p.name, ...p.items], imgs: p.imgs || {} }));
        const missingBySet = new Map();
        const storeBySet = new Map();
        const ownedBySet = new Map(); // set -> [{ store paint, the pledge it is in }]
        const labels = new Map(); // key -> the store's name for the set or ship
        (storePaints || []).forEach((x) => {
          const g = ships ? shipOfName(x.name) : x.set;
          if (!g) return;
          const k = keyOf(g);
          if (!labels.has(k)) labels.set(k, g);
          if (!storeBySet.has(k)) storeBySet.set(k, []);
          storeBySet.get(k).push(words(x.name));
          if (isOwned(x.name)) {
            const w = words(x.name);
            const owner = pledges.find((p) => p.names.some((n) => has(n, w)));
            if (!ownedBySet.has(k)) ownedBySet.set(k, []);
            ownedBySet.get(k).push({ x, owner });
            return;
          }
          if (!missingBySet.has(k)) missingBySet.set(k, []);
          missingBySet.get(k).push({ ...x });
        });
        // Per ship: the hangar's "Cutlass Black - …" or ship "Cutlass Black" belongs with the store's "Cutlass - …"
        // when the store has no "Cutlass Black" paints (the longest store name whose words are all in it)
        const storeKeys = [...storeBySet.keys()].map((k) => [k, k.split(' ')]);
        const canon = (k) => {
          if (!ships || storeBySet.has(k)) return k;
          const w = new Set(k.split(' '));
          let best = null;
          storeKeys.forEach(([sk, sw]) => { if (sw.every((x) => w.has(x)) && (!best || sw.length > best[1].length)) best = [sk, sw]; });
          return best ? best[0] : k;
        };
        if (ships) {
          const re = new Map();
          bySet.forEach(([label, l], k) => {
            const c = canon(k);
            if (!re.has(c)) re.set(c, [labels.get(c) || label, []]);
            re.get(c)[1].push(...l);
          });
          bySet = re;
        }
        // Per ship: the ships you own (also those you have no paint for)
        const COMES_WITH = [
          [/\bphoenix\b/i, ['Lynx', 'P-72 Archimedes']], [/\baquila\b/i, ['Ursa', 'P-72 Archimedes']],
          [/\bandromeda\b/i, ['P-52 Merlin']], [/\bcarrack\b/i, ['C8 Pisces', 'Ursa']], [/\b890\s*jump\b/i, ['85X']],
          [/\bcentaurus\b/i, ['Skylark']],
          // (not a ship that comes with it: Greycat's "MXC" paints are for all its MxC vehicles - MTC, MDC, MFC)
          [/^\s*(greycat\s+)?m(?!x)[a-z]c\b/i, ['MXC']],
        ];
        const ownedShips = new Map(); // ship key -> the ship (and pledge) that makes it yours, for the heading's tooltip
        if (ships) {
          // the ship's own group, and every shorter name of it the store uses: a "Zeus Mk II MR" is yours also for
          // the store's "Zeus - …" paints, a "Cutlass Black" for "Cutlass - …"
          const addShip = (n, where) => {
            const k = keyOf(n);
            const w = new Set(k.split(' '));
            // (also a group the store has no paints for, only your own: "Odyssey - …", "Legionnaire - …")
            const keys = [canon(k), ...[...storeKeys, ...[...bySet.keys()].map((g) => [g, g.split(' ')])]
              .filter(([, sw]) => sw.every((x) => w.has(x))).map(([sk]) => sk)];
            keys.forEach((c) => { if (!ownedShips.has(c)) ownedShips.set(c, `${n.trim()}${where ? ` (in ${where})` : ''}`); });
            // the small ship or vehicle that comes with it, which the pledge doesn't always list on its own
            COMES_WITH.forEach(([re, extra]) => { if (re.test(n)) extra.forEach((x) => addShip(x, `comes with the ${n.trim()}`)); });
          };
          (hangarList || []).forEach((p) => (p.ships || []).forEach((n) => addShip(n, p.title || p.name)));
          [...lis, ...inventory()].forEach((li) => {
            try {
              li.querySelectorAll('.items .item').forEach((it) => {
                const kd = it.querySelector('.kind');
                const t = it.querySelector('.title');
                if (kd && t && /^(ship|vehicle)$/i.test(kd.textContent.trim())) addShip(t.textContent, nameOf(li));
              });
            } catch { /* skip */ }
          });
        }
        // Paints inside packs ("Wing Commander - LTI" has 19 of them) that the store doesn't list and that have no
        // card of their own: shown as "Owned" cards in their ship's (or set's) group
        const packExtra = new Map(); // key -> Map(name -> { name, where })
        const packLabel = new Map();
        pledges.forEach((p) => (p.raw || []).slice(1).forEach((r) => {
          if (!PAINT_WORD.test(r)) return; // (a pennant or poster in the pack is not a paint)
          const g = ships ? shipOfName(r) : setOfName(r);
          if (!g) return;
          const k = canon(keyOf(g));
          const w = words(r);
          if ((storeBySet.get(k) || []).some((sw) => has(new Set(w), sw))) return; // the store's paint: done above
          const own = bySet.get(k);
          if (own && own[1].some((li) => namesOf(li).some((n) => has(n, w)))) return; // it has its own card
          if (!packExtra.has(k)) packExtra.set(k, new Map());
          const nk = normName(r);
          // the pack's own picture of it, else the store's (or the known paints') picture of the same paint
          const img = (p.imgs || {})[r] || ((storePaints || []).find((x) => normName(x.name) === normName(r)) || {}).img || '';
          const had = packExtra.get(k).get(nk);
          if (!had) packExtra.get(k).set(nk, { name: r, where: p.label, url: '', onSale: true, img });
          else if (!had.img && img) had.img = img;
          if (!packLabel.has(k)) packLabel.set(k, g);
        }));
        // A paint you have as a pledge of its own AND inside another pledge (a pack): the card says where else it is,
        // so you can see it is a duplicate (and that this one could be melted)
        const alsoIn = new Map(); // li -> [other pledges]
        bySet.forEach(([, l]) => l.forEach((li) => {
          const mine = [...li.querySelectorAll('.items .item .title')].map((t) => t.textContent);
          const paints = (mine.length ? mine : [nameOf(li)]).map((n) => words(n)).filter((w) => w.length);
          const self = normName(nameOf(li));
          const where = [...new Set(pledges.filter((p) => p.li !== li && normName(p.label) !== self
            // (the same words, not just some: "Cutlass - Black Paint" is not "Cutlass Black - Foo Paint")
            && p.names.slice(1).some((n) => paints.some((w) => n.size === new Set(w).size && has(n, w)))).map((p) => p.label))];
          if (where.length) alsoIn.set(li, where);
        }));
        ul.querySelectorAll(':scope > li > .row > .hx-also-in').forEach((n) => n.remove());
        alsoIn.forEach((where, li) => {
          const row = li.querySelector(':scope > .row');
          if (!row) return;
          const note = document.createElement('div');
          note.className = 'hx-also-in';
          note.textContent = `Also in package: ${where.join(', ')}`;
          note.title = `You have this paint here AND in ${where.length > 1 ? 'these pledges' : 'this pledge'}: ${where.join(', ')} - a duplicate`;
          row.appendChild(note);
        });
        groups = [...bySet.entries()]
          .map(([k, [label, l]]) => {
            const miss = missingBySet.get(k) || [];
            const inStore = storeBySet.get(k) || [];
            // your paints of this set that the store doesn't list (each name once)
            const packs = [...(packExtra.get(k) || new Map()).values()];
            const extraOwn = new Set(l.filter((li) => !namesOf(li).some((mine) => inStore.some((w) => has(mine, w))))
              .map((li) => normName(nameOf(li)))).size + packs.length;
            const total = inStore.length + extraOwn;
            // paints of the set that you have, but in a pledge that isn't among these cards
            const elsewhere = (ownedBySet.get(k) || [])
              .filter(({ x, owner }) => {
                if (owner && l.includes(owner.li)) return false;
                // (not when one of this group's own cards has it: the same paint shown twice)
                const w = words(x.name);
                return !l.some((li) => namesOf(li).some((n) => has(n, w)));
              })
              .map(({ x, owner }) => ({ ...x, where: owner ? owner.label : '' }))
              .concat(packs);
            return [label, l, null, miss, { have: total - miss.length, total, owned: ownedShips.has(k), ownedBy: ownedShips.get(k) }, false, elsewhere];
          })
          .filter(([, , , , count]) => ships || count.total > 1) // a set is at least two different paints
          // by name, so related sets sit together (all "Best in Show" years in a row)
          .sort((a, b) => a[0].localeCompare(b[0], undefined, { sensitivity: 'base', numeric: true }));
        {
          // sets (or ships) with no card of their own in this view: shown when some of it is yours inside another
          // pledge, or (Per ship) you own the ship; the ones you have nothing of only with "… I don't have" on
          const seenSets = new Set(bySet.keys());
          storeBySet.forEach((list, k) => {
            if (seenSets.has(k) || (!ships && list.length < 2)) return;
            const miss = missingBySet.get(k) || [];
            const packs = [...(packExtra.get(k) || new Map()).values()];
            const elsewhere = (ownedBySet.get(k) || []).map(({ x, owner }) => ({ ...x, where: owner ? owner.label : '' })).concat(packs);
            const have = list.length - miss.length + packs.length;
            const mine = ownedShips.has(k);
            const ownedBy = ownedShips.get(k);
            if (!have && !mine && (ships || !showEmpty())) return;
            groups.push([labels.get(k), [], null, miss, { have, total: list.length + packs.length, owned: mine, ownedBy }, false, elsewhere]);
          });
          // ships (or sets) you only have paints of inside packs, and the store has none of
          packExtra.forEach((m, k) => {
            if (seenSets.has(k) || storeBySet.has(k) || (!ships && m.size < 2)) return;
            const packs = [...m.values()];
            groups.push([packLabel.get(k), [], null, [], { have: packs.length, total: packs.length, owned: ownedShips.has(k), ownedBy: ownedShips.get(k) }, false, packs]);
          });
          groups.sort((a, b) => a[0].localeCompare(b[0], undefined, { sensitivity: 'base', numeric: true }));
        }
        const grouped = new Set(groups.flatMap(([, l]) => l)); // (cards a filter below takes away are hidden, not "Not one ship")
        // the paints on your wishlist that you still don't have (from every group, before the filters below)
        const wishSet = paintWishes();
        const wishSeen = new Set();
        const wished = wishSet.size ? groups.flatMap((g) => g[3] || []).filter((x) => {
          const k = normName(x.name);
          return wishSet.has(k) && !wishSeen.has(k) && wishSeen.add(k);
        }).map((x) => ({ ...x, inPackAbove: false, packLi: null, inWish: true })) : [];
        // ... and the Buy Back packs on it (☆ on a pack's card), with how many of their paints you're missing
        if (wishSet.size) {
          const packs = new Map();
          groups.flatMap((g) => g[3] || []).forEach((x) => {
            if (!x.inPack || !x.buyback || x.onSale !== false || !wishSet.has(normName(x.inPack))) return;
            const p = packs.get(x.inPack) || { name: x.inPack, img: x.packImg || x.img, url: x.buyback, buyback: x.buyback, onSale: false, packCard: 0, inWish: true, seen: new Set() };
            if (!p.seen.has(normName(x.name))) { p.seen.add(normName(x.name)); p.packCard++; }
            packs.set(x.inPack, p);
          });
          packs.forEach((p) => { if (!wishSeen.has(normName(p.name))) { wishSeen.add(normName(p.name)); wished.unshift(p); } });
        }
        // Per ship, "Paints, no ship": only the ships you have paints for but don't own
        // Per ship: no light - the ships you own; blue - all; red - only the ships you have paints for but don't own
        if (ships && showNoShip()) groups = groups.filter((g) => g[4] && g[4].have > 0 && !g[4].owned);
        else if (ships && !showEmpty() && hangarList) groups = groups.filter((g) => g[4] && g[4].owned); // (all while your ships are being read)
        // Per set, red: only the sets not complete (those you have none of are among them, grey)
        if (!ships && m !== 'events' && showSetRed()) groups = groups.filter((g) => g[4] && g[4].total > 0 && g[4].have < g[4].total);
        // Searching: only the cards (and groups) that match; a group whose own name matches keeps all its cards
        const q = searchWords();
        if (q.length) {
          const hit = (n) => { const t = plain(n); return q.every((w) => t.includes(w)); };
          groups = groups.map((g) => (hit(g[0]) ? g
            : [g[0], g[1], g[2], (g[3] || []).filter((x) => hit(x.name)), g[4], g[5], (g[6] || []).filter((x) => hit(x.name))]))
            .filter((g) => g[1].length || (g[3] && g[3].length) || (g[6] && g[6].length));
        }
        if (wished.length) groups.unshift(['★ Wishlist', [], null, wished, null, false]);
        if (groups.length) {
          // what isn't part of a set (kits, bundles, single paints) last, in one group sorted by colour
          const imgOf = (li) => {
            const im = li.querySelector(':scope > .row img');
            if (im && im.src) return im.src;
            const bg = [...li.querySelectorAll(':scope > .row [style*="url("]')].find((e) => !e.closest('.items'));
            const m = bg && (bg.getAttribute('style') || '').match(/url\(['"]?([^'")]+)/);
            return m ? m[1] : '';
          };
          // A paint pledge you also have inside a pack: its own card goes to "Duplicates" (there it can be selected and
          // melted), and its ship's/set's group keeps a card that points there
          // (also when the view's filter took its group away: "Duplicates" stays in every view and step but the
          // red one per ship, the paints for ships you don't own)
          const qq0 = searchWords();
          const moved = (ships && showNoShip()) ? []
            : [...alsoIn.keys()].filter((li) => { const t = plain(nameOf(li)); return qq0.every((w) => t.includes(w)); });
          const movedSet = new Set(moved);
          if (moved.length) {
            groups = groups.map((g) => {
              if (!g[1].some((li) => movedSet.has(li))) return g;
              const refs = g[1].filter((li) => movedSet.has(li))
                .map((li) => ({ name: nameOf(li), img: imgOf(li), url: '', where: alsoIn.get(li).join(', '), dupOf: li, dupMoved: true }));
              return [g[0], g[1].filter((li) => !movedSet.has(li)), g[2], g[3], g[4], g[5], [...(g[6] || []), ...refs]];
            });
          }
          const shown = new Set([...groups.flatMap(([, l]) => l), ...moved]);
          const qq = searchWords();
          const hitLi = (li) => { const t = plain(nameOf(li)); return qq.every((w) => t.includes(w)); };
          const rest = lis.filter((li) => {
            if (shown.has(li)) return false;
            // a ship's paints that "Paints, no ship" or the search took away; with "Paints, no ship" on, packs and
            // kits too (they're not one ship's paints)
            if (grouped.has(li) || (ships && showNoShip()) || (qq.length && !hitLi(li))) { li.classList.add('hx-sort-hide'); return false; }
            return true;
          });
          // paints you have more than once (and that aren't part of a set) get their own group at the very end
          const count = new Map();
          rest.forEach((li) => { const k = normName(nameOf(li)); count.set(k, (count.get(k) || 0) + 1); });
          const dups = rest.filter((li) => count.get(normName(nameOf(li))) > 1);
          const others = rest.filter((li) => count.get(normName(nameOf(li))) < 2);
          if (others.length) groups.push([ships ? 'Not one ship (packs, kits)' : 'Not in a set', others, null, null, null, true]);
          // ... and the paints you have both as a pledge of their own and inside another pledge (their own cards, moved here)
          if (dups.length || moved.length) groups.push(['Duplicates', [...dups, ...moved], null, null, null, true]);
          if (rest.length) {
            rest.forEach((li) => colourPicker(li, colourFor(li) || 'Unknown'));
            const unmeasured = rest.filter((li) => !colourFor(li));
            if (unmeasured.length) measureColours(unmeasured);
          }
        } else if (storePaints !== null) {
          // e.g. HangarXPLOR shows ships: nothing to compare, so leave its list as it is
          heading(ul, 'No paint sets in this view', lis.length, -1, null, []);
        }
      }
    } else if (m === 'events') {
      // Luminalia (the December holiday event): one group per in-game year (2952, 2953 ...). The year is the one in a
      // name; otherwise the year the pledge was created (+930: 2023 is 2953; a gift created in January belongs to the
      // December before). The other events: one group each.
      const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      const byYear = new Map();
      const byEvent = new Map();
      lis.forEach((li) => {
        const ev = eventOf(li);
        if (ev !== 'Luminalia') {
          if (!byEvent.has(ev)) byEvent.set(ev, []);
          byEvent.get(ev).push(li);
          return;
        }
        const row = li.querySelector(':scope > .row') || li;
        const titles = lumiTitles(li);
        let y = ((nameOf(li) || '').match(/\b(29[5-9]\d)\b/) || titles.filter((t) => LUMI.test(t)).map((t) => t.match(/\b(29[5-9]\d)\b/)).find(Boolean) || [])[1];
        if (!y) {
          const c = (row.textContent || '').match(/created:?\s*([a-z]{3})[a-z]*\.?\s+\d{1,2},?\s+(20\d\d)/i);
          if (c) y = String(+c[2] + 930 - (MONTHS.indexOf(c[1].toLowerCase()) < 6 ? 1 : 0));
        }
        const k = y || 'Year unknown';
        if (!byYear.has(k)) byYear.set(k, []);
        byYear.get(k).push(li);
      });
      groups = [...byYear.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
        .map(([y, l]) => [/^\d+$/.test(y) ? `Luminalia ${y}` : `Luminalia (${y.toLowerCase()})`, l]);
      // the Twitch drops you don't have anywhere in your hangar (also inside packs, also on other pages)
      let miss = null;
      if (showEvMissing()) {
        const texts = [];
        const dropTexts = []; // only free pledges count as having a drop (not a store bundle with the same items)
        ul.querySelectorAll(':scope > li:not(.hx-set-head):not(.hx-missing)').forEach((li) => {
          const tt = [nameOf(li) || '', ...lumiTitles(li)];
          texts.push(...tt);
          if (!meltCents(li)) dropTexts.push(...tt);
        });
        (hangarList || []).forEach((p) => texts.push(p.name || '', ...(p.items || [])));
        miss = [];
        TWITCH_DROPS.forEach(([campaign, when, items]) => items.forEach(([name, re, img]) => {
          if (!dropTexts.some((t) => re.test(t))) miss.push({ name, url: '', img: img || '', onSale: false, gone: { tag: 'Missing · Twitch drop', note: `Twitch drop · ${campaign} (${when})` } });
        }));
        if (!byEvent.has('Twitch drops') && miss.length) byEvent.set('Twitch drops', []);
        // Luminalia: the days of a year's calendar you don't have (only years whose gifts you have as "Day N")
        groups.forEach((g) => {
          const y = (g[0].match(/^Luminalia (\d{4})$/) || [])[1];
          const days = y && LUMI_DAYS[y];
          if (!days) return;
          const have = new Set();
          texts.forEach((t) => { const d = t.match(new RegExp(`\\bluminalia\\s*${y}\\s*day\\s*(\\d+)`, 'i')); if (d) have.add(+d[1]); });
          if (!have.size) return;
          const lm = [];
          for (let n = 1; n <= days; n++) {
            if (!have.has(n)) lm.push({ name: `Luminalia ${y} Day ${n}`, url: '', onSale: false, gone: { tag: 'Missing · Luminalia gift', note: `Luminalia ${y} gift, day ${n} of ${days}` } });
          }
          if (lm.length) g[3] = lm;
        });
      }
      [...byEvent.entries()].sort((a, b) => a[0].localeCompare(b[0])).forEach(([ev, l]) => groups.push([ev, l, null, ev === 'Twitch drops' ? miss : null]));
    } else if (m === 'colour') {
      const by = new Map();
      const missing = [];
      // Paints of the same set stay together: they all get the colour most of them were measured as
      // (one picture with red hangar lights shouldn't pull one Lovestruck paint away from the others)
      // Armour bought piece by piece ("RSI Venture Voyager Leg Armor", "… Arm Armor") is one set too.
      const groupKey = (li) => {
        const set = setOf(li);
        if (set) return 'set:' + setKey(set);
        const pm = nameOf(li).replace(/[‘’']/g, '').split(/\s+[-–]\s+/).pop().match(PART);
        if (pm && /\S\s+\S/.test(pm[1])) return 'part:' + normName(pm[1]);
        // Ships: every pledge with the same ship ("Kraken - LTI", "Drake Kraken - Wave 3", an upgrade to it)
        let n = nameOf(li).replace(/[‘’']/g, '');
        const up = n.match(/upgrade\s*[-–]\s*.+?\s+to\s+(.+)$/i);
        if (up) n = up[1];
        let parts = n.split(/\s+[-–]\s+/);
        while (parts.length > 1 && /^(packages?|standalone ships?|ships?|vehicles?|gear|combos?|upgrades?)$/i.test(parts[0].trim())) parts = parts.slice(1);
        const ship = normName(parts[0]
          .replace(/\b(standard|warbond|best in show|edition|lti|wave \d+|\d+\s*(year|month)s?)\b/ig, ' ')
          .replace(/\b(drake|rsi|roberts space industries|aegis|anvil|origin|misc|crusader|argo|consolidated outland|esperia|gatac|banu|aopoa|tumbril|greycat|kruger|mirai|musashi|grey'?s market)\b/ig, ' '));
        return ship && ship.length > 2 ? 'ship:' + ship : null;
      };
      const setVotes = new Map();
      lis.forEach((li) => {
        const k = groupKey(li);
        const c = colourFor(li);
        if (!k || !c || c === 'Unknown') return;
        if (!setVotes.has(k)) setVotes.set(k, new Map());
        // your own choice on one card of a set decides for the whole set
        const id = pledgeId(li);
        setVotes.get(k).set(c, (setVotes.get(k).get(c) || 0) + (id && userColour[id] ? 100 : 1));
      });
      const setColour = (li) => {
        if (fixedColour(li)) return null; // your own choice, a fixed one or a colour in the name wins
        const k = groupKey(li);
        const votes = k && setVotes.get(k);
        if (!votes) return null;
        const total = [...votes.values()].reduce((a, b) => a + b, 0);
        if (total < 2) return null;
        // the colour most pieces have; a tie (one red, one red-and-orange) still keeps the set together, in the
        // colour that comes first in the colour order (Red before Orange)
        const sorted = [...votes.entries()].sort((a, b) => b[1] - a[1] || colourRank(a[0]) - colourRank(b[0]));
        // the same ship on other pictures: only when most of them agree (one picture in front of fire, the rest not)
        if (k.startsWith('ship:') && (sorted[1] && sorted[1][1] === sorted[0][1])) return null;
        return sorted[0][0];
      };
      lis.forEach((li) => {
        const own = colourFor(li);
        const id = pledgeId(li);
        if (!own || (id && !colourCache[id] && !userColour[id])) missing.push(li); // measured anyway, for its set
        const c = setColour(li) || own || 'Unknown';
        if (!by.has(c)) by.set(c, []);
        by.get(c).push(li);
        colourPicker(li, c);
      });
      groups = [...by.keys()].sort((a, b) => colourRank(a) - colourRank(b)).map((c) => [c, by.get(c), dotOf(c)]);
      if (missing.length) measureColours(missing);
    }
    let order = 0;
    groups.forEach(([label, list, dot, miss, count, byColour, elsewhere]) => {
      if (!list.length && !(miss && miss.length) && !(elsewhere && elsewhere.length)) return;
      const headOrder = order++;
      const nameCmp = (x, y) => nameOf(x).localeCompare(nameOf(y), undefined, { sensitivity: 'base', numeric: true });
      const rankOf = (li) => colourRank(colourFor(li) || 'Unknown');
      const byName = [...list].sort(byColour ? (x, y) => rankOf(x) - rankOf(y) || nameCmp(x, y) : nameCmp);
      const real = stackSame(byName);
      const byPaint = (x, y) => x.name.localeCompare(y.name, undefined, { sensitivity: 'base', numeric: true });
      const els = [...(elsewhere || [])].sort(byPaint), ms = [...(miss || [])].sort(byPaint);
      // "Chairman's first": also the Chairman's paints you have inside another pledge, or don't have, come before
      // the rest of the group's cards
      const ccX = (x) => cc && isCCName(x.name);
      const isCcLi = (li) => cc && ccCards.has(li);
      real.filter(isCcLi).forEach((li) => { li.style.order = String(order++); });
      els.filter(ccX).forEach((x) => { x.li = missingCard(x, order++); });
      // Buy Back packs with more than one of this group's paints: the pack first (once), its paints after it
      const packCount = new Map();
      ms.forEach((x) => { delete x.packLi; });
      ms.forEach((x) => { if (x.inPack && x.buyback && x.onSale === false) packCount.set(x.inPack, (packCount.get(x.inPack) || 0) + 1); });
      const packsShown = new Set();
      const packFirst = (x) => {
        if (!x.inPack || (packCount.get(x.inPack) || 0) < 2 || x.onSale !== false) return;
        x.inPackAbove = true;
        if (packsShown.has(x.inPack)) return;
        packsShown.add(x.inPack);
        // (kept on the first paint, so folding the group folds it too)
        x.packLi = missingCard({ name: x.inPack, img: x.packImg || x.img, url: x.buyback, buyback: x.buyback, onSale: false, packCard: packCount.get(x.inPack) }, order++);
      };
      [...ms].filter((x) => x.inPack && (packCount.get(x.inPack) || 0) >= 2)
        .sort((p, q) => p.inPack.localeCompare(q.inPack) || byPaint(p, q))
        .forEach((x) => { packFirst(x); x.li = missingCard(x, order++); x.done = true; });
      ms.filter((x) => !x.done && ccX(x)).forEach((x) => { x.li = missingCard(x, order++); });
      real.filter((li) => !isCcLi(li)).forEach((li) => { li.style.order = String(order++); });
      els.filter((x) => !ccX(x)).forEach((x) => { x.li = missingCard(x, order++); });
      ms.filter((x) => !x.done && !ccX(x)).forEach((x) => { x.li = missingCard(x, order++); });
      ms.forEach((x) => { delete x.done; });
      // the heading last, so it can fold the extra cards too
      const extra = [...(elsewhere || []), ...(miss || [])];
      heading(ul, label, list.length + (count ? 0 : extra.length), headOrder, dot && dot !== 'transparent' ? dot : null, list, extra.length ? extra : null, count);
    });
    busy = false;
  }

  // ----- The dropdown next to HangarXPLOR's -----
  // HangarXPLOR's "Reload hangar" button sits on its own in the middle of the page header: moved next to RSI's
  // "Ship upgrades" and "Hangar log" buttons (the same kind of button, so it looks the same there). It is
  // HangarXPLOR's own button that moves, so its click works as before.
  function moveReload() {
    // RSI's buttons float right, so the one first in the page is the rightmost ("Hangar log", then
    // "Ship upgrades"): right after the last of them in the page is just to the left of them on screen
    const rsiButtons = [...document.querySelectorAll('.js-open-ship-upgrades, .js-pledge-log')];
    const target = rsiButtons[rsiButtons.length - 1];
    if (!target) return;
    let btn = document.querySelector('.hx-reload-moved');
    if (!btn) {
      // the text "Reload hangar" anywhere outside the card list (skipped whole: a page of 443 pledges is big),
      // however the button is built; then the outermost element around it that holds nothing but that text
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.nodeType === 1
          ? (n.matches('ul.list-items, script, style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP)
          : (/^\s*reload hangar\s*$/i.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)),
      });
      const text = walker.nextNode();
      if (!text) return;
      // the button itself, not a wider box around it (that pushed RSI's buttons to the middle)
      btn = text.parentElement.closest('a, button, .shadow-button, [role="button"]')
        || text.parentElement.closest('[class*="button"], [class*="btn"]');
      if (!btn) {
        btn = text.parentElement;
        while (btn.parentElement && btn.parentElement !== document.body
          && /^\s*reload hangar\s*$/i.test(btn.parentElement.textContent)) btn = btn.parentElement;
      }
      // placed like RSI's buttons next to it, not where HangarXPLOR positioned it
      btn.style.setProperty('position', 'relative', 'important');
      ['left', 'top', 'right', 'bottom', 'transform'].forEach((k) => btn.style.setProperty(k, k === 'transform' ? 'none' : 'auto', 'important'));
      btn.style.setProperty('float', getComputedStyle(target).cssFloat, 'important');
      btn.style.setProperty('width', 'auto', 'important');
      // the same spacing as RSI's own button next to it
      const tcs = getComputedStyle(target);
      ['margin-left', 'margin-right', 'margin-top', 'margin-bottom'].forEach((k) => btn.style.setProperty(k, tcs.getPropertyValue(k), 'important'));
      btn.classList.add('hx-reload-moved');
    }
    if (btn.previousElementSibling === target) return; // already there
    target.after(btn);
    if (!moveReload.told) { moveReload.told = true; console.info('[hx-sort] "Reload hangar" moved next to "Ship upgrades":', btn.tagName, btn.className); }
  }

  // "Events" in HangarXPLOR's type list, after "Decorations"; HangarXPLOR's label then says "Events"
  function eventsOption() {
    const list = xplorFilterList();
    const body = list && list.querySelector('ul');
    if (!body) return;
    let opt = body.querySelector('li.hx-events-opt');
    if (!opt) {
      opt = document.createElement('li');
      opt.className = 'option hx-events-opt';
      opt.textContent = 'Events';
      opt.title = 'Items from in-game events (Luminalia by year, CitizenCon, IAE …), one group each';
      opt.addEventListener('mouseover', () => opt.classList.add('hover'));
      opt.addEventListener('mouseout', () => opt.classList.remove('hover'));
      const opts = xplorOpts();
      const after = opts.find((o) => /^\s*decorations?\s*$/i.test(o.textContent)) || opts[opts.length - 1];
      if (after) after.after(opt); else body.appendChild(opt);
    }
    const on = eventsOn();
    if (opt.classList.contains('selected') !== on) opt.classList.toggle('selected', on);
    const label = list.querySelector(':scope > span');
    if (on && label && label.textContent !== 'Events') label.textContent = 'Events';
    const box = document.querySelector('.hx-sort');
    if (box && box.style.display !== (on ? 'none' : '')) box.style.display = on ? 'none' : '';
  }
  let pickingAll = false;
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest && e.target.closest('li');
    if (!t) return;
    const list = xplorFilterList();
    if (!list || !list.contains(t) || !t.closest('ul')) return;
    if (!t.classList.contains('hx-events-opt')) {
      // HangarXPLOR's own choice (also "All Types" while Events is on: HangarXPLOR may see no change, so our
      // label and filter are undone here)
      if (pickingAll || !eventsOn()) return;
      try { localStorage.setItem(EVENTS_KEY, '0'); } catch { /* ignore */ }
      const label = list.querySelector(':scope > span');
      const text = t.textContent.trim();
      setTimeout(() => {
        if (label && label.textContent === 'Events') label.textContent = text;
        const opt = list.querySelector('li.hx-events-opt');
        if (opt) opt.classList.remove('selected');
        const box = document.querySelector('.hx-sort');
        if (box) box.style.display = '';
        apply();
      }, 0);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const body = t.closest('ul');
    if (body) body.style.display = 'none';
    const a = allTypesOpt();
    if (a) { pickingAll = true; try { a.click(); } finally { pickingAll = false; } }
    try { localStorage.setItem(EVENTS_KEY, '1'); } catch { /* ignore */ }
    eventsOption();
    apply();
    setTimeout(() => { eventsOption(); apply(); }, 300); // after HangarXPLOR has shown all types
  }, true);

  function ensureUi() {
    moveReload();
    eventsOption();
    const xs = xplorSelect();
    const existing = document.querySelectorAll('.hx-sort, .hx-sort-cc, .hx-sort-dups, .hx-sort-lumi, .hx-fold-all');
    if (!xs) { existing.forEach((e) => e.remove()); return; }
    // rebuilt when HangarXPLOR switches between Paints and other things (the set choices come and go)
    const box = document.querySelector('.hx-sort');
    if (box && box.dataset.paints !== String(showsPaints())) box.remove();
    if (!document.querySelector('.hx-sort')) {
      const d = makeDropdown(xs);
      const t = document.querySelector('.hx-sort-cc');
      if (t) t.before(d); else xs.after(d);
    }
    if (!document.querySelector('.hx-sort-cc')) {
      const t = makeToggle(); // in the first row, next to our dropdown
      t.style.cssFloat = getComputedStyle(xs).cssFloat;
      t.style.marginLeft = '10px';
      document.querySelector('.hx-sort').after(t);
    }
    if (!document.querySelector('.hx-sort-dups')) {
      const t = makeToggle('hx-sort-dups', 'Show all duplicates', 'Every copy of the same pledge on its own card (so you can pick just one of them, e.g. to melt it). Off: one card with "x2"', showDups);
      t.style.cssFloat = getComputedStyle(xs).cssFloat;
      t.style.marginLeft = '10px';
      document.querySelector('.hx-sort-cc').after(t);
    }
    if (!document.querySelector('.hx-sort-lumi')) {
      const t = makeToggle('hx-sort-lumi', 'Show Luminalia', 'Show Luminalia gifts and items (they always show under Events, in the type list of HangarXPLOR)', showLumi);
      t.style.cssFloat = getComputedStyle(xs).cssFloat;
      t.style.marginLeft = '10px';
      document.querySelector('.hx-sort-dups').after(t);
    }
    eventsOption(); // hides our sort box while Events is on
    if (!document.querySelector('.hx-fold-all')) {
      const f = makeFoldAll();
      f.style.cssFloat = getComputedStyle(xs).cssFloat;
      document.querySelector('.hx-sort-lumi').after(f);
    }
    document.querySelector('.hx-fold-all').style.display = activeMode() ? '' : 'none';
  }

  // Clicks on our two buttons are caught before anything else on the page sees them
  // (the page's own scripts can act on these tag-shaped buttons and swallow the click)
  // "Chairman's first": caught before RSI's tag script, which could swallow the click or flip it back
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest && e.target.closest('.hx-sort-cc');
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    try { localStorage.setItem(CC_ON_KEY, ccOn() ? '0' : '1'); } catch { /* ignore */ }
    const show = () => { const tag = t.querySelector('.tag'); if (tag) tag.classList.toggle('on', ccOn()); };
    show();
    setTimeout(show, 0);
    apply();
  }, true);
  // "Show all duplicates": the same way
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest && e.target.closest('.hx-sort-dups, .hx-sort-lumi');
    if (!t) return;
    if (t.classList.contains('hx-sort-lumi')) {
      e.preventDefault();
      e.stopPropagation();
      try { localStorage.setItem(LUMI_KEY, showLumi() ? '0' : '1'); } catch { /* ignore */ }
      const tag = t.querySelector('.tag');
      if (tag) tag.classList.toggle('on', showLumi());
      apply();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    try { localStorage.setItem(DUPS_KEY, showDups() ? '0' : '1'); } catch { /* ignore */ }
    unstacked.clear();
    const show = () => { const tag = t.querySelector('.tag'); if (tag) tag.classList.toggle('on', showDups()); };
    show();
    setTimeout(show, 0);
    apply();
  }, true);
  // Per ship: only the ships you have paints for but don't own (off unless switched on)
  const NOSHIP_KEY = 'hx-sort-paints-no-ship';
  const showNoShip = () => localStorage.getItem(NOSHIP_KEY) === '1';
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest && e.target.closest('.hx-fold-all [data-hx-noship]');
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    try { localStorage.setItem(NOSHIP_KEY, showNoShip() ? '0' : '1'); } catch { /* ignore */ }
    apply();
  }, true);
  // "Fade missing": on unless switched off
  const FADE_KEY = 'hx-sort-fade-missing';
  function fadeMissing() { return localStorage.getItem(FADE_KEY) !== '0'; }
  document.documentElement.classList.toggle('hx-nofade', !fadeMissing());
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest && e.target.closest('.hx-fold-all [data-hx-fade]');
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    try { localStorage.setItem(FADE_KEY, fadeMissing() ? '0' : '1'); } catch { /* ignore */ }
    document.documentElement.classList.toggle('hx-nofade', !fadeMissing());
    t.querySelector('.tag').classList.toggle('on', fadeMissing());
  }, true);
  const EMPTY_KEY = 'hx-sort-empty-sets';
  const showEmpty = () => localStorage.getItem(EMPTY_KEY) === '1';
  const SET_RED_KEY = 'hx-sort-sets-incomplete';
  const showSetRed = () => showEmpty() && localStorage.getItem(SET_RED_KEY) === '1';
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest && e.target.closest('.hx-fold-all [data-hx-empty]');
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    if (activeMode() === 'events') { try { localStorage.setItem(EV_MISS_KEY, showEvMissing() ? '0' : '1'); } catch { /* ignore */ } }
    else if (activeMode() === 'ships') {
      // off -> on -> red (only paints for ships you don't own) -> off
      const [e1, n1] = showNoShip() ? ['0', '0'] : showEmpty() ? ['0', '1'] : ['1', '0'];
      try { localStorage.setItem(EMPTY_KEY, e1); localStorage.setItem(NOSHIP_KEY, n1); } catch { /* ignore */ }
    } else {
      // off -> blue (also the sets you have none of) -> red (only the sets not complete, the empty ones still grey) -> off
      const [e1, r1] = showSetRed() ? ['0', '0'] : showEmpty() ? ['1', '1'] : ['1', '0'];
      try { localStorage.setItem(EMPTY_KEY, e1); localStorage.setItem(SET_RED_KEY, r1); } catch { /* ignore */ }
    }
    apply();
  }, true);
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest && e.target.closest('.hx-fold-all [data-hx-fold]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const fold = btn.dataset.hxFold === '1';
    const f = folded();
    document.querySelectorAll('ul.list-items > li.hx-set-head').forEach((h) => {
      const want = h.dataset.defaultFold === '1' ? !fold : fold; // for folded-by-default sets the key means "opened"
      if (want) f.add(h.dataset.foldKey); else f.delete(h.dataset.foldKey);
    });
    try { localStorage.setItem(FOLD_KEY, JSON.stringify([...f])); } catch { /* ignore */ }
    apply();
  }, true);

  // "Fold all" / "Unfold all" for the groups (only while a grouping is chosen)
  function makeFoldAll() {
    const box = document.createElement('div');
    box.className = 'hx-fold-all';
    [['Fold all', true], ['Unfold all', false]].forEach(([text, fold]) => {
      const wrap = document.createElement('div');
      wrap.className = 'status-selector tag-wrapper';
      wrap.innerHTML = '<div class="tag"><div class="left"><div class="effect trans-02s trans-opacity"></div></div>'
        + '<div class="tag-content"><div class="effect trans-02s trans-opacity"></div><span class="text"></span></div></div>';
      wrap.querySelector('.text').textContent = text;
      wrap.title = fold ? 'Fold every group shut' : 'Open every group';
      wrap.dataset.hxFold = fold ? '1' : '0';
      box.appendChild(wrap);
    });
    // "Complete sets" only: also list the sets you have nothing of (off unless switched on)
    const e = document.createElement('div');
    e.className = 'status-selector tag-wrapper hx-empty-toggle';
    e.innerHTML = '<div class="tag"><div class="left"><div class="effect trans-02s trans-opacity"></div></div>'
      + '<div class="tag-content"><div class="effect trans-02s trans-opacity"></div><span class="text"></span></div></div>';
    e.querySelector('.text').textContent = "Sets I don't have";
    e.title = 'Also list every set you have none of (grey, folded)';
    e.dataset.hxEmpty = '1';
    box.appendChild(e);
    // the paints you don't have: faded (as they are by default) or shown as bright as the others
    const fm = e.cloneNode(true);
    fm.className = 'status-selector tag-wrapper hx-fade-toggle';
    delete fm.dataset.hxEmpty;
    fm.dataset.hxFade = '1';
    fm.querySelector('.text').textContent = 'Fade missing';
    fm.title = 'Fade the cards of the paints you don\'t have - click to show them as bright as the others';
    fm.querySelector('.tag').classList.toggle('on', fadeMissing());
    box.appendChild(fm);
    return box;
  }

  // A dropdown that looks like HangarXPLOR's (same markup, so RSI's/XPLOR's styling applies), with our own clicks
  function makeDropdown(xs) {
    const box = document.createElement('div');
    box.className = 'hx-sort';
    box.style.width = '185px';
    box.title = 'Extra sorting by SC Hangar Improvement';
    const sl = document.createElement('div');
    sl.className = 'selectlist';
    const arrow = document.createElement('div');
    arrow.className = 'arrow';
    const label = document.createElement('span');
    const ul = document.createElement('ul');
    ul.className = 'body';
    ul.style.display = 'none';
    box.dataset.paints = String(showsPaints());
    const cur = activeMode();
    modes().forEach(([v, text], i) => {
      const li = document.createElement('li');
      li.className = 'js-option option' + (i === 0 ? ' first' : '') + (v === cur ? ' selected' : '');
      li.setAttribute('rel', v);
      li.textContent = text;
      if (v === cur) label.textContent = text;
      li.addEventListener('mouseover', () => li.classList.add('hover'));
      li.addEventListener('mouseout', () => li.classList.remove('hover'));
      li.addEventListener('click', (e) => {
        e.stopPropagation();
        ul.querySelectorAll('li').forEach((o) => o.classList.remove('selected', 'hover'));
        li.classList.add('selected');
        ul.style.display = 'none';
        label.textContent = text;
        if (mode() !== v) { localStorage.setItem(MODE_KEY, v); apply(); }
      });
      ul.appendChild(li);
    });
    sl.append(arrow, label, ul);
    box.appendChild(sl);
    // 'block', not '': the page's CSS hides the list unless it is shown inline (like HangarXPLOR does)
    box.addEventListener('click', () => { ul.style.display = ul.style.display === 'none' ? 'block' : 'none'; });
    document.addEventListener('click', (e) => { if (!box.contains(e.target)) ul.style.display = 'none'; });
    // copy the float/margins of HangarXPLOR's box so it sits in the same row
    const cs = getComputedStyle(xs);
    box.style.cssFloat = cs.cssFloat;
    box.style.display = cs.display;
    box.style.marginLeft = cs.marginLeft;
    box.style.marginRight = cs.marginRight;
    return box;
  }

  // An on/off tag that looks like HangarXPLOR's LTI/Warbond toggles
  function makeToggle(cls = 'hx-sort-cc', text = "Chairman's first", title = "Chairman's Club items (from your Concierge page's Exclusive Store) first", isOn = ccOn) {
    const wrap = document.createElement('div');
    wrap.className = 'status-selector tag-wrapper ' + cls;
    wrap.title = title;
    wrap.innerHTML = '<div class="tag"><div class="left"><div class="effect trans-02s trans-opacity"></div></div>'
      + '<div class="tag-content"><div class="effect trans-02s trans-opacity"></div><span class="text"></span></div></div>';
    wrap.querySelector('.text').textContent = text;
    const tag = wrap.querySelector('.tag');
    const show = () => tag.classList.toggle('on', isOn());
    show();
    return wrap; // clicks: see the capture listener below
  }

  // ----- "(actual spent …)" under HangarXPLOR's "Total Spend" (which is really the pledge value) -----
  // RSI shows the real "Total spent" on the Billing page; read at most once an hour.
  const SPENT_KEY = 'hx-spent1';
  let spent = null;
  let spentLoading = false;
  async function loadSpent() {
    spentLoading = true;
    let c = null;
    try { c = JSON.parse(localStorage.getItem(SPENT_KEY) || 'null'); } catch { /* ignore */ }
    if (!c || Date.now() - c.t >= CC_AGE) {
      try {
        const r = await pageFetch(location.origin + '/en/account/billing', { credentials: 'include' });
        const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
        const line = [...doc.querySelectorAll('.spent-line')].find((l) => /total spent/i.test(l.textContent));
        const em = line && line.querySelector('em');
        const text = em ? em.textContent.replace(/\s+/g, ' ').trim() : '';
        if (text) { c = { t: Date.now(), text }; try { localStorage.setItem(SPENT_KEY, JSON.stringify(c)); } catch { /* ignore */ } }
      } catch (e) { console.warn('[hx-sort] could not read Total spent', e); }
    }
    spent = c && c.text ? c.text : '';
    ensureSpent();
  }
  function ensureSpent() {
    const cashes = document.querySelectorAll('.js-bulk-ui .value .cash');
    const total = cashes[cashes.length - 1]; // the last one is the hangar total (the first is "Selected" when any)
    if (!total || total.parentElement.querySelector('.hx-spent')) return;
    if (spent === null) { if (!spentLoading) loadSpent(); return; }
    if (!spent) return;
    const el = document.createElement('span');
    el.className = 'hx-spent';
    el.textContent = `(actual spent ${spent.replace(/\s*USD$/i, '')})`;
    el.title = 'Total spent on this account, from your RSI Billing page';
    // on its own line after the total's line break (inside the total, the break left an empty line)
    const br = total.nextElementSibling && total.nextElementSibling.tagName === 'BR' ? total.nextElementSibling : null;
    (br || total).after(el);
  }

  // ----- HangarXPLOR's search also finds what is INSIDE a pledge ("Golem" finds a pack with a Golem OX) -----
  // HangarXPLOR searches pledge names only. After it has drawn its results, we add the pledges (from its
  // full list) that have an item with all the searched words in its name, with a note saying what matched.
  const pageWin = window.wrappedJSObject || (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
  function inventory() {
    const out = [];
    try {
      const inv = pageWin.HangarXPLOR && pageWin.HangarXPLOR._inventory;
      if (inv) for (let i = 0; i < inv.length; i++) {
        try {
          const e = inv[i];
          let el = e && (e.querySelector ? e : (e[0] && e[0].querySelector ? e[0] : null)); // element or jQuery
          if (!el) continue;
          // Firefox: elements reached through wrappedJSObject are the page's own objects, and spreading their
          // node lists throws "Permission denied". XPCNativeWrapper gives the add-on's safe view of the same element.
          if (typeof XPCNativeWrapper === 'function') el = XPCNativeWrapper(el);
          [...el.querySelectorAll('.items .item .title')]; // throws here, not later, if it still can't be read
          out.push(el);
        } catch { /* skip this one */ }
      }
    } catch (e) { if (!inventory.warned) { inventory.warned = true; console.info('[hx-sort] cannot read HangarXPLOR\'s list:', e && e.message); } }
    return out;
  }
  // the words in HangarXPLOR's search box
  function searchWords() {
    const box = document.querySelector('#searchInput, input.js-custom-search');
    return plain((box && box.value) || '').split(' ').filter((w) => w.length >= 2);
  }
  // HangarXPLOR's "Your search returned no results." (inside the list, where it takes the first place in the grid)
  function noResultsEls(ul) {
    const scope = ul.parentElement || ul;
    return [...scope.querySelectorAll('li, div, p, h1, h2, h3, h4, h5, span')].filter((e) => !e.closest('.row') && !e.closest('.hx-inside-note')
      && /^your search returned no results\.?$/i.test(e.textContent.replace(/\s+/g, ' ').trim())).map((e) => {
      // the outermost element that holds only this message
      let top = e;
      while (top.parentElement && top.parentElement !== scope && top.parentElement !== ul && top.parentElement.textContent.trim() === e.textContent.trim()) top = top.parentElement;
      return top;
    });
  }
  function findInside(ul) {
    ul.querySelectorAll('.hx-inside-note').forEach((n) => n.remove());
    ul.querySelectorAll('.hx-base-only').forEach((n) => n.classList.remove('hx-base-only'));
    const words = searchWords();
    const found = () => { const any = !!ul.querySelector(':scope > li > .row'); noResultsEls(ul).forEach((e) => e.classList.toggle('hx-no-results-hidden', any)); };
    if (!words.length || xplorType() !== 'All') { found(); return; } // only on "All Types", so HangarXPLOR's own filter still counts
    const shown = new Set(ul.querySelectorAll(':scope > li'));
    inventory().forEach((li) => { try {
      const hits = [...li.querySelectorAll('.items .item .title')].map((t) => t.textContent.replace(/\s+/g, ' ').trim())
        .filter((name) => words.every((w) => name.toLowerCase().includes(w)));
      if (!hits.length) return;
      // the name you SEE (the card's title): an upgraded pledge's hidden name is its base pledge ("Drake Dragonfly
      // Black" for what is an Ursa now), so it must still say where the word was found
      const h3 = li.querySelector(':scope > .row .title-col h3');
      const own = (h3 ? h3.textContent : nameOf(li)).toLowerCase();
      if (words.every((w) => own.includes(w)) && shown.has(li)) return; // its own name has it: nothing to explain
      if (!shown.has(li)) ul.appendChild(li);
      const note = document.createElement('div');
      note.className = 'hx-inside-note';
      note.textContent = `Found inside this pledge: ${[...new Set(hits)].join(', ')}`;
      const row = li.querySelector(':scope > .row');
      (row || li).prepend(note);
    } catch { /* skip this one */ } });
    // HangarXPLOR also finds upgraded pledges by their BASE pledge ("Dragonfly" finds a Dragonfly upgraded to an
    // Ursa): say so on the card, and fade it - what was searched for isn't in it any more
    ul.querySelectorAll(':scope > li').forEach((li) => { try {
      if (li.querySelector('.hx-inside-note')) return;
      const row = li.querySelector(':scope > .row');
      const h3 = row && row.querySelector('.title-col h3');
      const title = (h3 ? h3.textContent : '').toLowerCase();
      const items = [...li.querySelectorAll('.items .item .title')].map((t) => t.textContent.toLowerCase()).join(' | ');
      if (words.every((w) => title.includes(w)) || words.every((w) => items.includes(w))) return;
      const base = [...li.querySelectorAll(':scope > .row > .basic-infos *')]
        .filter((el) => /^\s*base pledge\s*:\s*\S/i.test(el.textContent) && el.textContent.length < 160)
        .sort((a, b) => a.textContent.length - b.textContent.length)[0];
      const baseName = (base ? base.textContent.replace(/^\s*base pledge\s*:\s*/i, '') : nameOf(li)).replace(/\s+/g, ' ').trim();
      if (!words.every((w) => baseName.toLowerCase().includes(w))) return;
      const note = document.createElement('div');
      note.className = 'hx-inside-note hx-inside-base';
      note.textContent = `Found by its base pledge (${baseName}) - upgraded since, it isn't in this pledge any more`;
      (row || li).prepend(note);
      li.classList.add('hx-base-only');
    } catch { /* skip this one */ } });
    found(); // a pledge found inside: away with "no results" (it also pushed the card to the middle of the grid)
  }

  let busy = false;
  let timer = null;
  new MutationObserver((muts) => {
    ensureSpent(); // right away, so it doesn't blink when HangarXPLOR redraws its box
    if (busy) return;
    const ours = (n) => n.nodeType === 1 && (n.classList.contains('hx-reload-moved') || n.classList.contains('hx-set-head') || n.classList.contains('hx-missing') || n.classList.contains('hx-sort') || n.classList.contains('hx-sort-cc') || n.classList.contains('hx-sort-dups') || n.classList.contains('hx-sort-lumi') || n.classList.contains('hx-prefix') || n.classList.contains('hx-events-opt') || n.classList.contains('hx-fold-all') || n.classList.contains('hx-spent') || n.classList.contains('hx-col-pick') || n.classList.contains('hx-col-menu') || n.classList.contains('hx-dup-badge') || n.classList.contains('hx-cc-badge') || n.classList.contains('hx-inside-note') || n.classList.contains('hx-included') || n.classList.contains('hx-also-in') || n.classList.contains('hx-pw'));
    // changes made inside our own buttons, headings and cards never mean "sort again"
    const OUR_BOXES = '.hx-also-in, .hx-reload-moved, .hx-sort, .hx-sort-cc, .hx-sort-dups, .hx-sort-lumi, .hx-prefix, .hx-events-opt, .hx-fold-all, .hx-set-head, .hx-missing, .hx-spent, .hx-col-menu, .hx-cc-badge, .hx-dup-badge, .hx-inside-note, .hx-included';
    const inOurs = (m) => { const t = m.target.nodeType === 1 ? m.target : m.target.parentElement; return !!(t && t.closest && t.closest(OUR_BOXES)); };
    if (muts.every((m) => inOurs(m) || ([...m.addedNodes, ...m.removedNodes].length && [...m.addedNodes, ...m.removedNodes].every(ours)))) return;
    clearTimeout(timer);
    timer = setTimeout(() => { ensureUi(); apply(); }, 400);
  }).observe(document.body, { childList: true, subtree: true });
  ensureUi();
  apply();
  // the whole hangar (every pledge and what's in it), also for the store's "Owned" badges; at most every 15 minutes
  setTimeout(() => { if (hangarList === null && !hangarLoading) loadHangar(); }, 5000);

  // ----- HangarXPLOR's value box (bottom left): only the box itself, and as big as the room up to the cards -----
  // Its frame has lines reaching outside the box (dark blue); everything outside the box is cut away, and it is
  // scaled to fill the space between the left edge and the cards (on wide screens, where it sits in that corner).
  function fitBulk() {
    const box = document.querySelector('.js-bulk-ui');
    const inner = box && box.querySelector('.inner');
    const cards = document.querySelector('ul.list-items');
    if (!box || !inner || !cards) return;
    if (getComputedStyle(box).position !== 'fixed') { box.style.removeProperty('transform'); box.style.removeProperty('clip-path'); return; }
    const cur = parseFloat((getComputedStyle(box).transform.match(/matrix\(([^,]+)/) || [])[1]) || 1;
    // where the cards start: the leftmost card drawn (the list itself can start further left, under the box). Not the
    // first in the page: the groups put cards in another order than the page's, so that one can be in the 2nd column
    let card = null;
    cards.querySelectorAll(':scope > li').forEach((li) => {
      const r = li.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (!card || r.left < card.left)) card = r;
    });
    const br = box.getBoundingClientRect(), ir = inner.getBoundingClientRect(), cr = card || cards.getBoundingClientRect();
    if (!ir.width || !cr.width) return;
    const off = (ir.left - br.left) / cur, w = ir.width / cur;
    const H = br.height / cur, t0 = (ir.top - br.top) / cur; // the panel's height, and where the box starts in it
    // grow from the panel's bottom (it stays where it is) and from the visible box's own left edge
    const origin = `${off.toFixed(1)}px ${H.toFixed(1)}px`;
    if (box.style.getPropertyValue('transform-origin') !== origin) box.style.setProperty('transform-origin', origin, 'important');
    // as wide as up to the cards ...
    let k = (cr.left - 4 - ir.left) / w; // right up to the cards (4px between)
    // ... but never up over the menu: the box's top stays in the lower 88% of the window
    const room = br.bottom - window.innerHeight * 0.12;
    if (H - t0 > 0) k = Math.min(k, room / (H - t0));
    k = Math.max(0.6, Math.min(2, k));
    if (Math.abs(k - cur) > 0.01) box.style.setProperty('transform', `scale(${k.toFixed(3)})`, 'important');
    const say = `${k.toFixed(2)} (to the cards ${((cr.left - 4 - ir.left) / w).toFixed(2)}, height limit ${(H - t0 > 0 ? room / (H - t0) : 0).toFixed(2)}, box ${Math.round(ir.left)}-${Math.round(ir.right)}px, cards from ${Math.round(cr.left)}px)`;
    if (fitBulk.said !== say) { fitBulk.said = say; console.info('[hx-sort] value box scale', say); }
    // cut to the box (in its own, unscaled size)
    const t = (ir.top - br.top) / cur, l = off, r = (br.right - ir.right) / cur, b = (br.bottom - ir.bottom) / cur;
    const clip = `inset(${Math.max(0, t).toFixed(1)}px ${Math.max(0, r).toFixed(1)}px ${Math.max(0, b).toFixed(1)}px ${Math.max(0, l).toFixed(1)}px)`;
    if (box.style.getPropertyValue('clip-path') !== clip) box.style.setProperty('clip-path', clip, 'important');
  }
  window.addEventListener('resize', () => setTimeout(fitBulk, 50));
  setInterval(fitBulk, 1500);
  setTimeout(fitBulk, 800);
})();
