// Moonlit Shadow — local mission progress. No accounts, no network.

const KEY = 'ms_progress_v1';

export function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      unlocked: Math.max(1, raw.unlocked | 0 || 1),
      ranks: raw.ranks && typeof raw.ranks === 'object' ? raw.ranks : {},
      best: raw.best && typeof raw.best === 'object' ? raw.best : {},
      loadout: Array.isArray(raw.loadout) ? raw.loadout : null,
      film: !!raw.film
    };
  } catch (e) {
    return { unlocked: 1, ranks: {}, best: {}, loadout: null, film: false };
  }
}

export function saveProgress(p) {
  localStorage.setItem(KEY, JSON.stringify({
    unlocked: p.unlocked,
    ranks: p.ranks,
    best: p.best,
    loadout: p.loadout,
    film: !!p.film
  }));
}

export function recordClear(progress, missionIndex, rankId, score) {
  const id = String(missionIndex);
  progress.ranks[id] = rankId;
  progress.best[id] = Math.max(progress.best[id] || 0, score | 0);
  progress.unlocked = Math.max(progress.unlocked, Math.min(4, missionIndex + 2));
  saveProgress(progress);
  return progress;
}
