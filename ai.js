// Moonlit Shadow — original guard senses and search patterns.

export const KINDS = {
  spear: { label: 'Guard', range: 15, fov: 33, hear: 1, walk: 1.6, chase: 5.4, rise: 1, color: 0x3a5d9a },
  archer: { label: 'Archer', range: 21, fov: 26, hear: 0.85, walk: 1.35, chase: 4.1, rise: 0.92, color: 0x3d6b4a },
  dog: { label: 'Hound', range: 9, fov: 52, hear: 1.85, walk: 2.5, chase: 6.8, rise: 1.2, color: 0x6a4a32 },
  elite: { label: 'Elite', range: 17.5, fov: 38, hear: 1.1, walk: 1.7, chase: 5.9, rise: 1.28, color: 0x6a2430 },
  boss: { label: 'Rice Lord', range: 16, fov: 40, hear: 1.15, walk: 1.55, chase: 5.2, rise: 1.35, color: 0x4a2030 }
};

export function kindOf(name) {
  return KINDS[name] || KINDS.spear;
}

export function searchRing(x, z, n = 4, radius = 3.4) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.55;
    pts.push([x + Math.cos(a) * radius, z + Math.sin(a) * radius]);
  }
  pts.push([x + radius * 0.35, z - radius * 1.15], [x - radius * 0.9, z + radius * 0.4]);
  return pts;
}

export function investigatePoint(kind, lastSeen, self) {
  const dx = lastSeen.x - self.x, dz = lastSeen.z - self.z;
  const d = Math.hypot(dx, dz) || 1;
  const lead = kind === 'dog' ? 1.6 : kind === 'elite' ? 1.1 : 0.7;
  return { x: lastSeen.x + (dx / d) * lead, z: lastSeen.z + (dz / d) * lead };
}

export function spreadRadius(kind) {
  return kind === 'dog' ? 24 : kind === 'elite' ? 20 : 16;
}
