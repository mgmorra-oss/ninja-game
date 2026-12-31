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
    itemPos: [0, null, -103.4],
    brief: 'A roof archer watches the street. Drop him with the hankyu, or slip past in shadow. A rope arrow can open a high route to the pagoda.',
    cards: [
      { jp: '月下の町', en: 'Moonlit Village', line: 'Lanterns burn along the machiya street. The scroll waits on the pagoda eave.' },
      { jp: '任務', en: 'The work', line: 'Take the scroll. Leave by the torii gate. Do not wake the street.' }
    ],
    item: 'Scroll',
    objective: 'Grab the glowing scroll on the far pagoda',
    escape: 'Escape through the red town gate',
    outro: { jp: '夜はまだ暗い', en: 'The street stays dark', line: 'The scroll is back in your sleeve. The gate closes behind you, and the lanterns never learn your name.' },
    guards: [
      { kind: 'spear', wps: [[-1.5, -14], [1.5, -40]] },
      { kind: 'archer', wps: [[-8.2, -28], [-8.2, -36]], roof: true },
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
    start: [0, 0, 2],
    itemPos: [0, 1.45, -112],
    brief: 'Cross the castle yard, take the clan seal from the keep, and slip back to the gate.',
    cards: [
      { jp: '城の影', en: 'Castle Shadow', line: 'Stone walls hold the keep. Maple leaves scrape the yard.' },
      { jp: '任務', en: 'The work', line: 'The seal sits where the scroll once glowed. Elites walk the inner court.' }
    ],
    item: 'Clan seal',
    objective: 'Take the clan seal from the keep',
    escape: 'Return to the town gate with the seal',
    outro: { jp: '城を出る', en: 'Out of the keep', line: 'The clan seal is cold in your hand. Maple leaves keep falling on an empty yard.' },
    guards: [
      { kind: 'spear', wps: [[-3, -14], [3, -28], [-3, -28]] },
      { kind: 'archer', wps: [[-14, -36], [-14, -70], [-8, -70]] },
      { kind: 'spear', wps: [[14, -42], [14, -78], [6, -78]] },
      { kind: 'elite', wps: [[-8, -100], [8, -100], [8, -116], [-8, -116]] },
      { kind: 'dog', wps: [[-16, -24], [-16, -58], [-10, -58], [-10, -24]] },
      { kind: 'elite', wps: [[0, -88], [6, -94], [-6, -94]] }
    ]
  },
  {
    id: 'temple',
    jp: '竹林の寺',
    en: 'Bamboo Temple',
    unlock: 2,
    mood: 'blossom',
    weather: 'mist',
    start: [0, 0, 4],
    itemPos: [10.4, 3.45, -76.4],
    brief: 'Move through the bamboo, take the temple blade from the hall roof, and leave before the hounds circle back.',
    cards: [
      { jp: '竹林の寺', en: 'Bamboo Temple', line: 'White blossoms and wet bamboo. The path is quieter than the street.' },
      { jp: '任務', en: 'The work', line: 'The blade rests on the hall roof. Grapple up. Hounds hunt by scent, not lantern light.' }
    ],
    item: 'Temple blade',
    objective: 'Take the temple blade from the hall roof',
    escape: 'Leave by the temple gate',
    outro: { jp: '竹の音', en: 'Bamboo after rain', line: 'The temple blade is wrapped. Somewhere behind you, a hound circles a path you already left.' },
    guards: [
      { kind: 'dog', wps: [[-7.2, -12], [-7.2, -40], [-4.8, -40], [-4.8, -12]] },
      { kind: 'archer', wps: [[-12, -48], [-12, -78], [-6, -66]] },
      { kind: 'spear', wps: [[6.6, -36], [6.6, -70]] },
      { kind: 'elite', wps: [[-6, -98], [6, -98], [6, -114], [-6, -114]] },
      { kind: 'dog', wps: [[8.4, -20], [8.4, -52], [5.2, -52], [5.2, -20]] },
      { kind: 'spear', wps: [[-8, -74], [8, -90], [-4, -96]] }
    ]
  },
  {
    id: 'harbor',
    jp: '雨の港',
    en: 'Rain Harbor',
    unlock: 3,
    mood: 'rain',
    weather: 'rain',
    start: [0, 0, 5],
    itemPos: [12.8, 1.15, -61.4],
    brief: 'In the rain, take the cargo tally from the pier house and defeat the Rice Lord if he draws steel.',
    cards: [
      { jp: '雨の港', en: 'Rain Harbor', line: 'Rain drums on kawara tile. The harbor watch walks with lanterns hooded.' },
      { jp: '一騎討ち', en: 'Single combat', line: 'Take the tally. If the Rice Lord meets you in the open, finish the duel.' }
    ],
    item: 'Cargo tally',
    objective: 'Take the cargo tally from the pier house',
    escape: 'Escape the harbor gate',
    outro: { jp: '雨のあと', en: 'After the rain', line: 'The tally is taken. If the Rice Lord drew steel, the harbor heard the end of it.' },
    boss: true,
    guards: [
      { kind: 'spear', wps: [[-2, -16], [2, -34]] },
      { kind: 'archer', wps: [[-8.2, -30], [-8.2, -64]] },
      { kind: 'spear', wps: [[4.5, -48], [4.5, -78]] },
      { kind: 'boss', wps: [[0, -90], [5, -96], [-5, -96]] },
      { kind: 'dog', wps: [[-7.6, -18], [-7.6, -50], [-4.2, -50]] },
      { kind: 'spear', wps: [[12.4, -55], [15.6, -68], [12.6, -68]] }
    ]
  }
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}
