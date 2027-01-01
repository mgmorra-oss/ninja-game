// Moonlit Shadow — original stealth-kill contexts and sword timing.
// No third-party names, assets, or borrowed move lists.

export const KILLS = {
  behind: { kanji: '背後討ち', en: 'Back strike', dur: 0.72 },
  above: { kanji: '落下討ち', en: 'Drop strike', dur: 0.84 },
  corner: { kanji: '角からの討ち', en: 'Corner strike', dur: 0.78 },
  water: { kanji: '水際討ち', en: 'Water strike', dur: 0.8 },
  hide: { kanji: '隠れ討ち', en: 'Hide strike', dur: 0.8 },
  ledge: { kanji: '崖からの討ち', en: 'Ledge strike', dur: 0.86 },
  crawl: { kanji: '伏討ち', en: 'Crawl strike', dur: 0.76 },
  chain: { kanji: '連続討ち', en: 'Chain strike', dur: 0.62 }
};

export function killInfo(kind) {
  return KILLS[kind] || KILLS.behind;
}

export function guardHp(kind) {
  if (kind === 'dog') return 1;
  if (kind === 'elite') return 4;
  if (kind === 'boss') return 8;
  return 2;
}

export function killContext(P, g, opts = {}) {
  if (!g || g.ko) return null;
  const dx = P.pos.x - g.g.position.x;
  const dz = P.pos.z - g.g.position.z;
  const d = Math.hypot(dx, dz);
  const dy = P.pos.y - g.g.position.y;
  const fwdX = Math.sin(g.dir), fwdZ = Math.cos(g.dir);
  const behind = d > 0.05 ? (fwdX * dx + fwdZ * dz) / d < -0.12 : true;
  const unaware = g.state !== 'alert' && g.susp < 0.85;
  if (opts.water && d < 2.7 && Math.abs(dy) < 1.4) return 'water';
  if (P.ledge && d < 2.8 && dy > 0.55) return 'ledge';
  if ((P.beam || dy > 1.45) && dy > 1.15 && d < 2.9) return 'above';
  if ((P.grass || P.bush || P.reed) && (P.crouch || P.crawl) && d < 2.4 && unaware) return 'hide';
  if (P.crawl && d < 2.15 && (behind || unaware)) return 'crawl';
  if (P.hug && P.peek && d < 2.5 && (behind || unaware)) return 'corner';
  if (d < 2.35 && Math.abs(dy) < 1.35 && (behind || (unaware && d < 1.45))) return 'behind';
  if (opts.chain && d < 5.4 && unaware && Math.abs(dy) < 1.6) return 'chain';
  return null;
}

export function slashDamage(combo, kind) {
  const base = combo >= 3 ? 2 : 1;
  if (kind === 'elite' || kind === 'boss') return Math.max(1, base - (combo >= 3 ? 0 : 0));
  return base;
}

export function parryWindow(kind) {
  return kind === 'elite' || kind === 'boss' ? 0.16 : 0.22;
}

export function attackWindup(kind) {
  if (kind === 'dog') return 0.32;
  if (kind === 'elite') return 0.38;
  if (kind === 'boss') return 0.42;
  if (kind === 'archer') return 0.55;
  return 0.48;
}
