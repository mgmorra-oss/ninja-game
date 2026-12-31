// Moonlit Shadow — third-person spring arm.
// Sphere sweeps against mission boxes so the camera stays out of walls, roofs, and eaves.
import * as THREE from 'three';

const RADIUS = 0.34;

function expand(c, r) {
  return {
    minX: c.minX - r, maxX: c.maxX + r,
    minY: (c.bot || 0) - r, maxY: (c.top || 0) + r,
    minZ: c.minZ - r, maxZ: c.maxZ + r
  };
}

function rayBox(ox, oy, oz, dx, dy, dz, b, maxT) {
  let tmin = 0, tmax = maxT;
  const slabs = [
    [ox, dx, b.minX, b.maxX],
    [oy, dy, b.minY, b.maxY],
    [oz, dz, b.minZ, b.maxZ]
  ];
  for (const [o, d, min, max] of slabs) {
    if (Math.abs(d) < 1e-8) {
      if (o < min || o > max) return null;
      continue;
    }
    let t1 = (min - o) / d, t2 = (max - o) / d;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin;
}

function roofHeight(c, x) {
  if (!c.h) return c.top || 0;
  const px = Math.max(c.minX, Math.min(c.maxX, x));
  return c.h(px);
}

function insideRoof(p, c, radius) {
  if (p.x <= c.minX - radius || p.x >= c.maxX + radius || p.z <= c.minZ - radius || p.z >= c.maxZ + radius) return false;
  if (p.y <= (c.bot || 0) - radius) return false;
  return p.y < roofHeight(c, p.x) + Math.min(radius, 0.18);
}

function sweepRoof(from, dir, len, c, radius) {
  const steps = Math.max(6, Math.ceil(len / 0.16));
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * len;
    if (insideRoof({ x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t }, c, radius)) {
      return Math.max(0.42, t - 0.1);
    }
  }
  return null;
}

export function sphereSweep(from, to, colliders, missionId, radius = RADIUS) {
  const dir = to.clone().sub(from);
  const len = dir.length();
  if (len < 1e-4) return { dist: 0, hit: false };
  dir.multiplyScalar(1 / len);
  let best = len;
  let hit = false;
  for (const c of colliders) {
    if (c.mission && c.mission !== missionId) continue;
    if ((c.top || 0) < 0.45) continue;
    if (c.h) {
      const roofHit = sweepRoof(from, dir, len, c, radius);
      if (roofHit != null && roofHit < best) { best = roofHit; hit = true; }
      continue;
    }
    const t = rayBox(from.x, from.y, from.z, dir.x, dir.y, dir.z, expand(c, radius), len);
    if (t == null) continue;
    const dist = Math.max(0.42, t - 0.04);
    if (dist < best) { best = dist; hit = true; }
  }
  return { dist: best, hit, dir };
}

export function insideSolid(p, colliders, missionId, radius = RADIUS) {
  for (const c of colliders) {
    if (c.mission && c.mission !== missionId) continue;
    if ((c.top || 0) < 0.45) continue;
    if (c.h) {
      if (insideRoof(p, c, radius)) return c;
      continue;
    }
    if (p.x > c.minX - radius && p.x < c.maxX + radius && p.z > c.minZ - radius && p.z < c.maxZ + radius && p.y > (c.bot || 0) - radius && p.y < (c.top || 0) + radius) return c;
  }
  return null;
}

export function createCameraRig() {
  return { arm: 4.85, armVel: 0, fade: new Map() };
}

export function stepArm(rig, dt, want, minArm = 0.7) {
  const target = Math.max(minArm, want);
  // Pull in quickly, ease back out so leaving a wall does not snap.
  const freq = target < rig.arm - 0.02 ? 18 : 5.2;
  const zeta = 1;
  const acc = -freq * freq * (rig.arm - target) - 2 * zeta * freq * rig.armVel;
  rig.armVel += acc * dt;
  rig.arm += rig.armVel * dt;
  if (!Number.isFinite(rig.arm)) { rig.arm = target; rig.armVel = 0; }
  rig.arm = Math.max(minArm, rig.arm);
  return rig.arm;
}

function horizontal(pos, focus) {
  return Math.hypot(pos.x - focus.x, pos.z - focus.z);
}

