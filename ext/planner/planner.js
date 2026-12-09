// Ship planner: the modular ships seen from above, their module slots, and what a layout costs.
// Prices: USD before VAT, as the pledge store sold them (Star Citizen Wiki). null = no known price.
'use strict';

// Pictures of the Endeavor's modules (RSI's renders, as the Star Citizen Wiki shows them)
const W = 'https://media.starcitizen.tools/';

// Pictures of the ships from above, in their standard paint (taken in the game; from the Star Citizen Wiki):
// box = where the ship is in the picture (left, top, right, bottom as fractions); flip = bow on the right;
// white = white background (made transparent, so it shows dark like the others)
const PHOTOS = {
  endeavor: { url: W + 'f/fd/IAE2951-day9-misc-endeavor-holo-top.jpg', box: [0.015, 0.2, 0.988, 0.711], flip: true },
  galaxy: { url: W + '7/7a/Galaxy_3D_Concept_-_Above.png', box: [0.025, 0.081, 0.956, 0.915] },
  retaliator: { url: W + 'e/ed/Retaliator_in_space_-_Above.jpg', box: [0.063, 0.033, 0.938, 0.963], iso: { f: [0.3125, 0.644], r: [0.5875, 0.478] } },
  apollo: { url: W + 'b/bf/Apollo_Triage_3D_model_-_Above.png', box: [0.165, 0.022, 0.838, 0.978], flip: true, white: true },
  'apollo-medivac': { url: W + 'f/f8/Apollo_Medivac_3D_model_-_Above.png', box: [0.165, 0.022, 0.838, 0.978], flip: true, white: true },
  // (marks: where the positions sit in this picture, when not where the 3D model has them)
  caterpillar: { url: W + '3/3a/Caterpillar_in_space_-_Above.jpg', box: [0.035, 0.156, 0.979, 0.767],
    marks: { c: [0.175, 0.12], b: [0.335, 0.12], a: [0.5, 0.12] }, iso: { c: [0.338, 0.604], b: [0.444, 0.524], a: [0.55, 0.444] } },
  redeemer: { url: W + 'e/ed/Redeemer_in_space_-_Above.jpg', box: [0.027, 0.119, 0.971, 0.885], iso: { m: [0.48, 0.54] } },
  carrack: { url: W + '7/73/Carrack_in_space_-_Above.jpg', box: [0.079, 0.052, 0.96, 0.944], iso: { c: [0.404, 0.658], b: [0.46, 0.611], a: [0.5175, 0.567] } },
  aurora2: { url: W + '0/06/Aurora_Mk_II_in_space_-_Above.jpg', box: [0.27, 0.018, 0.708, 0.982], iso: { r: [0.5875, 0.478] } },
  // (iso: where the positions sit in the picture at an angle from the front - fractions of the whole picture)
  '600i': { url: W + '6/63/600i_Explorer_in_space_-_Above.jpg', box: [0.025, 0.022, 0.988, 0.978], iso: { r: [0.6, 0.333] } },
};

