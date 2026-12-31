// Moonlit Shadow — kaginawa sequence, ledge hangs, and roof mantles.
import * as THREE from 'three';

const REACH = 0.34;
const TWIRL = 0.7;
const THROW = 0.4;
const CATCH = 0.2;
const PULL = 0.26;
const SWING = 0.95;
const MANTLE = 0.52;

const UP = new THREE.Vector3(0, 1, 0);

export function createGrappleRig(scene) {
  const pts = [];
  for (let i = 0; i < 22; i++) pts.push(new THREE.Vector3());
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xf0ddb0 }));
  line.visible = false;
  line.frustumCulled = false;
  line.userData.dyn = 1;
  scene.add(line);
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xb08958, roughness: 0.9, metalness: 0.02,
    emissive: 0x2a1c0c, emissiveIntensity: 0.08,
  });
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone())), 8, 0.034, 6, false), ropeMat);
  tube.visible = false;
  tube.frustumCulled = false;
  tube.castShadow = true;
  tube.userData.dyn = 1;
  scene.add(tube);
  const hook = new THREE.Group();
  hook.userData.dyn = 1;
  const steel = new THREE.MeshStandardMaterial({
    color: 0xe4eef4, roughness: 0.28, metalness: 0.72,
    emissive: 0x8aa0b0, emissiveIntensity: 0.55,
  });
  const hemp = new THREE.MeshStandardMaterial({ color: 0xc4ae86, roughness: 0.9, metalness: 0.02 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.42, 8), steel);
  hook.add(shaft);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 7, 12), steel);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.22;
  hook.add(ring);
  for (let i = 0; i < 3; i++) {
    const claw = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 6, 12, Math.PI * 0.78), steel);
    claw.rotation.y = (i / 3) * Math.PI * 2;
    claw.rotation.x = 1.05;
    claw.position.y = -0.16;
    hook.add(claw);
  }
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.1, 7), hemp);
  wrap.position.y = 0.26;
  hook.add(wrap);
  hook.scale.setScalar(1.85);
  hook.traverse((o) => { o.userData.dyn = 1; o.frustumCulled = false; });
  hook.visible = false;
  scene.add(hook);
  return { line, tube, hook, pts, geo, ropeMat };
}

function hideRig(rig) {
  rig.line.visible = false;
  if (rig.tube) rig.tube.visible = false;
  rig.hook.visible = false;
}

function colliderFor(target, colliders, missionId) {
  let best = null;
  for (const c of colliders) {
    if (c.mission && c.mission !== missionId) continue;
    if (c.gapCut) continue;
    if (target.x < c.minX - 0.45 || target.x > c.maxX + 0.45 || target.z < c.minZ - 0.45 || target.z > c.maxZ + 0.45) continue;
    const top = c.top || 0;
    if (top < 1.2) continue;
    if (target.y > top + 0.6 || target.y < (c.bot || 0) - 0.4) continue;
    if (!best || top < best.top) best = c;
  }
  return best;
}

