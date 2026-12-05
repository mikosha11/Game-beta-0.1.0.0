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

  const active = new Map();
  const holdCount = Object.create(null);
  const taps = Object.create(null);
  const touchDown = new Set();
  let joyId = null;
  let joyZone, joyBase, joyStick, lookLayer;
  const maxRadius = 42;
  const STICK_HOME = 'translate(-50%, -50%)';

  function safeCapture(el, id) {
    try { el.setPointerCapture(id); } catch (_) {}
  }

  function safeRelease(el, id) {
    try {
      if (el.hasPointerCapture && el.hasPointerCapture(id)) el.releasePointerCapture(id);
    } catch (_) {}
  }

  function classify(target) {
    if (!target || !target.closest) return null;
    if (target.closest('#settings-modal')) return null;
    const hold = target.closest('[data-hold]');
    if (hold) return { role: 'hold', el: hold, name: hold.dataset.hold };
    const tap = target.closest('[data-tap]');
    if (tap) return { role: 'tap', el: tap, name: tap.dataset.tap };
    if (target.closest('#joystick-zone')) return { role: 'joy', el: joyZone };
    if (target.closest('#look-layer')) return { role: 'look', el: lookLayer };
    return null;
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

  function onDown(e) {
    touchDown.add(e.pointerId);
    if (active.has(e.pointerId)) return;
    const c = classify(e.target);
    if (!c) return;
    if (e.cancelable) e.preventDefault();
    if (c.role === 'joy') {
      if (joyId !== null) return;
      joyId = e.pointerId;
    }
    active.set(e.pointerId, { role: c.role, el: c.el, name: c.name, x: e.clientX, y: e.clientY });
    safeCapture(c.el, e.pointerId);

    if (c.role === 'joy') {
      updateJoystick(e.clientX, e.clientY);
    } else if (c.role === 'hold') {
      holdCount[c.name] = (holdCount[c.name] || 0) + 1;
      state[c.name] = true;
      c.el.classList.add('down');
    } else if (c.role === 'tap') {
      c.el.classList.add('down');
      const fn = taps[c.name];
      if (fn) fn();
    }
  }

  function onMove(e) {
    const a = active.get(e.pointerId);
    if (!a) return;
    if (a.role === 'joy') {
      updateJoystick(e.clientX, e.clientY);
    } else if (a.role === 'look') {
      state.lookDeltaX += e.clientX - a.x;
      state.lookDeltaY += e.clientY - a.y;
      a.x = e.clientX;
      a.y = e.clientY;
    }
  }

  function release(id) {
    const a = active.get(id);
    if (!a) return;
    active.delete(id);
    safeRelease(a.el, id);
    if (a.role === 'joy') {
      joyId = null;
      state.moveX = 0;
      state.moveY = 0;
      joyStick.style.transform = STICK_HOME;
    } else if (a.role === 'hold') {
      const n = (holdCount[a.name] || 1) - 1;
      holdCount[a.name] = n < 0 ? 0 : n;
      if (n <= 0) {
        state[a.name] = false;
        a.el.classList.remove('down');
      }
    } else if (a.role === 'tap') {
      a.el.classList.remove('down');
    }
  }

  function onUp(e) {
    touchDown.delete(e.pointerId);
    release(e.pointerId);
  }

  function onLostCapture(e) {
    release(e.pointerId);
  }

  function releaseAll() {
    Array.from(active.keys()).forEach(release);
    active.clear();
    touchDown.clear();
    joyId = null;
    for (const k in holdCount) holdCount[k] = 0;
    state.moveX = 0;
    state.moveY = 0;
    state.lookDeltaX = 0;
    state.lookDeltaY = 0;
    state.ascend = false;
    state.descend = false;
    document.querySelectorAll('.down').forEach((el) => el.classList.remove('down'));
    if (joyStick) joyStick.style.transform = STICK_HOME;
  }

  function releaseHolds(names) {
    Array.from(active.entries()).forEach(([id, a]) => {
      if (a.role === 'hold' && names.indexOf(a.name) >= 0) release(id);
    });
    names.forEach((n) => {
      holdCount[n] = 0;
      state[n] = false;
    });
  }

  function init(onToggleFly) {
    state.onToggleFly = onToggleFly;
    taps.fly = onToggleFly;
    joyZone = document.getElementById('joystick-zone');
    joyBase = document.getElementById('joystick-base');
    joyStick = document.getElementById('joystick-stick');
    lookLayer = document.getElementById('look-layer');

    document.addEventListener('pointerdown', onDown, { passive: false });
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('pointercancel', onUp, { passive: true });
    document.addEventListener('lostpointercapture', onLostCapture, { passive: true });

    const allUp = (e) => {
      if (e.touches && e.touches.length === 0) releaseAll();
    };
    document.addEventListener('touchend', allUp, { passive: true });
    document.addEventListener('touchcancel', allUp, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (e.target.closest && e.target.closest('#settings-panel')) return;
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) =>
      document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
    document.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('blur', releaseAll);
    window.addEventListener('pagehide', releaseAll);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) releaseAll();
    });
  }

  function consumeLookDelta() {
    const dx = state.lookDeltaX;
    const dy = state.lookDeltaY;
    state.lookDeltaX = 0;
    state.lookDeltaY = 0;
    return { dx, dy };
  }

  return {
    init,
    state,
    taps,
    consumeLookDelta,
    resetAll: releaseAll,
    releaseAll,
    releaseAltButtons: () => releaseHolds(['ascend', 'descend']),
    releaseHolds,
    isHeld: (name) => !!holdCount[name],
    touchCount: () => touchDown.size,
    activeCount: () => active.size
  };
})();
