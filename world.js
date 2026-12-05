window.World = (function () {
  let sunLight, ground;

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
    const groundMat = new THREE.MeshLambertMaterial({
      color: CONFIG.groundColor,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1
    });
    ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
  }

  function updateSunTarget(playerPos) {
    if (!sunLight) return;
    sunLight.position.set(playerPos.x + 80, playerPos.y + 140, playerPos.z + 60);
    sunLight.target.position.copy(playerPos);
    sunLight.target.updateMatrixWorld();
  }

  function updateGround(playerPos) {
    if (!ground) return;
    ground.position.x = playerPos.x;
    ground.position.z = playerPos.z;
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

  return { init, updateSunTarget, updateGround, setShadowQuality };
})();
