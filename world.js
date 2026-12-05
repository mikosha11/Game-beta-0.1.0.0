window.World = (function () {
  const GRASS_TILE = 24;
  let sunLight, ground, sky;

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

  return { init, update, setShadowQuality };
})();
