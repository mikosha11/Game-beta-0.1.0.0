window.GeoKit = (function () {
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eu = new THREE.Euler();
  const sc = new THREE.Vector3();
  const ps = new THREE.Vector3();

  function Builder() {
    this.pos = [];
    this.nor = [];
    this.col = [];
  }

  Builder.prototype.add = function (geo, o) {
    o = o || {};
    const P = o.pos || [0, 0, 0];
    const R = o.rot || [0, 0, 0];
    const S = o.scale || [1, 1, 1];
    eu.set(R[0], R[1], R[2]);
    q.setFromEuler(eu);
    ps.set(P[0], P[1], P[2]);
    sc.set(S[0], S[1], S[2]);
    m4.compose(ps, q, sc);
    geo.applyMatrix4(m4);
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pa = g.attributes.position.array;
    const na = g.attributes.normal.array;
    const c = new THREE.Color(o.color !== undefined ? o.color : 0xffffff).convertSRGBToLinear();
    for (let i = 0; i < pa.length; i++) {
      this.pos.push(pa[i]);
      this.nor.push(na[i]);
    }
    for (let i = 0; i < pa.length; i += 3) this.col.push(c.r, c.g, c.b);
    if (g !== geo) g.dispose();
    geo.dispose();
    return this;
  };

  Builder.prototype.build = function () {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  };

  return { Builder };
})();

window.World = (function () {
  const GRASS_TILE = 24;
  const BAITEREK = { x: 0, z: 0 };
  let sunLight, ground, sky;

  function circlePoly(cx, cz, r, n) {
    const xs = [], zs = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      xs.push(cx + Math.cos(a) * r);
      zs.push(cz + Math.sin(a) * r);
    }
    return [xs, zs];
  }

  function buildBaiterek(scene) {
    const S = new GeoKit.Builder();
    const PLAZA_R = 36, STEPS = 9, TOP = 4.8;

    for (let k = 1; k <= STEPS; k++) {
      const r = PLAZA_R - (k - 1) * 2.6;
      const h = (TOP * k) / STEPS;
      S.add(new THREE.CylinderGeometry(r, r, h, 40), { pos: [0, h / 2, 0], color: k % 2 ? 0xd2cdc2 : 0xbfb9ad });
      const p = circlePoly(BAITEREK.x, BAITEREK.z, r, 28);
      Collision.add(p[0], p[1], h);
    }

    S.add(new THREE.CylinderGeometry(3.6, 4.4, 74.5, 28), { pos: [0, TOP + 37.25, 0], color: 0xf5f5f1 });

    const branchR = (t) => 4.2 + 6 * Math.pow(t, 1.4);
    const branchY = (t) => 10 + 65 * t;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pts = [0, 0.25, 0.5, 0.75, 1].map((t) =>
        new THREE.Vector3(Math.cos(a) * branchR(t), branchY(t), Math.sin(a) * branchR(t)));
      const curve = new THREE.CatmullRomCurve3(pts);
      S.add(new THREE.TubeGeometry(curve, 18, 0.5, 6, false), { color: 0xf8f8f4 });
    }
    [0.28, 0.615, 0.862].forEach((t) => {
      S.add(new THREE.TorusGeometry(branchR(t), 0.32, 6, 32), { pos: [0, branchY(t), 0], rot: [Math.PI / 2, 0, 0], color: 0xeeeeea });
    });
    S.add(new THREE.TorusGeometry(10.3, 0.55, 8, 36), { pos: [0, 75.4, 0], rot: [Math.PI / 2, 0, 0], color: 0xe8e8e2 });
    S.add(new THREE.TorusGeometry(11.03, 0.5, 8, 40), { pos: [0, 87.9, 0], rot: [Math.PI / 2, 0, 0], color: 0x7a5a1c });
    S.add(new THREE.CylinderGeometry(0.15, 0.7, 6.4, 8), { pos: [0, 102, 0], color: 0xf5f5f1 });

    const struct = new THREE.Mesh(S.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    struct.castShadow = true;
    struct.receiveShadow = true;
    scene.add(struct);

    const gold = new THREE.Mesh(
      new THREE.SphereGeometry(11, 36, 24),
      new THREE.MeshPhongMaterial({
        color: new THREE.Color(0xe3b23c).convertSRGBToLinear(),
        specular: 0xfff2c0,
        shininess: 140,
        envMap: Textures.skyEnv,
        reflectivity: 0.55,
        combine: THREE.MixOperation
      })
    );
    gold.position.set(BAITEREK.x, 87.9, BAITEREK.z);
    gold.castShadow = true;
    scene.add(gold);

    const core = circlePoly(BAITEREK.x, BAITEREK.z, 11, 24);
    Collision.add(core[0], core[1], 99);
  }

  function init(scene) {
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x6b7a55, 0.95));

    sunLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
    sunLight.position.set(80, 140, 60);
    sunLight.castShadow = true;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 350;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.radius = 2;
    const d = 120;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const size = 2400;
    Textures.grass.repeat.set(size / GRASS_TILE, size / GRASS_TILE);
    ground = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshLambertMaterial({
        map: Textures.grass,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    sky = new THREE.Mesh(
      new THREE.SphereGeometry(10, 24, 16),
      new THREE.MeshBasicMaterial({
        map: Textures.sky,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        toneMapped: false
      })
    );
    sky.renderOrder = -1000;
    sky.frustumCulled = false;
    scene.add(sky);

    try {
      buildBaiterek(scene);
    } catch (e) {
      console.warn('Baiterek failed', e);
    }
  }

  function update(camera, p) {
    if (!sunLight) return;
    sunLight.position.set(p.x + 80, p.y + 140, p.z + 60);
    sunLight.target.position.copy(p);
    sunLight.target.updateMatrixWorld();

    ground.position.x = p.x;
    ground.position.z = p.z;
    const m = Textures.grass;
    m.offset.x = ((p.x / GRASS_TILE) % 1 + 1) % 1;
    m.offset.y = ((-p.z / GRASS_TILE) % 1 + 1) % 1;

    sky.position.copy(camera.position);
  }

  function setShadowQuality(quality) {
    if (!sunLight) return;
    const size = CONFIG.shadowSizes[quality] || 0;
    sunLight.castShadow = size > 0;
    if (size > 0 && sunLight.shadow.mapSize.width !== size) {
      sunLight.shadow.mapSize.set(size, size);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
  }

  return { init, update, setShadowQuality, BAITEREK };
})();
