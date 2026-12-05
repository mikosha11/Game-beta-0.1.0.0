window.Player = (function () {
  let mesh;
  let yaw = 0;
  let pitch = 0.2;
  let isFlying = false;

  const position = new THREE.Vector3(0, 0, 80);
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const flyDir = new THREE.Vector3();
  const FLY_NEUTRAL_PITCH = 0.2;
  const FLY_DEADZONE = 0.06;
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

  function init(scene) {
    const group = new THREE.Group();

    const bodyGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.3, 10);
    const bodyMat = new THREE.MeshLambertMaterial({ color: lin(0x0284c7) });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.85;
    body.castShadow = true;
    group.add(body);

    const headGeo = new THREE.SphereGeometry(0.32, 10, 10);
    const headMat = new THREE.MeshLambertMaterial({ color: lin(0xfde68a) });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.78;
    head.castShadow = true;
    group.add(head);

    const noseGeo = new THREE.BoxGeometry(0.2, 0.2, 0.4);
    const noseMat = new THREE.MeshLambertMaterial({ color: lin(0xffffff) });
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.position.set(0, 1.78, -0.35);
    group.add(nose);

    mesh = group;
    scene.add(mesh);
  }

  function toggleFly() {
    isFlying = !isFlying;
    if (isFlying && position.y < 1.5) {
      position.y = 2.0;
    }
    return isFlying;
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

    if (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05) {
      if (isFlying) {
        let a = -(pitch - FLY_NEUTRAL_PITCH);
        if (Math.abs(a) < FLY_DEADZONE) {
          a = 0;
        } else {
          a -= Math.sign(a) * FLY_DEADZONE;
        }
        flyDir.copy(forward).multiplyScalar(Math.cos(a)).addScaledVector(upVec, Math.sin(a));
        position.addScaledVector(flyDir, my * speed * dt);
      } else {
        position.addScaledVector(forward, my * speed * dt);
      }
      position.addScaledVector(right, mx * speed * dt);
    }

    if (isFlying) {
      const vertSpeed = speed * 0.75;
      if (Controls.state.ascend) position.y += vertSpeed * dt;
      if (Controls.state.descend) position.y -= vertSpeed * dt;
      if (position.y < 0) position.y = 0;
    } else if (position.y > 0) {
      position.y = Math.max(0, position.y - 25 * dt);
    }

    mesh.position.copy(position);
    mesh.rotation.y = yaw;

    const dist = CONFIG.cameraDistance;
    const horiz = Math.cos(pitch) * dist;
    const camX = position.x + Math.sin(yaw) * horiz;
    const camZ = position.z + Math.cos(yaw) * horiz;
    const camY = Math.max(0.4, position.y + CONFIG.cameraHeight + Math.sin(pitch) * dist);

    camera.position.set(camX, camY, camZ);
    camera.lookAt(position.x, position.y + 1.5, position.z);
  }

  function getState() {
    return { isFlying, altitude: Math.round(position.y), position };
  }

  return { init, toggleFly, update, getState };
})();
