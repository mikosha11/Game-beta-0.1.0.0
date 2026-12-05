window.Controls = (function () {
  const state = {
    moveX: 0,
    moveY: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
    ascend: false,
    descend: false,
    onToggleFly: null
  };

  let joyPointerId = null;
  let lookPointerId = null;
  let lookLastX = 0;
  let lookLastY = 0;

  let joyZone, joyBase, joyStick, lookLayer;
  let btnFly, btnUp, btnDown;
  const maxRadius = 42;

  function init(onToggleFly) {
    state.onToggleFly = onToggleFly;
    joyZone = document.getElementById('joystick-zone');
    joyBase = document.getElementById('joystick-base');
    joyStick = document.getElementById('joystick-stick');
    lookLayer = document.getElementById('look-layer');
    btnFly = document.getElementById('btn-fly');
    btnUp = document.getElementById('btn-up');
    btnDown = document.getElementById('btn-down');

    bindJoystick();
    bindLook();
    bindButtons();
  }

  function safeCapture(el, pointerId) {
    try {
      el.setPointerCapture(pointerId);
    } catch (_) {}
  }

  function bindJoystick() {
    joyZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (joyPointerId !== null) return;
      joyPointerId = e.pointerId;
      safeCapture(joyZone, e.pointerId);
      updateJoystick(e.clientX, e.clientY);
    });

    joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return;
      e.preventDefault();
      updateJoystick(e.clientX, e.clientY);
    });

    const resetJoy = (e) => {
      if (e.pointerId !== joyPointerId) return;
      joyPointerId = null;
      state.moveX = 0;
      state.moveY = 0;
      joyStick.style.transform = 'translate(-50%, -50%)';
    };

    joyZone.addEventListener('pointerup', resetJoy);
    joyZone.addEventListener('pointercancel', resetJoy);
  }

  function updateJoystick(clientX, clientY) {
    const rect = joyBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    joyStick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    state.moveX = dx / maxRadius;
    state.moveY = -dy / maxRadius;
  }

  function bindLook() {
    lookLayer.addEventListener('pointerdown', (e) => {
      if (lookPointerId !== null) return;
      lookPointerId = e.pointerId;
      lookLastX = e.clientX;
      lookLastY = e.clientY;
      safeCapture(lookLayer, e.pointerId);
    });

    lookLayer.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookPointerId) return;
      state.lookDeltaX += e.clientX - lookLastX;
      state.lookDeltaY += e.clientY - lookLastY;
      lookLastX = e.clientX;
      lookLastY = e.clientY;
    });

    const resetLook = (e) => {
      if (e.pointerId !== lookPointerId) return;
      lookPointerId = null;
    };

    lookLayer.addEventListener('pointerup', resetLook);
    lookLayer.addEventListener('pointercancel', resetLook);
  }

  function bindButtons() {
    btnFly.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (state.onToggleFly) state.onToggleFly();
    });

    const bindHold = (el, key) => {
      let activeId = null;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (activeId !== null) return;
        activeId = e.pointerId;
        safeCapture(el, e.pointerId);
        state[key] = true;
      });
      const release = (e) => {
        if (e.pointerId !== activeId) return;
        e.stopPropagation();
        activeId = null;
        state[key] = false;
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
    };

    bindHold(btnUp, 'ascend');
    bindHold(btnDown, 'descend');
  }

  function resetAll() {
    joyPointerId = null;
    lookPointerId = null;
    state.moveX = 0;
    state.moveY = 0;
    state.lookDeltaX = 0;
    state.lookDeltaY = 0;
    state.ascend = false;
    state.descend = false;
    if (joyStick) joyStick.style.transform = 'translate(-50%, -50%)';
  }

  function consumeLookDelta() {
    const dx = state.lookDeltaX;
    const dy = state.lookDeltaY;
    state.lookDeltaX = 0;
    state.lookDeltaY = 0;
    return { dx, dy };
  }

  return { init, state, consumeLookDelta, resetAll };
})();