export function clearView(focus, desired, colliders, missionId) {
  const side = new THREE.Vector3().subVectors(desired, focus);
  side.y = 0;
  if (side.lengthSq() < 1e-4) side.set(0, 0, 1);
  side.normalize();
  const right = new THREE.Vector3(-side.z, 0, side.x);
  const cands = [desired.clone()];
  for (const s of [-1.15, 1.15, -1.9, 1.9, -2.7, 2.7]) {
    const p = desired.clone().addScaledVector(right, s);
    p.y += 0.45;
    cands.push(p);
  }
  for (const yaw of [0.7, -0.7, 1.35, -1.35, 2.2, -2.2, Math.PI]) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const p = focus.clone();
    p.x += (side.x * c + right.x * s) * 2.4;
    p.z += (side.z * c + right.z * s) * 2.4;
    p.y = focus.y + 1.15;
    cands.push(p);
  }
  const lifted = desired.clone();
  lifted.y += 1.15;
  cands.push(lifted);
  let best = null;
  for (let i = 0; i < cands.length; i++) {
    const cand = cands[i];
    const sweep = sphereSweep(focus, cand, colliders, missionId, 0.36);
    const dir = cand.clone().sub(focus);
    const want = Math.max(0.2, dir.length());
    dir.multiplyScalar(1 / want);
    const pos = focus.clone().addScaledVector(dir, sweep.dist);
    if (insideSolid(pos, colliders, missionId, 0.3)) continue;
    const flat = horizontal(pos, focus);
    if (flat < 0.95) continue;
    const score = sweep.dist + flat * 0.35 - (i === 0 ? 0 : 0.2);
    if (!best || score > best.score) best = { pos, dist: sweep.dist, want, score };
  }
  if (best) return best;
  const back = focus.clone().addScaledVector(side, 1.45);
  back.y = focus.y + 0.85;
  return { pos: back, dist: focus.distanceTo(back), want: focus.distanceTo(back) };
}

export function keepFramed(pos, focus, yaw, colliders, missionId) {
  if (horizontal(pos, focus) >= 1.15 && !insideSolid(pos, colliders, missionId, 0.28)) return pos;
  const tries = [0, 0.8, -0.8, 1.6, -1.6, Math.PI];
  for (const turn of tries) {
    const a = yaw + turn;
    const next = pos.clone();
    next.x = focus.x - Math.sin(a) * 1.55;
    next.z = focus.z - Math.cos(a) * 1.55;
    next.y = Math.max(pos.y, focus.y + 0.55);
    if (!insideSolid(next, colliders, missionId, 0.28) && sphereSweep(focus, next, colliders, missionId, 0.32).dist > 1.2) return next;
  }
  return pos;
}

export function fadeOccluders(rig, cameraPos, focus, solids, dt) {
  const dir = focus.clone().sub(cameraPos);
  const len = dir.length();
  const seen = new Set();
  if (len > 0.2) {
    dir.multiplyScalar(1 / len);
    for (const mesh of solids) {
      if (!mesh.isMesh || !mesh.material) continue;
      const box = new THREE.Box3().setFromObject(mesh);
      const hit = rayBox(cameraPos.x, cameraPos.y, cameraPos.z, dir.x, dir.y, dir.z, {
        minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y, minZ: box.min.z, maxZ: box.max.z
      }, len - 0.35);
      const inside = cameraPos.x > box.min.x && cameraPos.x < box.max.x && cameraPos.y > box.min.y && cameraPos.y < box.max.y && cameraPos.z > box.min.z && cameraPos.z < box.max.z;
      if (!inside && (hit == null || hit < 0.05)) continue;
      seen.add(mesh);
      let state = rig.fade.get(mesh);
      if (!state) {
        const mat = mesh.material.clone();
        mat.transparent = true;
        state = { mesh, mat, base: mesh.material, opacity: 1 };
        mesh.material = mat;
        rig.fade.set(mesh, state);
      }
      state.opacity += (0.22 - state.opacity) * Math.min(1, dt * 10);
      state.mat.opacity = state.opacity;
      state.mat.depthWrite = state.opacity > 0.85;
    }
  }
  for (const [mesh, state] of rig.fade) {
    if (seen.has(mesh)) continue;
    state.opacity += (1 - state.opacity) * Math.min(1, dt * 8);
    state.mat.opacity = state.opacity;
    if (state.opacity > 0.98) {
      mesh.material = state.base;
      state.mat.dispose();
      rig.fade.delete(mesh);
    }
  }
}
