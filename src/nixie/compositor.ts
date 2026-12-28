import {
  BMFontData,
  NixieAssetBundle,
  getGarminAodIcon,
  getGarminHeaderIcon,
  getGarminIcon,
} from './assets';
import {
  AOD_ARC_RADIUS,
  AOD_COLON_RADIUS,
  AOD_COLON_YS,
  AOD_DEFAULT_BRIGHTNESS,
  AOD_ORBIT,
  AOD_RING_INNER_R,
  AOD_RING_OUTER_R,
  CLOCK_SIZE_OPTIONS,
  DATE_LINE_Y,
  DEFAULT_CLOCK_SIZE,
  DEFAULT_DIGIT_WIDTH,
  DIGIT_WIDTH_OPTIONS,
  GARMIN_CENTER,
  GARMIN_SCREEN,
  HEADER_DATE_LEFT_X,
  HEADER_WEATHER_RIGHT_X,
  IconName,
  RING_BOT_VAL_Y,
  RING_BOT_Y,
  RING_RADIUS,
  RING_TOP_VAL_Y,
  RING_TOP_Y,
  RgbTuple,
  SIDE_SLOT_ICON_Y,
  SIDE_SLOT_LEFT_X,
  SIDE_SLOT_RIGHT_X,
  SIDE_SLOT_VALUE_Y,
  TOP_CLEARANCE_Y,
  TUBE_L,
  WIDGET_METRICS,
  hexToRgb,
  mixRgb,
  rgbCss,
} from './spec';

const PROGRESS_METRICS = new Set<IconName>(
  WIDGET_METRICS.filter((m) => m.arcCompatible).map((m) => m.id)
);

export type WatchPowerMode = 'active' | 'aod';
export type AodShiftMode = 'none' | 'p0' | 'p1' | 'p2' | 'p3';
export type DataColorMode = 'accent' | 'silver';

export interface SlotConfig {
  enabled: boolean;
  metric: IconName;
  value: string;
  progress: number; // 0..1
}

export interface HeaderSlotConfig {
  enabled: boolean;
  metric: IconName;
  value: string;
}

export interface WatchSlotSet {
  headerLeft: HeaderSlotConfig;
  headerRight: HeaderSlotConfig;
  top: SlotConfig;
  bottom: SlotConfig;
  left: SlotConfig;
  right: SlotConfig;
}

export interface WatchRenderOptions {
  /** Smoothly interpolated power factor: 0 = steady AOD, 1 = steady Active, 0..1 = Wake/Sleep crossfade */
  activeMix: number;
  digits: [number, number, number, number];
  lampHex: string;
  colonVisible: boolean;
  showDialBackdrop: boolean;
  clockSize?: number;
  digitWidth?: number;
  aodShiftMode: AodShiftMode;
  activeBrightness?: number;
  aodBrightness?: number;
  aodDndDim?: boolean;
  idleDimMix?: number;
  dataColorMode?: DataColorMode;
  showSafeGuides: boolean;
  useGarminApproxGlow: boolean;
  activeSlots: WatchSlotSet;
  aodSlots: WatchSlotSet;
}

const tintCache = new Map<string, HTMLCanvasElement>();

let cachedActiveMask: HTMLCanvasElement | null = null;
let cachedTintedLamp: HTMLCanvasElement | null = null;
let cachedTintedCore: HTMLCanvasElement | null = null;
let cachedWireCanvas: HTMLCanvasElement | null = null;
let cachedWidgetGlowCanvas: HTMLCanvasElement | null = null;
let cachedWidgetGlowKey = '';

