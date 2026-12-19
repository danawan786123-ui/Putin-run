export type GamePhase = 'menu' | 'playing' | 'boss' | 'falling' | 'gameover';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type HeroClipName =
  | 'Running'
  | 'Jump'
  | 'Slide'
  | 'Hit'
  | 'Falling'
  | 'Victory';

export type ObstacleKind =
  | 'bear'
  | 'puck'
  | 'judo'
  | 'snowman'
  | 'icicle';

export type CollectibleKind = 'stick' | 'tea';

export interface RankInfo {
  title: string;
  minScore: number;
  accent: string;
}

export const HERO_PORTRAIT_URL =
  '/assets/aistudio/Meta_AI_AQOp7uVKXLOLLmClArtDL0ejE51oLlmsZ9bPedFTi8w4YOxBx4LhYYFpNwyFLnS8a7Qrh1CBgaWUj5jxV-BJb2gP_20261219_183616_ea4f6bf2.jpg';

export const RANK_TIERS: RankInfo[] = [
  { title: 'Snow Rookie', minScore: 0, accent: '#93c5fd' },
  { title: 'Puddle Slider', minScore: 300, accent: '#67e8f9' },
  { title: 'Puck Dodger', minScore: 700, accent: '#38bdf8' },
  { title: 'Tea Sipper', minScore: 1200, accent: '#fde047' },
  { title: 'Bear Outrunner', minScore: 1800, accent: '#fb923c' },
  { title: 'Judo Sprinter', minScore: 2600, accent: '#f472b6' },
  { title: 'Frost Captain', minScore: 3600, accent: '#c084fc' },
  { title: 'Ice Legend', minScore: 5000, accent: '#facc15' },
];

export const FUNNY_CRASH_CAPTIONS: string[] = [
  'Needs more power tea!',
  'Slippery tie physics!',
  'Bear just wanted a selfie!',
  'Iced by a cartoon puck!',
  'Zero-vodka traction fail!',
  'Snowman says hi!',
  'Black belt in snow-plowing!',
  'Icicle aimed for the forehead!',
  'Tactical flop complete!',
  'Suit still spotless, dignity pending!',
  'That was a warmup tumble!',
  'Gravity filed an appeal!',
];

export function getRankForScore(score: number): RankInfo {
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (score >= tier.minScore) {
      current = tier;
    }
  }
  return current;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  sticks: number;
  lives: number;
  maxLives: number;
  speedLevel: number;
  hasShield: boolean;
  shieldTimer: number;
  isDaily: boolean;
  dailyDate: string;
  streak: number;
  bossActive: boolean;
  bossRemaining: number;
  bossWarning: boolean;
  tutorialVisible: boolean;
  newBest: boolean;
  oofEvent: { id: number; caption: string; shieldSave: boolean } | null;
  popupEvent: { id: number; text: string; color: string } | null;
  customHeroName: string | null;
  activeClip: HeroClipName;
}

export interface StoredProgress {
  bestScore: number;
  dailyBest: Record<string, number>;
  streak: number;
  lastDailyDate: string | null;
  soundOn: boolean;
  musicOn: boolean;
  quality: GraphicsQuality;
}
