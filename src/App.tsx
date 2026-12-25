import { useCallback, useEffect, useRef, useState } from 'react';
import { BuffCardModal } from './components/BuffCardModal';
import { DashboardModal } from './components/DashboardModal';
import { GameOverModal } from './components/GameOverModal';
import { HudOverlay } from './components/HudOverlay';
import { PauseModal } from './components/PauseModal';
import { TitleOverlay } from './components/TitleOverlay';
import { GameEngine } from './game/engine';
import {
  GAME_CONSTANTS,
  computeStageGoal,
  createInitialCareerStats,
  createInitialPlayerStats,
  isBossStage,
} from './game/rules';
import type { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  dashboardOpen: false,
  score: 0,
  bestScore: 0,
  hp: GAME_CONSTANTS.PLAYER_MAX_HP,
  maxHp: GAME_CONSTANTS.PLAYER_MAX_HP,
  ghostHp: GAME_CONSTANTS.PLAYER_MAX_HP,
  shieldActive: false,
  stage: 1,
  stageProgress: 0,
  stageGoal: computeStageGoal(1),
  isBossStage: false,
  bossActive: false,
  bossName: 'COLOSSUS DRILL-X',
  bossHp: 0,
  bossMaxHp: 620,
  bossGhostHp: 0,
  bossEvolutionTier: 0,
  savedStage: 0,
  savedScore: 0,
  combo: 0,
  comboTimerRatio: 0,
  crystalsCollected: 0,
  enemiesDefeated: 0,
  bossesDefeated: 0,
  nearMissCount: 0,
  dashReadyRatio: 1,
  masterEscapeReadyRatio: 0,
  elapsedSeconds: 0,
  isNewRecord: false,
  muted: false,
  scoreTick: 0,
  hurtTick: 0,
  stageBannerText: '',
  stageBannerTick: 0,
  buffChoices: [],
  activeBuffs: [],
  playerStats: createInitialPlayerStats(),
  career: createInitialCareerStats(),
};

interface FsDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FsElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function readViewportSize(): { w: number; h: number } {
  if (typeof window === 'undefined') {
    return { w: 1280, h: 720 };
  }
  const vv = window.visualViewport;
  const w = Math.ceil(vv ? Math.max(vv.width, window.innerWidth) : window.innerWidth);
  const h = Math.ceil(vv ? Math.max(vv.height, window.innerHeight) : window.innerHeight);
  return { w: Math.max(1, w), h: Math.max(1, h) };
}

