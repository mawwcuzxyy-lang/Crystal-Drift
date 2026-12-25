import { Home, LayoutGrid, Maximize2, Minimize2, Play, RotateCcw } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface PauseModalProps {
  compact: boolean;
  hud: HudSnapshot;
  isFullscreen: boolean;
  onResume: () => void;
  onOpenDashboard: () => void;
  onToggleFullscreen: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  compact,
  hud,
  isFullscreen,
  onResume,
  onOpenDashboard,
  onToggleFullscreen,
  onRestart,
  onTitle,
}: PauseModalProps) {
  return (
    <div
      className={`animate-backdrop-in fixed inset-0 z-30 flex items-center justify-center bg-[#090D14]/76 ${
        compact ? 'p-3' : 'p-4'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className={`ui-bevel animate-modal-enter w-full rounded-xl text-center ${
          compact ? 'max-w-[460px] p-4' : 'max-w-sm p-6'
        }`}
      >
        {/* Header with rotating brass mechanical core emblem */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 64 64"
            className={compact ? 'h-10 w-10 mb-1' : 'h-14 w-14 mb-2'}
            aria-hidden="true"
          >
            <g className="animate-spin-slow">
              <circle
                cx="32"
                cy="32"
                r="25"
                fill="none"
                stroke="#E5A93C"
                strokeWidth="2.5"
                strokeDasharray="7 5"
              />
              <circle cx="32" cy="7" r="3" fill="#7EE8D9" />
              <circle cx="32" cy="57" r="3" fill="#7EE8D9" />
            </g>
            <circle cx="32" cy="32" r="17" fill="#121822" stroke="#475569" strokeWidth="2" />
            <rect x="25" y="23" width="5" height="18" rx="1.5" fill="#F4CE7A" />
            <rect x="34" y="23" width="5" height="18" rx="1.5" fill="#F4CE7A" />
          </svg>
          <h2
            id="pause-title"
            className={`font-display font-bold tracking-wider text-[#F2EFE9] ${
              compact ? 'text-xl' : 'text-2xl lg:text-3xl'
            }`}
          >
            Jeda Permainan
          </h2>
        </div>

        <div
          className={`grid grid-cols-3 gap-2 border-y border-[#334155] ${
            compact ? 'mt-2.5 py-2' : 'mt-4 py-3.5'
          }`}
        >
          <div className="flex flex-col items-center">
            <span className="font-display text-[9px] font-bold tracking-widest text-[#94A3B8]">
              SKOR
            </span>
            <span className={`font-mono-tabular mt-0.5 font-bold text-[#F4CE7A] ${compact ? 'text-base' : 'text-xl'}`}>
              {Math.round(hud.score).toLocaleString('id-ID')}
            </span>
          </div>
          <div className="flex flex-col items-center border-x border-[#334155]">
            <span className="font-display text-[9px] font-bold tracking-widest text-[#94A3B8]">
              STAGE
            </span>
            <span className={`font-mono-tabular mt-0.5 font-bold text-[#7EE8D9] ${compact ? 'text-base' : 'text-xl'}`}>
              {hud.stage}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-display text-[9px] font-bold tracking-widest text-[#94A3B8]">
              MUSUH
            </span>
            <span className={`font-mono-tabular mt-0.5 font-bold text-[#F2EFE9] ${compact ? 'text-base' : 'text-xl'}`}>
              {hud.enemiesDefeated}
            </span>
          </div>
        </div>

        {/* Actions: compact uses clean 2x2 grid under primary button so nothing overflows 390px */}
        <div className={compact ? 'mt-3 flex flex-col gap-2' : 'mt-5 flex flex-col gap-2.5'}>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className={`game-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-md font-bold tracking-wider cursor-pointer ${
              compact ? 'px-4 py-2 text-sm' : 'px-6 py-3 text-base'
            }`}
          >
            <Play className="h-4 w-4 fill-current" />
            Lanjutkan
          </button>

          <div className={compact ? 'grid grid-cols-2 gap-2' : 'flex flex-col gap-2.5'}>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenDashboard();
              }}
              className={`game-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-md font-bold tracking-wider cursor-pointer ${
                compact ? 'px-3 py-2 text-xs' : 'px-5 py-2.5 text-sm'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#7EE8D9]" />
              Dashboard
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              className={`game-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-md font-bold tracking-wider cursor-pointer ${
                compact ? 'px-3 py-2 text-xs' : 'px-5 py-2.5 text-sm'
              }`}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 text-[#F4CE7A]" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-[#F4CE7A]" />
              )}
              {isFullscreen ? 'Normal' : 'Full Layar'}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className={`game-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-md font-bold tracking-wider cursor-pointer ${
                compact ? 'px-3 py-2 text-xs' : 'px-5 py-2.5 text-sm'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Mulai Ulang
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTitle();
              }}
              className={`game-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-md font-bold tracking-wider cursor-pointer ${
                compact ? 'px-3 py-2 text-xs' : 'px-5 py-2.5 text-sm'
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