// ----- The ships -----
// Each ship: its hull (drawn in a 1000 x 420 box, bow to the right), its slots, and its modules.
// A slot sits in a row ("rows": slots side by side along the ship); a module of size 2 takes two neighbouring slots.
const SHIPS = [
  {
    id: 'endeavor', name: 'MISC Endeavor', hull: 350, hullNote: 'bare hull',
    about: 'Three module positions along the spine, a pod on each side of each. Medical Bay and Supercollider take two positions.',
    draw: 'endeavor',
    model: '/media/8irwyka793wucr/source/MISC-Endeavor.ctm',
    marks: { a: [[0.64, -0.6, 0], [0.64, 0.6, 0]], b: [[0.525, -0.6, 0], [0.525, 0.6, 0]], c: [[0.41, -0.6, 0], [0.41, 0.6, 0]] },
    pods: true, length: 200, // draw the modules on the 3D ship (sized in metres: the Endeavor is 200 m)
    slots: [
      { id: 'a', label: 'Aft', x: 250 }, { id: 'b', label: 'Middle', x: 420 }, { id: 'c', label: 'Fore', x: 590 },
    ],
    pairs: true, // a slot = a pair of pods (port + starboard)
    modules: [
      { id: 'biodome', fit: { turn: 90, across: 76, along: 36 }, img: W + 'd/da/Endeavor_Module_-_Bio-dome.png', name: 'Bio-dome', price: 100, color: '#5fbf5a', max: 2, apart: true, info: 'Agriculture - a pair of big domes; two pairs at most, fore and aft (they crowd each other out side by side)' },
      { id: 'fuel', fit: { across: 60, along: 21, tilt: 12 }, img: W + 'f/fd/Endeavor_Module_-_Fuel.png', name: 'Fuel', price: 35, color: '#d9a13b', info: 'Extra fuel for long missions' },
      { id: 'research', fit: { turn: 90, across: 90, along: 21 }, img: W + 'f/f8/Endeavor_Module_-_Research.png', name: 'Research', price: 45, color: '#4fa3e0', info: 'Biology, microscopy, zero-g experiments' },
      { id: 'science', fit: { across: 90, along: 21 }, img: W + '0/03/Endeavor_Module_-_Science.png', name: 'Science', price: 45, color: '#7b8cf0', info: 'Data analysis, computers, data banks' },
      { id: 'landing', fit: { turn: -90, along: 34, back: 6, floor: 0.86, ducts: { side: 13, w: 5, h: 5, path: [[0, 34], [13, 52]], lift: 8 } }, img: W + '6/69/Endeavor_Module_-_Landing_Bay.png', name: 'Landing Bay', price: 75, color: '#9aa7b0', max: 1, info: 'Hangar underneath, room for Cutlass Reds' },
      { id: 'medical', fit: { turn: 180, across: 100, along: 44 }, img: W + '3/3c/Endeavor_Module_-_Medical_Bay.png', name: 'Medical Bay', price: 75, color: '#e2575f', max: 1, size: 2, info: 'Hospital with operating theatres - takes two positions' },
      { id: 'service', fit: { turn: 90, across: 80, along: 20 }, img: W + '2/20/Endeavor_Module_-_Service_Equipment_%26_Crew.png', name: 'Service', price: 25, color: '#a58d6c', info: 'Extra crew facilities' },
      { id: 'supercollider', fit: { turn: -90, across: 110, along: 44 }, img: W + 'b/bc/Endeavor_Module_-_Super-collider.png', name: 'Supercollider', price: 125, color: '#c05fd0', max: 1, size: 2, info: 'Overclocking labs - takes two positions' },
      { id: 'telescope', fit: { turn: 90, across: 30, along: 37, anchor: [0.5, 0.2, 0.75] }, img: W + '3/3d/Endeavor_Module_-_Telescope_Array.png', name: 'Telescope Array', price: 125, color: '#35d0c8', max: 1, info: 'Mobile stellar observatory' },
    ],
    presets: [
      { name: 'Discovery-class', price: 425, layout: { a: 'service', b: 'research', c: 'science' } },
      { name: 'Hope-class', price: 450, layout: { a: 'medical', b: 'medical', c: 'landing' } }, // as RSI's art shows it: the bay fore, behind the cab
      { name: 'Olympic-class', price: 500, layout: { a: 'biodome', c: 'biodome' } },
    ],
    note: 'Ready-made Endeavors (hull included): Discovery $425, Hope $450, Olympic $500. The Master Set ($900) has the hull and every module - more than fit at once.',
  },
  {
    id: 'galaxy', name: 'RSI Galaxy', hull: 400, draw: 'galaxy',
    model: 'https://media.robertsspaceindustries.com/3qfnc2a6ga02q/source.ctm',
    marks: { m: [0.5, 0, 0.6] },
    about: 'One module bay in the middle of the ship.',
    slots: [{ id: 'm', label: 'Middle', x: 430 }],
    modules: [
      { id: 'cargo', name: 'Cargo', price: 70, img: 'https://media.robertsspaceindustries.com/7dd6zhfjg5aq4/store_small.jpg', color: '#d9a13b', info: 'Cargo hold' },
      { id: 'medical', name: 'Med Bay', price: 90, img: 'https://media.robertsspaceindustries.com/ny2bnrp27gup5/store_small.jpg', color: '#e2575f', info: 'Medical bay' },
      { id: 'refinery', name: 'Refinery', price: 80, img: 'https://media.robertsspaceindustries.com/8tw6a9ymselh0/store_small.jpg', color: '#7b8cf0', info: 'Ore refining (not in the game yet)' },
    ],
  },
  {
    id: 'retaliator', name: 'Aegis Retaliator', hull: 175, draw: 'retaliator',
    model: '/media/h3h448c01rik3r/source/AEGIS-Retaliator.ctm',
    marks: { f: [0.3, 0, 0.2], r: [0.68, 0, 0.2] },
    about: 'A front and a rear module bay. The Dropship module only fits the front.',
    slots: [{ id: 'r', label: 'Rear', x: 300 }, { id: 'f', label: 'Front', x: 560 }],
    modules: [
      { id: 'cargo', name: 'Cargo', price: 30, color: '#d9a13b', info: 'Cargo with a lift - 38 SCU front, 36 SCU rear' },
      { id: 'ordnance', name: 'Torpedo Bay', prices: { f: 75, r: 25 }, color: '#e2575f', info: 'Torpedoes: 4 in the front bay, 2 in the rear (called Ordnance module in the game)' },
      { id: 'personnel', name: 'Living Space', price: null, color: '#a58d6c', info: 'Living quarters - front and rear versions (not in the game yet)' },
      { id: 'dropship', name: 'Dropship', price: null, color: '#4fa3e0', only: ['f'], info: 'Seats for twelve troopers - front bay only (not in the game yet)' },
    ],
    presets: [
      { name: 'Retaliator Bomber', price: 275, layout: { f: 'ordnance', r: 'ordnance' } },
    ],
    note: 'Ready-made: the Retaliator Bomber ($275) has both torpedo bays. Front torpedo bay $75, cargo modules $30 each; the rear torpedo bay ($25) is worked out from the Bomber price. Living Space and Dropship have no known price.',
  },
  {
    id: 'apollo', name: 'RSI Apollo', hull: 260, hullNote: 'hull', draw: 'apollo',
    // two variants that differ only in paint and price: picked like a paint
    variants: [
      { id: 'triage', name: 'Triage', hull: 260, model: '/media/mwpjvt8oedqexr/source/RSI-Apollo-Triage.ctm', photo: 'apollo' },
      { id: 'medivac', name: 'Medivac', hull: 290, model: '/media/w29tifhncoqi9r/source/RSI-Apollo-Medivac.ctm', photo: 'apollo-medivac' },
    ],
    model: '/media/mwpjvt8oedqexr/source/RSI-Apollo-Triage.ctm',
    marks: { l: [0.55, -0.7, 0], r: [0.55, 0.7, 0] },
    about: 'A left and a right medical module. Every Apollo comes with all of them (two of each tier) - swapping costs nothing. Triage and Medivac differ in paint.',
    slots: [{ id: 'l', label: 'Left', x: 420, side: 'port' }, { id: 'r', label: 'Right', x: 420, side: 'starboard' }],
    modules: [
      { id: 't1', name: 'Tier 1 Medbay', price: 0, color: '#e2575f', info: '1 Tier 1 bed' },
      { id: 't2', name: 'Tier 2 Medbay', price: 0, color: '#d9a13b', info: '2 Tier 2 beds' },
      { id: 't3', name: 'Tier 3 Medbay', price: 0, color: '#5fbf5a', info: '3 Tier 3 beds' },
    ],
  },
  {
    id: 'aurora2', name: 'RSI Aurora Mk II', hull: null, draw: 'aurora',
    model: 'https://media.robertsspaceindustries.com/btj5u1v7p3tw5/source.ctm',
    marks: { r: [0.8, 0, 0.4] },
    about: 'One rear module bay.',
    slots: [{ id: 'r', label: 'Rear', x: 300 }],
    modules: [
      { id: 'cargo', name: 'Cargo', price: 10, img: 'https://media.robertsspaceindustries.com/13atwtroj3vdw/store_small.jpg', color: '#d9a13b', info: 'Cargo module' },
      { id: 'combat', name: 'Combat', price: 10, img: 'https://media.robertsspaceindustries.com/4y694yez4fha3/store_small.jpg', color: '#e2575f', info: 'Combat module' },
    ],
  },
  {
    id: 'caterpillar', name: 'Drake Caterpillar', hull: 330, draw: 'retaliator',
    model: '/media/lcpg319apivogr/source/DRAKE-Caterpillar.ctm',
    about: 'Three modular cargo sections behind the command module (the two rear sections are fixed). Only cargo modules exist so far; others are planned.',
    slots: [{ id: 'c', label: 'Fore', x: 300 }, { id: 'b', label: 'Middle', x: 420 }, { id: 'a', label: 'Aft', x: 540 }],
    marks: { c: [0.175, 0.38, 0.75], b: [0.335, 0.38, 0.75], a: [0.5, 0.38, 0.75] },
    modules: [
      { id: 'cargo', name: 'Cargo', price: 0, color: '#d9a13b', info: 'Cargo section - comes with the ship (576 SCU in all)' },
    ],
  },
  {
    id: 'redeemer', name: 'Aegis Redeemer', hull: 330, draw: 'retaliator',
    model: 'https://media.robertsspaceindustries.com/bllb5imymjgi5/source.ctm',
    about: 'One interchangeable room module. Only the Crew Quarters exist so far.',
    slots: [{ id: 'm', label: 'Room module', x: 400 }],
    marks: { m: [0.5, 0, 0.4] },
    modules: [
      { id: 'crew', name: 'Crew Quarters', price: 0, color: '#a58d6c', info: 'Beds and living space for the crew - comes with the ship' },
    ],
  },
  {
    id: 'carrack', name: 'Anvil Carrack', hull: 600, draw: 'galaxy',
    model: 'https://media.robertsspaceindustries.com/5d19z1ni409r5/source.ctm',
    about: 'Three module bays in a row under the hull. They come with cargo modules (456 SCU in all); fuel pods can go there instead.',
    slots: [{ id: 'c', label: 'Fore', x: 300 }, { id: 'b', label: 'Middle', x: 420 }, { id: 'a', label: 'Aft', x: 540 }],
    marks: { c: [0.42, 0, -0.95], b: [0.49, 0, -0.95], a: [0.56, 0, -0.95] },
    modules: [
      { id: 'cargo', name: 'Cargo', price: 0, color: '#d9a13b', info: 'Cargo module - the Carrack comes with three (456 SCU in all)' },
      { id: 'fuel', name: 'Fuel pod', price: null, color: '#4fa3e0', info: 'Extra fuel instead of cargo' },
    ],
  },
  {
    id: '600i', name: 'Origin 600i', hull: 0, hullNote: 'priced with its module', draw: '600i',
    model: '/media/ohndkfqlx55tvr/source/ORIGIN_600i.ctm',
    models: { exploration: '/media/wg6k6v0r1ysqyr/source/ORIGIN_600i_EXPLORER.ctm' }, // the Explorer has its own model
    marks: { r: [0.8, 0, 0.35] },
    about: 'The rear section is a module: Touring or Exploration. Its price is the ship\'s price with that module.',
    slots: [{ id: 'r', label: 'Rear module', x: 280 }],
    modules: [
      { id: 'touring', name: 'Touring (600i Touring)', price: 435, color: '#d9a13b', info: 'Lounge and guest rooms' },
      { id: 'exploration', name: 'Exploration (600i Explorer)', price: 475, color: '#4fa3e0', info: 'Scanning stations and a rover garage' },
    ],
  },
];

