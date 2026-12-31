// Moonlit Shadow — original missions, ranks, and short ink-wash cards.
// Japanese titles are ordinary place words, not borrowed franchise names.

export const RANKS = [
  { id: 'kage', jp: '影の師', en: 'Shadow Master', test: (s) => s.spotted === 0 && s.kills <= 1 },
  { id: 'tsuki', jp: '月の達人', en: 'Moon Adept', test: (s) => s.spotted === 0 },
  { id: 'yoru', jp: '夜歩き', en: 'Night Walker', test: (s) => s.spotted <= 2 },
  { id: 'minarai', jp: '見習い', en: 'Apprentice', test: () => true }
];

export function rankForMission(stats, won) {
  if (!won) return { jp: '皿洗い', en: 'Dish-Washing Ninja', sub: 'Captured. The pots will not scrub themselves.' };
  const hit = RANKS.find((r) => r.test(stats)) || RANKS[RANKS.length - 1];
  const sub = hit.id === 'kage'
    ? 'Unseen, almost unused steel. The night kept your secret.'
    : hit.id === 'tsuki'
      ? 'No alarm. The moon is the only witness.'
      : hit.id === 'yoru'
        ? 'A few shouts. You still finished the work.'
        : 'Loud, but the objective is done. Walk quieter next time.';
  return { ...hit, sub };
}

export const MISSIONS = [
  {
    id: 'village',
    jp: '月下の町',
    en: 'Moonlit Village',
    unlock: 0,
    mood: 'moon',
    weather: 'clear',
    start: [0, 0, 6],
    brief: 'Steal back the pickled scroll from the far pagoda and leave by the town gate.',
    cards: [
      { jp: '月下の町', en: 'Moonlit Village', line: 'Lanterns burn along the machiya street. The scroll waits on the pagoda eave.' },
      { jp: '任務', en: 'The work', line: 'Take the scroll. Leave by the red gate. Do not wake the street.' }
    ],
    item: 'Scroll',
    objective: 'Grab the glowing scroll on the far pagoda',
    escape: 'Escape through the red town gate',
    guards: [
      { kind: 'spear', wps: [[-1.5, -14], [1.5, -40]] },
      { kind: 'archer', wps: [[2, -30], [-2, -62], [2, -62]] },
      { kind: 'spear', wps: [[0, -55], [0, -90]] },
      { kind: 'elite', wps: [[-10, -97], [10, -97], [10, -118], [-10, -118]] },
      { kind: 'dog', wps: [[3.3, -18], [3.3, -42], [-3.3, -42], [-3.3, -18]] },
      { kind: 'spear', wps: [[-13, -72], [-13, -88], [-6, -80]] }
    ]
  },
  {
    id: 'castle',
    jp: '城の影',
    en: 'Castle Shadow',
    unlock: 1,
    mood: 'maple',
    weather: 'wind',
    start: [0, 0, 4],
    brief: 'Cross the castle yard, take the clan seal from the keep, and slip back to the gate.',
    cards: [
      { jp: '城の影', en: 'Castle Shadow', line: 'Stone walls hold the keep. Maple leaves scrape the yard.' },
      { jp: '任務', en: 'The work', line: 'The seal sits where the scroll once glowed. Elites walk the inner court.' }
    ],
    item: 'Clan seal',
    objective: 'Take the clan seal from the keep',
    escape: 'Return to the town gate with the seal',
    guards: [
      { kind: 'spear', wps: [[-2, -16], [2, -36]] },
      { kind: 'archer', wps: [[3, -40], [-3, -78]] },
      { kind: 'spear', wps: [[0, -50], [0, -82]] },
      { kind: 'elite', wps: [[-10, -97], [10, -97], [10, -118], [-10, -118]] },
      { kind: 'dog', wps: [[4, -22], [4, -50], [-4, -50], [-4, -22]] },
      { kind: 'spear', wps: [[-12, -84], [-6, -96], [-12, -108]] }
    ]
  },
  {
    id: 'temple',
    jp: '竹林の寺',
    en: 'Bamboo Temple',
    unlock: 2,
    mood: 'blossom',
    weather: 'mist',
    start: [0, 0, 6],
    brief: 'Move through the bamboo, recover the temple blade, and leave before the hounds circle back.',
    cards: [
      { jp: '竹林の寺', en: 'Bamboo Temple', line: 'White blossoms and wet bamboo. The path is quieter than the street.' },
      { jp: '任務', en: 'The work', line: 'The blade rests on the temple eave. Hounds hunt by scent, not lantern light.' }
    ],
    item: 'Temple blade',
    objective: 'Recover the temple blade from the far eave',
    escape: 'Leave by the temple gate',
    guards: [
      { kind: 'spear', wps: [[-2, -28], [2, -58]] },
      { kind: 'archer', wps: [[-10, -50], [-10, -78], [-4, -64]] },
      { kind: 'spear', wps: [[0, -60], [0, -92]] },
      { kind: 'elite', wps: [[-8, -100], [8, -100], [8, -116], [-8, -116]] },
      { kind: 'dog', wps: [[3.2, -16], [3.2, -44], [-3.2, -44], [-3.2, -16]] },
      { kind: 'spear', wps: [[12, -70], [-12, -88], [8, -96]] }
    ]
  },
  {
    id: 'harbor',
    jp: '雨の港',
    en: 'Rain Harbor',
    unlock: 3,
    mood: 'rain',
    weather: 'rain',
    start: [0, 0, 6],
    brief: 'In the rain, take the cargo tally from the pier house and defeat the Rice Lord if he draws steel.',
    cards: [
      { jp: '雨の港', en: 'Rain Harbor', line: 'Rain drums on kawara tile. The harbor watch walks with lanterns hooded.' },
      { jp: '任務', en: 'The work', line: 'Take the tally. If the Rice Lord meets you in the open, finish the duel.' }
    ],
    item: 'Cargo tally',
    objective: 'Take the cargo tally from the pier house',
    escape: 'Escape the harbor gate',
    boss: true,
    guards: [
      { kind: 'spear', wps: [[-2, -18], [2, -40]] },
      { kind: 'archer', wps: [[6, -34], [-6, -60]] },
      { kind: 'spear', wps: [[0, -58], [0, -86]] },
      { kind: 'boss', wps: [[0, -108], [4, -114], [-4, -114]] },
      { kind: 'dog', wps: [[3.4, -20], [3.4, -48], [-3.4, -48]] },
      { kind: 'spear', wps: [[-11, -88], [11, -100], [-8, -112]] }
    ]
  }
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}
