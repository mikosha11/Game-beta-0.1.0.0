(function () {
  let scene, camera, renderer;
  let lastTime = performance.now();
  let frames = 0;
  let fpsTimer = 0;
  let currentFps = 60;
  let lastShadowOn = null;
  let contextLost = false;
  let resScale = 1;
  let adaptTime = 0;
  let adaptFrames = 0;
  let goodWindows = 0;
  let sinceStart = 0;

  function resolveRatio(q) {
    const v = CONFIG.pixelRatios[q] || 1;
    const dpr = window.devicePixelRatio || 1;
    return (v === 'native' ? Math.min(dpr, 2) : Math.min(dpr, v)) * resScale;
  }

  function applyRatio() {
    renderer.setPixelRatio(Math.max(0.6, resolveRatio(CONFIG.graphicsQuality)));
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function adapt(rawDt) {
    sinceStart += rawDt;
    adaptTime += rawDt;
    adaptFrames++;
    if (adaptTime < 1.5) return;
    const fps = adaptFrames / adaptTime;
    adaptTime = 0;
    adaptFrames = 0;
    if (sinceStart < 6) return;
    if (fps < 42 && resScale > 0.62) {
      resScale = Math.max(0.6, resScale * 0.85);
      goodWindows = 0;
      applyRatio();
    } else if (fps > 56) {
      if (++goodWindows >= 3 && resScale < 1) {
        resScale = Math.min(1, resScale * 1.1);
        goodWindows = 0;
        applyRatio();
      }
    } else {
      goodWindows = 0;
    }
  }

  function init() {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = CONFIG.exposure;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(resolveRatio(CONFIG.graphicsQuality));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.style.touchAction = 'none';
    document.getElementById('game-container').appendChild(renderer.domElement);

    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLost = true;
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      location.reload();
    });

    Textures.init(renderer);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(CONFIG.skyColor);
    scene.fog = new THREE.Fog(CONFIG.skyColor, 135, CONFIG.drawDistance);

    camera = new THREE.PerspectiveCamera(
      65,
      window.innerWidth / window.innerHeight,
      0.4,
      CONFIG.drawDistance + 60
    );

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

    resScale = 1;
    applyRatio();
    Textures.setAnisotropy(CONFIG.anisotropy[CONFIG.graphicsQuality] || 4);

    const shadowOn = CONFIG.shadowQuality !== 'off';
    renderer.shadowMap.enabled = shadowOn;
    World.setShadowQuality(CONFIG.shadowQuality);
    City.setShadows(shadowOn);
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
    const rawDt = Math.max(0, (now - lastTime) / 1000);
    const dt = Math.min(0.05, rawDt);
    lastTime = now;

    Player.update(dt, camera);
    const st = Player.getState();
    World.update(camera, st.position);
    City.update(st.position, CONFIG.drawDistance + 60, dt);
    renderer.render(scene, camera);
    adapt(rawDt);

    frames++;
    fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      currentFps = Math.round(frames / fpsTimer);
      frames = 0;
      fpsTimer = 0;
      UI.updateStatus(st.isFlying, st.altitude, currentFps, renderer.info.render.calls, Controls.touchCount());
    }
  }

  init();
})();