export function edgeFor(target, from, colliders, missionId) {
  const c = colliderFor(target, colliders, missionId);
  if (!c) {
    return {
      point: target.clone(),
      stand: target.clone(),
      hang: new THREE.Vector3(from.x, Math.max(from.y, target.y - 1.4), from.z),
      nx: 0, nz: 1, top: target.y,
    };
  }
  const edges = [
    { x: c.minX, z: THREE.MathUtils.clamp(from.z, c.minZ + 0.4, c.maxZ - 0.4), nx: -1, nz: 0 },
    { x: c.maxX, z: THREE.MathUtils.clamp(from.z, c.minZ + 0.4, c.maxZ - 0.4), nx: 1, nz: 0 },
    { x: THREE.MathUtils.clamp(from.x, c.minX + 0.4, c.maxX - 0.4), z: c.minZ, nx: 0, nz: -1 },
    { x: THREE.MathUtils.clamp(from.x, c.minX + 0.4, c.maxX - 0.4), z: c.maxZ, nx: 0, nz: 1 },
  ];
  let pick = edges[0], bestD = Infinity;
  for (const e of edges) {
    const d = Math.hypot(e.x - from.x, e.z - from.z);
    if (d < bestD) { bestD = d; pick = e; }
  }
  const standX = pick.x - pick.nx * 0.78;
  const standZ = pick.z - pick.nz * 0.78;
  const top = localTop(c, standX);
  const lip = Math.max(top, localTop(c, pick.x));
  return {
    point: new THREE.Vector3(pick.x, lip + 0.04, pick.z),
    stand: new THREE.Vector3(standX, top, standZ),
    hang: new THREE.Vector3(pick.x + pick.nx * 1.14, lip - 1.22, pick.z + pick.nz * 1.14),
    nx: pick.nx, nz: pick.nz, top: lip,
  };
}

export function beginGrapple(P, target, edge) {
  P.grap = target.clone();
  P.hook = {
    phase: 'reach',
    t: 0,
    target: target.clone(),
    edge,
    hookPos: new THREE.Vector3(),
    start: P.pos.clone(),
    ropeLen: 0,
    vel: new THREE.Vector3(),
    spin: 0,
    trail: [],
  };
  P.vy = 0;
  P.vx *= 0.15;
  P.vz *= 0.15;
  P.ground = true;
  P.hug = null;
  P.ledge = null;
}

function handOf(P, hooks) {
  if (hooks && hooks.hand) return hooks.hand.clone();
  const face = P.face || 0;
  return new THREE.Vector3(
    P.pos.x + Math.sin(face) * 0.18 + Math.cos(face) * 0.22,
    P.pos.y + 1.18,
    P.pos.z + Math.cos(face) * 0.18 - Math.sin(face) * 0.22,
  );
}

function hipOf(P, hooks) {
  if (hooks && hooks.hip) return hooks.hip.clone();
  const face = P.face || 0;
  return new THREE.Vector3(
    P.pos.x - Math.cos(face) * 0.22,
    P.pos.y + 0.92,
    P.pos.z + Math.sin(face) * 0.22,
  );
}

function paintTube(rig, pts) {
  rig.geo.setFromPoints(pts);
  rig.geo.attributes.position.needsUpdate = true;
  rig.line.visible = false;
  if (!rig.tube) {
    rig.line.visible = true;
    return;
  }
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => p.clone()));
  const next = new THREE.TubeGeometry(curve, 28, 0.034, 6, false);
  rig.tube.geometry.dispose();
  rig.tube.geometry = next;
  rig.tube.visible = true;
  rig.tube.frustumCulled = false;
}

function setRope(rig, a, b, sag, spin) {
  const pts = rig.pts;
  for (let i = 0; i < pts.length; i++) {
    const u = i / (pts.length - 1);
    pts[i].lerpVectors(a, b, u);
    pts[i].y -= Math.sin(u * Math.PI) * sag;
    if (spin) {
      pts[i].x += Math.cos(spin) * 0.04 * Math.sin(u * Math.PI);
      pts[i].z += Math.sin(spin) * 0.04 * Math.sin(u * Math.PI);
    }
  }
  paintTube(rig, pts);
}

function setTwirlRope(rig, hand, hook, spin) {
  const pts = rig.pts;
  for (let i = 0; i < pts.length; i++) {
    const u = i / (pts.length - 1);
    pts[i].lerpVectors(hand, hook, u);
    const lift = Math.sin(u * Math.PI);
    pts[i].y += lift * 0.16;
    pts[i].x += Math.cos(spin || 0) * lift * 0.1;
    pts[i].z += Math.sin(spin || 0) * lift * 0.1;
  }
  paintTube(rig, pts);
}

function localTop(c, x) {
  if (c && c.h) return c.h(x);
  return (c && c.top) || 0;
}

