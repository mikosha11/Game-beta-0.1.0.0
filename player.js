window.Player = (function () {
  const RADIUS = 0.45;
  const FLY_NEUTRAL_PITCH = 0.2;
  const FLY_DEADZONE = 0.06;
  const GRAVITY_SPEED = 25;
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let root = null;
  let rig = null;
  let yaw = 0;
  let pitch = 0.2;
  let isFlying = false;
  let lastFloor = 0;
  let phase = 0;
  let clock = 0;
  let run = 0, fly = 0, air = 0, lean = 0;

  const position = new THREE.Vector3(0, 0, 80);
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const flyDir = new THREE.Vector3();
  const mv = new THREE.Vector3();

  const C = {
    skin: 0xe9b98f, hair: 0x2a1b12, jacket: 0x1f6fb5, sleeve: 0x1a5c99,
    jeans: 0x2a3550, boot: 0x3a2f2a, sole: 0x15151a, belt: 0x2c2118,
    glove: 0x2b2b2f, pack: 0x3d4652, metal: 0xd7dbe0, glow: 0xff9a3c,
    strap: 0x1c1c22, lens: 0x8fe0ff, scarf: 0xd9392b
  };

  function makeMesh(builder, parent, mat) {
    const m = new THREE.Mesh(builder.build(), mat);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  function buildModel() {
    const B = GeoKit.Builder;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 12);
    const sph = (r, w, h, ps, pl, ts, tl) => new THREE.SphereGeometry(r, w || 14, h || 10, ps, pl, ts, tl);

    root = new THREE.Group();
    const body = new THREE.Group();
    body.position.y = 0.92;
    root.add(body);

    const t = new B();
    t.add(cyl(0.215, 0.17, 0.56, 14), { pos: [0, 0.29, 0], scale: [1, 1, 0.62], color: C.jacket });
    t.add(cyl(0.178, 0.178, 0.07, 14), { pos: [0, 0.02, 0], scale: [1, 1, 0.62], color: C.belt });
    t.add(cyl(0.17, 0.16, 0.14, 14), { pos: [0, -0.04, 0], scale: [1, 1, 0.62], color: C.jeans });
    t.add(new THREE.BoxGeometry(0.3, 0.38, 0.15), { pos: [0, 0.3, 0.16], color: C.pack });
    [-1, 1].forEach((s) => {
      t.add(cyl(0.055, 0.055, 0.16, 8), { pos: [s * 0.09, 0.08, 0.2], color: C.metal });
      t.add(sph(0.045, 8, 6), { pos: [s * 0.09, -0.02, 0.2], color: C.glow });
      t.add(sph(0.035, 8, 6), { pos: [s * 0.175, 0.78, 0], color: C.skin });
      t.add(sph(0.052, 10, 8), { pos: [s * 0.07, 0.8, -0.165], scale: [1, 0.8, 0.45], color: C.lens });
    });
    t.add(cyl(0.065, 0.07, 0.1, 8), { pos: [0, 0.6, 0], color: C.skin });
    t.add(sph(0.175, 16, 12), { pos: [0, 0.78, 0], scale: [1, 1.08, 0.98], color: C.skin });
    t.add(sph(0.03, 8, 6), { pos: [0, 0.76, -0.17], color: C.skin });
    t.add(sph(0.185, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), { pos: [0, 0.795, 0.012], color: C.hair });
    t.add(sph(0.17, 12, 8), { pos: [0, 0.74, 0.07], scale: [1, 0.9, 0.8], color: C.hair });
    t.add(cyl(0.178, 0.178, 0.055, 16), { pos: [0, 0.8, 0], color: C.strap });
    t.add(new THREE.TorusGeometry(0.105, 0.04, 8, 14), { pos: [0, 0.575, 0], rot: [Math.PI / 2, 0, 0], color: C.scarf });
    const torso = new THREE.Group();
    body.add(torso);
    makeMesh(t, torso, mat);

    const arms = [], legs = [];
    [-1, 1].forEach((s) => {
      const sh = new THREE.Group();
      sh.position.set(s * 0.265, 0.52, 0);
      torso.add(sh);
      const up = new B();
      up.add(sph(0.085, 10, 8), { color: C.jacket });
      up.add(cyl(0.07, 0.062, 0.3, 10), { pos: [0, -0.15, 0], color: C.jacket });
      makeMesh(up, sh, mat);
      const el = new THREE.Group();
      el.position.y = -0.3;
      sh.add(el);
      const lo = new B();
      lo.add(cyl(0.062, 0.05, 0.27, 10), { pos: [0, -0.135, 0], color: C.sleeve });
      lo.add(sph(0.066, 10, 8), { pos: [0, -0.29, 0], color: C.glove });
      makeMesh(lo, el, mat);
      arms.push({ s, sh, el });

      const hip = new THREE.Group();
      hip.position.set(s * 0.115, 0, 0);
      body.add(hip);
      const th = new B();
      th.add(cyl(0.1, 0.085, 0.46, 10), { pos: [0, -0.23, 0], color: C.jeans });
      makeMesh(th, hip, mat);
      const kn = new THREE.Group();
      kn.position.y = -0.46;
      hip.add(kn);
      const sn = new B();
      sn.add(cyl(0.08, 0.07, 0.38, 10), { pos: [0, -0.19, 0], color: C.jeans });
      sn.add(new THREE.BoxGeometry(0.14, 0.13, 0.3), { pos: [0, -0.4, -0.06], color: C.boot });
      sn.add(new THREE.BoxGeometry(0.15, 0.04, 0.31), { pos: [0, -0.455, -0.06], color: C.sole });
      makeMesh(sn, kn, mat);
      legs.push({ s, hip, kn });
    });

    const capeGeo = new THREE.PlaneGeometry(0.44, 0.85, 4, 8);
    capeGeo.translate(0, -0.425, 0);
    const capeMat = new THREE.MeshLambertMaterial({ color: lin(C.scarf), side: THREE.DoubleSide });
    const cape = new THREE.Mesh(capeGeo, capeMat);
    cape.castShadow = true;
    const capeG = new THREE.Group();
    capeG.position.set(0, 0.55, 0.14);
    capeG.add(cape);
    torso.add(capeG);
    const capeBase = Float32Array.from(capeGeo.attributes.position.array);

    return { body, torso, arms, legs, capeG, capeGeo, capeBase };
  }

  function buildFallback() {
    root = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.8, 10), new THREE.MeshLambertMaterial({ color: lin(0x0284c7) }));
    m.position.y = 0.9;
    m.castShadow = true;
    root.add(m);
    return null;
  }

  function init(scene) {
    try {
      rig = buildModel();
    } catch (e) {
      console.warn('Player model failed, fallback', e);
      rig = buildFallback();
    }
    scene.add(root);
  }

  function toggleFly() {
    isFlying = !isFlying;
    if (isFlying && position.y - lastFloor < 0.5) {
      position.y = lastFloor + 2.0;
    }
    return isFlying;
  }

  function animate(dt, horizSpeed, speed3d, grounded) {
    if (!rig) return;
    clock += dt;
    const k = Math.min(1, dt * 9);
    const wantRun = grounded && !isFlying ? clamp(horizSpeed / CONFIG.walkSpeed, 0, 1.2) : 0;
    run += (wantRun - run) * k;
    fly += ((isFlying ? 1 : 0) - fly) * Math.min(1, dt * 5);
    const wantAir = !isFlying && !grounded ? 1 : 0;
    air += (wantAir - air) * Math.min(1, dt * 8);
    const flySpeedRatio = clamp(speed3d / CONFIG.flySpeed, 0, 1.2);
    lean += ((isFlying ? 0.35 + 0.9 * flySpeedRatio : 0) - lean) * Math.min(1, dt * 4);

    phase += dt * (5 + 10 * run);
    const gnd = (1 - fly) * (1 - air);
    const swing = Math.sin(phase) * run * 0.95 * gnd;
    const bob = Math.abs(Math.sin(phase)) * 0.06 * run * gnd;
    const breathe = Math.sin(clock * 2.2) * 0.012;

    rig.body.position.y = 0.92 + bob - air * 0.05;
    rig.body.rotation.x = -(run * 0.14 * gnd + lean * fly);
    rig.body.rotation.z = -Controls.state.moveX * 0.35 * fly;
    rig.torso.scale.y = 1 + breathe;

    rig.legs.forEach((L) => {
      const sgn = L.s;
      const own = Math.max(0, Math.cos(phase + (sgn > 0 ? Math.PI : 0))) * run * gnd;
      L.hip.rotation.x = -swing * sgn + fly * 0.15 + air * (sgn > 0 ? 0.5 : -0.2);
      L.hip.rotation.z = sgn * (0.02 + air * 0.12);
      L.kn.rotation.x = -(0.1 * gnd + own) - fly * 0.25 - air * 0.6;
    });

    rig.arms.forEach((A) => {
      A.sh.rotation.x = swing * A.s * 0.85 + fly * 0.2 + air * 2.2;
      A.sh.rotation.z = A.s * (0.08 + 0.2 * fly + 0.5 * air);
      A.el.rotation.x = (0.25 + 0.9 * run) * gnd + 0.15 * fly + 0.4 * air;
    });

    const pa = rig.capeGeo.attributes.position;
    const arr = pa.array, base = rig.capeBase;
    const amp = 0.02 + 0.09 * (0.3 + run + fly * 1.2);
    for (let i = 0; i < arr.length; i += 3) {
      const vi = i / 3;
      const row = Math.floor(vi / 5);
      const f = row / 8;
      const x = base[i];
      arr[i + 2] = base[i + 2]
        + Math.sin(clock * 8 + row * 0.9 + x * 6) * amp * f
        + f * f * (0.05 + 0.2 * run + 0.3 * fly);
    }
    pa.needsUpdate = true;
    rig.capeGeo.computeVertexNormals();
    rig.capeG.rotation.x = -0.12 - 0.15 * fly;
  }

  function update(dt, camera) {
    const look = Controls.consumeLookDelta();
    yaw -= look.dx * CONFIG.lookSensitivity;
    pitch += look.dy * CONFIG.lookSensitivity;
    pitch = Math.max(-1.2, Math.min(1.25, pitch));

    const speed = isFlying ? CONFIG.flySpeed : CONFIG.walkSpeed;
    const mx = Controls.state.moveX;
    const my = Controls.state.moveY;

    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
    right.crossVectors(forward, upVec).normalize();

    mv.set(0, 0, 0);
    if (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05) {
      if (isFlying) {
        let a = -(pitch - FLY_NEUTRAL_PITCH);
        if (Math.abs(a) < FLY_DEADZONE) {
          a = 0;
        } else {
          a -= Math.sign(a) * FLY_DEADZONE;
        }
        flyDir.copy(forward).multiplyScalar(Math.cos(a)).addScaledVector(upVec, Math.sin(a));
        mv.addScaledVector(flyDir, my * speed * dt);
      } else {
        mv.addScaledVector(forward, my * speed * dt);
      }
      mv.addScaledVector(right, mx * speed * dt);
    }

    if (isFlying) {
      const vertSpeed = speed * 0.75;
      if (Controls.state.ascend) mv.y += vertSpeed * dt;
      if (Controls.state.descend) mv.y -= vertSpeed * dt;
    } else {
      mv.y -= GRAVITY_SPEED * dt;
    }

    const x0 = position.x, y0 = position.y, z0 = position.z;
    const dist = mv.length();
    const steps = Math.min(48, Math.max(1, Math.ceil(dist / 0.4)));
    const sx = mv.x / steps, sy = mv.y / steps, sz = mv.z / steps;
    let floor = 0;
    for (let i = 0; i < steps; i++) {
      const prevY = position.y;
      position.x += sx;
      position.y += sy;
      position.z += sz;
      floor = Collision.resolve(position, RADIUS, prevY);
      if (position.y < floor) position.y = floor;
    }
    lastFloor = floor;

    const dts = Math.max(dt, 1e-4);
    const horiz = Math.hypot(position.x - x0, position.z - z0) / dts;
    const total = Math.hypot(position.x - x0, position.y - y0, position.z - z0) / dts;
    const grounded = position.y - floor < 0.12;

    root.position.copy(position);
    root.rotation.y = yaw;
    animate(dt, horiz, total, grounded);

    const dd = CONFIG.cameraDistance;
    const horizD = Math.cos(pitch) * dd;
    const hx = position.x, hy = position.y + 1.5, hz = position.z;
    const camX = position.x + Math.sin(yaw) * horizD;
    const camZ = position.z + Math.cos(yaw) * horizD;
    const camY = Math.max(0.4, position.y + CONFIG.cameraHeight + Math.sin(pitch) * dd);
    const t = Collision.clipCamera(hx, hy, hz, camX, camY, camZ);

    camera.position.set(
      hx + (camX - hx) * t,
      Math.max(0.4, hy + (camY - hy) * t),
      hz + (camZ - hz) * t
    );
    camera.lookAt(hx, hy, hz);
  }

  function getState() {
    return { isFlying, altitude: Math.round(position.y), position };
  }

  return { init, toggleFly, update, getState };
})();
