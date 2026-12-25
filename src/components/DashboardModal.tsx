import { X } from 'lucide-react';
import { BUFF_MAP } from '../game/rules';
import type { HudSnapshot } from '../game/types';

interface DashboardModalProps {
  compact: boolean;
  hud: HudSnapshot;
  onClose: () => void;
}

function RigBlueprintSvg({
  compact,
  assistantLevel,
}: {
  compact: boolean;
  assistantLevel: number;
}) {
  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden rounded-lg border border-[#334155] bg-[#101622] ${
        compact ? 'p-1.5' : 'p-3'
      }`}
    >
      <svg
        viewBox="0 0 180 112"
        className={compact ? 'h-[78px] w-full' : 'h-28 w-full'}
        role="img"
        aria-label="Cetak biru DRILL-09 dan BIT-01"
      >
        {/* Subtle technical grid */}
        <g stroke="#243044" strokeWidth="0.7" opacity="0.7">
          <line x1="0" y1="28" x2="180" y2="28" />
          <line x1="0" y1="56" x2="180" y2="56" />
          <line x1="0" y1="84" x2="180" y2="84" />
          <line x1="45" y1="0" x2="45" y2="112" />
          <line x1="90" y1="0" x2="90" y2="112" />
          <line x1="135" y1="0" x2="135" y2="112" />
        </g>

        {/* Rotating radar sweep ring */}
        <g transform="translate(90, 56)">
          <g className="animate-spin-slow">
            <circle cx="0" cy="0" r="42" fill="none" stroke="#2DD4BF" strokeWidth="1.2" strokeDasharray="6 6" opacity="0.55" />
            <path d="M0,0 L42,0 A42,42 0 0,0 29.7,-29.7 Z" fill="#2DD4BF" opacity="0.14" />
            {/* Orbiting BIT-01 drone on blueprint */}
            <g transform="translate(42, 0)">
              <polygon points="0,-7 6,0 0,7 -6,0" fill="#7EE8D9" stroke="#0E121A" strokeWidth="1.5" />
              <circle cx="0" cy="0" r="2" fill="#F4CE7A" />
            </g>
          </g>

          <g className="animate-spin-reverse-slow">
            <circle cx="0" cy="0" r="28" fill="none" stroke="#E5A93C" strokeWidth="1" strokeDasharray="4 7" opacity="0.5" />
          </g>

          {/* Stylized DRILL-09 chassis silhouette */}
          <g className="animate-float-gentle">
            <rect x="-15" y="-12" width="30" height="24" rx="5" fill="#263142" stroke="#E5A93C" strokeWidth="2" />
            <rect x="-9" y="-6" width="18" height="9" rx="2" fill="#0E121A" stroke="#7EE8D9" strokeWidth="1.2" />
            <circle className="animate-pulse-core" cx="-3" cy="-1.5" r="2.2" fill="#7EE8D9" />
            <circle className="animate-pulse-core" cx="3" cy="-1.5" r="2.2" fill="#7EE8D9" />
            <polygon points="-11,12 11,12 6,21 -6,21" fill="#E5A93C" stroke="#0E121A" strokeWidth="1.5" />
            <rect x="-20" y="-4" width="5" height="10" rx="1.5" fill="#9E691B" />
            <rect x="15" y="-4" width="5" height="10" rx="1.5" fill="#9E691B" />
          </g>
        </g>

        <text x="8" y="14" fill="#7EE8D9" fontFamily="JetBrains Mono, monospace" fontSize="8" fontWeight="700">
          DRILL-09
        </text>
        <text x="172" y="14" textAnchor="end" fill="#F4CE7A" fontFamily="JetBrains Mono, monospace" fontSize="8" fontWeight="700">
          BIT-01 Lv.{assistantLevel}
        </text>
      </svg>
    </div>
  );
}

export function DashboardModal({ compact, hud, onClose }: DashboardModalProps) {
  const milestones = [5, 10, 15, 20];
  const { playerStats: st, career } = hud;
  const totalBuffStacks = hud.activeBuffs.reduce((acc, b) => acc + b.stacks, 0);

  return (
    <div
      className={`animate-backdrop-in fixed inset-0 z-40 flex items-center justify-center bg-[#090D14]/84 ${
        compact ? 'p-2.5' : 'p-5'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-title"
        className={`ui-bevel animate-ui-unfold w-full overflow-hidden rounded-xl ${
          compact ? 'max-h-[96%] max-w-[780px] px-4 py-3' : 'max-h-[88vh] max-w-2xl overflow-y-auto p-6'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between border-b border-[#334155] ${
            compact ? 'pb-2' : 'pb-4'
          }`}
        >
          <div className={compact ? 'flex items-baseline gap-2.5' : ''}>
            <h2
              id="dashboard-title"
              className={`font-display font-bold tracking-wider text-[#F2EFE9] ${compact ? 'text-lg leading-none' : 'text-2xl lg:text-3xl'}`}
            >
              Dashboard Pilot
            </h2>
            <span className={`font-display font-bold tracking-widest text-[#7EE8D9] ${compact ? 'text-[9px]' : 'text-[11px]'}`}>
              PANEL SISTEM &amp; KARIER
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            aria-label="Tutup Dashboard"
            className={`game-icon-btn flex items-center justify-center rounded-md cursor-pointer ${
              compact ? 'h-7 w-7' : 'h-10 w-10'
            }`}
          >
            <X className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
          </button>
        </div>

        {/* Body — compact fits 2 columns cleanly with zero scroll or clipping on 844×390 */}
        <div className={compact ? 'mt-2.5 grid grid-cols-[1.08fr_0.92fr] gap-2.5' : 'mt-4 flex flex-col gap-5'}>
          {/* Left column: Blueprint + Career Strip */}
          <div className={compact ? 'flex flex-col gap-2' : 'grid grid-cols-[200px_1fr] items-stretch gap-4'}>
            <RigBlueprintSvg compact={compact} assistantLevel={st.assistantLevel} />

            <div className="grid grid-cols-2 gap-1.5">
              <div className={`rounded-lg border border-[#334155] bg-[#121822] ${compact ? 'px-2.5 py-1.5' : 'p-3'}`}>
                <span className="font-display block text-[9px] font-bold tracking-wider text-[#94A3B8]">
                  SKOR TERBAIK
                </span>
                <span className={`font-mono-tabular block font-bold text-[#F4CE7A] ${compact ? 'text-sm leading-tight' : 'mt-0.5 text-xl'}`}>
                  {career.bestScore.toLocaleString('id-ID')}
                </span>
              </div>
              <div className={`rounded-lg border border-[#334155] bg-[#121822] ${compact ? 'px-2.5 py-1.5' : 'p-3'}`}>
                <span className="font-display block text-[9px] font-bold tracking-wider text-[#94A3B8]">
                  STAGE PUNCAK
                </span>
                <span className={`font-mono-tabular block font-bold text-[#7EE8D9] ${compact ? 'text-sm leading-tight' : 'mt-0.5 text-xl'}`}>
                  {career.highestStage}
                </span>
              </div>
              <div className={`rounded-lg border border-[#334155] bg-[#121822] ${compact ? 'px-2.5 py-1.5' : 'p-3'}`}>
                <span className="font-display block text-[9px] font-bold tracking-wider text-[#94A3B8]">
                  BOS KALAH
                </span>
                <span className={`font-mono-tabular block font-bold text-[#F39586] ${compact ? 'text-sm leading-tight' : 'mt-0.5 text-xl'}`}>
                  {career.totalBossesDefeated}
                </span>
              </div>
              <div className={`rounded-lg border border-[#334155] bg-[#121822] ${compact ? 'px-2.5 py-1.5' : 'p-3'}`}>
                <span className="font-display block text-[9px] font-bold tracking-wider text-[#94A3B8]">
                  MUSUH HANCUR
                </span>
                <span className={`font-mono-tabular block font-bold text-[#F2EFE9] ${compact ? 'text-sm leading-tight' : 'mt-0.5 text-xl'}`}>
                  {career.totalKills}
                </span>
              </div>
            </div>
          </div>

          {/* Right column (or bottom grid on desktop): Stats & Buffs */}
          <div className={compact ? 'flex flex-col justify-between gap-2' : 'grid grid-cols-2 gap-4'}>
            <div className={`divide-y divide-[#283344] rounded-lg border border-[#334155] bg-[#121822] ${compact ? 'px-3 text-[11px]' : 'px-3.5 text-sm'}`}>
              <div className={`flex items-center justify-between ${compact ? 'py-1' : 'py-2'}`}>
                <span className="text-[#CBD5E1]">Damage Dasar</span>
                <span className="font-mono-tabular font-bold text-[#F4CE7A]">{st.damage}</span>
              </div>
              <div className={`flex items-center justify-between ${compact ? 'py-1' : 'py-2'}`}>
                <span className="text-[#CBD5E1]">Kecepatan Tembak</span>
                <span className="font-mono-tabular font-bold text-[#7EE8D9]">{st.fireRate.toFixed(1)}/dtk</span>
              </div>
              <div className={`flex items-center justify-between ${compact ? 'py-1' : 'py-2'}`}>
                <span className="text-[#CBD5E1]">Proyektil</span>
                <span className="font-mono-tabular font-bold text-[#F2EFE9]">{st.projectiles}</span>
              </div>
              <div className={`flex items-center justify-between ${compact ? 'py-1' : 'py-2'}`}>
                <span className="text-[#CBD5E1]">Tembus / Kritikal</span>
                <span className="font-mono-tabular font-bold text-[#F39586]">
                  +{st.pierce} · {Math.round(st.critChance * 100)}%
                </span>
              </div>
              <div className={`flex items-center justify-between ${compact ? 'py-1' : 'py-2'}`}>
                <span className="text-[#CBD5E1]">HP Bar / Regen</span>
                <span className="font-mono-tabular font-bold text-[#7EE8D9]">
                  {hud.maxHp} · +{st.hpRegenPerSec.toFixed(1)}/dtk
                </span>
              </div>
            </div>

            <div className="flex flex-col">
              <span className="font-display mb-1 text-[9px] font-bold tracking-widest text-[#94A3B8]">
                BUFF AKTIF ({totalBuffStacks})
              </span>
              {hud.activeBuffs.length === 0 ? (
                <div
                  className={`flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#334155] bg-[#121822] px-3 text-center text-[#94A3B8] ${
                    compact ? 'min-h-[44px] text-[10px]' : 'min-h-[120px] text-xs'
                  }`}
                >
                  Selesaikan Stage untuk memilih peningkatan.
                </div>
              ) : (
                <div
                  className={`flex flex-col gap-1 overflow-y-auto pr-1 ${
                    compact ? 'max-h-[58px]' : 'max-h-[136px]'
                  }`}
                >
                  {hud.activeBuffs.map((item) => {
                    const def = BUFF_MAP[item.id];
                    if (!def) return null;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-md border border-[#334155] bg-[#121822] px-2.5 py-1 text-[11px]"
                      >
                        <span className="font-display font-bold text-[#F2EFE9]">{def.name}</span>
                        <span className="font-mono-tabular font-bold text-[#F4CE7A]">
                          Lv {item.stacks}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer: Boss Milestone Tracker + Close Button */}
        <div
          className={`flex items-center justify-between gap-2.5 border-t border-[#334155] ${
            compact ? 'mt-2.5 pt-2' : 'mt-5 pt-4'
          }`}
        >
          <div className={`grid flex-1 grid-cols-4 ${compact ? 'gap-1.5' : 'gap-2'}`}>
            {milestones.map((m) => {
              const reached = career.highestStage >= m || hud.stage >= m;
              const defeated = career.highestStage > m || hud.stage > m;
              return (
                <div
                  key={m}
                  className={`flex flex-col items-center rounded-md border text-center ${
                    compact ? 'px-1 py-1' : 'px-2 py-2'
                  } ${
                    defeated
                      ? 'border-[#2DD4BF] bg-[#122D2D]'
                      : reached
                        ? 'border-[#E05A47] bg-[#2D1A1C]'
                        : 'border-[#334155] bg-[#121822]'
                  }`}
                >
                  <span className={`font-display leading-none font-bold tracking-wider text-[#F2EFE9] ${compact ? 'text-[10px]' : 'text-xs'}`}>
                    Stg {m}
                  </span>
                  <span className={`mt-0.5 leading-none text-[#94A3B8] ${compact ? 'text-[8px]' : 'text-[10px]'}`}>
                    {defeated ? 'Selesai' : reached ? 'Bos!' : 'Kunci'}
                  </span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className={`game-btn-primary shrink-0 rounded-md font-bold tracking-wider whitespace-nowrap cursor-pointer ${
              compact ? 'px-4 py-1.5 text-xs' : 'px-6 py-2.5 text-sm'
            }`}
          >
            Kembali
          </button>
        </div>
      </div>
    </div>
  );
}
