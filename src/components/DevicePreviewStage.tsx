import React, { useEffect, useState } from 'react';
import { Moon, Sun, Move, Eye, Sparkles, Flashlight, SunDim } from 'lucide-react';
import { NixieAssetBundle } from '../nixie/assets';
import { WatchRenderOptions, renderGarminPreview } from '../nixie/compositor';
import { AOD_ORBIT, AOD_STROKE_PX, TUBE_L } from '../nixie/spec';

interface DevicePreviewStageProps {
  bundle: NixieAssetBundle;
  options: WatchRenderOptions;
  powerMode: 'active' | 'aod';
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onTriggerWake: () => void;
  onTriggerSleep: () => void;
  onToggleIdleFade: () => void;
  onCycleAodShift: () => void;
  onToggleGuides: () => void;
  onToggleSystemOverlay: () => void;
  onCycleLamp: (dir: 1 | -1) => void;
  onToggleAllSlots: () => void;
  isAnimating: boolean;
  isIdleDimmed: boolean;
}

const MINUTE_TICKS = Array.from({ length: 60 }, (_, i) => {
  const angleDeg = i * 6 - 90;
  const rad = (angleDeg * Math.PI) / 180;
  const isCardinal = i % 15 === 0;
  const isFive = i % 5 === 0;
  const rOuter = 247;
  const rInner = isCardinal ? 236 : isFive ? 239 : 242;
  return {
    i,
    isCardinal,
    isFive,
    x1: 300 + rInner * Math.cos(rad),
    y1: 300 + rInner * Math.sin(rad),
    x2: 300 + rOuter * Math.cos(rad),
    y2: 300 + rOuter * Math.sin(rad),
  };
});

const SCREW_ANGLES = [-42, 42, 138, 222];

