import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveBuffStack, BuffDefinition, BuffId } from '../game/types';

interface BuffCardModalProps {
  compact: boolean;
  stageCleared: number;
  nextIsBoss: boolean;
  choices: BuffDefinition[];
  activeBuffs: ActiveBuffStack[];
  onSelect: (id: BuffId) => void;
}

function BuffIcon({
  id,
  accent,
  compact,
}: {
  id: BuffId;
  accent: BuffDefinition['accent'];
  compact: boolean;
}) {
  const stroke =
    accent === 'brass' ? '#F4CE7A' : accent === 'coral' ? '#F39586' : '#7EE8D9';

  return (
    <svg
      viewBox="0 0 36 36"
      className={compact ? 'h-7 w-7' : 'h-9 w-9'}
      fill="none"
      stroke={stroke}
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id === 'multishot' && (
        <>
          <path d="M18 30V10" />
          <path d="M18 10l-4 5M18 10l4 5" />
          <path d="M9 28l2-14M27 28l-2-14" />
        </>
      )}
      {id === 'firerate' && (
        <>
          <circle cx="18" cy="18" r="11" />
          <path d="M18 12v6l4 3" />
          <path d="M6 8l4 2M30 8l-4 2" />
        </>
      )}
      {id === 'damage' && (
        <polygon points="18,4 22,14 32,14 24,20 27,31 18,24 9,31 12,20 4,14 14,14" />
      )}
      {id === 'turbo' && <path d="M21 4L8 20h9l-2 12 13-16h-9l2-12z" />}
      {id === 'shield_hp' && (
        <>
          <path d="M18 4l12 5v8c0 7-5 12.5-12 15C11 29.5 6 24 6 17V9l12-5z" />
          <path d="M18 12v10M13 17h10" />
        </>
      )}
      {id === 'assistant' && (
        <>
          <polygon points="18,6 28,12 28,24 18,30 8,24 8,12" />
          <circle cx="18" cy="18" r="4" />
          <path d="M3 18h5M28 18h5" />
        </>
      )}
      {id === 'pierce' && (
        <>
          <path d="M4 18h28" />
          <path d="M24 12l8 6-8 6" />
          <path d="M14 9v18" strokeDasharray="3 4" />
        </>
      )}
      {id === 'magnet_score' && (
        <>
          <path d="M9 10v9a9 9 0 0018 0v-9" />
          <path d="M6 10h6M24 10h6" />
          <circle cx="18" cy="8" r="2.5" />
        </>
      )}
      {id === 'crit' && (
        <>
          <circle cx="18" cy="18" r="10" />
          <circle cx="18" cy="18" r="3" />
          <path d="M18 3v6M18 27v6M3 18h6M27 18h6" />
        </>
      )}
      {id === 'master_escape' && (
        <>
          <path d="M6 26c4-10 10-14 20-16" />
          <path d="M20 7l8 3-4 8" />
          <circle cx="9" cy="24" r="3" fill={stroke} opacity="0.35" />
          <path d="M13 28l11-2" strokeDasharray="3 3" />
        </>
      )}
      {id === 'dash_nova' && (
        <>
          <circle cx="18" cy="18" r="5" />
          <circle cx="18" cy="18" r="11" strokeDasharray="5 4" />
          <path d="M18 2v4M18 30v4M2 18h4M30 18h4M7 7l3 3M26 26l3 3M29 7l-3 3M10 26l-3 3" />
        </>
      )}
      {id === 'chain_volt' && (
        <>
          <path d="M14 4L6 18h7l-2 14 12-16h-7l4-12z" />
          <path d="M26 10l4 2-3 5" />
          <circle cx="29" cy="23" r="2.5" />
        </>
      )}
      {id === 'twin_orbit' && (
        <>
          <ellipse cx="18" cy="18" rx="13" ry="6" transform="rotate(-25 18 18)" />
          <circle cx="18" cy="18" r="3" />
          <polygon points="7,12 10,16 7,20 4,16" fill={stroke} />
          <polygon points="29,16 32,20 29,24 26,20" fill={stroke} />
        </>
      )}
      {id === 'vamp_core' && (
        <>
          <path d="M18 29s-10-6.2-10-13a5.5 5.5 0 0110-3.2A5.5 5.5 0 0128 16c0 6.8-10 13-10 13z" />
          <path d="M18 15v7M14.5 18.5h7" />
        </>
      )}
      {id === 'frost_pulse' && (
        <>
          <path d="M18 4v28M4 18h28" />
          <path d="M8.5 8.5l19 19M27.5 8.5l-19 19" />
          <path d="M15 7l3 3 3-3M15 29l3-3 3 3M7 15l3 3-3 3M29 15l-3 3 3 3" />
        </>
      )}
      {id === 'plasma_meteor' && (
        <>
          <circle cx="15" cy="22" r="7" />
          <path d="M19 15L30 4M13 13l9-9M22 20l10-10" />
          <circle cx="13" cy="24" r="2" fill={stroke} />
        </>
      )}
      {id === 'explosive_ko' && (
        <>
          <polygon points="18,4 22,12 31,10 26,18 32,26 22,25 18,32 14,25 4,26 10,18 5,10 14,12" />
          <circle cx="18" cy="18" r="3.5" fill={stroke} opacity="0.45" />
        </>
      )}
      {id === 'nano_regen' && (
        <>
          <circle cx="18" cy="18" r="11" strokeDasharray="5 4" />
          <path d="M18 11v14M11 18h14" strokeWidth="2.8" />
        </>
      )}
      {id === 'titan_hull' && (
        <>
          <path d="M18 4l12 6v9c0 6.5-5 11-12 13C11 30 6 25.5 6 19v-9l12-6z" />
          <rect x="13" y="14" width="10" height="8" rx="1.5" />
        </>
      )}
      {id === 'drone_overclock' && (
        <>
          <polygon points="18,6 28,12 28,24 18,30 8,24 8,12" />
          <path d="M19 11l-5 8h4l-1 6 5-8h-4l1-6z" fill={stroke} />
        </>
      )}
      {id === 'drone_medic' && (
        <>
          <polygon points="18,6 28,12 28,24 18,30 8,24 8,12" />
          <path d="M18 13v10M13 18h10" strokeWidth="2.6" />
        </>
      )}
      {id === 'drone_wingman' && (
        <>
          <polygon points="10,10 16,14 16,22 10,26 4,22 4,14" />
          <polygon points="26,10 32,14 32,22 26,26 20,22 20,14" />
          <path d="M16 18h4" strokeDasharray="2 2" />
        </>
      )}
      {id === 'bullet_speed' && (
        <>
          <path d="M4 18h18" strokeWidth="2.5" />
          <path d="M16 11l9 7-9 7" />
          <path d="M26 12l5 6-5 6" opacity="0.65" />
        </>
      )}
      {id === 'splash_size' && (
        <>
          <circle cx="18" cy="18" r="9" />
          <circle cx="18" cy="18" r="3.5" fill={stroke} />
          <path d="M18 4v4M18 28v4M4 18h4M28 18h4" />
        </>
      )}
      {id === 'dash_range' && (
        <>
          <path d="M5 18h21" strokeDasharray="4 3" />
          <path d="M20 11l10 7-10 7" />
          <circle cx="7" cy="18" r="2.5" fill={stroke} />
        </>
      )}
      {id === 'combo_extender' && (
        <>
          <circle cx="12" cy="18" r="5" />
          <circle cx="24" cy="18" r="5" />
          <path d="M17 18h2" strokeWidth="2.8" />
        </>
      )}
      {id === 'armor_plating' && (
        <>
          <path d="M18 4l12 5v9c0 6.5-5 11.5-12 14C11 29.5 6 24.5 6 18V9l12-5z" />
          <path d="M11 16h14M12 22h12" />
        </>
      )}
      {id === 'relic_magnet' && (
        <>
          <circle cx="18" cy="18" r="11" strokeDasharray="5 4" />
          <path d="M18 24s-5-3.4-5-6.5a2.8 2.8 0 015-1.7 2.8 2.8 0 015 1.7c0 3.1-5 6.5-5 6.5z" fill={stroke} opacity="0.85" />
        </>
      )}
      {id === 'spread_control' && (
        <>
          <circle cx="18" cy="18" r="10" />
          <circle cx="18" cy="18" r="4" />
          <path d="M18 4v6M18 26v6M4 18h6M26 18h6" />
        </>
      )}
      {id === 'drone_damage' && (
        <>
          <polygon points="18,6 28,12 28,24 18,30 8,24 8,12" />
          <polygon points="18,12 22,18 18,24 14,18" fill={stroke} />
        </>
      )}
    </svg>
  );
}