// ----- State -----
const KEY = 'hx-ship-planner1';
let store = { builds: [], ship: 'endeavor' };
try { store = { ...store, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* first time */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* full */ } };
if (!store.paint) store.paint = {}; // ship id -> paint ('' standard; for the Apollo: its variant)
if (store.ship === 'apollo-medivac') { store.ship = 'apollo'; store.paint.apollo = 'medivac'; } // (once its own ship)
(store.builds || []).forEach((b) => { if (b.ship === 'apollo-medivac') { b.ship = 'apollo'; b.paint = 'medivac'; } });
let ship = SHIPS.find((s) => s.id === store.ship) || SHIPS[0];
const variant = () => ship.variants && (ship.variants.find((v) => v.id === store.paint[ship.id]) || ship.variants[0]);
const shipName = () => (variant() ? `${ship.name} ${variant().name}` : ship.name);
const hullPrice = () => (variant() ? variant().hull : ship.hull);
const photoId = () => (variant() && variant().photo) || ship.id;
let layout = {}; // slot id -> module id
let current = null; // id of the saved build being edited

const $ = (id) => document.getElementById(id);
const money = (v) => (v == null ? '–' : `$${v.toLocaleString('en-US', { minimumFractionDigits: 0 })}`);
const mod = (id) => ship.modules.find((m) => m.id === id);
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); if (parent) parent.appendChild(e); return e; };

