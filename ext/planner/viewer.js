// The ship itself in the planner: RSI's own holoviewer model of it (the .ctm file RSI's ship pages show), drawn with
// three.js, seen from above, from the side, from the front or turned freely - bow to the left. The module positions sit
// on the ship as buttons. If the model can't be loaded, the planner keeps its simple drawing instead.
/* global THREE */
'use strict';

window.HxViewer = !window.THREE ? null : (() => {
  const RSI = 'https://robertsspaceindustries.com';
  const CACHE = 'hx-ship-models1';
  const FLIP_KEY = 'hx-planner-flip1'; // ships whose bow you turned round with ⇄ (if a model points the other way)
  let flips = {};
  try { flips = JSON.parse(localStorage.getItem(FLIP_KEY) || '{}'); } catch { /* none */ }

  let box, canvas, marksEl, statusEl, renderer, scene, camera, root, mesh, holoMat;
  let size = new THREE.Vector3(1, 1, 1);
  let radius = 1;
  let view = 'top';
  const LOOKS = { silver: { name: 'Silver' }, gunmetal: { name: 'Gunmetal' }, hologram: { name: 'Hologram' } };
  let look = 'silver';
  let names = false; // module names on the ship (off: coloured dots)
  const orbit = { theta: -2.3, phi: 1.05, dist: 3 };
  let current = null; // { ship, layout, onSlot, modOf }
  let marks = []; // { slot, el, pos: Vector3, pair }
  let worker = null;
  let jobs = 0;
  const pending = new Map();
  const geoms = new Map(); // url -> BufferGeometry (this visit)

  // ----- Setup -----
  function init(container) {
    box = container;
    canvas = document.createElement('canvas');
    canvas.className = 'hx-view-canvas';
    marksEl = document.createElement('div');
    marksEl.className = 'hx-marks';
    statusEl = document.createElement('div');
    statusEl.className = 'hx-view-status';
    box.append(canvas, marksEl, statusEl);
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch (e) {
      status('3D is not available in this browser - showing the drawing instead.');
      problem = 'WebGL is not available (' + String((e && e.message) || e) + ')';
      return false;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(28, 2, 0.1, 100000);
    scene.add(new THREE.HemisphereLight(0xcfe9ff, 0x1a2630, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-1, 2, -1.5);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x7fd8ff, 0.6);
    fill.position.set(1, -0.5, 1.5);
    scene.add(fill);
    root = new THREE.Group();
    scene.add(root);
    holoMat = new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color(0x25e4ff) } },
      vertexShader: `varying vec3 vN; varying vec3 vV;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 tint; varying vec3 vN; varying vec3 vV;
        void main() { float rim = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = 0.06 + pow(rim, 2.2) * 0.75;
          gl_FragColor = vec4(mix(tint * 0.55, vec3(0.85, 1.0, 1.0), pow(rim, 3.0)), a); }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    // Metal hulls: RSI's models are shape only (no textures), so the look comes from metal that reflects a lit room
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    scene.environment = studio();
    // silver: polished, mid-dark metal that mirrors the studio; gunmetal: darker still
    LOOKS.silver.mat = new THREE.MeshStandardMaterial({ color: 0x7c868f, metalness: 0.95, roughness: 0.22, envMapIntensity: 1.35, side: THREE.DoubleSide });
    LOOKS.gunmetal.mat = new THREE.MeshStandardMaterial({ color: 0x3b4249, metalness: 0.92, roughness: 0.3, envMapIntensity: 1.3, side: THREE.DoubleSide });
    LOOKS.hologram.mat = holoMat;
    new ResizeObserver(resize).observe(box);
    controls();
    resize();
    loop();
    return true;
  }

  function status(text) { if (statusEl) { statusEl.textContent = text || ''; statusEl.hidden = !text; } }

  function resize() {
    if (!renderer) return;
    const w = box.clientWidth || 800;
    const h = box.clientHeight || 420;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    place();
  }

  // ----- Loading RSI's model -----
  function urlOf(path) { return /^https?:/.test(path) ? path : RSI + path; }

  async function bytes(url, onPct) {
    let cache = null;
    try { cache = await caches.open(CACHE); } catch { /* no Cache API here */ }
    if (cache) {
      const hit = await cache.match(url);
      if (hit) return hit.arrayBuffer();
    }
    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) throw new Error(`RSI answered ${res.status}`);
    const total = Number(res.headers.get('content-length')) || 0;
    let buf;
    if (res.body && total) {
      const reader = res.body.getReader();
      const parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        onPct(Math.round((got / total) * 100));
      }
      const all = new Uint8Array(got);
      let at = 0;
      parts.forEach((p) => { all.set(p, at); at += p.length; });
      buf = all.buffer;
    } else buf = await res.arrayBuffer();
    if (cache) { try { await cache.put(url, new Response(buf.slice(0))); } catch { /* full */ } }
    return buf;
  }

  function decode(buffer) {
    if (!worker) {
      worker = new Worker('ctm-worker.js');
      worker.onmessage = ({ data }) => {
        const p = pending.get(data.id);
        if (!p) return;
        pending.delete(data.id);
        if (data.error) p.reject(new Error(data.error)); else p.resolve(data);
      };
    }
    jobs += 1;
    const id = jobs;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, buffer }, [buffer]);
    });
  }

  async function geometry(path) {
    const url = urlOf(path);
    if (geoms.has(url)) return geoms.get(url);
    status('Loading the ship from RSI…');
    const buf = await bytes(url, (p) => status(`Loading the ship from RSI… ${p}%`));
    status('Unpacking the model…');
    const d = await decode(buf);
    const g = new THREE.BufferGeometry();
    g.setIndex(new THREE.BufferAttribute(d.indices, 1));
    g.setAttribute('position', new THREE.BufferAttribute(d.vertices, 3));
    if (d.normals) g.setAttribute('normal', new THREE.BufferAttribute(d.normals, 3)); else g.computeVertexNormals();
    g.computeBoundingBox();
    geoms.set(url, g);
    return g;
  }

  // ----- Showing a ship -----
  // RSI's models: up is +Y, the bow points to -Z, starboard is +X (that is how RSI's own viewer turns them)
  let shownUrl = null;
  let problem = ''; // why the last ship could not be shown in 3D
  let token = 0;
  async function show(opts) {
    current = opts;
    const path = opts.model;
    if (!renderer || !path) { clear(); return false; }
    if (urlOf(path) === shownUrl && mesh) { orient(); buildMarks(); return true; }
    const my = ++token;
    try {
      const g = await geometry(path);
      if (my !== token) return false;
      if (mesh) root.remove(mesh);
      mesh = new THREE.Mesh(g, LOOKS[look].mat || holoMat);
      // the ship's middle and size from where nearly all of it is (a few far-off loose bits in some of RSI's models
      // would otherwise push the ship to one side and shrink it in the picture)
      const box = shipBox(g);
      const c = new THREE.Vector3();
      box.getCenter(c);
      mesh.position.copy(c).multiplyScalar(-1);
      box.getSize(size);
      radius = size.length() / 2;
      root.add(mesh);
      shownUrl = urlOf(path);
      status('');
      orient();
      buildMarks(); // pods first, so the view fits them too
      setView(view);
      return true;
    } catch (e) {
      if (my !== token) return false;
      console.warn('[hx-planner] model not loaded', path, e);
      problem = String((e && (e.message || e)) || 'unknown');
      status('');
      clear();
      return false;
    }
  }
  function shipBox(g) {
    const pos = g.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 20000));
    const ax = [[], [], []];
    for (let i = 0; i < pos.count; i += step) { ax[0].push(pos.getX(i)); ax[1].push(pos.getY(i)); ax[2].push(pos.getZ(i)); }
    const lo = [], hi = [];
    ax.forEach((a, k) => { a.sort((x, y) => x - y); lo[k] = a[Math.floor(a.length * 0.002)]; hi[k] = a[Math.ceil(a.length * 0.998) - 1]; });
    // keep the full outline unless it is far bigger than where the ship is (then it holds loose far-off bits)
    const full = g.boundingBox;
    const b = full.clone();
    ['x', 'y', 'z'].forEach((n, k) => {
      const span = hi[k] - lo[k];
      if (full.min[n] < lo[k] - span * 0.15) b.min[n] = lo[k];
      if (full.max[n] > hi[k] + span * 0.15) b.max[n] = hi[k];
    });
    return b;
  }
  function clear() { if (mesh) { root.remove(mesh); mesh = null; } shownUrl = null; marksEl.textContent = ''; marks = []; buildPods(); }
  function orient() {
    const id = current && current.ship.id;
    const flip = !!(current && current.ship.flip) !== !!flips[id];
    root.rotation.set(0, flip ? Math.PI : 0, 0);
  }
  function flip() {
    if (!current || !renderer) return;
    const id = current.ship.id;
    flips[id] = !flips[id];
    try { localStorage.setItem(FLIP_KEY, JSON.stringify(flips)); } catch { /* full */ }
    orient();
  }

  // A module position, given as [u, v, h]: u 0 = bow … 1 = stern, v -1 = port … 1 = starboard, h -1 = keel … 1 = top
  function spot([u, v, h]) {
    return new THREE.Vector3(v * size.x / 2, h * size.y / 2, -size.z / 2 + u * size.z);
  }

  function buildMarks() {
    marksEl.textContent = '';
    marks = [];
    if (!current || !mesh) return;
    const { ship, layout, onSlot, modOf } = current;
    ship.slots.forEach((s, si) => {
      const where = (ship.marks && ship.marks[s.id]) || [];
      let list = Array.isArray(where[0]) ? where : [where];
      const m = modOf(layout[s.id]);
      // a module over two positions: one name, between them
      if (m && m.size === 2) {
        const prev = ship.slots[si - 1];
        if (prev && layout[prev.id] === m.id) return;
        const next = ship.slots[si + 1];
        const w2 = next && layout[next.id] === m.id && ship.marks && ship.marks[next.id];
        if (w2) {
          const l2 = Array.isArray(w2[0]) ? w2 : [w2];
          list = list.map((p, i) => (l2[i] ? p.map((x, j) => (x + l2[i][j]) / 2) : p));
        }
      }
      if (m && m.id === 'landing' && ship.pods) list = [[list[0][0], 0, -1]]; // one hangar under the spine: one name
      if (m && ship.pods && !names) return; // drawn on the ship: click the module itself (its name only when names are on)
      list.forEach((p, i) => {
        if (!p || p.length < 3) return;
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'mark' + (m ? ' filled' : '');
        if (m) el.style.setProperty('--c', m.color);
        const a = document.createElement('b');
        // a chosen module: a dot in its colour, or its name when names are switched on
        a.textContent = m ? (names ? m.name : '') : '+';
        if (m && !names) el.classList.add('dot');
        el.appendChild(a);
        el.title = `${s.label} position${m ? `: ${m.name}` : ''} - click to choose`;
        el.addEventListener('click', (e) => { e.stopPropagation(); onSlot(s, el); });
        marksEl.appendChild(el);
        const pos = spot(p);
        // with the module drawn on the ship, its name goes just outside it, so it doesn't hide the module
        if (m && ship.pods && m.id !== 'landing' && p[1]) pos.x += Math.sign(p[1]) * (m.id === 'biodome' ? 20 : 14) * (size.z / (ship.length || size.z));
        marks.push({ el, pos, pair: list.length > 1 ? `${s.id}` : null, i });
      });
    });
    buildPods();
    place();
  }

  // ----- Real module models: <ship>-<module>.glb (e.g. endeavor-biodome.glb) -----
  // A model shows the whole module (both pods of a pair, or the hangar), any size: it is levelled and turned by the
  // module's fit settings and scaled to the module's real size (module.fit, metres). Missing: the simple shapes.
  const glbs = new Map(); // file -> THREE.Group | null (none) | Promise (loading)
  // The module models are not in the add-on: they're fetched from the planner's GitHub repository when a ship
  // shows them (kept in the browser's cache after that). models/index.json there lists them, each with a version,
  // so a changed model is fetched again. If it can't be reached, the modules are drawn as simple shapes.
  const MODELS = 'https://raw.githubusercontent.com/stefanw1337/sc-hangar/ship-planner/models/';
  let have = null; // file -> version
  (typeof fetch === 'function' ? fetch(MODELS + 'index.json', { cache: 'no-cache', credentials: 'omit' }) : Promise.reject(new Error('no fetch')))
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((list) => { have = new Map(Object.entries(list && typeof list === 'object' && !Array.isArray(list) ? list : {})); buildPods(); place(); })
    .catch(() => { have = new Map(); });
  function glb(file) {
    if (glbs.has(file)) return glbs.get(file);
    if (!have) return Promise.resolve(null); // list not read yet: asked again when it is
    const name = file.replace(/^models\//, '');
    if (!THREE.GLTFLoader || !have.has(name)) { glbs.set(file, null); return null; }
    const p = bytes(`${MODELS}${encodeURIComponent(name)}?v=${encodeURIComponent(have.get(name))}`, () => {})
      .then((buf) => new Promise((ok, fail) => new THREE.GLTFLoader().parse(buf, '', (g) => ok(g.scene), fail)))
      .then((sceneObj) => { glbs.set(file, sceneObj); buildPods(); place(); return sceneObj; })
      .catch(() => { glbs.set(file, null); buildPods(); place(); return null; }); // none: draw again (tries the half model, or the shapes)
    glbs.set(file, p);
    return p;
  }
  // The Landing Bay's passage (RSI's art): square sections at the hangar's floor - out of its aft end at one side
  // (the hangar is open fore and aft: ships fly through), angled in toward the middle, then on back to a lift up into
  // the ship itself - not into a module, so it fits whatever module is above. In metres: d = { side (from the middle,
  // where it leaves the bay), w, h (the hall), path: [[in, back], ...] (its bends: how far in toward the middle and how
  // far back from the aft end; the last one is the lift), lift (the shaft) }; floor: the bay's underside, aft: its aft end
  function ducts(d, floor, aft, slot) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x59616a, metalness: 0.65, roughness: 0.4 });
    const w = d.w || 7, h = d.h || 6, lift = d.lift || 8, x0 = d.side || 0, sg = Math.sign(x0) || 1;
    const y = floor + 1 + h / 2;
    const pts = [[x0, aft - 1], ...(d.path || [[0, 30]]).map(([i, bk]) => [x0 - sg * i, aft + bk])];
    const add = (m) => { m.userData.own = true; g.add(m); };
    for (let n = 1; n < pts.length; n++) {
      const [xa, za] = pts[n - 1], [xb, zb] = pts[n];
      const len = Math.hypot(xb - xa, zb - za);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), mat);
      m.position.set((xa + xb) / 2, y, (za + zb) / 2);
      m.rotation.y = Math.atan2(xb - xa, zb - za);
      add(m);
      if (n < pts.length - 1) { const j = new THREE.Mesh(new THREE.BoxGeometry(w * 1.05, h, w * 1.05), mat); j.position.set(xb, y, zb); add(j); } // the bend
    }
    const [xl, zl] = pts[pts.length - 1];
    const low = y - h / 2;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(lift, -low, lift), mat);
    shaft.position.set(xl, low / 2, zl);
    add(shaft); // the lift, from the floor up into the ship
    g.userData.slot = slot;
    return g;
  }
  function placeModel(src, fit, under) {
    const o = src.clone(true);
    // Tripo-made models: matte. A bit of metal sheen, so they sit with RSI's hull in the studio light
    o.traverse((n) => {
      if (n.isMesh && n.material && !n.material.userData.hxTuned) {
        n.material = n.material.clone();
        n.material.metalness = 0.35; n.material.roughness = 0.55; n.material.envMapIntensity = 1.1;
        n.material.userData.hxTuned = true;
      }
    });
    const wrap = new THREE.Group();
    // levelled first (Tripo-made models can lean: fit.tilt, degrees about their width), then turned so the pair goes
    // across the ship (x)
    o.rotation.set(((fit.tilt || 0) * Math.PI) / 180, ((fit.turn || 0) * Math.PI) / 180, 0, 'YXZ');
    wrap.add(o);
    const b2 = new THREE.Box3().setFromObject(wrap);
    const c = new THREE.Vector3(); b2.getCenter(c);
    const sz = new THREE.Vector3(); b2.getSize(sz);
    o.position.sub(c); // centred
    // the point of the model that goes on the spine (fit.anchor: [across, up] as fractions of its outline), e.g. the
    // telescope's U clamp, which sits off to one side under its dish
    if (fit.anchor) {
      o.position.x -= (fit.anchor[0] - 0.5) * sz.x; o.position.y -= (fit.anchor[1] - 0.5) * sz.y;
      if (fit.anchor[2] != null) o.position.z -= (fit.anchor[2] - 0.5) * sz.z; // (along the ship: [across, up, along])
    }
    // as big as the module may be across the ship, but no longer along it than its positions allow
    // a missing floor (Tripo made the Landing Bay's floor only half as long as the hangar): a plate the full length
    if (fit.floor) {
      const t = sz.y * 0.035;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(sz.x * fit.floor, t, sz.z * 0.98),
        new THREE.MeshStandardMaterial({ color: 0x3c434a, metalness: 0.6, roughness: 0.45 }));
      plate.userData.own = true;
      plate.position.y = -sz.y / 2 + t / 2;
      wrap.add(plate);
    }
    // fit.size: [across, height, along] in metres, each on its own - for a model whose proportions are off (the
    // Landing Bay: RSI gives 30 m wide, 65 m long, 10 m tall). Otherwise the same scale every way.
    if (fit.size) {
      wrap.scale.set(fit.size[0] / sz.x, fit.size[1] / sz.y, fit.size[2] / sz.z);
      return { wrap, height: fit.size[1] };
    }
    const want = under ? (fit.along || 65) / sz.z : Math.min((fit.across || 90) / sz.x, (fit.along || 1e9) / sz.z);
    wrap.scale.setScalar(want);
    return { wrap, height: sz.y * want };
  }

  // ----- The modules themselves on the ship (Endeavor): simple shapes, sized in metres, in the module's colour -----
  let pods = null;
  function buildPods() {
    if (pods) {
      root.remove(pods);
      pods.traverse((o) => { if (o.userData.ownMat && !o.userData.own) o.material.dispose(); if (!o.userData.own) return; o.geometry.dispose(); o.material.dispose(); }); // not the shared .glb geometry
      pods = null;
    }
    if (!current || !mesh || !current.ship.pods) return;
    const { ship, layout, modOf } = current;
    const k = size.z / (ship.length || size.z); // model units per metre
    pods = new THREE.Group();
    pods.scale.setScalar(k); // everything below in metres (RSI's models: about 8.5 units a metre)
    root.add(pods);
    const mat = (col, extra = {}) => new THREE.MeshStandardMaterial({
      color: new THREE.Color(col).lerp(new THREE.Color(0x9aa6b0), 0.35), emissive: new THREE.Color(col), emissiveIntensity: 0.22,
      metalness: 0.55, roughness: 0.4, ...extra,
    });
    const add = (g, geo, material, x, y, z) => { const m = new THREE.Mesh(geo, material); m.userData.own = true; m.position.set(x, y, z); g.add(m); return m; };
    const done = new Set();
    ship.slots.forEach((s, i) => {
      const m = modOf(layout[s.id]);
      if (!m) return;
      const where = (ship.marks[s.id] || []).filter(Array.isArray);
      let u = where[0] ? where[0][0] : 0.5;
      let len = 22;
      if (m.size === 2) { // one module over two positions, drawn once
        const next = ship.slots[i + 1];
        if (done.has(m.id)) return;
        done.add(m.id);
        if (next && layout[next.id] === m.id) { u = (u + ship.marks[next.id][0][0]) / 2; len = 46; }
      }
      const z = -size.z / 2 / k + u * size.z / k + ((m.fit && m.fit.back) || 0); // metres along the ship (fit.back: moved aft)
      const col = m.color;
      const under = m.id === 'landing';
      const fit = m.fit || {};
      const model = glb(`models/${ship.id}-${m.id}.glb`); // the whole module
      if (model && !(model instanceof Promise)) {
        const { wrap, height } = placeModel(model, fit, under);
        // slung under the spine: its top (the clamps) just under the spine's middle, not under the ship's lowest point
        wrap.position.set(0, under ? -(fit.hang || 0.12) * (size.y / 2 / k) - height / 2 : 0, z);
        wrap.userData.slot = s;
        pods.add(wrap);
        if (fit.ducts) pods.add(ducts(fit.ducts, wrap.position.y - height / 2, z + (fit.along || 65) / 2, s));
        return;
      }
      // or one side of it (…-half.glb, the starboard pod): put on both sides, mirrored for port
      const half = !under && model === null ? glb(`models/${ship.id}-${m.id}-half.glb`) : null;
      if (half && !(half instanceof Promise)) {
        const across = fit.across || 90;
        [-1, 1].forEach((side) => {
          const { wrap } = placeModel(half, { ...fit, across: across / 2 }, false);
          wrap.position.set(side * across / 4, 0, z);
          if (side < 0) wrap.scale.x *= -1;
          wrap.userData.slot = s;
          pods.add(wrap);
        });
        return;
      }
      if (m.id === 'landing') { // one hangar slung under the spine
        const g = new THREE.Group();
        // RSI: 30 m wide, 65 m deep along the spine, 10 m tall
        add(g, new THREE.BoxGeometry(30, 10, 65), mat(col), 0, -size.y / 2 / k - 3, z);
        add(g, new THREE.BoxGeometry(22, 1, 50), mat(0x222a30), 0, -size.y / 2 / k - 8.1, z);
        g.userData.slot = s;
        pods.add(g);
        return;
      }
      [-1, 1].forEach((side) => {
        const g = new THREE.Group();
        const out = side * (size.x / 2 / k) * 0.6; // the pod's centre, out from the spine
        add(g, new THREE.CylinderGeometry(1.2, 1.2, Math.abs(out), 8), mat(0x6b7781), out / 2, 0, z).rotation.z = Math.PI / 2; // strut
        const pod = (w, h, d) => add(g, new THREE.BoxGeometry(w, h, d), mat(col), out, 0, z);
        if (m.id === 'biodome') {
          add(g, new THREE.CylinderGeometry(15, 15, 3, 32), mat(col), out, 0, z);
          add(g, new THREE.SphereGeometry(14, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: 0x9fffb0, transparent: true, opacity: 0.35, metalness: 0.1, roughness: 0.05, emissive: 0x2a6a32, emissiveIntensity: 0.4 }), out, 1.5, z);
        } else if (m.id === 'fuel') {
          [-4.5, 4.5].forEach((dx) => add(g, new THREE.CapsuleGeometry(4, len - 8, 4, 12), mat(col), out + dx, 0, z).rotation.x = Math.PI / 2);
        } else if (m.id === 'telescope') {
          pod(16, 7, len);
          add(g, new THREE.SphereGeometry(10, 24, 8, 0, Math.PI * 2, 0, 0.9), mat(0xdfe8ee, { side: THREE.DoubleSide }), out, -3, z).rotation.x = Math.PI;
        } else if (m.id === 'supercollider') {
          pod(14, 8, len);
          add(g, new THREE.TorusGeometry(17, 2.4, 10, 48), mat(col), out, 5, z).rotation.x = Math.PI / 2;
        } else if (m.id === 'medical') {
          pod(18, 12, len);
          add(g, new THREE.BoxGeometry(10, 0.6, 3), mat(0xffffff), out, 6.4, z);
          add(g, new THREE.BoxGeometry(3, 0.6, 10), mat(0xffffff), out, 6.4, z);
        } else if (m.id === 'service') {
          pod(12, 8, 18);
        } else {
          pod(16, 10, len); // research, science, …
          [-6, 0, 6].forEach((dz) => add(g, new THREE.BoxGeometry(16.6, 10.6, 1), mat(0x6b7781), out, 0, z + dz));
        }
        g.userData.slot = s;
        pods.add(g);
      });
    });
    clashes();
  }

  // Do modules run into each other? Not their outer boxes (a Bio-dome pair's box covers the gap between its domes),
  // but their shapes: points of each module's surface are put in a grid of about 2 m cells, and two modules whose
  // surfaces share cells run into each other. Those are tinted red, and the planner is told which.
  const CLASH = new THREE.Color(0x8a1010);
  const v3 = new THREE.Vector3();
  function cellsOf(objs, cell) {
    const set = new Set();
    objs.forEach((o) => o.traverse((n) => {
      if (!n.isMesh || !n.geometry || !n.geometry.attributes.position) return;
      const pos = n.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 6000)); // enough points to cover the surface
      n.updateMatrixWorld(true);
      for (let i = 0; i < pos.count; i += step) {
        v3.fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld);
        set.add(`${Math.floor(v3.x / cell)},${Math.floor(v3.y / cell)},${Math.floor(v3.z / cell)}`);
      }
    }));
    return set;
  }
  function clashes() {
    if (!pods || !current) return;
    root.updateMatrixWorld(true);
    const k = size.z / (current.ship.length || size.z);
    const cell = 2 * k; // about 2 m
    const bySlot = new Map();
    pods.children.forEach((o) => {
      const sl = o.userData.slot;
      // the Landing Bay hangs under the spine and is made to join the pods beside it (RSI): not checked
      if (!sl || (current.layout[sl.id] === 'landing')) return;
      if (!bySlot.has(sl.id)) bySlot.set(sl.id, { slot: sl, objs: [] });
      bySlot.get(sl.id).objs.push(o);
    });
    const list = [...bySlot.values()];
    list.forEach((x) => { x.cells = cellsOf(x.objs, cell); });
    const found = [];
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        let shared = 0;
        const [a, b] = list[i].cells.size < list[j].cells.size ? [list[i].cells, list[j].cells] : [list[j].cells, list[i].cells];
        for (const c of a) { if (b.has(c)) { shared += 1; if (shared >= 4) break; } }
        if (shared >= 4) found.push([list[i].slot, list[j].slot]); // a few touching cells is just modules side by side
      }
    }
    const hit = new Set(found.flat().map((x) => x.id));
    list.forEach(({ slot, objs }) => objs.forEach((o) => o.traverse((n) => {
      if (!n.isMesh || !n.material || !('emissive' in n.material)) return;
      if (!n.userData.ownMat) { n.material = n.material.clone(); n.userData.ownMat = true; n.userData.emissive0 = n.material.emissive.clone(); n.userData.ei0 = n.material.emissiveIntensity; }
      if (hit.has(slot.id)) { n.material.emissive.copy(CLASH); n.material.emissiveIntensity = 1; } else { n.material.emissive.copy(n.userData.emissive0); n.material.emissiveIntensity = n.userData.ei0; }
    })));
    if (current.onClash) current.onClash(found);
  }

  // ----- Camera: Top / Side / Front, or turned with the mouse -----
  const VIEWS = {
    top: { dir: [0, 1, 0], up: [1, 0, 0] }, // from above, bow left
    side: { dir: [-1, 0, 0], up: [0, 1, 0] }, // the port side, bow left
    front: { dir: [0, 0, -1], up: [0, 1, 0] }, // looking at the bow
    back: { dir: [0, 0, 1], up: [0, 1, 0] }, // looking at the stern
    bottom: { dir: [0, -1, 0], up: [-1, 0, 0] }, // from below, bow left
  };
  // The nearest distance at which the whole ship (and its pods) fits the picture, seen from this direction
  function fitDir(dir, up) {
    // the ship's own outline (without far-off loose bits) and the modules on it
    const box3 = new THREE.Box3(size.clone().multiplyScalar(-0.5), size.clone().multiplyScalar(0.5));
    if (pods) { root.updateMatrixWorld(true); pods.children.forEach((o) => box3.union(new THREE.Box3().setFromObject(o))); }
    const corners = [];
    [box3.min.x, box3.max.x].forEach((x) => [box3.min.y, box3.max.y].forEach((y) => [box3.min.z, box3.max.z].forEach((z) => corners.push(new THREE.Vector3(x, y, z)))));
    const c = new THREE.Vector3();
    const fits = (d) => {
      camera.up.copy(up);
      camera.position.copy(dir).multiplyScalar(d);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      return corners.every((p) => { c.copy(p).project(camera); return c.z < 1 && Math.abs(c.x) < 0.9 && Math.abs(c.y) < 0.86; });
    };
    let lo = radius * 0.2, hi = radius * 30;
    for (let i = 0; i < 30; i += 1) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    return hi;
  }
  function setView(v) {
    view = v;
    if (!renderer) return;
    camera.near = Math.max(0.01, radius / 500);
    camera.far = radius * 60;
    camera.updateProjectionMatrix();
    if (VIEWS[v]) {
      const { dir, up } = VIEWS[v];
      const d = new THREE.Vector3(...dir);
      const dist = fitDir(d, new THREE.Vector3(...up));
      camera.up.set(...up);
      camera.position.copy(d).multiplyScalar(dist);
      camera.lookAt(0, 0, 0);
    } else {
      // 3D always starts from the same angle: from above, ahead and to port, bow to the left
      orbit.theta = -2.3;
      orbit.phi = 1.1;
      const d = new THREE.Vector3(Math.sin(orbit.phi) * Math.sin(orbit.theta), Math.cos(orbit.phi), Math.sin(orbit.phi) * Math.cos(orbit.theta));
      orbit.dist = fitDir(d, new THREE.Vector3(0, 1, 0));
      orbitCam();
    }
    place();
  }
  function orbitCam() {
    const d = orbit.dist;
    camera.up.set(0, 1, 0);
    camera.position.set(d * Math.sin(orbit.phi) * Math.sin(orbit.theta), d * Math.cos(orbit.phi), d * Math.sin(orbit.phi) * Math.cos(orbit.theta));
    camera.lookAt(0, 0, 0);
  }
  function controls() {
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (view !== 'free') {
        if (Math.abs(dx) + Math.abs(dy) < 4) return;
        // carry on from where the fixed view was looking
        const p = camera.position.clone();
        orbit.dist = p.length();
        orbit.phi = Math.min(Math.PI - 0.05, Math.max(0.05, Math.acos(p.y / orbit.dist)));
        orbit.theta = Math.atan2(p.x, p.z);
        view = 'free';
        document.querySelectorAll('.hx-views button[data-view]').forEach((b) => b.classList.remove('on'));
      }
      drag = { x: e.clientX, y: e.clientY };
      orbit.theta -= dx * 0.008;
      orbit.phi = Math.min(Math.PI - 0.05, Math.max(0.05, orbit.phi - dy * 0.008));
      orbitCam();
      place();
    });
    const end = () => { drag = null; };
    let downAt = null;
    canvas.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('pointerup', (e) => {
      const moved = downAt ? Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) : 99;
      downAt = null;
      if (moved > 4 || !pods || !current) return;
      // a click (not a drag) on a module on the ship: choose another one for that position
      const r = canvas.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hit = ray.intersectObject(pods, true)[0];
      let o = hit && hit.object;
      while (o && !o.userData.slot) o = o.parent;
      if (!o) return;
      const anchor = document.createElement('div');
      anchor.className = 'hx-click-anchor';
      anchor.style.cssText = `position:absolute;left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:1px;height:1px`;
      marksEl.querySelectorAll('.hx-click-anchor').forEach((a) => a.remove());
      marksEl.appendChild(anchor);
      e.stopPropagation();
      current.onSlot(o.userData.slot, anchor);
    });
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const k = Math.exp(e.deltaY * 0.0012);
      camera.position.multiplyScalar(k);
      if (view === 'free') orbit.dist *= k;
      place();
    }, { passive: false });
    canvas.addEventListener('dblclick', () => setView(view === 'free' ? 'free' : view));
  }

  // ----- The position buttons follow the ship on screen -----
  const tmp = new THREE.Vector3();
  function place() {
    if (!renderer || !marks.length) return;
    camera.updateMatrixWorld();
    root.updateMatrixWorld();
    const w = box.clientWidth;
    const h = box.clientHeight;
    const pts = marks.map((m) => {
      tmp.copy(m.pos).applyMatrix4(root.matrixWorld).project(camera);
      const depth = tmp.z;
      return { x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h, depth };
    });
    marks.forEach((m, i) => {
      const p = pts[i];
      let hide = p.depth > 1;
      // a pair of pods seen edge-on: only the one nearer the camera
      if (m.pair) {
        marks.forEach((o, j) => {
          if (j === i || o.pair !== m.pair) return;
          const q = pts[j];
          if (Math.hypot(q.x - p.x, q.y - p.y) < 46 && q.depth < p.depth) hide = true;
        });
      }
      m.el.hidden = hide;
      m.el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -50%)`;
    });
  }

  function loop() {
    requestAnimationFrame(loop);
    if (renderer) renderer.render(scene, camera);
  }

  function setLook(name) {
    if (!LOOKS[name]) return;
    look = name;
    if (mesh && LOOKS[look].mat) mesh.material = LOOKS[look].mat;
  }

  // A lit studio for the metal to reflect: a dark room with soft light panels (like three.js's RoomEnvironment)
  function studio() {
    const room = new THREE.Scene();
    const inside = new THREE.MeshBasicMaterial({ color: 0x1b2630, side: THREE.BackSide });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 30), inside);
    walls.position.y = 4;
    room.add(walls);
    const panel = (w, h, x, y, z, rx, ry, k, col = 0xffffff) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, 0);
      room.add(m);
    };
    panel(14, 14, 0, 11.9, 0, Math.PI / 2, 0, 3.6); // big soft light above
    panel(10, 4, -14.9, 5, 0, 0, Math.PI / 2, 3.5); // side strips
    panel(10, 4, 14.9, 5, 0, 0, -Math.PI / 2, 2.2, 0xcfe9ff);
    panel(8, 3, 0, 3, -14.9, 0, 0, 2.5);
    panel(8, 3, 0, 3, 14.9, 0, Math.PI, 1.6, 0x9fdfff);
    panel(30, 30, 0, -3.9, 0, -Math.PI / 2, 0, 0.35, 0x26343f); // dim floor bounce
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(room, 0.03).texture;
    pm.dispose();
    return tex;
  }

  function setNames(on) { names = !!on; buildMarks(); }

  return { init, show, setView, flip, setLook, setNames, get names() { return names; }, get problem() { return problem; }, looks: Object.keys(LOOKS).map((k) => [k, LOOKS[k].name]), refresh: buildMarks, get view() { return view; }, get look() { return look; } };
})();
