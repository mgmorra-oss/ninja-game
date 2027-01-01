// Moonlit Shadow — original missions, ranks, and short ink-wash cards.
// Japanese titles are ordinary place words, not borrowed franchise names.

export const RANKS = [
  { id: 'grand', jp: '忍者の極み', en: 'Grand Master', test: (s) => s.spotted === 0 && (s.bodiesFound || 0) === 0 && (s.alerts || 0) === 0 && s.kills <= 2 },
  { id: 'master', jp: '師範', en: 'Master Ninja', test: (s) => s.spotted === 0 && (s.bodiesFound || 0) === 0 },
  { id: 'expert', jp: '達者', en: 'Expert Ninja', test: (s) => s.spotted === 0 },
  { id: 'ninja', jp: '忍び', en: 'Ninja', test: (s) => s.spotted <= 2 && (s.bodiesFound || 0) <= 1 },
  { id: 'thief', jp: '盗賊', en: 'Thief', test: () => true }
];

export function rankForMission(stats, won) {
  if (!won) return { id: 'caught', jp: '捕縛', en: 'Caught', sub: 'The watch has you. The night keeps the objective.' };
  const hit = RANKS.find((r) => r.test(stats)) || RANKS[RANKS.length - 1];
  const sub = hit.id === 'grand'
    ? 'Unseen, bodies hidden, steel used with care. The night kept your name.'
    : hit.id === 'master'
      ? 'No alarm and no body left for the watch. A clean night.'
      : hit.id === 'expert'
        ? 'No alarm. Hide the fallen next time and the higher rank is yours.'
        : hit.id === 'ninja'
          ? 'A few shouts. The work is done, but the street remembers.'
          : 'Loud work. Plan the route, hide the bodies, and walk quieter.';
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
    brief: 'Roof gaps break the tile road. Lookouts watch the roofs. The scroll yard is locked: take the key from the west alley, or crouch through the side window.',
    cards: [
      { jp: '月下の町', en: 'Moonlit Village', line: 'Lanterns burn along the machiya street. The scroll waits on the pagoda eave.' },
      { jp: '任務', en: 'The work', line: 'Take the scroll. Leave by the torii gate. Do not wake the street.' }
    ],
    item: 'Scroll',
    objective: 'Open the locked pagoda yard and take the scroll',
    escape: 'Escape through the red town gate',
    outro: { jp: '夜はまだ暗い', en: 'The street stays dark', line: 'The scroll is back in your sleeve. The gate closes behind you, and the lanterns never learn your name.' },
    guards: [
      { kind: 'spear', wps: [[-1.5, -14], [1.5, -40]] },
      { kind: 'archer', wps: [[-8.2, -28], [-8.2, -36]], roof: true },
      { kind: 'spear', wps: [[0, -55], [0, -78]] },
      { kind: 'elite', wps: [[-6, -97], [6, -97], [6, -104], [-6, -104]] },
      { kind: 'dog', wps: [[3.3, -18], [3.3, -42], [-3.3, -42], [-3.3, -18]] },
      { kind: 'spear', wps: [[-13, -72], [-13, -88], [-6, -80]] },
      { kind: 'archer', wps: [[8.1, -48], [8.1, -54]], roof: true },
      { kind: 'archer', wps: [[-8.4, -70], [-8.4, -76]], roof: true },
      { kind: 'spear', wps: [[-12.2, -66], [-12.2, -72]] },
      { kind: 'elite', wps: [[0, -96], [4, -100], [-4, -100]] },
      { kind: 'dog', wps: [[-11, -50], [-11, -64], [-7, -64]] },
      { kind: 'archer', wps: [[7.6, -84], [7.6, -90]], roof: true }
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
    brief: 'The keep yard is barred. Roof gaps and wall archers punish a straight dash. The seal key waits on the east walk; a crouch window opens the west wall.',
    cards: [
      { jp: '城の影', en: 'Castle Shadow', line: 'Stone walls hold the keep. Maple leaves scrape the yard.' },
      { jp: '任務', en: 'The work', line: 'The seal sits where the scroll once glowed. Elites walk the inner court.' }
    ],
    item: 'Clan seal',
    objective: 'Open the keep yard and take the clan seal',
    escape: 'Return to the town gate with the seal',
    outro: { jp: '城を出る', en: 'Out of the keep', line: 'The clan seal is cold in your hand. Maple leaves keep falling on an empty yard.' },
    guards: [
      { kind: 'spear', wps: [[-3, -14], [3, -28], [-3, -28]] },
      { kind: 'archer', wps: [[-8.2, -36], [-8.2, -44]], roof: true },
      { kind: 'spear', wps: [[14, -42], [14, -78], [6, -78]] },
      { kind: 'elite', wps: [[-8, -100], [8, -100], [8, -116], [-8, -116]] },
      { kind: 'dog', wps: [[-16, -24], [-16, -58], [-10, -58], [-10, -24]] },
      { kind: 'elite', wps: [[0, -88], [6, -94], [-6, -94]] },
      { kind: 'archer', wps: [[8.4, -58], [8.4, -66]], roof: true },
      { kind: 'archer', wps: [[-8.0, -74], [-8.0, -82]], roof: true },
      { kind: 'spear', wps: [[12.4, -70], [13.4, -76]] },
      { kind: 'elite', wps: [[0, -98], [3, -102], [-3, -102]] },
      { kind: 'dog', wps: [[10, -48], [10, -64]] },
      { kind: 'archer', wps: [[-7.5, -86], [-7.5, -92]], roof: true }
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
    brief: 'The hall yard is shut. Lookouts cover the roofs, and the gaps are too wide to jump. Take the key from the west bamboo, or crouch the side window.',
    cards: [
      { jp: '竹林の寺', en: 'Bamboo Temple', line: 'White blossoms and wet bamboo. The path is quieter than the street.' },
      { jp: '任務', en: 'The work', line: 'The blade rests on the hall roof. Grapple up. Hounds hunt by scent, not lantern light.' }
    ],
    item: 'Temple blade',
    objective: 'Open the hall yard and take the temple blade',
    escape: 'Leave by the temple gate',
    outro: { jp: '竹の音', en: 'Bamboo after rain', line: 'The temple blade is wrapped. Somewhere behind you, a hound circles a path you already left.' },
    guards: [
      { kind: 'dog', wps: [[-7.2, -12], [-7.2, -40], [-4.8, -40], [-4.8, -12]] },
      { kind: 'archer', wps: [[-8.2, -46], [-8.2, -54]], roof: true },
      { kind: 'spear', wps: [[6.6, -36], [6.6, -70]] },
      { kind: 'elite', wps: [[-6, -98], [6, -98], [6, -114], [-6, -114]] },
      { kind: 'dog', wps: [[8.4, -20], [8.4, -52], [5.2, -52], [5.2, -20]] },
      { kind: 'spear', wps: [[-8, -74], [8, -90], [-4, -96]] },
      { kind: 'archer', wps: [[8.2, -60], [8.2, -68]], roof: true },
      { kind: 'archer', wps: [[-7.8, -78], [-7.8, -86]], roof: true },
      { kind: 'spear', wps: [[-9.4, -56], [-9.4, -62]] },
      { kind: 'elite', wps: [[10.4, -72], [12, -76], [8.6, -76]] },
      { kind: 'dog', wps: [[-5, -66], [-5, -80]] },
      { kind: 'archer', wps: [[7.4, -88], [7.4, -94]], roof: true }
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
    brief: 'The pier gate is locked. Roof gaps and rain lookouts cover the tiles. The tally key is by the canal; a crouch window opens the pier wall.',
    cards: [
      { jp: '雨の港', en: 'Rain Harbor', line: 'Rain drums on kawara tile. The harbor watch walks with lanterns hooded.' },
      { jp: '一騎討ち', en: 'Single combat', line: 'Take the tally. If the Rice Lord meets you in the open, finish the duel.' }
    ],
    item: 'Cargo tally',
    objective: 'Open the pier gate and take the cargo tally',
    escape: 'Escape the harbor gate',
    outro: { jp: '雨のあと', en: 'After the rain', line: 'The tally is taken. If the Rice Lord drew steel, the harbor heard the end of it.' },
    boss: true,
    guards: [
      { kind: 'spear', wps: [[-2, -16], [2, -34]] },
      { kind: 'archer', wps: [[-8.2, -30], [-8.2, -38]], roof: true },
      { kind: 'spear', wps: [[4.5, -48], [4.5, -78]] },
      { kind: 'boss', wps: [[0, -90], [5, -96], [-5, -96]] },
      { kind: 'dog', wps: [[-7.6, -18], [-7.6, -50], [-4.2, -50]] },
      { kind: 'spear', wps: [[12.4, -55], [15.6, -68], [12.6, -68]] },
      { kind: 'archer', wps: [[8.0, -50], [8.0, -58]], roof: true },
      { kind: 'archer', wps: [[-8.0, -66], [-8.0, -74]], roof: true },
      { kind: 'spear', wps: [[-6.4, -42], [-6.4, -48]] },
      { kind: 'elite', wps: [[12.6, -52], [14, -56], [11, -56]] },
      { kind: 'dog', wps: [[-6.8, -36], [-6.8, -52]] },
      { kind: 'archer', wps: [[7.2, -80], [7.2, -86]], roof: true }
    ]
  }
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}
