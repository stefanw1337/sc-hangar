// ==UserScript==
// @name         RSI Hangar – High-Res Images (with local cache)
// @namespace    stefanw1337
// @version      2.11.0
// @description  Replaces RSI's small thumbnails with the original image, downscaled and cached locally for instant loading next time.
// @match        https://robertsspaceindustries.com/*/account/pledges*
// @match        https://robertsspaceindustries.com/account/pledges*
// @match        https://robertsspaceindustries.com/*/account/buy-back-pledges*
// @match        https://robertsspaceindustries.com/account/buy-back-pledges*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @connect      media.robertsspaceindustries.com
// @connect      robertsspaceindustries.com
// ==/UserScript==

(function () {
  'use strict';

  // ===== Settings =====
  const TARGET_WIDTH = 1280;   // width images are stored at (enough for cards up to ~640 px on a 2x display)
  const QUALITY = 0.85;        // WebP quality
  const MAX_PARALLEL = 6;      // concurrent downloads (RSI's servers are slow; more doesn't help)
  const AUTO_PREFETCH = true;  // automatically fetch all images in the background once the page has loaded
  const DEBUG = false;          // log status to the console (filter on [hires])
  const log = (...a) => DEBUG && console.log('[hires]', ...a);
  const short = (u) => u.split('/').slice(-2).join('/');

  const VARIANTS = 'subscribers_vault_thumbnail|heap_infobox|store_small|store_slideshow_small|product_thumb_large|product_thumb_medium|product_thumb_small|post_section_header';
  const NEW_FMT = new RegExp(`(media\\.robertsspaceindustries\\.com/[a-z0-9]+/)(?:${VARIANTS})\\.(jpe?g|png|webp)`, 'i');
  const OLD_FMT = new RegExp(`(/media/[a-z0-9]+/)(?:${VARIANTS})(/)`, 'i');

  function bigUrl(url) {
    if (NEW_FMT.test(url)) return url.replace(NEW_FMT, '$1source.$2');
    if (OLD_FMT.test(url)) return url.replace(OLD_FMT, '$1source$2');
    return null;
  }
  // The size the cards are loaded at: 1920 px wide, not the "source" (which can be 8K and many MB).
  // The full source is only loaded when you open a picture in the zoom viewer.
  const MID = 'wallpaper_1920x1080';
  function midUrl(url) {
    if (NEW_FMT.test(url)) return url.replace(NEW_FMT, `$1${MID}.$2`);
    if (OLD_FMT.test(url)) return url.replace(OLD_FMT, `$1${MID}$2`);
    return null;
  }
  const abs = (u) => new URL(u, location.href).href;

  // ===== IndexedDB cache =====
  const DB_NAME = 'rsi-hangar-hires';
  const STORE = 'images';
  const dbPromise = new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null); // the script still works without a cache
  });

  async function cacheGet(key) {
    const db = await dbPromise;
    if (!db) return null;
    return new Promise((resolve) => {
      const r = db.transaction(STORE).objectStore(STORE).get(key);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => resolve(null);
    });
  }

  async function cachePut(key, value) {
    const db = await dbPromise;
    if (!db) return;
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = tx.onerror = () => resolve();
    });
  }

  async function cacheClear() {
    const db = await dbPromise;
    if (!db) return;
    db.transaction(STORE, 'readwrite').objectStore(STORE).clear();
  }

  GM_registerMenuCommand('Clear image cache', async () => {
    await cacheClear();
    alert('Image cache cleared. Reload the page.');
  });

  // ===== Fetching and downscaling =====
  function fetchBlob(url) {
    return new Promise((resolve) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        responseType: 'blob',
        timeout: 120000, // huge files must not block the queue forever
        onload: (r) => {
          if (r.status >= 200 && r.status < 300) return resolve(r.response);
          log('HTTP', r.status, short(url));
          resolve(null);
        },
        onerror: (e) => { log('network error', short(url), e && e.error); resolve(null); },
        ontimeout: () => { log('timeout', short(url)); resolve(null); },
      });
    });
  }

  function imgSize(src) {
    return new Promise((resolve) => {
      const i = new Image();
      i.onload = () => resolve(i.naturalWidth);
      i.onerror = () => resolve(0);
      i.src = src;
    });
  }

  // An empty picture: all one colour (RSI serves one for a size it hasn't made yet, e.g. for a brand-new item)
  async function isBlank(blob) {
    try {
      const bmp = await createImageBitmap(blob);
      const c = document.createElement('canvas');
      c.width = 32; c.height = 18;
      const ctx = c.getContext('2d');
      ctx.drawImage(bmp, 0, 0, 32, 18);
      bmp.close && bmp.close();
      const d = ctx.getImageData(0, 0, 32, 18).data;
      let sum = 0, sq = 0;
      const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) { const y = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; sum += y; sq += y * y; }
      const mean = sum / n;
      return Math.sqrt(Math.max(0, sq / n - mean * mean)) < 4;
    } catch { return false; }
  }

  async function shrink(blob) {
    let bmp;
    try {
      bmp = await createImageBitmap(blob);
    } catch (e) {
      log('could not decode image', blob && blob.type, blob && blob.size, e && e.message);
      return null;
    }
    const scale = Math.min(1, TARGET_WIDTH / bmp.width);
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close && bmp.close();
    const out = await new Promise((r) => c.toBlob(r, 'image/webp', QUALITY));
    return out ? { blob: out, width: w } : null;
  }

  // ===== Display =====
  function currentUrl(el) {
    if (el.tagName === 'IMG') return el.src;
    const m = (el.style.backgroundImage || '').match(/url\(["']?(.*?)["']?\)/);
    return m ? m[1] : null;
  }

  const ownUrls = new WeakMap(); // element -> blob URL we set (to ignore our own changes)
  const memory = new Map();      // original URL -> blob URL (fast reuse when HangarXPLOR re-renders cards)

  function setSrc(el, url) {
    ownUrls.set(el, url);
    el.dataset.hiresSrc = abs(url); // remembered for the full-resolution viewer
    if (el.tagName === 'IMG') {
      el.removeAttribute('srcset');
      el.src = url;
    } else {
      el.style.backgroundImage = `url("${url}")`;
    }
  }

  function apply(el, blob, big) {
    if (big) el.dataset.hiresSrc = abs(big); // remembered for the full-resolution viewer
    let url = big && memory.get(big);
    if (!url) {
      url = URL.createObjectURL(blob);
      if (big) memory.set(big, url);
    }
    ownUrls.set(el, url);
    if (el.tagName === 'IMG') {
      el.removeAttribute('srcset');
      el.src = url;
    } else {
      el.style.backgroundImage = `url("${url}")`;
    }
  }

  // ===== Queue =====
  const queue = [];
  let active = 0;

  // The image viewer sets this while it is open, so its full-resolution download gets the bandwidth
  const paused = () => document.documentElement.dataset.hxPause === '1';
  document.addEventListener('hx-resume', () => pump());

  function pump() {
    if (paused()) return;
    while (active < MAX_PARALLEL && queue.length) {
      const job = queue.shift();
      active++;
      download(job).finally(() => { queued.delete(job.el); active--; pump(); });
    }
  }

  // Is this element still showing the image the job was started for? (The pledge-window script can
  // swap a generic event logo for a better picture while a download is under way.)
  function stillWanted(el, small, big) {
    const cur = currentUrl(el);
    if (!cur) return false;
    if (cur === small || cur === big || abs(cur) === abs(small) || abs(cur) === abs(big)) return true;
    const mid = midUrl(small);
    if (mid && abs(cur) === abs(mid)) return true;
    return cur.startsWith('blob:') && ownUrls.get(el) === cur && el.dataset.hiresSrc === abs(big);
  }

  async function download({ el, small, big }) {
    const t = performance.now();
    // the 1920 px version when RSI has one, else the source
    const mid = midUrl(small);
    const midW = mid ? await imgSize(abs(mid)) : 0;
    const get = midW ? mid : big;
    log('fetching', short(get));
    const smallP = imgSize(abs(small));

    // 1) Show it directly via the browser (uses the normal HTTP cache, often instant)
    const directP = (midW ? Promise.resolve(midW) : imgSize(abs(get))).then(async (w) => {
      const sw = await smallP;
      if (w && (!sw || w > sw) && el.isConnected && !memory.has(big) && stillWanted(el, small, big)) {
        setSrc(el, get);
        el.dataset.hiresSrc = abs(big); // the zoom viewer opens the full source
        log('shown directly', short(get), w + ' px', Math.round(performance.now() - t) + ' ms');
      }
    });

    // 2) Fetch via Tampermonkey and store a small local copy for next time
    let raw = await fetchBlob(abs(get));
    if (raw && get === mid && await isBlank(raw)) {
      // the 1920 px version is an empty picture: use the source instead, and show that right away
      log('1920 version is empty, using the source', short(big));
      raw = await fetchBlob(abs(big));
      await directP;
      if (raw && el.isConnected) { setSrc(el, big); el.dataset.hiresSrc = abs(big); }
    }
    if (!raw) { log('FAILED to store (still shown directly if possible)', short(big)); await directP; return; }
    const shrunk = await shrink(raw);
    if (!shrunk) { await directP; return; }
    const smallW = await smallP;
    if (smallW && shrunk.width <= smallW) { log('original not larger than thumbnail', short(big), shrunk.width, '<=', smallW); return; }
    await cachePut(big, shrunk.blob);
    log('stored', short(big), Math.round(raw.size / 1024) + ' KB ->', Math.round(shrunk.blob.size / 1024) + ' KB', Math.round(performance.now() - t) + ' ms');
    // Switch to the small copy (uses far less memory than an 8K image)
    if (el.isConnected && stillWanted(el, small, big)) apply(el, shrunk.blob, big);
  }

  const queued = new WeakSet();

  async function handle(el, background = false) {
    if (queued.has(el)) {
      // Already queued: move it to the front if it is now visible
      if (!background) {
        const i = queue.findIndex((j) => j.el === el);
        if (i > 0) queue.unshift(queue.splice(i, 1)[0]);
      }
      return;
    }
    const url = currentUrl(el);
    if (!url || url.startsWith('blob:')) return;
    const big = bigUrl(url);
    if (!big) return;

    // Already loaded this session: re-apply immediately
    const mem = memory.get(big);
    if (mem) {
      ownUrls.set(el, mem);
      el.dataset.hiresSrc = abs(big);
      if (el.tagName === 'IMG') { el.removeAttribute('srcset'); el.src = mem; }
      else el.style.backgroundImage = `url("${mem}")`;
      return;
    }

    let cached = await cacheGet(big);
    if (cached && await isBlank(cached)) { log('cached copy is empty, fetching again', short(big)); cached = null; }
    if (cached) {
      log('from cache', short(big));
      if (currentUrl(el) === url) apply(el, cached, big);  // instant, no network (unless swapped meanwhile)
      return;
    }
    queued.add(el);
    const job = { el, small: url, big };
    // Visible cards first, background prefetch at the back
    if (background) queue.push(job); else queue.unshift(job);
    pump();
  }

  // Fetch every image in the hangar (or the Buy Back list) in the background (visible cards still go first)
  function prefetchAll() {
    const els = [...document.querySelectorAll('ul.list-items > li [style*="background-image"], ul.list-items > li img, ul.pledges > li article.pledge img')]
      .filter((el) => { const u = currentUrl(el); return u && !u.startsWith('blob:') && bigUrl(u); });
    if (!els.length) return;
    log('prefetching', els.length, 'images');
    els.forEach((el) => handle(el, true));
  }
  GM_registerMenuCommand('Prefetch all images', prefetchAll);

  // Automatic: run once the page has rendered, and again when HangarXPLOR adds more cards
  let prefetchTimer = null;
  function schedulePrefetch(delay = 4000) {
    if (!AUTO_PREFETCH) return;
    clearTimeout(prefetchTimer);
    prefetchTimer = setTimeout(prefetchAll, delay);
  }
  schedulePrefetch(5000);

  // ===== Only images that are (nearly) visible =====
  const handled = new WeakSet();
  const skipped = new Set();

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      const r = e.boundingClientRect;
      io.unobserve(el);
      if (r.width < 100 || r.height < 60) { skipped.add(el); continue; }
      handle(el);
    }
  }, { rootMargin: '800px 0px' });

  function watch(el) {
    if (handled.has(el)) return;
    const url = currentUrl(el);
    if (!url || url.startsWith('blob:') || !bigUrl(url)) return;
    handled.add(el);
    io.observe(el);
  }

  function scan(root) {
    if (!(root instanceof Element)) return;
    if (root.matches('[style*="background-image"], img')) watch(root);
    root.querySelectorAll('[style*="background-image"], img').forEach(watch);
  }

  scan(document.body);

  // Re-check skipped images when the page changes
  let recheckTimer = null;
  function recheck() {
    clearTimeout(recheckTimer);
    recheckTimer = setTimeout(() => {
      for (const el of skipped) {
        skipped.delete(el);
        if (el.isConnected) io.observe(el);
      }
    }, 300);
  }
  ['scroll', 'resize', 'click'].forEach((ev) => window.addEventListener(ev, recheck, { passive: true }));
  setTimeout(recheck, 1500);
  setTimeout(recheck, 4000);

  new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes') {
        const el = m.target;
        // Ignore changes we made ourselves
        if (ownUrls.get(el) && currentUrl(el) === ownUrls.get(el)) continue;
        const u = currentUrl(el);
        const b = u && bigUrl(u);
        if (b && memory.has(b)) { handle(el); continue; } // HangarXPLOR reset the thumbnail
        handled.delete(el);
        watch(el);
      }
      if (m.addedNodes.length) { m.addedNodes.forEach(scan); schedulePrefetch(); }
    }
  }).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'src'],
  });
})();
