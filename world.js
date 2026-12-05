window.World = (function () {
  let sunLight;

  function init(scene) {
    const ambient = new THREE.HemisphereLight(0xdbeafe, 0x475569, 0.75);
    scene.add(ambient);

    sunLight = new THREE.DirectionalLight(0xfffbeb, 0.9);
    sunLight.position.set(80, 140, 60);
    sunLight.castShadow = true;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 350;
    const d = 120;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const groundGeo = new THREE.PlaneGeometry(2400, 2400);
    const groundMat = new THREE.MeshLambertMaterial({ color: CONFIG.groundColor });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(1200, 60, 0x334155, 0x3f5e3b);
    grid.position.y = 0.02;
    scene.add(grid);

    const distances = [15, 50, 120, 250, 450, 750];
    const boxGeo = new THREE.BoxGeometry(6, 18, 6);
    distances.forEach((dist, i) => {
      const mat = new THREE.MeshLambertMaterial({
        color: i % 2 === 0 ? 0xe2e8f0 : 0x38bdf8
      });
      const pillar = new THREE.Mesh(boxGeo, mat);
      pillar.position.set((i % 2 === 0 ? 1 : -1) * 14, 9, -dist);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      scene.add(pillar);
    });
  }

  function updateSunTarget(playerPos) {
    if (!sunLight) return;
    sunLight.position.set(playerPos.x + 80, 140, playerPos.z + 60);
    sunLight.target.position.copy(playerPos);
    sunLight.target.updateMatrixWorld();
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

  return { init, updateSunTarget, setShadowQuality };
})();
