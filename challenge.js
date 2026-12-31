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
    }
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
    }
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
    }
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
    }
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
