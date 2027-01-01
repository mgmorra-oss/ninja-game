// Moonlit Shadow — kaginawa sequence, ledge hangs, and roof mantles.
import * as THREE from 'three';
import { insideSolid, sphereSweep } from './camera.js?v=6';

const REACH = 0.28;
const TWIRL = 0.62;
const THROW = 0.46;
const CATCH = 0.18;
const PULL = 0.28;
const SWING = 0.92;
const MANTLE = 0.78;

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
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone())), 8, 0.032, 6, false), ropeMat);
  tube.visible = false;
  tube.frustumCulled = false;
  tube.castShadow = true;
  tube.userData.dyn = 1;
  scene.add(tube);
  const hook = new THREE.Group();
  hook.userData.dyn = 1;
  const steel = new THREE.MeshStandardMaterial({
    color: 0xf2f7fb, roughness: 0.22, metalness: 0.78,
    emissive: 0xb7c8d6, emissiveIntensity: 0.72,
  });
  const hemp = new THREE.MeshStandardMaterial({ color: 0xc4ae86, roughness: 0.9, metalness: 0.02 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.42, 8), steel);
  hook.add(shaft);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 7, 12), steel);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.22;
  hook.add(ring);
  for (let i = 0; i < 3; i++) {
    const claw = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 6, 12, Math.PI * 0.82), steel);
    claw.rotation.y = (i / 3) * Math.PI * 2;
    claw.rotation.x = 1.05;
    claw.position.y = -0.16;
    hook.add(claw);
  }
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.09, 7), hemp);
  wrap.position.y = 0.26;
  hook.add(wrap);
  hook.scale.setScalar(1.35);
  hook.traverse((o) => { o.userData.dyn = 1; o.frustumCulled = false; });
  hook.visible = false;
  scene.add(hook);

  const marker = new THREE.Group();
  marker.userData.dyn = 1;
  const markMat = new THREE.MeshBasicMaterial({ color: 0xff6a4a, transparent: true, opacity: 0.95, depthTest: false });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 28), markMat);
  halo.rotation.x = Math.PI / 2;
  marker.add(halo);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 20), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.95, depthTest: false }));
  inner.rotation.x = Math.PI / 2;
  marker.add(inner);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.45, 6), new THREE.MeshBasicMaterial({ color: 0xffb08a, transparent: true, opacity: 0.9, depthTest: false }));
  beam.position.y = 0.72;
  marker.add(beam);
  const pip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8, depthTest: false }));
  marker.add(pip);
  marker.visible = false;
  marker.renderOrder = 8;
  scene.add(marker);

  return { line, tube, hook, pts, geo, ropeMat, marker };
}

function hideRig(rig) {
  rig.line.visible = false;
  if (rig.tube) rig.tube.visible = false;
  rig.hook.visible = false;
  if (rig.marker) rig.marker.visible = false;
}

export function setGrappleMarker(rig, edge) {
  if (!rig || !rig.marker) return;
  if (!edge) {
    rig.marker.visible = false;
    return;
  }
  rig.marker.visible = true;
  rig.marker.position.copy(edge.point);
  rig.marker.rotation.set(0, Math.atan2(edge.nx || 0, edge.nz || 1), 0);
}

