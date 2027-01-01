// Moonlit Shadow — mission pressure: roof gaps, locked compounds, difficulty, and route rank.
// Original level rules. No third-party assets.

export const DIFFS = {
  easy: { id: 'easy', jp: '易', en: 'Easy', hp: 4, rise: 0.72, grace: 4.2, dog: 0.85, failAlert: 0, sight: 0.9 },
  normal: { id: 'normal', jp: '並', en: 'Normal', hp: 3, rise: 1, grace: 2.5, dog: 1.15, failAlert: 0, sight: 1 },
  master: { id: 'master', jp: '師範', en: 'Master', hp: 2, rise: 1.38, grace: 1.4, dog: 1.4, failAlert: 7.5, sight: 1.12 }
};

export function diffOf(id) {
  return DIFFS[id] || DIFFS.normal;
}

export const LAYOUTS = {
  village: {
    gaps: [[-36, -44], [-58, -66]],
    gate: { x: 0, z: -94.5, w: 16, d: 0.7, h: 3.4 },
    key: { x: -12.4, z: -68.5 },
    window: { x: 7.6, z: -94.5, w: 1.5 },
    routes: {
      roof: 'Roof line · fast, watched, gaps need the hook',
      ground: 'Street and grass · slower, dogs and lanterns',
      water: 'West alley crawl · quiet, a locked side window'
    },
    covers: [[-6.4, -22, 1.6, 1.1, 1.5], [6.6, -33, 1.5, 1.2, 1.4], [-6.8, -51, 1.8, 1.1, 1.6], [6.5, -63, 1.4, 1.3, 1.35], [-11.4, -40, 2.2, 0.45, 1.7], [11.2, -58, 2.1, 0.45, 1.7]]
  },
  castle: {
    gaps: [[-36, -44], [-58, -66]],
    gate: { x: 0, z: -96.5, w: 18, d: 0.8, h: 4.2 },
    key: { x: 13.2, z: -72 },
    window: { x: -8.2, z: -96.5, w: 1.6 },
    routes: {
      roof: 'Wall walk · archers cover the tiles',
      ground: 'Maple yard · elites and lanterns',
      water: 'West ditch · dogs hunt the scent'
    },
    covers: [[-6.6, -24, 1.7, 1.1, 1.55], [6.8, -38, 1.5, 1.2, 1.4], [-12.2, -52, 2.4, 0.5, 1.8], [12.4, -66, 2.2, 0.5, 1.7], [-6.4, -80, 1.6, 1.2, 1.5]]
  },
  temple: {
    gaps: [[-36, -44], [-58, -66]],
    gate: { x: 10.4, z: -72.2, w: 8.4, d: 0.7, h: 2.8 },
    key: { x: -9.6, z: -58 },
    window: { x: 6.4, z: -72.2, w: 1.4 },
    routes: {
      roof: 'Hall approach · lookouts on the tiles',
      ground: 'Bamboo path · hounds and mist',
      water: 'East ditch · wet, slow, fewer eyes'
    },
    covers: [[-6.5, -26, 1.6, 1.1, 1.45], [6.4, -44, 1.5, 1.2, 1.4], [-10.8, -62, 2.0, 0.45, 1.65], [5.8, -78, 1.7, 1.1, 1.5]]
  },
  harbor: {
    gaps: [[-36, -44], [-58, -66]],
    gate: { x: 12.6, z: -52.2, w: 7.2, d: 0.7, h: 2.6 },
    key: { x: -6.2, z: -44 },
    window: { x: 9.4, z: -52.2, w: 1.4 },
    routes: {
      roof: 'Warehouse roofs · rain and archers',
      ground: 'Quay · lanterns and the Rice Lord',
      water: 'Canal · quiet wade, dogs smell the bank'
    },
    covers: [[-4.8, -22, 1.5, 1.1, 1.35], [6.2, -36, 1.6, 1.2, 1.4], [-8.6, -58, 1.8, 0.5, 1.55], [8.4, -70, 1.7, 1.1, 1.45]]
  }
};

export function layoutOf(id) {
  return LAYOUTS[id] || LAYOUTS.village;
}

export function cutRoofGaps(colliders, roofMeshes, gaps) {
  for (const [z0, z1] of gaps) {
    const lo = Math.min(z0, z1), hi = Math.max(z0, z1);
    for (const c of colliders) {
      if (!c.h || c.gapCut) continue;
      const mid = (c.minZ + c.maxZ) * 0.5;
      if (mid > lo && mid < hi) {
        c.gapTop = c.top;
        c.gapH = c.h;
        c.top = 0;
        c.gapCut = true;
        if (c.h) c.h = () => 0;
      }
    }
    for (const m of roofMeshes) {
      const mid = m.position.z;
      if (mid > lo && mid < hi) m.visible = false;
    }
  }
}

export function restoreRoofs(colliders, roofMeshes) {
  for (const c of colliders) {
    if (!c.gapCut) continue;
    c.top = c.gapTop;
    if (c.gapH) c.h = c.gapH;
    c.gapCut = false;
  }
  for (const m of roofMeshes) m.visible = true;
}

export function routeRank(route, stats, won) {
  if (!won) return { jp: '捕縛', en: 'Caught', line: 'The dash never reached the gate.' };
  const used = route.roof > route.ground && route.roof > route.water ? 'roof' : route.water > route.ground ? 'water' : 'ground';
  if (stats.spotted === 0 && used !== 'roof') return { jp: '影道', en: 'Shadow road', line: 'Quiet route. The night kept the better reward.', used };
  if (used === 'roof' && stats.spotted === 0) return { jp: '屋根走り', en: 'Roof runner', line: 'You crossed the watched tiles without a shout.', used };
  if (used === 'roof') return { jp: '危うい屋根', en: 'Risky roof', line: 'Fast tiles, loud night. The safer road paid better.', used };
  return { jp: '夜道', en: 'Night road', line: 'You finished, but the street heard some of it.', used };
}