export function BuffCardModal({
  compact,
  stageCleared,
  nextIsBoss,
  choices,
  activeBuffs,
  onSelect,
}: BuffCardModalProps) {
  const [selectedId, setSelectedId] = useState<BuffId | null>(null);
  const pickedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const getStacks = (id: BuffId) => activeBuffs.find((b) => b.id === id)?.stacks ?? 0;

  const triggerPick = useCallback((id: BuffId) => {
    if (pickedRef.current) return;
    pickedRef.current = true;
    setSelectedId(id);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onSelectRef.current(id);
    }, 520);
  }, []);

  // Only clear pending timeout on actual unmount — NEVER when selectedId changes!
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  // Keyboard [1]/[2]/[3] plays the exact same selection animation
  useEffect(() => {
    const onKeyPick = (e: Event) => {
      const custom = e as CustomEvent<BuffId>;
      if (custom.detail) triggerPick(custom.detail);
    };
    window.addEventListener('krystal-pick-buff', onKeyPick);
    return () => window.removeEventListener('krystal-pick-buff', onKeyPick);
  }, [triggerPick]);

  return (
    <div
      className={`animate-backdrop-in fixed inset-0 z-30 flex items-center justify-center bg-[#090D14]/84 ${
        compact ? 'p-3' : 'p-5'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="buff-title"
        className={`w-full text-center ${compact ? 'max-w-[770px]' : 'max-w-3xl'}`}
      >
        <div
          className={`animate-title-reveal flex flex-col items-center transition-opacity duration-300 ${
            selectedId ? 'opacity-25' : 'opacity-100'
          } ${compact ? 'mb-3 gap-0.5' : 'mb-5 gap-1.5'}`}
        >
          <span
            className={`font-display font-bold tracking-[0.22em] ${
              nextIsBoss ? 'text-[#F39586]' : 'text-[#7EE8D9]'
            } ${compact ? 'text-[10px]' : 'text-xs'}`}
          >
            STAGE {stageCleared} SELESAI{nextIsBoss ? ` · BOS STAGE ${stageCleared + 1} MENANTI` : ''}
          </span>
          <h2
            id="buff-title"
            className={`font-display text-stroke-soft font-bold tracking-wider text-[#F4CE7A] ${
              compact ? 'text-xl' : 'text-3xl lg:text-4xl'
            }`}
          >
            Pilih Satu Peningkatan
          </h2>
        </div>

        {/* Always 3-up horizontal even on compact landscape phones */}
        <div className={`grid grid-cols-3 ${compact ? 'gap-2.5' : 'gap-4'}`}>
          {choices.map((card, idx) => {
            const stacks = getStacks(card.id);
            const isRelic = card.rarity === 'relic' || card.maxStacks === 1;
            const isPicked = selectedId === card.id;
            const isDismissed = selectedId !== null && selectedId !== card.id;

            const topColor =
              isRelic
                ? 'bg-gradient-to-r from-[#E5A93C] via-[#FFF4D1] to-[#2DD4BF]'
                : card.accent === 'brass'
                  ? 'bg-[#E5A93C]'
                  : card.accent === 'coral'
                    ? 'bg-[#E05A47]'
                    : 'bg-[#2DD4BF]';
            const ringColor =
              card.accent === 'brass'
                ? '#E5A93C'
                : card.accent === 'coral'
                  ? '#E05A47'
                  : '#2DD4BF';
            const tagColor =
              isRelic
                ? 'text-[#F4CE7A]'
                : card.accent === 'brass'
                  ? 'text-[#F4CE7A]'
                  : card.accent === 'coral'
                    ? 'text-[#F39586]'
                    : 'text-[#7EE8D9]';
            const borderClass = isRelic
              ? 'border-[#E5A93C]/85 hover:border-[#FFF0BA]'
              : card.accent === 'brass'
                ? 'border-[#3C4A61] hover:border-[#F4CE7A]'
                : card.accent === 'coral'
                  ? 'border-[#3C4A61] hover:border-[#F39586]'
                  : 'border-[#3C4A61] hover:border-[#7EE8D9]';

            // Deal/Pick/Dismiss live strictly on the OUTER wrapper so they NEVER collide with .relic-card-glow!
            const outerAnimClass = isPicked
              ? 'animate-card-picked'
              : isDismissed
                ? 'animate-card-dismiss'
                : 'animate-card-deal';

            return (
              <div
                key={card.id}
                className={`relative flex ${outerAnimClass}`}
                style={selectedId === null ? { animationDelay: `${idx * 165}ms` } : undefined}
              >
                {/* Expanding energy burst ring right behind the chosen card */}
                {isPicked && (
                  <div
                    aria-hidden="true"
                    className="animate-card-burst pointer-events-none absolute -inset-2 z-10 rounded-2xl border-[#F4CE7A]"
                    style={{ borderColor: ringColor }}
                  />
                )}

                <button
                  type="button"
                  disabled={selectedId !== null}
                  data-buff-card={card.id}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    triggerPick(card.id);
                  }}
                  className={`group ui-bevel ${
                    isRelic && !selectedId ? 'relic-card-glow' : ''
                  } relative flex w-full flex-col items-center justify-between overflow-hidden rounded-xl border-2 text-center transition-transform duration-150 hover:-translate-y-1.5 active:translate-y-0 cursor-pointer ${
                    compact ? 'p-3' : 'p-5'
                  } ${borderClass}`}
                >
                  {/* Top accent bar */}
                  <div className={`absolute top-0 right-0 left-0 ${isRelic ? 'h-1.5' : 'h-1'} ${topColor}`} />

                  {/* Periodic subtle shimmer across 1/1 Relic cards */}
                  {isRelic && (
                    <div
                      aria-hidden="true"
                      className="animate-shimmer pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-transparent via-[#F4CE7A]/18 to-transparent"
                    />
                  )}

                  <div
                    className={`flex w-full items-center justify-between font-bold ${
                      compact ? 'text-[9px]' : 'text-[11px]'
                    }`}
                  >
                    <span className={`font-display tracking-widest ${tagColor}`}>
                      {card.tag}
                    </span>
                    <span className="font-mono-tabular text-[#94A3B8]">
                      [{idx + 1}]
                    </span>
                  </div>

                  {/* Animated rotating orbital halo behind card icon */}
                  <div
                    className={`relative flex items-center justify-center transition-transform duration-150 group-hover:scale-110 ${
                      compact ? 'my-2 h-14 w-14' : 'my-4 h-20 w-20'
                    }`}
                  >
                    <svg
                      viewBox="0 0 80 80"
                      className={`absolute inset-0 h-full w-full ${
                        idx % 2 === 0 ? 'animate-spin-slow' : 'animate-spin-reverse-slow'
                      }`}
                      aria-hidden="true"
                    >
                      <circle
                        cx="40"
                        cy="40"
                        r="34"
                        fill="none"
                        stroke={ringColor}
                        strokeWidth={isRelic ? '2' : '1.5'}
                        strokeDasharray={isRelic ? '10 5' : '8 6'}
                        opacity={isRelic ? '0.8' : '0.55'}
                      />
                      <circle cx="74" cy="40" r={isRelic ? '3.4' : '2.8'} fill={ringColor} />
                    </svg>
                    <div
                      className={`flex items-center justify-center rounded-xl border bg-[#121822] ${
                        isRelic ? 'border-[#E5A93C]/70' : 'border-[#334155]'
                      } ${compact ? 'h-11 w-11' : 'h-15 w-15'}`}
                    >
                      <BuffIcon id={card.id} accent={card.accent} compact={compact} />
                    </div>
                  </div>

                  <div className={`flex flex-col items-center ${compact ? 'gap-1' : 'gap-2'}`}>
                    <h3
                      className={`font-display leading-tight font-bold tracking-wide text-[#F2EFE9] ${
                        compact ? 'text-sm' : 'text-lg lg:text-xl'
                      }`}
                    >
                      {card.name}
                    </h3>
                    <p
                      className={`leading-snug text-[#CBD5E1] ${
                        compact ? 'text-[10px] line-clamp-3' : 'text-xs lg:text-sm'
                      }`}
                    >
                      {card.description}
                    </p>
                  </div>

                  <div
                    className={`flex w-full items-center justify-between border-t border-[#2E3A4D] ${
                      compact ? 'mt-2 pt-2 text-[10px]' : 'mt-4 pt-3 text-xs'
                    }`}
                  >
                    <span className="font-mono-tabular text-[#94A3B8]">
                      {isRelic ? (stacks >= 1 ? '1/1' : '0/1') : `Lv ${stacks}/${card.maxStacks}`}
                    </span>
                    <span className={`font-display font-bold tracking-wider ${tagColor}`}>
                      {isPicked ? 'DIPILIH!' : 'PILIH'}
                    </span>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
