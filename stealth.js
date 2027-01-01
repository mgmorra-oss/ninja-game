// Moonlit Shadow — original stealth sensing helpers.
// Light, shadow, grass, walls, and noise. No third-party assets.

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function lightAt(x, y, z, lanterns, colliders, moonDir) {
  let lit = 0.22;
  const mx = moonDir.x, my = moonDir.y, mz = moonDir.z;
  let moon = 0.55 + my * 0.2;
  for (const c of colliders) {
    if (c.top < y + 0.4) continue;
    if (x > c.minX - 0.4 && x < c.maxX + 0.4 && z > c.minZ - 0.4 && z < c.maxZ + 0.4 && y < c.top - 0.2) {
      moon *= 0.18;
      break;
    }
    const sx = x - mx * 6, sz = z - mz * 6;
    if (sx > c.minX && sx < c.maxX && sz > c.minZ && sz < c.maxZ && c.top > 2.2) {
      moon *= 0.42;
      break;
    }
  }
  lit += moon;
  for (const L of lanterns) {
    const lx = L.x ?? L.position?.x ?? 0, ly = L.y ?? L.position?.y ?? 0, lz = L.z ?? L.position?.z ?? 0;
    const dx = x - lx, dy = y + 1.1 - ly, dz = z - lz;
    const d = Math.hypot(dx, dy, dz);
    if (d < 7.5) lit += (1 - d / 7.5) * (L.power || 0.85);
  }
  return clamp(lit, 0.08, 1.35);
}

export const SURFACE_NOISE = {
  tatami: 0.42,
  wood: 0.78,
  stone: 1,
  gravel: 1.28,
  grass: 0.7,
  roof: 0.86,
  water: 1.35
};

export function surfaceAt(x, z, y, opts = {}) {
  if (opts.water) return 'water';
  if (y > 1.35) return 'roof';
  if (opts.tatami) return 'tatami';
  if (opts.wood) return 'wood';
  if (Math.abs(x) < 4.15 && z < 12 && z > -108) return 'stone';
  if (opts.grass) return 'grass';
  return 'gravel';
}

export function noiseOf(speed, crouch, ground, landing, wade, hug, surface = 'stone', crawl = false) {
  const mul = SURFACE_NOISE[surface] || 1;
  if (!ground && !landing) return (speed > 2 ? 0.18 : 0.04) * mul;
  if (landing) return (crawl ? 0.08 : crouch ? 0.22 : 0.72) * mul;
  if (crawl) return (speed > 0.28 ? 0.05 : 0.012) * mul;
  if (hug) return (speed > 0.4 ? 0.08 : 0.02) * mul;
  if (crouch) return (speed > 0.35 ? 0.1 : 0.02) * mul;
  if (wade) return (speed > 0.4 ? 0.55 : 0.12) * mul;
  if (speed > 5.2) return 0.85 * mul;
  if (speed > 2.4) return 0.42 * mul;
  if (speed > 0.4) return 0.22 * mul;
  return 0.03 * mul;
}

export function hearRange(noise) {
  return 2.2 + noise * 14;
}

export function inGrass(x, z) {
  return Math.abs(x) > 4.35 && Math.abs(x) < 33 && z < 12 && z > -120;
}

export function hideSpot(x, z, light) {
  return inGrass(x, z) || light < 0.38;
}

export function wallNear(pos, colliders, reach = 0.72) {
  let best = null, bestD = reach;
  for (const c of colliders) {
    if (c.beam) continue;
    if (c.top - pos.y < 1.4 || pos.y >= c.top - 0.2) continue;
    if (c.bot > pos.y + 1.6) continue;
    const cx = clamp(pos.x, c.minX, c.maxX);
    const cz = clamp(pos.z, c.minZ, c.maxZ);
    const dx = pos.x - cx, dz = pos.z - cz;
    const d = Math.hypot(dx, dz);
    if (d < bestD && d > 0.02) {
      bestD = d;
      const nx = dx / d, nz = dz / d;
      best = { c, d, nx, nz, x: cx, z: cz };
    }
  }
  return best;
}

export function cornerPeek(wall, pos, colliders) {
  if (!wall) return null;
  const c = wall.c;
  const alongX = Math.abs(wall.nx) < 0.5;
  const ends = alongX
    ? [[c.minX, pos.z], [c.maxX, pos.z]]
    : [[pos.x, c.minZ], [pos.x, c.maxZ]];
  let best = null, bestD = 1.35;
  for (const [ex, ez] of ends) {
    const d = Math.hypot(pos.x - ex, pos.z - ez);
    if (d < bestD) { bestD = d; best = { x: ex, z: ez, d }; }
  }
  if (!best) return null;
  const ox = best.x + wall.nx * 0.15 + (alongX ? Math.sign(best.x - (c.minX + c.maxX) / 2) * 0.55 : 0);
  const oz = best.z + wall.nz * 0.15 + (alongX ? 0 : Math.sign(best.z - (c.minZ + c.maxZ) / 2) * 0.55);
  return { x: ox, z: oz, side: alongX ? Math.sign(best.x - pos.x) : Math.sign(best.z - pos.z) };
}

export function visMul(light, crouch, grass, hug, airborneHigh, extra = {}) {
  let v = 0.38 + light * 0.78;
  if (crouch) v *= 0.62;
  if (extra.crawl) v *= 0.48;
  if (grass && (crouch || extra.crawl)) v *= 0.38;
  if (extra.bush && (crouch || extra.crawl)) v *= 0.42;
  if (extra.reed) v *= 0.28;
  if (extra.beam) v *= 0.34;
  if (hug) v *= extra.lean ? 0.82 : 0.68;
  if (airborneHigh) v *= extra.beam ? 0.7 : 0.55;
  if (light < 0.34) v *= 0.72;
  return clamp(v, 0.08, 1.28);
}

export function lightGem(light) {
  const t = clamp((light - 0.12) / 1.05, 0, 1);
  return { t, label: t < 0.28 ? '影 · Shadow' : t < 0.58 ? '薄明 · Dim' : '灯 · Lit' };
}

export function kiFrom(guards, pos) {
  let ki = 0, near = null, nearD = 1e9;
  for (const g of guards) {
    if (g.ko) continue;
    const d = Math.hypot(g.g.position.x - pos.x, g.g.position.z - pos.z);
    const w = clamp(1 - d / 22, 0, 1);
    const s = g.susp * w;
    if (s > ki) { ki = s; near = g; }
    if (d < nearD) { nearD = d; if (!near) near = g; }
  }
  return { ki, near, nearD };
}
