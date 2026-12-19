import { useRef, useState } from 'react';
import {
  Calendar,
  Play,
  SlidersHorizontal,
  Upload,
  Volume2,
  VolumeX,
  Music,
  X,
  RotateCcw,
} from 'lucide-react';
import type { GraphicsQuality, HeroClipName } from '../game/types';

interface StartOverlayProps {
  bestScore: number;
  dailyBest: number;
  streak: number;
  soundOn: boolean;
  musicOn: boolean;
  quality: GraphicsQuality;
  customHeroName: string | null;
  onPlay: () => void;
  onPlayDaily: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onChangeQuality: (q: GraphicsQuality) => void;
  onUploadFBX: (
    skin: File,
    anims: File[],
  ) => Promise<{ name: string; loadedClips: HeroClipName[] }>;
  onResetHero: () => void;
}

export function StartOverlay({
  bestScore,
  dailyBest,
  streak,
  soundOn,
  musicOn,
  quality,
  customHeroName,
  onPlay,
  onPlayDaily,
  onToggleSound,
  onToggleMusic,
  onChangeQuality,
  onUploadFBX,
  onResetHero,
}: StartOverlayProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fbxStatus, setFbxStatus] = useState<string | null>(null);
  const [loadingFbx, setLoadingFbx] = useState(false);
  const fbxInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files).filter((f) =>
      f.name.toLowerCase().endsWith('.fbx'),
    );
    if (list.length === 0) {
      setFbxStatus('Select at least one .fbx file.');
      return;
    }
    setLoadingFbx(true);
    setFbxStatus('Loading FBX...');
    try {
      const [skin, ...anims] = list;
      const result = await onUploadFBX(skin, anims);
      setFbxStatus(
        `Loaded ${result.name} (${result.loadedClips.length} clips)`,
      );
    } catch {
      setFbxStatus('Could not parse that FBX file.');
    } finally {
      setLoadingFbx(false);
    }
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 safe-top safe-bottom">
      {/* Top compact bar */}
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-auto text-left">
          <div className="font-display text-3xl sm:text-5xl font-extrabold leading-none tracking-tight text-yellow-300 comic-shadow comic-stroke">
            PUTIN RUN
          </div>
          <div className="mt-1.5 inline-block rounded-md bg-[#0b1f3a]/85 px-2.5 py-0.5 text-xs sm:text-sm font-bold tracking-wide text-sky-100 border border-sky-300/35 shadow-md">
            Escape the Snowstorm
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0c2140]/90 text-white border-2 border-sky-300/60 shadow-lg active:scale-95 transition-transform"
          >
            {soundOn ? <Volume2 size={20} /> : <VolumeX size={20} className="text-rose-300" />}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-label="Open settings"
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0c2140]/90 text-white border-2 border-sky-300/60 shadow-lg active:scale-95 transition-transform"
          >
            <SlidersHorizontal size={20} />
          </button>
        </div>
      </div>

      {/* Bottom primary start actions — hero face in center stays 100% clear! */}
      <div className="mx-auto w-full max-w-sm space-y-2.5">
        <div className="mx-auto flex w-fit items-center justify-center gap-3 rounded-lg bg-[#0b1f3a]/82 px-3 py-1 text-xs font-bold text-white border border-sky-300/30 shadow">
          <span>Best {bestScore}</span>
          <span aria-hidden="true">·</span>
          <span>Daily {dailyBest}</span>
          <span aria-hidden="true">·</span>
          <span>Streak {streak}d</span>
        </div>

        <button
          type="button"
          data-start="true"
          onClick={onPlay}
          className="pointer-events-auto flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-yellow-400 text-[#091830] font-display text-xl font-extrabold tracking-wide border-b-4 border-amber-600 shadow-xl active:translate-y-0.5 active:border-b-2 transition-all whitespace-nowrap"
        >
          <Play size={22} fill="#091830" />
          PLAY NOW
        </button>

        <button
          type="button"
          onClick={onPlayDaily}
          className="pointer-events-auto flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0d284d]/95 text-sky-100 font-display text-base font-bold border-2 border-sky-300/70 shadow-lg active:scale-[0.98] transition-transform whitespace-nowrap"
        >
          <Calendar size={18} className="text-sky-300" />
          Daily Challenge · {streak}d Streak
        </button>
      </div>

      {/* Settings Drawer */}
      {settingsOpen && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0c2140] border-2 border-sky-300/70 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold">Settings</h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Audio Toggles */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-bold border-2 transition-colors ${
                    soundOn
                      ? 'bg-sky-500 text-slate-950 border-sky-300'
                      : 'bg-slate-800 text-slate-300 border-slate-600'
                  }`}
                >
                  {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  SFX {soundOn ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={onToggleMusic}
                  className={`flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-bold border-2 transition-colors ${
                    musicOn
                      ? 'bg-yellow-400 text-slate-950 border-yellow-200'
                      : 'bg-slate-800 text-slate-300 border-slate-600'
                  }`}
                >
                  <Music size={16} />
                  Music {musicOn ? 'On' : 'Off'}
                </button>
              </div>

              {/* Graphics Quality */}
              <div>
                <div className="mb-1.5 text-xs font-bold text-sky-200">
                  Graphics Quality
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onChangeQuality(q)}
                      className={`h-11 rounded-xl text-sm font-bold capitalize border-2 transition-colors ${
                        quality === q
                          ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                          : 'bg-slate-800 text-slate-200 border-slate-600'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Custom FBX Rig Loader */}
              <div className="border-t border-sky-300/20 pt-3">
                <div className="mb-1 text-xs font-bold text-sky-200">
                  Custom FBX Character (Optional)
                </div>
                <p className="mb-2.5 text-xs text-sky-100/75 leading-snug">
                  Select your skinned FBX first, plus optional animation-only FBX clips (Running, Jump, Slide, Hit, Falling, Victory).
                </p>
                <input
                  ref={fbxInputRef}
                  type="file"
                  accept=".fbx"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleFiles(e.target.files)}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loadingFbx}
                    onClick={() => fbxInputRef.current?.click()}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold disabled:opacity-60"
                  >
                    <Upload size={16} />
                    {loadingFbx ? 'Loading...' : 'Load FBX'}
                  </button>
                  {customHeroName && (
                    <button
                      type="button"
                      onClick={() => {
                        onResetHero();
                        setFbxStatus('Restored built-in hero.');
                      }}
                      className="flex h-11 items-center justify-center gap-1 rounded-xl bg-slate-700 hover:bg-slate-600 px-3 text-sm font-bold"
                    >
                      <RotateCcw size={15} />
                      Reset
                    </button>
                  )}
                </div>
                {fbxStatus && (
                  <div className="mt-2 text-xs font-medium text-amber-300">
                    {fbxStatus}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
