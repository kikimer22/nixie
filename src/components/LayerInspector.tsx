import React, { useEffect, useRef, useState } from 'react';
import { Layers, Type, Grid } from 'lucide-react';
import { NixieAssetBundle } from '../nixie/assets';
import { drawBMFontCentered, drawTubeLToContext } from '../nixie/compositor';
import {
  AOD_DEFAULT_BRIGHTNESS,
  ICON_NAMES,
  IN18_STACK_FRONT_TO_BACK,
  TUBE_L,
  hexToRgb,
  mixRgb,
} from '../nixie/spec';

interface LayerInspectorProps {
  bundle: NixieAssetBundle;
  lampHex: string;
}

const SingleLayerCanvas: React.FC<{
  bundle: NixieAssetBundle;
  digit: number;
  lampHex: string;
  layer: 'back' | 'wires' | 'glow' | 'digit' | 'front' | 'composite' | 'aod';
}> = ({ bundle, digit, lampHex, layer }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const [tw, th] = TUBE_L.tube;
    const [wx, wy] = TUBE_L.window;
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, tw, th);

    const lamp = hexToRgb(lampHex);

    if (layer === 'composite') {
      drawTubeLToContext(ctx, bundle, digit, lamp, 0, 0);
      return;
    }

    if (layer === 'aod') {
      const sp = bundle.garmin[`aod_digit_${digit}`];
      if (!sp) return;
      const aodRgb = mixRgb([0, 0, 0], lamp, AOD_DEFAULT_BRIGHTNESS);
      const tmp = document.createElement('canvas');
      tmp.width = sp.naturalWidth;
      tmp.height = sp.naturalHeight;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.drawImage(sp, 0, 0);
        tctx.globalCompositeOperation = 'source-in';
        tctx.fillStyle = `rgb(${aodRgb.join(',')})`;
        tctx.fillRect(0, 0, tmp.width, tmp.height);
        ctx.drawImage(tmp, wx, wy);
      }
      return;
    }

    if (layer === 'back') {
      const img = bundle.garmin.shell_back_l;
      if (img) ctx.drawImage(img, 0, 0);
    } else if (layer === 'wires') {
      const img = bundle.garmin.wire_stack_l;
      if (img) {
        const tmp = document.createElement('canvas');
        tmp.width = img.naturalWidth;
        tmp.height = img.naturalHeight;
        const tctx = tmp.getContext('2d');
        if (tctx) {
          tctx.drawImage(img, 0, 0);
          tctx.globalCompositeOperation = 'source-in';
          tctx.fillStyle = `rgb(${mixRgb([180, 175, 180], lamp, 0.35).join(',')})`;
          tctx.fillRect(0, 0, tmp.width, tmp.height);
          // Boost visibility in inspector since wire_stack_l has pre-baked ~18% alpha
          ctx.drawImage(tmp, wx, wy);
          ctx.drawImage(tmp, wx, wy);
          ctx.drawImage(tmp, wx, wy);
        }
      }
    } else if (layer === 'front') {
      const img = bundle.garmin.shell_front_l;
      if (img) ctx.drawImage(img, 0, 0);
    } else if (layer === 'glow' || layer === 'digit') {
      const img = bundle.garmin[`${layer}_${digit}_l`];
      if (!img) return;
      const tint = layer === 'glow' ? lamp : mixRgb(lamp, [255, 249, 240], 0.54);
      const tmp = document.createElement('canvas');
      tmp.width = img.naturalWidth;
      tmp.height = img.naturalHeight;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.drawImage(img, 0, 0);
        tctx.globalCompositeOperation = 'source-in';
        tctx.fillStyle = `rgb(${tint.join(',')})`;
        tctx.fillRect(0, 0, tmp.width, tmp.height);
        ctx.drawImage(tmp, wx, wy);
      }
    }
  }, [bundle, digit, lampHex, layer]);

  return <canvas ref={ref} className="h-40 w-auto mx-auto object-contain" />;
};

const TintedIconCanvas: React.FC<{
  img: HTMLImageElement;
  lampHex: string;
}> = ({ img, lampHex }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = 24;
    c.height = 24;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 24, 24);
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = lampHex;
    ctx.fillRect(0, 0, 24, 24);
  }, [img, lampHex]);
  return <canvas ref={ref} className="w-7 h-7" />;
};

