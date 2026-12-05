// The view buttons over the 3D ship: Top / Side / Front (drag to turn), hologram / silver / gunmetal, and turn the ship round
/* global HxViewer */
'use strict';
(() => {
  const KEY = 'hx-planner-view1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* first time */ }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* full */ } };
  if (!window.HxViewer) return;
  const btn = document.getElementById('look');
  const names = HxViewer.looks; // [id, name]: Hologram, Silver, Gunmetal
  const showLook = () => {
    const i = names.findIndex(([k]) => k === HxViewer.look);
    btn.textContent = names[i][1];
    btn.title = `Look: ${names[i][1]} - click for ${names[(i + 1) % names.length][1]}`;
  };
  HxViewer.setLook(saved.look || 'silver'); // silver unless chosen otherwise (closest to the ships' standard finish)
  showLook();
  document.querySelectorAll('.hx-views button[data-view]').forEach((b) => {
    b.addEventListener('click', () => { HxViewer.setView(b.dataset.view); saved.view = b.dataset.view; keep(); });
  });
  HxViewer.setView(['top', 'side', 'front'].includes(saved.view) ? saved.view : 'top');
  btn.addEventListener('click', () => {
    const i = names.findIndex(([k]) => k === HxViewer.look);
    HxViewer.setLook(names[(i + 1) % names.length][0]);
    saved.look = HxViewer.look; keep(); showLook();
  });
  document.getElementById('flip').addEventListener('click', () => { HxViewer.flip(); if (window.hxPhoto && photo) window.hxPhoto(true); });
  // Photo: the ship's picture from above instead of the 3D ship
  let photo = !!saved.photo;
  const pb = document.getElementById('photoBtn');
  const setPhoto = (on) => {
    photo = on; saved.photo = on; keep();
    pb.classList.toggle('on', on);
    if (on) document.querySelectorAll('.hx-views button[data-view]').forEach((b) => b.classList.remove('on'));
    if (window.hxPhoto) window.hxPhoto(on);
  };
  pb.addEventListener('click', () => setPhoto(true));
  document.querySelectorAll('.hx-views button[data-view]').forEach((b) => b.addEventListener('click', () => { if (photo) setPhoto(false); }));
  if (photo) setPhoto(true);
  // module names on the ship: off unless switched on
  const nb = document.getElementById('names');
  const showNames = () => { nb.classList.toggle('on', HxViewer.names); nb.title = HxViewer.names ? 'Hide module names on the ship' : 'Show module names on the ship'; };
  HxViewer.setNames(!!saved.names);
  showNames();
  nb.addEventListener('click', () => { HxViewer.setNames(!HxViewer.names); saved.names = HxViewer.names; keep(); showNames(); if (photo && window.hxPhoto) window.hxPhoto(true); });
})();
