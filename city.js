window.City = (function () {
  const TILE = 250;
  const MARGIN = 60;
  const Y_FLAT = 0.06;
  const BAY = 3.2;
  const FLOOR = 3.3;
  const ROAD_V = 8;
  const WALK_DIV = 4;
  const WATER_DIV = 16;
  const SHADOW_RANGE = 220;
  const ROAD_W = [16, 14, 13, 10, 8, 6, 6, 5, 4];
  const tiles = new Map();
  const waterRings = [];
  const waterLines = [];
  const stats = { buildings: 0, segments: 0 };
  let scene, mats, loadingEl, ready = false, lastText = null, waterMesh = null, shadowsOn = true;

  const lin = (v) => Math.pow(v, 2.2);

  function makeMats() {
    const flatOpts = (extra) => Object.assign({
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false
    }, extra);
    return {
      wall: new THREE.MeshLambertMaterial({ map: Textures.facade, vertexColors: true, side: THREE.DoubleSide }),
      roof: new THREE.MeshLambertMaterial({ map: Textures.roof, vertexColors: true }),
      walk: new THREE.MeshLambertMaterial(flatOpts({ map: Textures.walk })),
      road: new THREE.MeshLambertMaterial(flatOpts({ map: Textures.road })),
      water: new THREE.MeshPhongMaterial(flatOpts({
        map: Textures.water,
        envMap: Textures.skyEnv,
        reflectivity: 0.55,
        combine: THREE.MixOperation,
        specular: 0xaaccff,
        shininess: 90
      }))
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
      t = { ix, iz, x0: ix * TILE, x1: (ix + 1) * TILE, z0: iz * TILE, z1: (iz + 1) * TILE, b: [], r: [], group: null, casters: [], casting: false, building: false, d: 0 };
      tiles.set(key, t);
    }
    return t;
  }

  function layer(withColor) {
    return { pos: [], nor: [], uv: [], col: withColor ? [] : null };
  }

  function pushTri(L, ax, ay, az, bx, by, bz, cx, cy, cz, ua, va, ub, vb, uc, vc, nx, ny, nz, c) {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const kx = uy * vz - uz * vy, ky = uz * vx - ux * vz, kz = ux * vy - uy * vx;
    if (kx * nx + ky * ny + kz * nz < 0) {
      let t = bx; bx = cx; cx = t;
      t = by; by = cy; cy = t;
      t = bz; bz = cz; cz = t;
      t = ub; ub = uc; uc = t;
      t = vb; vb = vc; vc = t;
    }
    L.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    L.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    L.uv.push(ua, va, ub, vb, uc, vc);
    if (L.col) L.col.push(c[0], c[1], c[2], c[0], c[1], c[2], c[0], c[1], c[2]);
  }

  function flatTri(L, ax, az, bx, bz, cx, cz, div) {
    pushTri(L, ax, Y_FLAT, az, bx, Y_FLAT, bz, cx, Y_FLAT, cz,
      ax / div, az / div, bx / div, bz / div, cx / div, cz / div, 0, 1, 0, null);
  }

  function ribbon(L, sx, sz, ex, ez, dx, dz, width, mode, len, div) {
    const hw = width / 2;
    const nx = -dz * hw, nz = dx * hw;
    const ax = sx + nx, az = sz + nz, bx = ex + nx, bz = ez + nz;
    const cx = ex - nx, cz = ez - nz, qx = sx - nx, qz = sz - nz;
    if (mode === 'seg') {
      const v1 = len / ROAD_V;
      pushTri(L, ax, Y_FLAT, az, bx, Y_FLAT, bz, cx, Y_FLAT, cz, 0, 0, 0, v1, 1, v1, 0, 1, 0, null);
      pushTri(L, ax, Y_FLAT, az, cx, Y_FLAT, cz, qx, Y_FLAT, qz, 0, 0, 1, v1, 1, 0, 0, 1, 0, null);
    } else {
      flatTri(L, ax, az, bx, bz, cx, cz, div);
      flatTri(L, ax, az, cx, cz, qx, qz, div);
    }
  }

  function addRoadSeg(Lwalk, Lroad, type, x1, z1, x2, z2) {
    let dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return;
    dx /= len; dz /= len;
    const w = ROAD_W[type] || 6;
    const e = w * 0.25;
    const sx = x1 - dx * e, sz = z1 - dz * e, ex = x2 + dx * e, ez = z2 + dz * e;
    const L = len + 2 * e;
    if (type === 8) {
      ribbon(Lwalk, sx, sz, ex, ez, dx, dz, w, 'world', L, WALK_DIV);
    } else {
      ribbon(Lwalk, sx, sz, ex, ez, dx, dz, w + 3, 'world', L, WALK_DIV);
      ribbon(Lroad, sx, sz, ex, ez, dx, dz, w, 'seg', L, 1);
    }
  }

  function wallColor(h, v) {
    const base = h < 9 ? [0.9, 0.82, 0.68] : h < 30 ? [0.84, 0.86, 0.9] : [0.7, 0.82, 0.92];
    const k = 0.9 + v * 0.2;
    return [lin(Math.min(1, base[0] * k)), lin(Math.min(1, base[1] * k)), lin(Math.min(1, base[2] * k))];
  }

  function addBuilding(b, W, R) {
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
    const rc = [wc[0] * 0.55, wc[1] * 0.55, wc[2] * 0.55];
    const par = h > 30 ? 0.9 : 0.5;
    const H = h + par;
    const nf = Math.max(1, Math.round(h / FLOOR));
    const vTop = H / (h / nf);

    let cum = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x1 = xs[i], z1 = zs[i], x2 = xs[j], z2 = zs[j];
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const nx = -dz / len, nz = dx / len;
      const nb = Math.max(1, Math.round(len / BAY));
      const u0 = cum, u1 = cum + nb;
      cum = u1;
      pushTri(W, x1, 0, z1, x2, 0, z2, x2, H, z2, u0, 0, u1, 0, u1, vTop, nx, 0, nz, wc);
      pushTri(W, x1, 0, z1, x2, H, z2, x1, H, z1, u0, 0, u1, vTop, u0, vTop, nx, 0, nz, wc);
    }

    const contour = [];
    for (let i = 0; i < n; i++) contour.push(new THREE.Vector2(xs[i], zs[i]));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const f of faces) {
      const a = f[0], bb = f[1], c = f[2];
      pushTri(R, xs[a], h, zs[a], xs[bb], h, zs[bb], xs[c], h, zs[c],
        xs[a] / 6, zs[a] / 6, xs[bb] / 6, zs[bb] / 6, xs[c] / 6, zs[c] / 6, 0, 1, 0, rc);
    }
  }

  function mkMesh(L, mat, order, receive) {
    if (!L.pos.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(L.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(L.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(L.uv, 2));
    if (L.col) geo.setAttribute('color', new THREE.Float32BufferAttribute(L.col, 3));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = order;
    m.receiveShadow = !!receive;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }

  let job = null;

  function startJob(t) {
    t.building = true;
    job = { t, bi: 0, ri: 0, W: layer(true), R: layer(true), w1: layer(false), r1: layer(false), w2: layer(false), r2: layer(false) };
  }

  function finishJob() {
    const t = job.t;
    const g = new THREE.Group();
    t.casters = [];
    const mw = mkMesh(job.W, mats.wall, 0, true);
    const mr = mkMesh(job.R, mats.roof, 0, true);
    if (mw) { g.add(mw); t.casters.push(mw); }
    if (mr) { g.add(mr); t.casters.push(mr); }
    [[job.w1, mats.walk, 2], [job.r1, mats.road, 3], [job.w2, mats.walk, 4], [job.r2, mats.road, 5]].forEach(([L, mat, ord]) => {
      const m = mkMesh(L, mat, ord, true);
      if (m) g.add(m);
    });
    t.casting = false;
    t.building = false;
    scene.add(g);
    t.group = g;
    job = null;
  }

  function stepJob(budgetMs) {
    const t = job.t;
    const start = performance.now();
    while (job.bi < t.b.length) {
      addBuilding(t.b[job.bi++], job.W, job.R);
      if ((job.bi & 7) === 0 && performance.now() - start > budgetMs) return;
    }
    while (job.ri + 4 < t.r.length) {
      const i = job.ri;
      const type = t.r[i];
      const bridge = type >= 16;
      const ty = bridge ? type - 16 : type;
      if (bridge) addRoadSeg(job.w2, job.r2, ty, t.r[i + 1], t.r[i + 2], t.r[i + 3], t.r[i + 4]);
      else addRoadSeg(job.w1, job.r1, ty, t.r[i + 1], t.r[i + 2], t.r[i + 3], t.r[i + 4]);
      job.ri += 5;
      if ((job.ri % 40) === 0 && performance.now() - start > budgetMs) return;
    }
    finishJob();
  }

  function freeTile(t) {
    if (!t.group) return;
    t.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    scene.remove(t.group);
    t.group = null;
    t.casters = [];
    t.casting = false;
  }

  function addDistrict(data) {
    for (const b of data.b) {
      getTile(b[2] * 0.1, b[3] * 0.1).b.push(b);
      stats.buildings++;
      const cxs = [], czs = [];
      let px = 0, pz = 0;
      for (let i = 2; i + 1 < b.length; i += 2) {
        px += b[i]; pz += b[i + 1];
        cxs.push(px * 0.1); czs.push(pz * 0.1);
      }
      if (cxs.length >= 3) Collision.add(cxs, czs, b[0] * 0.1);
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
    const L = layer(false);
    for (const ring of waterRings) {
      if (ring.length < 3) continue;
      const contour = ring.map((p) => new THREE.Vector2(p[0], p[1]));
      const faces = THREE.ShapeUtils.triangulateShape(contour, []);
      for (const f of faces) {
        const a = ring[f[0]], b = ring[f[1]], c = ring[f[2]];
        flatTri(L, a[0], a[1], b[0], b[1], c[0], c[1], WATER_DIV);
      }
    }
    for (const l of waterLines) {
      for (let i = 0; i + 1 < l.pts.length; i++) {
        const p = l.pts[i], q = l.pts[i + 1];
        let dx = q[0] - p[0], dz = q[1] - p[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.01) continue;
        dx /= len; dz /= len;
        ribbon(L, p[0] - dx * l.w * 0.25, p[1] - dz * l.w * 0.25, q[0] + dx * l.w * 0.25, q[1] + dz * l.w * 0.25,
          dx, dz, l.w, 'world', len, WATER_DIV);
      }
    }
    waterMesh = mkMesh(L, mats.water, 1, true);
    if (waterMesh) scene.add(waterMesh);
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

  function setShadows(on) {
    shadowsOn = !!on;
  }

  function update(p, far, dt) {
    if (!ready) return;
    if (Textures.water) {
      Textures.water.offset.x += (dt || 0) * 0.012;
      Textures.water.offset.y += (dt || 0) * 0.007;
    }
    let best = null, bd = 1e9, pending = 0;
    tiles.forEach((t) => {
      const dx = Math.max(t.x0 - p.x, 0, p.x - t.x1);
      const dz = Math.max(t.z0 - p.z, 0, p.z - t.z1);
      t.d = Math.hypot(dx, dz);
      const inRange = t.d < far + MARGIN;
      if (t.group) {
        t.group.visible = inRange;
        const want = shadowsOn && t.d < SHADOW_RANGE;
        if (want !== t.casting) {
          t.casting = want;
          for (const m of t.casters) m.castShadow = want;
        }
        if (t.d > far * 2 + 800) freeTile(t);
      } else if (inRange && !t.building) {
        pending++;
        if (t.d < bd) { bd = t.d; best = t; }
      }
    });
    if (!job && best) startJob(best);
    if (job) stepJob(5);
    setLoading(pending > 0 || job ? 'Строю город…' : '');
  }

  return { init, update, setShadows, stats, _t: { addBuilding, addRoadSeg, layer, pushTri } };
})();
