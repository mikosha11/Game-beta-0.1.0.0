window.Textures = (function () {
  const all = [];
  let maxAniso = 1;
  const T = {};

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function wrapped(size, x, y, r, fn) {
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        const X = x + ox, Y = y + oy;
        if (X + r < 0 || X - r > size || Y + r < 0 || Y - r > size) continue;
        fn(X, Y);
      }
    }
  }

  function make(c, clampU) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = clampU ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = maxAniso;
    all.push(t);
    return t;
  }

  function noise(g, S, R, n, alphaMax) {
    for (let i = 0; i < n; i++) {
      const v = R() < 0.5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${R() * alphaMax})`;
      g.fillRect(R() * S, R() * S, 1 + R() * 1.5, 1 + R() * 1.5);
    }
  }

  function grassCanvas() {
    const S = 512, c = canvas(S, S), g = c.getContext('2d'), R = rng(7);
    g.fillStyle = '#5d8a43';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 46; i++) {
      const x = R() * S, y = R() * S, r = 40 + R() * 90, light = R() < 0.5;
      wrapped(S, x, y, r, (X, Y) => {
        const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
        gr.addColorStop(0, light ? 'rgba(160,200,95,0.24)' : 'rgba(35,75,40,0.24)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(X - r, Y - r, r * 2, r * 2);
      });
    }
    for (let i = 0; i < 7000; i++) {
      const x = R() * S, y = R() * S, len = 3 + R() * 6, a = -1.9 + R() * 0.6;
      g.strokeStyle = `hsla(${85 + R() * 35},${35 + R() * 30}%,${22 + R() * 28}%,0.55)`;
      g.lineWidth = 1 + R() * 1.2;
      wrapped(S, x, y, len, (X, Y) => {
        g.beginPath();
        g.moveTo(X, Y);
        g.lineTo(X + Math.cos(a) * len, Y + Math.sin(a) * len);
        g.stroke();
      });
    }
    return c;
  }

  function roadCanvas() {
    const S = 256, c = canvas(S, S), g = c.getContext('2d'), R = rng(11);
    g.fillStyle = '#3a3d43';
    g.fillRect(0, 0, S, S);
    noise(g, S, R, 5000, 0.18);
    g.fillStyle = 'rgba(0,0,0,0.10)';
    g.fillRect(S * 0.2, 0, S * 0.12, S);
    g.fillRect(S * 0.68, 0, S * 0.12, S);
    g.fillStyle = '#e9e7df';
    g.fillRect(13, 0, 5, S);
    g.fillRect(S - 18, 0, 5, S);
    g.fillStyle = '#f2efe4';
    g.fillRect(S / 2 - 3, 10, 6, 96);
    return c;
  }

  function walkCanvas() {
    const S = 128, c = canvas(S, S), g = c.getContext('2d'), R = rng(13);
    g.fillStyle = '#aaa8a1';
    g.fillRect(0, 0, S, S);
    noise(g, S, R, 1200, 0.16);
    g.fillStyle = '#85837d';
    g.fillRect(0, 0, S, 2);
    g.fillRect(0, 0, 2, S);
    g.fillRect(0, S / 2, S, 1);
    g.fillRect(S / 2, 0, 1, S);
    return c;
  }

  function facadeCanvas() {
    const S = 128, c = canvas(S, S), g = c.getContext('2d'), R = rng(17);
    g.fillStyle = '#e6e2d8';
    g.fillRect(0, 0, S, S);
    noise(g, S, R, 700, 0.10);
    g.fillStyle = '#cfcac0';
    g.fillRect(0, 116, S, 12);
    g.fillStyle = '#b3aea4';
    g.fillRect(0, 116, S, 2);
    g.fillStyle = '#f7f5ef';
    g.fillRect(26, 24, 76, 78);
    const lg = g.createLinearGradient(30, 28, 98, 96);
    lg.addColorStop(0, '#2d4a63');
    lg.addColorStop(0.5, '#6f93ad');
    lg.addColorStop(1, '#35546d');
    g.fillStyle = lg;
    g.fillRect(30, 28, 68, 70);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.moveTo(30, 70); g.lineTo(60, 28); g.lineTo(78, 28); g.lineTo(30, 92);
    g.closePath();
    g.fill();
    g.fillStyle = '#f1efe8';
    g.fillRect(62, 28, 4, 70);
    g.fillRect(30, 60, 68, 3);
    g.fillStyle = '#fbfaf6';
    g.fillRect(22, 100, 84, 6);
    g.fillStyle = '#b9b5ab';
    g.fillRect(24, 106, 80, 3);
    return c;
  }

  function roofCanvas() {
    const S = 128, c = canvas(S, S), g = c.getContext('2d'), R = rng(19);
    g.fillStyle = '#62666b';
    g.fillRect(0, 0, S, S);
    noise(g, S, R, 2200, 0.28);
    return c;
  }

  function waterCanvas() {
    const S = 256, c = canvas(S, S), g = c.getContext('2d'), R = rng(23);
    g.fillStyle = '#2d6a99';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) {
      const x = R() * S, y = R() * S, w = 30 + R() * 50;
      const light = R() < 0.65;
      g.strokeStyle = light ? `rgba(190,225,255,${0.12 + R() * 0.2})` : `rgba(10,40,80,${0.12 + R() * 0.15})`;
      g.lineWidth = 1 + R() * 1.6;
      wrapped(S, x, y, w, (X, Y) => {
        g.beginPath();
        g.moveTo(X, Y);
        g.quadraticCurveTo(X + w / 2, Y - 4, X + w, Y);
        g.stroke();
      });
    }
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.4})`;
      g.fillRect(R() * S, R() * S, 1.5, 1.5);
    }
    return c;
  }

  function skyCanvas() {
    const W = 512, H = 256, c = canvas(W, H), g = c.getContext('2d'), R = rng(29);
    const hz = '#' + CONFIG.skyColor.toString(16).padStart(6, '0');
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#3f7fc4');
    gr.addColorStop(0.25, '#6aa6dd');
    gr.addColorStop(0.5, hz);
    gr.addColorStop(1, hz);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 18; i++) {
      const x = R() * W, y = 30 + R() * 80, rx = 30 + R() * 50, ry = 8 + R() * 10;
      g.save();
      g.translate(x, y);
      g.scale(1, ry / rx);
      const cg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      cg.addColorStop(0, 'rgba(255,255,255,0.35)');
      cg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = cg;
      g.beginPath();
      g.arc(0, 0, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    return c;
  }

  function init(renderer) {
    maxAniso = renderer.capabilities.getMaxAnisotropy() || 1;
    T.grass = make(grassCanvas(), false);
    T.road = make(roadCanvas(), true);
    T.walk = make(walkCanvas(), false);
    T.facade = make(facadeCanvas(), false);
    T.roof = make(roofCanvas(), false);
    T.water = make(waterCanvas(), false);
    const sky = skyCanvas();
    T.sky = make(sky, false);
    T.skyEnv = make(sky, false);
    T.skyEnv.mapping = THREE.EquirectangularReflectionMapping;
  }

  function setAnisotropy(n) {
    const v = Math.max(1, Math.min(maxAniso, n));
    all.forEach((t) => {
      if (t.anisotropy !== v) {
        t.anisotropy = v;
        t.needsUpdate = true;
      }
    });
  }

  T.init = init;
  T.setAnisotropy = setAnisotropy;
  return T;
})();
