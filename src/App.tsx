import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverCard } from './components/GameOverCard';
import { StartOverlay } from './components/StartOverlay';
import { GameEngine } from './game/engine';
import { getTodayKey, loadProgress } from './game/storage';
import type { GraphicsQuality, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  score: 0,
  bestScore: 0,
  sticks: 0,
  lives: 3,
  maxLives: 3,
  speedLevel: 1,
  hasShield: false,
  shieldTimer: 0,
  isDaily: false,
  dailyDate: getTodayKey(),
  streak: 0,
  bossActive: false,
  bossRemaining: 0,
  bossWarning: false,
  tutorialVisible: false,
  newBest: false,
  oofEvent: null,
  popupEvent: null,
  customHeroName: null,
  activeClip: 'Victory',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const saved = loadProgress();
    return {
      ...INITIAL_HUD,
      bestScore: saved.bestScore,
      streak: saved.streak,
    };
  });
  const [soundOn, setSoundOn] = useState(() => loadProgress().soundOn);
  const [musicOn, setMusicOn] = useState(() => loadProgress().musicOn);
  const [quality, setQuality] = useState<GraphicsQuality>(
    () => loadProgress().quality,
  );
  const [dailyBest, setDailyBest] = useState(
    () => loadProgress().dailyBest[getTodayKey()] ?? 0,
  );

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new GameEngine(mountRef.current, (snapshot) => {
      setHud(snapshot);
      if (snapshot.phase === 'gameover') {
        const p = engine.getProgress();
        setDailyBest(p.dailyBest[getTodayKey()] ?? 0);
      }
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    engineRef.current?.setSoundEnabled(next);
  };

  const handleToggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    engineRef.current?.setMusicEnabled(next);
  };

  const handleQuality = (q: GraphicsQuality) => {
    setQuality(q);
    engineRef.current?.setQuality(q);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b1f3a]">
      {/* Isolated WebGL canvas container */}
      <div ref={mountRef} className="h-full w-full" />

      {hud.phase === 'menu' && (
        <StartOverlay
          bestScore={hud.bestScore}
          dailyBest={dailyBest}
          streak={hud.streak}
          soundOn={soundOn}
          musicOn={musicOn}
          quality={quality}
          customHeroName={hud.customHeroName}
          onPlay={() => engineRef.current?.startRun(false)}
          onPlayDaily={() => engineRef.current?.startRun(true)}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onChangeQuality={handleQuality}
          onUploadFBX={(skin, anims) =>
            engineRef.current!.loadCustomHeroFBX(skin, anims)
          }
          onResetHero={() => engineRef.current?.resetDefaultHero()}
        />
      )}

      {(hud.phase === 'playing' ||
        hud.phase === 'boss' ||
        hud.phase === 'falling') && (
        <GameHud
          hud={hud}
          soundOn={soundOn}
          musicOn={musicOn}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
        />
      )}

      {hud.phase === 'gameover' && (
        <GameOverCard
          hud={hud}
          onRestart={() => engineRef.current?.startRun(hud.isDaily)}
          onPlayDaily={() => engineRef.current?.startRun(true)}
          onMenu={() => engineRef.current?.goMenu()}
        />
      )}
    </div>
  );
}