function colliderFor(target, colliders, missionId) {
  let roof = null;
  let roofScore = Infinity;
  let best = null;
  for (const c of colliders) {
    if (c.mission && c.mission !== missionId) continue;
    if (c.gapCut) continue;
    if (target.x < c.minX - 0.7 || target.x > c.maxX + 0.7 || target.z < c.minZ - 0.7 || target.z > c.maxZ + 0.7) continue;
    const top = c.top || 0;
    if (top < 1.2) continue;
    if (c.h) {
      const lip = localTop(c, THREE.MathUtils.clamp(target.x, c.minX, c.maxX));
      // A hit anywhere on the wall under this roof belongs to the overhanging eave, even low on the wall.
      if (target.y > lip + 1.6 || target.y < -0.4) continue;
      const score = Math.abs(Math.min(target.y, lip) - lip) - 0.4;
      if (score < roofScore) { roofScore = score; roof = c; }
      continue;
    }
    if (target.y > top + 0.85 || target.y < (c.bot || 0) - 0.5) continue;
    if (!best || top < best.top) best = c;
  }
  if (roof) return roof;
  // Flat roofs sit on their own slab. A wall hit still belongs to the slab above that wall.
  let slab = null;
  let slabScore = Infinity;
  for (const c of colliders) {
    if (c.mission && c.mission !== missionId) continue;
    if (c.gapCut || c.h) continue;
    if ((c.top || 0) < 2.2) continue;
    if (target.x < c.minX - 0.35 || target.x > c.maxX + 0.35 || target.z < c.minZ - 0.35 || target.z > c.maxZ + 0.35) continue;
    if (target.y > c.top + 1.2 || target.y < c.top - 6.5) continue;
    const score = Math.abs(target.x - (c.minX + c.maxX) / 2) + Math.abs(target.z - (c.minZ + c.maxZ) / 2);
    if (score < slabScore) { slabScore = score; slab = c; }
  }
  return slab || best;
}

function localTop(c, x) {
  if (c && c.h) return c.h(x);
  return (c && c.top) || 0;
}

function roofLip(c, x, z) {
  const px = THREE.MathUtils.clamp(x, c.minX, c.maxX);
  if (c.h) return localTop(c, px);
  return Math.max(localTop(c, px), (c.top || 0) - 0.02);
}

export function edgeFor(target, from, colliders, missionId) {
  const c = colliderFor(target, colliders, missionId);
  if (!c) {
    const hangY = Math.max(from.y, target.y - 1.35);
    return {
      point: target.clone(),
      stand: target.clone(),
      hang: new THREE.Vector3(from.x, hangY, from.z),
      nx: 0, nz: 1, top: target.y, rope: true,
    };
  }

  const aimX = THREE.MathUtils.clamp(target.x, c.minX, c.maxX);
  const aimZ = THREE.MathUtils.clamp(target.z, c.minZ, c.maxZ);
  const edges = [
    { nx: -1, nz: 0, x: c.minX, z: THREE.MathUtils.clamp(aimZ, c.minZ + 0.28, c.maxZ - 0.28) },
    { nx: 1, nz: 0, x: c.maxX, z: THREE.MathUtils.clamp(aimZ, c.minZ + 0.28, c.maxZ - 0.28) },
    { nx: 0, nz: -1, x: THREE.MathUtils.clamp(aimX, c.minX + 0.28, c.maxX - 0.28), z: c.minZ },
    { nx: 0, nz: 1, x: THREE.MathUtils.clamp(aimX, c.minX + 0.28, c.maxX - 0.28), z: c.maxZ },
  ];
  let pick = edges[0];
  let bestD = Infinity;
  for (const e of edges) {
    const d = Math.hypot(e.x - aimX, e.z - aimZ);
    const facing = (from.x - e.x) * e.nx + (from.z - e.z) * e.nz;
    // Prefer the lip on the face that was hit, and the face the thrower is standing outside of.
    const score = d - Math.max(0, facing) * 0.35;
    if (score < bestD) { bestD = score; pick = e; }
  }
  const lip = roofLip(c, pick.x, pick.z);
  const standX = THREE.MathUtils.clamp(pick.x - pick.nx * 0.78, c.minX + 0.42, c.maxX - 0.42);
  const standZ = THREE.MathUtils.clamp(pick.z - pick.nz * 0.78, c.minZ + 0.42, c.maxZ - 0.42);
  const standY = localTop(c, standX);
  return {
    point: new THREE.Vector3(pick.x, lip + 0.03, pick.z),
    stand: new THREE.Vector3(standX, standY, standZ),
    hang: new THREE.Vector3(pick.x + pick.nx * 1.22, Math.max(0.12, lip - 1.48), pick.z + pick.nz * 1.22),
    nx: pick.nx, nz: pick.nz, top: lip, collider: c,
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
  P.mantle = null;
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

function liveHand(P, hooks) {
  return handOf(P, hooks);
}

function paintTube(rig, pts) {
  rig.geo.setFromPoints(pts);
  rig.geo.attributes.position.needsUpdate = true;
  rig.line.visible = false;
  if (!rig.tube) {
    rig.line.visible = true;
    return;
  }
  const span = pts[0].distanceTo(pts[pts.length - 1]);
  if (span < 0.04) {
    rig.tube.visible = false;
    return;
  }
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => p.clone()));
  const next = new THREE.TubeGeometry(curve, 28, 0.032, 6, false);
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
    pts[i].y += lift * 0.12;
    pts[i].x += Math.cos(spin || 0) * lift * 0.08;
    pts[i].z += Math.sin(spin || 0) * lift * 0.08;
  }
  paintTube(rig, pts);
}

