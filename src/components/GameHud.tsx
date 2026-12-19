import { Heart, Music, Shield, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  soundOn: boolean;
  musicOn: boolean;
  onToggleSound: () => void;
  onToggleMusic: () => void;
}

export function GameHud({
  hud,
  soundOn,
  musicOn,
  onToggleSound,
  onToggleMusic,
}: GameHudProps) {
  const showSpeedLines = hud.speedLevel >= 2 || hud.bossActive;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {/* Subtle radial speed lines at higher speed / boss chase */}
      {showSpeedLines && hud.phase !== 'falling' && (
        <div className="pointer-events-none absolute inset-0">
          {[8, 19, 81, 91].map((leftPct, i) => (
            <div
              key={leftPct}
              style={{
                left: `${leftPct}%`,
                top: `${(i % 2) * 18}%`,
                animationDelay: `${i * 0.12}s`,
              }}
              className="animate-speed-streak absolute h-36 w-1 rounded-full bg-white/45"
            />
          ))}
        </div>
      )}

      {/* Top HUD bar (compact, <= 12% viewport height) */}
      <div className="flex items-start justify-between p-3 safe-top">
        {/* Hearts + Power Tea Shield status */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1 rounded-xl bg-[#0c2140]/85 px-2.5 py-1.5 border border-sky-300/40">
            {Array.from({ length: hud.maxLives }).map((_, idx) => {
              const alive = idx < hud.lives;
              return (
                <Heart
                  key={idx}
                  size={20}
                  className={alive ? 'text-rose-500' : 'text-slate-600'}
                  fill={alive ? '#f43f5e' : 'none'}
                />
              );
            })}
          </div>
          {hud.hasShield && (
            <div className="flex items-center gap-1.5 rounded-lg bg-sky-500/90 px-2 py-0.5 text-xs font-extrabold text-slate-950 shadow">
              <Shield size={13} fill="#0f172a" />
              <span className="font-mono-num">{hud.shieldTimer.toFixed(1)}s</span>
            </div>
          )}
        </div>

        {/* Score + Golden Sticks */}
        <div className="text-center">
          <div className="font-mono-num text-3xl sm:text-4xl font-bold leading-none text-white comic-shadow">
            {hud.score}
          </div>
          <div className="mt-1 flex items-center justify-center gap-2 text-xs font-bold text-yellow-300 comic-shadow">
            <span>Sticks {hud.sticks}</span>
            <span aria-hidden="true">·</span>
            <span>Lv.{hud.speedLevel}</span>
          </div>
        </div>

        {/* Sound & Music quick toggles */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0c2140]/85 text-white border border-sky-300/40 active:scale-95 transition-transform"
          >
            {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} className="text-rose-300" />}
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={musicOn ? 'Mute music' : 'Enable music'}
            className={`flex h-11 w-11 items-center justify-center rounded-xl border active:scale-95 transition-transform ${
              musicOn
                ? 'bg-[#0c2140]/85 text-yellow-300 border-sky-300/40'
                : 'bg-slate-900/80 text-slate-400 border-slate-600'
            }`}
          >
            <Music size={18} />
          </button>
        </div>
      </div>

      {/* Boss Chase Alert Banner */}
      {hud.bossActive && (
        <div className="mx-auto mt-1 flex w-fit items-center gap-2 rounded-xl bg-rose-600/95 px-4 py-1.5 text-sm font-extrabold text-white border-2 border-yellow-300 shadow-lg">
          <span>GIANT BEAR CHASE</span>
          <span className="font-mono-num text-yellow-200">
            {hud.bossRemaining.toFixed(0)}s
          </span>
        </div>
      )}

      {/* Brief <= 3s control hint on start */}
      {hud.tutorialVisible && (
        <div className="pointer-events-none fixed bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[#0c2140]/90 px-4 py-2 text-xs sm:text-sm font-bold text-sky-100 border border-sky-300/50 shadow-lg">
          Swipe ← → Lane · Tap/↑ Jump · ↓ Slide
        </div>
      )}

      {/* Floating Score / Shield Popup */}
      {hud.popupEvent && (
        <div
          key={hud.popupEvent.id}
          style={{ color: hud.popupEvent.color }}
          className="animate-float-up pointer-events-none fixed left-1/2 top-[34%] font-display text-2xl font-extrabold comic-shadow whitespace-nowrap"
        >
          {hud.popupEvent.text}
        </div>
      )}

      {/* Comic "OOF!" Starburst & Funny Caption on Crash */}
      {hud.oofEvent && (
        <div
          key={hud.oofEvent.id}
          className="animate-oof-pop pointer-events-none fixed left-1/2 top-[42%] z-20 flex flex-col items-center"
        >
          <div className="relative flex h-36 w-36 items-center justify-center">
            <svg viewBox="0 0 160 160" className="absolute inset-0 h-full w-full drop-shadow-xl">
              <polygon
                points="80,4 97,42 138,24 118,64 156,82 115,98 134,136 93,118 80,156 66,118 25,136 44,98 4,82 42,64 22,24 63,42"
                fill={hud.oofEvent.shieldSave ? '#38bdf8' : '#facc15'}
                stroke="#0f172a"
                strokeWidth="6"
                strokeLinejoin="round"
              />
            </svg>
            <span className="relative font-display text-3xl font-black text-rose-600 comic-stroke">
              {hud.oofEvent.shieldSave ? 'SAFE!' : 'OOF!'}
            </span>
          </div>
          <div className="mt-1 whitespace-nowrap rounded-lg bg-[#0b1d36] px-3 py-1 text-sm font-extrabold text-white border-2 border-yellow-300 shadow-lg">
            {hud.oofEvent.caption}
          </div>
        </div>
      )}
    </div>
  );
}