// ----- Rules -----
function placed(lay = layout) { // each module once, with the slots it takes (a two-position module: both)
  const out = [];
  for (let i = 0; i < ship.slots.length; i += 1) {
    const s = ship.slots[i];
    const m = mod(lay[s.id]);
    if (!m) continue;
    const next = ship.slots[i + 1];
    if (m.size === 2 && next && lay[next.id] === m.id) { out.push({ m, slots: [s.id, next.id] }); i += 1; } else out.push({ m, slots: [s.id] });
  }
  return out;
}
// a module's price in a position (some cost differently front and rear)
function priceAt(m, slotId) { return m.prices ? (m.prices[slotId] ?? null) : m.price; }
function count(id) { return placed().filter((p) => p.m.id === id).length; }
function canPut(m, slotId) {
  if (m.only && !m.only.includes(slotId)) return 'not in this bay';
  const here = layout[slotId] === m.id;
  if (m.max && count(m.id) >= m.max && !here) return `max ${m.max} per ship`;
  if (m.size === 2) {
    const i = ship.slots.findIndex((s) => s.id === slotId);
    const next = ship.slots[i + 1], prev = ship.slots[i - 1];
    if (!next && !prev) return 'needs two positions';
  }
  if (m.apart) { // too big to sit side by side with another of its kind
    const i = ship.slots.findIndex((s) => s.id === slotId);
    if ([ship.slots[i - 1], ship.slots[i + 1]].some((n) => n && layout[n.id] === m.id)) return `not next to another ${m.name} - fore and aft only`;
  }
  return '';
}
function put(m, slotId) {
  clear(slotId);
  if (!m) return;
  if (m.size === 2) {
    const i = ship.slots.findIndex((s) => s.id === slotId);
    const other = ship.slots[i + 1] || ship.slots[i - 1];
    clear(other.id);
    layout[other.id] = m.id;
  }
  layout[slotId] = m.id;
}
function clear(slotId) { // a two-position module goes from both its positions
  const id = layout[slotId];
  if (!id) return;
  const m = mod(id);
  delete layout[slotId];
  if (m && m.size === 2) {
    const i = ship.slots.findIndex((s) => s.id === slotId);
    [ship.slots[i - 1], ship.slots[i + 1]].forEach((s) => { if (s && layout[s.id] === id) delete layout[s.id]; });
  }
}

// ----- The simple drawing (when RSI's model can't be shown): from above, bow to the left -----
function drawHull(svg) {
  const g = el('g', { transform: 'translate(1000 0) scale(-1 1)' }, svg); // drawn bow-right, mirrored
  const d = {
    endeavor: 'M120 200 L200 182 L760 182 L850 170 L930 200 L850 230 L760 218 L200 218 Z',
    galaxy: 'M150 200 L230 140 L700 140 L880 175 L930 200 L880 225 L700 260 L230 260 Z',
    retaliator: 'M140 200 L210 150 L700 150 L860 185 L920 200 L860 215 L700 250 L210 250 Z',
    apollo: 'M170 200 L240 150 L640 150 L840 180 L900 200 L840 220 L640 250 L240 250 Z',
    aurora: 'M260 200 L330 165 L620 165 L760 190 L800 200 L760 210 L620 235 L330 235 Z',
    '600i': 'M150 200 L220 130 L640 125 L860 175 L920 200 L860 225 L640 275 L220 270 Z',
  }[ship.draw];
  el('path', { d, class: 'hull' }, g);
  el('path', { d: 'M200 200 L880 200', class: 'hull-detail' }, g);
  if (ship.draw === 'endeavor') {
    // the spine's struts out to the pods, the command module at the bow, engines aft
    ship.slots.forEach((s) => { el('line', { x1: s.x + 55, y1: 182, x2: s.x + 55, y2: 120, class: 'hull-detail' }, g); el('line', { x1: s.x + 55, y1: 218, x2: s.x + 55, y2: 280, class: 'hull-detail' }, g); });
    el('rect', { x: 780, y: 165, width: 90, height: 70, rx: 10, class: 'hull' }, g);
    el('rect', { x: 95, y: 175, width: 40, height: 50, rx: 6, class: 'hull' }, g);
  }
  // engines aft (left)
  const ax = { endeavor: 100, galaxy: 135, retaliator: 125, apollo: 155, aurora: 245, '600i': 135 }[ship.draw];
  [-1, 1].forEach((k) => el('rect', { x: ax, y: 200 + k * 22 - 9, width: 26, height: 18, rx: 4, class: 'hull' }, g));
  const lbl = (t, x, y) => { const e = el('text', { x, y, class: 'label' }, svg); e.textContent = t; };
  lbl('◀ Bow', 30, 400); lbl('Aft ▶', 900, 400);
}

