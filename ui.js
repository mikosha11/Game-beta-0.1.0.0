window.UI = (function () {
  const STORE_KEY = 'astana.cfg.v3';
  let statusBadge, btnFly, altButtons, modal;
  let setOverall, setGraphics, setShadows, setDraw, setWalk, setFly;
  let valDraw, valWalk, valFly;
  let onApplyGraphics = null;

  function clampNum(v, min, max, fallback) {
    return typeof v === 'number' && isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  }

  function loadSaved() {
    let s = null;
    try {
      s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    } catch (_) {}
    if (!s || typeof s !== 'object') return;
    if (s.overallQuality === 'custom' || CONFIG.presets[s.overallQuality]) CONFIG.overallQuality = s.overallQuality;
    if (CONFIG.pixelRatios[s.graphicsQuality]) CONFIG.graphicsQuality = s.graphicsQuality;
    if (s.shadowQuality in CONFIG.shadowSizes) CONFIG.shadowQuality = s.shadowQuality;
    CONFIG.drawDistance = clampNum(s.drawDistance, 80, 1000, CONFIG.drawDistance);
    CONFIG.walkSpeed = clampNum(s.walkSpeed, 5, 200, CONFIG.walkSpeed);
    CONFIG.flySpeed = clampNum(s.flySpeed, 15, 200, CONFIG.flySpeed);
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        overallQuality: CONFIG.overallQuality,
        graphicsQuality: CONFIG.graphicsQuality,
        shadowQuality: CONFIG.shadowQuality,
        drawDistance: CONFIG.drawDistance,
        walkSpeed: CONFIG.walkSpeed,
        flySpeed: CONFIG.flySpeed
      }));
    } catch (_) {}
  }

  function syncControls() {
    setOverall.value = CONFIG.overallQuality;
    setGraphics.value = CONFIG.graphicsQuality;
    setShadows.value = CONFIG.shadowQuality;
    setDraw.value = CONFIG.drawDistance;
    setWalk.value = CONFIG.walkSpeed;
    setFly.value = CONFIG.flySpeed;
    valDraw.textContent = `${CONFIG.drawDistance} м`;
    valWalk.textContent = `${CONFIG.walkSpeed} м/с`;
    valFly.textContent = `${CONFIG.flySpeed} м/с`;
  }

  function markCustom() {
    CONFIG.overallQuality = 'custom';
    setOverall.value = 'custom';
  }

  function init(applyCallback) {
    onApplyGraphics = applyCallback;
    statusBadge = document.getElementById('status-badge');
    btnFly = document.getElementById('btn-fly');
    altButtons = document.getElementById('alt-buttons');
    modal = document.getElementById('settings-modal');

    setOverall = document.getElementById('set-overall');
    setGraphics = document.getElementById('set-graphics');
    setShadows = document.getElementById('set-shadows');
    setDraw = document.getElementById('set-draw');
    setWalk = document.getElementById('set-walk');
    setFly = document.getElementById('set-fly');

    valDraw = document.getElementById('val-draw');
    valWalk = document.getElementById('val-walk');
    valFly = document.getElementById('val-fly');

    loadSaved();
    syncControls();

    const closeModal = () => modal.classList.add('hidden');
    Controls.taps.settings = () => {
      Controls.releaseAll();
      modal.classList.remove('hidden');
    };
    const closeBtn = document.getElementById('btn-close-settings');
    closeBtn.addEventListener('pointerdown', closeModal);
    closeBtn.addEventListener('click', closeModal);

    setOverall.addEventListener('change', () => {
      const p = CONFIG.presets[setOverall.value];
      if (!p) {
        CONFIG.overallQuality = 'custom';
        save();
        return;
      }
      CONFIG.overallQuality = setOverall.value;
      CONFIG.graphicsQuality = p.graphics;
      CONFIG.shadowQuality = p.shadows;
      CONFIG.drawDistance = p.drawDistance;
      syncControls();
      save();
      if (onApplyGraphics) onApplyGraphics();
    });

    setGraphics.addEventListener('change', () => {
      CONFIG.graphicsQuality = setGraphics.value;
      markCustom();
      save();
      if (onApplyGraphics) onApplyGraphics();
    });

    setShadows.addEventListener('change', () => {
      CONFIG.shadowQuality = setShadows.value;
      markCustom();
      save();
      if (onApplyGraphics) onApplyGraphics();
    });

    setDraw.addEventListener('input', () => {
      CONFIG.drawDistance = Number(setDraw.value);
      valDraw.textContent = `${CONFIG.drawDistance} м`;
      markCustom();
      if (onApplyGraphics) onApplyGraphics('fog');
    });
    setDraw.addEventListener('change', save);

    setWalk.addEventListener('input', () => {
      CONFIG.walkSpeed = Number(setWalk.value);
      valWalk.textContent = `${CONFIG.walkSpeed} м/с`;
    });
    setWalk.addEventListener('change', save);

    setFly.addEventListener('input', () => {
      CONFIG.flySpeed = Number(setFly.value);
      valFly.textContent = `${CONFIG.flySpeed} м/с`;
    });
    setFly.addEventListener('change', save);
  }

  function setFlyMode(isFlying) {
    btnFly.textContent = isFlying ? 'Посадка' : 'Взлёт';
    btnFly.classList.toggle('active', isFlying);
    altButtons.classList.toggle('hidden', !isFlying);
    if (!isFlying) Controls.releaseAltButtons();
  }

  function updateStatus(isFlying, altitude, fps, calls, touches) {
    const mode = isFlying ? 'Полёт' : 'Пешком';
    statusBadge.textContent = `${mode} • ${altitude} м • ${fps} FPS • ${calls} dc • T${touches}`;
  }

  return { init, setFlyMode, updateStatus };
})();
