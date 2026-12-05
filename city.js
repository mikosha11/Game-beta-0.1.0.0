window.City = (function () {
  const TILE = 500;
  const MARGIN = 140;
  const Y_FLAT = 0.06;
  const ROAD_W = [16, 14, 13, 10, 8, 6, 6, 5, 4];
  const tiles = new Map();
  const waterRings = [];
  const waterLines = [];
  const stats = { buildings: 0, segments: 0 };
  let scene, mats, loadingEl, ready = false, lastText = null, waterMesh = null;

  function makeMats() {
    const flat = (color, off) => new THREE.MeshLambertMaterial({
      color, polygonOffset: true, polygonOffsetFactor: off, polygonOffsetUnits: off, depthWrite: false
    });
    return {
      bld: new THREE.MeshLambertMaterial({ vertexColors: true }),
      road: flat(0x474b52, -2),
      bridge: flat(0x5d6168, -2),
      water: flat(0x3f7fb5, -2)
    };
  }

  function setLoading(text) {
    if (!loadingEl || text === lastText) return;
    lastText = text;
    loadingEl.textContent = text;
    loadingEl.classList.toggle('hidden', !text);
  }

  function getTile(x, z) {
    const ix = Math.floor(x / TILE), iz = Math.floor(z / TILE);
    const key = ix + ',' + iz;
    let t = tiles.get(key);
    if (!t) {
      t = { ix, iz, x0: ix * TILE, x1: (ix + 1) * TILE, z0: iz * TILE, z1: (iz + 1) * TILE, b: [], r: [], group: null, d: 0 };
      tiles.set(key, t);
    }
    return t;
  }

  function pushFlat(pos, nor, col, ax, az, bx, bz, cx, cz, y, c) {
    let cr = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (cr < 0) { const tx = bx, tz = bz; bx = cx; bz = cz; cx = tx; cz = tz; }
    pos.push(ax, y, az, bx, y, bz, cx, y, cz);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    if (col) col.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  }

  function addSeg(pos, nor, w, x1, z1, x2, z2) {
    let dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return;
    dx /= len; dz /= len;
    const e = w * 0.25, hw = w / 2;
    const ax = x1 - dx * e, az = z1 - dz * e, bx = x2 + dx * e, bz = z2 + dz * e;
    const nx = -dz * hw, nz = dx * hw;
    pushFlat(pos, nor, null, ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, Y_FLAT);
    pushFlat(pos, nor, null, ax + nx, az + nz, bx - nx, bz - nz, ax - nx, az - nz, Y_FLAT);
  }

  function wallColor(h, v) {
    const base = h < 9 ? [0.85, 0.78, 0.64] : h < 30 ? [0.78, 0.8, 0.83] : [0.56, 0.7, 0.8];
    const k = 0.88 + v * 0.2;
    return [base[0] * k, base[1] * k, base[2] * k];
  }

  function addBuilding(b, pos, nor, col) {
    const h = b[0] * 0.1;
    const xs = [], zs = [];
    let x = 0, z = 0;
    for (let i = 2; i + 1 < b.length; i += 2) {
      x += b[i]; z += b[i + 1];
      xs.push(x * 0.1); zs.push(z * 0.1);
    }
    const n = xs.length;
    if (n < 3) return;
    let a2 = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      a2 += xs[i] * zs[j] - xs[j] * zs[i];
    }
    if (a2 > 0) { xs.reverse(); zs.reverse(); }

    const hash = (((b[2] * 73856093) ^ (b[3] * 19349663)) >>> 0) % 1000 / 1000;
    const wc = wallColor(h, hash);
    const rc = [wc[0] * 0.8, wc[1] * 0.8, wc[2] * 0.8];

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x1 = xs[i], z1 = zs[i], x2 = xs[j], z2 = zs[j];
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const nx = -dz / len, nz = dx / len;
      pos.push(x1, 0, z1, x2, 0, z2, x2, h, z2, x1, 0, z1, x2, h, z2, x1, h, z1);
      for (let k = 0; k < 6; k++) {
        nor.push(nx, 0, nz);
        col.push(wc[0], wc[1], wc[2]);
      }
    }

    const contour = [];
    for (let i = 0; i < n; i++) contour.push(new THREE.Vector2(xs[i], zs[i]));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const f of faces) {
      pushFlat(pos, nor, col, xs[f[0]], zs[f[0]], xs[f[1]], zs[f[1]], xs[f[2]], zs[f[2]], h, rc);
    }
  }

  function mkMesh(pos, nor, col, mat, order, receive) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (col) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = order;
    m.receiveShadow = !!receive;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }

  function buildTile(t) {
    const g = new THREE.Group();
    if (t.b.length) {
      const pos = [], nor = [], col = [];
      for (const b of t.b) addBuilding(b, pos, nor, col);
      if (pos.length) g.add(mkMesh(pos, nor, col, mats.bld, 0, true));
    }
    if (t.r.length) {
      const p1 = [], n1 = [], p2 = [], n2 = [];
      for (let i = 0; i + 4 < t.r.length; i += 5) {
        const type = t.r[i];
        const bridge = type >= 16;
        const w = ROAD_W[bridge ? type - 16 : type] || 6;
        if (bridge) addSeg(p2, n2, w, t.r[i + 1], t.r[i + 2], t.r[i + 3], t.r[i + 4]);
        else addSeg(p1, n1, w, t.r[i + 1], t.r[i + 2], t.r[i + 3], t.r[i + 4]);
      }
      if (p1.length) g.add(mkMesh(p1, n1, null, mats.road, 2, true));
      if (p2.length) g.add(mkMesh(p2, n2, null, mats.bridge, 3, true));
    }
    scene.add(g);
    t.group = g;
  }

  function freeTile(t) {
    if (!t.group) return;
    t.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    scene.remove(t.group);
    t.group = null;
  }

  function addDistrict(data) {
    for (const b of data.b) {
      getTile(b[2] * 0.1, b[3] * 0.1).b.push(b);
      stats.buildings++;
    }
    for (const r of data.r) {
      const type = r[0];
      const pts = [];
      let x = 0, z = 0;
      for (let i = 1; i + 1 < r.length; i += 2) {
        x += r[i]; z += r[i + 1];
        pts.push(x * 0.1, z * 0.1);
      }
      for (let i = 0; i + 3 < pts.length; i += 2) {
        const x1 = pts[i], z1 = pts[i + 1], x2 = pts[i + 2], z2 = pts[i + 3];
        getTile((x1 + x2) / 2, (z1 + z2) / 2).r.push(type, x1, z1, x2, z2);
        stats.segments++;
      }
    }
    for (const w of data.w) {
      const pts = [];
      let x = 0, z = 0;
      for (let i = 0; i + 1 < w.length; i += 2) { x += w[i]; z += w[i + 1]; pts.push([x * 0.1, z * 0.1]); }
      waterRings.push(pts);
    }
    for (const l of data.l) {
      const pts = [];
      let x = 0, z = 0;
      for (let i = 1; i + 1 < l.length; i += 2) { x += l[i]; z += l[i + 1]; pts.push([x * 0.1, z * 0.1]); }
      waterLines.push({ w: l[0] * 0.1, pts });
    }
  }

  function buildWater() {
    const pos = [], nor = [];
    for (const ring of waterRings) {
      if (ring.length < 3) continue;
      const contour = ring.map((p) => new THREE.Vector2(p[0], p[1]));
      const faces = THREE.ShapeUtils.triangulateShape(contour, []);
      for (const f of faces) {
        const a = ring[f[0]], b = ring[f[1]], c = ring[f[2]];
        pushFlat(pos, nor, null, a[0], a[1], b[0], b[1], c[0], c[1], Y_FLAT);
      }
    }
    for (const l of waterLines) {
      for (let i = 0; i + 1 < l.pts.length; i++) {
        addSeg(pos, nor, l.w, l.pts[i][0], l.pts[i][1], l.pts[i + 1][0], l.pts[i + 1][1]);
      }
    }
    if (!pos.length) return;
    waterMesh = mkMesh(pos, nor, null, mats.water, 1, true);
    scene.add(waterMesh);
  }

  async function init(sc, files, origin) {
    scene = sc;
    mats = makeMats();
    loadingEl = document.getElementById('loading');
    setLoading('Загрузка города…');
    let ok = 0;
    let msg = '';
    for (const f of files) {
      try {
        const r = await fetch(f, { cache: 'no-cache' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const data = await r.json();
        if (origin && data.origin && (Math.abs(data.origin[0] - origin.lat) > 1e-6 || Math.abs(data.origin[1] - origin.lon) > 1e-6)) {
          msg = 'Файл ' + f + ': другое начало координат!';
        }
        addDistrict(data);
        ok++;
      } catch (e) {
        console.warn(e);
        msg = 'Нет файла ' + f + ' — создай его в convert.html';
      }
    }
    if (ok) buildWater();
    ready = ok > 0;
    setLoading(msg || ('Город: ' + stats.buildings + ' зданий'));
    if (ready) setTimeout(() => { if (!msg) setLoading(''); }, 3500);
  }

  function update(p, far) {
    if (!ready) return;
    let best = null, bd = 1e9, pending = 0;
    tiles.forEach((t) => {
      const dx = Math.max(t.x0 - p.x, 0, p.x - t.x1);
      const dz = Math.max(t.z0 - p.z, 0, p.z - t.z1);
      t.d = Math.hypot(dx, dz);
      const inRange = t.d < far + MARGIN;
      if (t.group) {
        t.group.visible = inRange;
        if (t.d > far * 2 + 800) freeTile(t);
      } else if (inRange) {
        pending++;
        if (t.d < bd) { bd = t.d; best = t; }
      }
    });
    if (best) buildTile(best);
    setLoading(pending > 1 ? 'Строю город…' : '');
  }

  return { init, update, stats, _t: { addBuilding, addSeg, pushFlat } };
})();
