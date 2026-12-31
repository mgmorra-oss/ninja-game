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
      if (hit == null || hit < 0.05) continue;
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
