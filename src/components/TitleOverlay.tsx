import { LayoutGrid, Maximize2, Minimize2, Play } from 'lucide-react';

interface TitleOverlayProps {
  compact: boolean;
  bestScore: number;
  highestStage: number;
  savedStage: number;
  muted: boolean;
  isFullscreen: boolean;
  onStart: () => void;
  onContinue: () => void;
  onContinueRecord: () => void;
  onOpenDashboard: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
}

export function TitleOverlay({
  compact,
  bestScore,
  highestStage,
  savedStage,
  muted,
  isFullscreen,
  onStart,
  onContinue,
  onContinueRecord,
  onOpenDashboard,
  onToggleMute,
  onToggleFullscreen,
}: TitleOverlayProps) {
  const hasHigherRecord = highestStage > savedStage && highestStage > 1;
  const resumeStage = hasHigherRecord ? highestStage : savedStage > 1 ? savedStage : 0;
  const handleResume = hasHigherRecord ? onContinueRecord : onContinue;
  return (
    <div
      className={`pointer-events-none fixed inset-0 z-20 flex flex-col justify-between ${
        compact ? 'px-5 pt-3.5 pb-1.5' : 'px-10 pt-8 pb-3.5 lg:px-14 lg:pt-10 lg:pb-4'
      }`}
    >
      {/* Top-right utility actions */}
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleFullscreen();
          }}
          aria-label={isFullscreen ? 'Keluar dari layar penuh' : 'Aktifkan layar penuh'}
          title={isFullscreen ? 'Keluar Full Layar' : 'Full Layar'}
          className={`game-icon-btn pointer-events-auto inline-flex items-center gap-1.5 rounded-md font-bold tracking-wider whitespace-nowrap cursor-pointer ${
            compact ? 'h-8 px-2.5 text-[11px]' : 'h-9 px-3 text-xs'
          }`}
        >
          {isFullscreen ? (
            <Minimize2 className={compact ? 'h-3.5 w-3.5 text-[#F4CE7A]' : 'h-4 w-4 text-[#F4CE7A]'} />
          ) : (
            <Maximize2 className={compact ? 'h-3.5 w-3.5 text-[#F4CE7A]' : 'h-4 w-4 text-[#F4CE7A]'} />
          )}
          <span className="font-display">
            {isFullscreen ? 'Normal' : 'Full Layar'}
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenDashboard();
          }}
          aria-label="Buka Dashboard Pilot"
          className={`game-icon-btn pointer-events-auto inline-flex items-center gap-1.5 rounded-md font-bold tracking-wider whitespace-nowrap cursor-pointer ${
            compact ? 'h-8 px-2.5 text-[11px]' : 'h-9 px-3 text-xs'
          }`}
        >
          <LayoutGrid className={compact ? 'h-3.5 w-3.5 text-[#7EE8D9]' : 'h-4 w-4 text-[#7EE8D9]'} />
          <span className="font-display">Dashboard</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
          className={`game-icon-btn pointer-events-auto flex items-center justify-center rounded-md cursor-pointer ${
            compact ? 'h-8 w-8' : 'h-9 w-9'
          }`}
        >
          {muted ? (
            <svg viewBox="0 0 24 24" className={compact ? 'h-4 w-4' : 'h-4.5 w-4.5'} fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" strokeLinejoin="round" />
              <path d="M23 9l-6 6M17 9l6 6" strokeLinecap="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className={compact ? 'h-4 w-4' : 'h-4.5 w-4.5'} fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" strokeLinejoin="round" />
              <path d="M15.5 8.5a5 5 0 010 7" strokeLinecap="round" />
              <path d="M18.8 5.2a9 9 0 010 13.6" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </div>

      {/* Main asymmetric left-aligned emblem lockup with staggered animated reveal */}
      <div className={`flex flex-col items-start ${compact ? 'max-w-[440px] gap-3' : 'max-w-xl gap-5'}`}>
        <div className="flex flex-col items-start gap-2">
          <div className="animate-title-reveal relative overflow-hidden" style={{ animationDelay: '40ms' }}>
            <svg
              viewBox="0 0 492 140"
              className={`h-auto drop-shadow-[0_6px_0_rgba(14,18,26,0.9)] ${
                compact ? 'w-[286px]' : 'w-[390px] lg:w-[450px]'
              }`}
              role="img"
              aria-label="Krystal Drift"
            >
              {/* Rotating brass & jade orbital crest behind crystal emblem */}
              <g transform="translate(52, 70)">
                <g className="animate-spin-slow">
                  <circle
                    cx="0"
                    cy="0"
                    r="42"
                    fill="none"
                    stroke="#E5A93C"
                    strokeWidth="2"
                    strokeDasharray="10 8"
                    opacity="0.72"
                  />
                  <circle cx="42" cy="0" r="3.5" fill="#7EE8D9" stroke="#0E121A" strokeWidth="1.5" />
                  <circle cx="-42" cy="0" r="2.8" fill="#F4CE7A" stroke="#0E121A" strokeWidth="1.2" />
                </g>
                <g className="animate-spin-reverse-slow">
                  <polygon
                    points="0,-36 31,-18 31,18 0,36 -31,18 -31,-18"
                    fill="none"
                    stroke="#2DD4BF"
                    strokeWidth="1.4"
                    opacity="0.45"
                  />
                </g>

                {/* Animated pulsing crystal core */}
                <g className="animate-float-gentle">
                  <polygon
                    points="0,-46 24,-22 15,32 0,46 -15,32 -24,-22"
                    fill="#0F766E"
                    stroke="#0E121A"
                    strokeWidth="4.5"
                    strokeLinejoin="round"
                  />
                  <polygon points="0,-42 19,-22 0,2 -19,-22" fill="#2DD4BF" />
                  <polygon points="0,-42 -19,-22 -7,-8 0,-20" fill="#7EE8D9" />
                  <polygon points="0,2 13,26 0,40 -13,26" fill="#14B8A6" />
                  <circle className="animate-pulse-core" cx="0" cy="-10" r="5.5" fill="#F4CE7A" stroke="#0E121A" strokeWidth="2" />
                </g>
              </g>

              <text
                x="104"
                y="66"
                fill="#E5A93C"
                stroke="#0E121A"
                strokeWidth="9"
                paintOrder="stroke fill"
                fontFamily="Chakra Petch, sans-serif"
                fontWeight="700"
                fontSize="62"
                letterSpacing="2"
              >
                KRYSTAL
              </text>
              <text
                x="106"
                y="110"
                fill="#7EE8D9"
                stroke="#0E121A"
                strokeWidth="8"
                paintOrder="stroke fill"
                fontFamily="Chakra Petch, sans-serif"
                fontWeight="700"
                fontSize="43"
                letterSpacing="9"
              >
                DRIFT
              </text>

              <rect x="106" y="118" width="218" height="4.5" rx="2" fill="#E5A93C" stroke="#0E121A" strokeWidth="1.5" />
            </svg>

            {/* Subtle periodic metallic sheen across title SVG */}
            <div
              aria-hidden="true"
              className="animate-shimmer pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-[#F4CE7A]/22 to-transparent"
            />
          </div>

          <p
            style={{ animationDelay: '120ms' }}
            className={`animate-title-reveal text-stroke-soft font-medium leading-relaxed text-[#CBD5E1] ${
              compact ? 'max-w-[360px] text-xs' : 'max-w-md text-sm lg:text-base'
            }`}
          >
            Serangan otomatis bersama asisten BIT-01. Selesaikan tiap stage, pilih buff, dan hadapi Bos setiap 5 stage.
          </p>
        </div>

        <div
          style={{ animationDelay: '200ms' }}
          className={`animate-title-reveal flex flex-wrap items-center ${compact ? 'gap-3' : 'gap-4'}`}
        >
          {resumeStage > 1 ? (
            <>
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleResume();
                }}
                className={`game-btn-primary pointer-events-auto inline-flex items-center gap-2 rounded-md font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                  compact ? 'px-5 py-2.5 text-sm' : 'px-7 py-3 text-base lg:text-lg'
                }`}
              >
                <Play className={compact ? 'h-4 w-4 fill-current' : 'h-5 w-5 fill-current'} />
                Lanjutkan Stage {resumeStage}
              </button>
              {hasHigherRecord && savedStage > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onContinue();
                  }}
                  className={`game-btn-secondary pointer-events-auto inline-flex items-center gap-1.5 rounded-md font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                    compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3 text-sm'
                  }`}
                >
                  Stage {savedStage}
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStart();
                }}
                className={`game-btn-secondary pointer-events-auto inline-flex items-center gap-1.5 rounded-md font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                  compact ? 'px-4 py-2.5 text-xs' : 'px-5 py-3 text-sm'
                }`}
              >
                Mulai Baru
              </button>
            </>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className={`game-btn-primary pointer-events-auto inline-flex items-center gap-2 rounded-md font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                compact ? 'px-5 py-2.5 text-sm' : 'px-7 py-3 text-base lg:text-lg'
              }`}
            >
              <Play className={compact ? 'h-4 w-4 fill-current' : 'h-5 w-5 fill-current'} />
              Mulai Bermain
            </button>
          )}

          {bestScore > 0 && (
            <div className={`text-stroke-soft flex items-center ${compact ? 'gap-4' : 'gap-5'}`}>
              <div className="flex flex-col">
                <span className={`font-display font-semibold tracking-widest text-[#94A3B8] ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
                  REKOR
                </span>
                <span className={`font-mono-tabular font-bold leading-none text-[#F4CE7A] ${compact ? 'text-lg' : 'text-2xl'}`}>
                  {bestScore.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex flex-col">
                <span className={`font-display font-semibold tracking-widest text-[#94A3B8] ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
                  STAGE
                </span>
                <span className={`font-mono-tabular font-bold leading-none text-[#7EE8D9] ${compact ? 'text-lg' : 'text-2xl'}`}>
                  {highestStage}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom slim control hint sitting cleanly inside the bedrock strip */}
      <div
        style={{ animationDelay: '260ms' }}
        className={`animate-title-reveal flex items-center justify-between font-medium text-[#CBD5E1] ${
          compact ? 'text-[10px] leading-none' : 'text-xs leading-none lg:text-sm'
        }`}
      >
        <p className="truncate tracking-wide">
          {compact
            ? 'Geser Kiri Joystick · Tombol Dash Kanan · Tab Dashboard'
            : 'WASD / Panah Bergerak  ·  Spasi / Shift Dash  ·  Tab Dashboard  ·  P Jeda'}
        </p>
      </div>
    </div>
  );
}
