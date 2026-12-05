(function () {
  let scene, camera, renderer;
  let lastTime = performance.now();
  let frames = 0;
  let fpsTimer = 0;
  let currentFps = 60;

  function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(CONFIG.skyColor);
    scene.fog = new THREE.Fog(CONFIG.skyColor, 135, CONFIG.drawDistance);

    camera = new THREE.PerspectiveCamera(
      65,
      window.innerWidth / window.innerHeight,
      0.4,
      CONFIG.drawDistance + 60
    );

    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('game-container').appendChild(renderer.domElement);

    World.init(scene);
    Player.init(scene);

    Controls.init(() => {
      const flying = Player.toggleFly();
      UI.setFlyMode(flying);
    });

    UI.init(applyGraphicsSettings);
    applyGraphicsSettings();

    window.addEventListener('resize', onResize);
    requestAnimationFrame(loop);
  }

  function applyGraphicsSettings() {
    const targetRatio = CONFIG.pixelRatios[CONFIG.graphicsQuality] || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, targetRatio));
    renderer.shadowMap.enabled = CONFIG.shadowQuality !== 'off';
    renderer.shadowMap.needsUpdate = true;
    World.setShadowQuality(CONFIG.shadowQuality);

    const dist = CONFIG.drawDistance;
    const fogNear = Math.max(35, dist * 0.45);
    scene.fog.near = fogNear;
    scene.fog.far = dist;

    camera.near = 0.4;
    camera.far = dist + 60;
    camera.updateProjectionMatrix();
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    Player.update(dt, camera);
    const st = Player.getState();
    World.updateSunTarget(st.position);

    frames++;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      currentFps = Math.round(frames / fpsTimer);
      frames = 0;
      fpsTimer = 0;
      UI.updateStatus(st.isFlying, st.altitude, currentFps);
    }

    renderer.render(scene, camera);
  }

  init();
})();
