(function (root) {
  const ORIGIN = { lat: 51.1283, lon: 71.4305 };
  const ROAD_TYPES = {
    motorway: 0, trunk: 1, primary: 2, secondary: 3, tertiary: 4,
    unclassified: 5, residential: 6, living_street: 7, pedestrian: 8
  };
  const EST = {
    house: 5, detached: 5, garage: 3, garages: 3, shed: 3, hut: 3, roof: 4, kiosk: 3,
    static_caravan: 3, apartments: 27, residential: 20, commercial: 15, retail: 10,
    office: 30, industrial: 10, warehouse: 8, church: 15, mosque: 20, school: 12,
    hospital: 20, hotel: 30, university: 18, public: 15, civic: 15, train_station: 12,
    yes: 15
  };

  function projector(lat0, lon0) {
    const phi = lat0 * Math.PI / 180;
    const mLat = 111132.954 - 559.822 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
    const mLon = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi);
    return (lat, lon) => [(lon - lon0) * mLon, -(lat - lat0) * mLat];
  }

  function buildQuery(b) {
    const bb = b.join(',');
    return '[out:json][timeout:120];(' +
      `way["building"](${bb});` +
      `relation["building"]["type"="multipolygon"](${bb});` +
      `way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian)(_link)?$"](${bb});` +
      `way["natural"="water"](${bb});` +
      `relation["natural"="water"](${bb});` +
      `way["waterway"~"^(river|canal)$"](${bb});` +
      ');out geom;';
  }

  function area2(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
    }
    return a;
  }

  function distSeg(p, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dz));
  }

  function simplify(pts, tol) {
    if (pts.length <= 2) return pts;
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) {
      const [s, e] = st.pop();
      let md = 0, mi = -1;
      for (let i = s + 1; i < e; i++) {
        const d = distSeg(pts[i], pts[s], pts[e]);
        if (d > md) { md = d; mi = i; }
      }
      if (mi > 0 && md > tol) { keep[mi] = 1; st.push([s, mi], [mi, e]); }
    }
    return pts.filter((_, i) => keep[i]);
  }

  function simplifyRing(pts, tol) {
    const open = pts.concat([pts[0]]);
    const s = simplify(open, tol);
    s.pop();
    return s;
  }

  function clipPolygon(poly, r) {
    const edges = [
      (p) => p[0] >= r.x0, (p) => p[0] <= r.x1,
      (p) => p[1] >= r.z0, (p) => p[1] <= r.z1
    ];
    const inter = [
      (a, b) => { const t = (r.x0 - a[0]) / (b[0] - a[0]); return [r.x0, a[1] + t * (b[1] - a[1])]; },
      (a, b) => { const t = (r.x1 - a[0]) / (b[0] - a[0]); return [r.x1, a[1] + t * (b[1] - a[1])]; },
      (a, b) => { const t = (r.z0 - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), r.z0]; },
      (a, b) => { const t = (r.z1 - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), r.z1]; }
    ];
    let out = poly;
    for (let k = 0; k < 4; k++) {
      const inp = out; out = [];
      if (!inp.length) break;
      let prev = inp[inp.length - 1];
      for (const cur of inp) {
        const ci = edges[k](cur), pi = edges[k](prev);
        if (ci) { if (!pi) out.push(inter[k](prev, cur)); out.push(cur); }
        else if (pi) out.push(inter[k](prev, cur));
        prev = cur;
      }
    }
    return out;
  }

  function clipLine(pts, r, m) {
    const inside = (p) => p[0] >= r.x0 - m && p[0] <= r.x1 + m && p[1] >= r.z0 - m && p[1] <= r.z1 + m;
    const runs = [];
    let cur = null;
    for (let i = 0; i + 1 < pts.length; i++) {
      if (inside(pts[i]) || inside(pts[i + 1])) {
        if (!cur) { cur = [pts[i]]; runs.push(cur); }
        cur.push(pts[i + 1]);
      } else cur = null;
    }
    return runs;
  }

  function stitch(lines) {
    const key = (p) => p[0] + ',' + p[1];
    const pool = lines.filter((l) => l.length > 1).map((l) => l.slice());
    const rings = [];
    while (pool.length) {
      let cur = pool.pop();
      while (key(cur[0]) !== key(cur[cur.length - 1])) {
        let found = false;
        for (let i = 0; i < pool.length; i++) {
          const l = pool[i];
          const lf = key(l[0]), ll = key(l[l.length - 1]);
          const cf = key(cur[0]), cl = key(cur[cur.length - 1]);
          if (lf === cl) cur = cur.concat(l.slice(1));
          else if (ll === cl) cur = cur.concat(l.slice(0, -1).reverse());
          else if (ll === cf) cur = l.slice(0, -1).concat(cur);
          else if (lf === cf) cur = l.slice(1).reverse().concat(cur);
          else continue;
          pool.splice(i, 1);
          found = true;
          break;
        }
        if (!found) break;
      }
      if (cur.length >= 4 && key(cur[0]) === key(cur[cur.length - 1])) rings.push(cur.slice(0, -1));
    }
    return rings;
  }

  function parseHeight(tags, buildingValue) {
    let h = parseFloat(String(tags.height || '').replace(',', '.'));
    if (h > 0) return { h, est: 0 };
    const lv = parseFloat(String(tags['building:levels'] || '').replace(',', '.'));
    if (lv > 0) return { h: lv * 3.3, est: 0 };
    return { h: EST[buildingValue] || 15, est: 1 };
  }

  function enc(pts, out) {
    let px = 0, pz = 0;
    for (const p of pts) {
      const x = Math.round(p[0] * 10), z = Math.round(p[1] * 10);
      out.push(x - px, z - pz);
      px = x; pz = z;
    }
  }

  function convert(elements, opt) {
    const P = projector(ORIGIN.lat, ORIGIN.lon);
    const [S, W, N, E] = opt.bbox;
    const a = P(S, W), c = P(N, E);
    const rect = {
      x0: Math.min(a[0], c[0]), x1: Math.max(a[0], c[0]),
      z0: Math.min(a[1], c[1]), z1: Math.max(a[1], c[1])
    };
    const out = { v: 1, name: opt.name || 'district', origin: [ORIGIN.lat, ORIGIN.lon], bbox: opt.bbox, b: [], r: [], w: [], l: [] };
    const st = { buildings: 0, estimated: 0, roads: 0, water: 0, lines: 0, skipped: 0 };
    const tolB = opt.tolB || 0.4, tolR = opt.tolR || 1.5, tolW = opt.tolW || 3, minArea = opt.minArea || 8;

    const toXZ = (g) => g.map((p) => P(p.lat !== undefined ? p.lat : p[0], p.lon !== undefined ? p.lon : p[1]));
    const closedGeom = (g) => g.length >= 4 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;

    function addBuilding(pts, tags) {
      if (pts.length < 3) { st.skipped++; return; }
      const ar = Math.abs(area2(pts)) / 2;
      if (ar < minArea) { st.skipped++; return; }
      let cx = 0, cz = 0;
      for (const p of pts) { cx += p[0]; cz += p[1]; }
      cx /= pts.length; cz /= pts.length;
      if (cx < rect.x0 || cx > rect.x1 || cz < rect.z0 || cz > rect.z1) return;
      const s = simplifyRing(pts, tolB);
      if (s.length < 3) { st.skipped++; return; }
      const hh = parseHeight(tags, tags.building);
      const h = Math.max(2.5, Math.min(400, hh.h));
      const row = [Math.round(h * 10), hh.est];
      enc(s, row);
      out.b.push(row);
      st.buildings++;
      st.estimated += hh.est;
    }

    function addWater(pts) {
      if (pts.length < 3) return;
      let q = clipPolygon(pts, { x0: rect.x0 - 50, x1: rect.x1 + 50, z0: rect.z0 - 50, z1: rect.z1 + 50 });
      if (q.length < 3) return;
      q = simplifyRing(q, tolW);
      if (q.length < 3 || Math.abs(area2(q)) / 2 < 200) return;
      const row = [];
      enc(q, row);
      out.w.push(row);
      st.water++;
    }

    for (const el of elements) {
      const tags = el.tags || {};
      if (el.type === 'way' && el.geometry) {
        if (tags.building) {
          if (closedGeom(el.geometry)) addBuilding(toXZ(el.geometry).slice(0, -1), tags);
        } else if (tags.highway) {
          const base = String(tags.highway).replace('_link', '');
          if (!(base in ROAD_TYPES)) continue;
          if (tags.tunnel && tags.tunnel !== 'no') continue;
          const bridge = tags.bridge && tags.bridge !== 'no' ? 16 : 0;
          const runs = clipLine(toXZ(el.geometry), rect, 30);
          for (const run of runs) {
            const s = simplify(run, tolR);
            if (s.length < 2) continue;
            const row = [ROAD_TYPES[base] + bridge];
            enc(s, row);
            out.r.push(row);
            st.roads++;
          }
        } else if (tags.natural === 'water') {
          if (closedGeom(el.geometry)) addWater(toXZ(el.geometry).slice(0, -1));
        } else if (tags.waterway) {
          const w = parseFloat(tags.width) || (tags.waterway === 'river' ? 25 : 8);
          const runs = clipLine(toXZ(el.geometry), rect, 30);
          for (const run of runs) {
            const s = simplify(run, tolR);
            if (s.length < 2) continue;
            const row = [Math.round(w * 10)];
            enc(s, row);
            out.l.push(row);
            st.lines++;
          }
        }
      } else if (el.type === 'relation' && el.members) {
        const lines = [];
        for (const m of el.members) {
          if (m.type === 'way' && m.role !== 'inner' && m.geometry) lines.push(m.geometry.map((p) => [p.lat, p.lon]));
        }
        const rings = stitch(lines);
        for (const ring of rings) {
          const pts = toXZ(ring);
          if (tags.building) addBuilding(pts, tags);
          else if (tags.natural === 'water') addWater(pts);
        }
      }
    }
    return { data: out, stats: st };
  }

  const api = { ORIGIN, buildQuery, convert, projector, stitch, simplify, clipPolygon };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Osm2City = api;
})(typeof window !== 'undefined' ? window : globalThis);