function getReusableCanvas(
  slot: 'mask' | 'lamp' | 'core' | 'wire',
  w: number,
  h: number
): HTMLCanvasElement {
  const existing =
    slot === 'mask'
      ? cachedActiveMask
      : slot === 'lamp'
        ? cachedTintedLamp
        : slot === 'core'
          ? cachedTintedCore
          : cachedWireCanvas;
  if (existing && existing.width === w && existing.height === h) {
    const ctx = existing.getContext('2d');
    ctx?.clearRect(0, 0, w, h);
    return existing;
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  if (slot === 'mask') cachedActiveMask = c;
  else if (slot === 'lamp') cachedTintedLamp = c;
  else if (slot === 'core') cachedTintedCore = c;
  else cachedWireCanvas = c;
  return c;
}

function getTintedCanvas(img: HTMLImageElement, rgb: RgbTuple, cacheKey?: string): HTMLCanvasElement {
  const key = cacheKey ? `${cacheKey}:${rgb[0]},${rgb[1]},${rgb[2]}` : '';
  if (key) {
    const hit = tintCache.get(key);
    if (hit) return hit;
  }

  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = rgbCss(rgb, 1);
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  if (key) {
    if (tintCache.size > 400) {
      tintCache.clear();
    }
    tintCache.set(key, c);
  }
  return c;
}

function getTintedBmFontAtlas(img: HTMLImageElement, rgb: RgbTuple): HTMLCanvasElement {
  const key = `bmfont-atlas:${rgb[0]},${rgb[1]},${rgb[2]}`;
  const hit = tintCache.get(key);
  if (hit) return hit;

  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, c.width, c.height);
    const d = imgData.data;
    const [tr, tg, tb] = rgb;
    for (let i = 0; i < d.length; i += 4) {
      const cov = Math.round((d[i] * d[i + 3]) / 255);
      d[i] = tr;
      d[i + 1] = tg;
      d[i + 2] = tb;
      d[i + 3] = cov;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  if (tintCache.size > 400) {
    tintCache.clear();
  }
  tintCache.set(key, c);
  return c;
}

export function drawBMFontCentered(
  ctx: CanvasRenderingContext2D,
  bmfont: BMFontData,
  text: string,
  cx: number,
  cy: number,
  rgb: RgbTuple,
  alpha = 1
): void {
  if (alpha <= 0.005 || !text.trim()) return;
  const tintedAtlas = getTintedBmFontAtlas(bmfont.atlas, rgb);
  let totalW = 0;
  for (const ch of text) {
    const g = bmfont.chars.get(ch.charCodeAt(0));
    if (g) totalW += g.xa;
  }

  let curX = Math.floor(cx - totalW / 2);
  const topY = Math.floor(cy - bmfont.lineHeight / 2);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  for (const ch of text) {
    const g = bmfont.chars.get(ch.charCodeAt(0));
    if (!g) continue;
    if (g.w > 0 && g.h > 0) {
      ctx.drawImage(
        tintedAtlas,
        g.x,
        g.y,
        g.w,
        g.h,
        curX + g.xo,
        topY + g.yo,
        g.w,
        g.h
      );
    }
    curX += g.xa;
  }
  ctx.restore();
}

function measureBMFontWidth(bmfont: BMFontData, text: string): number {
  let totalW = 0;
  for (const ch of text) {
    const g = bmfont.chars.get(ch.charCodeAt(0));
    if (g) totalW += g.xa;
  }
  return totalW;
}

function drawHeaderSlotCentered(
  ctx: CanvasRenderingContext2D,
  bundle: NixieAssetBundle,
  slot: HeaderSlotConfig,
  cx: number,
  cy: number,
  iconRgb: RgbTuple,
  textRgb: RgbTuple,
  alpha = 1,
  isAod = false
): void {
  const text = slot.value.trim().toUpperCase();
  if (alpha <= 0.005 || !text) return;

  const textW = measureBMFontWidth(bundle.bmfont, text);
  const ic =
    slot.metric === 'date'
      ? undefined
      : isAod
        ? getGarminAodIcon(bundle, slot.metric)
        : getGarminHeaderIcon(bundle, slot.metric);
  const iconSize = ic ? ic.naturalWidth || ic.width : 0;
  const gap = ic ? 3 : 0;
  const totalW = iconSize + gap + textW;
  const startX = Math.round(cx - totalW / 2);

  if (ic) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const tintedIcon = getTintedCanvas(ic, iconRgb, `header-${isAod ? 'aod' : 'act'}-${slot.metric}`);
    ctx.drawImage(tintedIcon, startX, Math.round(cy - iconSize / 2));
    ctx.restore();
  }

  drawBMFontCentered(
    ctx,
    bundle.bmfont,
    text,
    Math.round(startX + iconSize + gap + textW / 2),
    cy,
    textRgb,
    alpha
  );
}

