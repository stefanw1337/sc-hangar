// SPViewer (spviewer.eu): opened from the planner's Stealth loadout with #hx-build=LIVE or PTU in the address,
// SPViewer's own LIVE / PTU switch (kept in this browser) is set before the page starts.
'use strict';
(() => {
  const m = location.hash.match(/[#&]hx-build=(LIVE|PTU)\b/);
  if (!m) return;
  try { localStorage.setItem('buildVersion', m[1]); } catch { /* storage off */ }
  history.replaceState(null, '', location.pathname + location.search);
})();