export const DevicePreviewStage: React.FC<DevicePreviewStageProps> = ({
  bundle,
  options,
  powerMode,
  canvasRef,
  onTriggerWake,
  onTriggerSleep,
  onToggleIdleFade,
  onCycleAodShift,
  onToggleGuides,
  onToggleSystemOverlay,
  onCycleLamp,
  onToggleAllSlots,
  isAnimating,
  isIdleDimmed,
}) => {
  const [glassSheen, setGlassSheen] = useState(true);
  const [pressedBtn, setPressedBtn] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderGarminPreview(canvas, bundle, options);
  }, [bundle, options, canvasRef]);

  const pulseButton = (id: string, action: () => void) => {
    setPressedBtn(id);
    action();
    window.setTimeout(() => setPressedBtn((cur) => (cur === id ? null : cur)), 160);
  };

  const formatOffset = ([x, y]: [number, number]) =>
    `${x > 0 ? `+${x}` : x}, ${y > 0 ? `+${y}` : y}`;

  const shiftLabel =
    options.aodShiftMode === 'p0'
      ? `Phase 1 (${formatOffset(AOD_ORBIT[0])})`
      : options.aodShiftMode === 'p1'
        ? `Phase 2 (${formatOffset(AOD_ORBIT[1])})`
        : options.aodShiftMode === 'p2'
          ? `Phase 3 (${formatOffset(AOD_ORBIT[2])})`
          : options.aodShiftMode === 'p3'
            ? `Phase 4 (${formatOffset(AOD_ORBIT[3])})`
            : 'Center (0, 0)';

  const specCaption =
    powerMode === 'aod'
      ? `fēnix 8 · Hollow Contour AOD (${AOD_STROKE_PX}px · ${TUBE_L.digit.join('×')}) · Wake aligns (0, 0) · ${shiftLabel}`
      : `fēnix 8 · 454×454 AMOLED · 35px Top Bar Clearance · Zero-Shift 280ms Ignition`;

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="relative flex-1 w-full flex flex-col items-center justify-center py-4 px-4 overflow-hidden select-none">
        <div
          className="pointer-events-none absolute w-[420px] h-[420px] rounded-full blur-[130px] transition-colors duration-300"
          style={{
            backgroundColor: options.lampHex,
            opacity: (0.04 + 0.14 * options.activeMix) * (isIdleDimmed ? 0.35 : 1),
          }}
        />

        <div className="relative w-[330px] sm:w-[420px] lg:w-[450px] aspect-[600/700] flex items-center justify-center">
          <svg
            viewBox="0 0 600 700"
            className="absolute inset-0 w-full h-full drop-shadow-[0_32px_55px_rgba(0,0,0,0.92)]"
            aria-label="Garmin fēnix 8 47mm Titanium Watch Hardware"
          >
            <defs>
              <linearGradient id="strapTopFade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#090a0d" stopOpacity="0" />
                <stop offset="28%" stopColor="#14161b" stopOpacity="0.92" />
                <stop offset="78%" stopColor="#1b1d23" stopOpacity="1" />
                <stop offset="100%" stopColor="#0e1014" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="strapBottomFade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0e1014" stopOpacity="1" />
                <stop offset="22%" stopColor="#1b1d23" stopOpacity="1" />
                <stop offset="72%" stopColor="#14161b" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#090a0d" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="strapSideCurve" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#08090c" />
                <stop offset="14%" stopColor="#20232b" />
                <stop offset="50%" stopColor="#282b34" />
                <stop offset="86%" stopColor="#1d2027" />
                <stop offset="100%" stopColor="#07080a" />
              </linearGradient>

              <linearGradient id="lugMetal" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#3c4049" />
                <stop offset="35%" stopColor="#21242b" />
                <stop offset="70%" stopColor="#16181e" />
                <stop offset="100%" stopColor="#2a2d35" />
              </linearGradient>
              <linearGradient id="caseShell" x1="0.15" y1="0.05" x2="0.85" y2="0.95">
                <stop offset="0%" stopColor="#464b56" />
                <stop offset="22%" stopColor="#262930" />
                <stop offset="52%" stopColor="#15171c" />
                <stop offset="82%" stopColor="#2d313a" />
                <stop offset="100%" stopColor="#101216" />
              </linearGradient>

              <linearGradient id="bezelRingOuter" x1="0.12" y1="0.08" x2="0.88" y2="0.92">
                <stop offset="0%" stopColor="#656c78" />
                <stop offset="18%" stopColor="#32363f" />
                <stop offset="42%" stopColor="#1a1d23" />
                <stop offset="68%" stopColor="#2f343d" />
                <stop offset="86%" stopColor="#4e5460" />
                <stop offset="100%" stopColor="#191b21" />
              </linearGradient>
              <linearGradient id="bezelRingFace" x1="0.2" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stopColor="#4d535e" />
                <stop offset="28%" stopColor="#262930" />
                <stop offset="55%" stopColor="#1d2026" />
                <stop offset="78%" stopColor="#363b45" />
                <stop offset="100%" stopColor="#181a1f" />
              </linearGradient>
              <linearGradient id="bezelInnerChamfer" x1="0.85" y1="0.85" x2="0.15" y2="0.15">
                <stop offset="0%" stopColor="#5c626e" />
                <stop offset="45%" stopColor="#1c1f25" />
                <stop offset="100%" stopColor="#090a0d" />
              </linearGradient>

              <linearGradient id="btnTitanium" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#626875" />
                <stop offset="30%" stopColor="#383d47" />
                <stop offset="75%" stopColor="#1f2228" />
                <stop offset="100%" stopColor="#111317" />
              </linearGradient>
              <linearGradient id="btnGuard" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#494f5b" />
                <stop offset="50%" stopColor="#262931" />
                <stop offset="100%" stopColor="#121418" />
              </linearGradient>

              <pattern id="strapTexture" width="8" height="10" patternUnits="userSpaceOnUse">
                <rect width="8" height="10" fill="transparent" />
                <line x1="0" y1="5" x2="8" y2="5" stroke="rgba(255,255,255,0.035)" strokeWidth="1" />
                <line x1="0" y1="6" x2="8" y2="6" stroke="rgba(0,0,0,0.35)" strokeWidth="1" />
              </pattern>

              <mask id="topStrapMask">
                <rect x="196" y="0" width="208" height="160" fill="url(#strapTopFade)" />
              </mask>
              <mask id="bottomStrapMask">
                <rect x="196" y="540" width="208" height="160" fill="url(#strapBottomFade)" />
              </mask>

              <radialGradient id="screwHead" cx="35%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#646a76" />
                <stop offset="55%" stopColor="#2a2e36" />
                <stop offset="100%" stopColor="#121418" />
              </radialGradient>
            </defs>

            <g mask="url(#topStrapMask)">
              <path d="M 218 0 L 382 0 L 392 145 L 208 145 Z" fill="url(#strapSideCurve)" />
              <path d="M 218 0 L 382 0 L 392 145 L 208 145 Z" fill="url(#strapTexture)" />
              <path
                d="M 250 0 L 350 0 L 355 145 L 245 145 Z"
                fill="rgba(0,0,0,0.22)"
                stroke="rgba(255,255,255,0.04)"
                strokeWidth="1"
              />
              <rect x="209" y="52" width="182" height="22" rx="4" fill="#181b21" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
            </g>

            <g mask="url(#bottomStrapMask)">
              <path d="M 208 555 L 392 555 L 382 700 L 218 700 Z" fill="url(#strapSideCurve)" />
              <path d="M 208 555 L 392 555 L 382 700 L 218 700 Z" fill="url(#strapTexture)" />
              <path
                d="M 245 555 L 355 555 L 350 700 L 250 700 Z"
                fill="rgba(0,0,0,0.22)"
                stroke="rgba(255,255,255,0.04)"
                strokeWidth="1"
              />
              {[604, 634, 664].map((py) => (
                <rect
                  key={py}
                  x="284"
                  y={py}
                  width="32"
                  height="9"
                  rx="4.5"
                  fill="#07080a"
                  stroke="rgba(255,255,255,0.05)"
                  strokeWidth="0.8"
                />
              ))}
            </g>

            <path d="M 155 152 L 180 78 C 185 66 196 62 208 66 L 218 145 Z" fill="url(#lugMetal)" stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
            <path d="M 445 152 L 420 78 C 415 66 404 62 392 66 L 382 145 Z" fill="url(#lugMetal)" stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
            <path d="M 155 548 L 180 622 C 185 634 196 638 208 634 L 218 555 Z" fill="url(#lugMetal)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
            <path d="M 445 548 L 420 622 C 415 634 404 638 392 634 L 382 555 Z" fill="url(#lugMetal)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

            <g
              transform={`translate(300, 350) rotate(-145) translate(${pressedBtn === 'light' ? 279 : 284}, -16)`}
              onClick={() =>
                pulseButton('light', () => {
                  if (powerMode === 'aod') onTriggerWake();
                  else onTriggerSleep();
                })
              }
              className="cursor-pointer group"
            >
              <title>LIGHT — Toggle Wake / AOD</title>
              <rect x="-8" y="2" width="12" height="28" rx="3" fill="#17191f" />
              <rect x="0" y="0" width="16" height="32" rx="4" fill="url(#btnTitanium)" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
              {[6, 11, 16, 21, 26].map((ky) => (
                <line key={ky} x1="4" y1={ky} x2="13" y2={ky} stroke="rgba(0,0,0,0.5)" strokeWidth="1.2" />
              ))}
            </g>

            <g
              transform={`translate(300, 350) rotate(180) translate(${pressedBtn === 'up' ? 279 : 284}, -16)`}
              onClick={() => pulseButton('up', () => onCycleLamp(-1))}
              className="cursor-pointer"
            >
              <title>UP — Previous Accent Color</title>
              <rect x="-8" y="2" width="12" height="28" rx="3" fill="#17191f" />
              <rect x="0" y="0" width="16" height="32" rx="4" fill="url(#btnTitanium)" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
              {[6, 11, 16, 21, 26].map((ky) => (
                <line key={ky} x1="4" y1={ky} x2="13" y2={ky} stroke="rgba(0,0,0,0.5)" strokeWidth="1.2" />
              ))}
            </g>

            <g
              transform={`translate(300, 350) rotate(145) translate(${pressedBtn === 'down' ? 279 : 284}, -16)`}
              onClick={() => pulseButton('down', () => onCycleLamp(1))}
              className="cursor-pointer"
            >
              <title>DOWN — Next Accent Color</title>
              <rect x="-8" y="2" width="12" height="28" rx="3" fill="#17191f" />
              <rect x="0" y="0" width="16" height="32" rx="4" fill="url(#btnTitanium)" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
              {[6, 11, 16, 21, 26].map((ky) => (
                <line key={ky} x1="4" y1={ky} x2="13" y2={ky} stroke="rgba(0,0,0,0.5)" strokeWidth="1.2" />
              ))}
            </g>

            <g transform="translate(300, 350) rotate(-35)">
              <path
                d="M 272 -32 L 291 -26 L 291 -18 L 278 -17 Z M 272 32 L 291 26 L 291 18 L 278 17 Z"
                fill="url(#btnGuard)"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="0.8"
              />
              <g
                transform={`translate(${pressedBtn === 'start' ? 280 : 285}, -17)`}
                onClick={() => pulseButton('start', onToggleAllSlots)}
                className="cursor-pointer"
              >
                <title>START — Toggle Data Fields On/Off</title>
                <rect x="-7" y="3" width="10" height="28" rx="2" fill="#14161b" />
                <rect x="0" y="2" width="4" height="30" rx="1.5" fill={options.lampHex} opacity="0.85" />
                <rect x="3" y="0" width="15" height="34" rx="4" fill="url(#btnTitanium)" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                {[7, 12, 17, 22, 27].map((ky) => (
                  <line key={ky} x1="6" y1={ky} x2="15" y2={ky} stroke="rgba(0,0,0,0.52)" strokeWidth="1.2" />
                ))}
              </g>
            </g>

            <g
              transform={`translate(300, 350) rotate(35) translate(${pressedBtn === 'back' ? 279 : 284}, -16)`}
              onClick={() => pulseButton('back', onTriggerSleep)}
              className="cursor-pointer"
            >
              <title>BACK — Enter Always On (AOD)</title>
              <rect x="-8" y="2" width="12" height="28" rx="3" fill="#17191f" />
              <rect x="0" y="0" width="16" height="32" rx="4" fill="url(#btnTitanium)" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
              {[6, 11, 16, 21, 26].map((ky) => (
                <line key={ky} x1="4" y1={ky} x2="13" y2={ky} stroke="rgba(0,0,0,0.5)" strokeWidth="1.2" />
              ))}
            </g>

            <g transform="translate(0, 50)">
              <circle cx="300" cy="300" r="282" fill="url(#caseShell)" stroke="rgba(255,255,255,0.08)" strokeWidth="1.5" />
              <circle cx="300" cy="300" r="273" fill="url(#bezelRingOuter)" stroke="rgba(0,0,0,0.75)" strokeWidth="2" />
              <circle cx="300" cy="300" r="266" fill="url(#bezelRingFace)" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />

              <path d="M 110 118 A 262 262 0 0 1 255 42" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="14" strokeLinecap="round" opacity="0.45" />
              <path d="M 488 482 A 262 262 0 0 1 355 556" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="12" strokeLinecap="round" opacity="0.4" />

              {SCREW_ANGLES.map((deg) => {
                const rad = ((deg - 90) * Math.PI) / 180;
                const sx = 300 + 258 * Math.cos(rad);
                const sy = 300 + 258 * Math.sin(rad);
                return (
                  <g key={deg} transform={`translate(${sx}, ${sy})`}>
                    <circle r="7.5" fill="#0d0f13" />
                    <circle r="6" fill="url(#screwHead)" stroke="rgba(255,255,255,0.16)" strokeWidth="0.7" />
                    <polygon points="0,-3.2 2.8,-1.6 2.8,1.6 0,3.2 -2.8,1.6 -2.8,-1.6" fill="#090a0d" />
                  </g>
                );
              })}

              <circle cx="300" cy="300" r="250" fill="#0d0e12" stroke="url(#bezelInnerChamfer)" strokeWidth="3.5" />

              {options.activeMix > 0.01 && (
                <circle
                  cx="300"
                  cy="300"
                  r="233"
                  fill="none"
                  stroke={options.lampHex}
                  strokeWidth="2.5"
                  opacity={0.18 * options.activeMix * (isIdleDimmed ? 0.35 : 1)}
                />
              )}

              {MINUTE_TICKS.map((t) => (
                <line
                  key={t.i}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={
                    t.isCardinal
                      ? 'rgba(228,228,231,0.62)'
                      : t.isFive
                        ? 'rgba(180,185,195,0.42)'
                        : 'rgba(130,136,148,0.22)'
                  }
                  strokeWidth={t.isCardinal ? 2.2 : t.isFive ? 1.5 : 1}
                  strokeLinecap="round"
                />
              ))}

              <polygon points="300,48 295,39 305,39" fill="rgba(220,224,232,0.52)" />
              <text
                x="300"
                y="561"
                textAnchor="middle"
                fill="rgba(165,170,182,0.42)"
                fontSize="7.5"
                letterSpacing="2.4"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="600"
              >
                SAPPHIRE · TITANIUM
              </text>

              <circle cx="300" cy="300" r="231" fill="#000000" />
            </g>
          </svg>

          <div
            onClick={() => {
              if (isIdleDimmed || powerMode === 'aod') onTriggerWake();
            }}
            className="relative rounded-full overflow-hidden bg-black cursor-pointer"
            style={{
              width: '75.6667%',
              height: '64.8571%',
              boxShadow: 'inset 0 0 14px rgba(0,0,0,0.95)',
            }}
          >
            <canvas
              ref={canvasRef}
              className="block w-full h-full rounded-full bg-black"
            />

            {glassSheen && (
              <>
                <div
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    background:
                      'radial-gradient(ellipse at 22% 12%, rgba(205,232,255,0.09) 0%, rgba(167,207,255,0.05) 34%, transparent 78%), rgba(190,222,255,0.025)',
                  }}
                />
                <div
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    boxShadow:
                      'inset 0 6px 14px rgba(0,0,0,0.72), inset 0 -4px 10px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.06)',
                  }}
                />
              </>
            )}
          </div>
        </div>

        <p className="mt-3 text-xs font-mono-nixie text-zinc-400 text-center">
          {specCaption}
        </p>
        <p className="mt-1 text-[11px] text-zinc-500 text-center">
          Tap face or Light button to wake · Up/Down changes Accent Color · Start toggles Data Fields
        </p>
      </div>

      <div className="w-full border-t border-zinc-800/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#0b0d11]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTriggerWake}
            disabled={isAnimating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 transition disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            Wake (280ms)
          </button>
          <button
            type="button"
            onClick={onToggleIdleFade}
            disabled={isAnimating}
            aria-pressed={isIdleDimmed}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 ${
              isIdleDimmed
                ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
            }`}
          >
            <SunDim className="w-3.5 h-3.5 text-sky-400" />
            Idle Fade
          </button>
          <button
            type="button"
            onClick={onTriggerSleep}
            disabled={isAnimating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 transition disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Moon className="w-3.5 h-3.5 text-indigo-400" />
            Sleep → AOD
          </button>
          {powerMode === 'aod' && (
            <button
              type="button"
              onClick={onCycleAodShift}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Move className="w-3.5 h-3.5 text-emerald-400" />
              Orbit: {shiftLabel}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSystemOverlay}
            aria-pressed={Boolean(options.showSystemOverlay)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer whitespace-nowrap shrink-0 ${
              options.showSystemOverlay
                ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Flashlight className="w-3.5 h-3.5 text-amber-300" />
            Top Drawer
          </button>
          <button
            type="button"
            onClick={() => setGlassSheen((v) => !v)}
            aria-pressed={glassSheen}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer whitespace-nowrap shrink-0 ${
              glassSheen
                ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Sapphire
          </button>
          <button
            type="button"
            onClick={onToggleGuides}
            aria-pressed={options.showSafeGuides}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer whitespace-nowrap shrink-0 ${
              options.showSafeGuides
                ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Safe Guides
          </button>
        </div>
      </div>
    </div>
  );
};