export function drawTubeLToContext(
  ctx: CanvasRenderingContext2D,
  bundle: NixieAssetBundle,
  digit: number,
  lampRgb: RgbTuple,
  x: number,
  y: number,
  layerAlphas?: { shell: number; glow: number; digit: number; digitRgbOverride?: RgbTuple },
  digitWidthScale = 1
): void {
  const [tw] = TUBE_L.tube;
  const [dw] = TUBE_L.digit;
  const [wx, wy] = TUBE_L.window;
  const digitCenterX = wx + dw / 2;
  const deepPlasmaRgb: RgbTuple = [
    Math.min(255, Math.round(lampRgb[0] * 0.91)),
    Math.round(lampRgb[1] * 0.32),
    Math.round(lampRgb[2] * 0.22),
  ];
  const hotCoreRgb =
    layerAlphas?.digitRgbOverride ?? mixRgb(lampRgb, [255, 249, 240], 0.54);

  const shellAlpha = layerAlphas?.shell ?? 1;
  const glowAlpha = layerAlphas?.glow ?? 1;
  const digitAlpha = layerAlphas?.digit ?? 1;

  const back = bundle.garmin.shell_back_l;
  const front = bundle.garmin.shell_front_l;
  const hasDigit = digit >= 0;
  const glowImg = hasDigit ? bundle.garmin[`glow_${digit}_l`] : undefined;
  const digitImg = hasDigit ? bundle.garmin[`digit_${digit}_l`] : undefined;

  if (!back || !front || (hasDigit && (!glowImg || !digitImg))) return;

  const drawWidened = (
    target: CanvasRenderingContext2D,
    src: CanvasImageSource
  ) => {
    if (digitWidthScale === 1) {
      target.drawImage(src, wx, wy);
      return;
    }
    target.save();
    target.translate(digitCenterX, wy);
    target.scale(digitWidthScale, 1);
    target.drawImage(src, -dw / 2, 0);
    target.restore();
  };

  ctx.save();
  ctx.translate(x, y);

  if (shellAlpha > 0.005) {
    ctx.globalAlpha = shellAlpha;
    ctx.drawImage(back, 0, 0);
  }

  if (hasDigit && glowAlpha > 0.005) {
    const grad = ctx.createRadialGradient(tw / 2, 80.7, 5, tw / 2, 80.7, 52);
    grad.addColorStop(0, rgbCss(deepPlasmaRgb, 0.36 * glowAlpha));
    grad.addColorStop(0.62, rgbCss(deepPlasmaRgb, 0.15 * glowAlpha));
    grad.addColorStop(1, rgbCss(deepPlasmaRgb, 0));

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(14, 26.6, 60, 108.2, 6);
    ctx.fill();
    ctx.restore();
  }

  const wireStack = bundle.garmin.wire_stack_l;
  if (shellAlpha > 0.005 && wireStack) {
    const wireRgb = mixRgb([68, 64, 68], lampRgb, 0.28 * glowAlpha);
    ctx.save();
    ctx.globalAlpha = shellAlpha;
    if (glowAlpha >= 0.999) {
      const tintedWire = getTintedCanvas(wireStack, wireRgb, 'wire-stack-unified');
      drawWidened(ctx, tintedWire);
    } else {
      const wireW = wireStack.naturalWidth || wireStack.width;
      const wireH = wireStack.naturalHeight || wireStack.height;
      const wireBuf = getReusableCanvas('wire', wireW, wireH);
      const wCtx = wireBuf.getContext('2d');
      if (wCtx) {
        wCtx.drawImage(wireStack, 0, 0);
        wCtx.globalCompositeOperation = 'source-in';
        wCtx.fillStyle = rgbCss(wireRgb, 1);
        wCtx.fillRect(0, 0, wireW, wireH);
        wCtx.globalCompositeOperation = 'source-over';
      }
      drawWidened(ctx, wireBuf);
    }
    ctx.restore();
  }

  if (hasDigit && glowImg && glowAlpha > 0.005) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = glowAlpha * 0.96;
    const tintedDeep = getTintedCanvas(glowImg, deepPlasmaRgb, `L-deep-${digit}`);
    drawWidened(ctx, tintedDeep);

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = glowAlpha * 0.80;
    const tintedGlow = getTintedCanvas(glowImg, lampRgb, `L-glow-${digit}`);
    drawWidened(ctx, tintedGlow);
    ctx.restore();
  }

  if (hasDigit && digitImg && digitAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = digitAlpha;
    const tintedDigitLamp = getTintedCanvas(digitImg, lampRgb, `L-digit-lamp-${digit}`);
    drawWidened(ctx, tintedDigitLamp);

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = digitAlpha * 0.72;
    const tintedCore = getTintedCanvas(digitImg, hotCoreRgb, `L-digit-core-${digit}`);
    drawWidened(ctx, tintedCore);
    ctx.restore();
  }

  if (shellAlpha > 0.005) {
    ctx.globalAlpha = shellAlpha;
    ctx.drawImage(front, 0, 0);
  }

  ctx.restore();
}

function drawArcWithCaps(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  degStart: number,
  degEnd: number,
  width: number,
  color: string
): void {
  const radStart = (degStart * Math.PI) / 180;
  const radEnd = (degEnd * Math.PI) / 180;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, radStart, radEnd, false);
  ctx.stroke();
  ctx.restore();
}