function drawSlots(svg) {
  const boxes = [];
  ship.slots.forEach((s) => {
    const pods = ship.pairs ? [{ y: 40 }, { y: 280 }] : s.side === 'port' ? [{ y: 60 }] : s.side === 'starboard' ? [{ y: 250 }] : [{ y: 155 }];
    const h = ship.pairs ? 100 : s.side ? 110 : 90;
    const w = ship.pairs ? 110 : 200;
    const sx = 1000 - s.x - w; // bow on the left
    const g = el('g', { class: 'slot' + (layout[s.id] ? ' filled' : ''), 'data-slot': s.id, tabindex: 0, role: 'button', 'aria-label': `${s.label} position` }, svg);
    pods.forEach((p) => {
      const m = mod(layout[s.id]);
      el('rect', { class: 'pod', x: sx, y: p.y, width: w, height: h, rx: 8, style: m ? `fill:${m.color}33;stroke:${m.color}` : '' }, g);
    });
    const mid = ship.pairs ? 40 + 100 / 2 : pods[0].y + h / 2;
    const m = mod(layout[s.id]);
    const t = el('text', { x: sx + w / 2, y: mid + (m ? -2 : 9) }, g);
    t.textContent = m ? m.name : '+';
    if (!m) t.setAttribute('class', 'plus');
    const sm = el('text', { x: sx + w / 2, y: m ? mid + 18 : mid + 30, class: 'small' }, g);
    sm.textContent = m ? (priceAt(m, s.id) == null ? '' : money(priceAt(m, s.id))) : s.label;
    if (ship.pairs) { // the same module on the starboard pod
      const t2 = el('text', { x: sx + w / 2, y: 280 + 50 + (m ? -2 : 9), class: m ? '' : 'plus' }, g); t2.textContent = m ? m.name : '+';
      const sm2 = el('text', { x: sx + w / 2, y: 280 + 50 + (m ? 18 : 30), class: 'small' }, g); sm2.textContent = m ? (priceAt(m, s.id) == null ? '' : money(priceAt(m, s.id))) : s.label;
    }
    g.addEventListener('click', () => openPicker(s, g));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(s, g); } });
    boxes.push(g);
  });
}

