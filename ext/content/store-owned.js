// ==UserScript==
// @name         RSI Store – Owned labels & New/Limited first
// @namespace    stefanw1337
// @version      1.12.0
// @description  Marks store items you already own with an "Owned" label, so you don't buy them twice,
//               (a faded label when you have the ship with other insurance or paint),
//               and shows "New" items first, then "Limited" ones - across ALL pages of a store category.
//               The list of owned items is saved when you visit your hangar (My Gear → Pledges).
// @match        https://robertsspaceindustries.com/*
// @exclude      https://robertsspaceindustries.com/*account*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(() => {
  'use strict';

  // ----- Catch the store's own listing query (must run before the store starts) -----
  // The store asks its server for one page at a time. We copy that question and ask for every page.
  const pageWin = window.wrappedJSObject || window; // Firefox add-on: the page's own window
  // The category comes from the address: /browse/paints -> "paints", /browse/extras/gear -> "extras-gear"
  const pageFacet = () => {
    const m = location.pathname.match(/\/browse\/(.+?)\/?$/);
    return m ? m[1].replace(/\//g, '-') : null;
  };
  // Products (store sections) of each category, as the store asks for them. Learned from the store's
  // own requests, with these as a start so the first visit works too.
  const KNOWN_PRODUCTS = {
    'paints': [268], 'extras-standalone-ships': [72], 'extras-packs': [270],
    'extras-gear': [289], 'extras-add-ons': [3], 'extras-gift-cards': [60],
  };
  const PRODUCTS_KEY = 'hx-store-products';
  const learned = () => { try { return JSON.parse(localStorage.getItem(PRODUCTS_KEY) || '{}'); } catch { return {}; } };
  const GENERIC_HASH = '7c00a99d486ed837f63885c2b75122237059ee40e08c4d3012559ed1f983bce1'; // GetBrowseSkusByFilter

  const queryKey = (op) => {
    const v = JSON.parse(JSON.stringify(op.variables || {}));
    if (v.query) { delete v.query.page; delete v.query.limit; }
    return JSON.stringify(v);
  };
  const facetOf = (op) => {
    const f = op && op.variables && op.variables.query && op.variables.query.skus && op.variables.query.skus.filtersFromTags;
    return f && f.facetIdentifiers && f.facetIdentifiers.length === 1 ? f.facetIdentifiers[0] : null;
  };

  // The store's latest request for the category on screen (with the user's filters and sorting).
  // When moving between categories the store can send one more request for the category it is
  // leaving, so a request only counts if its category matches the address.
  let captured = null; // { path, op, key }
  function onBody(body) {
    if (typeof body !== 'string' || !body.includes('GetBrowseSkus')) return;
    let ops;
    try { ops = JSON.parse(body); } catch { return; }
    const op = (Array.isArray(ops) ? ops : [ops]).find((o) => o && /^GetBrowseSkus/.test(o.operationName));
    if (!op || !op.variables || !op.variables.query) return;
    const facet = facetOf(op);
    if (!facet || facet !== pageFacet()) return; // not the category on screen
    const products = op.variables.query.skus.products;
    if (Array.isArray(products) && products.length) {
      const l = learned();
      if (JSON.stringify(l[facet]) !== JSON.stringify(products)) {
        l[facet] = products;
        try { localStorage.setItem(PRODUCTS_KEY, JSON.stringify(l)); } catch { /* ignore */ }
      }
    }
    const key = queryKey(op);
    if (captured && captured.path === location.pathname && captured.key === key) return; // same listing (or our own requests)
    captured = { path: location.pathname, op: JSON.parse(JSON.stringify(op)), key };
    document.dispatchEvent(new CustomEvent('hx-store-query'));
  }

  // The listing to show for the page on screen: the store's own request if we caught one for this page,
  // otherwise the category's default listing (no filters, the store's normal order)
  function currentQuery() {
    const facet = pageFacet();
    if (!facet) return null;
    if (captured && captured.path === location.pathname) return captured;
    const products = learned()[facet] || KNOWN_PRODUCTS[facet];
    if (!products) return null;
    const op = {
      operationName: 'GetBrowseSkusByFilter',
      variables: { storeFront: 'pledge', query: {
        skus: { filtersFromTags: { tagIdentifiers: [], facetIdentifiers: [facet] }, products },
        sort: { field: 'weight', direction: 'desc' }, page: 1, limit: 20,
      } },
      extensions: { persistedQuery: { version: 1, sha256Hash: GENERIC_HASH } },
    };
    return { path: location.pathname, op, key: queryKey(op) };
  }
  try {
    const origFetch = pageWin.fetch;
    // Pass the page's own values straight back. Never hand the page our 'arguments' or 'this':
    // in the Firefox add-on they belong to the add-on's sandbox and the page may not read them.
    const hook = function (input, init) {
      try { onBody(init && init.body); } catch { /* never break the store */ }
      return init === undefined ? origFetch(input) : origFetch(input, init);
    };
    pageWin.fetch = typeof exportFunction === 'function' ? exportFunction(hook, pageWin) : hook;
  } catch { /* the per-page sorting below still works */ }

  // Requests sent as the page itself (Firefox add-on), or plain fetch (userscript)
  const pageFetch = (typeof content !== 'undefined' && content && content.fetch) ? content.fetch.bind(content) : fetch.bind(window);

  // ----- Chairman's Club (Concierge) store -----
  // The Concierge page has an "Exclusive Store" with Chairman's Club items. RSI only shows that page to
  // Concierge members (from $1,000 spent), so loading it is also the access check: no access = no section.
  // Read at most once an hour and kept in this browser.
  const CC_KEY = 'hx-concierge2';
  const CC_AGE = 60 * 60 * 1000;
  const CC_FACET = { 'paints': 'paints', 'standalone ships': 'extras-standalone-ships', 'packs': 'extras-packs',
    'package': 'extras-packs', 'gear': 'extras-gear', 'add-ons': 'extras-add-ons' };
  let ccPromise = null;
  function concierge() {
    if (ccPromise) return ccPromise;
    ccPromise = (async () => {
      let c = null;
      try { c = JSON.parse(localStorage.getItem(CC_KEY) || 'null'); } catch { /* ignore */ }
      if (c && Date.now() - c.t < (c.access ? CC_AGE : 5 * 60 * 1000)) return c;
      try {
        const r = await pageFetch(location.origin + '/en/account/concierge', { credentials: 'include' });
        const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
        const sec = doc.querySelector('#c-section--store');
        const items = sec ? [...sec.querySelectorAll('.product-item')].map((p) => {
          const a = p.querySelector('a[href]');
          const t = p.querySelector('.info .title');
          const span = t && t.querySelector('span');
          const cat = span ? span.textContent.replace(/^\s*[-–]\s*/, '').trim() : '';
          const name = t ? t.textContent.replace(span ? span.textContent : '', '').replace(/\s+/g, ' ').trim() : '';
          const price = p.querySelector('.final-price');
          const img = p.querySelector('img');
          const cart = p.querySelector('[data-sku]');
          return {
            name, cat, url: a ? new URL(a.getAttribute('href'), location.origin).pathname : '',
            img: img ? new URL(img.getAttribute('src'), location.origin).href : '',
            cents: price ? +price.dataset.value || 0 : 0, sku: cart ? cart.dataset.sku : '',
          };
        }).filter((x) => x.name && x.url) : [];
        const denied = /access denied/i.test(doc.title || '');
        if (!sec && !denied) {
          // Not "Access denied", but no store either: signed out right now, or RSI changed the page.
          // Keep what we knew (a sign-out must not take the Chairman's Club menu away), and ask again soon.
          console.info('[hx-store] Concierge store not found on the page (signed out?) - keeping the last result');
          const keep = c && c.access ? { ...c, t: Date.now() - CC_AGE + 5 * 60 * 1000 } : { t: Date.now(), access: false, items: [] };
          try { localStorage.setItem(CC_KEY, JSON.stringify(keep)); } catch { /* ignore */ }
          return keep;
        }
        c = { t: Date.now(), access: !!sec, items };
        console.info('[hx-store] Concierge store:', sec ? items.length + ' items' : 'no access');
        try { localStorage.setItem(CC_KEY, JSON.stringify(c)); } catch { /* ignore */ }
        return c;
      } catch (e) {
        console.warn('[hx-store] could not read the Concierge store', e);
        return c || { t: 0, access: false, items: [] };
      }
    })();
    return ccPromise;
  }
  let ccData = null;

  // Concierge items as store results, for the cards
  const ccAsResource = (x) => ({
    id: 'cc-' + (x.sku || x.url), name: x.name, title: x.name, url: x.url, subtitle: x.cat,
    media: { thumbnail: { storeSmall: x.img } }, imageComposer: [],
    price: { amount: x.cents, discounted: null }, tags: [{ name: "Chairman's Club" }],
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

  function start() {
  const normName = (t) => t.toLowerCase().replace(/[‘’´`]/g, "'").replace(/[“”]/g, '"')
    .replace(/[^a-z0-9]+/g, ' ').trim();

  let owned = new Set();
  let ownedWords = new Set(); // the same names with their words sorted
  // Ships you have: only what is under "Ships" in a pledge - not a name reservation, poster or paint for a ship
  // ("600i Name Reservation" and a 600i paint are not a 600i)
  let ownedShips = new Set(), ownedShipWords = new Set(), shipsKnown = false;
  // Also every pledge and every item in it, as the hangar script read them from your hangar pages
  // ('hx-hangar-items3': [{ name, items, title, upgraded }]) - complete even when HangarXPLOR's list couldn't be read
  const PLEDGE_KIND = /^(standalone ships?|packages?|paints?|skins?|gear|add-?ons?|upgrades?|combos?|bundles?)$/i;
  // Paints: "F7 Hornet Mk II - Blacksmith Paint" in the store is "F7C Hornet Mk II - Blacksmith Paint" in the hangar.
  // Same paint name, and one ship name's words (F7C/F7A counted as F7) all in the other's.
  const shipWords = (t) => normName(t).split(' ').filter(Boolean).map((w) => w.replace(/^([a-z]*\d+)[a-z]$/, '$1'));
  function paintOf(raw) {
    let parts = (raw || '').replace(/\s*\(.*?\)\s*$/, '').split(/\s+[-–]\s+/);
    if (parts.length > 1 && PLEDGE_KIND.test(parts[0].trim())) parts = parts.slice(1);
    if (parts.length < 2 || !/\b(paint|livery|skin)\b/i.test(parts[parts.length - 1])) return null;
    return { paint: normName(parts[parts.length - 1]), ship: shipWords(parts.slice(0, -1).join(' ')) };
  }
  let ownedPaints = new Map(); // paint name -> [ship words]
  function ownsPaint(text) {
    const me = paintOf(text);
    if (!me) return false;
    return (ownedPaints.get(me.paint) || []).some((sh) => sh.every((w) => me.ship.includes(w)) || me.ship.every((w) => sh.includes(w)));
  }
  // What you bought lately: the hangar list above is only read on the hangar page, so the first hangar page
  // (newest pledges) is also read from here, at most every 2 minutes - something just bought shows as Owned.
  const RECENT_KEY = 'hx-store-recent1';
  async function loadRecent() {
    let c = null;
    try { c = JSON.parse(localStorage.getItem(RECENT_KEY) || 'null'); } catch { /* ignore */ }
    if (c && Date.now() - c.t < 2 * 60 * 1000) return;
    try {
      const r = await pageFetch(`${location.origin}/en/account/pledges?page=1&pagesize=50`, { credentials: 'include' });
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      const list = [...doc.querySelectorAll('ul.list-items > li')].map((li) => ({
        name: ((li.querySelector('input.js-pledge-name') || {}).value || '').trim(),
        title: ((li.querySelector('.title-col h3') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
        upgraded: !!li.querySelector('a.js-upgrade-log') || /base pledge\s*:/i.test((li.querySelector('.basic-infos') || {}).textContent || ''),
        items: [...li.querySelectorAll('.items .item .title')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean),
      })).filter((x) => x.name);
      if (!list.length && !doc.querySelector('ul.list-items')) return; // not signed in, or not a hangar page
      localStorage.setItem(RECENT_KEY, JSON.stringify({ t: Date.now(), list }));
      loadOwned(); scan();
    } catch (e) { console.info('[hx-store] newest pledges not read', e && e.message); }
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
  const HANGAR_KEY = 'hx-hangar-items3';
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
  // The saved list of every pledge in the hangar, read again when the hangar has changed (true: it was read again)
  let hangarReading = null;
  function ensureHangar() {
    if (hangarReading) return hangarReading;
    hangarReading = (async () => {
      const now = await hangarNow();
      let c = null;
      try { c = JSON.parse(localStorage.getItem(HANGAR_KEY) || 'null'); } catch { /* ignore */ }
      if (c && c.list && c.v === 4 && (now ? c.sig === now : Date.now() - c.t < 6 * 3600 * 1000)) return false; // (v4: every page read, a failed page tried again)
      const list = [];
      const seen = new Set();
      let last = 1;
      for (let page = 1; page <= 500; page++) {
        const doc = await hangarPage(page);
        if (page === 1) last = lastPageOf(doc);
        let added = 0;
        doc.querySelectorAll('ul.list-items > li').forEach((li) => {
          const id = (li.querySelector('input.js-pledge-id') || {}).value || '';
          if (id && seen.has(id)) return;
          if (id) seen.add(id);
          const name = ((li.querySelector('input.js-pledge-name') || {}).value || '').trim();
          if (!name) return;
          const items = [...li.querySelectorAll('.items .item .title')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
          const ships = [...li.querySelectorAll('.items .item')]
            .filter((it) => /^(ship|vehicle)$/i.test(((it.querySelector('.kind') || {}).textContent || '').trim()))
            .map((it) => ((it.querySelector('.title') || {}).textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
          const h3 = li.querySelector('.title-col h3');
          const title = h3 ? h3.textContent.replace(/\s+/g, ' ').trim() : name;
          const upgraded = !!li.querySelector('a.js-upgrade-log') || /base pledge\s*:/i.test((li.querySelector('.basic-infos') || {}).textContent || '');
          const mv = ((li.querySelector(':scope > .row') || li).textContent || '').match(/melt\s*value\s*:?\s*\$\s*([\d,]+(?:\.\d+)?)/i);
          list.push({ name, items, ships, title, upgraded, melt: mv ? parseFloat(mv[1].replace(/,/g, '')) : null });
          added++;
        });
        if (!added && page >= last) break; // past the last page
      }
      try { localStorage.setItem(HANGAR_KEY, JSON.stringify({ v: 4, by: 'list', t: Date.now(), list, sig: now })); } catch { /* full */ }
      return true;
    })().catch(() => false).finally(() => { hangarReading = null; });
    return hangarReading;
  }
  const ownedFrom = new Map(); // name -> the pledge it is in (for the badge's tooltip)
  function hangarNames() {
    const out = [];
    const push = (n, p) => { const k = normName(n || ''); out.push(k); if (k && !ownedFrom.has(k)) ownedFrom.set(k, p.title || p.name); };
    try {
      const c = JSON.parse(localStorage.getItem('hx-hangar-items3') || 'null');
      let r = null;
      try { r = JSON.parse(localStorage.getItem(RECENT_KEY) || 'null'); } catch { /* ignore */ }
      // (the newest pledges count only when read after the full list - read before it, they may be melted since)
      [...(c && c.list || []), ...(r && r.list && !(c && c.t >= r.t) ? r.list : [])].map((p) => (p.upgraded ? { ...p, name: p.title || '' } : p)).forEach((p) => {
        // (an upgraded pledge counts by its current name, not the base pledge it once was)
        push(p.name, p);
        let parts = (p.name || '').split(/\s+[-–]\s+/);
        if (parts.length > 1 && PLEDGE_KIND.test(parts[0].trim())) push(parts.slice(1).join(' - '), p);
        (p.items || []).forEach((n) => push(n, p));
        if (p.ships) { shipsKnown = true; p.ships.forEach((n) => { const k = normName(n || ''); if (k.length > 1) { ownedShips.add(k); if (!ownedFrom.has(k)) ownedFrom.set(k, p.title || p.name); } }); }
        [p.name, ...(p.items || [])].forEach((n) => {
          const x = paintOf(n);
          if (!x) return;
          if (!ownedPaints.has(x.paint)) ownedPaints.set(x.paint, []);
          ownedPaints.get(x.paint).push(x.ship);
        });
      });
    } catch { /* ignore */ }
    return out.filter((n) => n.length > 2);
  }
  function loadOwned() {
    ownedFrom.clear();
    ownedPaints = new Map();
    ownedShips = new Set(); shipsKnown = false;
    // The hangar read in full (the hangar page reads every pledge, every 15 min): that is what you have now. The names
    // seen on the hangar page (hx-owned2) were only ever added to - a ship melted or upgraded away stayed "owned" - so
    // they count only when there is no full read from the last 2 days
    let full = false;
    try { const c = JSON.parse(localStorage.getItem('hx-hangar-items3') || 'null'); full = !!(c && c.list && c.list.length && Date.now() - (c.t || 0) < 2 * 86400000); } catch { /* ignore */ }
    try { owned = new Set(full ? [] : (JSON.parse(localStorage.getItem('hx-owned2') || '{}').names) || []); }
    catch { owned = new Set(); }
    hangarNames().forEach((n) => owned.add(n));
    ownedWords = new Set([...owned].map((n) => n.split(' ').filter(Boolean).sort().join(' ')));
    ownedShipWords = new Set([...ownedShips].map((n) => n.split(' ').filter(Boolean).sort().join(' ')));
  }
  loadOwned();
  loadRecent();
  ensureHangar().then((changed) => { if (changed) { loadOwned(); rescan(); } });
  window.addEventListener('storage', (e) => { if (e.key === 'hx-owned2' || e.key === 'hx-hangar-items3') { loadOwned(); rescan(); } });

  const style = document.createElement('style');
  style.textContent = `
    .hx-owned-host { position: relative !important; }
    .hx-owned {
      position: absolute; top: 0; right: 0; z-index: 5; pointer-events: auto; cursor: help; /* (its tooltip says where it is) */
      padding: 3px 10px 4px 14px; font: 700 12px/1.2 system-ui, sans-serif; letter-spacing: .3px; color: #fff;
      background: linear-gradient(90deg, #cd222c, #a3191f);
      clip-path: polygon(0 0, 100% 0, 100% 100%, 8px 100%, 0 calc(100% - 8px)); /* cut lower-left corner */
      box-shadow: 0 1px 4px rgba(0, 0, 0, .4);
    }
    /* Ship owned, but not this exact edition */
    .hx-owned.hx-owned-partial { opacity: .55; filter: saturate(.6); box-shadow: none; }

    .hx-orig-hidden, .hx-all-on .orion-c-pagination { display: none !important; }
    .hx-allbar { display: flex; gap: 14px; align-items: center; justify-content: center; flex-wrap: wrap;
      margin: 0 0 16px; font: 13px/1.4 system-ui, sans-serif; color: #9fb3c8; }
    .hx-allbar button { background: none; border: 1px solid #2c4a63; color: #25e4ff; padding: 3px 10px;
      font: inherit; cursor: pointer; }
    .hx-allbar button:hover { border-color: #25e4ff; }
    .hx-allgrid .c-skuCard__actions { display: none !important; }
    .hx-allgrid .c-skuCard.hx-unavailable { opacity: .4; filter: grayscale(.7); }
    /* "Hide Warbond": the cards with the store's Warbond tag */
    html.hx-hide-wb .c-skuCard.hx-wb { display: none !important; }
    .hx-wishtag { position: absolute; top: 8px; left: 8px; z-index: 5; padding: 2px 8px; border-radius: 3px; background: #ffd34d; color: #1a1206;
      font: 700 11px/1.5 system-ui, sans-serif; pointer-events: auto; }
    .hx-allbar button.hx-wb-btn.hx-on { border-color: #e8a54a; color: #e8a54a; }
    /* the cart page: empty the cart, also what RSI keeps in it but doesn't show (a buy-back) */
    .hx-cartfix { position: fixed; top: 96px; right: 24px; z-index: 9999; max-width: 340px; padding: 12px 14px; background: #0b2033;
      border: 1px solid #1f5674; box-shadow: 0 4px 16px rgba(0, 0, 0, .5); color: #c9d8e6; font: 13px/1.45 system-ui, sans-serif; }
    .hx-cartfix b { color: #fff; }
    .hx-cartfix button { margin-top: 8px; background: none; border: 1px solid #25e4ff; color: #25e4ff; padding: 5px 12px; font: inherit; cursor: pointer; }
    .hx-cartfix button.hx-sure { border-color: #e8a54a; color: #e8a54a; }
    .hx-cartfix .hx-cf-note { margin-top: 6px; color: #8fa7bd; font-size: 12px; }
    /* Chairman's Club page (#chairmans-club on a store listing) */
    html.hx-cc-page .browsePage-cardStack__wrapper > :not(.hx-ccbar):not(.hx-ccgrid),
    html.hx-cc-page .m-storeBanner__content > :not(.hx-cc-title) { display: none !important; }
    .hx-ccbar { display: flex; gap: 14px; align-items: center; justify-content: center; flex-wrap: wrap;
      margin: 0 0 16px; font: 13px/1.4 system-ui, sans-serif; color: #c9bba6; }
    .hx-ccbar button { background: none; border: 1px solid #8f816d; color: #e0d2bc; padding: 3px 10px; font: inherit; cursor: pointer; }
    .hx-ccbar button:hover { border-color: #e0d2bc; }
    /* Banner at the bottom of the store's menus */
    .hx-cc-menu { position: relative; display: flex; align-items: center; justify-content: center; height: 130px;
      background: #f0f0f0 url("https://cdn.robertsspaceindustries.com/static/images/account/concierge/BG_01_Left.jpg") left center / auto 100% no-repeat;
      text-decoration: none !important; overflow: hidden; }
    .hx-cc-menu img { position: absolute; left: 24px; top: 50%; transform: translateY(-50%); height: 104px; width: auto; }
    .hx-cc-menu span { display: flex; flex-direction: column; align-items: center; color: #a79b8a;
      font-family: "univia-pro", "Electrolize", Arial, sans-serif; text-transform: uppercase; text-align: center; }
    .hx-cc-menu small { font-size: 15px; letter-spacing: 4.3px; font-weight: 300; }
    .hx-cc-menu b { font-size: 30px; letter-spacing: 9px; font-weight: 400; line-height: 1.25; }
    .hx-cc-menu i { font-size: 11px; letter-spacing: 1.6px; text-transform: none; font-style: normal; }
    .hx-cc-menu em { font-size: 11px; letter-spacing: 1.6px; text-transform: none; }
    .hx-cc-menu em::before, .hx-cc-menu em::after { content: ""; display: inline-block; vertical-align: middle;
      width: 50px; height: 1px; margin: 0 10px; background: #a79b8a; }
    .hx-cc-menu:hover b { color: #8f816d; }
    .hx-tag-cc, .hx-tag-cc * { background: #8f816d !important; border-color: #8f816d !important; color: #14110c !important; }
  `;
  (document.head || document.documentElement).appendChild(style);

  // The picture of a store card: the nearest <img> or background-image element around the title
  function cardImage(titleEl) {
    let node = titleEl;
    for (let i = 0; i < 8 && node && node !== document.body; i++, node = node.parentElement) {
      const img = node.querySelector('img, [style*="background-image"]');
      if (img) {
        const r = node.getBoundingClientRect();
        if (r.width > 900) return null; // gone too far up (a whole list)
        return img.tagName === 'IMG' ? img.parentElement : img;
      }
    }
    return null;
  }

  // A ship card in the store: "Arrow - 10 Year", "Perseus - Best in Show 2956 Edition"...
  // The first part is the ship; later parts are the edition (insurance, paint) or a variant.
  // Word order can differ from the hangar ("F7C-S Hornet Ghost Mk II"), so words are compared as a set.
  const SHIP_CARD = /ship|vehicle/i;
  const SAME_SHIP_EXTRA = /^(lti|ltl|\d+\s*(year|month|y|mo)s?\b.*|.*\binsurance\b.*|.*\b(paint|livery|skin)\b.*|(\d{4}\s+)?best in show\b.*|bis\b.*|warbond( edition)?|standard( edition)?)$/i;
  const wordKey = (n) => n.split(' ').filter(Boolean).sort().join(' ');
  function shipMatch(text, el) {
    const card = el.closest('.c-skuCard');
    const cat = card && card.querySelector('.a-skuContentCategory__label');
    if (!cat || !SHIP_CARD.test(cat.textContent)) return false;
    const parts = text.replace(/\s*\(.*?\)\s*$/, '').split(/\s+[-–]\s+/);
    for (let k = parts.length; k >= 1; k--) {
      // Only insurance and paint may differ ("Arrow - 10 Year", "Perseus - Best in Show 2956 Edition").
      // Anything else after the name is a variant ("F7C-S Hornet Mk II - Ghost"): another ship, so no label.
      if (k < parts.length && !SAME_SHIP_EXTRA.test(parts[k].trim())) break;
      if ((shipsKnown ? ownedShipWords : ownedWords).has(wordKey(normName(parts.slice(0, k).join(' '))))) return true;
    }
    return false;
  }

  function addBadge(host, partial, from, why) {
    const old = host.querySelector(':scope > .hx-owned');
    if (old) {
      if (!old.classList.contains('hx-owned-partial') || partial) return; // keep what's there
      old.remove(); // the exact pledge beats "you have the ship"
    }
    host.classList.add('hx-owned-host');
    const badge = document.createElement('span');
    badge.className = 'hx-owned' + (partial ? ' hx-owned-partial' : '');
    badge.textContent = 'Owned';
    badge.title = (partial
      ? 'You have this ship, but not this exact edition (the insurance or paint differs)'
      : 'You already have this in your hangar') + (from ? ` - in: ${from}` : ' (seen in a pledge window on the hangar page)');
    host.appendChild(badge);
  }

  // (a name reservation neither: it comes with many packs - and its line has no picture of its own, so the label went
  // on the nearest one, a ship's)
  const NOT_WORTH = /\b(insurance|lti|hangar|hangars)\b|^\s*\d+\s*(months?|years?|mo)\b|\bname\s+reservation\b/i;
  // The labels again from the start (the hangar has changed: something may not be yours any more)
  function rescan() {
    document.querySelectorAll('.hx-owned').forEach((b) => b.remove());
    document.querySelectorAll('.hx-owned-host').forEach((h) => h.classList.remove('hx-owned-host'));
    scan();
    try { packScan(); } catch { /* defined further down; called again by the page's changes */ }
  }
  function scan() {
    if (!owned.size) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const text = n.textContent.trim();
      if (text.length < 3 || text.length > 90) continue;
      // insurance and hangars come with most pledges: "Owned" on them says nothing
      if (NOT_WORTH.test(text)) continue;
      const el = n.parentElement;
      if (!el || el.closest('.hx-owned, script, style, nav, header, footer')) continue;
      let partial = false;
      // a ship in a pack's ship list ("ship: 600i Touring Module"): owned only if a pledge has it under Ships
      const lineText = ((el.closest('p, li, dd, td, div') || el).textContent || '').trim();
      if (shipsKnown && /^ship\s*:/i.test(lineText)) {
        const k = normName(text);
        if (/^ship\s*:?$/i.test(text) || !(ownedShips.has(k) || ownedShipWords.has(wordKey(k)))) continue;
        const host = cardImage(el);
        if (host) addBadge(host, false, ownedFrom.get(k), `ship line: ${text}`);
        continue;
      }
      if (!owned.has(normName(text)) && !ownsPaint(text)) {
        if (!shipMatch(text, el)) continue;
        partial = true;
      }
      const host = cardImage(el);
      if (host) addBadge(host, partial, ownedFrom.get(normName(text)), `${text} [${owned.has(normName(text)) ? 'name' : ownsPaint(text) ? 'paint' : 'ship words'}; line: ${lineText.slice(0, 40)}]`);
    }
  }

  // ----- Packs and sets (armor in parts, gear packs): "Owned" when you have every part, faded when only some -----
  // The parts are listed on the item's own page ("Includes"); they are remembered per page, so the store's lists
  // can mark the same pack once its page has been opened.
  const PACK_KEY = 'hx-store-pack-parts1';
  const packParts = () => { try { return JSON.parse(localStorage.getItem(PACK_KEY) || '{}'); } catch { return {}; } };
  const pageKey = (u) => (u || '').replace(/^https?:\/\/[^/]+/, '').replace(/^\/[a-z]{2}(?=\/)/, '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
  const partOwned = (n) => {
    const k = normName(n);
    return owned.has(k) || ownedWords.has(wordKey(k)) || ownsPaint(n) || ownedShips.has(k);
  };
  function packBadge(host, parts, where) {
    const have = parts.filter(partOwned);
    const old = host.querySelector(':scope > .hx-owned.hx-pack');
    const want = have.length ? `${have.length}/${parts.length}` : '';
    if (old && old.dataset.n === want) return;
    if (old) old.remove();
    if (!have.length) return;
    // (a plain "Owned" from the pack's own name stays: that is the exact pledge)
    const plain = host.querySelector(':scope > .hx-owned:not(.hx-pack)');
    if (plain && !plain.classList.contains('hx-owned-partial')) return;
    if (plain) plain.remove();
    const all = have.length === parts.length;
    host.classList.add('hx-owned-host');
    const b = document.createElement('span');
    b.className = 'hx-owned hx-pack' + (all ? '' : ' hx-owned-partial');
    b.dataset.n = want;
    b.textContent = all ? 'Owned' : `Owned ${have.length}/${parts.length}`;
    b.title = all ? `You have every part of this (${parts.length})${where ? '' : ''}`
      : `You have ${have.length} of its ${parts.length} parts: ${have.join(', ')}\nMissing: ${parts.filter((x) => !partOwned(x)).join(', ')}`;
    host.appendChild(b);
  }
  function packScan() {
    if (!owned.size) return;
    // the item's own page: its "Includes" list
    const lis = [...document.querySelectorAll('.c-pledgeListItem__content li.item')];
    if (lis.length) {
      const parts = [...new Set(lis.map((l) => l.textContent.replace(/\s+/g, ' ').trim()).filter((n) => n && !NOT_WORTH.test(n)))];
      if (parts.length > 1) {
        const k = pageKey(location.pathname);
        const all = packParts();
        if (JSON.stringify(all[k]) !== JSON.stringify(parts)) { all[k] = parts; try { localStorage.setItem(PACK_KEY, JSON.stringify(all)); } catch { /* full */ } }
        const big = [...document.querySelectorAll('img')].filter((i) => i.getBoundingClientRect().width > 400 && !i.closest('.c-skuCard'))[0];
        // on the picture show itself (its slides fade in and out: a badge on one slide is hidden with it)
        const host = big && (big.closest('.orion-c-slideShow, .swiper') || big.parentElement);
        if (host) packBadge(host, parts);
      }
    }
    // the store's lists: the cards of packs whose page has been opened
    const known = packParts();
    document.querySelectorAll('.c-skuCard').forEach((card) => {
      const a = card.querySelector('a[href]');
      const parts = a && known[pageKey(a.getAttribute('href'))];
      if (!parts) return;
      const img = card.querySelector('.c-skuCard__imageContainer') || card.querySelector('img') && card.querySelector('img').parentElement;
      if (img) packBadge(img, parts);
    });
  }

  // ----- "New" items first, then "Limited" ones -----
  // Uses CSS 'order', so the store's own list isn't rebuilt (that could upset the store's scripts).
  // Used on store pages that aren't a browse listing, and when the all-pages view is switched off.
  const TAGS = [
    { re: /^new$/i, order: -2 },
    { re: /^limited( time)?$|^limited edition$/i, order: -1 },
  ];

  // The card = the ancestor that is one of several similar siblings in a list/grid
  function cardOf(el) {
    for (let node = el; node && node.parentElement && node !== document.body; node = node.parentElement) {
      const p = node.parentElement;
      const same = [...p.children].filter((c) => c.tagName === node.tagName && c.className === node.className);
      if (same.length >= 3) return node;
    }
    return null;
  }

  function sortCards() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const best = new Map(); // card -> lowest order found in it
    let n;
    while ((n = walker.nextNode())) {
      const text = n.textContent.trim();
      if (!text || text.length > 20) continue;
      const tag = TAGS.find((x) => x.re.test(text));
      if (!tag) continue;
      const card = n.parentElement && !n.parentElement.closest('nav, header, footer, .hx-owned') && cardOf(n.parentElement);
      if (!card) continue;
      // never in a carousel: its slides are placed by their position, so a new order hides them
      if (card.closest('.swiper, .swiper-wrapper, [class*="arousel"], [class*="lider"]')) continue;
      best.set(card, Math.min(best.get(card) ?? 0, tag.order));
    }
    best.forEach((order, card) => {
      if (card.style.order !== String(order)) card.style.order = String(order);
    });
  }

  // ----- All pages: fetch the whole category, sort it, and show it as one grid -----
  const ALL_KEY = 'hx-store-all';
  // Chairman's Club items mixed into the store's own sections (they have their own page): off unless switched on
  const CC_MIX_KEY = 'hx-store-cc-mix';
  // ----- The cart page: "Empty cart", also the part RSI doesn't show -----
  // After a buy-back RSI can keep it in the cart where the page doesn't show it (the "express cart" its buy-back
  // uses); adding anything then fails with "Invalid Buy-Back SKU" while the cart says it is empty. Logging out and
  // in cleared it; this empties both carts with the store's own requests.
  async function gql(operationName, query, variables = { storeFront: 'pledge' }) {
    const tok = (document.cookie.match(/(?:^|;\s*)Rsi-Token=([^;]+)/) || [])[1];
    const res = await pageFetch(location.origin + '/graphql', {
      method: 'POST', credentials: 'include',
      // (changes need the page's CSRF token, as the store's own requests send it)
      headers: { 'content-type': 'application/json', 'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') || {}).content || '',
        ...(tok ? { 'X-Rsi-Token': decodeURIComponent(tok) } : {}) },
      body: JSON.stringify([{ operationName, variables, query }]),
    });
    const j = await res.json();
    if (j && j[0] && j[0].errors && j[0].errors.length) throw new Error(j[0].errors.map((e) => e.message).join('; '));
    return j && j[0] && j[0].data;
  }
  let cartFixFor = null;
  async function cartFix() {
    if (!/\/store\/pledge\/cart\b/.test(location.pathname)) { document.querySelectorAll('.hx-cartfix').forEach((b) => b.remove()); cartFixFor = null; return; }
    if (cartFixFor === location.href && document.querySelector('.hx-cartfix')) return;
    cartFixFor = location.href;
    document.querySelectorAll('.hx-cartfix').forEach((b) => b.remove());
    const box = document.createElement('div');
    box.className = 'hx-cartfix';
    const info = document.createElement('div');
    info.textContent = 'Checking the cart…';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Empty cart (also hidden items)';
    const note = document.createElement('div');
    note.className = 'hx-cf-note';
    note.textContent = 'For "Invalid Buy-Back SKU" when the cart looks empty';
    box.append(info, btn, note);
    document.body.appendChild(box);
    const look = async () => {
      try {
        const d = await gql('ExpressCart', 'query ExpressCart($storeFront: String) { store(name: $storeFront) { expressCart { id lineItems { id qty sku { id title } } } cart { lineItemsQties isBuyBack } } }');
        const ex = (d && d.store && d.store.expressCart && d.store.expressCart.lineItems) || [];
        const n = (d && d.store && d.store.cart && d.store.cart.lineItemsQties) || 0;
        // a cart marked as a buy-back takes only that one buy-back: anything else is "Invalid Buy-Back SKU"
        const bb = !!(d && d.store && d.store.cart && d.store.cart.isBuyBack);
        info.textContent = '';
        const b = document.createElement('b');
        b.textContent = bb ? 'Your cart is stuck as a buy-back cart - that is what gives "Invalid Buy-Back SKU". Empty it:'
          : ex.length ? `Hidden in the cart: ${ex.map((x) => (x.sku && x.sku.title) || 'an item').join(', ')}` : 'Nothing hidden in the cart';
        info.append(b, document.createTextNode(` · ${n} item${n === 1 ? '' : 's'} in the cart itself`));
        if (bb) box.style.borderColor = '#e8a54a';
      } catch (e) { info.textContent = 'Could not read the cart'; }
    };
    look();
    btn.addEventListener('click', async () => {
      if (!btn.classList.contains('hx-sure')) { btn.classList.add('hx-sure'); btn.textContent = 'Click again to empty the cart'; return; }
      btn.disabled = true;
      btn.textContent = 'Emptying…';
      const out = [];
      try { await gql('ClearCartMutation', 'mutation ClearCartMutation($storeFront: String) { store(name: $storeFront) { cart { mutations { clear } } } }'); out.push('cart'); } catch (e) { console.warn('[hx-store] clear cart', e); }
      try { await gql('ClearExpressCartMutation', 'mutation ClearExpressCartMutation($storeFront: String) { tycoon_expressCart_clear(storeFront: $storeFront) }'); out.push('hidden items'); } catch (e) { console.warn('[hx-store] clear express cart', e); }
      btn.textContent = out.length ? `Emptied (${out.join(' and ')}) - reloading` : 'Could not empty it - log out and in instead';
      if (out.length) setTimeout(() => location.reload(), 1200);
    });
  }
  // Paints on your wishlist (☆ on the hangar's Missing cards): marked in the store
  function markWished() {
    let w;
    try { w = new Set(JSON.parse(localStorage.getItem('hx-paint-wish') || '[]')); } catch { w = new Set(); }
    document.querySelectorAll('.c-skuCard').forEach((card) => {
      const t = card.querySelector('.c-skuCard__skuTitle');
      const n = t ? normName(t.textContent).replace(/^(paints?|skins?)\s+/, '') : '';
      const on = !!n && w.has(n);
      const host = card.querySelector('.c-skuCard__imageContainer') || (card.querySelector('img') && card.querySelector('img').parentElement);
      const had = host && host.querySelector(':scope > .hx-wishtag');
      if (on && host && !had) {
        const b = document.createElement('span');
        b.className = 'hx-wishtag';
        b.textContent = '★ Wishlist';
        b.title = 'On your paint wishlist (☆ on the hangar\'s Missing cards)';
        host.classList.add('hx-owned-host');
        host.appendChild(b);
      } else if (!on && had) had.remove();
    });
  }
  // "Hide Warbond" on every store listing (off unless switched on)
  const WB_KEY = 'hx-store-hide-wb';
  const hideWb = () => localStorage.getItem(WB_KEY) === '1';
  function markWarbond() {
    document.documentElement.classList.toggle('hx-hide-wb', hideWb());
    let n = 0;
    document.querySelectorAll('.c-skuCard').forEach((c) => {
      const wb = [...c.querySelectorAll('.c-skuCard__tag')].some((t) => /^\s*warbond\s*$/i.test(t.textContent));
      if (c.classList.contains('hx-wb') !== wb) c.classList.toggle('hx-wb', wb);
      if (wb && c.offsetParent === null) n++;
    });
    const b = document.querySelector('.hx-allbar .hx-wb-btn');
    if (b) {
      const t = hideWb() ? 'Warbond: hidden' : 'Hide Warbond';
      if (b.textContent !== t) b.textContent = t;
      b.classList.toggle('hx-on', hideWb());
      b.title = hideWb() ? 'Warbond items are hidden - click to show them again' : 'Hide the Warbond items (new money only, no store credit)';
    }
  }
  const ccMix = () => localStorage.getItem(CC_MIX_KEY) === '1';
  const allOn = () => localStorage.getItem(ALL_KEY) !== '0';
  const rank = (r) => {
    const names = (r.tags || []).map((x) => (x.name || '').trim());
    if (names.some((n) => TAGS[0].re.test(n))) return 0;
    if (names.some((n) => TAGS[1].re.test(n))) return 1;
    return 2;
  };
  let all = null;        // { key, items, total } once loaded
  let loading = null;    // key being loaded
  let loadedCount = 0;
  let failedKey = null;  // don't retry a listing that failed, until the filters change

  async function loadAll(q) {
    loading = q.key; loadedCount = 0; all = null;
    const items = []; let total = 0;
    try {
      for (let page = 1; page <= 50; page++) {
        const op = JSON.parse(JSON.stringify(q.op));
        op.variables.query.page = page;
        op.variables.query.limit = 100;
        const res = await pageFetch(location.origin + '/graphql', {
          method: 'POST', credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify([op]),
        });
        const json = await res.json();
        const listing = json && json[0] && json[0].data && json[0].data.store && json[0].data.store.listing;
        if (!listing) throw new Error('no listing');
        items.push(...listing.resources);
        total = listing.totalCount || items.length;
        loadedCount = items.length;
        if (loading !== q.key) return; // the user changed filters meanwhile
        render();
        if (listing.resources.length < 100 || items.length >= total) break;
      }
    } catch (e) {
      console.warn('[hx-store] could not load all pages', e);
      if (loading === q.key) { loading = null; failedKey = q.key; render(); }
      return;
    }
    if (loading !== q.key) return;
    const seen = new Set();
    const uniq = items.filter((r) => !seen.has(r.id) && seen.add(r.id));
    // Stable sort: New, then Limited, then the rest, each in the store's own order
    const sorted = uniq.map((r, i) => [r, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
    all = { key: q.key, items: sorted, total };
    loading = null;
    render();
  }

  const fmtPrice = (cents, sample) => {
    const sym = (sample.match(/^[^\d]*/) || [''])[0];
    return sym + (cents / 100).toFixed(2);
  };

  // A tag like the store's own: copied from a card on the page when one has it, otherwise built
  function makeTag(name, tagTpls) {
    const known = tagTpls.get(name.toLowerCase());
    let el;
    if (known) el = known.cloneNode(true);
    else {
      const variant = /^warbond$/i.test(name) ? '-transaction' : '-warning';
      el = document.createElement('div');
      el.setAttribute('data-cy-id', 'tag');
      el.className = `a-tag -regular ${variant} -filled c-skuCard__tag`;
      el.innerHTML = '<div class="a-tag__content"><p class="a-tag__text a-fontStyle -label-3 -no-rich-text orion-u-truncate -centered-label" data-cy-id="tag__text"></p></div>';
    }
    (el.querySelector('.a-tag__text') || el).textContent = name;
    if (/chairman/i.test(name)) el.classList.add('hx-tag-cc');
    return el;
  }

  function makeCard(tpl, r, tagTpls, catTpls) {
    const card = tpl.cloneNode(true);
    card.classList.remove('-isHovering');
    // The copy is of whatever card the store drew first: leave nothing of that card's own on it -
    // no emblem it had (a gold one made every copy look like a Chairman's Club item), no extra parts.
    [...card.classList].forEach((c) => { if (!/^(c-skuCard|-variant-|-isClickable)/.test(c)) card.classList.remove(c); });
    const keepIn = (host, re) => host && [...host.children].forEach((ch) => { if (!re.test(ch.className || '')) ch.remove(); });
    keepIn(card.querySelector('.c-skuCard__anchor'), /c-skuCard__(imageContainer|curveContainer|contentContainer)/);
    keepIn(card.querySelector('.c-skuCard__imageContainer'), /c-skuCard__(image|tags)\b/);
    card.querySelectorAll('.hx-owned').forEach((b) => b.remove());
    card.querySelector('.hx-owned-host')?.classList.remove('hx-owned-host');
    const a = card.querySelector('a.c-skuCard__anchor') || card.querySelector('a');
    if (a) a.href = r.url || '#';
    const img = card.querySelector('img');
    const pic = (r.imageComposer || []).find((x) => x.slot === 'thumbnail');
    const src = (pic && pic.url) || (r.media && r.media.thumbnail && r.media.thumbnail.storeSmall) || '';
    if (img) { img.removeAttribute('srcset'); img.loading = 'lazy'; img.src = src; img.alt = r.title || r.name || ''; }
    // tags: the store shows "Warbond" (from isWarbond) before the item's own tags
    const stack = card.querySelector('.c-skuCard__tagStack');
    if (stack) {
      stack.textContent = '';
      const names = (r.tags || []).map((tg) => (tg.name || '').trim()).filter(Boolean);
      if (r.isWarbond && !names.some((n) => /^warbond$/i.test(n))) names.unshift('Warbond');
      names.forEach((name) => stack.appendChild(makeTag(name, tagTpls)));
    }
    // category label (and its icon, if a card on the page has the same one)
    const cat = card.querySelector('.c-skuCard__category');
    if (cat && r.subtitle) {
      const known = catTpls.get(r.subtitle.toLowerCase());
      if (known) cat.replaceWith(known.cloneNode(true));
      else {
        const lbl = cat.querySelector('.a-skuContentCategory__label');
        if (lbl) lbl.textContent = r.subtitle;
        cat.querySelector('.a-skuContentCategory__icon')?.remove();
      }
    }
    const title = card.querySelector('.c-skuCard__skuTitle');
    if (title) { title.textContent = r.title || r.name || ''; title.classList.remove('-isHovering'); }
    // Listed, but not for sale right now (sold out / not available): faded, so it doesn't look buyable
    const st = r.stock;
    const gone = !!st && (st.available === false || (st.unlimited === false && !st.backOrder && Number(st.qty) <= 0));
    card.classList.toggle('hx-unavailable', gone);
    if (gone) card.title = 'Not for sale right now';
    // Price: the store's card has the full price struck through (-before-discount) before the price you pay
    // (-discounted) when an item is on sale, or one price otherwise. Writing into the first price found put this
    // item's price in the struck-through spot and left the copied card's sale price standing.
    const price = r.price || r.nativePrice;
    const box = card.querySelector('.c-skuCard__priceNumber') || card;
    const units = [...box.querySelectorAll('.a-priceUnit')];
    const before = units.find((u) => u.classList.contains('-before-discount'));
    const main = units.find((u) => u !== before) || before;
    if (price && main) {
      const full = Number(price.amount);
      const disc = Number(price.discounted);
      const onSale = price.discounted != null && disc > 0 && disc < full; // never "on sale" for more than it costs
      const set = (u, cents) => { const a = u && u.querySelector('.a-priceUnit__amount'); if (a) a.textContent = fmtPrice(cents, a.textContent.trim()); };
      set(main, onSale ? disc : full);
      if (before && before !== main) {
        const wrap = before.closest('.m-price__unitWithTag') || before;
        if (onSale) {
          set(before, full);
          wrap.style.display = '';
          const tag = wrap.querySelector('.a-tag__text, [class*="discount"]:not(.a-priceUnit)');
          if (tag && price.discountDescription) tag.textContent = String(price.discountDescription).replace(/^(\d+%)$/, '-$1');
        } else wrap.style.display = 'none';
      }
    }
    return card;
  }

  // ----- Chairman's Club page: a store listing with #chairmans-club shows all Concierge store items -----
  let ccWait = false;
  const isCCPage = () => location.hash === '#chairmans-club' && !!pageFacet();
  const ccHref = () => {
    const lang = (location.pathname.match(/^\/([a-z]{2})\//) || [])[1] || 'en';
    return `/${lang}/store/pledge/browse/paints#chairmans-club`;
  };
  function renderCC(wrapper, orig) {
    const root = document.documentElement;
    let ccbar = wrapper.querySelector(':scope > .hx-ccbar');
    let grid = wrapper.querySelector(':scope > .hx-ccgrid');
    if (!isCCPage()) {
      root.classList.remove('hx-cc-page');
      if (ccbar) ccbar.remove();
      if (grid) grid.remove();
      document.querySelectorAll('.hx-cc-title').forEach((t) => t.remove());
      return false;
    }
    root.classList.add('hx-cc-page');
    const banner = document.querySelector('.m-storeBanner__content');
    if (banner && !banner.querySelector('.hx-cc-title')) {
      const p = banner.querySelector('p');
      const t = p ? p.cloneNode(false) : document.createElement('p');
      t.classList.add('hx-cc-title');
      t.textContent = "Chairman's Club";
      banner.prepend(t);
    }
    if (!ccbar) {
      ccbar = document.createElement('div');
      ccbar.className = 'hx-ccbar';
      ccbar.innerHTML = '<span class="hx-ccbar-text"></span><button type="button">Back to the store</button>';
      ccbar.querySelector('button').addEventListener('click', () => { location.hash = ''; render(); });
      wrapper.prepend(ccbar);
    }
    const text = ccbar.querySelector('.hx-ccbar-text');
    if (!ccData) {
      text.textContent = 'Reading your Concierge page…';
      if (!ccWait) { ccWait = true; concierge().then((c) => { ccData = c; render(); }); }
      return true;
    }
    if (!ccData.access) {
      text.textContent = ccData.t
        ? "No Chairman's Club store: RSI's Concierge page didn't show it for this account"
        : 'Could not read your Concierge page – try again in a few minutes';
      if (grid) grid.remove();
      return true;
    }
    const tpl = orig && orig.querySelector('.c-skuCard');
    if (!tpl) { text.textContent = 'Waiting for the store…'; return true; }
    text.textContent = `${ccData.items.length} items from the Exclusive Store on your Concierge page`;
    if (grid && grid.dataset.sig === String(ccData.t)) return true;
    const tagTpls = new Map();
    orig.querySelectorAll('.c-skuCard__tag').forEach((tg) => {
      const k = tg.textContent.trim().toLowerCase();
      if (k && !tagTpls.has(k)) tagTpls.set(k, tg.cloneNode(true));
    });
    const catTpls = new Map();
    orig.querySelectorAll('.c-skuCard__category').forEach((c) => {
      const k = c.textContent.trim().toLowerCase();
      if (k && !catTpls.has(k)) catTpls.set(k, c.cloneNode(true));
    });
    const g = document.createElement('div');
    g.className = orig.className.replace(/\bhx-orig-hidden\b/, '') + ' hx-allgrid hx-ccgrid';
    g.dataset.sig = String(ccData.t);
    ccData.items.forEach((x) => g.appendChild(makeCard(tpl, ccAsResource(x), tagTpls, catTpls)));
    if (grid) grid.replaceWith(g); else ccbar.after(g);
    scan();
    return true;
  }
  window.addEventListener('hashchange', () => { rendered = null; render(); });

  // The banner at the bottom of the store's menus, for Concierge members
  function menuBanner() {
    if (!ccData || !ccData.access) return;
    document.querySelectorAll('.c-navigationDrawer__background').forEach((bg) => {
      if (bg.querySelector(':scope > .hx-cc-menu')) return;
      const a = document.createElement('a');
      a.className = 'hx-cc-menu';
      a.href = ccHref();
      a.innerHTML = '<img alt="" src="https://cdn.robertsspaceindustries.com/static/images/account/concierge/ChairmansClub_logo.png">'
        + "<span><small>Welcome to the</small><b>Chairman's Club</b><i>Fideles Quoad Decedemus</i><em>Est. 2942</em></span>";
      a.addEventListener('click', () => { if (location.pathname === new URL(a.href).pathname) setTimeout(render, 0); });
      bg.appendChild(a);
    });
  }
  // Read the Concierge page (at most hourly) on store pages, so the banner and sections know about it
  if (/\/(pledge|store)(\/|$)/.test(location.pathname)) concierge().then((c) => { ccData = c; menuBanner(); rendered = null; render(); });

  let rendered = null; // key + count currently drawn
  function render() {
    const wrapper = document.querySelector('.browsePage-cardStack__wrapper');
    const orig = wrapper && [...wrapper.querySelectorAll(':scope > .browsePage-cardStack__grid')].find((g) => !g.classList.contains('hx-allgrid'));
    let mine = wrapper && wrapper.querySelector(':scope > .hx-allgrid');
    let bar = wrapper && wrapper.querySelector(':scope > .hx-allbar');
    const off = () => {
      document.documentElement.classList.remove('hx-all-on');
      orig && orig.classList.remove('hx-orig-hidden');
      mine && mine.remove();
      rendered = null;
    };
    if (wrapper && renderCC(wrapper, orig)) return;
    const q = currentQuery();
    if (!wrapper || !orig || !q) { off(); bar && bar.remove(); return; }

    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'hx-allbar';
      bar.innerHTML = '<span class="hx-allbar-text"></span><button type="button" class="hx-all-btn"></button><button type="button" class="hx-wb-btn"></button><button type="button" class="hx-ccmix-btn"></button>';
      bar.querySelector('.hx-wb-btn').addEventListener('click', () => {
        localStorage.setItem(WB_KEY, hideWb() ? '0' : '1');
        markWarbond();
      });
      bar.querySelector('.hx-all-btn').addEventListener('click', () => {
        localStorage.setItem(ALL_KEY, allOn() ? '0' : '1');
        rendered = null; render();
      });
      bar.querySelector('.hx-ccmix-btn').addEventListener('click', () => {
        localStorage.setItem(CC_MIX_KEY, ccMix() ? '0' : '1');
        rendered = null; render();
      });
      wrapper.prepend(bar);
    }
    const text = bar.querySelector('.hx-allbar-text');
    const btn = bar.querySelector('.hx-all-btn');
    const mixBtn = bar.querySelector('.hx-ccmix-btn');
    if (mixBtn) {
      mixBtn.textContent = `Chairman's Club items here: ${ccMix() ? 'on' : 'off'}`;
      mixBtn.title = "Chairman's Club items have their own page (in the menu); switch on to also list them first here";
      mixBtn.style.display = allOn() ? '' : 'none';
    }

    if (!allOn()) {
      off();
      text.textContent = 'Store pages: New and Limited first on each page';
      btn.textContent = 'Show all pages sorted';
      return;
    }
    btn.textContent = 'Show the store\'s own pages';
    const ready = all && all.key === q.key;
    if (!ready) {
      if (loading !== q.key && failedKey !== q.key) loadAll(q);
      text.textContent = loading ? `Loading all items… ${loadedCount ? loadedCount + ' so far' : ''}` : 'Could not load all pages – showing the store\'s own pages';
      off();
      return;
    }
    // Concierge items: asked for once, the first time a listing is shown (then redrawn with them)
    if (!ccData && !ccPromise) concierge().then((c) => { ccData = c; rendered = null; render(); });
    const tpl = orig.querySelector('.c-skuCard');
    if (!tpl) return; // wait for the store to draw at least one card
    const nNew = all.items.filter((r) => rank(r) === 0).length;
    const nLim = all.items.filter((r) => rank(r) === 1).length;
    text.textContent = `All ${all.items.length} items · ${nNew} new, ${nLim} limited first`;
    const sig = all.key + '|' + all.items.length + '|' + (ccData ? ccData.t : 0) + '|' + ccMix();
    if (rendered === sig && mine) return;
    const tagTpls = new Map();
    orig.querySelectorAll('.c-skuCard__tag').forEach((tg) => {
      const k = tg.textContent.trim().toLowerCase();
      if (k && !tagTpls.has(k)) tagTpls.set(k, tg.cloneNode(true));
    });
    const catTpls = new Map();
    orig.querySelectorAll('.c-skuCard__category').forEach((c) => {
      const k = c.textContent.trim().toLowerCase();
      if (k && !catTpls.has(k)) catTpls.set(k, c.cloneNode(true));
    });
    const grid = document.createElement('div');
    grid.className = orig.className + ' hx-allgrid';
    // Chairman's Club items of this category first (only for Concierge members), unless the store lists them too
    const facet = pageFacet();
    // The store can list some of them itself (for members): those get the tag and go first too.
    const urlKey = (u) => (u || '').replace(/^https?:\/\/[^/]+/, '').replace(/^\/[a-z]{2}(?=\/)/, '').toLowerCase();
    const ccItems = ccData && ccData.access && ccMix() ? ccData.items : []; // off: they stay on their own page
    const ccUrls = new Set(ccItems.map((x) => urlKey(x.url)));
    const storeUrls = new Set(all.items.map((r) => urlKey(r.url)));
    const ccTag = (r) => ({ ...r, tags: [{ name: "Chairman's Club" }, ...(r.tags || [])] });
    const inStore = all.items.filter((r) => ccUrls.has(urlKey(r.url))).map(ccTag);
    const extra = ccItems.filter((x) => CC_FACET[x.cat.toLowerCase()] === facet && !storeUrls.has(urlKey(x.url))).map(ccAsResource);
    const cc = [...extra, ...inStore];
    cc.forEach((r) => grid.appendChild(makeCard(tpl, r, tagTpls, catTpls)));
    if (cc.length) text.textContent += ` · ${cc.length} Chairman's Club`;
    all.items.filter((r) => !ccUrls.has(urlKey(r.url))).forEach((r) => grid.appendChild(makeCard(tpl, r, tagTpls, catTpls)));
    if (mine) mine.replaceWith(grid); else wrapper.appendChild(grid);
    orig.classList.add('hx-orig-hidden');
    document.documentElement.classList.add('hx-all-on');
    rendered = sig;
    scan();
  }
  document.addEventListener('hx-store-query', () => render());

  // The store loads and changes its content on the fly
  let t = null;
  new MutationObserver((muts) => {
    menuBanner();
    if (muts.every((m) => m.target.closest && m.target.closest('.hx-allgrid, .hx-allbar, .hx-ccbar, .hx-cc-menu, .hx-cartfix'))) return;
    clearTimeout(t); t = setTimeout(() => { render(); scan(); packScan(); sortCards(); markWarbond(); markWished(); cartFix(); }, 400);
  })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  render();
  scan();
  packScan();
  sortCards();
  markWarbond();
  markWished();
  cartFix();
  }
})();
