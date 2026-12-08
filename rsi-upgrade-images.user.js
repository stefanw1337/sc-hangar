// ==UserScript==
// @name         RSI Hangar & Buy Back – Ship pictures for upgrades
// @namespace    stefanw1337
// @version      1.36.3
// @description  Ship upgrades (CCUs) only have RSI's grey "Default image". This shows the ship the upgrade goes TO instead,
//               using the picture from RSI's own ship list. Works in the hangar and on the Buy Back page.
//               Upgraded pledges in the hangar also get the picture of the ship they hold now, and (when
//               HangarXPLOR isn't running) its name, with the original name as "Base Pledge", like HangarXPLOR.
// @match        https://robertsspaceindustries.com/*/account/pledges*
// @match        https://robertsspaceindustries.com/account/pledges*
// @match        https://robertsspaceindustries.com/*/account/buy-back-pledges*
// @match        https://robertsspaceindustries.com/account/buy-back-pledges*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  const log = (...a) => console.log('[hx-upgrades]', ...a);
  // Firefox add-on: content.fetch sends the request as the page itself; a userscript uses plain fetch
  const pageFetch = (typeof content !== 'undefined' && content && content.fetch) ? content.fetch.bind(content) : fetch.bind(window);

  // (accents off first: RSI writes "San'tok.yāi", a Buy Back card "San'tok.yai")
  const norm = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const wordSet = (t) => new Set(norm(t).split(' ').filter(Boolean));

  // ----- RSI's ship list (the Ship Matrix): name -> picture. Kept for a week. -----
  const CACHE = 'hx-shipmatrix1';
  const WEEK = 7 * 24 * 3600 * 1000;
  let shipsPromise = null;
  function ships() {
    if (shipsPromise) return shipsPromise;
    shipsPromise = (async () => {
      try {
        const c = JSON.parse(localStorage.getItem(CACHE) || 'null');
        if (c && Date.now() - c.t < WEEK && c.list && c.list.length) return c.list;
      } catch { /* ignore */ }
      try {
        const r = await pageFetch(location.origin + '/ship-matrix/index', { credentials: 'include' });
        const j = await r.json();
        const list = (j.data || []).map((s) => {
          const im = s.media && s.media[0] && s.media[0].images;
          return [s.name, im && (im.store_small || im.store_large || im.heap_infobox)];
        }).filter((x) => x[0] && x[1]);
        log('ship list loaded:', list.length, 'ships');
        if (list.length) try { localStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), list })); } catch { /* ignore */ }
        return list;
      } catch (e) {
        console.warn('[hx-upgrades] could not load the ship list', e);
        shipsPromise = null; // try again later
        return [];
      }
    })();
    return shipsPromise;
  }

  // "Upgrade - Vanguard Warden to M80 Warbond Edition" -> "M80"
  function upgradeTarget(title) {
    const t = (title || '').replace(/\[#?\d+\]/g, '').replace(/\s+/g, ' ').trim();
    const m = t.match(/^(?:upgrade|ccu|ship upgrades?)\s*[-–:]\s*.+?\s+to\s+(.+)$/i);
    if (!m) return null;
    return m[1]
      .replace(/\s+(warbond|standard|best in show|bis|anniversary|special|limited|digital|upgrade)\b.*$/i, '')
      .replace(/\s+edition$/i, '')
      .replace(/\s+\d{4}$/, '')
      .trim();
  }

  // Best ship-list entry for a name: same name, same words, or the longest ship name fully inside it,
  // or else the ship whose current name has all the words of the old one
  function findShip(list, name) {
    const n = norm(name);
    const exact = list.find(([s]) => norm(s) === n);
    if (exact) return exact[1];
    const want = wordSet(name);
    let best = null;
    for (const [s, url] of list) {
      const ws = wordSet(s);
      if (!ws.size || ![...ws].every((w) => want.has(w))) continue;
      if (!best || ws.size > best.size || (ws.size === best.size && s.length > best.s.length)) best = { size: ws.size, s, url };
    }
    if (best) return best.url;
    // Renamed ships: every word of the name is in the ship's current name, which has a few more
    // ("Constellation Aquila" is now "Constellation Mk IV Aquila"). Fewest extra words wins.
    for (const [s, url] of list) {
      const ws = wordSet(s);
      if (![...want].every((w) => ws.has(w))) continue;
      const extra = ws.size - want.size;
      if (!best || extra < best.extra || (extra === best.extra && s.length < best.s.length)) best = { extra, s, url };
    }
    return best && best.url;
  }

  // An upgraded pledge in the hangar keeps the picture of the ship it started as (without HangarXPLOR).
  // The ship it holds now: the first ship among its items, or the name in "Contains: Cutter Rambler and 4 items".
  function upgradedTo(li) {
    const row = li.querySelector(':scope > .row');
    if (!row) return null;
    // RSI's own marks of an upgraded pledge
    const avail = row.querySelector('.availability');
    const upgraded = row.querySelector('.title-col h3.upgraded') || (avail && /upgraded/i.test(avail.textContent));
    if (!upgraded) return null;
    const ships = [...row.querySelectorAll('.items .item')].filter((it) => {
      const kind = ((it.querySelector('.kind') || {}).textContent || '').trim();
      const t = it.querySelector('.title');
      return /^(ship|vehicle)$/i.test(kind) && t && t.textContent.trim();
    });
    // A pack with several ships (e.g. "Combo - Wing Commander", "45 ships and 77 items") keeps its own picture
    const col = row.querySelector('.items-col');
    const contains = col ? col.textContent.replace(/\s+/g, ' ') : '';
    const count = contains.match(/contains:\s*(\d+)\s+(ships?|vehicles?)\b/i);
    if (ships.length > 1 || (count && +count[1] > 1)) return null;
    let ship = ships.length ? ships[0].querySelector('.title').textContent.trim() : null;
    if (!ship) {
      const m = contains.match(/contains:\s*(.+?)(?:\s+and\s+\d+\s+items?)?\s*$/i);
      ship = m ? m[1].trim() : null;
    }
    if (!ship) return null;
    // Still the ship the pledge started with (e.g. "Endeavor" in "Endeavor Master Set"): keep RSI's picture
    const hidden = row.querySelector('input.js-pledge-name');
    const orig = wordSet(hidden ? hidden.value : '');
    if ([...wordSet(ship)].every((w) => orig.has(w))) return null;
    return ship;
  }

  const bgOf = (el) => { const m = (el.style.backgroundImage || '').match(/url\(["']?(.*?)["']?\)/); return m ? m[1] : ''; };

  // Cards on both pages: [title text, picture element, how to set the picture]
  function cards() {
    const out = [];
    // Hangar
    document.querySelectorAll('ul.list-items > li').forEach((li) => {
      const titleEl = li.querySelector(':scope > .row > .basic-infos .title-col h3, :scope > .row > .basic-infos .title-col');
      const img = li.querySelector(':scope > .row > .basic-infos [style*="background-image"]');
      if (titleEl && img) out.push({ title: titleEl.textContent, target: upgradedTo(li), el: img, set: (u) => { img.style.backgroundImage = `url("${u}")`; } });
    });
    // Buy Back
    document.querySelectorAll('ul.pledges > li article.pledge').forEach((a) => {
      const h = a.querySelector('h1');
      const img = a.querySelector('figure img');
      // (RSI now names them "Corsair to Constellation Mk V Centaurus Standard Edition" - the "Upgrade - …" is only in
      // the "Contained:" line)
      let title = h && (h.getAttribute('title') || h.textContent);
      if (title && !upgradeTarget(title)) {
        const dt = [...a.querySelectorAll('dt')].find((d) => /contained/i.test(d.textContent));
        const c = dt && dt.nextElementSibling ? dt.nextElementSibling.textContent.replace(/\s+/g, ' ').trim() : '';
        if (upgradeTarget(c)) title = c;
      }
      if (h && img) out.push({ title, el: img, set: (u) => { img.removeAttribute('srcset'); img.src = u; } });
    });
    return out;
  }

  // ----- Buy Back: the box at the bottom left (HangarXPLOR's "301 total buyback items") as big as up to the cards -----
  // (as the hangar's: grows from its bottom left, up to the cards, never up over the menu)
  function fitBuyBackBox() {
    if (!onBuyBack) return;
    let box = document.querySelector('.js-bulk-ui');
    if (!box) {
      const t = [...document.querySelectorAll('body *')].find((e) => !e.children.length && /total\s+buyback\s+items/i.test(e.textContent));
      for (let e = t; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') { box = e; break; }
    }
    const inner = box && (box.querySelector('.inner') || box);
    const card = [...document.querySelectorAll('ul.pledges > li')].find((li) => li.getBoundingClientRect().width > 0);
    if (!box || !inner || !card || getComputedStyle(box).position !== 'fixed') return;
    const cur = parseFloat((getComputedStyle(box).transform.match(/matrix\(([^,]+)/) || [])[1]) || 1;
    const br = box.getBoundingClientRect(), ir = inner.getBoundingClientRect(), cr = card.getBoundingClientRect();
    if (!ir.width || !cr.width) return;
    const off = (ir.left - br.left) / cur, w = ir.width / cur, H = br.height / cur, t0 = (ir.top - br.top) / cur;
    const origin = `${off.toFixed(1)}px ${H.toFixed(1)}px`;
    if (box.style.getPropertyValue('transform-origin') !== origin) box.style.setProperty('transform-origin', origin, 'important');
    let k = (cr.left - 4 - ir.left) / w;
    const room = br.bottom - window.innerHeight * 0.12;
    if (H - t0 > 0) k = Math.min(k, room / (H - t0));
    k = Math.max(0.6, Math.min(2, k));
    if (Math.abs(k - cur) > 0.01) box.style.setProperty('transform', `scale(${k.toFixed(3)})`, 'important');
    const say = `${k.toFixed(2)} (to the cards ${((cr.left - 4 - ir.left) / w).toFixed(2)}, box ${Math.round(ir.left)}-${Math.round(ir.right)}px, cards from ${Math.round(cr.left)}px)`;
    if (fitBuyBackBox.said !== say) { fitBuyBackBox.said = say; log('Buy Back box scale', say); }
  }
  setTimeout(() => { if (onBuyBack) { window.addEventListener('resize', () => setTimeout(fitBuyBackBox, 50)); setInterval(fitBuyBackBox, 1500); } }, 0); // (onBuyBack is set further down)

  // ----- Packs: their own picture -----
  // A pack (Endeavor Master Set, a starter pack...) in the hangar often only has RSI's picture of the bare ship.
  // Its Buy Back card (when you have one, or had one) has the pack's own picture: that one is kept when you
  // visit Buy Back, and put on the hangar card of the same pack.
  const PACK_PICS_KEY = 'hx-pack-pics1';
  const PACK_WORDS = /\b(sets?|packs?|packages?|bundles?|combos?|collections?|kits?|fleet)\b/i;
  const packKey = (n) => {
    let parts = String(n || '').replace(/\[#?\d+\]/g, '').split(/\s+[-–]\s+/);
    if (parts.length > 1 && /^(standalone ships?|packages?|packs?|combos?|bundles?|game packages?|ships?)$/i.test(parts[0].trim())) parts = parts.slice(1);
    while (parts.length > 1 && /^(lti|ltl|warbond( edition)?|\d+\s*(year|month)s?\b.*|.*\binsurance\b.*)$/i.test(parts[parts.length - 1].trim())) parts = parts.slice(0, -1);
    return norm(parts.join(' '));
  };
  const packPics = () => { try { return JSON.parse(localStorage.getItem(PACK_PICS_KEY) || '{}'); } catch { return {}; } };
  function keepPackPics() {
    if (!onBuyBack) return;
    const pics = packPics();
    let changed = false;
    document.querySelectorAll('ul.pledges > li article.pledge').forEach((a) => {
      const h = a.querySelector('h1');
      const img = a.querySelector('figure img');
      const name = h && (h.getAttribute('title') || h.textContent);
      if (!name || !img || !PACK_WORDS.test(name)) return;
      const url = img.dataset.hxOrigThumb || img.getAttribute('src') || '';
      if (!url || /default/i.test(url)) return;
      const k = packKey(name);
      if (k && pics[k] !== url) { pics[k] = url; changed = true; }
    });
    if (changed) try { localStorage.setItem(PACK_PICS_KEY, JSON.stringify(pics)); } catch { /* full */ }
  }
  function packPicsOnHangar() {
    if (onBuyBack) return;
    const pics = packPics();
    if (!Object.keys(pics).length) return;
    document.querySelectorAll('ul.list-items > li').forEach((li) => {
      const img = li.querySelector(':scope > .row > .basic-infos [style*="background-image"]');
      if (!img || img.dataset.hxUpgradeUrl) return; // (an upgraded pledge shows the ship it is now)
      const base = ((li.querySelector('input.js-pledge-name') || {}).value || '').trim();
      if (!PACK_WORDS.test(base)) return;
      const url = pics[packKey(base)];
      // (already showing it, maybe as the high-res script's bigger version of the same picture)
      const id = (u) => ((u || '').match(/robertsspaceindustries\.com\/(?:i\/)?([a-z0-9]{8,})/i) || [])[1] || u;
      if (!url || id(bgOf(img)) === id(url)) return;
      img.dataset.hxOrigThumb = img.dataset.hxOrigThumb || bgOf(img);
      img.dataset.hxPackPic = url;
      img.style.backgroundImage = `url("${url}")`;
      img.dataset.hiresSrc = '';
      delete img.dataset.hiresSrc; // the high-res script makes the full-size one of this picture
    });
  }

  let busy = false;
  async function run() {
    try { keepPackPics(); packPicsOnHangar(); } catch (e) { log('pack pictures', e); }
    if (busy) return;
    const all = cards();
    // Put our picture back if something (e.g. HangarXPLOR) reset the card to the default image
    all.forEach((c) => {
      const d = c.el.dataset;
      if (!d.hxUpgradeUrl || !d.hxOrigThumb) return;
      const cur = bgOf(c.el) || c.el.getAttribute('src') || '';
      if (cur === d.hxOrigThumb) c.set(d.hxUpgradeUrl);
    });
    all.forEach((c) => { c.target = c.target || upgradeTarget(c.title); });
    const todo = all.filter((c) => !c.el.dataset.hxUpgradeShip && c.target);
    if (!todo.length) return;
    log(todo.length, 'upgrade card(s) found');
    busy = true;
    try {
      const list = await ships();
      if (!list.length) return; // no ship list (network error): try again on the next page change
      for (const c of todo) {
        const target = c.target;
        const url = findShip(list, target);
        c.el.dataset.hxUpgradeShip = url ? target : '-'; // '-' = no picture found, don't look again
        log(url ? 'picture for' : 'no ship found for', JSON.stringify(target), url || '');
        if (!url) continue;
        c.el.dataset.hxOrigThumb = c.el.dataset.hxOrigThumb || bgOf(c.el) || c.el.getAttribute('src') || '';
        c.el.dataset.hxUpgradeUrl = url;
        c.el.title = `Upgrade to ${target}`;
        c.set(url); // the high-res script then loads the full-size version
      }
    } finally { busy = false; }
  }

  // ----- Name of upgraded pledges, like HangarXPLOR shows it -----
  // Without HangarXPLOR, RSI keeps the pledge's original name ("Standalone Ship - MPUV Cargo - LTI") even
  // when it now holds another ship. Then the title becomes the ship it holds ("Cutter Rambler - LTI"), with
  // the original name below as "Base Pledge: …", as HangarXPLOR does. When HangarXPLOR is running it does
  // this itself, so we leave the title alone (and put it back if HangarXPLOR starts later).
  const style = document.createElement('style');
  style.textContent = `
    .hx-base-pledge { display: block !important; float: none !important; width: auto !important; margin: 2px 0 0 !important; padding: 0 !important; font-size: 13px !important; line-height: 1.4 !important; color: #9fb3c8 !important; }
    .hx-base-pledge * { font-size: inherit !important; color: inherit !important; }
  `;
  document.head.appendChild(style);

  // Insurance of the pledge: from the end of its original name, or from its items
  function insuranceOf(li, origTitle) {
    const last = origTitle.split(/\s+[-–]\s+/).pop().trim();
    if (/^(lti|\d+\s*(month|year|mo|y)s?\b.*)$/i.test(last)) return last;
    for (const t of li.querySelectorAll(':scope > .row .items .item .title, :scope > .row .items li')) {
      const x = t.textContent.replace(/\s+/g, ' ').trim();
      if (/lifetime insurance/i.test(x)) return 'LTI';
      const m = x.match(/^(\d+)\s*(month|year)s?\s+insurance/i);
      if (m) return `${m[1]} ${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}s`;
    }
    return '';
  }

  // Only the title's own text is changed: RSI keeps its "Upgrades" button (a.js-upgrade-log) inside the title
  const ownText = (h3) => [...h3.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
  function setOwnText(h3, text) {
    const nodes = [...h3.childNodes].filter((n) => n.nodeType === 3);
    if (!nodes.length) { h3.prepend(document.createTextNode(text + ' ')); return; }
    nodes[0].textContent = text + ' ';
    nodes.slice(1).forEach((n) => { n.textContent = ''; });
  }

  // The "Base Pledge" line sits under the title. Cards without one get an empty line in the same
  // place, so the text under it starts at the same height on every card.
  function baseLine(titleCol) {
    let line = titleCol.querySelector(':scope > .hx-base-pledge');
    if (!line) {
      line = document.createElement('div');
      line.className = 'hx-base-pledge';
      const row = titleCol.querySelector(':scope > .pledge-title-row') || titleCol.querySelector('h3');
      if (row) row.after(line); else titleCol.prepend(line);
    }
    return line;
  }

  function upgradedNames() {
    const xplor = !!document.querySelector('.js-bulk-ui');
    document.querySelectorAll('ul.list-items > li').forEach((li) => {
      const titleCol = li.querySelector(':scope > .row > .basic-infos .title-col');
      const h3 = titleCol && titleCol.querySelector('h3');
      if (!h3) return;
      const target = xplor ? null : upgradedTo(li);
      if (!target && h3.dataset.hxOrigTitle) { setOwnText(h3, h3.dataset.hxOrigTitle); delete h3.dataset.hxOrigTitle; } // RSI's own name back
      if (xplor) {
        // HangarXPLOR shows its own Base Pledge, down in the card's table: move that one up to the same
        // place as ours (under the title), so the cards look the same with or without HangarXPLOR
        const old = titleCol.querySelector(':scope > .hx-base-pledge:not(.hx-xplor-base)');
        if (old) old.remove();
        if (!titleCol.querySelector(':scope > .hx-xplor-base')) {
          const wrap = titleCol.parentElement;
          const xb = [...wrap.querySelectorAll('*')]
            .filter((el) => !titleCol.contains(el) && /^\s*base pledge\s*:\s*\S/i.test(el.textContent) && el.textContent.length < 200)
            .sort((a, b) => a.textContent.length - b.textContent.length)[0];
          if (xb) {
            xb.classList.add('hx-base-pledge', 'hx-xplor-base');
            const row = titleCol.querySelector(':scope > .pledge-title-row') || h3;
            row.after(xb);
          }
        }
        // HangarXPLOR calls an upgraded pack "Packs - LTI": show the pack's own name (its Base Pledge) instead
        const base = titleCol.querySelector(':scope > .hx-xplor-base');
        const own = ownText(h3).trim();
        if (base && /^(packs?|packages?|combos?|bundles?|game packages?)\s*[-–]\s*(lti|\d+\s*(year|month)s?\b.*)$/i.test(own)) {
          const name = base.textContent.replace(/^\s*base pledge\s*:\s*/i, '').replace(/\s+/g, ' ').trim();
          if (name && name !== own) { h3.dataset.hxPackTitle = own; setOwnText(h3, name); }
        }
        return;
      }
      const line = baseLine(titleCol);
      if (!target) {
        if (!line.classList.contains('hx-empty')) { line.classList.add('hx-empty'); line.textContent = '\u00a0'; }
        return;
      }
      // RSI's title can end with the word "Upgrades" on upgraded pledges: not part of the name
      if (!h3.dataset.hxOrigTitle) h3.dataset.hxOrigTitle = ownText(h3).replace(/\s+upgrades$/i, '');
      const orig = h3.dataset.hxOrigTitle;
      const ins = insuranceOf(li, orig);
      const title = ins ? `${target} - ${ins}` : target;
      if (ownText(h3) !== title) setOwnText(h3, title);
      line.classList.remove('hx-empty');
      const text = `Base Pledge: ${orig}`;
      if (line.textContent !== text) line.textContent = text;
    });
  }

  // ----- Buy Back: the same pledge melted several times is shown once, with "x3" on it -----
  const openStacks = new Set();
  function stackBuyBack() {
    const lis = [...document.querySelectorAll('ul.pledges > li')].filter((li) => li.querySelector('article.pledge h1'));
    if (!lis.length) return;
    const byName = new Map();
    lis.forEach((li) => {
      const h = li.querySelector('article.pledge h1');
      const k = (h.getAttribute('title') || h.textContent).replace(/\s+/g, ' ').trim().toLowerCase();
      if (!byName.has(k)) byName.set(k, []);
      byName.get(k).push(li);
    });
    byName.forEach((same, k) => {
      const open = openStacks.has(k);
      same.forEach((li, i) => li.classList.toggle('hx-bb-dup', i > 0 && !open));
      const fig = same[0].querySelector('article.pledge figure') || same[0].querySelector('article.pledge');
      let badge = fig.querySelector(':scope > .hx-bb-badge');
      if (same.length < 2) { if (badge) badge.remove(); return; }
      if (!badge) {
        badge = document.createElement('button');
        badge.type = 'button';
        badge.className = 'hx-bb-badge';
        badge.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (openStacks.has(k)) openStacks.delete(k); else openStacks.add(k);
          stackBuyBack();
        });
        fig.appendChild(badge);
      }
      const text = open ? `${same.length} shown` : `x${same.length}`;
      if (badge.textContent !== text) badge.textContent = text;
      badge.title = open ? 'Stack them into one card again' : `${same.length} of these in your Buy Back list - click to show them all`;
    });
  }
  const bbStyle = document.createElement('style');
  bbStyle.textContent = `
    /* stronger than the grid's "#billing.buy-back ul.pledges > li { display: flex }" (equal weight lost to load order) */
    #billing.buy-back ul.pledges > li.hx-bb-dup.hx-bb-dup, #billing ul.pledges > li.hx-bb-dup.hx-bb-dup, ul.pledges > li.hx-bb-dup { display: none !important; }
    #billing article.pledge figure { position: relative !important; }
    .hx-bb-badge { position: absolute; top: 8px; left: 8px; z-index: 5; padding: 2px 9px; cursor: pointer; border: 0;
      border-radius: 10px; font: 700 13px/1.4 'Electrolize', system-ui, sans-serif; color: #0b1520; background: #25e4ff;
      box-shadow: 0 0 6px rgba(0, 0, 0, .6); }
    .hx-bb-badge:hover { background: #7ff0ff; }
  `;
  (document.head || document.documentElement).appendChild(bbStyle);

  // ----- Buy Back: "Owned" on what you have in your hangar, and a wishlist (stars) -----
  const onBuyBack = /\/buy-back-pledges/.test(location.pathname);
  // The hangar's pledges with their items: kept by the sort script on the hangar page; read here if it isn't there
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
  const HANGAR_KEY = 'hx-hangar-items3'; // upgraded pledges marked, with their current title
  const KIND_RE = /^(paints?|skins?|liveries|livery|add-?ons?|gear|equipment|standalone ships?|packages?|ships?|vehicles?|upgrades?|extras?|subscribers?(?:\s+(?:exclusive|store))?)$/i;
  // the thing itself, without the category in front or the insurance/edition after it
  const ownKey = (name) => {
    let parts = (name || '').replace(/[‘’“”"']/g, '').replace(/\s+/g, ' ').trim().split(/\s+[-–]\s+/);
    while (parts.length > 1 && KIND_RE.test(parts[0])) parts = parts.slice(1);
    while (parts.length > 1 && /^(lti|\d+\s*(year|month)s?(\s+insurance)?|warbond|standard edition|\d+\s*months?)$/i.test(parts[parts.length - 1].trim())) parts = parts.slice(0, -1);
    return norm(parts.join(' ')
      .replace(/\b(with\s+)?(lti|lifetime insurance|\d+\s*(year|month)s?\s*(insurance)?)\b/ig, ' ')
      .replace(/\bwarbond\b|\bstandalone\b/ig, ' '));
  };
  let owned = null; // Map: key -> the hangar pledge it is in
  let ownedLoading = false;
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
  async function loadOwned() {
    if (ownedLoading) return;
    ownedLoading = true;
    await ensureHangar();
    let list = [];
    try { const c = JSON.parse(localStorage.getItem(HANGAR_KEY) || 'null'); list = (c && c.list) || []; } catch { /* ignore */ }
    owned = new Map();
    // an upgraded pledge holds what it was upgraded to, not its base pledge (a Dragonfly upgraded to an Ursa)
    list.forEach((p) => [p.upgraded ? p.title : p.name, ...(p.items || []), ...(p.ships || [])].forEach((n) => { const k = ownKey(n); if (k && !owned.has(k)) owned.set(k, p.upgraded ? p.title : p.name); }));
    ownedLoading = false;
    markBuyBack();
  }

  // A paint written another way ("Paints - Cutlass - Stinger Paint" / "Cutlass Black - Stinger Paint"): the same
  // paint name and one word of the ship's name
  function paintOwned(name) {
    if (!owned || !/\b(paint|skin|livery)\b/i.test(name)) return null;
    const parts = ownKey(name).split(' ');
    const at = parts.findIndex((w) => /^(paint|skin|livery)$/.test(w));
    if (at < 1) return null;
    const full = name.replace(/[‘’“”"']/g, '').split(/\s+[-–]\s+/).filter((p) => !KIND_RE.test(p.trim()));
    if (full.length < 2) return null;
    const paint = norm(full[full.length - 1]).replace(/\b(paint|skin|livery)\b/g, '').trim();
    const ship = wordSet(full.slice(0, -1).join(' '));
    if (!paint) return null;
    for (const [k, where] of owned) {
      if (!/\b(paint|skin|livery)\b/.test(k) || !k.includes(paint)) continue;
      const kw = k.replace(paint, ' ').split(' ').filter(Boolean);
      if (kw.some((x) => ship.has(x) && !/^(paint|skin|livery)$/.test(x))) return where;
    }
    return null;
  }

  // "Banished": pledges you never want to buy back, put away in a bin (shown again with "Banished")
  const BAN_KEY = 'hx-bb-banned';
  const banned = () => { try { return new Set(JSON.parse(localStorage.getItem(BAN_KEY) || '[]')); } catch { return new Set(); } };
  const BAN_SHOW_KEY = 'hx-bb-show-banned';
  const showBanned = () => localStorage.getItem(BAN_SHOW_KEY) === '1';
  const WISH_KEY = 'hx-bb-wish';
  const wishes = () => { try { return new Set(JSON.parse(localStorage.getItem(WISH_KEY) || '[]')); } catch { return new Set(); } };
  const WISH_ONLY_KEY = 'hx-bb-wish-only';
  const wishOnly = () => localStorage.getItem(WISH_ONLY_KEY) === '1';
  const bbName = (li) => { const h = li.querySelector('article.pledge h1'); return h ? (h.getAttribute('title') || h.textContent).replace(/\s+/g, ' ').trim() : ''; };
  const bbContained = (li) => {
    const dt = [...li.querySelectorAll('article.pledge dt')].find((d) => /contained/i.test(d.textContent));
    const t = dt && dt.nextElementSibling ? dt.nextElementSibling.textContent.replace(/\s+/g, ' ').trim() : '';
    return /^\d+\s+items?$/i.test(t) ? '' : t;
  };

  // The buy-back price: only on each pledge's own buy-back page (with your VAT). Read 4 at a time, kept a day.
  const PRICE_KEY = 'hx-bb-prices1';
  const DAY = 24 * 3600 * 1000;
  let prices = {};
  try { prices = JSON.parse(localStorage.getItem(PRICE_KEY) || '{}'); } catch { prices = {}; }
  const priceQueue = [];
  let pricing = 0;
  function wantPrice(url) {
    const p = prices[url];
    if ((p && Date.now() - p.t < DAY) || priceQueue.includes(url)) return;
    priceQueue.push(url);
    pumpPrices();
  }
  function pumpPrices() {
    while (pricing < 4 && priceQueue.length) {
      const url = priceQueue.shift();
      pricing++;
      (async () => {
        try {
          const r = await pageFetch(new URL(url, location.origin).href, { credentials: 'include' });
          const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
          const el = doc.querySelector('.final-price[data-value]') || doc.querySelector('.final-price');
          const cents = el ? (parseInt(el.getAttribute('data-value'), 10) || Math.round(parseFloat((el.textContent.match(/[\d,]+(?:\.\d+)?/) || ['0'])[0].replace(/,/g, '')) * 100)) : null;
          const text = el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
          if (cents !== null) prices[url] = { c: cents, text, t: Date.now() };
        } catch { /* try again next time */ }
        pricing--;
        try { localStorage.setItem(PRICE_KEY, JSON.stringify(prices)); } catch { /* full */ }
        markBuyBack();
        pumpPrices();
      })();
    }
  }
  // Upgrades (CCUs) have no page of their own: their price is what RSI's upgrade window shows, the difference of
  // the two ships' values plus your VAT ("Railen to Tyilui": $425 - $400 = $25, +25% = $31.25). The ships' values
  // come from RSI's upgrade shop (the same one the window uses); if that can't be read, from the store's ship
  // prices (only ships on sale now, so then it is marked as an estimate).
  const CCU_KEY = 'hx-ccu-values3';
  const plainShip = (n) => norm(n).replace(/\b(standard|best in show|warbond|edition|upgrade|lti|\d+\s*(year|month)s?)\b/g, ' ').replace(/\s+/g, ' ').trim();
  let ccuP = null;
  function ccuValues() {
    if (ccuP) return ccuP;
    ccuP = (async () => {
      try {
        const c = JSON.parse(localStorage.getItem(CCU_KEY) || 'null');
        const kept = JSON.parse(localStorage.getItem('hx-ccu-msrp1') || 'null');
        // a day old at most, and not an estimate when better ship values have been kept since
        if (c && Date.now() - c.t < DAY && (c.exact || !kept || kept.t < c.t)) return c;
      } catch { /* ignore */ }
      const out = { t: Date.now(), ships: {}, vat: 0, exact: false };
      const tok = (document.cookie.match(/(?:^|;\s*)Rsi-Token=([^;]+)/) || [])[1];
      const headers = { 'Content-Type': 'application/json', ...(tok ? { 'X-Rsi-Token': decodeURIComponent(tok) } : {}) };
      const post = (u, body) => pageFetch(new URL(u, location.origin).href, { method: 'POST', credentials: 'include', headers, body: JSON.stringify(body) });
      // the VAT (and the ships on sale now, with VAT) from the store's public listing
      const onSale = {};
      try {
        for (let page = 1; page <= 5; page++) {
          const j = await (await post('/graphql', [{ operationName: 'GetBrowseListingQuery', variables: { query: { skus: { products: ['72'] }, limit: 100, page, sort: { field: 'weight', direction: 'desc' } } },
            query: 'query GetBrowseListingQuery($query: SearchQuery) { store(name: "pledge", browse: true) { listing: search(query: $query) { resources { name ... on TyItem { price { amount taxDescription } } } } } }' }])).json();
          const rs = (((j[0] || {}).data || {}).store || {}).listing ? j[0].data.store.listing.resources : [];
          if (!rs.length) break;
          rs.forEach((r) => {
            if (!r.price) return;
            onSale[plainShip(r.name)] = r.price.amount;
            const v = String((r.price.taxDescription || [])[0] || '').match(/(\d+(?:\.\d+)?)\s*%/);
            if (v) out.vat = parseFloat(v[1]);
          });
        }
      } catch (e) { log('store listing not read', e); }
      // the ships' values from RSI's upgrade shop
      try {
        await post('/api/account/v2/setAuthToken', {});
        await post('/api/ship-upgrades/setContextToken', {});
        const j = await (await post('/pledge-store/api/upgrade/graphql', [{ operationName: 'initShipUpgrade', variables: {}, query: 'query initShipUpgrade { ships { id name msrp } }' }])).json();
        const ships = ((j[0] || {}).data || {}).ships || [];
        ships.forEach((sh) => { if (sh.msrp) out.ships[plainShip(sh.name)] = sh.msrp; });
        if (ships.length) out.exact = true;
        log(`upgrade shop: ${ships.length} ship values`);
      } catch (e) { log('upgrade shop not read', e); }
      if (!out.exact) {
        // the ship values seen in the hangar's Ship Upgrade window (the add-on keeps them when you open it)
        try {
          const kept = JSON.parse(localStorage.getItem('hx-ccu-msrp1') || 'null');
          if (kept && kept.ships && Object.keys(kept.ships).length) {
            Object.entries(kept.ships).forEach(([n, v]) => { out.ships[plainShip(n)] = Number(v) > 5000 ? Number(v) : Number(v) * 100; });
            out.exact = true;
            log(`ship values from the Ship Upgrade window (${Object.keys(kept.ships).length} ships)`);
          }
        } catch { /* ignore */ }
      }
      out.sale = Object.keys(onSale); // the ships on sale in the store now
      if (!out.exact) { out.ships = onSale; } // with VAT already
      try { localStorage.setItem(CCU_KEY, JSON.stringify(out)); } catch { /* full */ }
      return out;
    })();
    return ccuP;
  }
  // The Star Citizen Wiki's pledge prices of all ships (for upgrades RSI's upgrade shop doesn't have now):
  // a grey "what it would cost" price. Kept a week.
  const WIKI_PRICE_KEY = 'hx-wiki-prices2';
  let wikiPrices = null, wikiPricing = false;
  let wikiAge = Infinity; // kept for good (a ship that left the store keeps its price), looked up again after a week
  try { const w = JSON.parse(localStorage.getItem(WIKI_PRICE_KEY) || 'null'); if (w && w.ships) { wikiPrices = w.ships; wikiAge = Date.now() - w.t; } } catch { /* ignore */ }
  // Ship prices from the Star Citizen Wiki's API (its ship matrix: every ship with its pledge price in dollars, 2 pages).
  // (starcitizen.tools' own "ask" query is gone - it gave nothing.) Kept as cents, like before.
  function loadWikiPrices() {
    if ((wikiPrices && wikiAge < 7 * DAY) || wikiPricing) return;
    wikiPricing = true;
    const ships = { ...(wikiPrices || {}) }; // (ships the wiki no longer lists keep their last price)
    // (through the add-on's background script - not held back by the page's own rules; plain fetch if not there)
    const getJson = (u) => (typeof GM_xmlhttpRequest === 'function'
      ? new Promise((ok, bad) => GM_xmlhttpRequest({ url: u, timeout: 30000,
        onload: (r) => { try { ok(JSON.parse(r.responseText)); } catch (e) { bad(new Error(`not JSON (${r.status})`)); } },
        onerror: (e) => bad(new Error(String((e && (e.error || e.statusText)) || 'request failed'))), ontimeout: () => bad(new Error('timeout')) }))
        .catch((e) => { log('wiki API via the add-on failed, trying directly', e.message); return fetch(u).then((r) => r.json()); })
      : fetch(u).then((r) => r.json()));
    const page = (n) => getJson(`https://api.star-citizen.wiki/api/shipmatrix/vehicles?page%5Bsize%5D=200&page%5Bnumber%5D=${n}`)
      .then((j) => {
        ((j && j.data) || []).forEach((x) => {
          const v = Number(x && x.msrp);
          if (x && x.name && v > 0) ships[plainShip(x.name)] = Math.round(v * 100);
        });
        const last = (j && j.meta && j.meta.last_page) || 1;
        if (n < last && n < 10) return page(n + 1);
        if (!Object.keys(ships).length) throw new Error('no prices');
        wikiPrices = ships; wikiAge = 0;
        try { localStorage.setItem(WIKI_PRICE_KEY, JSON.stringify({ t: Date.now(), ships })); } catch { /* full */ }
        log(`wiki ship prices: ${Object.keys(ships).length}`);
        ccuSeedSig = '';
        markBuyBack();
        if (typeof ccuRender === 'function') ccuRender();
        return null;
      });
    page(1).catch((e) => { log('wiki ship prices not read', e && e.message); setTimeout(() => { wikiPricing = false; }, 10 * 60000); }); // (again in 10 minutes at the earliest)
  }

  // The ship upgraded to is now worth no more than the one upgraded from (prices change: a Railen went from
  // concept price to $400, above a Corsair): no upgrade price - said in grey instead of nothing
  function downgrade(m, from, to) {
    const d = (v) => `$${(Number(v) / 100).toFixed(0)}`; // (cents here)
    const toName = m[2].replace(/\s+(standard|warbond|best in show)?\s*(edition|upgrade)\s*$/i, '');
    return { c: 0, text: 'No upgrade price now', off: true, t: Date.now(),
      title: `${toName} (${d(to)}) is now worth no more than ${m[1]} (${d(from)}), so RSI has no upgrade price for it. Bought back, it costs what you paid for it.` };
  }
  // A ship's value by name, also when the names differ a bit ("Tumbril - Nova Tank" is the "Nova",
  // "Khartu-Al" the "Khartu-al"): same name, else the longest ship name whose words are all in it,
  // else the ship whose name has all its words (fewest extra)
  function valueOf(map, name) {
    if (!map || !name) return undefined;
    const k = plainShip(name);
    if (map[k] != null) return map[k];
    const want = new Set(k.split(' ').filter(Boolean));
    let best = null;
    for (const key of Object.keys(map)) {
      const ws = key.split(' ').filter(Boolean);
      if (ws.length && ws.every((w) => want.has(w)) && (!best || ws.length > best.n)) best = { n: ws.length, v: map[key] };
    }
    if (best) return best.v;
    for (const key of Object.keys(map)) {
      const ws = new Set(key.split(' ').filter(Boolean));
      if (want.size && [...want].every((w) => ws.has(w)) && (!best || ws.size < best.n)) best = { n: ws.size, v: map[key] };
    }
    return best ? best.v : undefined;
  }
  // Buy-back tokens: backer accounts get one early in January, April, July and October (one each 90 days),
  // and they don't stack. When the next one comes, how many days until then, and how many you have (if RSI's
  // page says so).
  function bbTokens(bar) {
    // up in the page's header, under RSI's "Note: Coupons and store credits cannot be used..." (where RSI writes
    // your token when you have one); in our bar if that note isn't found
    const note = [...document.querySelectorAll('#billing p, #billing div, #billing span')]
      .filter((e) => /coupons and store credits/i.test(e.textContent) && e.textContent.length < 300)
      .sort((a, b) => a.textContent.length - b.textContent.length)[0];
    let el = document.querySelector('.hx-bb-tokens');
    if (!el) { el = document.createElement('p'); el.className = 'hx-bb-tokens'; }
    if (note) { if (note.nextElementSibling !== el) note.after(el); el.classList.add('hx-in-head'); }
    else if (el.parentElement !== bar) { bar.appendChild(el); el.classList.remove('hx-in-head'); }
    const now = new Date();
    const next = [0, 3, 6, 9].map((mo) => new Date(now.getFullYear(), mo, 1)).find((d) => d > now) || new Date(now.getFullYear() + 1, 0, 1);
    const days = Math.ceil((next - now) / 86400000);
    const month = next.toLocaleString('en-US', { month: 'long' });
    // RSI's own count, wherever its page writes it ("You have 1 buy back token", "Buy back tokens: 0" ...)
    const page = ((document.querySelector('#billing, main, body') || document.body).innerText || '').split(el.textContent || '\u0000').join(' ');
    const m = page.match(/(\d+)\s+(?:buy[\s-]?back\s+)?tokens?\b/i) || page.match(/buy[\s-]?back\s+tokens?(?:\s+available)?\s*[:=]\s*(\d+)/i);
    const have = m ? parseInt(m[1], 10) : null;
    const when = `early ${month}${next.getFullYear() !== now.getFullYear() ? ' ' + next.getFullYear() : ''} (in ${days} day${days === 1 ? '' : 's'})`;
    const text = have === null ? `🎫 Next buy-back token: ${when}`
      : have > 0 ? `🎫 You have ${have} buy-back token${have > 1 ? 's' : ''} · the next one, ${when}, won't stack - use this one first`
        : `🎫 No buy-back token now · the next one: ${when}`;
    if (el.textContent !== text) el.textContent = text;
    el.title = 'Backer accounts get a buy-back token early in January, April, July and October (one every 90 days); tokens don\'t stack';
  }
  function ccuPrice(name) {
    // "Upgrade - Railen to Corsair Warbond Edition", "Ship Upgrades - Tumbril - Nova Tank to Cutlass Red Upgrade"
    const m = name.replace(/\[#?\d+\]/g, '').match(/^\s*(?:ship\s+upgrades?|upgrade|ccu)\s*[-–:]\s*(.+?)\s+to\s+(.+?)(?:\s+upgrade)?\s*$/i);
    if (!m) return undefined; // not an upgrade
    const c = ccuValues.done;
    if (!c) { ccuValues().then((v) => { ccuValues.done = v; markBuyBack(); }); return null; }
    const from = valueOf(c.ships, m[1]);
    const to = valueOf(c.ships, m[2]);
    // RSI's upgrade shop doesn't have one of the two ships now (RSI: "There is no ship upgrades available for
    // Railen"): no price, in grey
    if (c.exact && (!from || !to)) {
      const gone = !from ? m[1] : m[2].replace(/\s+(standard|warbond|best in show)?\s*(edition|upgrade)\s*$/i, '');
      // what it would cost: the ship values RSI has, the wiki's prices for the rest (plus your VAT)
      loadWikiPrices();
      const wf = from || valueOf(wikiPrices, m[1]);
      const wt = to || valueOf(wikiPrices, m[2]);
      if (wf && wt && wt > wf) {
        const cents = Math.round((wt - wf) * (1 + c.vat / 100));
        return { c: cents, text: `≈ $${(cents / 100).toFixed(2)} USD`, off: true, t: Date.now(),
          title: `Not available in RSI's upgrade shop now (${gone}). What it would cost: $${((wt - wf) / 100).toFixed(2)} + ${c.vat}% VAT, with ship prices from the Star Citizen Wiki` };
      }
      if (wf && wt && wt <= wf) return downgrade(m, wf, wt);
      return { c: 0, text: 'Not available now', off: true, t: Date.now(),
        title: `RSI's upgrade shop has no upgrades with ${gone} at the moment` };
    }
    if (from && to && to <= from) return downgrade(m, from, to);
    if (!from || !to) return null;
    const cents = c.exact ? Math.round((to - from) * (1 + c.vat / 100)) : to - from;
    // (an upgrade from Buy Back can be bought whether or not its ship is in the store now: never greyed out)
    const off = false;
    return { c: cents, text: `${c.exact ? '' : '≈ '}$${(cents / 100).toFixed(2)} USD`, t: Date.now(), off,
      title: (c.exact ? `$${((to - from) / 100).toFixed(2)} + ${c.vat}% VAT` : 'Estimate from the store prices of the two ships (not RSI\'s upgrade price)')
        + (off ? ` - ${m[2]} is not on sale in the store now: what it would cost when it is` : '') };
  }

  function showPrice(li) {
    const a = li.querySelector('article.pledge a[href*="/pledge/buyback/"]');
    const dl = li.querySelector('article.pledge dl');
    if (!dl) return;
    let p = null;
    let ccu = ccuPrice(bbName(li));
    if (ccu === undefined) ccu = ccuPrice(bbContained(li)); // (the name without "Upgrade - ": the Contained line has it)
    if (ccu !== undefined) p = ccu;
    else {
      if (!a) return;
      const url = a.getAttribute('href');
      p = prices[url];
      if (!p || Date.now() - p.t >= DAY) wantPrice(url);
    }
    if (!p) return;
    let dd = dl.querySelector(':scope > dd.hx-bb-price');
    if (!dd) {
      const dt = document.createElement('dt');
      dt.className = 'hx-bb-price';
      dt.textContent = 'Price'; // RSI's own style adds the ":"
      dd = document.createElement('dd');
      dd.className = 'hx-bb-price';
      dl.append(dt, dd);
    }
    const text = p.text || `$${(p.c / 100).toFixed(2)} USD`;
    if (dd.textContent !== text) dd.textContent = text;
    if (p.title && dd.title !== p.title) dd.title = p.title;
    if (dd.classList.contains('hx-off') !== !!p.off) dd.classList.toggle('hx-off', !!p.off);
  }

  // The category in front of a Buy Back pledge's name ("Paints - ", "Standalone Ships - ", "Upgrade - "): hidden,
  // as on the hangar cards (the name itself says what it is: "… Paint", "X to Y")
  const BB_PREFIX = /^(\s*(?:standalone\s+)?(?:ships?|vehicles?|packages?|gear|equipment|paints?|skins?|add-?ons?|upgrades?|(?:hangar\s+)?decorations?|flair|subscribers?(?:\s+(?:exclusive|store|exclusives))?|combos?|bundles?|extras?)\s+[-–]\s+)(?=\S)/i;
  function bbPrefixes() {
    document.querySelectorAll('ul.pledges article.pledge h1').forEach((h) => {
      if (h.querySelector('.hx-prefix')) return;
      const tn = [...h.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      const m = tn && tn.textContent.match(BB_PREFIX);
      if (!m) return;
      const span = document.createElement('span');
      span.className = 'hx-prefix';
      span.textContent = m[1];
      tn.textContent = tn.textContent.slice(m[1].length);
      h.insertBefore(span, tn);
    });
  }

  function markBuyBack() {
    if (onBuyBack) bbPrefixes();
    if (!onBuyBack) return;
    const lis = [...document.querySelectorAll('ul.pledges > li')].filter((li) => li.querySelector('article.pledge h1'));
    if (!lis.length) return;
    if (owned === null) loadOwned();
    lis.forEach(showPrice);
    const w = wishes();
    const bans = banned();
    lis.forEach((li) => {
      const name = bbName(li);
      const key = ownKey(name);
      const pic = li.querySelector('article.pledge figure') || li.querySelector('article.pledge');
      // the star and "Owned" share the picture's top-right corner, side by side
      let fig = pic.querySelector(':scope > .hx-bb-corner');
      if (!fig) { fig = document.createElement('div'); fig.className = 'hx-bb-corner'; pic.appendChild(fig); }
      // Warbond (bought with new money only)
      const wb = /\bwarbond\b/i.test(name);
      if (li.classList.contains('hx-bb-warbond') !== wb) li.classList.toggle('hx-bb-warbond', wb);
      let wbTag = fig.querySelector(':scope > .hx-bb-wb');
      if (wb && !wbTag) {
        wbTag = document.createElement('span');
        wbTag.className = 'hx-bb-wb';
        wbTag.textContent = 'Warbond';
        wbTag.title = 'Warbond: paid with new money only (not store credit)';
        fig.prepend(wbTag);
      } else if (!wb && wbTag) wbTag.remove();
      // Owned: the pledge itself, or (one item in it) that item, anywhere in your hangar
      const where = owned && (owned.get(key) || owned.get(ownKey(bbContained(li))) || paintOwned(name));
      let tag = fig.querySelector(':scope > .hx-bb-owned');
      if (where && !tag) {
        tag = document.createElement('span');
        tag.className = 'hx-bb-owned';
        tag.textContent = 'Owned';
        fig.appendChild(tag); // after the star: in the corner itself
      } else if (!where && tag) { tag.remove(); tag = null; }
      if (tag) { const t = `You have this in your hangar: ${where}`; if (tag.title !== t) tag.title = t; }
      // the star
      let star = fig.querySelector(':scope > .hx-bb-star');
      if (!star) {
        star = document.createElement('button');
        star.type = 'button';
        star.className = 'hx-bb-star';
        star.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const ws = wishes();
          if (ws.has(key)) ws.delete(key); else ws.add(key);
          try { localStorage.setItem(WISH_KEY, JSON.stringify([...ws])); } catch { /* ignore */ }
          markBuyBack();
        });
        fig.prepend(star);
      }
      const on = w.has(key);
      if (star.classList.contains('on') !== on) star.classList.toggle('on', on);
      const st = on ? '★' : '☆';
      if (star.textContent !== st) star.textContent = st;
      star.title = on ? 'On your wishlist - click to take it off' : 'Add to your wishlist (to buy back later)';
      li.classList.toggle('hx-bb-unwished', wishOnly() && !on);
      // the "no parking" sign: put it away in the bin (or take it out again)
      let ban = fig.querySelector(':scope > .hx-bb-ban');
      if (!ban) {
        ban = document.createElement('button');
        ban.type = 'button';
        ban.className = 'hx-bb-ban';
        ban.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const bs = banned();
          if (bs.has(key)) bs.delete(key); else bs.add(key);
          try { localStorage.setItem(BAN_KEY, JSON.stringify([...bs])); } catch { /* ignore */ }
          markBuyBack();
        });
        fig.prepend(ban);
      }
      const isBan = bans.has(key);
      const bt = isBan ? '↩' : '🚫';
      if (ban.textContent !== bt) ban.textContent = bt;
      ban.title = isBan ? 'Banished - click to take it out of the bin again' : 'Banish: put it away (never want to buy this back) - "Banished" above the list shows them';
      li.classList.toggle('hx-bb-isbanned', isBan);
      li.classList.toggle('hx-bb-banished', isBan && !showBanned());
    });
    // "Wishlist only" above the list
    const ul = document.querySelector('ul.pledges');
    let bar = document.querySelector('.hx-bb-bar');
    if (ul && !bar) {
      bar = document.createElement('div');
      bar.className = 'hx-bb-bar';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hx-bb-wishonly';
      b.addEventListener('click', (e) => {
        e.preventDefault();
        try { localStorage.setItem(WISH_ONLY_KEY, wishOnly() ? '0' : '1'); } catch { /* ignore */ }
        markBuyBack();
      });
      bar.appendChild(b);
      ul.before(bar);
    }
    if (bar) bbTokens(bar);
    if (bar && !bar.querySelector('.hx-bb-showban')) {
      const sb = document.createElement('button');
      sb.type = 'button';
      sb.className = 'hx-bb-wishonly hx-bb-showban';
      sb.addEventListener('click', (e) => {
        e.preventDefault();
        try { localStorage.setItem(BAN_SHOW_KEY, showBanned() ? '0' : '1'); } catch { /* ignore */ }
        markBuyBack();
      });
      bar.appendChild(sb);
    }
    if (bar) {
      const sb = bar.querySelector('.hx-bb-showban');
      const st = `🚫 Banished (${bans.size})`;
      if (sb.textContent !== st) sb.textContent = st;
      sb.classList.toggle('on', showBanned());
      sb.title = showBanned() ? 'Showing the banished pledges (faded) - click to hide them' : 'Show the pledges you banished';
      const b = bar.querySelector('.hx-bb-wishonly');
      const text = `★ Wishlist only (${w.size})`;
      if (b.textContent !== text) b.textContent = text;
      b.classList.toggle('on', wishOnly());
      b.title = 'Show only the pledges you starred (on this page of the Buy Back list)';
    }
  }
  const bbStyle2 = document.createElement('style');
  bbStyle2.textContent = `
    /* the picture's top-right corner: the star, then "Owned" (the same label as in the store) in the corner itself */
    .hx-bb-corner { position: absolute; top: 0; right: 0; z-index: 6; display: flex; align-items: flex-start; gap: 6px; }
    .hx-bb-owned { pointer-events: auto;
      padding: 3px 10px 4px 14px; font: 700 12px/1.2 system-ui, sans-serif; letter-spacing: .3px; color: #fff;
      background: linear-gradient(90deg, #cd222c, #a3191f);
      clip-path: polygon(0 0, 100% 0, 100% 100%, 8px 100%, 0 calc(100% - 8px)); box-shadow: 0 1px 4px rgba(0, 0, 0, .4); }
    .hx-bb-star { margin: 4px 4px 0 0; width: 28px; height: 28px; padding: 0; border: 0; flex: none;
      background: rgba(8, 20, 30, .75); border-radius: 50%; cursor: pointer; font: 19px/28px system-ui, sans-serif; color: #9fb3c0; }
    .hx-bb-owned ~ .hx-bb-star, .hx-bb-star:has(~ .hx-bb-owned) { margin-right: 0; }
    .hx-bb-star:hover { color: #ffd34d; }
    .hx-bb-star.on { color: #ffd34d; text-shadow: 0 0 6px rgba(255, 211, 77, .7); }
    .hx-bb-bar { margin: 0 0 14px; }
    .hx-bb-tokens { display: inline; margin-left: 14px; color: #9fc4d6; font-size: 13px; white-space: nowrap; }
    .hx-bb-tokens.hx-in-head { display: block; margin: 10px 0 0; color: #fff; font-size: 13px; }
    ul.pledges article.pledge h1 .hx-prefix { display: none !important; }
    /* Warbond: new money only - a red edge and label, the price in red */
    ul.pledges > li.hx-bb-warbond article.pledge { box-shadow: inset 0 0 0 2px rgba(205, 34, 44, .75) !important; }
    .hx-bb-wb { pointer-events: auto; padding: 3px 9px 4px; font: 700 12px/1.2 system-ui, sans-serif; letter-spacing: .3px; color: #ffd0d3;
      background: rgba(60, 8, 12, .9); border: 1px solid #cd222c; }
    ul.pledges > li.hx-bb-warbond article.pledge dd.hx-bb-price { color: #ff5a63 !important; }
    ul.pledges > li.hx-bb-warbond article.pledge dd.hx-bb-price.hx-off { color: #8a8f96 !important; }
    #billing article.pledge dd.hx-bb-price { color: #ffd34d !important; font-weight: 700; }
    #billing article.pledge dd.hx-bb-price.hx-off { color: #8a8f96 !important; font-weight: 400; font-style: italic; }
    .hx-bb-wishonly { padding: 6px 14px; cursor: pointer; font: 14px/1.4 'Electrolize', system-ui, sans-serif; color: #9fefff;
      background: rgba(12, 30, 45, .9); border: 1px solid rgba(37, 228, 255, .4); }
    .hx-bb-wishonly.on { color: #0b1520; background: #ffd34d; border-color: #ffd34d; }
    #billing.buy-back ul.pledges > li.hx-bb-unwished.hx-bb-unwished, ul.pledges > li.hx-bb-unwished { display: none !important; }
    #billing.buy-back ul.pledges > li.hx-bb-banished.hx-bb-banished, ul.pledges > li.hx-bb-banished { display: none !important; }
    ul.pledges > li.hx-bb-isbanned article.pledge { opacity: .45; filter: grayscale(.8); }
    .hx-bb-ban { margin: 4px 0 0; width: 28px; height: 28px; padding: 0; border: 0; flex: none; cursor: pointer;
      background: rgba(8, 20, 30, .75); border-radius: 50%; font: 15px/28px system-ui, sans-serif; color: #fff; opacity: .55; }
    .hx-bb-ban:hover, ul.pledges > li.hx-bb-isbanned .hx-bb-ban { opacity: 1; }
    .hx-bb-showban { margin-left: 8px; }
    .hx-bb-showban.on { color: #fff; background: #6b1d24; border-color: #e0525c; }
  `;
  if (onBuyBack) (document.head || document.documentElement).appendChild(bbStyle2);

  // ----- Buy Back: click a picture to see it big (the same viewer as in the hangar: zoom, drag, full resolution) -----
  const VARIANTS = 'subscribers_vault_thumbnail|heap_infobox|store_small|store_slideshow_small|product_thumb_large|product_thumb_medium_and_small|product_thumb_medium|product_thumb_small|post_section_header';
  const NEW_FMT = new RegExp(`(media\\.robertsspaceindustries\\.com/[a-z0-9]+/)(?:${VARIANTS})\\.(jpe?g|png|webp)`, 'i');
  const OLD_FMT = new RegExp(`(/media/[a-z0-9]+/)(?:${VARIANTS})(/)`, 'i');
  const abs = (u) => new URL(u, location.href).href;

  function bgUrl(el) {
    if (el.tagName === 'IMG') return el.currentSrc || el.getAttribute('src');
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
  document.head.appendChild(lbStyle); // (Buy Back, and the Ship Upgrade window in the hangar)
  const bbPicStyle = '#billing ul.pledges article.pledge figure img { cursor: zoom-in; }';
  if (onBuyBack) lbStyle.textContent += bbPicStyle;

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

  // Open the viewer when a Buy Back picture is clicked (not on our star/"Owned"/"x2")
  document.addEventListener('click', (e) => {
    if (!onBuyBack || !e.target.closest) return;
    if (e.target.closest('.hx-bb-corner, .hx-bb-badge, .hx-lb')) return;
    const fig = e.target.closest('#billing ul.pledges article.pledge figure');
    const el = fig && fig.querySelector('img');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    openViewer(bgUrl(el), fullUrl(el), false);
  }, true);


  // ----- Ship Upgrade window (RSI's "Ship upgrades" button in the hangar) -----
  // RSI's lists are "virtual": only the rows on screen exist in the page, so they can't be filtered by hiding
  // rows. Instead the ships RSI's window loads are read as they arrive (its own requests), and our filter shows
  // the matching ships in a list of its own; "Select" picks the ship in RSI's list by searching for it.
  const ccuShips = new Map(); // id -> { id, name, msrp, focus, type, maker, img }
  const ccuLog = (...a) => console.log('[hx-ccu]', ...a);
  function ccuCollect(text) {
    let data;
    try { data = JSON.parse(text); } catch { return; }
    const firstMedia = (o, depth = 0) => {
      if (!o || depth > 4) return '';
      if (typeof o === 'string') return /media\.robertsspaceindustries\.com\/[a-z0-9]+\//i.test(o) ? o : '';
      if (typeof o !== 'object') return '';
      for (const k of Object.keys(o)) { const u = firstMedia(o[k], depth + 1); if (u) return u; }
      return '';
    };
    let added = 0;
    const walk = (o, depth = 0) => {
      if (!o || typeof o !== 'object' || depth > 12) return;
      if (Array.isArray(o)) { o.forEach((x) => walk(x, depth + 1)); return; }
      if (o.id != null && typeof o.name === 'string' && (o.msrp != null || o.focus != null)) {
        const id = String(o.id);
        const old = ccuShips.get(id) || {};
        const maker = o.manufacturer && typeof o.manufacturer === 'object' ? (o.manufacturer.name || '') : (o.manufacturer || '');
        ccuShips.set(id, {
          id, name: o.name.trim(),
          msrp: o.msrp != null ? Number(o.msrp) : old.msrp,
          focus: String(o.focus || old.focus || ''), type: String(o.type || old.type || ''),
          maker: String(maker || old.maker || ''),
          img: firstMedia(o.medias || o.media || o.images) || old.img || '',
        });
        added++;
      }
      Object.keys(o).forEach((k) => walk(o[k], depth + 1));
    };
    walk(data);
    if (added) {
      ccuLog(`${added} ship entries read (${ccuShips.size} ships)`);
      // kept for Buy Back: the upgrades there are priced from these ship values
      try {
        let keep = {};
        try { keep = (JSON.parse(localStorage.getItem('hx-ccu-msrp1') || 'null') || {}).ships || {}; } catch { /* ignore */ }
        ccuShips.forEach((sh) => { if (sh.msrp != null && !sh.estimate && !sh.own) keep[sh.name] = sh.msrp; });
        localStorage.setItem('hx-ccu-msrp1', JSON.stringify({ t: Date.now(), ships: keep }));
      } catch { /* full */ }
      ccuRender();
    }
  }
  document.addEventListener('hx-ccu-data', (e) => ccuCollect(String(e.detail || ''))); // (for testing)
  // The ships RSI's lists show (both lists, "All ships" too): name, kind, maker, value and picture, read from the
  // rows as they are drawn - so the filters work even when the window's requests can't be read.
  function ccuHarvest() {
    let added = 0;
    document.querySelectorAll('.ShipItem').forEach((row) => {
      if (row.closest('.hx-ccu')) return; // our copies
      const n = row.querySelector('.ShipItem-general-information-name');
      const name = n && n.textContent.replace(/\s+/g, ' ').replace(/^the\s+/i, '').trim();
      if (!name) return;
      const txt = row.textContent.replace(/\s+/g, ' ');
      const val = txt.match(/\$\s*([\d,]+(?:\.\d+)?)/);
      if (!val) return;
      const dollarsVal = parseFloat(val[1].replace(/,/g, ''));
      const lines = [...row.querySelectorAll('*')].filter((e) => !e.children.length).map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
      const focus = lines.find((l) => /^[A-Za-z][\w\s-]*\/[\w\s/-]+$/.test(l) && l.length < 40) || '';
      const byIdx = lines.findIndex((l) => /^by$/i.test(l));
      const maker = byIdx >= 0 ? (lines[byIdx + 1] || '') : ((txt.match(/\bBy\s*([A-Z][A-Z0-9 &'.-]+?)(?=\s*Ship value|\s*\$|$)/) || [])[1] || '');
      const im = row.querySelector('image');
      const img = im ? (im.getAttribute('xlink:href') || im.getAttribute('href') || '') : '';
      const label = row.getAttribute('data-store-action-label') || '';
      const id = (label.match(/\(id:\s*(\d+)\)/) || [])[1] || 'n:' + name.toLowerCase();
      const k = shipKey(name);
      const old = [...ccuShips.values()].find((x) => x.name.toLowerCase() === name.toLowerCase() || shipKey(x.name) === k);
      const live = /ship value/i.test(txt); // RSI's own value now (its price changed? then that one, kept from now on)
      const same = old && old.msrp != null && !old.estimate && Math.abs(dollars(old.msrp) - dollarsVal) < 0.005;
      if (old && old.msrp != null && !old.estimate && !old.own && old.focus && old.img && (same || !live)) { if (live) old.live = true; return; }
      const key = old ? old.id : id;
      // values as dollars (all ships are under $5,000; see dollars()); RSI's own value beats the wiki's estimate
      const rsiVal = !old || old.msrp == null || old.estimate || live;
      ccuShips.set(key, { ...(old || {}), id: key, name: old ? old.name : name, msrp: rsiVal ? dollarsVal : old.msrp, estimate: false, own: false, live: live || (old && old.live),
        focus: (old && old.focus) || focus, type: (old && old.type) || '', maker: (old && old.maker) || maker.trim(), img: (old && old.img) || img });
      added++;
    });
    if (added) {
      try {
        let keep = {};
        try { keep = (JSON.parse(localStorage.getItem('hx-ccu-msrp1') || 'null') || {}).ships || {}; } catch { /* ignore */ }
        ccuShips.forEach((sh) => { if (sh.msrp != null && !sh.estimate && !sh.own) keep[sh.name] = sh.msrp; });
        localStorage.setItem('hx-ccu-msrp1', JSON.stringify({ t: Date.now(), ships: keep }));
      } catch { /* full */ }
    }
    return added;
  }
  // ALL ships, also those not for sale now (to plan with): RSI's ship matrix gives every ship with its picture, kind
  // and maker (kept a week, only what is needed); prices from the values kept from this window, else the wiki.
  const MATRIX_KEY = 'hx-ship-matrix1';
  let matrix = null, matrixLoading = false, matrixAge = Infinity; // kept for good, read again after a week
  try { const m = JSON.parse(localStorage.getItem(MATRIX_KEY) || 'null'); if (m && m.ships) { matrix = m.ships; matrixAge = Date.now() - m.t; } } catch { /* ignore */ }
  function loadMatrix() {
    if ((matrix && matrixAge < 7 * DAY) || matrixLoading) return;
    matrixLoading = true;
    pageFetch(`${location.origin}/ship-matrix/index`, { credentials: 'include' }).then((r) => r.json()).then((j) => {
      const ships = ((j && j.data) || []).map((x) => {
        const im = (x.media && x.media[0]) || {};
        const imgs = im.images || {};
        return { name: x.name, focus: x.focus || '', type: x.type || '', maker: (x.manufacturer && x.manufacturer.name) || '',
          img: imgs.product_thumb_large || imgs.store_small || imgs.slideshow || '', full: im.source_url || '' };
      }).filter((x) => x.name);
      if (!ships.length) throw new Error('empty');
      matrix = ships; matrixAge = 0;
      try { localStorage.setItem(MATRIX_KEY, JSON.stringify({ t: Date.now(), ships })); } catch { /* full */ }
      ccuLog(`ship matrix: ${ships.length} ships`);
      ccuSeedSig = '';
      ccuRender();
    }).catch((e) => { ccuLog('ship matrix not read', e && e.message); setTimeout(() => { matrixLoading = false; }, 10 * 60000); });
  }
  const shipKey = (n) => plainShip(String(n || '').replace(/^(the\s+)/i, ''));
  // Ships on sale in the store now (its public ship list, read again after an hour: a sale - the Sabres in a weekend
  // event - starts during the day, and a list from the morning called them "Unavailable"): the others get an "Unavailable" banner -
  // still shown, with their (kept) price, to plan with
  const saleKey = (n) => shipKey(String(n || '').replace(/\s+-\s+\d+\s*years?\b.*$/i, '').replace(/\s+(buggy|rover)\s*$/i, '')).replace(/[^a-z0-9]/g, '');
  const SALE_KEY = 'hx-store-sale1';
  let onSale = null, saleLoading = false;
  try { const o = JSON.parse(localStorage.getItem(SALE_KEY) || 'null'); if (o && o.keys && o.keys.length) { onSale = new Set(o.keys); onSale.t = o.t; } } catch { /* ignore */ }
  async function loadSale() {
    if ((onSale && onSale.t && Date.now() - onSale.t < 60 * 60000) || saleLoading) return;
    saleLoading = true;
    try {
      const tok = (document.cookie.match(/(?:^|;\s*)Rsi-Token=([^;]+)/) || [])[1];
      const headers = { 'Content-Type': 'application/json', ...(tok ? { 'X-Rsi-Token': decodeURIComponent(tok) } : {}) };
      const keys = [];
      for (let page = 1; page <= 6; page++) {
        const j = await (await pageFetch(`${location.origin}/graphql`, { method: 'POST', credentials: 'include', headers, body: JSON.stringify([{ operationName: 'GetBrowseListingQuery',
          variables: { query: { skus: { products: ['72'] }, limit: 100, page, sort: { field: 'weight', direction: 'desc' } } },
          query: 'query GetBrowseListingQuery($query: SearchQuery) { store(name: "pledge", browse: true) { listing: search(query: $query) { resources { name } } } }' }]) })).json();
        const rs = (((j[0] || {}).data || {}).store || {}).listing ? j[0].data.store.listing.resources : [];
        if (!rs.length) break;
        rs.forEach((r) => r && r.name && keys.push(saleKey(r.name)));
      }
      if (keys.length < 10) throw new Error(`${keys.length} ships`);
      onSale = new Set(keys);
      onSale.t = Date.now();
      try { localStorage.setItem(SALE_KEY, JSON.stringify({ t: Date.now(), keys })); } catch { /* full */ }
      ccuLog(`on sale in the store now: ${keys.length} ships`);
      ccuRender();
    } catch (e) { ccuLog('store ship list not read', e && e.message); setTimeout(() => { saleLoading = false; }, 10 * 60000); }
  }
  const unavailable = (s) => {
    // a ship picked to upgrade from and RSI's To list for it read: what RSI offers for it is what is available
    if (ccuFrom && !ccuFrom.planOnly && ccuOffered && ccuOffered.set && ccuOffered.from === shipKey(ccuFrom.name)) return !ccuOffered.set.has(shipKey(s.name));
    return !!(onSale && !onSale.has(saleKey(s.name)));
  };
  let ccuSeedSig = '';
  // A hangar name to the ship it is, also when the names differ: "Idris-M Frigate" is the Idris-M, "Nova Tank" the
  // Nova, "Genesis Starliner" the Genesis, "Hercules Starlifter A2" the A2 Hercules Starlifter - the ship whose name's
  // words are all in it (the one with the most words; none when two fit equally)
  // Ships never sold for money (rewards, or only with another ship): no value to show, said so (the F8C Lightning
  // was - to Golden Ticket holders in 2023 - so not here)
  // Chairman's Club (Concierge) reward ships: the F8C Lightning (Wing Commander), its Executive Edition (Praetorian)
  const CONCIERGE_SHIPS = new Set(['F8C Lightning', 'F8C Lightning Executive Edition'].map((n) => shipKey(n)));
  const NEVER_SOLD = new Set(['F8C Lightning Executive Edition', 'F7A Hornet Mk I', 'C8 Pisces'].map((n) => shipKey(n)));
  const shipWords = (n) => norm(String(n || '').replace(/^\s*the\s+/i, '')).split(' ').filter(Boolean);
  const findCache = new Map();
  function findShipFor(name, byKey) {
    const k = shipKey(name);
    if (byKey && byKey.has(k)) return byKey.get(k);
    const ck = `${k}|${ccuShips.size}`;
    if (findCache.has(ck)) return findCache.get(ck);
    const have = new Set(shipWords(name));
    let best = null, bestN = 0, tie = false;
    ccuShips.forEach((s) => {
      const w = shipWords(s.name);
      if (!w.length || !w.every((x) => have.has(x))) return;
      if (w.length > bestN) { best = s; bestN = w.length; tie = false; } else if (w.length === bestN && best && shipKey(best.name) !== shipKey(s.name)) tie = true;
    });
    const r = tie ? null : best;
    findCache.set(ck, r);
    return r;
  }
  // Your own value for a ship (click its price to set it): for ships whose known value is old or missing (the wiki
  // still has an Idris-M at $1,000) - kept, used for the upgrade costs; RSI's own value, when it shows one, still wins
  const OWN_KEY = 'hx-ccu-own1';
  let ownVals = {};
  try { ownVals = JSON.parse(localStorage.getItem(OWN_KEY) || '{}') || {}; } catch { /* ignore */ }
  function setOwnValue(name, v) {
    const k = shipKey(name);
    if (v > 0) ownVals[k] = v; else delete ownVals[k];
    try { localStorage.setItem(OWN_KEY, JSON.stringify(ownVals)); } catch { /* full */ }
    ccuShips.forEach((x) => { if (shipKey(x.name) === k && x.own) { x.msrp = x.ownWas; x.estimate = x.ownEst; delete x.own; } });
    ccuSeedSig = '';
    document.querySelectorAll('body > .hx-ccu').forEach((b) => { delete b.dataset.sig; }); // (drawn again)
    ccuRender();
  }
  function ccuSeed() {
    loadMatrix();
    loadSale();
    loadWikiPrices();
    let kept = {};
    try { kept = (JSON.parse(localStorage.getItem('hx-ccu-msrp1') || 'null') || {}).ships || {}; } catch { /* ignore */ }
    const sig = [matrix ? matrix.length : 0, wikiPrices ? Object.keys(wikiPrices).length : 0, Object.keys(kept).length, ccuShips.size].join('/');
    if (sig === ccuSeedSig) return;
    const byKey = new Map();
    ccuShips.forEach((s) => byKey.set(shipKey(s.name), s));
    const keptByKey = {};
    Object.entries(kept).forEach(([n, v]) => { keptByKey[shipKey(n)] = Number(v); });
    // ships the wiki gives no price, though RSI sold them (their store price then)
    const KNOWN = { kraken: 1650, 'kraken privateer': 2000, ptv: 15, 'f7a hornet mk ii': 175, 'f8c lightning': 300, odin: 5900 }; // (their store prices when sold, not the warbond ones: F8C $300 ($260 warbond), Odin $5,900 ($5,000 warbond))
    const wiki = (k, maker) => {
      const c = (wikiPrices && (wikiPrices[k] ?? wikiPrices[plainShip(`${(maker || '').split(' ')[0]} ${k}`)])) || (KNOWN[k] ? KNOWN[k] * 100 : null);
      return c ? c / 100 : null; // the wiki's are cents
    };
    const add = (name, extra) => {
      const k = shipKey(name);
      let s = byKey.get(k);
      if (!s) {
        s = { id: 'm:' + k, name, msrp: null, focus: '', type: '', maker: '', img: '' };
        ccuShips.set(s.id, s);
        byKey.set(k, s);
      }
      ['focus', 'type', 'maker', 'img', 'full'].forEach((f) => { if (!s[f] && extra[f]) s[f] = extra[f]; });
      if (s.msrp == null) {
        if (keptByKey[k] != null) s.msrp = keptByKey[k];
        else { const w = wiki(k, s.maker || extra.maker); if (w != null) { s.msrp = w; s.estimate = true; } }
      }
    };
    Object.keys(kept).forEach((n) => add(n, {}));
    (matrix || []).forEach((m) => add(m.name, m));
    Object.entries(ownVals).forEach(([k, v]) => {
      const x = byKey.get(k);
      if (!x || x.live || x.own) return; // (RSI showed its value just now: that one)
      x.ownWas = x.msrp; x.ownEst = x.estimate; x.msrp = v; x.estimate = false; x.own = true;
    });
    // Ships with no current price, estimated from a sister ship's: the Idris-M was $500 more than the Idris-P when both
    // were sold (the wiki still has the M at its first $1,000) - follows the P's value now; RSI's own or yours wins
    Object.entries({ 'Idris-M': ['Idris-P', 500] }).forEach(([n, [sis, diff]]) => {
      const x = byKey.get(shipKey(n)), y = byKey.get(shipKey(sis));
      if (!x || !y || y.msrp == null || x.live || x.own || (x.msrp != null && !x.estimate)) return;
      x.msrp = dollars(y.msrp) + diff; x.estimate = true; x.sister = `${sis} + $${diff}`;
    });
    ccuSeedSig = [matrix ? matrix.length : 0, wikiPrices ? Object.keys(wikiPrices).length : 0, Object.keys(kept).length, ccuShips.size].join('/');
  }
  // Planning: the ship picked in the From list (its value), and the ships RSI did not have when picked (not offered now)
  let ccuFrom = null;
  let ccuTarget = null; // a ship picked on the right before one on the left: your ships that can be upgraded to it
  const ccuNotOffered = new Set();
  document.addEventListener('click', (e) => {
    if (!e.isTrusted || !e.target.closest) return;
    const row = e.target.closest('.ShipItem');
    if (!row || row.closest('.hx-ccu')) return;
    if (!/as from ship/i.test(row.getAttribute('data-store-action-label') || '')) return;
    const n = row.querySelector('.ShipItem-general-information-name');
    const v = row.textContent.replace(/\s+/g, ' ').match(/\$\s*([\d,]+(?:\.\d+)?)/);
    if (n && v) { ccuFrom = { name: n.textContent.trim(), value: parseFloat(v[1].replace(/,/g, '')) }; ccuNotOffered.clear(); setTimeout(ccuRender, 300); }
  }, true);
  // Your store credit (from the Billing page, read at most every 2 minutes). It has its VAT paid already: an
  // upgrade paid with it costs the bare difference, no VAT on top.
  const CREDIT_KEY = 'hx-store-credit1';
  let ccuCredit;
  function creditNow() {
    if (ccuCredit !== undefined) return ccuCredit;
    ccuCredit = null;
    let c = null;
    try { c = JSON.parse(localStorage.getItem(CREDIT_KEY) || 'null'); } catch { /* ignore */ }
    if (c && Date.now() - c.t < 2 * 60 * 1000) { ccuCredit = c.v; return ccuCredit; }
    (async () => {
      const doc = new DOMParser().parseFromString(await (await pageFetch(`${location.origin}/en/account/billing`, { credentials: 'include' })).text(), 'text/html');
      const line = [...doc.querySelectorAll('.credit-line')].find((l) => /store\s*credit/i.test(l.textContent));
      const m = line && (line.querySelector('em') || line).textContent.match(/\$\s*([\d,]+(?:\.\d+)?)/);
      if (!m) return;
      ccuCredit = parseFloat(m[1].replace(/,/g, ''));
      try { localStorage.setItem(CREDIT_KEY, JSON.stringify({ t: Date.now(), v: ccuCredit })); } catch { /* full */ }
      ccuRender();
    })().catch(() => {});
    return ccuCredit;
  }
  // "· store credit pays it" when your credit covers an upgrade of this price (before VAT)
  function creditCovers(diff) { const cr = creditNow(); return cr != null && diff > 0 && cr + 0.005 >= diff; }
  function creditLine() {
    const cr = creditNow();
    return cr == null ? '' : `Your store credit: $${cr.toFixed(2)} (VAT already paid - an upgrade paid with it costs no more than the difference) · ✓ = your credit pays it`;
  }
  let ccuVat = null;
  function vatNow() {
    if (ccuVat === null) { ccuVat = 0; ccuValues().then((v) => { ccuVat = (v && v.vat) || 0; ccuRender(); }).catch(() => {}); }
    return ccuVat;
  }
  // Listen in on the page's own requests to RSI's upgrade shop (Firefox: through the page's own window).
  // NOT on page load: a hook on the page's fetch/XHR kept HangarXPLOR "Loading" forever. So it is only put in
  // when you click an Upgrade button (the Ship Upgrade window opens), and taken out again (the page's own
  // functions back) as soon as that window is gone. HangarXPLOR loads its pages without it.
  const ccuHook = { on: false, orig: null, seen: false, t: null };
  // only while the Ship Upgrade window is open: any of its answers may hold the ships (ccuCollect skips the rest)
  const ccuWant = (u) => /upgrade|ship|graphql|api/i.test(String(u || ''));
  function ccuHookOn() {
    if (onBuyBack || ccuHook.on) return;
    const pw = window.wrappedJSObject;
    if (!pw || typeof exportFunction !== 'function') return;
    try {
      // fetch only, and the same way as the store script (which never got in the way): the page's own values
      // go straight back. The page's XHR is never touched - wrapping it hung HangarXPLOR and "Apply upgrade".
      const orig = { fetch: pw.fetch };
      const origFetch = orig.fetch; // called bare, as the store script does: orig.fetch(...) would run it on
      // our own object instead of the page's window, and every request of the Ship Upgrade window failed (blank window)
      const hook = function (input, init) {
        const p = init === undefined ? origFetch(input) : origFetch(input, init);
        try {
          const url = typeof input === 'string' ? input : (input && input.url);
          if (ccuWant(url)) p.then((r) => r.clone().text()).then((t) => ccuCollect(String(t)), () => {});
        } catch { /* never in the way */ }
        return p;
      };
      pw.fetch = exportFunction(hook, pw);
      ccuHook.orig = orig; ccuHook.on = true; ccuHook.seen = false;
      ccuLog('listening for the Ship Upgrade window');
    } catch (e) { ccuLog('not hooked', e); ccuHookOff(); }
    clearInterval(ccuHook.t);
    let idle = 0;
    ccuHook.t = setInterval(() => {
      if (document.querySelector('.ShipList')) { ccuHook.seen = true; idle = 0; return; }
      idle++;
      if ((ccuHook.seen && idle >= 3) || idle >= 30) ccuHookOff(); // window closed, or it never opened
    }, 1000);
  }
  function ccuHookOff() {
    clearInterval(ccuHook.t);
    const o = ccuHook.orig;
    if (o) {
      try {
        const pw = window.wrappedJSObject;
        pw.fetch = o.fetch;
      } catch { /* ignore */ }
    }
    if (ccuHook.on) ccuLog('stopped listening (page requests untouched again)');
    ccuHook.orig = null; ccuHook.on = false;
  }
  if (!onBuyBack) {
    document.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      const el = e.target.closest && e.target.closest('a, button, [role="button"], .js-apply-upgrade');
      if (!el || el.closest('.hx-ccu, .hx-bb-bar')) return;
      // "Apply upgrade" (putting an upgrade you own on a pledge) is RSI's own window: leave it alone
      if (el.matches('.js-apply-upgrade') || /apply/i.test(`${el.className} ${el.textContent}`)) return;
      const t = `${el.className} ${el.textContent} ${el.getAttribute('href') || ''} ${el.getAttribute('data-store-action-label') || ''}`;
      if (/upgrade/i.test(t)) ccuHookOn();
    }, true);
  }

  // Filter settings (remembered)
  const CCU_F_KEY = 'hx-ccu-filter1';
  let ccuF = { sort: 'asc', min: '', max: '', cats: {}, open: true, fromOpen: true }; // cats: name -> 'in' | 'out'
  try { ccuF = Object.assign(ccuF, JSON.parse(localStorage.getItem(CCU_F_KEY) || '{}')); } catch { /* ignore */ }
  const ccuSave = () => { try { localStorage.setItem(CCU_F_KEY, JSON.stringify(ccuF)); } catch { /* ignore */ } };
  // Ground vehicles: RSI calls a Cyclone AA just "Anti-Air / Combat" - these get "Ground" too
  const GROUND = /\b(cyclone|ursa|nova|storm|ballista|spartan|centurion|atls|roc|roc-ds|mule|ptv|stv|utv|lynx|csv|ranger|g12[ar]?|mdc|mtc|greycat|tumbril)\b/i;
  // RSI's kinds, spelled one way ("Gun ship" = "Gunship", "Medium refuel" = "…refueling", "Refinery" = "Refining"), and a
  // sized kind also counts as the plain one ("Heavy gunship" is a Gunship too, "Light mining" Mining)
  const catCanon = (c) => c.toLowerCase().replace(/\bgun\s+ship\b/g, 'gunship').replace(/\brefuel\b/g, 'refueling')
    .replace(/\brefinery\b/g, 'refining').replace(/\s+/g, ' ').trim();
  const catsOf = (s) => {
    const raw = `${s.focus} / ${s.type}${GROUND.test(`${s.name} ${s.maker}`) ? ' / Ground' : ''}`.split(/\s*\/\s*/).map(catCanon).filter(Boolean);
    const all = raw.flatMap((c) => { const m = c.match(/^(?:light|medium|heavy)\s+(.+)$/); return m ? [c, m[1]] : [c]; });
    return [...new Set(all.map((c) => c.charAt(0).toUpperCase() + c.slice(1)))];
  };
  const money = (v) => `$${(Number(v) / (Number(v) > 5000 ? 100 : 1)).toFixed(2)}`; // msrp in cents or dollars
  const dollars = (v) => Number(v) / (Number(v) > 5000 ? 100 : 1);

  // The "To" list: RSI's list whose rows say "… as to ship"
  // (RSI's own: .ShipSelector.from / .to - once a ship is picked in From, that list is gone and only To is left)
  const toList = () => document.querySelector('.ShipSelector.to .ShipList')
    || [...document.querySelectorAll('.ShipList')].find((l) => l.querySelector('[data-store-action-label*="as to ship"]'))
    || (document.querySelector('.ShipSelector') ? null : [...document.querySelectorAll('.ShipList')][1]) || null;
  const fromList = () => document.querySelector('.ShipSelector.from .ShipList')
    || (document.querySelector('.ShipSelector') ? null : (() => { const t = toList(); return [...document.querySelectorAll('.ShipList')].find((l) => l !== t) || null; })());

  // Pick a ship in one of RSI's lists: its own search box gets the name, then its row is clicked.
  // done(true|false) says whether RSI's list had it.
  // The search word we typed in RSI's box to pick a ship: RSI keeps it, and puts it back when the pick is undone (its
  // ✕) - then the list showed only that ship and a second ✕ was needed. Taken out again as soon as the list is back.
  let ccuTyped = '';
  const setInput = (input, v) => {
    const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value');
    if (set && set.set) set.set.call(input, v); else input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  function ccuUntype() {
    if (!ccuTyped || ccuPicking) return;
    document.querySelectorAll('.ShipList input[type="text"], .ShipList input[type="search"], .ShipList input:not([type])').forEach((i) => {
      if (i.value === ccuTyped) { setInput(i, ''); ccuLog('search word taken out again:', ccuTyped); ccuTyped = ''; }
    });
  }
  // (you typing in RSI's box yourself: that is yours, left alone)
  document.addEventListener('input', (e) => { if (e.isTrusted && e.target.closest && e.target.closest('.ShipList')) ccuTyped = ''; }, true);
  function ccuPickIn(list, name, done) {
    const input = list && list.querySelector('input[type="text"], input[type="search"], input:not([type])');
    if (!input) { ccuLog('no search box found'); done && done(false); return; }
    input.focus();
    ccuPicking = name;
    setTimeout(() => { if (ccuPicking === name) ccuPicking = ''; }, 5000);
    setInput(input, name);
    ccuTyped = name;
    const clear = () => { if (input.isConnected && input.value === name) setInput(input, ''); };
    let tries = 0;
    const find = () => {
      const row = [...list.querySelectorAll('.ShipItem')].find((r) => {
        const n = r.querySelector('.ShipItem-general-information-name');
        const a = shipKey(n ? n.textContent : ''), b = shipKey(name);
        return n && (a === b || a.replace(/[^a-z0-9]/g, '') === b.replace(/[^a-z0-9]/g, ''));
      });
      if (row) {
        row.click();
        setTimeout(() => { if (ccuPicking === name) ccuPicking = ''; }, 300); // (picked: no longer "ours being typed")
        // the search word out again, so the list is whole when the choice is undone (RSI's ✕)
        setTimeout(clear, 600);
        done && done(true);
        return;
      }
      if (++tries < 40) { setTimeout(find, 200); return; } // (RSI's search asks its server: up to 8 s)
      ccuLog('ship not found in RSI\'s list:', name);
      clear();
      done && done(false);
    };
    setTimeout(find, 250);
  }
  function ccuPick(name) {
    const list = toList();
    if (!list) return;
    if (ccuFrom && ccuFrom.planOnly) { ccuHint(ccuFrom.planOnly === 'cant' ? `${ccuFrom.name} can't be upgraded at RSI - the prices here are to plan with` : `${ccuFrom.name} isn't picked in RSI's window yet - click it again on the left first`); return; }
    // RSI's To list is empty until a ship is picked in From: nothing to pick yet (and nothing is "not offered")
    if (!ccuFrom) { // no ship to upgrade from yet: this one is the target - your ships that can be upgraded to it, on the left
      const s = [...ccuShips.values()].find((x) => shipKey(x.name) === shipKey(name));
      if (ccuTarget && shipKey(ccuTarget.name) === shipKey(name)) { ccuTarget = null; ccuRender(); return; } // (again: undone)
      if (!s || s.msrp == null) { ccuHint(`${name} has no known value - pick the ship to upgrade FROM first (left list)`); return; }
      ccuTarget = { name: s.name, value: dollars(s.msrp), estimate: !!s.estimate };
      ccuF.fromOpen = true; ccuSave();
      ccuRender();
      ccuHint(`${s.name} picked - your ships that can be upgraded to it are on the left now: pick one`);
      return;
    }
    ccuPickIn(list, name, (ok) => {
      if (ok) { ccuF.open = false; ccuSave(); ccuRender(); return; } // RSI shows the pick (and its price) - our list out of the way
      ccuNotOffered.add(shipKey(name));
      ccuRender();
      ccuHint(`RSI doesn't offer ${name} as an upgrade for this ship now - the row is greyed out, its price is still there to plan with`);
    });
  }


  function ccuRender() {
    try { ccuRenderFrom(); } catch (e) { ccuLog('From list failed', e && e.message, e && e.stack); }
    try { ccuRenderTo(); } catch (e) { ccuLog('To list failed', e && e.message, e && e.stack); }
  }
  function ccuRenderTo() {
    const list = toList();
    if (!list) return;
    const bar = list.querySelector('.ShipList-sort-and-filter');
    if (!bar) return;
    list.querySelectorAll(':scope .hx-ccu').forEach((b) => b.remove()); // (the old place, inside RSI's list)
    ccuButton(bar, 'open', 'More filters');
    let box = document.querySelector('body > .hx-ccu.hx-ccu-to');
    if (!box) {
      box = document.createElement('div');
      box.className = 'hx-ccu hx-ccu-to';
      document.body.appendChild(box);
      ccuF.open = true; ccuF.more = false; // a new Ship Upgrade window: all ships shown, the filters folded away (MORE FILTERS)
      HX_KEEP_EVENTS.forEach((t) => box.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    }
    ccuPlace(box, list, ccuF.open);
    ccuSeed();
    const ships = [...ccuShips.values()];
    const min = parseFloat(ccuF.min), max = parseFloat(ccuF.max);
    const ins = Object.keys(ccuF.cats).filter((c) => ccuF.cats[c] === 'in');
    const outs = Object.keys(ccuF.cats).filter((c) => ccuF.cats[c] === 'out');
    const q = rsiQuery(list); // (RSI's own search box: no second one of ours)
    // the kinds offered: those of the ships that can be shown now (on sale only, unless "Show unavailable ships" or a
    // search) - with how many; kinds ticked stay
    const pool = ships.filter((s) => (ccuF.showGone || q || !unavailable(s))
      && !(ccuFrom && (shipKey(s.name) === shipKey(ccuFrom.name) || (s.msrp != null && dollars(s.msrp) <= ccuFrom.value + 0.005))));
    const catN = new Map();
    pool.forEach((s) => catsOf(s).forEach((c) => catN.set(c, (catN.get(c) || 0) + 1)));
    Object.keys(ccuF.cats).forEach((c) => { if (!catN.has(c)) catN.set(c, 0); });
    const allCats = [...catN.keys()].sort((a, b) => a.localeCompare(b));
    const hits = ships.filter((s) => {
      const d = s.msrp != null ? dollars(s.msrp) : NaN, c = catsOf(s);
      if (!isNaN(min) && !(d >= min)) return false;
      if (!isNaN(max) && !(d <= max)) return false;
      if (ins.length && !ins.every((x) => c.includes(x))) return false; // ticked tags combine: all of them
      if (outs.some((x) => c.includes(x))) return false;
      if (q && !matchQ(`${s.name} ${s.maker}`, q)) return false;
      // a ship picked to upgrade FROM: only ships worth more (an upgrade can't go down or sideways) - not itself either
      if (ccuFrom && (shipKey(s.name) === shipKey(ccuFrom.name) || (s.msrp != null && dollars(s.msrp) <= ccuFrom.value + 0.005))) return false;
      if (!ccuF.showGone && !q && unavailable(s)) return false; // (like RSI's own list, unless asked for or searched for)
      return true;
    }).sort((a, b) => (ccuF.sort === 'name' ? a.name.localeCompare(b.name)
      : (a.msrp == null) - (b.msrp == null) // (no value known: last)
        || (ccuF.sort === 'desc' ? (b.msrp || 0) - (a.msrp || 0) : (a.msrp || 0) - (b.msrp || 0)) || a.name.localeCompare(b.name)));
    const sig = JSON.stringify([ccuF, rsiQuery(list), ships.length, onSale ? onSale.size : 0, ships.filter((x) => x.msrp != null).length, ccuFrom, [...ccuNotOffered], ccuVat, !!(toList() && toList().querySelector('.ShipItem')), ccuOffered && ccuOffered.set ? ccuOffered.from + ccuOffered.set.size : '', ccuTarget]);
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.textContent = '';
    if (!ships.length) { box.innerHTML = '<div class="hx-ccu-note">More filters: pick a ship (or "All ships") in the From list - the filters read the ships from RSI\'s lists</div>'; return; }
    if (!ccuF.open) return;
    // controls
    const top = document.createElement('div');
    top.className = 'hx-ccu-top';
    const sel = document.createElement('select');
    [['asc', 'Price: lowest first'], ['desc', 'Price: highest first'], ['name', 'Name A–Z']].forEach(([v, t]) => {
      const o = document.createElement('option'); o.value = v; o.textContent = t; if (ccuF.sort === v) o.selected = true; sel.appendChild(o);
    });
    sel.addEventListener('change', () => { ccuF.sort = sel.value; ccuSave(); ccuRender(); });
    const num = (ph, key) => {
      const i = document.createElement('input'); i.type = 'number'; i.min = '0'; i.placeholder = ph; i.value = ccuF[key];
      i.addEventListener('change', () => { ccuF[key] = i.value; ccuSave(); ccuRender(); });
      return i;
    };
    const reset = document.createElement('button'); reset.type = 'button'; reset.textContent = 'Reset';
    const close = document.createElement('button'); close.type = 'button'; close.textContent = '✕'; close.title = "Close (back to RSI's list)";
    close.addEventListener('click', () => { ccuF.open = false; ccuSave(); ccuRender(); });
    reset.addEventListener('click', () => { ccuF = { ...ccuF, sort: 'asc', min: '', max: '', cats: {}, open: true, more: true, showGone: false }; ccuSave(); ccuRender(); });
    const lab = (t) => { const s = document.createElement('span'); s.textContent = t; return s; };
    // all ships (also those not on sale now - to plan with) or only those on sale, as RSI's list; kept
    const gone = document.createElement('button'); gone.type = 'button';
    gone.className = 'hx-ccu-gonebtn' + (ccuF.showGone ? ' on' : '');
    gone.textContent = (ccuF.showGone ? '✓ ' : '') + 'Show unavailable ships';
    gone.title = 'Also the ships not on sale in the store now (grey "Unavailable" banner), with their last known price - to plan with';
    gone.addEventListener('click', () => { ccuF.showGone = !ccuF.showGone; ccuSave(); ccuRender(); });
    top.append(sel, lab('$'), num('from', 'min'), lab('–'), num('to', 'max'), gone, reset, close);
    if (ccuF.more) box.appendChild(top);
    // categories: click once = only these, twice = not these, three times = off
    const chips = document.createElement('div');
    chips.className = 'hx-ccu-chips';
    chips.title = 'Click: only this kind · click again: not this kind · again: off';
    allCats.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      const st = ccuF.cats[c];
      b.className = 'hx-ccu-chip' + (st ? ' ' + st : '');
      b.textContent = `${st === 'in' ? '✓ ' : st === 'out' ? '✕ ' : ''}${c} ${catN.get(c) || 0}`;
      b.addEventListener('click', () => {
        const cur = ccuF.cats[c];
        if (!cur) ccuF.cats[c] = 'in'; else if (cur === 'in') ccuF.cats[c] = 'out'; else delete ccuF.cats[c];
        ccuSave(); ccuRender();
      });
      chips.appendChild(b);
    });
    if (ccuF.more) box.appendChild(chips);
    // results
    const res = document.createElement('div');
    res.className = 'hx-ccu-res';
    const head = document.createElement('div');
    head.className = 'hx-ccu-note';
    const toReady = !!(toList() && toList().querySelector('.ShipItem'));
    head.textContent = `${hits.length} of ${ships.length} ships (${ccuF.showGone || !onSale ? 'all ships, also those not for sale - to plan with' : 'those on sale now - "Show unavailable ships" for all, to plan with'}) · ${ccuFrom ? `upgrade prices from ${ccuFrom.name}` : 'pick the ship to upgrade FROM to see what each upgrade costs'} · ${toReady ? "click a ship to pick it in RSI's list" : ''} · ⤢ for the picture`;
    if (ccuF.more) res.appendChild(head);
    else { // folded away: just how many ships, and what still filters them
      const f = document.createElement('div');
      f.className = 'hx-ccu-note';
      const on = [...ins, ...outs.map((x) => 'not ' + x), !isNaN(min) ? `from $${min}` : '', !isNaN(max) ? `to $${max}` : ''].filter(Boolean);
      f.textContent = `${hits.length} of ${ships.length} ships${ccuFrom ? ` worth more than ${ccuFrom.name} ($${ccuFrom.value.toFixed(2)})` : ''}${q ? ` matching "${q}"` : ''}${!ccuF.showGone && !q && onSale ? ' on sale now' : ''}${on.length ? ` · filtered: ${on.join(', ')} (MORE FILTERS to change)` : ''}`;
      res.appendChild(f);
    }
    const fonts = ccuFonts();
    if (creditLine()) { const cl = document.createElement('div'); cl.className = 'hx-ccu-note hx-ccu-credit'; cl.textContent = creditLine(); res.insertBefore(cl, res.firstChild); }
    box.appendChild(res); // (first: the count line shows even if a card fails)
    hits.forEach((s) => { try {
      const c = ccuCard(s, fonts, ccuPlan(s), () => ccuPick(s.name), `Pick ${s.name} as the ship to upgrade to`);
      if (unavailable(s)) {
        const u = document.createElement('div');
        u.className = 'hx-ccu-gone';
        u.textContent = 'Unavailable';
        u.title = ccuFrom && !ccuFrom.planOnly && ccuOffered && ccuOffered.set ? `RSI doesn't offer it as an upgrade from ${ccuFrom.name} now - shown to plan with` : 'Not on sale in the store now - shown with its last known price, to plan with';
        (c.querySelector('.hx-ccu-pic') || c).appendChild(u);
        c.classList.add('hx-ccu-unavail');
      }
      res.appendChild(c);
    } catch (e) { ccuLog(`card for ${s && s.name} failed:`, e && e.message, e && e.stack); } });
  }
  // Search: every word, in any order, ignoring "-", "'" and accents ("cyclone tr" finds "Cyclone-TR")
  const matchQ = (text, q) => { const t = norm(text); return norm(q).split(' ').filter(Boolean).every((w) => t.includes(w)); };
  // What is typed in RSI's own search box over a list (our lists follow it), unless we typed it to pick a ship
  let ccuPicking = '';
  const rsiQuery = (list) => {
    const i = list && list.querySelector('input[type="text"], input[type="search"], input:not([type])');
    const v = i ? i.value.trim() : '';
    return v && v !== ccuPicking ? v : '';
  };
  let ccuQT = null;
  document.addEventListener('input', (e) => {
    if (!e.isTrusted || !e.target.closest || !e.target.closest('.ShipList') || e.target.closest('.hx-ccu')) return;
    clearTimeout(ccuQT);
    ccuQT = setTimeout(ccuRender, 200);
  }, true);
  // Read EVERY row of one of RSI's lists (they only draw what is in view): its list is scrolled from top to bottom,
  // out of sight under our panel, and put back. Gives the set of ships that list has.
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function ccuScan(list) {
    const grid = list && list.querySelector('.ReactVirtualized__Grid, .ReactVirtualized__List');
    if (!grid) return null;
    const names = new Set();
    const read = () => { list.querySelectorAll('.ShipItem').forEach((r) => { const n = r.querySelector('.ShipItem-general-information-name'); if (n) names.add(shipKey(n.textContent)); }); ccuHarvest(); };
    const go = async (y) => { grid.scrollTop = y; grid.dispatchEvent(new Event('scroll')); await wait(110); read(); };
    const keep = grid.scrollTop;
    // out of sight while it runs (the rows flashing by under the sort bar)
    grid.classList.add('hx-ccu-scanning');
    // RSI loads its lists a page (~15 ships) at a time as they are scrolled: at the bottom, wait for the next page
    // (up to 2.5 s); only a list read to its real end counts (else nothing - a short list would mark ships wrongly)
    let complete = false;
    try {
      await go(0);
      const ours = () => (list === toList() ? ccuF.open : ccuF.fromOpen);
      for (let i = 0; i < 600 && list.isConnected && ours(); i++) {
        if (grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 2) {
          const h = grid.scrollHeight;
          let grew = false;
          for (let w = 0; w < 20 && !grew; w++) { await wait(200); read(); grew = grid.scrollHeight > h + 2; } // (up to 4 s)
          if (!grew) { complete = true; break; }
        }
        await go(grid.scrollTop + Math.max(80, grid.clientHeight * 0.8));
      }
      await go(keep);
    } finally { grid.classList.remove('hx-ccu-scanning'); }
    return complete ? names : null;
  }
  // Which of your ships RSI lets you upgrade (its From list, "My ships"), and which ships it offers for the picked one
  let ccuFromOK = null, ccuOffered = null, ccuScanning = false;
  const ccuTries = new Map(); // (a list not read to its end: tried again, 3 times at most)
  async function ccuScans() {
    if (ccuScanning) return;
    const fl = fromList(), tl = toList();
    try {
      ccuScanning = true;
      // (only read while our list is over RSI's - it is hidden while read; with ours closed, RSI's is left as it is)
      const fMode = ccuAllShipsMode() ? 'all' : 'mine';
      if (fl && ccuF.fromOpen && fl.dataset.hxScanned !== fMode && (ccuTries.get('from' + fMode) || 0) < 3 && fl.querySelector('.ShipItem') && /as from ship/i.test(fl.querySelector('.ShipItem').getAttribute('data-store-action-label') || '')) {
        fl.dataset.hxScanned = fMode;
        ccuFromOK = null;
        const set = await ccuScan(fl);
        if (set && set.size) { ccuFromOK = set; ccuLog(`From list: ${set.size} ships`); } else { ccuTries.set('from' + fMode, (ccuTries.get('from' + fMode) || 0) + 1); delete fl.dataset.hxScanned; ccuLog('From list not read to its end'); }
      }
      const key = ccuFrom && !ccuFrom.planOnly ? shipKey(ccuFrom.name) : '';
      if (key && tl && ccuF.open && tl.querySelector('.ShipItem') && (!ccuOffered || ccuOffered.from !== key) && (ccuTries.get(key) || 0) < 3) {
        ccuOffered = { from: key, set: null };
        const set = await ccuScan(tl);
        if (set && set.size) { ccuOffered.set = set; ccuLog(`To list for ${ccuFrom.name}: ${set.size} ships`); } else { ccuTries.set(key, (ccuTries.get(key) || 0) + 1); ccuOffered = null; ccuLog('To list not read to its end'); }
      }
    } finally { ccuScanning = false; }
    ccuRender();
  }
  setInterval(() => { if (document.querySelector('.ShipList')) ccuScans(); }, 1500);
  // Opening the dialog: is the saved hangar list still right? (a ship bought, melted or bought back since)
  let ccuChecked = false;
  setInterval(() => {
    const open = !!document.querySelector('.ShipList');
    if (open && !ccuChecked) { ccuChecked = true; ensureHangar().then((changed) => { if (changed) ccuRender(); }); }
    if (!open) ccuChecked = false;
  }, 1500);

  // The ships in your hangar (every pledge, read on the hangar page), each once, with how many you have
  function hangarShips() {
    const out = new Map();
    try {
      const c = JSON.parse(localStorage.getItem(HANGAR_KEY) || 'null');
      ((c && c.list) || []).forEach((p) => (p.ships || []).forEach((n) => {
        const nm = String(n).replace(/^(the\s+)/i, '').trim();
        const k = shipKey(nm);
        if (!k) return;
        const o = out.get(k) || { name: nm, count: 0 };
        o.count++;
        // a pledge of only this ship: its melt value is what the ship cost you (used when no other value is known)
        if ((p.ships || []).length === 1 && p.melt > 0) o.paid = Math.max(o.paid || 0, p.melt);
        if ((p.ships || []).length === 1 && p.melt === 0) o.free = true; // (a reward: worth $0 - can't be melted or upgraded)
        out.set(k, o);
      }));
    } catch { /* ignore */ }
    return out;
  }
  // RSI's look for a ship row (picture left, "THE NAME", kinds, "By maker", "Ship value $ 30.00 USD"), with
  // RSI's own fonts read from its rows; the whole picture opens it full size
  function ccuCard(s, fonts, plan, onClick, title) {
    const r = document.createElement('div');
    r.className = 'hx-ccu-card';
    r.title = title || '';
    const pic = document.createElement('div');
    pic.className = 'hx-ccu-pic';
    if (s.img) {
      const big = ccuBig(s.img);
      pic.style.backgroundImage = big !== s.img ? `url("${big}"), url("${s.img}")` : `url("${s.img}")`;
      pic.title = 'See the picture full size';
      pic.addEventListener('click', (e) => { e.stopPropagation(); openViewer(s.img, s.full || ccuFull(s.img), false); });
    }
    const info = document.createElement('div');
    info.className = 'hx-ccu-info';
    const top = document.createElement('div');
    top.className = 'hx-ccu-head';
    const the = document.createElement('span'); the.className = 'the'; the.textContent = 'The';
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = s.name + (s.count > 1 ? `  ×${s.count}` : '');
    const kinds = document.createElement('span'); kinds.className = 'kinds'; kinds.textContent = catsOf(s).join(' / ');
    top.append(the, nm, kinds);
    const bot = document.createElement('div');
    bot.className = 'hx-ccu-foot';
    const by = document.createElement('div'); by.className = 'by';
    const byI = document.createElement('i'); byI.textContent = 'By';
    const mk = document.createElement('span'); mk.textContent = s.maker || '';
    by.append(byI, mk);
    const val = document.createElement('div'); val.className = 'val';
    const vI = document.createElement('i'); vI.textContent = s.reward ? (s.cc ? "Ship value (Chairman's Club reward)" : 'Ship value (reward)') : s.msrp == null && NEVER_SOLD.has(shipKey(s.name)) ? 'Ship value (never sold)' : s.own ? 'Ship value (yours)' : s.none ? 'Ship value (none known)' : s.pledge ? 'Ship value (your pledge)' : s.sister ? 'Ship value (estimate)' : s.estimate ? 'Ship value (wiki)' : 'Ship value';
    const vB = document.createElement('b');
    const cur = document.createElement('small'); cur.textContent = '$';
    const num = document.createTextNode(s.msrp != null ? dollars(s.msrp).toFixed(2) : '–');
    const usd = document.createElement('small'); usd.textContent = 'USD';
    vB.append(cur, num, usd);
    val.append(vI, vB);
    if (!s.live) { // (not for a value RSI shows now)
      val.classList.add('hx-ccu-editval');
      val.title = (s.sister && !s.own ? `Estimated: ${s.sister} (as when both were sold) - ` : '') + (s.own ? 'Your value - click to change it (empty: back to the known one)' : 'Click to set your own value for this ship (when the known one is old or missing)');
      val.addEventListener('click', (e) => {
        e.stopPropagation(); e.preventDefault();
        if (val.querySelector('input')) return;
        const i = document.createElement('input');
        i.type = 'number'; i.min = '0'; i.step = '5'; i.className = 'hx-ccu-valin';
        i.value = s.own ? String(dollars(s.msrp)) : '';
        i.placeholder = s.msrp != null ? dollars(s.msrp).toFixed(0) : 'USD';
        ['click', 'mousedown', 'pointerdown', 'keydown'].forEach((t) => i.addEventListener(t, (ev) => ev.stopPropagation()));
        let over = false;
        const done = (save) => { if (over) return; over = true; if (save && String(i.value) !== (s.own ? String(dollars(s.msrp)) : '')) setOwnValue(s.name, parseFloat(i.value)); else { document.querySelectorAll('body > .hx-ccu').forEach((b) => { delete b.dataset.sig; }); ccuRender(); } };
        i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') done(true); if (ev.key === 'Escape') done(false); });
        i.addEventListener('blur', () => done(true));
        vB.replaceWith(i);
        i.focus();
      });
    }
    bot.append(by, val);
    info.append(top, bot);
    r.append(pic, info);
    if (s.cc) { // a Chairman's Club reward: the same logo as on the hangar's Chairman's Club pledges
      const cc = document.createElement('div');
      cc.className = 'hx-ccu-ccbadge';
      cc.title = "Chairman's Club - a Concierge reward: worth $0, it can't be upgraded or melted";
      pic.appendChild(cc);
    }
    if (fonts.name) { nm.style.fontFamily = fonts.name; the.style.fontFamily = fonts.name; }
    if (fonts.text) { kinds.style.fontFamily = fonts.text; by.style.fontFamily = fonts.text; val.style.fontFamily = fonts.text; }
    if (plan) {
      const pb = document.createElement('div');
      pb.className = 'hx-ccu-plan' + (plan.dim ? ' dim' : '') + (plan.credit ? ' credit' : '');
      pb.textContent = plan.text;
      pb.title = plan.title || '';
      r.appendChild(pb);
      if (plan.dim && !plan.noFade) r.classList.add('hx-ccu-dim'); // (a label only for your ships RSI can't upgrade)
      if (plan.sel) r.classList.add('hx-ccu-sel');
    }
    r.addEventListener('click', onClick);
    return r;
  }
  // Our list over RSI's From list: every ship in your hangar (also those RSI doesn't let you upgrade, like an Idris-M)
  // RSI's "My ships" / "All ships" switch above its From list: "All ships" set?
  function ccuAllShipsMode() {
    const radios = [...document.querySelectorAll('input[type="radio"]')].filter((r) => !r.closest('.hx-ccu'));
    for (const r of radios) {
      const t = ((r.closest('label') || r.parentElement || {}).textContent || '').trim();
      if (/all\s+ships/i.test(t)) return r.checked;
    }
    // (a drawn switch, no real radio: the "All ships" label or its box marked active)
    const lab = [...document.querySelectorAll('label, span, p, div')].find((e) => !e.children.length && /^\s*all\s+ships\s*$/i.test(e.textContent) && !e.closest('.hx-ccu'));
    for (let e = lab; e && e !== document.body && e.parentElement; e = e.parentElement) {
      if (/(^|[\s_-])(active|checked|selected|is-active|-on)\b/i.test(e.className || '') || e.getAttribute('aria-checked') === 'true') return true;
      if (e.querySelector && e.querySelector('[class*="My"], [class*="my"]') && e !== lab.parentElement) break;
    }
    return false;
  }
  function ccuRenderFrom() {
    const list = fromList();
    if (!list) return;
    const bar = list.querySelector('.ShipList-sort-and-filter');
    if (!bar) return;
    ccuButton(bar, 'fromOpen', 'All my ships');
    let box = document.querySelector('body > .hx-ccu.hx-ccu-from');
    if (!box) {
      box = document.createElement('div');
      box.className = 'hx-ccu hx-ccu-from';
      document.body.appendChild(box);
      ccuF.fromOpen = true;
      HX_KEEP_EVENTS.forEach((t) => box.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    }
    ccuPlace(box, list, ccuF.fromOpen);
    ccuSeed();
    const mine = hangarShips();
    const byKey = new Map();
    ccuShips.forEach((s) => byKey.set(shipKey(s.name), s));
    const q = rsiQuery(list); // (RSI's own search box)
    const allMode = ccuAllShipsMode(); // (RSI's "All ships": every ship, also those you don't have - to plan with)
    const ships = (allMode ? [...ccuShips.values()].map((s) => [shipKey(s.name), { name: s.name, count: 0 }]) : [...mine.entries()]).map(([k, o]) => { const m = findShipFor(o.name || k, byKey); const r = { ...(m || { name: o.name, focus: '', type: '', maker: '', img: '', msrp: null }), name: (m || o).name, count: o.count, key: k };
      if (r.msrp == null && o.paid) { r.msrp = o.paid; r.estimate = false; r.pledge = true; } // (no value anywhere: what your pledge of it is worth)
      r.free = !allMode && !o.paid && (o.free || CONCIERGE_SHIPS.has(shipKey(r.name))); // (your reward: its pledge has no melt value)
      return r; })
      .filter((s) => !q || matchQ(`${s.name} ${s.maker}`, q))
      // a target picked on the right: only your ships worth less that RSI can upgrade
      .filter((s) => !ccuTarget || (s.msrp != null && dollars(s.msrp) < ccuTarget.value - 0.005 && !(ccuFromOK && !ccuFromOK.has(s.key) && !ccuFromOK.has(shipKey(s.name)))))
      .sort((a, b) => (a.msrp ?? 1e9) - (b.msrp ?? 1e9) || a.name.localeCompare(b.name)); // (lowest value first, as RSI's list)
    const sig = JSON.stringify([ccuF.fromOpen, allMode, ccuTarget, rsiQuery(list), ships.length, ships.filter((s) => s.msrp != null).length, ccuFrom, ccuFromOK ? ccuFromOK.size : 0]);
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.textContent = '';
    if (!ccuF.fromOpen) return;
    const head = document.createElement('div');
    head.className = 'hx-ccu-note';
    head.textContent = allMode
      ? `${ships.length} ships (RSI's "All ships": every ship, also those you don't have) · click one to pick it · the picture opens full size`
      : mine.size && ccuTarget
      ? `${ships.length} of your ships can be upgraded to ${ccuTarget.name} ($${ccuTarget.value.toFixed(2)}) · click one to pick both in RSI's window · click ${ccuTarget.name} again (right) to undo`
      : mine.size
      ? `${q ? `${ships.length} of ${mine.size} ships in your hangar matching "${q}"` : `${ships.length} ships in your hangar`} (all of them - also those RSI doesn't let you upgrade) · click one to pick it · the picture opens full size`
      : 'Your ships are read on the hangar page - open My Hangar once, then come back here';
    box.appendChild(head);
    if (creditLine()) { const cl = document.createElement('div'); cl.className = 'hx-ccu-note hx-ccu-credit'; cl.textContent = creditLine(); box.appendChild(cl); }
    const fonts = ccuFonts();
    ships.forEach((s) => {
      const isSel = ccuFrom && shipKey(ccuFrom.name) === s.key;
      const no = !!ccuFromOK && !ccuFromOK.has(s.key) && !ccuFromOK.has(shipKey(s.name)); // (your name for it, or RSI's)
      const tp = ccuTarget && s.msrp != null ? (() => { const v = vatNow(); const d = ccuTarget.value - dollars(s.msrp); const paid = creditCovers(d); return { text: `${paid ? '✓ ' : ''}Upgrade to ${ccuTarget.name}: $${d.toFixed(2)} + VAT${v ? ` ($${(d * (1 + v / 100)).toFixed(2)})` : ''}${ccuTarget.estimate || s.estimate ? ' (estimate)' : ''}${paid ? ` · store credit: $${d.toFixed(2)}` : ''}`, credit: paid }; })() : null;
      const plan = tp || isSel ? tp || { text: ccuFrom.planOnly === 'cant' ? 'Picked - to plan with (RSI can\'t upgrade it) · click again to undo' : ccuFrom.planOnly ? 'Picked here - not in RSI\'s window · click again to undo' : 'Picked - click again to undo', sel: true }
        : no ? { text: 'RSI can\'t upgrade this one', dim: true, noFade: true, title: 'Not in RSI\'s From list - click it anyway to see what upgrades would cost' } : null;
      // (RSI can't upgrade it and no value is known anywhere: $0 - it has none to upgrade with)
      // a reward RSI can't upgrade (a Chairman's Club one marked so - also before RSI's list is read): $0
      const cc = CONCIERGE_SHIPS.has(shipKey(s.name));
      const shown = s.free && (no || (cc && !ccuFromOK)) ? { ...s, msrp: 0, estimate: false, pledge: false, reward: true, cc }
        : no && s.msrp == null && !NEVER_SOLD.has(shipKey(s.name)) ? { ...s, msrp: 0, none: true } : s;
      box.appendChild(ccuCard(shown, fonts, plan, () => ccuPickFrom(s), `Upgrade from ${s.name}`));
    });
  }
  function ccuPickFrom(s) {
    // the picked ship clicked again: picked no more - also in RSI's window (its ✕ on the picked ship, clicked for you)
    if (ccuFrom && shipKey(ccuFrom.name) === shipKey(s.name)) {
      if (!ccuFrom.planOnly) {
        const x = [...document.querySelectorAll('.ShipSelector.from button, .ShipSelector.from [role="button"], .ShipSelector.from [class*="lose"], .ShipSelector.from [class*="emove"]')]
          .find((b) => !b.closest('.ShipList') && b.getBoundingClientRect().width > 0);
        if (x) x.click(); else ccuLog('no ✕ found on RSI\'s picked ship');
      }
      ccuFrom = null; ccuOffered = null; ccuNotOffered.clear(); ccuRender();
      return;
    }
    const value = s.msrp != null ? dollars(s.msrp) : 0;
    const set = (planOnly) => { ccuFrom = { name: s.name, value, planOnly }; ccuNotOffered.clear(); ccuOffered = null; ccuRender(); };
    // (always tried in RSI's own list first - the add-on's read of that list can be short)
    const t = ccuTarget;
    ccuTarget = null;
    ccuPickIn(fromList(), s.name, (ok) => {
      // not found in RSI's list: only "RSI can't" when its From list (read to the end) lacks it - else it just didn't
      // come up in time
      const cant = !!ccuFromOK && !ccuFromOK.has(s.key) && !ccuFromOK.has(shipKey(s.name));
      set(ok ? false : cant ? 'cant' : 'missed');
      if (!ok) { ccuHint(cant ? `RSI doesn't let ${s.name} be upgraded (not in its From list) - the prices on the right are to plan with` : `${s.name} didn't come up in RSI's list in time - click it twice (undo, pick) to try again; the prices on the right are to plan with until then`); return; }
      if (t) setTimeout(() => ccuPick(t.name), 700); // (RSI fills its To list now: the ship picked on the right in it too)
    });
  }
  function ccuUpPrice(s) { // (an upgrade's price in the Ship Upgrade window - not Buy Back's ccuPrice(name))
    if (!ccuFrom || s.msrp == null) return '';
    const diff = dollars(s.msrp) - ccuFrom.value;
    if (diff <= 0) return '';
    const v = vatNow();
    return `$${diff.toFixed(2)} + VAT${v ? ` ($${(diff * (1 + v / 100)).toFixed(2)})` : ''}`;
  }
  // A short message at the top of our list
  function ccuHint(text) {
    const box = document.querySelector('body > .hx-ccu.hx-ccu-to:not([style*="display: none"])') || document.querySelector('body > .hx-ccu.hx-ccu-from');
    if (!box) return;
    let h = box.querySelector('.hx-ccu-hint');
    if (!h) { h = document.createElement('div'); h.className = 'hx-ccu-hint'; box.prepend(h); }
    h.textContent = text;
    clearTimeout(ccuHint.t);
    ccuHint.t = setTimeout(() => h.remove(), 6000);
  }
  // What an upgrade to this ship costs from the picked From ship (planning), or why it can't be bought now
  function ccuPlan(s) {
    if (ccuTarget && shipKey(s.name) === shipKey(ccuTarget.name)) return { text: 'Picked - now one of your ships on the left (click again to undo)', sel: true };
    if (ccuOffered && ccuOffered.set && ccuFrom && ccuOffered.from === shipKey(ccuFrom.name) && !ccuOffered.set.has(shipKey(s.name))
      && dollars(s.msrp) > ccuFrom.value) {
      const p = ccuUpPrice(s);
      return { text: `Not offered from ${ccuFrom.name} now${p ? ` · would be ${p}` : ''}`, dim: true, title: 'Not in RSI\'s To list for the ship you picked - shown to plan with' };
    }
    if (ccuNotOffered.has(shipKey(s.name))) return { text: 'Not offered as an upgrade now', dim: true, title: 'RSI\'s list did not have it for the ship you picked - shown to plan with' };
    if (!ccuFrom || s.msrp == null) return null; // (a wiki value says so under the price: "Ship value (wiki)")
    const to = dollars(s.msrp), diff = to - ccuFrom.value, v = vatNow();
    if (diff <= 0) return { text: `Not an upgrade from ${ccuFrom.name}`, dim: true };
    if (ccuFrom.planOnly) return { text: `${creditCovers(diff) ? '✓ ' : ''}From ${ccuFrom.name} (planning): ${ccuUpPrice(s)}`, dim: false, credit: creditCovers(diff), title: ccuFrom.planOnly === 'cant' ? `${ccuFrom.name} can't be upgraded at RSI` : `${ccuFrom.name} isn't picked in RSI's window yet` };
    const paid = creditCovers(diff);
    return { text: `${paid ? '✓ ' : ''}Upgrade from ${ccuFrom.name}: ${ccuUpPrice(s)}${s.estimate ? ' (estimate)' : ''}${paid ? ` · store credit: $${diff.toFixed(2)}` : ''}`, credit: paid,
      title: `$${to.toFixed(2)} - $${ccuFrom.value.toFixed(2)} = $${diff.toFixed(2)}${v ? ` + ${v}% VAT` : ''}${paid ? ` - with your store credit ($${creditNow().toFixed(2)}): $${diff.toFixed(2)}, its VAT is paid already` : ''}` };
  }
  // Our "MORE FILTERS" button: a copy of RSI's own FILTER button, beside it
  function ccuButton(bar, key, label) {
    const isOn = () => !!(key === 'open' ? ccuF.open && ccuF.more : ccuF[key]);
    if (bar.querySelector('.hx-ccu-btn')) { bar.querySelector('.hx-ccu-btn').classList.toggle('on', isOn()); return; }
    const theirs = [...bar.querySelectorAll('button, [role="button"], a')].find((b) => /filter/i.test(b.textContent));
    let b;
    if (theirs) {
      b = theirs.cloneNode(true);
      const leaf = [...b.querySelectorAll('*')].find((e) => !e.children.length && /filter/i.test(e.textContent)) || b;
      leaf.textContent = label;
      b.removeAttribute('id');
    } else {
      b = document.createElement('button');
      b.textContent = label;
    }
    b.classList.add('hx-ccu-btn');
    b.title = 'Price range, kinds of ships to leave out, all ships with pictures (SC Hangar Improvement)';
    ['mousedown', 'pointerdown'].forEach((t) => b.addEventListener(t, (e) => e.stopPropagation()));
    b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      // MORE FILTERS: shows/hides the filters above our list (folded away by default, so more of the list shows)
      if (key === 'open') { ccuF.more = !(ccuF.open && ccuF.more); ccuF.open = true; }
      else ccuF[key] = !ccuF[key];
      ccuSave(); ccuRender();
    });
    if (theirs) theirs.before(b); else bar.appendChild(b);
    b.classList.toggle('on', isOn());
  }
  // Over the To list, from below its sort bar to the bottom of the screen; RSI's own layout is left as it is
  // RSI on a phone: a tap on the search box under From/To opens the list (see the style above) - and there the
  // keyboard is ready in its search box, since that is what the tap was for
  document.addEventListener('click', (e) => {
    if (!e.isTrusted || !e.target.closest || !e.target.closest('.ShipSelectorMobile .ShipSearch-search-field')) return;
    const t0 = Date.now();
    const look = () => {
      const i = document.querySelector('.SidePanel-content .ShipList input[type="search"]:not([disabled])');
      if (i) { i.focus(); return; }
      if (Date.now() - t0 < 1500) setTimeout(look, 60);
    };
    setTimeout(look, 0);
  }, true);
  // Touches and clicks on our lists stay with them: RSI closes its list on a touch or click outside it, and on a phone
  // a swipe to scroll (touchstart/touchend) counted as one - the list closed instead of scrolling
  const HX_KEEP_EVENTS = ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchmove', 'touchend'];
  function ccuPlace(box, list, open) {
    if (!box) return;
    if (!list || !open) { box.style.display = 'none'; return; }
    const bar = list.querySelector('.ShipList-sort-and-filter') || list;
    const lr = list.getBoundingClientRect(), br = bar.getBoundingClientRect();
    const top = Math.max(8, br.bottom);
    Object.assign(box.style, { display: '', left: `${Math.round(lr.left)}px`, width: `${Math.round(lr.width)}px`, top: `${Math.round(top)}px`,
      height: `${Math.round(window.innerHeight - top - 12)}px`, maxHeight: 'none' });
  }
  // RSI's window held where it was scrolled to (the lists at the top) while our lists are over it: a scroll in the
  // wrong place no longer moves it under them. Our lists closed (a ship picked, ✕): it scrolls again - to the cart
  let ccuLock = null;
  function ccuHold(open) {
    const l = ccuLock;
    if (!l || !l.sc.isConnected) return;
    if (open) {
      if (l.sc.style.overflowY !== 'hidden') l.sc.style.setProperty('overflow-y', 'hidden', 'important');
      if (Math.abs(l.sc.scrollTop - l.top) > 1) l.sc.scrollTop = l.top;
    } else if (l.sc.style.overflowY) l.sc.style.removeProperty('overflow-y');
  }
  // Everything we did to RSI's window undone: the hold, its scroll, the extra height, the marks - so a new window
  // (RSI may use the same one again) starts as RSI draws it
  function ccuRelease() {
    const l = ccuLock;
    ccuLock = null;
    if (l && l.sc) { l.sc.style.removeProperty('overflow-y'); if (l.sc.isConnected) l.sc.scrollTop = 0; }
    document.querySelectorAll('[data-hx-room]').forEach((e) => { delete e.dataset.hxRoom; e.style.removeProperty('margin-top'); });
    document.querySelectorAll('.AppModal-content > *').forEach((e) => e.style.removeProperty('min-height'));
    document.querySelectorAll('[data-hx-tall]').forEach((e) => { delete e.dataset.hxTall; e.classList.remove('hx-ccu-tall'); e.style.removeProperty('height'); });
  }
  // RSI's own Filter panel (slides in from the right): ours out of the way while it is open
  const rsiFilterOpen = () => [...document.querySelectorAll('[class*="ilter"], [class*="rawer"], aside')].some((el) => {
    if (el.closest('.hx-ccu, .ShipList-sort-and-filter')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 300 && r.height > 300 && r.right > 0 && r.left < window.innerWidth && /manufacturer/i.test(el.textContent || '');
  });
  setInterval(() => {
    const boxes = document.querySelectorAll('body > .hx-ccu');
    if (!boxes.length) return;
    if (!document.querySelector('.ShipList')) { // the window closed (or not drawn yet): ours away, RSI's window as it was
      boxes.forEach((b) => b.remove()); ccuFrom = null; ccuTarget = null; ccuFromOK = null; ccuOffered = null;
      ccuRelease();
      return;
    }
    ccuUntype();
    // RSI's pick undone (its ✕ on the picked ship: its From list is back after being gone): ours undone too - else the
    // right side stayed on the ships for the old pick
    if (ccuFrom && !ccuFrom.planOnly) {
      if (!fromList()) ccuFrom.gone = true;
      else if (ccuFrom.gone) { ccuLog('pick undone in RSI\'s window:', ccuFrom.name); ccuFrom = null; ccuOffered = null; ccuNotOffered.clear(); ccuRender(); }
    }
    const drawer = rsiFilterOpen();
    document.body.classList.toggle('hx-ccu-rsi-filter', drawer);
    // (typing in a search box: not held - on a phone the window scrolls the box into view and makes room for the
    // keyboard, and holding it in place there closed the keyboard before it came up)
    const ae = document.activeElement;
    const typing = !!(ae && (ae.isContentEditable || /^(input|textarea|select)$/i.test(ae.tagName)) && !/^(button|checkbox|radio)$/i.test(ae.type || ''));
    ccuHold(!drawer && !typing && [...boxes].some((b) => b.style.display !== 'none'));
    ccuPlace(document.querySelector('body > .hx-ccu.hx-ccu-to'), toList(), ccuF.open);
    ccuPlace(document.querySelector('body > .hx-ccu.hx-ccu-from'), fromList(), ccuF.fromOpen);
    ccuTopButtons();
  }, 250);
  // "▲ Top" at the bottom right of each of our lists, once scrolled down: back to the top at once
  function ccuTopButtons() {
    ['to', 'from'].forEach((side) => {
      const box = document.querySelector(`body > .hx-ccu.hx-ccu-${side}`);
      let b = document.querySelector(`body > .hx-ccu-totop[data-side="${side}"]`);
      if (!box) { if (b) b.remove(); return; }
      if (!b) {
        b = document.createElement('button');
        b.type = 'button'; b.className = 'hx-ccu-totop'; b.dataset.side = side;
        b.textContent = '▲ Top'; b.title = 'Back to the top of this list';
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const bx = document.querySelector(`body > .hx-ccu.hx-ccu-${side}`); if (bx) bx.scrollTo({ top: 0, behavior: 'smooth' }); });
        document.body.appendChild(b);
      }
      const r = box.getBoundingClientRect();
      const show = box.style.display !== 'none' && r.height > 0 && box.scrollTop > 300 && !document.body.classList.contains('hx-ccu-rsi-filter');
      b.style.display = show ? '' : 'none';
      if (show) { b.style.left = `${Math.round(r.right - b.offsetWidth - 22)}px`; b.style.top = `${Math.round(Math.min(r.bottom, window.innerHeight) - b.offsetHeight - 14)}px`; }
    });
  }
  // RSI's fonts (read from its own rows), so our rows look like theirs
  function ccuFonts() {
    const n = document.querySelector('.ShipList .ShipItem-general-information-name');
    const row = n && n.closest('.ShipItem');
    const leaf = row && [...row.querySelectorAll('*')].find((e) => !e.children.length && /\//.test(e.textContent));
    return { name: n ? getComputedStyle(n).fontFamily : '', text: leaf ? getComputedStyle(leaf).fontFamily : '' };
  }

  const ccuFull = (u) => (NEW_FMT.test(u) ? abs(u.replace(NEW_FMT, '$1source.$2')) : abs(u));

  // ⤢ on RSI's own ship pictures in the window (the picture itself still selects the ship, as in RSI's window)
  // RSI's lists use small thumbnails (product_thumb_medium_and_small): the large one of the same picture instead,
  // swapped in once it has loaded (stays small if RSI has no large one)
  const ccuBig = (u) => String(u || '').replace(/\/product_thumb_medium_and_small\.(jpe?g|png|webp)/i, '/product_thumb_large.$1');
  const bigOk = new Map(); // url -> true/false/'loading'
  function ccuSharpen() {
    document.querySelectorAll('.ShipItem image').forEach((im) => {
      const u = im.getAttribute('xlink:href') || im.getAttribute('href') || '';
      const b = ccuBig(u);
      if (b === u) return;
      const set = () => { im.setAttribute('href', b); im.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', b); };
      const st = bigOk.get(b);
      if (st === true) { set(); return; }
      if (st === false || st === 'loading') return;
      bigOk.set(b, 'loading');
      const pre = new Image();
      pre.onload = () => { bigOk.set(b, true); ccuSharpen(); };
      pre.onerror = () => bigOk.set(b, false);
      pre.src = b;
    });
  }
  function ccuZoomButtons() {
    ccuSharpen();
    document.querySelectorAll('.ShipItem-thumbnail-clip:not([data-hx-zoom]), [class*="ShipItem"] [class*="thumbnail"]:not([data-hx-zoom])').forEach((clip) => {
      if (clip.closest('.hx-ccu')) return; // our copies have their own
      const img = clip.querySelector('image');
      const u = img && (img.getAttribute('xlink:href') || img.getAttribute('href'));
      if (!u) return;
      clip.dataset.hxZoom = '1';
      if (getComputedStyle(clip).position === 'static') clip.style.position = 'relative';
      // the whole picture: a magnifier, opens it full size (the rest of the row still picks the ship)
      const z = document.createElement('div');
      z.className = 'hx-ccu-zoom'; z.title = 'See the picture full size';
      ['mousedown', 'pointerdown', 'mouseup', 'pointerup'].forEach((t) => z.addEventListener(t, (e) => e.stopPropagation()));
      // the picture shown now (RSI reuses its rows for other ships while scrolling)
      z.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        const im = clip.querySelector('image');
        const now = (im && (im.getAttribute('xlink:href') || im.getAttribute('href'))) || u;
        openViewer(now, ccuFull(now), false);
      });
      clip.appendChild(z);
    });
  }

  // More room: the window uses (almost) the whole screen, its lists as tall as the screen allows
  function ccuRoom() {
    const lists = [...document.querySelectorAll('.ShipList')];
    if (lists.length < 2) return;
    let root = lists[0];
    while (root.parentElement && !root.parentElement.contains(lists[1])) root = root.parentElement;
    root = root.parentElement;
    if (!root || root.dataset.hxRoom) return;
    root.dataset.hxRoom = '1';
    root.classList.add('hx-ccu-room');
    // a modal around it: as wide as the screen allows
    let m = root;
    for (let i = 0; i < 8 && m.parentElement && m.parentElement !== document.body; i++) {
      m = m.parentElement;
      const cs = getComputedStyle(m);
      if (cs.maxWidth !== 'none' && parseFloat(cs.maxWidth) < window.innerWidth * 0.95) m.classList.add('hx-ccu-wide');
    }
    // RSI's two lines of explanation over the lists ("Obtain an upgrade for a pledge ship." and "Acquiring and then
    // applying..."): away, so the lists start right under the title and get that room too
    [/obtain an upgrade for a pledge ship/i, /acquiring and then applying this upgrade/i].forEach((re) => {
      const leaf = [...m.querySelectorAll('*')].find((e) => re.test(e.textContent) && ![...e.children].some((c) => re.test(c.textContent)));
      if (!leaf) return;
      let box = leaf;
      while (box.parentElement && box.parentElement !== m && !box.parentElement.querySelector('.ShipList') && !box.parentElement.querySelector('h1, h2, [class*="title" i]')) box = box.parentElement;
      box.classList.add('hx-ccu-intro');
    });
    // Scrolled down past the "Ship Upgrade" title (the button and the tab already say it): the lists start at the top
    // of the screen - as scrolling the window by hand does (RSI's ✕ stays where it is)
    ccuSizeLists(root); // (first, so there is room to scroll)
    window.dispatchEvent(new Event('resize'));
    // then scrolled: whatever scrolls around the lists (found again each time - RSI's window may only become
    // scrollable once the lists are taller)
    const scrollerOf = () => {
      for (let e = root.parentElement; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
        const oy = getComputedStyle(e).overflowY;
        if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && e.scrollHeight > e.clientHeight + 4) return e;
      }
      return document.scrollingElement || document.documentElement;
    };
    let moved = 0;
    const toTop = () => {
      if (!root.isConnected) return;
      const sc = root.closest('.AppModal-content') || scrollerOf();
      // RSI's window is only a little taller than the screen (our lists are laid over it): made tall enough to
      // scroll the title away - the lists' top to the top of the screen, no further
      let inner = root;
      while (inner.parentElement && inner.parentElement !== sc) inner = inner.parentElement;
      if (inner.parentElement === sc) {
        const off = Math.round(root.getBoundingClientRect().top - inner.getBoundingClientRect().top);
        if (off > 10) inner.style.setProperty('min-height', `calc(${off - 6}px + 100vh)`);
      }
      const isDoc = sc === (document.scrollingElement || document.documentElement);
      const d = Math.round(root.getBoundingClientRect().top - (isDoc ? 0 : Math.max(0, sc.getBoundingClientRect().top)) - 6);
      if (d > 4) { const was = sc.scrollTop; sc.scrollTop = was + d; moved += sc.scrollTop - was; }
      ccuLock = { sc, top: sc.scrollTop }; // (held there while our lists are open)
    };
    toTop(); requestAnimationFrame(toTop); [150, 500, 1200].forEach((t) => setTimeout(toTop, t));
    setTimeout(() => ccuLog(`scrolled ${moved}px down to the lists`), 1300);
    ccuLog('more room for the lists');
  }

  // RSI's lists as tall as the screen allows (both: the To list only appears once a ship is picked; RSI's own list
  // shows when ours is closed): its list box and the part inside that measures it
  function ccuSizeLists(root) {
    root = root || document.querySelector('.hx-ccu-room');
    if (!root) return;
    const rootTop = root.getBoundingClientRect().top;
    let changed = false;
    document.querySelectorAll('.ShipList').forEach((l) => {
      const grid = l.querySelector('.ReactVirtualized__Grid, .ReactVirtualized__List');
      const host = grid && grid.parentElement;
      if (!host) return;
      [].forEach((el) => { // (none: RSI's list keeps its own height - it loads more by that, and a taller box only left grey space)
        if (!el || el.dataset.hxTall) return;
        const above = Math.max(0, Math.round(el.getBoundingClientRect().top - rootTop)) + 6 + 24;
        el.dataset.hxTall = '1';
        el.classList.add('hx-ccu-tall');
        el.style.setProperty('height', `max(${Math.round(el.getBoundingClientRect().height)}px, calc(100vh - ${above}px))`, 'important');
        changed = true;
      });
    });
    if (changed) window.dispatchEvent(new Event('resize'));
  }

  const ccuStyle = document.createElement('style');
  ccuStyle.textContent = `
    .hx-ccu-wide { max-width: 96vw !important; width: 96vw !important; }
    .hx-ccu-intro { display: none !important; }
    .hx-ccu-room .ReactVirtualized__Grid__innerScrollContainer { max-width: none !important; }
    /* RSI on a phone: its search box under From/To is a disabled field, which swallows the tap - only a tap beside it
       (on "Sort by") opened the list. Taps go through it to what opens the list */
    .ShipSelectorMobile .ShipSearch input[disabled] { pointer-events: none; }
    body.hx-ccu-rsi-filter > .hx-ccu { display: none !important; }
    .hx-ccu { position: fixed; z-index: 2147483000; box-sizing: border-box; overflow: auto; overscroll-behavior: contain; padding: 10px 12px; background: #9ca3a9;
      color: #fff; font-size: 13px; line-height: 1.4; box-shadow: 0 6px 24px rgba(0, 0, 0, .45); border-radius: 0 0 14px 14px; }
    .hx-ccu .hx-ccu-own { position: relative !important; top: auto !important; left: auto !important; width: 100% !important; margin: 0 0 16px; cursor: pointer; }
    .hx-ccu .hx-ccu-own:hover { filter: brightness(1.12); }
    .hx-ccu-btn { margin-right: 8px; }
    .hx-ccu .hx-ccu-own { position: relative !important; }
    .hx-ccu-plan { position: absolute; right: 10px; top: 8px; z-index: 6; padding: 2px 8px; border-radius: 3px; background: rgba(20, 26, 31, .85);
      color: #ffd34d; font-size: 12px; font-weight: 700; pointer-events: none; }
    .hx-ccu-plan.dim { color: #c9d1d7; font-weight: 400; }
    .hx-ccu-plan.credit { color: #7dff9a; }
    .hx-ccu-credit { color: #0f5c2a; font-weight: 700; }
    .hx-ccu .hx-ccu-dim { opacity: .55; filter: grayscale(.7); }
    .hx-ccu-card .hx-ccu-pic { position: relative; }
    .hx-ccu-gone { position: absolute; left: 0; right: 0; bottom: 14px; padding: 4px 0; text-align: center; pointer-events: none;
      background: rgba(70, 76, 82, .88); color: #e3e7ea; font-size: 13px; font-weight: 700; letter-spacing: .18em; text-transform: uppercase; }
    .hx-ccu-unavail .hx-ccu-pic { filter: grayscale(.85); }
    .hx-ccu-ccbadge { position: absolute; top: 8px; right: 8px; width: 56px; height: 56px; z-index: 6; pointer-events: auto;
      clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
      background: #141110 url("https://cdn.robertsspaceindustries.com/static/images/account/concierge/ChairmansClub_logo.png") center / 100% 100% no-repeat; }
    .hx-ccu-gonebtn { white-space: nowrap; }
    .hx-ccu-totop { position: fixed; z-index: 2147483100; padding: 8px 14px; border: 1px solid #f0a030; border-radius: 4px; cursor: pointer;
      background: rgba(28, 33, 38, .92); color: #ffd34d; font: 600 13px/1 sans-serif; box-shadow: 0 4px 14px rgba(0, 0, 0, .5); }
    .hx-ccu-totop:hover { background: #f0a030; color: #1c2126; }
    .hx-ccu-editval { cursor: text; }
    .hx-ccu-editval:hover b { text-decoration: underline dotted; }
    .hx-ccu-valin { width: 90px; background: #1c2126; color: #fff; border: 1px solid #f0a030; border-radius: 3px; padding: 2px 6px; font: inherit; text-align: right; }
    .hx-ccu-gonebtn.on { background: #2e7d4f !important; color: #fff !important; }
    .hx-ccu-btn.on { filter: brightness(1.35); }
    .hx-ccu-fold { cursor: pointer; color: #25e4ff; font-size: 12px; letter-spacing: .3px; margin: -2px 0 4px; user-select: none; }
    .hx-ccu-top { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 6px; }
    .hx-ccu-top select, .hx-ccu-top input, .hx-ccu-top button { background: #1c2126; color: #fff; border: 0; border-radius: 3px; padding: 5px 8px; font: inherit; }
    .hx-ccu-top span { color: #2a3138; font-weight: 700; }
    .hx-ccu-top input[type=number] { width: 80px; }
    .hx-ccu-top input[type=text] { flex: 1; min-width: 120px; }
    .hx-ccu-top button { cursor: pointer; }
    .hx-ccu-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
    .hx-ccu-chip { cursor: pointer; padding: 3px 10px; border: 0; background: #59636d; color: #fff; font-size: 12px; line-height: 1.5; font-family: inherit; border-radius: 3px; }
    .hx-ccu-chip.in { background: #1d6b3a; border-color: #3ddc84; color: #fff; }
    .hx-ccu-chip.out { background: #6b1d24; border-color: #e0525c; color: #fff; text-decoration: line-through; }
    .hx-ccu-note { color: #2a3138; font-size: 12px; margin: 2px 0 8px; }
    .hx-ccu-card { position: relative; display: flex; height: 130px; margin: 0 0 16px; cursor: pointer; color: #fff;
      clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 18px 100%, 0 calc(100% - 18px)); }
    .hx-ccu-card:hover .hx-ccu-info { filter: brightness(1.12); }
    .hx-ccu-card .hx-ccu-pic { flex: 0 0 34%; max-width: 276px; height: 100%; background: #0b1218 center / cover no-repeat; cursor: zoom-in; }
    .hx-ccu-info { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    .hx-ccu-head { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 6px 14px 6px 32px; background: #59636d; }
    .hx-ccu-head .the { font-size: 15px; text-transform: uppercase; line-height: 1.1; }
    .hx-ccu-head .nm { font-size: 16px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; line-height: 1.4; }
    .hx-ccu-head .kinds { margin-top: 6px; font-size: 11px; color: #c3cbd1; }
    .hx-ccu-foot { display: flex; align-items: flex-end; justify-content: space-between; padding: 6px 8px 6px 32px; background: #4b555e; min-height: 44px; box-sizing: border-box; }
    .hx-ccu-foot .by { display: flex; flex-direction: column; font-size: 10px; text-transform: uppercase; line-height: 1.2; }
    .hx-ccu-foot .by i { text-transform: none; font-size: 10px; }
    .hx-ccu-foot .val { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.2; }
    .hx-ccu-foot .val i { color: #f0a04b; font-size: 10px; }
    .hx-ccu-foot .val b { font-size: 17px; letter-spacing: 1px; color: #e6ebee; }
    .hx-ccu-foot .val small { font-size: 10px; color: #b8c0c6; margin: 0 2px; }
    .hx-ccu-card .hx-ccu-plan { right: 18px; top: 10px; }
    .hx-ccu-sel .hx-ccu-info { outline: 2px solid #f0a04b; outline-offset: -2px; }
    .hx-ccu-from .hx-ccu-top input { flex: 1; }
    .hx-ccu-scanning { visibility: hidden !important; }
    .hx-ccu-hint { position: sticky; top: -10px; z-index: 20; margin: -10px -12px 8px; padding: 10px 14px; background: #1c2126; color: #ffd34d;
      border-bottom: 2px solid #f0a030; font-size: 14px; font-weight: 600; box-shadow: 0 4px 14px rgba(0, 0, 0, .5); animation: hx-hint-in .25s ease-out; }
    @keyframes hx-hint-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
    .hx-ccu-row { display: flex; align-items: center; gap: 8px; padding: 3px; cursor: pointer; border-bottom: 1px solid rgba(44, 74, 99, .5); }
    .hx-ccu-row:hover { background: rgba(37, 228, 255, .12); }
    .hx-ccu-pic { position: relative; flex: none; width: 112px; height: 63px; background: #0b1218 center / cover no-repeat; }
    .hx-ccu-txt { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    .hx-ccu-txt b { color: #fff; }
    .hx-ccu-txt span { color: #7fa6b8; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .hx-ccu-price { flex: none; color: #ffd34d; font-weight: 700; }
    .hx-ccu-zoom { position: absolute; inset: 0; z-index: 5; cursor: zoom-in; background: transparent; }
  `;
  if (!onBuyBack) (document.head || document.documentElement).appendChild(ccuStyle);
  if (!onBuyBack) {
    let ccuT = null;
    new MutationObserver((muts) => {
      if (!document.querySelector('.ShipList')) { document.querySelectorAll('body > .hx-ccu').forEach((b) => b.remove()); return; }
      if (muts.every((m) => m.target.closest && m.target.closest('.hx-ccu, .hx-ccu-zoom, .hx-ccu-btn'))) return;
      clearTimeout(ccuT);
      ccuT = setTimeout(() => { ccuRoom(); ccuSizeLists(); ccuUntype(); ccuZoomButtons(); ccuHarvest(); ccuRender(); }, 150);
    }).observe(document.body, { childList: true, subtree: true });
  }

  // Esc closes the viewer first (and only the viewer)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lb) {
      e.stopImmediatePropagation();
      closeViewer();
    }
  }, true);
  // ----- Buy Back: remember the choices in the dropdowns (type filter, "Display All" …) -----
  // HangarXPLOR (and RSI) start every visit on their defaults there. The last choice in each dropdown is kept and
  // chosen again when the page has loaded - once per visit, and only when the page shows something else.
  const BB_SEL_KEY = 'hx-bb-selects1';
  const selKey = (sl) => {
    const inp = sl.querySelector('input[type="hidden"]');
    const cls = inp && [...inp.classList].find((c) => /^js-/.test(c));
    return cls || (inp && inp.name) || null;
  };
  const bbSel = () => { try { return JSON.parse(localStorage.getItem(BB_SEL_KEY) || '{}'); } catch { return {}; } };
  let bbRestoring = false;
  if (onBuyBack) {
    document.addEventListener('click', (e) => {
      if (bbRestoring || !e.isTrusted) return;
      const li = e.target.closest && e.target.closest('.selectlist li[rel]');
      const sl = li && li.closest('.selectlist');
      const k = sl && selKey(sl);
      if (!k) return;
      const all = bbSel();
      all[k] = li.getAttribute('rel');
      try { localStorage.setItem(BB_SEL_KEY, JSON.stringify(all)); } catch { /* ignore */ }
    }, true);
  }
  const bbRestored = new Set();
  function restoreBbSelects() {
    if (!onBuyBack) return;
    const all = bbSel();
    document.querySelectorAll('.selectlist').forEach((sl) => {
      const k = selKey(sl);
      if (!k || !(k in all) || bbRestored.has(k)) return;
      const inp = sl.querySelector('input[type="hidden"]');
      const want = all[k];
      const opt = [...sl.querySelectorAll('li[rel]')].find((o) => o.getAttribute('rel') === want);
      if (!opt) return; // its options aren't there yet
      bbRestored.add(k);
      if (inp.value === want) return;
      bbRestoring = true;
      try { opt.click(); } finally { bbRestoring = false; }
      log(`Buy Back: "${opt.textContent.trim()}" chosen again`);
    });
  }

  let timer = null;
  new MutationObserver((muts) => {
    if (muts.every((m) => m.target.closest && m.target.closest('.hx-base-pledge, h3[data-hx-orig-title], h3[data-hx-pack-title], .hx-bb-badge, .hx-bb-corner, .hx-bb-owned, .hx-bb-star, .hx-bb-bar, .hx-bb-tokens, .hx-prefix'))) return; // our own changes
    clearTimeout(timer); timer = setTimeout(() => { upgradedNames(); run(); stackBuyBack(); markBuyBack(); restoreBbSelects(); }, 500);
  })
    .observe(document.body, { childList: true, subtree: true });
  upgradedNames();
  run();
  stackBuyBack();
  markBuyBack();
  restoreBbSelects();
})();