// ----- The module list for a slot -----
function openPicker(slot, anchor) {
  const p = $('picker');
  document.querySelectorAll('.slot.open').forEach((x) => x.classList.remove('open'));
  const g = document.querySelector(`.slot[data-slot="${slot.id}"]`);
  if (g) g.classList.add('open');
  if (anchor && anchor !== g) anchor.classList.add('open');
  p.textContent = '';
  const h = document.createElement('h3'); h.textContent = `${slot.label} position`; p.appendChild(h);
  const add = (m) => {
    const b = document.createElement('button'); b.type = 'button';
    const why = m ? canPut(m, slot.id) : '';
    b.disabled = !!why;
    const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = m ? m.color : 'transparent'; sw.style.border = m ? '' : '1px dashed #5a7484';
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = m ? m.name : 'Empty';
    const sm = document.createElement('small'); sm.textContent = why || (m ? m.info || '' : 'No module here'); nm.appendChild(sm);
    const pr = document.createElement('span'); pr.className = 'pr'; const pv = m && priceAt(m, slot.id);
    pr.textContent = m ? (pv == null ? 'price ?' : pv === 0 ? 'included' : money(pv)) : '';
    if (m && m.img) { // RSI's picture of the module
      const im = document.createElement('img'); im.className = 'thumb'; im.src = m.img; im.alt = ''; im.loading = 'lazy';
      im.addEventListener('error', () => im.remove());
      b.append(im, nm, pr);
    } else b.append(sw, nm, pr);
    b.addEventListener('click', () => { put(m, slot.id); closePicker(); render(); });
    p.appendChild(b);
  };
  add(null);
  ship.modules.forEach(add);
  p.hidden = false;
  const box = document.querySelector('.ship').getBoundingClientRect();
  const r = (anchor || g).getBoundingClientRect();
  p.style.left = `${Math.max(8, Math.min(box.width - 348, r.left - box.left + r.width / 2 - 170))}px`;
  p.style.top = `${Math.min(r.bottom - box.top + 6, box.height - 40)}px`;
}
function closePicker() { $('picker').hidden = true; document.querySelectorAll('.slot.open, .mark.open, #slotbar .open').forEach((x) => x.classList.remove('open')); }
document.addEventListener('click', (e) => { if (!e.target.closest('#picker, .slot, .mark, #slotbar button, .hx-view-canvas')) closePicker(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePicker(); });

// ----- Prices -----
function total(lay = layout, paint) {
  const parts = placed(lay);
  const v = paint != null && ship.variants && ship.variants.find((x) => x.id === paint);
  const hull = v ? v.hull : hullPrice();
  let sum = hull || 0, unknown = hull == null;
  parts.forEach((p) => { const v = priceAt(p.m, p.slots[0]); if (v == null) unknown = true; else sum += v; });
  return { sum, unknown, parts };
}
function renderPrices() {
  const t = $('prices'); t.textContent = '';
  const row = (name, price, color, cls) => {
    const tr = document.createElement('tr'); if (cls) tr.className = cls;
    const a = document.createElement('td');
    if (color) { const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = color; a.appendChild(sw); }
    a.appendChild(document.createTextNode(name));
    const b = document.createElement('td'); b.textContent = price;
    tr.append(a, b); t.appendChild(tr);
  };
  row(`${shipName()} - ${ship.hullNote || 'hull'}`, hullPrice() === 0 && ship.id === '600i' ? '' : money(hullPrice()));
  const { sum, unknown, parts } = total();
  if (!parts.length) row('No modules yet - click a position on the ship', '', null, 'empty');
  parts.forEach((p) => {
    const v = priceAt(p.m, p.slots[0]);
    const where = p.m.prices ? ` (${(ship.slots.find((x) => x.id === p.slots[0]) || {}).label || ''})` : '';
    row(p.m.name + where + (p.slots.length > 1 ? ' (2 positions)' : ''), v === 0 ? 'included' : money(v), p.m.color);
  });
  row('Total', unknown && !sum ? '–' : money(sum) + (unknown ? ' + ?' : ''), null, 'total');
  // a ready-made set with the same modules: what it cost, and what that saves
  const deal = $('deal'); deal.textContent = '';
  const ids = (list) => list.map((p) => p.m.id).sort().join(',');
  (ship.presets || []).forEach((ps) => {
    if (!parts.length || ids(placed(ps.layout)) !== ids(parts)) return;
    deal.textContent = `This is the ${ps.name}: ${money(ps.price)} as a ready-made ship, ${money(sum)} hull and modules one by one`
      + (sum > ps.price ? ` - the ready-made one saves ${money(sum - ps.price)}.` : '.');
  });
  if (!deal.textContent && ship.note) { deal.textContent = ship.note; deal.style.color = '#8fa6b3'; } else deal.style.color = '';
}

// ----- Ships, presets, saved builds -----
function renderTabs() {
  let tabs = document.getElementById('tabs');
  if (!tabs) {
    tabs = document.createElement('nav'); tabs.id = 'tabs';
    document.querySelector('header').appendChild(tabs);
  }
  tabs.textContent = '';
  SHIPS.forEach((s) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = s.name;
    if (s.id === ship.id) b.className = 'on';
    b.addEventListener('click', () => { if (s.id === ship.id) return; ship = s; store.ship = s.id; save(); layout = {}; current = null; $('name').value = ''; render(); });
    tabs.appendChild(b);
  });
  // the other page: any ship with stealth parts, opened in Erkul's calculator
  const a = document.createElement('a'); a.className = 'tab stealth'; a.href = 'stealth.html'; a.textContent = 'Stealth loadout';
  a.title = 'Any ship with the stealthiest parts, opened in Erkul\'s calculator';
  tabs.appendChild(a);
}
function renderPresets() {
  const p = $('presets'); p.textContent = '';
  const list = ship.presets || [];
  p.parentElement.hidden = !list.length;
  list.forEach((ps) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = `${ps.name} (${money(ps.price)})`;
    b.addEventListener('click', () => { layout = { ...ps.layout }; if (!$('name').value) $('name').value = `${ship.name.split(' ').pop()} ${ps.name}`; render(); });
    p.appendChild(b);
  });
}
function renderBuilds() {
  const ul = $('builds'); ul.textContent = '';
  const mine = store.builds.filter((b) => b.ship === ship.id);
  if (!mine.length) { const li = document.createElement('li'); li.className = 'none'; li.textContent = `None saved for the ${ship.name} yet - name your layout above and Save.`; ul.appendChild(li); return; }
  mine.forEach((b) => {
    const li = document.createElement('li'); if (b.id === current) li.className = 'current';
    const n = document.createElement('span'); n.className = 'bn'; n.textContent = b.name;
    const t = total(b.layout, b.paint);
    const sm = document.createElement('small'); sm.textContent = t.parts.map((p) => p.m.name).join(', ') || 'no modules'; n.appendChild(sm);
    n.addEventListener('click', () => { layout = { ...b.layout }; current = b.id; $('name').value = b.name; if (ship.variants && b.paint) { store.paint[ship.id] = b.paint; save(); } render(); });
    const pr = document.createElement('span'); pr.className = 'bp'; pr.textContent = money(t.sum) + (t.unknown ? '+' : '');
    const del = document.createElement('button'); del.type = 'button'; del.textContent = '✕'; del.title = 'Delete this layout';
    del.addEventListener('click', () => { store.builds = store.builds.filter((x) => x.id !== b.id); if (current === b.id) current = null; save(); render(); });
    li.append(n, pr, del); ul.appendChild(li);
  });
}
$('save').addEventListener('click', () => {
  const name = $('name').value.trim() || `${shipName().split(' ').pop()} ${store.builds.filter((b) => b.ship === ship.id).length + 1}`;
  const b = store.builds.find((x) => x.id === current);
  const paint = ship.variants ? variant().id : undefined; // (the Apollo: Triage or Medivac, which differ in price)
  if (b) { b.name = name; b.layout = { ...layout }; b.paint = paint; } else { current = `b${Date.now()}`; store.builds.push({ id: current, ship: ship.id, name, layout: { ...layout }, paint }); }
  $('name').value = name; save(); render();
});
$('new').addEventListener('click', () => { layout = {}; current = null; $('name').value = ''; render(); });

