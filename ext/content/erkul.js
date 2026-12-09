// Erkul's calculator (erkul.games): opened from the planner's Stealth loadout with #hx-stealth=... in the address,
// the ship and its parts are put in as the calculator's own saved loadout before the calculator starts.
// Erkul keeps that loadout in this browser (localStorage "erkul.loadout", base64 JSON) - nothing is sent anywhere.
// With "lowest power" a second step follows: once the calculator has worked out the power for the new parts,
// every system is set to one pip (radar and life support too) and the page is loaded once more.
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
      if (want.low) sessionStorage.setItem(PIPS, want.ship); else sessionStorage.removeItem(PIPS);
    }
    history.replaceState(null, '', location.pathname + location.search);
  }
  const ship = sessionStorage.getItem(PIPS);
  if (!ship) return;
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    const o = dec(localStorage.getItem(KEY));
    const a = o && o.ship === ship && o.initialAllocationByMode && o.initialAllocationByMode.SCM;
    if (!a || !a.perPort) { if (tries > 60) { clearInterval(timer); sessionStorage.removeItem(PIPS); } return; }
    clearInterval(timer);
    sessionStorage.removeItem(PIPS);
    let used = 0;
    // (radar and life support keep one pip even if erkul had them off: the radar to see, life support to breathe)
    Object.keys(a.perPort).forEach((p) => { if (a.perPort[p] > 1 || /radar|lifesupport|life_support/i.test(p)) a.perPort[p] = 1; used += a.perPort[p] || 0; });
    if (a.weaponPool) used += a.weaponPool.selected || 0;
    if (typeof a.totalBudget === 'number') a.remaining = Math.max(0, a.totalBudget - used);
    localStorage.setItem(KEY, enc(o));
    location.reload();
  }, 250);
})();
