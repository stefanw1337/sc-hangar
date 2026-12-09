// Erkul's calculator (erkul.games): opened from the planner's Stealth loadout with #hx-stealth=... in the address,
// the ship and its parts are put in as the calculator's own saved loadout before the calculator starts.
// Erkul keeps that loadout in this browser (localStorage "erkul.loadout", base64 JSON) - nothing is sent anywhere.
// With "lowest power" a second step follows: once the calculator has worked out the power for the new parts,
// every system is set to the fewest pips it runs on (radar and life support too: on, never off) and the page is
// loaded once more.
'use strict';
(() => {
  const KEY = 'erkul.loadout';
  const PIPS = 'hx-stealth-pips';
  const enc = (o) => btoa(JSON.stringify(o));
  const dec = (s) => { try { return JSON.parse(atob(s || '')); } catch { return null; } };
  const m = location.hash.match(/[#&]hx-stealth=([^&]+)/);
  if (m) {
    let want = null;
    try { want = JSON.parse(decodeURIComponent(m[1])); } catch { /* not ours */ }
    if (want && typeof want.ship === 'string' && want.ov && typeof want.ov === 'object') {
      const cur = dec(localStorage.getItem(KEY)) || {};
      localStorage.setItem(KEY, enc({
        ship: want.ship, shipMode: 'SCM', gimbalMode: cur.gimbalMode || 'lock',
        beamSustainMode: cur.beamSustainMode || 'aggressive', chargeFireMode: cur.chargeFireMode || 'hold',
        slotOverrides: want.ov,
      }));
      if (want.branch === 'LIVE' || want.branch === 'PTU') localStorage.setItem('erkul.dataVersion', want.branch); // (Erkul's LIVE / PTU switch)
      if (want.low) {
        sessionStorage.setItem(PIPS, JSON.stringify({
          ship: want.ship, keep: Array.isArray(want.keep) ? want.keep : [], pips: want.pips && typeof want.pips === 'object' ? want.pips : {},
          off: !!want.off,
        }));
      }
      else sessionStorage.removeItem(PIPS);
    }
    history.replaceState(null, '', location.pathname + location.search);
  }
  let job = null;
  try { job = JSON.parse(sessionStorage.getItem(PIPS) || 'null'); } catch { /* old */ }
  if (!job || !job.ship) return;
  // Erkul works out the power in a few goes as the page starts: wait until it has stopped changing
  let tries = 0, last = '', same = 0;
  const timer = setInterval(() => {
    tries += 1;
    if (tries > 80) { clearInterval(timer); sessionStorage.removeItem(PIPS); return; }
    const o = dec(localStorage.getItem(KEY));
    const a = o && o.ship === job.ship && o.initialAllocationByMode && o.initialAllocationByMode.SCM;
    if (!a || !a.perPort || !Object.keys(a.perPort).length) return;
    const now = JSON.stringify(a);
    if (now !== last) { last = now; same = 0; return; }
    same += 1;
    if (same < 6) return;
    clearInterval(timer);
    sessionStorage.removeItem(PIPS);
    // every system down to the fewest pips its part runs on (one, where not known); radar and life support on
    // theirs even if Erkul had them off or left them out
    const pips = job.pips || {};
    const least = (p) => (pips[p] === 0 ? 0 : Math.max(1, Math.round(pips[p] || 1))); // (0: a shield switched off)
    job.keep.forEach((p) => { if (!(p in a.perPort)) a.perPort[p] = 0; });
    let used = 0;
    Object.keys(a.perPort).forEach((p) => {
      if (a.perPort[p] > least(p) || pips[p] === 0 || job.keep.includes(p) || /radar|life_?support/i.test(p)) a.perPort[p] = least(p);
      if (job.off && /shield/i.test(p)) a.perPort[p] = 0;
      used += a.perPort[p] || 0;
    });
    if (a.perFamily) {
      const sum = (re) => Object.keys(a.perPort).filter((p) => re.test(p)).reduce((n, p) => n + (a.perPort[p] || 0), 0);
      if ('radar' in a.perFamily) a.perFamily.radar = sum(/radar/i);
      if ('lifeSupport' in a.perFamily) a.perFamily.lifeSupport = sum(/life_?support/i);
      if ('shield' in a.perFamily) a.perFamily.shield = sum(/shield/i);
      if ('engine' in a.perFamily && sum(/controller_flight/i)) a.perFamily.engine = sum(/controller_flight/i);
      if (job.off && 'weapon' in a.perFamily) a.perFamily.weapon = 0;
    }
    // weapons switched off: no pips to the weapon pool
    if (a.weaponPool && job.off) a.weaponPool.selected = 0;
    if (a.weaponPool) used += a.weaponPool.selected || 0;
    if (typeof a.totalBudget === 'number') a.remaining = Math.max(0, a.totalBudget - used);
    localStorage.setItem(KEY, enc(o));
    location.reload();
  }, 250);
})();
