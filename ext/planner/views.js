// The view buttons over the ship: 3D (RSI's model) or Photo (the wiki's pictures), seen from the top, side, front,
// back or bottom; the look of the 3D ship (silver / gunmetal / hologram), module names, and turn the ship round
/* global HxViewer */
'use strict';
(() => {
  const KEY = 'hx-planner-view1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* first time */ }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* full */ } };
  const $ = (id) => document.getElementById(id);
  const sideBtns = [...document.querySelectorAll('.hx-views button[data-view]')];
  const has3d = !!window.HxViewer;
  // 3D: 'free' (the angle it starts from, turned by dragging) or one of the sides; Photo: one of the sides
  let photo = !!saved.photo || !has3d;
  let side3d = ['top', 'side', 'front', 'back', 'bottom'].includes(saved.side3d) ? saved.side3d : 'free';
  let sidePhoto = ['top', 'side', 'front', 'back', 'bottom'].includes(saved.sidePhoto) ? saved.sidePhoto : 'top';

  const lookBtn = $('look');
  const looks = has3d ? HxViewer.looks : []; // [id, name]
  const showLook = () => {
    if (!has3d) return;
    const i = looks.findIndex(([k]) => k === HxViewer.look);
    lookBtn.textContent = looks[i][1];
    lookBtn.title = `Look: ${looks[i][1]} - click for ${looks[(i + 1) % looks.length][1]}`;
  };

  // the buttons as they stand: which mode, which side, which sides the wiki has pictures of
  function refresh() {
    $('mode3d').classList.toggle('on', !photo);
    $('photoBtn').classList.toggle('on', photo);
    const sides = window.hxPhotoSides ? window.hxPhotoSides() : [];
    $('photoBtn').disabled = !sides.length;
    $('photoBtn').title = sides.length ? "The ship's pictures from the Star Citizen Wiki" : 'The Star Citizen Wiki has no pictures of this ship';
    sideBtns.forEach((b) => {
      const s = b.dataset.view;
      b.disabled = photo && !sides.includes(s);
      b.title = b.disabled ? 'The Star Citizen Wiki has no picture of this ship from here' : b.dataset.title;
      b.classList.toggle('on', photo ? s === sidePhoto : s === side3d);
    });
    lookBtn.hidden = photo;
  }
  sideBtns.forEach((b) => { b.dataset.title = b.title; });
  window.hxViewsRefresh = () => {
    // a ship without a picture from this side: the first side it has one from (or 3D)
    if (photo) {
      const sides = window.hxPhotoSides ? window.hxPhotoSides() : [];
      if (!sides.length && has3d) { setMode(false); return; }
      if (sides.length && !sides.includes(sidePhoto)) { sidePhoto = sides.includes('top') ? 'top' : sides[0]; window.hxPhoto(true, sidePhoto); return; }
    }
    refresh();
  };

  function setMode(on) {
    photo = on && !!(window.hxPhotoSides && window.hxPhotoSides().length) || !has3d;
    saved.photo = photo; keep();
    if (photo) window.hxPhoto(true, sidePhoto);
    else { window.hxPhoto(false); HxViewer.setView(side3d); }
    refresh();
  }
  $('mode3d').addEventListener('click', () => {
    if (!photo) { side3d = 'free'; saved.side3d = side3d; keep(); HxViewer.setView('free'); refresh(); return; } // (again: back to the starting angle)
    setMode(false);
  });
  $('photoBtn').addEventListener('click', () => setMode(true));
  sideBtns.forEach((b) => b.addEventListener('click', () => {
    const s = b.dataset.view;
    if (photo) { sidePhoto = s; saved.sidePhoto = s; keep(); window.hxPhoto(true, s); } else { side3d = s; saved.side3d = s; keep(); HxViewer.setView(s); }
    refresh();
  }));

  if (has3d) {
    HxViewer.setLook(saved.look || 'silver'); // silver unless chosen otherwise (closest to the ships' standard finish)
    showLook();
    lookBtn.addEventListener('click', () => {
      const i = looks.findIndex(([k]) => k === HxViewer.look);
      HxViewer.setLook(looks[(i + 1) % looks.length][0]);
      saved.look = HxViewer.look; keep(); showLook();
    });
    HxViewer.setView(side3d);
    // dragging the 3D ship turns it away from the side it was seen from
    $('stage').addEventListener('pointermove', (e) => { if (e.buttons && !photo && side3d !== 'free' && HxViewer.view === 'free') { side3d = 'free'; refresh(); } });
  } else lookBtn.hidden = true;
  $('flip').addEventListener('click', () => { if (has3d) HxViewer.flip(); if (photo) window.hxPhoto(true, sidePhoto); });

  // module names on the ship: off unless switched on
  const nb = $('names');
  const showNames = () => { nb.classList.toggle('on', has3d && HxViewer.names); nb.title = has3d && HxViewer.names ? 'Hide module names on the ship' : 'Show module names on the ship'; };
  if (has3d) HxViewer.setNames(!!saved.names);
  showNames();
  nb.addEventListener('click', () => { if (!has3d) return; HxViewer.setNames(!HxViewer.names); saved.names = HxViewer.names; keep(); showNames(); if (photo) window.hxPhoto(true, sidePhoto); });

  if (photo) window.hxPhoto(true, sidePhoto);
  refresh();
})();