function clearRise(edge) {
  return {
    x: edge.point.x + edge.nx * 1.14,
    z: edge.point.z + edge.nz * 1.14,
  };
}

function riseCurve(P, from, edge, u) {
  const clear = clearRise(edge);
  const lipY = Math.max(edge.top, edge.stand.y) + 0.18;
  if (u < 0.16) {
    const k = u / 0.16;
    const e = k * k * (3 - 2 * k);
    P.pos.x = from.x + (clear.x - from.x) * e;
    P.pos.z = from.z + (clear.z - from.z) * e;
    P.pos.y = from.y;
  } else if (u < 0.62) {
    const k = (u - 0.16) / 0.46;
    const e = k * k * (3 - 2 * k);
    P.pos.x = clear.x;
    P.pos.z = clear.z;
    P.pos.y = from.y + (lipY - from.y) * e;
  } else {
    const k = (u - 0.62) / 0.38;
    const e = k * k * (3 - 2 * k);
    P.pos.x = clear.x + (edge.stand.x - clear.x) * e;
    P.pos.z = clear.z + (edge.stand.z - clear.z) * e;
    P.pos.y = lipY + (edge.stand.y - lipY) * e + Math.sin(k * Math.PI) * 0.08;
  }
}

function aimHook(hook, dir) {
  if (dir.lengthSq() < 1e-6) return;
  hook.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
}

function finish(P, rig) {
  const stand = P.hook.edge.stand;
  P.pos.copy(stand);
  P.vy = 0; P.vx = 0; P.vz = 0;
  P.ground = true;
  P.grap = null;
  P.hook = null;
  P.landT = 0.22;
  P.camSettle = 0.55;
  hideRig(rig);
}

