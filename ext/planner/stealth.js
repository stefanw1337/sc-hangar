// Stealth loadout: any ship, its components swapped for the stealthiest of each size (STEALTH_DATA, made by
// tools/stealth.py from the game data), opened in Erkul's calculator (content/erkul.js puts it in) or in SPViewer.
'use strict';

const D = STEALTH_DATA;
const KEY = 'hx-stealth1';
let st = { ship: '', branch: 'LIVE', opt: { stealth: true, one: true, bare: true, low: true } };
try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* first time */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* full */ } };
const $ = (id) => document.getElementById(id);
const num = (v) => (v == null ? '–' : Math.round(v).toLocaleString('en-US'));

const LABEL = { powerplant: 'Power plant', cooler: 'Cooler', shield: 'Shield', radar: 'Radar', quantumdrive: 'Quantum drive', gun: 'Weapon', missile: 'Missile rack' };
const ORDER = ['powerplant', 'cooler', 'shield', 'radar', 'quantumdrive', 'gun', 'missile'];
const SWAP = ['powerplant', 'cooler', 'shield', 'radar', 'quantumdrive'];

let ship = D.ships.find((s) => s.k === st.ship) || D.ships.find((s) => s.k === 'cnou_nomad') || D.ships[0];

// What happens to each port: { to: name | '' (taken out) | null (as it is), c: the class put in }
function plan() {
  const out = [];
  const firstOf = {};
  ship.ports.forEach((p) => {
    let to = null, c = null;
    const keepOne = (p.k === 'powerplant' || p.k === 'cooler');
    if (keepOne && st.opt.one && firstOf[p.k]) to = '';
    else if (st.opt.bare && (p.k === 'gun' || p.k === 'missile' || p.k === 'shield')) to = '';
    else if (st.opt.stealth && SWAP.includes(p.k)) {
      const b = D.best[p.k + p.s];
      if (b && b.n !== p.n) { to = b.n; c = b.c; }
    }
    if (keepOne) firstOf[p.k] = true;
    out.push({ p, to, c });
  });
  return out.sort((a, b) => ORDER.indexOf(a.p.k) - ORDER.indexOf(b.p.k));
}

function render() {
  $('shipSearch').value = ship.n;
  $('stock').textContent = `${ship.n} - ${ship.r || 'ship'}${ship.cargo ? `, ${ship.cargo} SCU` : ''}. `
    + `Stock signature: EM ${num(ship.em)}, IR ${num(ship.ir)} (default parts, shields up).`;
  const t = $('parts');
  t.textContent = '';
  const head = document.createElement('tr');
  ['Part', 'Size', 'Stock', 'Stealth build'].forEach((h) => { const th = document.createElement('th'); th.textContent = h; head.appendChild(th); });
  t.appendChild(head);
  plan().forEach(({ p, to }) => {
    const tr = document.createElement('tr');
    if (to === '') tr.className = 'out'; else if (to) tr.className = 'swap';
    const cells = [LABEL[p.k], `S${p.s}`, p.n || '(empty)', to === '' ? 'taken out' : to || 'as it is'];
    cells.forEach((c) => { const td = document.createElement('td'); td.textContent = c; tr.appendChild(td); });
    t.appendChild(tr);
  });
  ['optStealth', 'optOne', 'optBare', 'optLow'].forEach((id) => { $(id).checked = !!st.opt[{ optStealth: 'stealth', optOne: 'one', optBare: 'bare', optLow: 'low' }[id]]; });
  document.title = `${ship.n} - Stealth loadout`;
}

// The ship list: type to search, pick from the list
const dl = $('shipList');
D.ships.forEach((s) => { const o = document.createElement('option'); o.value = s.n; dl.appendChild(o); });
$('shipSearch').addEventListener('change', (e) => {
  const v = e.target.value.trim().toLowerCase();
  const s = D.ships.find((x) => x.n.toLowerCase() === v) || D.ships.find((x) => x.n.toLowerCase().includes(v));
  if (s) { ship = s; st.ship = s.k; save(); }
  render();
});
$('shipSearch').addEventListener('focus', (e) => e.target.select());
[['optStealth', 'stealth'], ['optOne', 'one'], ['optBare', 'bare'], ['optLow', 'low']].forEach(([id, k]) => {
  $(id).addEventListener('change', (e) => { st.opt[k] = e.target.checked; save(); render(); });
});

$('openErkul').addEventListener('click', () => {
  const ov = {};
  plan().forEach(({ p, to, c }) => {
    if (to === '') ov[p.p] = { kind: 'empty' };
    else if (to && c) ov[p.p] = { kind: p.k, className: c };
  });
  const arg = encodeURIComponent(JSON.stringify({ ship: ship.k, ov, low: !!st.opt.low, branch: st.branch }));
  window.open(`https://erkul.games/calculator#hx-stealth=${arg}`, '_blank', 'noopener');
});
$('openSpv').addEventListener('click', () => {
  window.open(`https://www.spviewer.eu/performance?ship=${encodeURIComponent(ship.k)}#hx-build=${st.branch}`, '_blank', 'noopener');
});
// LIVE or PTU: which of their data Erkul and SPViewer open with
$('branch').value = st.branch;
$('branch').addEventListener('change', (e) => { st.branch = e.target.value; save(); });
$('dataVer').textContent = `game version ${D.v}`;
render();
