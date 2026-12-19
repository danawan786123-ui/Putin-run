import type { GraphicsQuality, StoredProgress } from './types';

const STORAGE_KEY = 'putin_run_snowstorm_v1';

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dateKeyToSeed(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function defaultProgress(): StoredProgress {
  return {
    bestScore: 0,
    dailyBest: {},
    streak: 0,
    lastDailyDate: null,
    soundOn: true,
    musicOn: true,
    quality: 'medium',
  };
}

export function loadProgress(): StoredProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProgress();
    const parsed = JSON.parse(raw) as Partial<StoredProgress>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      dailyBest:
        parsed.dailyBest && typeof parsed.dailyBest === 'object'
          ? parsed.dailyBest
          : {},
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      lastDailyDate:
        typeof parsed.lastDailyDate === 'string' ? parsed.lastDailyDate : null,
      soundOn: typeof parsed.soundOn === 'boolean' ? parsed.soundOn : true,
      musicOn: typeof parsed.musicOn === 'boolean' ? parsed.musicOn : true,
      quality:
        parsed.quality === 'low' ||
        parsed.quality === 'medium' ||
        parsed.quality === 'high'
          ? parsed.quality
          : 'medium',
    };
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(progress: StoredProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function recordRunCompletion(
  progress: StoredProgress,
  score: number,
  isDaily: boolean,
): { updated: StoredProgress; newBest: boolean } {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const newBest = score > progress.bestScore;
  const updated: StoredProgress = {
    ...progress,
    bestScore: Math.max(progress.bestScore, score),
    dailyBest: { ...progress.dailyBest },
  };

  if (isDaily) {
    const prevDaily = updated.dailyBest[today] ?? 0;
    updated.dailyBest[today] = Math.max(prevDaily, score);
    if (updated.lastDailyDate !== today) {
      if (updated.lastDailyDate === yesterday) {
        updated.streak += 1;
      } else {
        updated.streak = 1;
      }
      updated.lastDailyDate = today;
    }
  }

  saveProgress(updated);
  return { updated, newBest };
}

export function updateSetting<K extends 'soundOn' | 'musicOn' | 'quality'>(
  progress: StoredProgress,
  key: K,
  value: K extends 'quality' ? GraphicsQuality : boolean,
): StoredProgress {
  const updated = { ...progress, [key]: value };
  saveProgress(updated);
  return updated;
}