function drawGarminWidgets(
  ctx: CanvasRenderingContext2D,
  bundle: NixieAssetBundle,
  lamp: RgbTuple,
  dataColorMode: DataColorMode,
  slots: WatchSlotSet,
  useGarminApproxGlow: boolean,
  alpha: number
): void {
  if (alpha <= 0.005) return;
  const [cx, cy] = GARMIN_CENTER;
  const silverBase: RgbTuple = [208, 213, 221];
  const accentBase = dataColorMode === 'silver' ? silverBase : lamp;
  const trackRgb = mixRgb([0, 0, 0], accentBase, 0.16);
  const haloRgb = mixRgb([0, 0, 0], accentBase, 0.25);
  const tickRgb = mixRgb([0, 0, 0], accentBase, 0.40);
  const coreRgb = dataColorMode === 'silver' ? silverBase : mixRgb(lamp, [255, 255, 255], 0.28);
  const iconRgb = accentBase;
  const valueRgb = coreRgb;

  ctx.save();
  ctx.globalAlpha = alpha;

  const activeMask = getReusableCanvas('mask', GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
  const actCtx = activeMask.getContext('2d');

  // Top Gauge (y=58, r=23 -> top clearance 35px) & Bottom Gauge (y=396)
  const ringSlots: Array<{ slot: SlotConfig; ry: number; vy: number }> = [
    { slot: slots.top, ry: RING_TOP_Y, vy: RING_TOP_VAL_Y },
    { slot: slots.bottom, ry: RING_BOT_Y, vy: RING_BOT_VAL_Y },
  ];

  for (const { slot, ry, vy } of ringSlots) {
    if (!slot.enabled) continue;
    if (PROGRESS_METRICS.has(slot.metric)) {
      const prog = Math.max(0, Math.min(1, slot.progress));

      ctx.save();
      ctx.strokeStyle = rgbCss(trackRgb, 1);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, ry, RING_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (prog > 0.01) {
        if (useGarminApproxGlow) {
          drawArcWithCaps(ctx, cx, ry, RING_RADIUS, -90, -90 + 360 * prog, 10, rgbCss(haloRgb, 1));
          drawArcWithCaps(ctx, cx, ry, RING_RADIUS, -90, -90 + 360 * prog, 4, rgbCss(coreRgb, 1));
        } else if (actCtx) {
          drawArcWithCaps(actCtx, cx, ry, RING_RADIUS, -90, -90 + 360 * prog, 4, '#ffffff');
        }
      }
    }

    const ic = getGarminIcon(bundle, slot.metric);
    if (ic) {
      const tinted = getTintedCanvas(ic, iconRgb, `icon-${slot.metric}`);
      ctx.drawImage(tinted, Math.round(cx - ic.width / 2), Math.round(ry - ic.height / 2));
    }

    drawBMFontCentered(ctx, bundle.bmfont, slot.value, cx, vy, valueRgb, alpha);
  }

  const arcR = AOD_ARC_RADIUS;
  const arcW = 5;

  if (slots.left.enabled && PROGRESS_METRICS.has(slots.left.metric)) {
    const prog = Math.max(0, Math.min(1, slots.left.progress));
    drawArcWithCaps(ctx, cx, cy, arcR, 120, 240, arcW, rgbCss(trackRgb, 1));
    if (prog > 0.01) {
      if (useGarminApproxGlow) {
        drawArcWithCaps(ctx, cx, cy, arcR, 120, 120 + 120 * prog, 11, rgbCss(haloRgb, 1));
        drawArcWithCaps(ctx, cx, cy, arcR, 120, 120 + 120 * prog, arcW, rgbCss(coreRgb, 1));
      } else if (actCtx) {
        drawArcWithCaps(actCtx, cx, cy, arcR, 120, 120 + 120 * prog, arcW, '#ffffff');
      }
    }
    for (const deg of [120, 180, 240]) {
      const rad = (deg * Math.PI) / 180;
      ctx.save();
      ctx.strokeStyle = rgbCss(tickRgb, 1);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + (arcR - 5.5) * Math.cos(rad), cy + (arcR - 5.5) * Math.sin(rad));
      ctx.lineTo(cx + (arcR + 5.5) * Math.cos(rad), cy + (arcR + 5.5) * Math.sin(rad));
      ctx.stroke();
      ctx.restore();
    }
    const ic = getGarminIcon(bundle, slots.left.metric);
    if (ic) {
      const tinted = getTintedCanvas(ic, iconRgb, `icon-${slots.left.metric}`);
      ctx.drawImage(
        tinted,
        Math.round(SIDE_SLOT_LEFT_X - ic.width / 2),
        Math.round(SIDE_SLOT_ICON_Y - ic.height / 2)
      );
    }
    drawBMFontCentered(
      ctx,
      bundle.bmfont,
      slots.left.value,
      SIDE_SLOT_LEFT_X,
      SIDE_SLOT_VALUE_Y,
      valueRgb,
      alpha
    );
  }

  if (slots.right.enabled && PROGRESS_METRICS.has(slots.right.metric)) {
    const prog = Math.max(0, Math.min(1, slots.right.progress));
    drawArcWithCaps(ctx, cx, cy, arcR, -60, 60, arcW, rgbCss(trackRgb, 1));
    if (prog > 0.01) {
      if (useGarminApproxGlow) {
        drawArcWithCaps(ctx, cx, cy, arcR, 60 - 120 * prog, 60, 11, rgbCss(haloRgb, 1));
        drawArcWithCaps(ctx, cx, cy, arcR, 60 - 120 * prog, 60, arcW, rgbCss(coreRgb, 1));
      } else if (actCtx) {
        drawArcWithCaps(actCtx, cx, cy, arcR, 60 - 120 * prog, 60, arcW, '#ffffff');
      }
    }
    for (const deg of [-60, 0, 60]) {
      const rad = (deg * Math.PI) / 180;
      ctx.save();
      ctx.strokeStyle = rgbCss(tickRgb, 1);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + (arcR - 5.5) * Math.cos(rad), cy + (arcR - 5.5) * Math.sin(rad));
      ctx.lineTo(cx + (arcR + 5.5) * Math.cos(rad), cy + (arcR + 5.5) * Math.sin(rad));
      ctx.stroke();
      ctx.restore();
    }
    const ic = getGarminIcon(bundle, slots.right.metric);
    if (ic) {
      const tinted = getTintedCanvas(ic, iconRgb, `icon-${slots.right.metric}`);
      ctx.drawImage(
        tinted,
        Math.round(SIDE_SLOT_RIGHT_X - ic.width / 2),
        Math.round(SIDE_SLOT_ICON_Y - ic.height / 2)
      );
    }
    drawBMFontCentered(
      ctx,
      bundle.bmfont,
      slots.right.value,
      SIDE_SLOT_RIGHT_X,
      SIDE_SLOT_VALUE_Y,
      valueRgb,
      alpha
    );
  }

  const glowKey = !useGarminApproxGlow
    ? [
        slots.top.enabled && PROGRESS_METRICS.has(slots.top.metric) ? slots.top.progress.toFixed(3) : '-',
        slots.bottom.enabled && PROGRESS_METRICS.has(slots.bottom.metric) ? slots.bottom.progress.toFixed(3) : '-',
        slots.left.enabled && PROGRESS_METRICS.has(slots.left.metric) ? slots.left.progress.toFixed(3) : '-',
        slots.right.enabled && PROGRESS_METRICS.has(slots.right.metric) ? slots.right.progress.toFixed(3) : '-',
        accentBase.join(','),
        coreRgb.join(','),
      ].join('|')
    : '';

  if (!useGarminApproxGlow && actCtx) {
    if (!cachedWidgetGlowCanvas || cachedWidgetGlowKey !== glowKey) {
      if (!cachedWidgetGlowCanvas) {
        cachedWidgetGlowCanvas = document.createElement('canvas');
        cachedWidgetGlowCanvas.width = GARMIN_SCREEN[0];
        cachedWidgetGlowCanvas.height = GARMIN_SCREEN[1];
      }
      const gCtx = cachedWidgetGlowCanvas.getContext('2d');
      if (gCtx) {
        gCtx.clearRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);

        const tintedLamp = getReusableCanvas('lamp', GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
        const tCtx = tintedLamp.getContext('2d');
        if (tCtx) {
          tCtx.drawImage(activeMask, 0, 0);
          tCtx.globalCompositeOperation = 'source-in';
          tCtx.fillStyle = rgbCss(accentBase, 1);
          tCtx.fillRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
          tCtx.globalCompositeOperation = 'source-over';

          gCtx.save();
          gCtx.filter = 'blur(6px)';
          gCtx.globalAlpha = 0.85;
          gCtx.drawImage(tintedLamp, 0, 0);
          gCtx.filter = 'blur(2.5px)';
          gCtx.globalAlpha = 0.95;
          gCtx.drawImage(tintedLamp, 0, 0);
          gCtx.restore();
        }

        const tintedCore = getReusableCanvas('core', GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
        const cCtx = tintedCore.getContext('2d');
        if (cCtx) {
          cCtx.drawImage(activeMask, 0, 0);
          cCtx.globalCompositeOperation = 'source-in';
          cCtx.fillStyle = rgbCss(coreRgb, 1);
          cCtx.fillRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
          cCtx.globalCompositeOperation = 'source-over';
          gCtx.drawImage(tintedCore, 0, 0);
        }
      }
      cachedWidgetGlowKey = glowKey;
    }
    ctx.drawImage(cachedWidgetGlowCanvas, 0, 0);
  }

  ctx.restore();
}