function surfaceAt(edge, x) {
  if (edge.collider && edge.collider.h) return edge.collider.h(x);
  return edge.stand.y;
}

function clearRise(edge) {
  return {
    x: edge.point.x + edge.nx * 1.18,
    z: edge.point.z + edge.nz * 1.18,
  };
}

function riseCurve(P, from, edge, u) {
  const clear = clearRise(edge);
  const standSurf = surfaceAt(edge, edge.stand.x);
  const crest = Math.max(edge.top, standSurf) + 0.92;
  const ease = (k) => k * k * (3 - 2 * k);
  if (u < 0.52) {
    // Stay outside the lip until the feet are above the roof.
    const e = ease(u / 0.52);
    P.pos.x = from.x + (clear.x - from.x) * e;
    P.pos.z = from.z + (clear.z - from.z) * e;
    P.pos.y = from.y + (crest - from.y) * e;
  } else if (u < 0.84) {
    const e = ease((u - 0.52) / 0.32);
    P.pos.x = clear.x + (edge.stand.x - clear.x) * e;
    P.pos.z = clear.z + (edge.stand.z - clear.z) * e;
    const floor = surfaceAt(edge, P.pos.x) + 0.1;
    P.pos.y = Math.max(floor, crest + (standSurf + 0.1 - crest) * e);
  } else {
    const e = ease((u - 0.84) / 0.16);
    P.pos.x = edge.stand.x;
    P.pos.z = edge.stand.z;
    P.pos.y = (standSurf + 0.1) + (standSurf - (standSurf + 0.1)) * e;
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
  P.wasGround = true;
  P.ledgeCool = 0.55;
  P.grap = null;
  P.hook = null;
  P.landT = 0.22;
  P.camSettle = 0.55;
  hideRig(rig);
  if (rig.marker) rig.marker.visible = false;
}

export function updateGrapple(dt, P, rig, hooks) {
  const H = P.hook;
  if (!H) return null;
  H.t += dt;
  const hand = liveHand(P, hooks);
  const edge = H.edge;
  P.face = Math.atan2(edge.point.x - P.pos.x, edge.point.z - P.pos.z);
  if (rig.marker) {
    rig.marker.visible = H.phase !== 'mantle';
    rig.marker.position.copy(edge.point);
  }

  if (H.phase === 'reach') {
    const u = Math.min(1, H.t / REACH);
    H.hookPos.copy(hand);
    H.hookPos.y += 0.05;
    H.hookPos.x += Math.sin(P.face || 0) * 0.06;
    H.hookPos.z += Math.cos(P.face || 0) * 0.06;
    setRope(rig, hand, H.hookPos, 0.01, 0);
    rig.hook.visible = true;
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, new THREE.Vector3(0.05, 1, 0.02));
    if (H.t >= REACH) { H.phase = 'twirl'; H.t = 0; H.trail = []; hooks.sfx('rope'); }
  } else if (H.phase === 'twirl') {
    H.spin += dt * 11.2;
    const face = P.face || 0;
    const radius = 0.38;
    H.hookPos.set(
      hand.x + Math.cos(H.spin) * radius + Math.sin(face) * 0.08,
      hand.y + 0.22 + Math.sin(H.spin * 2) * 0.06,
      hand.z + Math.sin(H.spin) * radius + Math.cos(face) * 0.08,
    );
    setTwirlRope(rig, hand, H.hookPos, H.spin);
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, new THREE.Vector3(-Math.sin(H.spin), 0.55, Math.cos(H.spin)));
    rig.hook.visible = true;
    if (H.t >= TWIRL) {
      H.phase = 'throw'; H.t = 0;
      H.throwFrom = H.hookPos.clone();
      hooks.sfx('grapple');
    }
  } else if (H.phase === 'throw') {
    const u = Math.min(1, H.t / THROW);
    const ease = u * u * (3 - 2 * u);
    const prev = H.hookPos.clone();
    H.hookPos.lerpVectors(H.throwFrom, edge.point, ease);
    const dist = H.throwFrom.distanceTo(edge.point);
    H.hookPos.y += Math.sin(u * Math.PI) * Math.min(2.1, 0.55 + dist * 0.12);
    setRope(rig, hand, H.hookPos, 0.28 * (1 - u * 0.65), 0);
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
    setRope(rig, hand, H.hookPos, 0.08 * (1 - H.t / CATCH), 0);
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, new THREE.Vector3(-edge.nx, -0.85, -edge.nz));
    rig.hook.visible = true;
    if (H.t >= CATCH) {
      H.phase = 'pull'; H.t = 0;
      H.ropeLen = Math.max(1.4, hand.distanceTo(edge.point));
      H.pullFrom = P.pos.clone();
      hooks.sfx('rope');
    }
  } else if (H.phase === 'pull') {
    const u = Math.min(1, H.t / PULL);
    const tug = Math.sin(u * Math.PI);
    const dir = edge.point.clone().sub(P.pos);
    dir.y = 0;
    if (dir.lengthSq() > 1e-4) dir.normalize();
    P.pos.x = H.pullFrom.x + dir.x * tug * 0.18;
    P.pos.z = H.pullFrom.z + dir.z * tug * 0.18;
    P.pos.y = H.pullFrom.y + tug * 0.12;
    H.hookPos.copy(edge.point);
    setRope(rig, liveHand(P, hooks), H.hookPos, 0.02, 0);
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
    ctrl.y = Math.max(H.swingFrom.y + 1.35, edge.hang.y + 0.7);
    ctrl.x += edge.nx * 0.28;
    ctrl.z += edge.nz * 0.28;
    const a = H.swingFrom.clone().lerp(ctrl, ease);
    const b = ctrl.clone().lerp(edge.hang, ease);
    P.pos.lerpVectors(a, b, ease);
    P.ground = false;
    H.hookPos.copy(edge.point);
    setRope(rig, liveHand(P, hooks), H.hookPos, 0.04 * (1 - ease), 0);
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
    setRope(rig, liveHand(P, hooks), H.hookPos, 0.03, 0);
    rig.hook.position.copy(H.hookPos);
    aimHook(rig.hook, new THREE.Vector3(-edge.nx, -0.85, -edge.nz));
    rig.hook.visible = u < 0.42;
    if (u >= 0.42) {
      rig.line.visible = false;
      if (rig.tube) rig.tube.visible = false;
      rig.hook.visible = false;
    }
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
    if (c.beam || (c.mission && c.mission !== missionId)) continue;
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
      hang: new THREE.Vector3(x + nx * 0.92, Math.max(0.12, top - 1.62), z + nz * 0.92),
      nx, nz, top,
    };
  }
  return best;
}

