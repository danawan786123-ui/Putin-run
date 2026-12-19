import { useState } from 'react';
import { Calendar, Home, RotateCcw, Share2, Trophy } from 'lucide-react';
import { shareScoreCard } from '../game/shareCard';
import { getRankForScore, HERO_PORTRAIT_URL, type HudSnapshot } from '../game/types';

interface GameOverCardProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onPlayDaily: () => void;
  onMenu: () => void;
}

export function GameOverCard({
  hud,
  onRestart,
  onPlayDaily,
  onMenu,
}: GameOverCardProps) {
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const rank = getRankForScore(hud.score);

  const handleShare = async () => {
    setSharing(true);
    try {
      const outcome = await shareScoreCard({
        score: hud.score,
        bestScore: hud.bestScore,
        sticks: hud.sticks,
        streak: hud.streak,
        isDaily: hud.isDaily,
        dailyDate: hud.dailyDate,
      });
      if (outcome === 'shared') setShareNote('Shared! Challenge your friends.');
      else if (outcome === 'downloaded') setShareNote('Card saved & text copied!');
      else setShareNote('Score text copied!');
    } finally {
      setSharing(false);
      window.setTimeout(() => setShareNote(null), 2600);
    }
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#07152a]/78 p-4 safe-top safe-bottom">
      <div className="w-full max-w-sm rounded-3xl bg-[#0c2140] border-2 border-sky-300/75 p-5 text-center text-white shadow-2xl">
        {/* Top portrait + rank */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 bg-white shadow-lg" style={{ borderColor: rank.accent }}>
          <img
            src={HERO_PORTRAIT_URL}
            alt="Runner portrait"
            className="h-full w-full object-cover object-top scale-125"
            referrerPolicy="no-referrer"
          />
        </div>

        <div className="mt-2 font-display text-sm font-bold text-sky-200">
          {hud.isDaily ? `Daily Run · ${hud.dailyDate}` : 'Run Complete'}
        </div>
        <div
          className="font-display text-2xl font-extrabold leading-tight"
          style={{ color: rank.accent }}
        >
          {rank.title}
        </div>

        {/* Main Score */}
        <div className="mt-2 rounded-2xl bg-[#13325c] px-4 py-3">
          <div className="text-xs font-bold text-sky-200">
            {hud.newBest ? 'NEW BEST SCORE' : 'SCORE'}
          </div>
          <div className="font-mono-num text-5xl font-bold leading-none text-white mt-1">
            {hud.score}
          </div>
          <div className="mt-2 flex items-center justify-center gap-3 text-xs font-bold text-yellow-300">
            <span className="inline-flex items-center gap-1">
              <Trophy size={13} /> Best {hud.bestScore}
            </span>
            <span aria-hidden="true">·</span>
            <span>Sticks {hud.sticks}</span>
            <span aria-hidden="true">·</span>
            <span>Streak {hud.streak}d</span>
          </div>
        </div>

        <div className="mt-2 text-xs font-bold text-sky-100/90">
          Beat my score in PUTIN RUN!
        </div>

        {/* Action buttons (large & thumb-friendly) */}
        <div className="mt-3.5 space-y-2">
          <button
            type="button"
            onClick={onRestart}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-yellow-400 text-[#091830] font-display text-xl font-extrabold border-b-4 border-amber-600 shadow-lg active:translate-y-0.5 active:border-b-2 transition-all"
          >
            <RotateCcw size={21} />
            PLAY AGAIN
          </button>

          <button
            type="button"
            disabled={sharing}
            onClick={() => void handleShare()}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-500 text-slate-950 font-display text-base font-extrabold shadow-md active:scale-[0.98] transition-transform disabled:opacity-65"
          >
            <Share2 size={18} />
            {sharing ? 'Preparing card...' : 'SHARE SCORE CARD'}
          </button>

          {shareNote && (
            <div className="text-xs font-bold text-emerald-300">{shareNote}</div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={onPlayDaily}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#163864] text-sky-100 text-sm font-bold border border-sky-300/40 active:scale-95 transition-transform"
            >
              <Calendar size={15} />
              Daily Run
            </button>
            <button
              type="button"
              onClick={onMenu}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#163864] text-sky-100 text-sm font-bold border border-sky-300/40 active:scale-95 transition-transform"
            >
              <Home size={15} />
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
