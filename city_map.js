// Loads city_center.json (the file from convert.html) and decodes it to meters.
// Usage: CityMap.load('city_center.json').then(map => { ... })
// map.buildings: [{h, p:[x,z,x,z,...]}], map.roads: [{k, p}], map.lines: [{w, p}], map.water: [{p}]
// Units: meters. x = east, z = south.
window.CityMap = (function () {
  function walk(x, z, rest, start) {
    const out = [x / 10, z / 10];
    for (let i = start; i + 1 < rest.length; i += 2) {
      x += rest[i];
      z += rest[i + 1];
      out.push(x / 10, z / 10);
    }
    return out;
  }

  function decode(d) {
    return {
      origin: d.origin,
      bbox: d.bbox,
      buildings: d.b.map((r) => ({ h: r[0] / 10, k: r[1], p: walk(r[2], r[3], r, 4) })),
      roads: d.r.map((r) => ({ k: r[0], p: walk(r[1], r[2], r, 3) })),
      lines: d.l.map((r) => ({ w: r[0] / 10, p: walk(r[1], r[2], r, 3) })),
      water: d.w.map((r) => ({ p: walk(r[0], r[1], r, 2) }))
    };
  }

  function load(url) {
    return fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('City map HTTP ' + res.status);
        return res.json();
      })
      .then(decode);
  }

  return { load, decode };
})();
