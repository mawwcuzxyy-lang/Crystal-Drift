import { Maximize2, Minimize2 } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  compact: boolean;
  hud: HudSnapshot;
  isFullscreen: boolean;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onOpenDashboard: () => void;
  onTriggerDash: () => void;
}

export function HudOverlay({
  compact,
  hud,
  isFullscreen,
  onPause,
  onRestart,
  onToggleMute,
  onToggleFullscreen,
  onOpenDashboard,
  onTriggerDash,
}: HudOverlayProps) {
  const hpPct = Math.min(100, Math.max(0, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostHpPct = Math.min(100, Math.max(hpPct, (hud.ghostHp / Math.max(1, hud.maxHp)) * 100));
  const hpBarColor =
    hpPct <= 28 ? '#E05A47' : hpPct <= 55 ? '#E5A93C' : '#2DD4BF';
  const progressPct = Math.min(100, Math.round((hud.stageProgress / Math.max(1, hud.stageGoal)) * 100));
  const bossHpPct = Math.min(100, Math.max(0, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100));
  const bossGhostPct = Math.min(100, Math.max(bossHpPct, (hud.bossGhostHp / Math.max(1, hud.bossMaxHp)) * 100));
  const iconBtnSize = compact ? 'h-8 w-8' : 'h-9 w-9';

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-10 flex flex-col justify-between ${
        compact ? 'px-3 py-2.5' : 'px-4 py-3.5 lg:px-5 lg:py-4'
      }`}
    >
      {/* Low-HP / Hurt screen flash vignette */}
      {hud.hurtTick > 0 && (
        <div
          key={`hurt-${hud.hurtTick}`}
          className="animate-hurt-flash pointer-events-none fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 100px 24px rgba(224, 90, 71, 0.7)',
          }}
        />
      )}

      {/* Perimeter Top Row — Leaves center playfield unobstructed */}
      <div className={`flex items-start justify-between ${compact ? 'gap-2' : 'gap-2.5'}`}>
        {/* Top-Left Cluster: Vitality + Stage Progress + Shield */}
        <div
          className={`hud-plaque flex items-center rounded-lg ${
            compact ? 'gap-2 px-2.5 py-1.5' : 'gap-3 px-3 py-2'
          }`}
        >
          <div className={`flex flex-col ${compact ? 'min-w-[104px]' : 'min-w-[144px]'}`}>
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className={`font-display font-bold tracking-widest text-[#94A3B8] ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
                  HP
                </span>
                {hud.playerStats.hpRegenPerSec > 0 && (
                  <span className={`font-mono-tabular font-bold text-[#7EE8D9] ${compact ? 'text-[8px]' : 'text-[9px]'}`}>
                    +{hud.playerStats.hpRegenPerSec}/dtk
                  </span>
                )}
              </div>
              <span className={`font-mono-tabular font-bold leading-none text-[#F2EFE9] ${compact ? 'text-[10px]' : 'text-xs'}`}>
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div
              className={`relative mt-1 w-full overflow-hidden rounded-full border border-[#334155] bg-[#0E121A] ${
                compact ? 'h-2.5' : 'h-3'
              }`}
              role="progressbar"
              aria-label={`HP ${hud.hp} dari ${hud.maxHp}`}
              aria-valuenow={hud.hp}
              aria-valuemin={0}
              aria-valuemax={hud.maxHp}
            >
              <div
                className="absolute inset-y-0 left-0 bg-[#F4CE7A] transition-[width] duration-150"
                style={{ width: `${ghostHpPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 transition-[width,background-color] duration-150"
                style={{ width: `${hpPct}%`, backgroundColor: hpBarColor }}
              />
            </div>
          </div>

          <div className={`w-px bg-[#334155] ${compact ? 'h-6' : 'h-8'}`} aria-hidden="true" />

          <div className={`flex flex-col ${compact ? 'min-w-[66px]' : 'min-w-[80px]'}`}>
            <div className="flex items-baseline justify-between gap-2">
              <span className={`font-display font-bold tracking-widest text-[#94A3B8] ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
                {hud.isBossStage ? 'BOS' : 'STAGE'}
              </span>
              <span className={`font-mono-tabular font-bold leading-none text-[#F2EFE9] ${compact ? 'text-[11px]' : 'text-xs'}`}>
                {hud.stage}
              </span>
            </div>
            {!hud.bossActive ? (
              <div className="mt-1 flex items-center gap-1.5">
                <div className={`overflow-hidden rounded-full border border-[#334155] bg-[#0E121A] ${compact ? 'h-1.5 w-12' : 'h-2 w-16'}`}>
                  <div
                    className="h-full bg-[#2DD4BF] transition-[width] duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className={`font-mono-tabular leading-none text-[#CBD5E1] ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
                  {hud.stageProgress}/{hud.stageGoal}
                </span>
              </div>
            ) : (
              <span className={`font-display mt-0.5 font-bold leading-none text-[#F39586] ${compact ? 'text-[9px]' : 'text-[11px]'}`}>
                ARENA BOS
              </span>
            )}
          </div>

          {hud.shieldActive && (
            <>
              <div className={`w-px bg-[#334155] ${compact ? 'h-6' : 'h-8'}`} aria-hidden="true" />
              <div className="flex items-center gap-1" aria-label="Perisai aktif">
                <svg viewBox="0 0 24 24" className={compact ? 'h-3.5 w-3.5 text-[#7EE8D9]' : 'h-4 w-4 text-[#7EE8D9]'} fill="currentColor">
                  <path d="M12 2L4 5.5v6.2c0 5 3.4 9.5 8 10.8 4.6-1.3 8-5.8 8-10.8V5.5L12 2z" />
                </svg>
                {!compact && (
                  <span className="font-display text-[11px] font-bold tracking-wider text-[#7EE8D9]">
                    PERISAI
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* Top-Center: Boss HP Bar visible on BOTH compact landscape phones and desktop */}
        {hud.bossActive && (
          <div
            className={`hud-plaque flex flex-1 flex-col rounded-lg border-[#E05A47] ${
              compact ? 'max-w-[230px] px-2.5 py-1.5' : 'max-w-sm px-3.5 py-2'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`font-display truncate font-bold tracking-widest text-[#F39586] ${compact ? 'text-[9px]' : 'text-xs'}`}>
                {hud.bossName}
              </span>
              <span className={`font-mono-tabular shrink-0 font-bold text-[#F2EFE9] ${compact ? 'text-[9px]' : 'text-xs'}`}>
                {hud.bossHp}/{hud.bossMaxHp}
              </span>
            </div>
            <div className={`relative w-full overflow-hidden rounded-full border border-[#0E121A] bg-[#10151F] ${compact ? 'mt-1 h-2' : 'mt-1.5 h-2.5'}`}>
              <div
                className="absolute inset-y-0 left-0 bg-[#F4CE7A]"
                style={{ width: `${bossGhostPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-[#E05A47]"
                style={{ width: `${bossHpPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Top-Right Cluster: Score + Combo + Utility Buttons */}
        <div className={`flex items-start ${compact ? 'gap-1.5' : 'gap-2'}`}>
          <div
            className={`hud-plaque flex items-center rounded-lg ${
              compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
            }`}
          >
            <div className="flex flex-col items-end">
              <div className="flex items-center gap-1.5">
                {hud.combo >= 2 && (
                  <span className={`font-display font-bold leading-none tracking-wider text-[#7EE8D9] ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
                    ×{hud.combo}
                  </span>
                )}
                <span className={`font-display font-bold leading-none tracking-widest text-[#94A3B8] ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
                  SKOR
                </span>
              </div>
              <span
                key={`score-${hud.scoreTick}`}
                className={`font-mono-tabular mt-0.5 leading-none font-bold text-[#F4CE7A] ${
                  compact ? 'text-xl' : 'text-2xl'
                } ${hud.scoreTick > 0 ? 'animate-score-pop' : ''}`}
                data-testid="hud-score"
              >
                {Math.round(hud.score).toLocaleString('id-ID')}
              </span>
              {hud.combo >= 2 && (
                <div className={`mt-1 h-1 overflow-hidden rounded-full bg-[#0E121A] ${compact ? 'w-12' : 'w-16'}`}>
                  <div
                    className="h-full bg-[#2DD4BF]"
                    style={{ width: `${Math.round(hud.comboTimerRatio * 100)}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          <div className={`pointer-events-auto flex items-center ${compact ? 'gap-1' : 'gap-1.5'}`}>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              aria-label={isFullscreen ? 'Keluar dari layar penuh' : 'Aktifkan layar penuh'}
              title={isFullscreen ? 'Keluar Full Layar' : 'Full Layar'}
              className={`game-icon-btn flex items-center justify-center rounded-md cursor-pointer ${iconBtnSize}`}
            >
              {isFullscreen ? (
                <Minimize2 className={compact ? 'h-3.5 w-3.5 text-[#F4CE7A]' : 'h-4 w-4 text-[#F4CE7A]'} />
              ) : (
                <Maximize2 className={compact ? 'h-3.5 w-3.5 text-[#F4CE7A]' : 'h-4 w-4 text-[#F4CE7A]'} />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenDashboard();
              }}
              aria-label="Buka Dashboard Pilot"
              title="Dashboard [Tab]"
              className={`game-icon-btn flex items-center justify-center rounded-md cursor-pointer ${iconBtnSize}`}
            >
              <svg viewBox="0 0 24 24" className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? 'Nyalakan suara' : 'Matikan suara'}
              title="Suara [M]"
              className={`game-icon-btn flex items-center justify-center rounded-md cursor-pointer ${iconBtnSize}`}
            >
              {hud.muted ? (
                <svg viewBox="0 0 24 24" className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" strokeLinejoin="round" />
                  <path d="M23 9l-6 6M17 9l6 6" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" strokeLinejoin="round" />
                  <path d="M15.5 8.5a5 5 0 010 7" strokeLinecap="round" />
                </svg>
              )}
            </button>

            {!compact && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                aria-label="Mulai ulang permainan"
                title="Ulang [R]"
                className={`game-icon-btn flex items-center justify-center rounded-md cursor-pointer ${iconBtnSize}`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M3 12a9 9 0 103-6.7L3 8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M3 3v5h5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Jeda permainan"
              title="Jeda [P]"
              className={`game-icon-btn flex items-center justify-center rounded-md cursor-pointer ${iconBtnSize}`}
            >
              <svg viewBox="0 0 24 24" className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Transient Stage / Boss Entry Banner */}
      {hud.stageBannerTick > 0 && hud.stageBannerText && (
        <div
          key={`banner-${hud.stageBannerTick}`}
          className={`animate-stage-banner pointer-events-none fixed left-1/2 -translate-x-1/2 text-center ${
            compact ? 'top-16' : 'top-24'
          }`}
        >
          <span
            className={`font-display text-stroke-heavy font-bold tracking-[0.2em] ${
              compact ? 'text-xl' : 'text-2xl lg:text-3xl'
            } ${hud.isBossStage ? 'text-[#F39586]' : 'text-[#F4CE7A]'}`}
          >
            {hud.stageBannerText}
          </span>
        </div>
      )}

      {/* Perimeter Bottom Row: Compact BIT-01 + Master Escape badge & Ergonomic Right-Thumb Dash Pad */}
      <div className="flex items-end justify-between gap-2.5">
        <div
          className={`hud-plaque flex items-center gap-2 rounded-lg ${
            compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-xs'
          }`}
        >
          <span className="inline-block h-2 w-2 rounded-full bg-[#2DD4BF] animate-pulse-core" aria-hidden="true" />
          <span className="font-display font-bold tracking-wider text-[#7EE8D9]">
            {hud.playerStats.hasDroneWingman ? 'BIT-01+02' : 'BIT-01'} Lv.{hud.playerStats.assistantLevel}
          </span>
          <span className="text-[#475569]">·</span>
          <span className="font-mono-tabular text-[#CBD5E1]">
            {hud.activeBuffs.reduce((acc, b) => acc + b.stacks, 0)} Buff
          </span>
          {hud.playerStats.hasMasterEscape && (
            <>
              <span className="text-[#475569]">·</span>
              <span
                className={`font-display font-bold tracking-wider ${
                  hud.masterEscapeReadyRatio >= 0.99 ? 'text-[#F4CE7A]' : 'text-[#94A3B8]'
                }`}
              >
                {hud.masterEscapeReadyRatio >= 0.99
                  ? 'ESC SIAP'
                  : `ESC ${Math.round(hud.masterEscapeReadyRatio * 100)}%`}
              </span>
            </>
          )}
          {!compact && !hud.playerStats.hasMasterEscape && (
            <>
              <span className="text-[#475569]">·</span>
              <span className="text-[#94A3B8]">Auto-Attack</span>
            </>
          )}
        </div>

        {/* Ergonomic circular thumb Dash pad with instant onPointerDown + SVG radial cooldown ring */}
        {(() => {
          const dashReady = hud.dashReadyRatio >= 0.99;
          const r = 28;
          const circ = 2 * Math.PI * r;
          const offset = circ * (1 - Math.max(0, Math.min(1, hud.dashReadyRatio)));
          return (
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                e.currentTarget.blur();
                onTriggerDash();
              }}
              onClick={(e) => {
                e.currentTarget.blur();
              }}
              aria-label="Aktifkan Pulse Dash"
              className={`pointer-events-auto relative ml-auto flex shrink-0 items-center justify-center rounded-full border-2 transition-transform active:scale-90 cursor-pointer ${
                compact ? 'h-16 w-16' : 'h-[72px] w-[72px]'
              } ${
                dashReady
                  ? 'border-[#7EE8D9] bg-[#13353A]/95 text-[#7EE8D9] shadow-[0_4px_0_#0A1E22,0_0_20px_rgba(45,212,191,0.3)] hover:scale-105'
                  : 'border-[#334155] bg-[#18202D]/90 text-[#94A3B8]'
              }`}
            >
              <svg
                viewBox="0 0 64 64"
                className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="32"
                  cy="32"
                  r={r}
                  fill="none"
                  stroke="#0E121A"
                  strokeWidth="4"
                  opacity="0.7"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={r}
                  fill="none"
                  stroke={dashReady ? '#F4CE7A' : '#2DD4BF'}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={offset}
                />
              </svg>
              <div className="pointer-events-none relative flex flex-col items-center justify-center">
                <svg viewBox="0 0 24 24" className={compact ? 'h-5 w-5' : 'h-6 w-6'} fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M13 2L3 14h8l-1 8 10-12h-8l1-8z" strokeLinejoin="round" />
                </svg>
                <span className="font-display mt-0.5 text-[9px] leading-none font-bold tracking-wider">
                  {dashReady ? 'DASH' : 'ISI'}
                </span>
              </div>
            </button>
          );
        })()}
      </div>
    </div>
  );
}
