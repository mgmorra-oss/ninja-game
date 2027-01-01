// Moonlit Shadow — original ninja tools and a small loadout.
// Names are descriptive English with Japanese labels. No borrowed item names.

export const TOOLS = {
  pebble: { id: 'pebble', jp: '小石', en: 'Pebble', max: 5, hint: 'Throw to pull a patrol off its route.' },
  caltrop: { id: 'caltrop', jp: '撒菱', en: 'Caltrops', max: 3, hint: 'Scatter behind you. Pursuers stumble.' },
  smoke: { id: 'smoke', jp: '煙玉', en: 'Smoke bomb', max: 2, hint: 'Break sight and drop suspicion.' },
  rice: { id: 'rice', jp: '毒飯', en: 'Poisoned rice', max: 2, hint: 'A hungry guard or hound will stop to eat.' },
  star: { id: 'star', jp: '手裏剣', en: 'Shuriken', max: 4, hint: 'A thrown blade for a loud, direct hit.' },
  kunai: { id: 'kunai', jp: '苦無', en: 'Kunai', max: 4, hint: 'A quieter throw. Nearby guards barely hear it.' },
  sticky: { id: 'sticky', jp: '粘着玉', en: 'Sticky bomb', max: 2, hint: 'Sticks, then bursts and stuns anyone close.' },
  decoy: { id: 'decoy', jp: '風鈴', en: 'Wind chime', max: 2, hint: 'A ringing lure that draws a search.' },
  coin: { id: 'coin', jp: '銭', en: 'Coin', max: 4, hint: 'A small toss. Guards look toward the clink.' }
};

export const LOADOUT_IDS = ['pebble', 'caltrop', 'smoke', 'rice', 'star', 'kunai', 'sticky', 'decoy', 'coin'];

export function defaultLoadout() {
  return ['pebble', 'smoke', 'star'];
}

export function clampLoadout(list) {
  const seen = new Set();
  const out = [];
  for (const id of list || []) {
    if (!TOOLS[id] || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= 3) break;
  }
  if (!out.length) return defaultLoadout();
  return out;
}

export function ammoFor(loadout) {
  const ammo = {};
  for (const id of loadout) ammo[id] = TOOLS[id].max;
  return ammo;
}
