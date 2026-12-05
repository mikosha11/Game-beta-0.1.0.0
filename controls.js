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
  const holdIds = { ascend: null, descend: null };
  const END_EVENTS = ['pointerup', 'pointercancel', 'lostpointercapture'];

  let joyZone, joyBase, joyStick, lookLayer;
  let btnFly, btnUp, btnDown;
  const maxRadius = 42;
  const STICK_HOME = 'translate(-50%, -50%)';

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
      joyStick.style.transform = STICK_HOME;
    };

    END_EVENTS.forEach((t) => joyZone.addEventListener(t, resetJoy));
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
      e.preventDefault();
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

    END_EVENTS.forEach((t) => lookLayer.addEventListener(t, resetLook));
  }

  function bindButtons() {
    btnFly.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (state.onToggleFly) state.onToggleFly();
    });

    const bindHold = (el, key) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (holdIds[key] !== null) return;
        holdIds[key] = e.pointerId;
        safeCapture(el, e.pointerId);
        state[key] = true;
        el.classList.add('down');
      });
      const release = (e) => {
        if (e.pointerId !== holdIds[key]) return;
        holdIds[key] = null;
        state[key] = false;
        el.classList.remove('down');
      };
      END_EVENTS.forEach((t) => el.addEventListener(t, release));
    };

    bindHold(btnUp, 'ascend');
    bindHold(btnDown, 'descend');
  }

  function releaseAltButtons() {
    holdIds.ascend = null;
    holdIds.descend = null;
    state.ascend = false;
    state.descend = false;
    if (btnUp) btnUp.classList.remove('down');
    if (btnDown) btnDown.classList.remove('down');
  }

  function resetAll() {
    joyPointerId = null;
    lookPointerId = null;
    state.moveX = 0;
    state.moveY = 0;
    state.lookDeltaX = 0;
    state.lookDeltaY = 0;
    releaseAltButtons();
    if (joyStick) joyStick.style.transform = STICK_HOME;
  }

  function consumeLookDelta() {
    const dx = state.lookDeltaX;
    const dy = state.lookDeltaY;
    state.lookDeltaX = 0;
    state.lookDeltaY = 0;
    return { dx, dy };
  }

  return { init, state, consumeLookDelta, resetAll, releaseAltButtons };
})();
