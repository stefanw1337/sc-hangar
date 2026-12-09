// Stealth loadout: any ship, its components swapped for the stealthiest of each size (STEALTH_DATA, made by
// tools/stealth.py from the game data), opened in Erkul's calculator (content/erkul.js puts it in) or in SPViewer.
'use strict';

const D = STEALTH_DATA;
const KEY = 'hx-stealth1';
let st = { ship: '', branch: 'LIVE', cargo: false, sort: 'em', opt: { stealth: true, one: true, bare: true, low: true } };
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
  ship.ports.filter((p) => p.k !== 'life').forEach((p) => {
    let to = null, c = null, m = p.m || 0;
    const keepOne = (p.k === 'powerplant' || p.k === 'cooler');
    // weapons and shields stay fitted, switched off (no pips) - ready to power up for a fight
    const off = st.opt.bare && (p.k === 'gun' || p.k === 'shield');
    if (keepOne && st.opt.one && firstOf[p.k]) to = '';
    else if (st.opt.stealth && SWAP.includes(p.k)) {
      const b = D.best[p.k + p.s];
      if (b && b.n !== p.n) { to = b.n; c = b.c; m = b.m; }
    }
    if (keepOne) firstOf[p.k] = true;
    out.push({ p, to, c, m, off });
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
  plan().forEach(({ p, to, off }) => {
    const tr = document.createElement('tr');
    if (to === '') tr.className = 'out'; else if (to) tr.className = 'swap';
    if (off) tr.classList.add('off');
    const cells = [LABEL[p.k], `S${p.s}`, p.n || '(empty)', (to === '' ? 'taken out' : to || 'as it is') + (off ? ' - off' : '')];
    cells.forEach((c) => { const td = document.createElement('td'); td.textContent = c; tr.appendChild(td); });
    t.appendChild(tr);
  });
  ['optStealth', 'optOne', 'optBare', 'optLow'].forEach((id) => { $(id).checked = !!st.opt[{ optStealth: 'stealth', optOne: 'one', optBare: 'bare', optLow: 'low' }[id]]; });
  document.title = `${ship.n} - Stealth loadout`;
  renderRank();
}

// The ships with the lowest EM in the stealth build (then the smallest cross-section); with cargo only, if ticked
function renderRank() {
  const t = $('rank');
  t.textContent = '';
  const head = document.createElement('tr');
  ['#', 'Ship', 'Cargo', 'Weapons', 'EM (est.)', 'Cross-section'].forEach((h) => { const th = document.createElement('th'); th.textContent = h; head.appendChild(th); });
  t.appendChild(head);
  const seen = new Set();
  const list = D.ships.filter((s) => s.se && (!st.cargo || s.cargo >= 1))
    .sort(st.sort === 'cs'
      ? (a, b) => (a.cs || 1e9) - (b.cs || 1e9) || a.se - b.se
      : (a, b) => Math.round(a.se / 100) - Math.round(b.se / 100) || (a.cs || 1e9) - (b.cs || 1e9))
    .filter((s) => { const id = `${s.n.replace(/ (Wikelo|Teach's|PYAM).*$/, '')}|${s.se}|${s.cs}`; if (seen.has(id)) return false; seen.add(id); return true; })
    .slice(0, 40);
  list.forEach((s, i) => {
    const tr = document.createElement('tr');
    if (s.k === ship.k) tr.className = 'on';
    [String(i + 1), s.n, s.cargo ? `${s.cargo} SCU` : '–', s.guns ? String(s.guns) : '–', num(s.se), s.cs ? num(s.cs) : '–'].forEach((c) => {
      const td = document.createElement('td'); td.textContent = c; tr.appendChild(td);
    });
    tr.addEventListener('click', () => { ship = s; st.ship = s.k; save(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    t.appendChild(tr);
  });
}
$('optCargo').checked = !!st.cargo;
$('rankSort').value = st.sort === 'cs' ? 'cs' : 'em';
$('rankSort').addEventListener('change', (e) => { st.sort = e.target.value; save(); renderRank(); });
$('optCargo').addEventListener('change', (e) => { st.cargo = e.target.checked; save(); renderRank(); });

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
  // Lowest power: each system on the fewest pips its part runs on (a radar may need 2), radar and life support
  // never off - Erkul is told the ports and their pips, in case it left one out
  const pips = {};
  plan().forEach(({ p, to, m, off }) => { if (off) pips[p.p] = 0; else if (to !== '' && m) pips[p.p] = m; });
  ship.ports.filter((p) => p.k === 'life' && p.m).forEach((p) => { pips[p.p] = p.m; });
  const keep = ship.ports.filter((p) => (p.k === 'radar' || p.k === 'life') && !(ov[p.p] && ov[p.p].kind === 'empty')).map((p) => p.p);
  const arg = encodeURIComponent(JSON.stringify({ ship: ship.k, ov, low: !!st.opt.low, off: !!st.opt.bare, pips, keep, branch: st.branch }));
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
