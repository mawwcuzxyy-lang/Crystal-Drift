import { Home, LayoutGrid, Play, RotateCcw } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface GameOverModalProps {
  compact: boolean;
  hud: HudSnapshot;
  onContinue: () => void;
  onRestartFresh: () => void;
  onOpenDashboard: () => void;
  onTitle: () => void;
}

export function GameOverModal({
  compact,
  hud,
  onContinue,
  onRestartFresh,
  onOpenDashboard,
  onTitle,
}: GameOverModalProps) {
  const resumeStage = Math.max(1, hud.savedStage || hud.stage);
  return (
    <div
      className={`animate-backdrop-in fixed inset-0 z-30 flex items-center justify-center bg-[#090D14]/82 ${
        compact ? 'p-3' : 'p-4'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className={`ui-bevel animate-modal-enter w-full rounded-xl text-center ${
          compact ? 'max-w-[460px] p-4' : 'max-w-md p-6'
        }`}
      >
        {/* Fractured animated geode emblem */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 64 64"
            className={compact ? 'mb-1 h-10 w-10' : 'mb-2 h-14 w-14'}
            aria-hidden="true"
          >
            <g className="animate-spin-reverse-slow">
              <polygon
                points="32,5 55,18 55,46 32,59 9,46 9,18"
                fill="none"
                stroke="#E05A47"
                strokeWidth="2"
                strokeDasharray="6 5"
                opacity="0.7"
              />
            </g>
            <g className="animate-pulse-core">
              <polygon
                points="32,14 46,24 41,46 32,51 23,46 18,24"
                fill="#8C2D23"
                stroke="#0E121A"
                strokeWidth="2.5"
              />
              <polygon points="32,17 42,25 32,37 22,25" fill="#E05A47" />
              <path d="M27 23l6 10-4 8" fill="none" stroke="#0E121A" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="32" cy="26" r="3" fill="#F4CE7A" />
            </g>
          </svg>

          {hud.isNewRecord && (
            <span className="font-display text-[10px] font-bold tracking-[0.2em] text-[#7EE8D9]">
              REKOR BARU TERCAPAI
            </span>
          )}
          <h2
            id="gameover-title"
            className={`font-display font-bold tracking-wider text-[#F2EFE9] ${
              compact ? 'text-xl' : 'text-3xl'
            }`}
          >
            Misi Berakhir
          </h2>
        </div>

        <div
          className={`flex flex-col items-center border-y border-[#334155] ${
            compact ? 'mt-2.5 py-2' : 'mt-4 py-3.5'
          }`}
        >
          <span className="font-display text-[10px] font-bold tracking-widest text-[#94A3B8]">
            SKOR AKHIR
          </span>
          <span
            className={`font-mono-tabular mt-0.5 leading-none font-bold text-[#F4CE7A] ${
              compact ? 'text-3xl' : 'text-5xl'
            }`}
          >
            {Math.round(hud.score).toLocaleString('id-ID')}
          </span>
        </div>

        <div className={`grid grid-cols-3 gap-2 ${compact ? 'mt-2' : 'mt-3.5'}`}>
          <div className="flex flex-col items-center">
            <span className="font-display text-[9px] font-bold tracking-widest text-[#94A3B8]">
              STAGE
            </span>
            <span className={`font-mono-tabular mt-0.5 font-bold text-[#7EE8D9] ${compact ? 'text-base' : 'text-lg'}`}>
              {hud.stage}
            </span>
          </div>
          <div className="flex flex-col items-center border-x border-[#334155]">
            <span className="font-display text-[9px] font-bold tracking-widest text-[#94A3B8]">
              BOS
            </span>
            <span className={`font-mono-tabular mt-0.5 font-bold text-[#F39586] ${compact ? 'text-base' : 'text-lg'}`}>
              {hud.bossesDefeated}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-display text-[9px] font-bold tracking-widest text-[#94A3B8]">
              MUSUH
            </span>
            <span className={`font-mono-tabular mt-0.5 font-bold text-[#F2EFE9] ${compact ? 'text-base' : 'text-lg'}`}>
              {hud.enemiesDefeated}
            </span>
          </div>
        </div>

        <div className={compact ? 'mt-3 flex flex-col gap-2' : 'mt-5 flex flex-col gap-2.5'}>
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onContinue();
            }}
            className={`game-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-md font-bold tracking-wider cursor-pointer ${
              compact ? 'px-5 py-2 text-sm' : 'px-6 py-3 text-base'
            }`}
          >
            <Play className="h-4 w-4 fill-current" />
            Lanjutkan Stage {resumeStage}
          </button>

          <div className={compact ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 gap-2.5'}>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestartFresh();
              }}
              className={`game-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-md font-bold tracking-wider cursor-pointer ${
                compact ? 'px-2.5 py-2 text-[11px]' : 'px-4 py-2.5 text-sm'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Mulai Baru
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenDashboard();
              }}
              className={`game-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-md font-bold tracking-wider cursor-pointer ${
                compact ? 'px-2.5 py-2 text-[11px]' : 'px-4 py-2.5 text-sm'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#7EE8D9]" />
              Dashboard
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTitle();
              }}
              className={`game-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-md font-bold tracking-wider cursor-pointer ${
                compact ? 'px-2.5 py-2 text-[11px]' : 'col-span-2 px-6 py-2.5 text-sm'
              }`}
            >
              <Home className="h-3.5 w-3.5" />
              Menu Utama
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