// ----- The slots as a row of buttons under the ship (they also work when the 3D spots are off) -----
function renderSlotbar() {
  const bar = $('slotbar'); bar.textContent = '';
  // in the order they sit on the ship as drawn: bow (left) first
  const along = (s) => { const w = ship.marks && ship.marks[s.id]; const p = w && (Array.isArray(w[0]) ? w[0] : w); return p ? p[0] : 0.5; };
  [...ship.slots].sort((x, y) => along(x) - along(y)).forEach((s) => {
    const m = mod(layout[s.id]);
    const b = document.createElement('button'); b.type = 'button'; b.dataset.slot = s.id;
    if (m) { b.className = 'filled'; b.style.setProperty('--c', m.color); }
    const a = document.createElement('small'); a.textContent = s.label;
    const t = document.createElement('b'); t.textContent = m ? m.name : '+ add module';
    b.append(a, t);
    b.addEventListener('click', (e) => { e.stopPropagation(); openPicker(s, b); });
    bar.appendChild(b);
  });
  // empty every position at once
  const clr = document.createElement('button'); clr.type = 'button'; clr.className = 'clear';
  clr.textContent = 'Remove all modules';
  clr.disabled = !Object.keys(layout).length;
  clr.addEventListener('click', (e) => { e.stopPropagation(); layout = {}; render(); });
  bar.appendChild(clr);
}

// Modules that run into each other on the 3D ship (the viewer checks): red, and a warning
function showClash(pairs) {
  const box = $('clash');
  box.textContent = '';
  document.querySelectorAll('#slotbar button.clash').forEach((b) => b.classList.remove('clash'));
  if (!pairs.length) { box.hidden = true; return; }
  const names = pairs.map(([a, b]) => `${mod(layout[a.id]).name} (${a.label}) and ${mod(layout[b.id]).name} (${b.label})`);
  box.textContent = `These run into each other on the ship, so they probably don't fit together: ${names.join('; ')}. `
    + '(The module sizes are estimates.)';
  box.hidden = false;
  const ids = new Set(pairs.flat().map((x) => x.id));
  document.querySelectorAll('#slotbar button[data-slot]').forEach((b) => b.classList.toggle('clash', ids.has(b.dataset.slot)));
}