export function beginMantle(P, edge) {
  P.ledge = null;
  const rise = Math.max(0.6, (edge.top || P.pos.y) - P.pos.y);
  P.mantle = { t: 0, from: P.pos.clone(), edge, dur: Math.min(1.05, MANTLE + rise * 0.06) };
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
    P.wasGround = true;
    P.ledgeCool = 0.45;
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

function roofAt(pos, colliders, missionId) {
  let roof = 0;
  for (const c of colliders) {
    if (c.mission && c.mission !== missionId) continue;
    if (c.gapCut) continue;
    if (pos.x < c.minX - 0.2 || pos.x > c.maxX + 0.2 || pos.z < c.minZ - 0.2 || pos.z > c.maxZ + 0.2) continue;
    const local = c.h ? c.h(THREE.MathUtils.clamp(pos.x, c.minX, c.maxX)) : (c.top || 0);
    if (local < 1.2) continue;
    if (pos.y < local + 0.55) roof = Math.max(roof, local);
  }
  return roof;
}

function pushOffRoof(pos, colliders, missionId, toward) {
  for (const c of colliders) {
    if (c.mission && c.mission !== missionId) continue;
    if (c.gapCut) continue;
    if (pos.x < c.minX - 0.15 || pos.x > c.maxX + 0.15 || pos.z < c.minZ - 0.15 || pos.z > c.maxZ + 0.15) continue;
    const local = c.h ? c.h(THREE.MathUtils.clamp(pos.x, c.minX, c.maxX)) : (c.top || 0);
    if (local < 1.2 || pos.y > local + 0.35) continue;
    const dx1 = pos.x - (c.minX - 0.55), dx2 = (c.maxX + 0.55) - pos.x;
    const dz1 = pos.z - (c.minZ - 0.55), dz2 = (c.maxZ + 0.55) - pos.z;
    const m = Math.min(dx1, dx2, dz1, dz2);
    if (toward) {
      pos.x += (toward.x - pos.x) * 0.35;
      pos.z += (toward.z - pos.z) * 0.35;
    }
    if (m === dx1) pos.x = c.minX - 0.62;
    else if (m === dx2) pos.x = c.maxX + 0.62;
    else if (m === dz1) pos.z = c.minZ - 0.62;
    else pos.z = c.maxZ + 0.62;
  }
  return pos;
}

export function liftParkourCam(pos, colliders, missionId, player) {
  const py = player ? player.y : pos.y;
  const roof = roofAt(pos, colliders, missionId);
  if (roof < 1.2) return pos;
  // Keep the shot with the ninja while they are still on the ground.
  // Lifting onto the roof here puts the camera over the tiles and loses the body.
  if (py < roof - 1.35) {
    pushOffRoof(pos, colliders, missionId, player);
    pos.y = Math.max(pos.y, py + 1.55);
    return pos;
  }
  if (pos.y < roof + 1.05) pos.y = roof + 1.22;
  return pos;
}

export function parkourShot(P) {
  const edge = (P.hook && P.hook.edge) || P.ledge || (P.mantle && P.mantle.edge);
  const phase = P.hook && P.hook.phase;
  const face = P.face || 0;
  const fx = Math.sin(face), fz = Math.cos(face);
  const rx = Math.cos(face), rz = -Math.sin(face);
  const climbing = !!(P.ledge || P.mantle || phase === 'swing' || phase === 'mantle');
  if (climbing && edge) {
    const tx = -edge.nz, tz = edge.nx;
    const mantle = !!(P.mantle || phase === 'mantle');
    const look = new THREE.Vector3(P.pos.x, P.pos.y + 1.18, P.pos.z);
    look.lerp(edge.point, mantle ? 0.18 : 0.28);
    return {
      pos: new THREE.Vector3(
        P.pos.x + edge.nx * 3.15 + tx * 2.35,
        Math.max(P.pos.y + 1.85, edge.top + (mantle ? 1.55 : 1.35)),
        P.pos.z + edge.nz * 3.15 + tz * 2.35,
      ),
      look,
    };
  }
  const hook = P.hook && P.hook.hookPos;
  // Pull back far enough that the ninja and the roof lip share the frame.
  const look = new THREE.Vector3(P.pos.x, P.pos.y + 1.2, P.pos.z);
  if (edge) look.lerp(edge.point, phase === 'throw' || phase === 'catch' || phase === 'pull' ? 0.46 : 0.38);
  else if (hook) look.lerp(hook, 0.28);
  const dist = phase === 'throw' ? 5.6 : 5.15;
  return {
    pos: new THREE.Vector3(
      P.pos.x - fx * dist + rx * 2.35,
      P.pos.y + 2.45,
      P.pos.z - fz * dist + rz * 2.35,
    ),
    look,
  };
}

function camSees(focus, pos, colliders, missionId) {
  if (insideSolid(pos, colliders, missionId, 0.28)) return false;
  const sweep = sphereSweep(focus, pos, colliders, missionId, 0.3);
  const want = focus.distanceTo(pos);
  return sweep.dist >= Math.min(want - 0.08, Math.max(1.25, want * 0.7));
}

export function placeParkourCam(P, colliders, missionId) {
  const shot = parkourShot(P);
  const edge = (P.hook && P.hook.edge) || P.ledge || (P.mantle && P.mantle.edge);
  const focus = new THREE.Vector3(P.pos.x, P.pos.y + 1.25, P.pos.z);
  const cands = [shot.pos.clone()];

  if (edge) {
    const tx = -edge.nz, tz = edge.nx;
    const ground = P.pos.y < (edge.top || 0) - 1.35;
    // Narrow alleys leave no room behind the thrower. Sit in the open strip
    // beside the eave and look across the ninja toward the lip.
    if (ground) {
      for (const side of [5.4, -5.4, 4.4, -4.4, 6.3, -6.3, 3.3, -3.3]) {
        for (const out of [1.35, 0.85, 1.9]) {
          cands.push(new THREE.Vector3(
            edge.point.x + edge.nx * out + tx * side,
            P.pos.y + 2.55,
            edge.point.z + edge.nz * out + tz * side,
          ));
        }
      }
    } else {
      for (const side of [2.35, -2.35, 3.1, -3.1]) {
        cands.push(new THREE.Vector3(
          P.pos.x + edge.nx * 2.8 + tx * side,
          Math.max(P.pos.y + 1.7, (edge.top || P.pos.y) + 1.15),
          P.pos.z + edge.nz * 2.8 + tz * side,
        ));
      }
    }
  }

  let best = null;
  for (let i = 0; i < cands.length; i++) {
    const cand = cands[i];
    liftParkourCam(cand, colliders, missionId, P.pos);
    if (!camSees(focus, cand, colliders, missionId)) continue;
    const flat = Math.hypot(cand.x - P.pos.x, cand.z - P.pos.z);
    const ground = P.pos.y < ((edge && edge.top) || 0) - 1.35;
    if (flat < 1.55 || flat > (ground ? 7.2 : 5.4)) continue;
    const wantFlat = ground ? 5.3 : 2.7;
    const score = (i === 0 && flat > 4.2 && flat < 6.4 ? 0.7 : 0) + Math.min(flat, 5.6) - Math.abs(flat - wantFlat) * 0.7;
    if (!best || score > best.score) best = { pos: cand, score };
  }

  const pos = best ? best.pos : shot.pos.clone();
  if (!best) liftParkourCam(pos, colliders, missionId, P.pos);
  return { pos, look: shot.look };
}

export function syncGrappleHand(P, rig, hand, hip) {
  if (!P.hook || !hand || !rig) return;
  const phase = P.hook.phase;
  if (phase === 'reach') {
    P.hook.hookPos.copy(hand);
    P.hook.hookPos.y += 0.05;
    setRope(rig, hand, P.hook.hookPos, 0.01, 0);
    rig.hook.position.copy(P.hook.hookPos);
    rig.hook.visible = true;
  } else if (phase === 'twirl' || phase === 'throw' || phase === 'catch' || phase === 'pull' || phase === 'swing') {
    if (phase === 'twirl') setTwirlRope(rig, hand, P.hook.hookPos, P.hook.spin || 0);
    else setRope(rig, hand, P.hook.hookPos, phase === 'throw' ? 0.16 : 0.03, 0);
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
    hang: new THREE.Vector3(edgeX + nx * 0.92, P.pos.y, edgeZ + nz * 0.92),
    nx, nz, top,
  };
}

export { hideRig };