export function updateGrapple(dt, P, rig, hooks) {
  const H = P.hook;
  if (!H) return null;
  H.t += dt;
  const hand = handOf(P, hooks);
  const edge = H.edge;
  P.face = Math.atan2(edge.point.x - P.pos.x, edge.point.z - P.pos.z);

  if (H.phase === 'reach') {
    const u = Math.min(1, H.t / REACH);
    const ease = u * u * (3 - 2 * u);
    const hip = hipOf(P, hooks);
    H.hookPos.lerpVectors(hip, hand, ease);
    setRope(rig, hip, H.hookPos, 0.04, 0);
    rig.hook.visible = true;
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, new THREE.Vector3(Math.cos(P.face || 0) * 0.2, 1, -Math.sin(P.face || 0) * 0.2));
    if (H.t >= REACH) { H.phase = 'twirl'; H.t = 0; H.trail = []; hooks.sfx('rope'); }
  } else if (H.phase === 'twirl') {
    H.spin += dt * 11.2;
    const face = P.face || 0;
    const radius = 0.46;
    H.hookPos.set(
      hand.x + Math.cos(H.spin) * radius + Math.cos(face) * 0.12,
      Math.max(hand.y + 0.28, P.pos.y + 1.78) + Math.sin(H.spin * 2) * 0.08,
      hand.z + Math.sin(H.spin) * radius - Math.sin(face) * 0.12,
    );
    if (!H.trail) H.trail = [];
    H.trail.push(H.hookPos.clone());
    if (H.trail.length > 8) H.trail.shift();
    setTwirlRope(rig, hand, H.hookPos, H.spin);
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, new THREE.Vector3(-Math.sin(H.spin), 0.55, Math.cos(H.spin)));
    rig.hook.visible = true;
    if (H.t >= TWIRL) { H.phase = 'throw'; H.t = 0; H.throwFrom = H.hookPos.clone(); H.trail = []; hooks.sfx('grapple'); }
  } else if (H.phase === 'throw') {
    const u = Math.min(1, H.t / THROW);
    const ease = u * u * (3 - 2 * u);
    const prev = H.hookPos.clone();
    H.hookPos.lerpVectors(H.throwFrom, edge.point, ease);
    H.hookPos.y += Math.sin(u * Math.PI) * 1.55;
    setRope(rig, hand, H.hookPos, 0.32 * (1 - u), 0);
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, H.hookPos.clone().sub(prev).add(edge.point.clone().sub(H.hookPos).multiplyScalar(0.35)));
    rig.hook.visible = true;
    if (u >= 1) {
      H.phase = 'catch'; H.t = 0;
      H.hookPos.copy(edge.point);
      hooks.sfx('thunk');
      hooks.spark(edge.point);
      hooks.rumble(0.45, 0.2, 90);
    }
  } else if (H.phase === 'catch') {
    H.hookPos.copy(edge.point);
    setRope(rig, handOf(P, hooks), H.hookPos, 0.1 * (1 - H.t / CATCH), 0);
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, new THREE.Vector3(-edge.nx, -0.85, -edge.nz));
    rig.hook.visible = true;
    if (H.t >= CATCH) {
      H.phase = 'pull'; H.t = 0;
      H.ropeLen = Math.max(1.4, hand.distanceTo(edge.point));
      hooks.sfx('rope');
    }
  } else if (H.phase === 'pull') {
    const tug = Math.sin(Math.min(1, H.t / PULL) * Math.PI) * 0.16;
    P.pos.y += tug * dt * 4;
    H.hookPos.copy(edge.point);
    setRope(rig, handOf(P, hooks), H.hookPos, 0.02, 0);
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, new THREE.Vector3(-edge.nx, -0.85, -edge.nz));
    rig.hook.visible = true;
    if (H.t >= PULL) {
      H.phase = 'swing'; H.t = 0;
      P.ground = false;
      H.swingFrom = P.pos.clone();
      H.ropeLen = Math.max(1.6, P.pos.distanceTo(edge.point) * 0.92);
    }
  } else if (H.phase === 'swing') {
    if (!H.swingFrom) H.swingFrom = P.pos.clone();
    const u = Math.min(1, H.t / SWING);
    const ease = u * u * (3 - 2 * u);
    const ctrl = H.swingFrom.clone().lerp(edge.hang, 0.42);
    ctrl.y = Math.max(H.swingFrom.y + 1.55, edge.hang.y + 0.85);
    ctrl.x += edge.nx * 0.35;
    ctrl.z += edge.nz * 0.35;
    const a = H.swingFrom.clone().lerp(ctrl, ease);
    const b = ctrl.clone().lerp(edge.hang, ease);
    P.pos.lerpVectors(a, b, ease);
    P.ground = false;
    H.hookPos.copy(edge.point);
    setRope(rig, handOf(P, hooks), H.hookPos, 0.06 * (1 - ease), 0);
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, new THREE.Vector3(-edge.nx, -0.85, -edge.nz));
    rig.hook.visible = true;
    if (u >= 1) {
      P.pos.copy(edge.hang);
      H.phase = 'mantle'; H.t = 0;
      H.mantleFrom = P.pos.clone();
    }
  } else if (H.phase === 'mantle') {
    const u = Math.min(1, H.t / MANTLE);
    riseCurve(P, H.mantleFrom, edge, u);
    H.hookPos.copy(edge.point);
    setRope(rig, handOf(P, hooks), H.hookPos, 0.03, 0);
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, new THREE.Vector3(-edge.nx, -0.85, -edge.nz));
    rig.hook.visible = u < 0.42;
    if (u >= 0.42) hideRig(rig);
    if (u >= 1) {
      finish(P, rig);
      hooks.sfx('land');
      return 'done';
    }
  }
  return H.phase;
}