// ----- The photo view: the ship's picture from above, the positions on it where they are on the 3D ship -----
const FLIP_KEY = 'hx-planner-flip1';
function flipped() { try { return !!JSON.parse(localStorage.getItem(FLIP_KEY) || '{}')[ship.id]; } catch { return false; } }
let photoView = false;
let photoSide = 'top'; // angle, top, bottom, front, back, side
const SIDE_FILE = { angle: 'isometric', top: 'above', bottom: 'below', front: 'front', back: 'rear', side: 'port' };
// the paints the wiki has pictures of this ship in ('' = standard); for a ship with variants: those
function paints() {
  if (ship.variants) return ship.variants.map((v) => [v.id, v.name]);
  const set = PHOTO_SETS[photoId()];
  return set ? Object.keys(set).map((k) => [k, k ? k.replace(/_/g, ' ').replace(/^BIS ?(\d+)/, 'Best in Show $1').replace(/^FF$/, 'Fortuna Frost') : 'Standard']) : [];
}
const paintOf = () => (ship.variants ? '' : (store.paint[ship.id] in (PHOTO_SETS[photoId()] || {}) ? store.paint[ship.id] : ''));
// the picture of this side (null: the wiki has none)
function photoUrl(side) {
  const set = PHOTO_SETS[photoId()];
  const one = set && (set[paintOf()] || {})[SIDE_FILE[side]];
  if (one) return W + one;
  if (side === 'top' && PHOTOS[photoId()] && !paintOf()) return PHOTOS[photoId()].url;
  return null;
}
window.hxPhotoSides = () => Object.keys(SIDE_FILE).filter((sd) => !!photoUrl(sd));
function renderPhoto() {
  const box = $('photo');
  const ph = PHOTOS[photoId()] || {};
  box.textContent = '';
  const url = photoUrl(photoSide);
  if (!url) return false;
  const top = photoSide === 'top' && !!ph.box; // the positions are shown on the picture from above
  const iso = photoSide === 'angle' && ph.iso; // ... and at an angle, where they are placed by hand
  const img = document.createElement('img');
  img.alt = `${shipName()} - ${photoSide}`;
  img.src = url;
  img.className = 'hx-photo-img' + (ph.white ? ' white' : '');
  const bowRight = top && !!ph.flip !== flipped();
  if (bowRight) img.style.transform = 'scaleX(-1)'; // bow to the left, as everywhere in the planner
  const marks = document.createElement('div');
  marks.className = 'hx-marks';
  const credit = document.createElement('small');
  credit.className = 'hx-photo-credit';
  credit.textContent = 'Picture: Star Citizen Wiki';
  // (the wiki's pictures are large: say it is coming until it is here)
  const wait = document.createElement('div');
  wait.className = 'hx-photo-wait';
  wait.textContent = 'Loading the picture from the Star Citizen Wiki…';
  img.addEventListener('load', () => wait.remove());
  img.addEventListener('error', () => { wait.textContent = 'The picture could not be loaded from the Star Citizen Wiki.'; });
  box.append(img, marks, credit, wait);
  if (img.complete && img.naturalWidth) wait.remove();
  const place = () => {
    const bw = box.clientWidth, bh = box.clientHeight;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !bw || !(top || iso)) return;
    const k = Math.min(bw / iw, bh / ih);
    const dw = iw * k, dh = ih * k, ox = (bw - dw) / 2, oy = (bh - dh) / 2;
    let [x0, y0, x1, y1] = ph.box;
    if (bowRight) [x0, x1] = [1 - x1, 1 - x0];
    marks.textContent = '';
    const names = window.HxViewer ? HxViewer.names : false;
    ship.slots.forEach((s, si) => {
      const m = mod(layout[s.id]);
      if (m && m.size === 2 && ship.slots[si - 1] && layout[ship.slots[si - 1].id] === m.id) return;
      const markOf = (id) => (iso ? iso[id] : (ph.marks && ph.marks[id]) || (ship.marks && ship.marks[id]));
      const w = markOf(s.id);
      if (!w) return;
      let list = Array.isArray(w[0]) ? w : [w];
      if (m && m.size === 2) { const n = ship.slots[si + 1]; const w2 = n && layout[n.id] === m.id && markOf(n.id); if (w2) { const l2 = Array.isArray(w2[0]) ? w2 : [w2]; list = list.map((p, i) => p.map((v, j) => (v + (l2[i] || p)[j]) / 2)); } }
      list.forEach(([u, v]) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'mark' + (m ? ' filled' : '') + (m && !names ? ' dot' : '');
        if (m) el.style.setProperty('--c', m.color);
        const b = document.createElement('b'); b.textContent = m ? (names ? m.name : '') : '+'; el.appendChild(b);
        el.title = `${s.label} position${m ? `: ${m.name}` : ''} - click to choose`;
        const x = iso ? ox + dw * u : ox + dw * (x0 + u * (x1 - x0));
        const y = iso ? oy + dh * v : oy + dh * ((y0 + y1) / 2 + v * (y1 - y0) / 2);
        el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%)`;
        el.addEventListener('click', (e) => { e.stopPropagation(); openPicker(s, el); });
        marks.appendChild(el);
      });
    });
  };
  img.addEventListener('load', place);
  if (img.complete) place();
  if (!renderPhoto.ro && typeof ResizeObserver === 'function') { renderPhoto.ro = new ResizeObserver(() => renderPhoto.place && renderPhoto.place()); renderPhoto.ro.observe(box); }
  renderPhoto.place = place;
  return true;
}
window.hxPhoto = (on, side) => { photoView = on; if (side) photoSide = side; render(); }; // the 3D / Photo buttons and the sides

// The model to show: the 600i Explorer has its own
function modelOf() {
  if (variant() && variant().model) return variant().model;
  const picked = Object.values(layout).find((id) => ship.models && ship.models[id]);
  return picked ? ship.models[picked] : ship.model;
}
// The paint menu: the Apollo's variants (3D and Photo), else the paints the wiki has pictures of (Photo)
function renderPaints() {
  const sel = $('paint');
  const list = paints();
  sel.hidden = list.length < 2 || (!ship.variants && !photoView);
  sel.textContent = '';
  list.forEach(([id, name]) => { const o = document.createElement('option'); o.value = id; o.textContent = name; sel.appendChild(o); });
  sel.value = ship.variants ? variant().id : paintOf();
}
$('paint').addEventListener('change', (e) => { store.paint[ship.id] = e.target.value; save(); render(); });
let viewerOk = null;
function render() {
  closePicker();
  const svg = $('ship'); svg.textContent = '';
  drawHull(svg); drawSlots(svg);
  renderSlotbar();
  if (viewerOk === null) viewerOk = !!(window.HxViewer && window.THREE && HxViewer.init($('stage')));
  const hasPhoto = renderPhoto();
  const showPhoto = (ok3d) => { // the picture when asked for, or when there's no 3D ship (else the drawing)
    const p = hasPhoto && (photoView || !ok3d);
    $('photo').hidden = !p;
    // (the picture in place of 3D: say why, so it can be told apart from the Photo view)
    let why = $('photo').querySelector('.hx-photo-why');
    if (p && !ok3d && !photoView) {
      if (!why) { why = document.createElement('small'); why.className = 'hx-photo-why'; $('photo').appendChild(why); }
      const pr = window.HxViewer ? HxViewer.problem : '';
      why.textContent = `3D could not be shown${pr ? `: ${pr}` : ''} - the picture instead`;
    } else if (why) why.remove();
    $('stage').hidden = p || !ok3d;
    svg.hidden = p || ok3d;
  };
  renderPaints();
  if (viewerOk && photoView && hasPhoto) showPhoto(true);
  else if (viewerOk) {
    const shownFor = ship.id;
    $('stage').classList.add('loading');
    HxViewer.show({ ship, layout, model: modelOf(), modOf: mod, onSlot: (s, el) => openPicker(s, el), onClash: showClash }).then((ok) => {
      if (shownFor !== ship.id) return;
      $('stage').classList.remove('loading');
      if (!photoView || !hasPhoto) showPhoto(ok); // (Photo, but no picture of this ship: the 3D ship)
    });
  } else showPhoto(false);
  document.querySelector('.sub').textContent = ship.about;
  renderTabs(); renderPresets(); renderPrices(); renderBuilds();
  document.title = `${shipName()} - Ship planner`;
  if (window.hxViewsRefresh) window.hxViewsRefresh();
}
render();
