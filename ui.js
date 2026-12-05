window.UI = (function () {
  let statusBadge, btnFly, altButtons, modal;
  let setOverall, setGraphics, setShadows, setDraw, setWalk, setFly;
  let valDraw, valWalk, valFly;
  let onApplyGraphics = null;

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

    document.getElementById('btn-settings').addEventListener('click', () => {
      Controls.resetAll();
      modal.classList.remove('hidden');
    });
    document.getElementById('btn-close-settings').addEventListener('click', () => {
      modal.classList.add('hidden');
    });

    setOverall.addEventListener('change', () => {
      const p = CONFIG.presets[setOverall.value];
      if (!p) return;
      CONFIG.overallQuality = setOverall.value;
      CONFIG.graphicsQuality = p.graphics;
      CONFIG.shadowQuality = p.shadows;
      CONFIG.drawDistance = p.drawDistance;

      setGraphics.value = p.graphics;
      setShadows.value = p.shadows;
      setDraw.value = p.drawDistance;
      valDraw.textContent = `${p.drawDistance} м`;
      if (onApplyGraphics) onApplyGraphics();
    });

    setGraphics.addEventListener('change', () => {
      CONFIG.graphicsQuality = setGraphics.value;
      if (onApplyGraphics) onApplyGraphics();
    });

    setShadows.addEventListener('change', () => {
      CONFIG.shadowQuality = setShadows.value;
      if (onApplyGraphics) onApplyGraphics();
    });

    setDraw.addEventListener('input', () => {
      CONFIG.drawDistance = Number(setDraw.value);
      valDraw.textContent = `${CONFIG.drawDistance} м`;
      if (onApplyGraphics) onApplyGraphics();
    });

    setWalk.addEventListener('input', () => {
      CONFIG.walkSpeed = Number(setWalk.value);
      valWalk.textContent = `${CONFIG.walkSpeed} м/с`;
    });

    setFly.addEventListener('input', () => {
      CONFIG.flySpeed = Number(setFly.value);
      valFly.textContent = `${CONFIG.flySpeed} м/с`;
    });
  }

  function setFlyMode(isFlying) {
    btnFly.textContent = isFlying ? 'Посадка' : 'Взлёт';
    btnFly.classList.toggle('active', isFlying);
    altButtons.classList.toggle('hidden', !isFlying);
  }

  function updateStatus(isFlying, altitude, fps) {
    const mode = isFlying ? 'Полёт' : 'Пешком';
    statusBadge.textContent = `${mode} • ${altitude} м • ${fps} FPS`;
  }

  return { init, setFlyMode, updateStatus };
})();