export function findLedge(P, colliders, missionId) {
  if (P.ground || P.grap || P.ledge || P.vy > 1.2 || (P.ledgeCool || 0) > 0) return null;
  let best = null, bestD = 0.78;
  for (const c of colliders) {
    if (c.mission && c.mission !== missionId) continue;
    if (c.gapCut) continue;
    const x = THREE.MathUtils.clamp(P.pos.x, c.minX, c.maxX);
    const z = THREE.MathUtils.clamp(P.pos.z, c.minZ, c.maxZ);
    const top = c.h ? c.h(x) : (c.top || 0);
    if (top < 1.15) continue;
    if (top < P.pos.y + 0.45 || top > P.pos.y + 2.05) continue;
    const dx = P.pos.x - x, dz = P.pos.z - z;
    const d = Math.hypot(dx, dz);
    const inside = P.pos.x > c.minX && P.pos.x < c.maxX && P.pos.z > c.minZ && P.pos.z < c.maxZ;
    if (inside || d > bestD || d < 0.02) continue;
    bestD = d;
    const nx = dx / d, nz = dz / d;
    best = {
      point: new THREE.Vector3(x, top, z),
      stand: new THREE.Vector3(x - nx * 0.62, top, z - nz * 0.62),
      hang: new THREE.Vector3(x + nx * 1.08, top - 1.22, z + nz * 1.08),
      nx, nz, top,
    };
  }
  return best;
}

export function beginMantle(P, edge) {
  P.ledge = null;
  const rise = Math.max(0.6, (edge.top || P.pos.y) - P.pos.y);
  P.mantle = { t: 0, from: P.pos.clone(), edge, dur: Math.min(0.92, MANTLE + rise * 0.08) };
  P.grap = edge.stand.clone();
  P.vy = 0; P.vx = 0; P.vz = 0;
  P.ground = false;
}

export function updateMantle(dt, P) {
  const M = P.mantle;
  if (!M) return false;
  M.t += dt;
  const u = Math.min(1, M.t / (M.dur || MANTLE));
  riseCurve(P, M.from, M.edge, u);
  P.face = Math.atan2(-M.edge.nx, -M.edge.nz);
  if (u >= 1) {
    P.pos.copy(M.edge.stand);
    P.mantle = null;
    P.grap = null;
    P.ground = true;
    P.vy = 0;
    P.landT = 0.18;
    P.camSettle = 0.45;
    return true;
  }
  return false;
}

export function dropLedge(P) {
  if (!P.ledge) return false;
  const nx = P.ledge.nx, nz = P.ledge.nz;
  P.ledge = null;
  P.ground = false;
  P.vy = -2.2;
  P.vx = nx * 1.6;
  P.vz = nz * 1.6;
  P.pos.x += nx * 0.28;
  P.pos.z += nz * 0.28;
  P.ledgeCool = 0.55;
  P.camSettle = 0.9;
  P.face = Math.atan2(nx, nz);
  return true;
}

export function liftParkourCam(pos, colliders, missionId) {
  let roof = 0;
  for (const c of colliders) {
    if (c.mission && c.mission !== missionId) continue;
    if (c.gapCut) continue;
    if (pos.x < c.minX - 0.35 || pos.x > c.maxX + 0.35 || pos.z < c.minZ - 0.35 || pos.z > c.maxZ + 0.35) continue;
    const local = c.h ? c.h(THREE.MathUtils.clamp(pos.x, c.minX, c.maxX)) : (c.top || 0);
    if (local < 1.2) continue;
    if (pos.y < local + 0.9) roof = Math.max(roof, local);
  }
  if (roof > 1.2 && pos.y < roof + 0.9) pos.y = roof + 1.18;
  return pos;
}

