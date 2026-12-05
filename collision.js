window.Collision = (function () {
  const CELL = 32;
  const STEP = 0.6;
  const grid = new Map();
  let stamp = 0;
  const tmpA = [];
  const tmpB = [];
  const hit = { x: 0, z: 0, d: 0 };

  const key = (cx, cz) => (cx + 20000) * 40000 + (cz + 20000);

  function add(xs, zs, h) {
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (let i = 0; i < xs.length; i++) {
      if (xs[i] < minx) minx = xs[i];
      if (xs[i] > maxx) maxx = xs[i];
      if (zs[i] < minz) minz = zs[i];
      if (zs[i] > maxz) maxz = zs[i];
    }
    const b = { xs, zs, n: xs.length, h, minx, maxx, minz, maxz, stamp: 0 };
    const cx0 = Math.floor(minx / CELL), cx1 = Math.floor(maxx / CELL);
    const cz0 = Math.floor(minz / CELL), cz1 = Math.floor(maxz / CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const k = key(cx, cz);
        let a = grid.get(k);
        if (!a) { a = []; grid.set(k, a); }
        a.push(b);
      }
    }
  }

  function collect(x0, x1, z0, z1, out) {
    const cx0 = Math.floor(x0 / CELL), cx1 = Math.floor(x1 / CELL);
    const cz0 = Math.floor(z0 / CELL), cz1 = Math.floor(z1 / CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const a = grid.get(key(cx, cz));
        if (!a) continue;
        for (let i = 0; i < a.length; i++) {
          const b = a[i];
          if (b.stamp !== stamp) { b.stamp = stamp; out.push(b); }
        }
      }
    }
  }

  function inside(b, x, z) {
    let c = false;
    const xs = b.xs, zs = b.zs;
    for (let i = 0, j = b.n - 1; i < b.n; j = i++) {
      if ((zs[i] > z) !== (zs[j] > z) && x < (xs[j] - xs[i]) * (z - zs[i]) / (zs[j] - zs[i]) + xs[i]) c = !c;
    }
    return c;
  }

  function nearest(b, x, z) {
    let best = 1e18, bx = 0, bz = 0;
    const xs = b.xs, zs = b.zs;
    for (let i = 0, j = b.n - 1; i < b.n; j = i++) {
      const ax = xs[j], az = zs[j];
      const ex = xs[i] - ax, ez = zs[i] - az;
      const l2 = ex * ex + ez * ez;
      let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + t * ex, pz = az + t * ez;
      const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (d2 < best) { best = d2; bx = px; bz = pz; }
    }
    hit.x = bx; hit.z = bz; hit.d = Math.sqrt(best);
    return hit;
  }

  function resolve(p, r, prevY) {
    stamp++;
    tmpA.length = 0;
    collect(p.x - r - 1, p.x + r + 1, p.z - r - 1, p.z + r + 1, tmpA);
    let floor = 0;
    for (let it = 0; it < 4; it++) {
      let moved = false;
      floor = 0;
      for (let k = 0; k < tmpA.length; k++) {
        const b = tmpA[k];
        if (p.x < b.minx - r || p.x > b.maxx + r || p.z < b.minz - r || p.z > b.maxz + r) continue;
        const isIn = inside(b, p.x, p.z);
        if (prevY >= b.h - 0.05 - STEP) {
          if (isIn) {
            if (b.h > floor) floor = b.h;
            if (p.y < b.h) p.y = b.h;
          }
          continue;
        }
        const q = nearest(b, p.x, p.z);
        if (isIn) {
          let dx = q.x - p.x, dz = q.z - p.z;
          let d = Math.hypot(dx, dz);
          if (d < 1e-6) {
            dx = (b.minx + b.maxx) / 2 - p.x;
            dz = (b.minz + b.maxz) / 2 - p.z;
            d = Math.hypot(dx, dz) || 1;
            dx = -dx; dz = -dz;
          }
          p.x = q.x + (dx / d) * (r + 0.02);
          p.z = q.z + (dz / d) * (r + 0.02);
          moved = true;
        } else if (q.d < r) {
          const dx = p.x - q.x, dz = p.z - q.z;
          const d = q.d > 1e-6 ? q.d : 1;
          p.x = q.x + (dx / d) * (r + 0.01);
          p.z = q.z + (dz / d) * (r + 0.01);
          moved = true;
        }
      }
      if (!moved) break;
    }
    return floor;
  }

  function clipCamera(tx, ty, tz, cx, cy, cz) {
    const dx = cx - tx, dy = cy - ty, dz = cz - tz;
    const len2 = Math.hypot(dx, dz);
    if (len2 < 0.01) return 1;
    stamp++;
    tmpB.length = 0;
    const steps = Math.ceil(len2 / (CELL * 0.5)) + 1;
    for (let i = 0; i <= steps; i++) {
      const x = tx + (dx * i) / steps, z = tz + (dz * i) / steps;
      collect(x - 1, x + 1, z - 1, z + 1, tmpB);
    }
    let tmin = 1;
    for (let k = 0; k < tmpB.length; k++) {
      const b = tmpB[k];
      for (let i = 0, j = b.n - 1; i < b.n; j = i++) {
        const x1 = b.xs[j], z1 = b.zs[j];
        const ex = b.xs[i] - x1, ez = b.zs[i] - z1;
        const den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((x1 - tx) * ez - (z1 - tz) * ex) / den;
        const s = ((x1 - tx) * dz - (z1 - tz) * dx) / den;
        if (t >= 0 && t < tmin && s >= 0 && s <= 1 && ty + dy * t < b.h) tmin = t;
      }
    }
    if (tmin >= 1) return 1;
    const dist = Math.hypot(dx, dy, dz);
    return Math.max(0.1, tmin - 0.4 / dist);
  }

  return { add, resolve, clipCamera, count: () => grid.size };
})();