export default function App() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewport, setViewport] = useState(readViewportSize);

  // Auto-rotate into true Landscape whenever device viewport is portrait
  const isPortrait = viewport.h > viewport.w;
  const stageW = isPortrait ? viewport.h : viewport.w;
  const stageH = isPortrait ? viewport.w : viewport.h;
  // Explicit compact flag based on logical landscape height (not physical phone width!)
  const isCompact = stageH <= 540 || stageW <= 900;

  useEffect(() => {
    const updateViewport = () => {
      setViewport(readViewportSize());
    };
    const updateFs = () => {
      const fsDoc = document as FsDocument;
      setIsFullscreen(Boolean(document.fullscreenElement || fsDoc.webkitFullscreenElement));
    };

    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    window.visualViewport?.addEventListener('resize', updateViewport);
    document.addEventListener('fullscreenchange', updateFs);
    document.addEventListener('webkitfullscreenchange', updateFs);
    updateViewport();
    updateFs();

    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      window.visualViewport?.removeEventListener('resize', updateViewport);
      document.removeEventListener('fullscreenchange', updateFs);
      document.removeEventListener('webkitfullscreenchange', updateFs);
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    const init = readViewportSize();
    engine.setPortraitRotated(init.h > init.w);

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setPortraitRotated(isPortrait);
  }, [isPortrait]);

  const handleToggleFullscreen = useCallback(async () => {
    const fsDoc = document as FsDocument;
    const rootEl = (rootRef.current || document.documentElement) as FsElement;

    try {
      if (!document.fullscreenElement && !fsDoc.webkitFullscreenElement) {
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen();
        } else if (rootEl.webkitRequestFullscreen) {
          await rootEl.webkitRequestFullscreen();
        }
        const orient = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        if (orient && typeof orient.lock === 'function') {
          await orient.lock('landscape').catch(() => {});
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (fsDoc.webkitExitFullscreen) {
          await fsDoc.webkitExitFullscreen();
        }
      }
    } catch {
      // Safe fallback inside restricted iframes or browsers without Fullscreen API
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  // Tiny bleed (+2px) on rotated portrait prevents subpixel hairline gaps on DPR 2/3 screens
  const stageStyle = isPortrait
    ? {
        position: 'fixed' as const,
        top: '50%',
        left: '50%',
        width: `${viewport.h + 2}px`,
        height: `${viewport.w + 2}px`,
        transform: 'translate(-50%, -50%) rotate(90deg)',
        transformOrigin: 'center center',
      }
    : {
        position: 'fixed' as const,
        inset: 0,
        width: '100dvw',
        height: '100dvh',
      };

  return (
    <main
      ref={rootRef}
      data-landscape-rotated={isPortrait ? 'true' : 'false'}
      data-compact={isCompact ? 'true' : 'false'}
      className="fixed inset-0 h-dvh w-dvw overflow-hidden bg-[#0E121A]"
    >
      {/* Game stage fills 100% edge-to-edge and auto-rotates 90deg CW on portrait phones */}
      <div
        style={stageStyle}
        className="overflow-hidden bg-[#141923]"
      >
        <div
          ref={mountRef}
          className="h-full w-full"
          onContextMenu={(e) => e.preventDefault()}
        />

        {hud.mode === 'title' && !hud.dashboardOpen && (
          <TitleOverlay
            compact={isCompact}
            bestScore={hud.bestScore}
            highestStage={hud.career.highestStage}
            savedStage={hud.savedStage}
            muted={hud.muted}
            isFullscreen={isFullscreen}
            onStart={() => engineRef.current?.startFreshGame()}
            onContinue={() => engineRef.current?.continueSavedRun()}
            onContinueRecord={() => engineRef.current?.continueFromHighestStage()}
            onOpenDashboard={() => engineRef.current?.openDashboard()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onToggleFullscreen={handleToggleFullscreen}
          />
        )}

        {hud.mode === 'playing' && (
          <HudOverlay
            compact={isCompact}
            hud={hud}
            isFullscreen={isFullscreen}
            onPause={() => engineRef.current?.pauseGame()}
            onRestart={() => engineRef.current?.restartGame()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onToggleFullscreen={handleToggleFullscreen}
            onOpenDashboard={() => engineRef.current?.openDashboard()}
            onTriggerDash={() => engineRef.current?.triggerDashFromUi()}
          />
        )}

        {hud.mode === 'buff_select' && (
          <BuffCardModal
            compact={isCompact}
            stageCleared={hud.stage}
            nextIsBoss={isBossStage(hud.stage + 1)}
            choices={hud.buffChoices}
            activeBuffs={hud.activeBuffs}
            onSelect={(id) => engineRef.current?.selectBuff(id)}
          />
        )}

        {hud.mode === 'paused' && !hud.dashboardOpen && (
          <PauseModal
            compact={isCompact}
            hud={hud}
            isFullscreen={isFullscreen}
            onResume={() => engineRef.current?.resumeGame()}
            onOpenDashboard={() => engineRef.current?.openDashboard()}
            onToggleFullscreen={handleToggleFullscreen}
            onRestart={() => engineRef.current?.restartGame()}
            onTitle={() => engineRef.current?.returnToTitle()}
          />
        )}

        {hud.mode === 'gameover' && !hud.dashboardOpen && (
          <GameOverModal
            compact={isCompact}
            hud={hud}
            onContinue={() => engineRef.current?.continueSavedRun()}
            onRestartFresh={() => engineRef.current?.startFreshGame()}
            onOpenDashboard={() => engineRef.current?.openDashboard()}
            onTitle={() => engineRef.current?.returnToTitle()}
          />
        )}

        {hud.dashboardOpen && (
          <DashboardModal
            compact={isCompact}
            hud={hud}
            onClose={() => engineRef.current?.closeDashboard()}
          />
        )}
      </div>
    </main>
  );
}