export const LayerInspector: React.FC<LayerInspectorProps> = ({ bundle, lampHex }) => {
  const [digit, setDigit] = useState<number>(8);
  const [sampleText, setSampleText] = useState<string>('ПТ 18 / 85% / 19°C / FRI');
  const bmCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = bmCanvasRef.current;
    if (!c) return;
    c.width = 520;
    c.height = 56;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, c.width, c.height);
    const lamp = hexToRgb(lampHex);
    const valRgb = mixRgb(lamp, [255, 255, 255], 0.25);
    drawBMFontCentered(ctx, bundle.bmfont, sampleText, c.width / 2, c.height / 2, valRgb);
  }, [bundle, lampHex, sampleText]);

  return (
    <div className="space-y-8">
      {/* 4-Layer Tube Stack Decomposition (Unified Garmin L) */}
      <section className="rounded-xl bg-[#0d0f14] border border-zinc-800/80 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-orange-400" />
              IN-18 Physical Z-Depth Tube Stack ({TUBE_L.tube.join('×')} · Front → Back:{' '}
              {IN18_STACK_FRONT_TO_BACK.join('-')})
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Digit {digit} sits at Z-layer #{IN18_STACK_FRONT_TO_BACK.indexOf(digit as (typeof IN18_STACK_FRONT_TO_BACK)[number]) + 1}/10 ·{' '}
              {IN18_STACK_FRONT_TO_BACK.indexOf(digit as (typeof IN18_STACK_FRONT_TO_BACK)[number])} front occluder wires ·{' '}
              {9 - IN18_STACK_FRONT_TO_BACK.indexOf(digit as (typeof IN18_STACK_FRONT_TO_BACK)[number])} back reflector wires · 1:1 AOD ({TUBE_L.digit.join('×')})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {Array.from({ length: 10 }, (_, d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDigit(d)}
                className={`w-8 h-8 rounded-lg text-xs font-mono-nixie border transition cursor-pointer ${
                  digit === d
                    ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-semibold'
                    : 'bg-black border-zinc-800 text-zinc-400 hover:border-zinc-600'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {(
            [
              { id: 'back', title: '1. shell_back_l', meta: `${TUBE_L.tube.join('×')} bay` },
              {
                id: 'wires',
                title: '2. wire_stack_l',
                meta: 'Pre-baked ~18% α',
              },
              {
                id: 'glow',
                title: `3. glow_${digit}_l`,
                meta: `${TUBE_L.digit.join('×')} @ (${TUBE_L.window.join(',')})`,
              },
              {
                id: 'digit',
                title: `4. digit_${digit}_l`,
                meta: `${TUBE_L.digit.join('×')} · core`,
              },
              { id: 'front', title: '5. shell_front_l', meta: 'Glass + hex mesh' },
              { id: 'composite', title: 'Composite L', meta: 'Z-occluded Tube' },
              { id: 'aod', title: `aod_digit_${digit}`, meta: `${TUBE_L.digit.join('×')} · hollow 1.3px` },
            ] as const
          ).map((card) => (
            <div
              key={card.id}
              className="rounded-lg bg-black border border-zinc-800/80 p-3 flex flex-col items-center gap-2"
            >
              <div className="w-full py-2 flex items-center justify-center">
                <SingleLayerCanvas
                  bundle={bundle}
                  digit={digit}
                  lampHex={lampHex}
                  layer={card.id}
                />
              </div>
              <div className="text-center">
                <div className="text-xs font-mono-nixie text-zinc-200">{card.title}</div>
                <div className="text-[11px] font-mono-nixie text-zinc-500">{card.meta}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Icons + BMFont Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl bg-[#0d0f14] border border-zinc-800/80 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <Grid className="w-4 h-4 text-orange-400" />
              Garmin Widget Icons (24×24 Pure-White Masks)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Garmin-style solid silhouettes for Active slots & hollow contours for AOD
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {ICON_NAMES.map((name) => {
              const img = bundle.garmin[`icon_${name}`];
              return (
                <div
                  key={name}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-black border border-zinc-800/80"
                >
                  {img && <TintedIconCanvas img={img} lampHex={lampHex} />}
                  <div className="min-w-0">
                    <div className="text-xs font-mono-nixie text-zinc-200 truncate">{name}</div>
                    <div className="text-[10px] font-mono-nixie text-zinc-500">24×24 PNG</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl bg-[#0d0f14] border border-zinc-800/80 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <Type className="w-4 h-4 text-orange-400" />
              BMFont Tester (nixie_22 · Exo 2 Medium)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Renders directly from the packed {bundle.bmfont.scaleW}×{bundle.bmfont.scaleH} glyph atlas ({bundle.bmfont.chars.size} glyphs)
            </p>
          </div>

          <input
            type="text"
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-black border border-zinc-800 text-xs font-mono-nixie text-zinc-100 focus:outline-none focus:border-zinc-500"
          />

          <div className="rounded-lg bg-black border border-zinc-800/80 p-3 flex items-center justify-center overflow-x-auto">
            <canvas ref={bmCanvasRef} className="max-w-full h-auto" />
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono-nixie text-zinc-500">
            <span>Line Height: {bundle.bmfont.lineHeight} px</span>
            <span>SIL OFL 1.1 · Garmin BMFont</span>
          </div>
        </section>
      </div>
    </div>
  );
};