export function parkourShot(P) {
  const edge = (P.hook && P.hook.edge) || P.ledge || (P.mantle && P.mantle.edge);
  const phase = P.hook && P.hook.phase;
  const face = P.face || 0;
  const fx = Math.sin(face), fz = Math.cos(face);
  const rx = Math.cos(face), rz = -Math.sin(face);
  const climb = !!(P.ledge || P.mantle || phase === 'swing' || phase === 'mantle');
  if (climb && edge) {
    const tx = -edge.nz, tz = edge.nx;
    const mantle = !!(P.mantle || phase === 'mantle');
    return {
      pos: new THREE.Vector3(
        P.pos.x + edge.nx * 2.85 + tx * 2.7,
        Math.max(P.pos.y + 2.2, edge.top + (mantle ? 2.15 : 1.95)),
        P.pos.z + edge.nz * 2.85 + tz * 2.7,
      ),
      look: new THREE.Vector3(P.pos.x, P.pos.y + 1.18, P.pos.z),
    };
  }
  const close = phase === 'reach' || phase === 'twirl';
  const dist = close ? 3.7 : 4.05;
  const hook = P.hook && P.hook.hookPos;
  const look = new THREE.Vector3(P.pos.x, P.pos.y + 1.28, P.pos.z);
  if (hook) look.lerp(hook, close ? 0.22 : 0.16);
  return {
    pos: new THREE.Vector3(
      P.pos.x - fx * dist + rx * 1.85,
      P.pos.y + (phase === 'twirl' ? 2.05 : 1.78),
      P.pos.z - fz * dist + rz * 1.85,
    ),
    look,
  };
}

export function syncGrappleHand(P, rig, hand, hip) {
  if (!P.hook || !hand || !rig) return;
  const phase = P.hook.phase;
  if (phase === 'reach') {
    const u = Math.min(1, P.hook.t / REACH);
    const ease = u * u * (3 - 2 * u);
    const from = hip ? hip.clone() : hipOf(P);
    P.hook.hookPos.lerpVectors(from, hand, ease);
    setRope(rig, from, P.hook.hookPos, 0.04, 0);
    rig.hook.position.copy(P.hook.hookPos);
    rig.hook.visible = true;
  } else if (phase === 'twirl' || phase === 'throw' || phase === 'catch' || phase === 'pull' || phase === 'swing') {
    if (phase === 'twirl') setTwirlRope(rig, hand, P.hook.hookPos, P.hook.spin || 0);
    else setRope(rig, hand, P.hook.hookPos, phase === 'throw' ? 0.16 : 0.035, 0);
  } else if (phase === 'mantle' && rig.hook.visible) {
    setRope(rig, hand, P.hook.hookPos, 0.03, 0);
  }
}

export function climbableHug(P, colliders, missionId) {
  if (!P.hug || !P.hug.c) return null;
  const nx = P.hug.nx, nz = P.hug.nz;
  const ix = P.hug.x - nx * 0.55;
  const iz = P.hug.z - nz * 0.55;
  let roof = null;
  if (colliders) {
    for (const c of colliders) {
      if (c.mission && c.mission !== missionId) continue;
      if (!c.h || c.gapCut) continue;
      if (ix < c.minX - 0.2 || ix > c.maxX + 0.2 || iz < c.minZ - 0.2 || iz > c.maxZ + 0.2) continue;
      if (!roof || (c.top || 0) > (roof.top || 0)) roof = c;
    }
  }
  let edgeX = P.hug.x, edgeZ = P.hug.z;
  if (roof) {
    if (Math.abs(nx) >= Math.abs(nz)) edgeX = nx > 0 ? roof.maxX : roof.minX;
    else edgeZ = nz > 0 ? roof.maxZ : roof.minZ;
  }
  const standX = edgeX - nx * 0.78;
  const standZ = edgeZ - nz * 0.78;
  const top = roof ? roof.h(standX) : (P.hug.c.top || 0);
  const rise = top - P.pos.y;
  if (rise < 0.7 || rise > 4.8) return null;
  return {
    point: new THREE.Vector3(edgeX, top, edgeZ),
    stand: new THREE.Vector3(standX, top, standZ),
    hang: new THREE.Vector3(edgeX + nx * 1.14, P.pos.y, edgeZ + nz * 1.14),
    nx, nz, top,
  };
}

export { hideRig };
