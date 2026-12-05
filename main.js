(function () {
  let scene, camera, renderer;
  let lastTime = performance.now();
  let frames = 0;
  let fpsTimer = 0;
  let currentFps = 60;
  let lastShadowOn = null;
  let contextLost = false;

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
    renderer.shadowMap.type = THREE.PCFShadowMap;
    document.getElementById('game-container').appendChild(renderer.domElement);

    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLost = true;
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      location.reload();
    });

    World.init(scene);
    Player.init(scene);
    City.init(scene, CONFIG.cityFiles, CONFIG.origin);

    Controls.init(() => {
      const flying = Player.toggleFly();
      UI.setFlyMode(flying);
    });

    UI.init(applyGraphicsSettings);
    applyGraphicsSettings();

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 250));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) Controls.resetAll();
    });
    window.addEventListener('blur', () => Controls.resetAll());

    requestAnimationFrame(loop);
  }

  function applyFog() {
    const dist = CONFIG.drawDistance;
    scene.fog.near = Math.max(35, dist * 0.45);
    scene.fog.far = dist;
    camera.near = 0.4;
    camera.far = dist + 60;
    camera.updateProjectionMatrix();
  }

  function applyGraphicsSettings(kind) {
    applyFog();
    if (kind === 'fog') return;

    const targetRatio = CONFIG.pixelRatios[CONFIG.graphicsQuality] || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, targetRatio));

    const shadowOn = CONFIG.shadowQuality !== 'off';
    renderer.shadowMap.enabled = shadowOn;
    World.setShadowQuality(CONFIG.shadowQuality);
    if (lastShadowOn !== shadowOn) {
      lastShadowOn = shadowOn;
      scene.traverse((o) => {
        if (o.material) o.material.needsUpdate = true;
      });
    }
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (contextLost) return;
    const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
    lastTime = now;

    Player.update(dt, camera);
    const st = Player.getState();
    World.updateSunTarget(st.position);
    World.updateGround(st.position);

    City.update(st.position, CONFIG.drawDistance + 60);
    renderer.render(scene, camera);

    frames++;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      currentFps = Math.round(frames / fpsTimer);
      frames = 0;
      fpsTimer = 0;
      UI.updateStatus(st.isFlying, st.altitude, currentFps, renderer.info.render.calls);
    }
  }

  init();
})();