function drawHollowArcContour(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  degStart: number,
  degEnd: number,
  color: string,
  fullCircle = false
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.lineCap = 'butt';
  if (fullCircle) {
    ctx.beginPath();
    ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const radStart = (degStart * Math.PI) / 180;
    const radEnd = (degEnd * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(cx, cy, rInner, radStart, radEnd, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, radStart, radEnd, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + rInner * Math.cos(radStart), cy + rInner * Math.sin(radStart));
    ctx.lineTo(cx + rOuter * Math.cos(radStart), cy + rOuter * Math.sin(radStart));
    ctx.moveTo(cx + rInner * Math.cos(radEnd), cy + rInner * Math.sin(radEnd));
    ctx.lineTo(cx + rOuter * Math.cos(radEnd), cy + rOuter * Math.sin(radEnd));
    ctx.stroke();
  }
  ctx.restore();
}

function drawGarminAodWidgets(
  ctx: CanvasRenderingContext2D,
  bundle: NixieAssetBundle,
  baseLamp: RgbTuple,
  aodSlots: WatchSlotSet,
  alpha: number,
  ox: number,
  oy: number,
  aodBrightness: number
): void {
  if (alpha <= 0.005) return;
  const [baseCx, baseCy] = GARMIN_CENTER;
  const cx = baseCx + ox;
  const cy = baseCy + oy;
  const aodRgb = mixRgb([0, 0, 0], baseLamp, aodBrightness);

  ctx.save();
  ctx.globalAlpha = alpha;

  const ringSlots: Array<{ slot: SlotConfig; ry: number; vy: number }> = [
    { slot: aodSlots.top, ry: RING_TOP_Y + oy, vy: RING_TOP_VAL_Y + oy },
    { slot: aodSlots.bottom, ry: RING_BOT_Y + oy, vy: RING_BOT_VAL_Y + oy },
  ];

  for (const { slot, ry, vy } of ringSlots) {
    if (!slot.enabled) continue;
    if (PROGRESS_METRICS.has(slot.metric)) {
      const prog = Math.max(0, Math.min(1, slot.progress));
      if (prog > 0.01) {
        drawHollowArcContour(
          ctx,
          cx,
          ry,
          AOD_RING_INNER_R,
          AOD_RING_OUTER_R,
          -90,
          -90 + 360 * prog,
          rgbCss(aodRgb, 1),
          prog >= 0.995
        );
      }
    }
    const ic = getGarminAodIcon(bundle, slot.metric);
    if (ic) {
      const tinted = getTintedCanvas(ic, aodRgb, `aod-outline-${slot.metric}`);
      ctx.drawImage(tinted, Math.round(cx - ic.width / 2), Math.round(ry - ic.height / 2));
    }
    drawBMFontCentered(ctx, bundle.bmfont, slot.value, Math.round(cx), Math.round(vy), aodRgb, alpha);
  }

  const arcR = AOD_ARC_RADIUS;

  if (aodSlots.left.enabled && PROGRESS_METRICS.has(aodSlots.left.metric)) {
    const prog = Math.max(0, Math.min(1, aodSlots.left.progress));
    if (prog > 0.01) {
      drawHollowArcContour(ctx, cx, cy, arcR - 2, arcR + 2, 120, 120 + 120 * prog, rgbCss(aodRgb, 1));
    }
    for (const deg of [120, 180, 240]) {
      const rad = (deg * Math.PI) / 180;
      ctx.save();
      ctx.strokeStyle = rgbCss(aodRgb, 1);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + (arcR - 4) * Math.cos(rad), cy + (arcR - 4) * Math.sin(rad));
      ctx.lineTo(cx + (arcR + 4) * Math.cos(rad), cy + (arcR + 4) * Math.sin(rad));
      ctx.stroke();
      ctx.restore();
    }
    const ic = getGarminAodIcon(bundle, aodSlots.left.metric);
    if (ic) {
      const tinted = getTintedCanvas(ic, aodRgb, `aod-outline-${aodSlots.left.metric}`);
      ctx.drawImage(
        tinted,
        Math.round(SIDE_SLOT_LEFT_X + ox - ic.width / 2),
        Math.round(SIDE_SLOT_ICON_Y + oy - ic.height / 2)
      );
    }
    drawBMFontCentered(
      ctx,
      bundle.bmfont,
      aodSlots.left.value,
      Math.round(SIDE_SLOT_LEFT_X + ox),
      Math.round(SIDE_SLOT_VALUE_Y + oy),
      aodRgb,
      alpha
    );
  }

  if (aodSlots.right.enabled && PROGRESS_METRICS.has(aodSlots.right.metric)) {
    const prog = Math.max(0, Math.min(1, aodSlots.right.progress));
    if (prog > 0.01) {
      drawHollowArcContour(ctx, cx, cy, arcR - 2, arcR + 2, 60 - 120 * prog, 60, rgbCss(aodRgb, 1));
    }
    for (const deg of [-60, 0, 60]) {
      const rad = (deg * Math.PI) / 180;
      ctx.save();
      ctx.strokeStyle = rgbCss(aodRgb, 1);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + (arcR - 4) * Math.cos(rad), cy + (arcR - 4) * Math.sin(rad));
      ctx.lineTo(cx + (arcR + 4) * Math.cos(rad), cy + (arcR + 4) * Math.sin(rad));
      ctx.stroke();
      ctx.restore();
    }
    const ic = getGarminAodIcon(bundle, aodSlots.right.metric);
    if (ic) {
      const tinted = getTintedCanvas(ic, aodRgb, `aod-outline-${aodSlots.right.metric}`);
      ctx.drawImage(
        tinted,
        Math.round(SIDE_SLOT_RIGHT_X + ox - ic.width / 2),
        Math.round(SIDE_SLOT_ICON_Y + oy - ic.height / 2)
      );
    }
    drawBMFontCentered(
      ctx,
      bundle.bmfont,
      aodSlots.right.value,
      Math.round(SIDE_SLOT_RIGHT_X + ox),
      Math.round(SIDE_SLOT_VALUE_Y + oy),
      aodRgb,
      alpha
    );
  }

  ctx.restore();
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function renderGarminPreview(
  canvas: HTMLCanvasElement,
  bundle: NixieAssetBundle,
  options: WatchRenderOptions
): void {
  canvas.width = GARMIN_SCREEN[0];
  canvas.height = GARMIN_SCREEN[1];
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const baseLamp = hexToRgb(options.lampHex);
  const activeBright = clamp01(options.activeBrightness ?? 1.0);
  const lamp: RgbTuple = baseLamp;
  const dataColorMode: DataColorMode = options.dataColorMode ?? 'accent';

  const [cx, cy] = GARMIN_CENTER;
  const [, wy] = TUBE_L.window;
  const t = clamp01(options.activeMix);

  // Zero-shift guarantee: burn-in shift ONLY applies silently while resting in deep AOD (t === 0).
  // Active state and every Wake/Sleep transition stay locked at exact dial center (0, 0).
  const targetAodOffset: [number, number] =
    options.aodShiftMode === 'p0'
      ? AOD_ORBIT[0]
      : options.aodShiftMode === 'p1'
        ? AOD_ORBIT[1]
        : options.aodShiftMode === 'p2'
          ? AOD_ORBIT[2]
          : options.aodShiftMode === 'p3'
            ? AOD_ORBIT[3]
            : [0, 0];
  const ox = t > 0.001 ? 0 : targetAodOffset[0];
  const oy = t > 0.001 ? 0 : targetAodOffset[1];

  ctx.clearRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, GARMIN_SCREEN[0] / 2, 0, Math.PI * 2);
  ctx.clip();

  // Synchronized zero-shift crossfade curves matching NixieView.mc wake ignition:
  const shellAlpha = clamp01(t / 0.45);
  const activeDigitAlpha = clamp01((t - 0.25) / 0.47);
  const aodAlpha = clamp01(1 - (t - 0.25) / 0.45);
  const glowAlpha = clamp01((t - 0.45) / 0.55);
  const widgetsAlpha = clamp01((t - 0.38) / 0.62);

  const sizePreset =
    CLOCK_SIZE_OPTIONS.find((p) => p.id === (options.clockSize ?? DEFAULT_CLOCK_SIZE)) ??
    CLOCK_SIZE_OPTIONS[DEFAULT_CLOCK_SIZE];
  const widthPreset =
    DIGIT_WIDTH_OPTIONS.find((p) => p.id === (options.digitWidth ?? DEFAULT_DIGIT_WIDTH)) ??
    DIGIT_WIDTH_OPTIONS[DEFAULT_DIGIT_WIDTH];
  const {
    scaleX: clockSx,
    scaleY: clockSy,
    shiftY: clockShiftY,
    pairGap,
    colonGap,
  } = sizePreset;
  const digitWScale = widthPreset.widthScale;
  const [tubeW, tubeH] = TUBE_L.tube;
  const [digitW, digitH] = TUBE_L.digit;
  const SHELL_OPAQUE_W = 74;
  const SHELL_CENTER_X = 43.5;
  const DIGIT_CENTER_LOCAL_X = 44.0;
  const COLON_CENTER_X = 8.0;
  const COLON_DOT_CENTER_X = 8.5;
  const scaledTubeOpaqueW = SHELL_OPAQUE_W * clockSx;
  const t1Center = cx - colonGap / 2 - scaledTubeOpaqueW / 2;
  const t2Center = cx + colonGap / 2 + scaledTubeOpaqueW / 2;
  const tubeCenters = [
    t1Center - pairGap - scaledTubeOpaqueW,
    t1Center,
    t2Center,
    t2Center + pairGap + scaledTubeOpaqueW,
  ];
  const blockTopY = cy + clockShiftY - (tubeH * clockSy) / 2;
  const digitTopY = cy + clockShiftY + (wy - tubeH / 2) * clockSy;
  const guideLeft = Math.round(tubeCenters[0] - (SHELL_OPAQUE_W / 2) * clockSx);
  const guideRight = Math.round(tubeCenters[3] + (SHELL_OPAQUE_W / 2) * clockSx);
  const guideTop = Math.round(cy + clockShiftY + (7 - tubeH / 2) * clockSy);
  const guideBot = Math.round(cy + clockShiftY + (165 - tubeH / 2) * clockSy);

  if (options.showDialBackdrop && shellAlpha > 0.005 && bundle.garmin.dial_bg_l) {
    ctx.save();
    ctx.globalAlpha = shellAlpha;
    ctx.drawImage(bundle.garmin.dial_bg_l, 0, 0);

    if (glowAlpha > 0.005) {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'screen';
      const spillY = cy + clockShiftY;
      const spill = ctx.createRadialGradient(cx, spillY, 28, cx, spillY, 195);
      spill.addColorStop(0, rgbCss(lamp, 0.09 * glowAlpha));
      spill.addColorStop(0.6, rgbCss(lamp, 0.025 * glowAlpha));
      spill.addColorStop(1, rgbCss(lamp, 0));
      ctx.fillStyle = spill;
      ctx.fillRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
    }
    ctx.restore();
  }

  if (shellAlpha > 0.005 || activeDigitAlpha > 0.005 || glowAlpha > 0.005) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    tubeCenters.forEach((tubeCenterX, idx) => {
      const drawLeft = Math.round(tubeCenterX - SHELL_CENTER_X * clockSx);
      ctx.save();
      ctx.translate(drawLeft, Math.round(blockTopY));
      ctx.scale(clockSx, clockSy);
      drawTubeLToContext(
        ctx,
        bundle,
        options.digits[idx],
        lamp,
        0,
        0,
        {
          shell: shellAlpha,
          glow: glowAlpha,
          digit: activeDigitAlpha,
        },
        digitWScale
      );
      ctx.restore();
    });

    if (shellAlpha > 0.005 && bundle.garmin.colon_shell_l) {
      ctx.save();
      ctx.globalAlpha = shellAlpha;
      const colonShellX = Math.round(cx - COLON_CENTER_X * clockSx);
      ctx.drawImage(
        bundle.garmin.colon_shell_l,
        colonShellX,
        Math.round(blockTopY),
        Math.round(TUBE_L.colon[0] * clockSx),
        Math.round(tubeH * clockSy)
      );
      ctx.restore();
    }

    if (options.colonVisible) {
      const hotCore = mixRgb(lamp, [255, 249, 240], 0.54);
      const dotX = Math.round(cx - COLON_DOT_CENTER_X * clockSx);
      const dotY = Math.round(digitTopY);
      const dotW = Math.round(TUBE_L.colon[0] * clockSx);
      const dotH = Math.round(digitH * clockSy);
      if (glowAlpha > 0.005 && bundle.garmin.glow_colon_l) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = glowAlpha * 0.92;
        ctx.drawImage(
          getTintedCanvas(bundle.garmin.glow_colon_l, lamp, 'L-glow-colon'),
          dotX,
          dotY,
          dotW,
          dotH
        );
        ctx.restore();
      }
      if (activeDigitAlpha > 0.005 && bundle.garmin.colon_l) {
        ctx.save();
        ctx.globalAlpha = activeDigitAlpha;
        ctx.drawImage(
          getTintedCanvas(bundle.garmin.colon_l, hotCore, 'L-colon'),
          dotX,
          dotY,
          dotW,
          dotH
        );
        ctx.restore();
      }
    }
    ctx.restore();
  }

  const rawAodFactor = options.aodBrightness ?? AOD_DEFAULT_BRIGHTNESS;
  const aodFactor = options.aodDndDim ? 0.35 : rawAodFactor;

  if (aodAlpha > 0.005) {
    const aodRgb = mixRgb([0, 0, 0], baseLamp, aodFactor);
    const totalSx = clockSx * digitWScale;
    const isTransformedAod = sizePreset.id > 0 || widthPreset.id > 0;
    const drawW = Math.round(digitW * totalSx);
    const drawH = Math.round(digitH * clockSy);
    const drawY = Math.round(digitTopY + oy);
    ctx.save();
    ctx.globalAlpha = aodAlpha;
    if (isTransformedAod) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
    }
    options.digits.forEach((d, idx) => {
      if (d < 0) return;
      const sp = bundle.garmin[`aod_digit_${d}`];
      if (!sp) return;
      const tinted = getTintedCanvas(sp, aodRgb, `aod-${d}`);
      const drawX = Math.round(
        tubeCenters[idx] + (DIGIT_CENTER_LOCAL_X - SHELL_CENTER_X) * clockSx - (digitW * totalSx) / 2 + ox
      );
      if (isTransformedAod) {
        ctx.drawImage(tinted, drawX, drawY, drawW, drawH);
      } else {
        ctx.drawImage(tinted, drawX, drawY);
      }
    });

    const aodColonR = sizePreset.id === 2 ? 4 : AOD_COLON_RADIUS;
    ctx.strokeStyle = rgbCss(aodRgb, 1);
    ctx.lineWidth = 1;
    for (const dy of AOD_COLON_YS) {
      const scaledY =
        sizePreset.id > 0 ? Math.round(cy + clockShiftY + (dy - cy) * clockSy) : dy;
      ctx.beginPath();
      ctx.arc(Math.round(cx + ox), Math.round(scaledY + oy), aodColonR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  const activeLeft = options.activeSlots.headerLeft;
  const activeRight = options.activeSlots.headerRight;
  const aodLeft = options.aodSlots.headerLeft;
  const aodRight = options.aodSlots.headerRight;

  const hasLeftActive = activeLeft.enabled && activeLeft.value.trim().length > 0;
  const hasRightActive = activeRight.enabled && activeRight.value.trim().length > 0;
  const hasLeftAod = aodLeft.enabled && aodLeft.value.trim().length > 0;
  const hasRightAod = aodRight.enabled && aodRight.value.trim().length > 0;

  const silverHeaderRgb: RgbTuple = [216, 220, 227];
  const silverHeaderIconRgb: RgbTuple = [208, 213, 221];
  const headerActiveIconRgb = dataColorMode === 'silver' ? silverHeaderIconRgb : lamp;
  const headerActiveTextRgb =
    dataColorMode === 'silver' ? silverHeaderRgb : mixRgb(lamp, [255, 255, 255], 0.40);
  const headerAodRgb = mixRgb([0, 0, 0], baseLamp, aodFactor);

  if (t > 0.005) {
    const leftXActive = hasRightActive ? HEADER_DATE_LEFT_X : cx;
    const rightXActive = hasLeftActive ? HEADER_WEATHER_RIGHT_X : cx;

    if (hasLeftActive) {
      drawHeaderSlotCentered(
        ctx,
        bundle,
        activeLeft,
        Math.round(leftXActive),
        DATE_LINE_Y,
        headerActiveIconRgb,
        headerActiveTextRgb,
        t,
        false
      );
    }
    if (hasRightActive) {
      drawHeaderSlotCentered(
        ctx,
        bundle,
        activeRight,
        Math.round(rightXActive),
        DATE_LINE_Y,
        headerActiveIconRgb,
        headerActiveTextRgb,
        t,
        false
      );
    }
  }

  if (1 - t > 0.005) {
    const leftXAod = hasRightAod ? HEADER_DATE_LEFT_X : cx;
    const rightXAod = hasLeftAod ? HEADER_WEATHER_RIGHT_X : cx;

    if (hasLeftAod) {
      drawHeaderSlotCentered(
        ctx,
        bundle,
        aodLeft,
        Math.round(leftXAod + ox),
        Math.round(DATE_LINE_Y + oy),
        headerAodRgb,
        headerAodRgb,
        1 - t,
        true
      );
    }
    if (hasRightAod) {
      drawHeaderSlotCentered(
        ctx,
        bundle,
        aodRight,
        Math.round(rightXAod + ox),
        Math.round(DATE_LINE_Y + oy),
        headerAodRgb,
        headerAodRgb,
        1 - t,
        true
      );
    }
  }

  drawGarminWidgets(
    ctx,
    bundle,
    lamp,
    dataColorMode,
    options.activeSlots,
    options.useGarminApproxGlow,
    widgetsAlpha
  );
  drawGarminAodWidgets(ctx, bundle, baseLamp, options.aodSlots, aodAlpha, ox, oy, aodFactor);

  // Uniform Active brightness + Idle backlight fade scrim (matches NixieView.mc scrimAlpha)
  const dimMix = clamp01(options.idleDimMix ?? 0);
  const baseScrim = 1 - activeBright;
  const maxDimScrim = baseScrim > 0.31 ? 0.745 : 0.612;
  const scrimAlpha = baseScrim + (maxDimScrim - baseScrim) * dimMix;
  if (scrimAlpha > 0.005 && t > 0.05) {
    ctx.fillStyle = `rgba(0, 0, 0, ${scrimAlpha * t})`;
    ctx.fillRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
  }

  ctx.restore();

  if (options.showSafeGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 110, 120, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 226.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, 215, 0, Math.PI * 2);
    ctx.stroke();

    // Top 34px Garmin flashlight / lock drawer zone indicator
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(95, TOP_CLEARANCE_Y);
    ctx.lineTo(GARMIN_SCREEN[0] - 95, TOP_CLEARANCE_Y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
    ctx.strokeRect(
      guideLeft + 0.5,
      guideTop + 0.5,
      guideRight - guideLeft - 1,
      guideBot - guideTop - 1
    );
    ctx.restore();
  }
}
