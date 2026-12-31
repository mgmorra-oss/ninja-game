// Moonlit Shadow — hankyu short bow. Original tool, limited arrows, stealth first.
export const ARROWS = [
  { id: 'silent', jp: '音無し', en: 'Silent arrow', hint: 'A quiet shot. A head hit drops an unaware guard.' },
  { id: 'rope', jp: '縄矢', en: 'Rope arrow', hint: 'Sticks in wood and leaves a grapple point.' },
  { id: 'fire', jp: '火矢', en: 'Fire arrow', hint: 'Lights what it hits. A lantern shot can snuff the flame instead.' },
  { id: 'noise', jp: '鳴鏑', en: 'Noise arrow', hint: 'Whistles on landing and pulls a search.' }
];

export function arrowById(id) {
  return ARROWS.find((a) => a.id === id) || ARROWS[0];
}

export function drawPower(held) {
  return Math.max(0.18, Math.min(1, held / 0.85));
}
