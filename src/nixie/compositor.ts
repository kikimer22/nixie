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
  AOD_ORBIT,
  DATE_LINE_Y,
  GARMIN_CENTER,
  GARMIN_SCREEN,
  HEADER_DATE_LEFT_X,
  HEADER_WEATHER_RIGHT_X,
  IconName,
  RgbTuple,
  SIDE_SLOT_ICON_Y,
  SIDE_SLOT_LEFT_X,
  SIDE_SLOT_RIGHT_X,
  SIDE_SLOT_VALUE_Y,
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
  aodShiftMode: AodShiftMode;
  showSafeGuides: boolean;
  useGarminApproxGlow: boolean;
  activeSlots: WatchSlotSet;
  aodSlots: WatchSlotSet;
}

const tintCache = new Map<string, HTMLCanvasElement>();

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
    if (tintCache.size > 350) {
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

  if (tintCache.size > 350) {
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
  // Date renders cleanly as pure typography; all other widgets use native zero-transform 18x18 (Active) or 20x20 thin outline (AOD) icons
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
  layerAlphas?: { shell: number; glow: number; digit: number; digitRgbOverride?: RgbTuple }
): void {
  const [tw, th] = TUBE_L.tube;
  const [wx, wy] = TUBE_L.window;
  // Multi-temperature incandescent Nixie filament palette (scales across all 6 Garmin :tintColor presets)
  const deepPlasmaRgb: RgbTuple = [
    Math.min(255, Math.round(lampRgb[0] * 0.91)),
    Math.round(lampRgb[1] * 0.32),
    Math.round(lampRgb[2] * 0.22),
  ];
  const hotCoreRgb =
    layerAlphas?.digitRgbOverride ?? mixRgb(lampRgb, [255, 224, 138], 0.56);

  const shellAlpha = layerAlphas?.shell ?? 1;
  const glowAlpha = layerAlphas?.glow ?? 1;
  const digitAlpha = layerAlphas?.digit ?? 1;

  const back = bundle.garmin.shell_back_l;
  const front = bundle.garmin.shell_front_l;
  const glowImg = bundle.garmin[`glow_${digit}_l`];
  const digitImg = bundle.garmin[`digit_${digit}_l`];

  if (!back || !front || !glowImg || !digitImg) return;

  ctx.save();
  ctx.translate(x, y);

  // 1. Recessed beveled window bay + cylindrical dark glass chamber + fine brushed-silver honeycomb mesh
  if (shellAlpha > 0.005) {
    ctx.globalAlpha = shellAlpha;
    ctx.drawImage(back, 0, 0);
  }

  // 2. Soft internal plasma bounce strictly clipped inside the enlarged photorealistic IN-18 honeycomb cage (x=14..74, y=26.6..134.8)
  if (glowAlpha > 0.005) {
    const grad = ctx.createRadialGradient(
      tw / 2,
      80.7,
      5,
      tw / 2,
      80.7,
      52
    );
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

  // 3. Single pre-baked translucent wire_stack_l (1 drawBitmap2 call on Garmin instead of 9!)
  const wireStack = bundle.garmin.wire_stack_l;
  if (shellAlpha > 0.005 && wireStack) {
    const wireRgb: RgbTuple = [
      Math.min(255, Math.round(68 + lampRgb[0] * 0.24 * glowAlpha)),
      Math.min(255, Math.round(64 + lampRgb[1] * 0.18 * glowAlpha)),
      Math.min(255, Math.round(68 + lampRgb[2] * 0.12 * glowAlpha)),
    ];
    ctx.save();
    ctx.globalAlpha = shellAlpha;
    const tintedWire = getTintedCanvas(wireStack, wireRgb, 'wire-stack-unified');
    ctx.drawImage(tintedWire, wx, wy);
    ctx.restore();
  }

  // 4. Pure, uninterrupted Dalibor Farny R|Z568M incandescent plasma halo + glowing filament strictly inside the honeycomb cage
  if (glowAlpha > 0.005) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = glowAlpha * 0.96;
    const tintedDeep = getTintedCanvas(glowImg, deepPlasmaRgb, `L-deep-${digit}`);
    ctx.drawImage(tintedDeep, wx, wy);

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = glowAlpha * 0.80;
    const tintedGlow = getTintedCanvas(glowImg, lampRgb, `L-glow-${digit}`);
    ctx.drawImage(tintedGlow, wx, wy);
    ctx.restore();
  }

  if (digitAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = digitAlpha;
    const tintedDigitLamp = getTintedCanvas(digitImg, lampRgb, `L-digit-lamp-${digit}`);
    ctx.drawImage(tintedDigitLamp, wx, wy);

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = digitAlpha * 0.72;
    const tintedCore = getTintedCanvas(digitImg, hotCoreRgb, `L-digit-core-${digit}`);
    ctx.drawImage(tintedCore, wx, wy);
    ctx.restore();
  }

  // 5. Whisper-light front silver hex veil + curved cylindrical glass speculars + architectural cast wall shadow!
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
  slots: WatchSlotSet,
  useGarminApproxGlow: boolean,
  alpha: number
): void {
  if (alpha <= 0.005) return;
  const [cx, cy] = GARMIN_CENTER;
  const trackRgb = mixRgb([0, 0, 0], lamp, 0.16);
  const haloRgb = mixRgb([0, 0, 0], lamp, 0.25);
  const tickRgb = mixRgb([0, 0, 0], lamp, 0.40);
  const coreRgb = mixRgb(lamp, [255, 255, 255], 0.28);
  const iconRgb = lamp;
  const valueRgb = coreRgb;

  ctx.save();
  ctx.globalAlpha = alpha;

  const activeMask = document.createElement('canvas');
  activeMask.width = GARMIN_SCREEN[0];
  activeMask.height = GARMIN_SCREEN[1];
  const actCtx = activeMask.getContext('2d');

  // Slot 1 (Top Ring) & Slot 2 (Bottom Ring)
  const ringSlots: Array<{ slot: SlotConfig; ry: number; vy: number }> = [
    { slot: slots.top, ry: 46, vy: 92 },
    { slot: slots.bottom, ry: 408, vy: 362 },
  ];

  for (const { slot, ry, vy } of ringSlots) {
    if (!slot.enabled) continue;
    if (PROGRESS_METRICS.has(slot.metric)) {
      const prog = Math.max(0, Math.min(1, slot.progress));

      ctx.save();
      ctx.strokeStyle = rgbCss(trackRgb, 1);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, ry, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (prog > 0.01) {
        if (useGarminApproxGlow) {
          drawArcWithCaps(ctx, cx, ry, 26, -90, -90 + 360 * prog, 10, rgbCss(haloRgb, 1));
          drawArcWithCaps(ctx, cx, ry, 26, -90, -90 + 360 * prog, 4, rgbCss(coreRgb, 1));
        } else if (actCtx) {
          drawArcWithCaps(actCtx, cx, ry, 26, -90, -90 + 360 * prog, 4, '#ffffff');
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

  // Slot 3 (Left Arc) tucked closer to center & lower right next to the 120° arc start (value y=384, icon y=407)
  if (slots.left.enabled) {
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

  // Slot 4 (Right Arc) tucked closer to center & lower right next to the 60° arc start (value y=384, icon y=407)
  if (slots.right.enabled) {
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

  if (!useGarminApproxGlow && actCtx) {
    const tintedLamp = document.createElement('canvas');
    tintedLamp.width = GARMIN_SCREEN[0];
    tintedLamp.height = GARMIN_SCREEN[1];
    const tCtx = tintedLamp.getContext('2d');
    if (tCtx) {
      tCtx.drawImage(activeMask, 0, 0);
      tCtx.globalCompositeOperation = 'source-in';
      tCtx.fillStyle = rgbCss(lamp, 1);
      tCtx.fillRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);

      ctx.save();
      ctx.filter = 'blur(6px)';
      ctx.globalAlpha = 0.85 * alpha;
      ctx.drawImage(tintedLamp, 0, 0);
      ctx.filter = 'blur(2.5px)';
      ctx.globalAlpha = 0.95 * alpha;
      ctx.drawImage(tintedLamp, 0, 0);
      ctx.restore();
    }

    const tintedCore = document.createElement('canvas');
    tintedCore.width = GARMIN_SCREEN[0];
    tintedCore.height = GARMIN_SCREEN[1];
    const cCtx = tintedCore.getContext('2d');
    if (cCtx) {
      cCtx.drawImage(activeMask, 0, 0);
      cCtx.globalCompositeOperation = 'source-in';
      cCtx.fillStyle = rgbCss(coreRgb, 1);
      cCtx.fillRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
      ctx.drawImage(tintedCore, 0, 0);
    }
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

// AMOLED-safe hollow-contour widgets for AOD (1px double-contour rings/arcs framing Active strokes, empty #000000 interior, thin 20x20 outline icons, [0,0]-anchored 4-phase orbit)
function drawGarminAodWidgets(
  ctx: CanvasRenderingContext2D,
  bundle: NixieAssetBundle,
  lamp: RgbTuple,
  aodSlots: WatchSlotSet,
  alpha: number,
  ox: number,
  oy: number
): void {
  if (alpha <= 0.005) return;
  const [baseCx, baseCy] = GARMIN_CENTER;
  const cx = baseCx + ox;
  const cy = baseCy + oy;
  const aodRgb = mixRgb([0, 0, 0], lamp, 0.30);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Slot 1 (Top) & Slot 2 (Bottom): hollow 1px double-contour ring (r=24 & r=28) framing Active r=26 stroke + thin 20x20 AOD outline icon & value
  const ringSlots: Array<{ slot: SlotConfig; ry: number; vy: number }> = [
    { slot: aodSlots.top, ry: 46 + oy, vy: 92 + oy },
    { slot: aodSlots.bottom, ry: 408 + oy, vy: 362 + oy },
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
          24,
          28,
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

  // Slot 3 (Left Arc): hollow 1px double-contour ribbon (r=210 & r=214) framing Active r=212 arc (0px radius jump!)
  if (aodSlots.left.enabled) {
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

  // Slot 4 (Right Arc): hollow 1px double-contour ribbon (r=210 & r=214) framing Active r=212 arc (0px radius jump!)
  if (aodSlots.right.enabled) {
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

  const lamp = hexToRgb(options.lampHex);
  const [cx, cy] = GARMIN_CENTER;
  const xs = TUBE_L.tubeXs;
  const y0 = TUBE_L.blockY;
  const colX = TUBE_L.colonX;
  const [wx, wy] = TUBE_L.window;
  const t = clamp01(options.activeMix);

  // Smoothly interpolate optional 4-phase bowtie burn-in offset only when in AOD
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
  const ox = targetAodOffset[0] * (1 - t);
  const oy = targetAodOffset[1] * (1 - t);

  ctx.clearRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, GARMIN_SCREEN[0] / 2, 0, Math.PI * 2);
  ctx.clip();

  // Choreographed zero-shift curves for silky Active <-> AOD crossfade:
  // 1) Dial backdrop + capsule shells fade in first (t: 0.0 -> 0.45)
  const shellAlpha = clamp01(t / 0.45);
  // 2) Active glowing digits ignite in place (t: 0.25 -> 0.72) while AOD wireframes crossfade out (t: 0.30 -> 0.70)
  const activeDigitAlpha = clamp01((t - 0.25) / 0.47);
  const aodAlpha = clamp01(1 - (t - 0.25) / 0.45);
  // 3) Plasma glow & widgets bloom smoothly (t: 0.45 -> 1.0)
  const glowAlpha = clamp01((t - 0.45) / 0.55);
  const widgetsAlpha = clamp01((t - 0.38) / 0.62);

  // 1. Micro-PCB horological dial plate (RGB565-dithered diffuse sapphire sheen pre-baked into opaque dial_bg_l.png)
  if (options.showDialBackdrop && shellAlpha > 0.005 && bundle.garmin.dial_bg_l) {
    ctx.save();
    ctx.globalAlpha = shellAlpha;
    ctx.drawImage(bundle.garmin.dial_bg_l, 0, 0);

    // Very subtle warm phosphor spill cast onto the dark dial plate around the 5 recessed windows
    if (glowAlpha > 0.005) {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'screen';
      const spill = ctx.createRadialGradient(cx, y0 + 83, 28, cx, y0 + 83, 195);
      spill.addColorStop(0, rgbCss(lamp, 0.09 * glowAlpha));
      spill.addColorStop(0.6, rgbCss(lamp, 0.025 * glowAlpha));
      spill.addColorStop(1, rgbCss(lamp, 0));
      ctx.fillStyle = spill;
      ctx.fillRect(0, 0, GARMIN_SCREEN[0], GARMIN_SCREEN[1]);
    }
    ctx.restore();
  }

  // 2. 4 Recessed Nixie L Windows + 5th Recessed Colon Window (locked 1:1 with AOD grid)
  if (shellAlpha > 0.005 || activeDigitAlpha > 0.005 || glowAlpha > 0.005) {
    xs.forEach((x, idx) => {
      drawTubeLToContext(ctx, bundle, options.digits[idx], lamp, x + ox, y0 + oy, {
        shell: shellAlpha,
        glow: glowAlpha,
        digit: activeDigitAlpha,
      });
    });

    // 5th central slender recessed colon window + miniature cylindrical neon bulb
    if (shellAlpha > 0.005 && bundle.garmin.colon_shell_l) {
      ctx.save();
      ctx.globalAlpha = shellAlpha;
      ctx.drawImage(bundle.garmin.colon_shell_l, colX + ox, y0 + oy);
      ctx.restore();
    }

    if (options.colonVisible) {
      const hotCore = mixRgb(lamp, [255, 224, 138], 0.56);
      if (glowAlpha > 0.005 && bundle.garmin.glow_colon_l) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = glowAlpha * 0.92;
        ctx.drawImage(
          getTintedCanvas(bundle.garmin.glow_colon_l, lamp, 'L-glow-colon'),
          colX + ox,
          y0 + wy + oy
        );
        ctx.restore();
      }
      if (activeDigitAlpha > 0.005 && bundle.garmin.colon_l) {
        ctx.save();
        ctx.globalAlpha = activeDigitAlpha;
        ctx.drawImage(
          getTintedCanvas(bundle.garmin.colon_l, hotCore, 'L-colon'),
          colX + ox,
          y0 + wy + oy
        );
        ctx.restore();
      }
    }
  }

  // 3. AOD Hollow Contour Digits (outer rim tracing Active digit silhouette, empty #000000 interior -> zero jump!)
  if (aodAlpha > 0.005) {
    const aodRgb = mixRgb([0, 0, 0], lamp, 0.30);
    ctx.save();
    ctx.globalAlpha = aodAlpha;
    options.digits.forEach((d, idx) => {
      const sp = bundle.garmin[`aod_digit_${d}`];
      if (!sp) return;
      const tinted = getTintedCanvas(sp, aodRgb, `aod-${d}`);
      ctx.drawImage(tinted, Math.round(xs[idx] + wx + ox), Math.round(y0 + wy + oy));
    });

    ctx.strokeStyle = rgbCss(aodRgb, 1);
    ctx.lineWidth = 1;
    for (const dy of AOD_COLON_YS) {
      ctx.beginPath();
      ctx.arc(Math.round(cx + ox), Math.round(dy + oy), AOD_COLON_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Universal Top Header Widget Slots (nixie_22 · y = 123): independent Active & AOD sets, auto-centered when only 1 is visible
  const activeLeft = options.activeSlots.headerLeft;
  const activeRight = options.activeSlots.headerRight;
  const aodLeft = options.aodSlots.headerLeft;
  const aodRight = options.aodSlots.headerRight;

  const hasLeftActive = activeLeft.enabled && activeLeft.value.trim().length > 0;
  const hasRightActive = activeRight.enabled && activeRight.value.trim().length > 0;
  const hasLeftAod = aodLeft.enabled && aodLeft.value.trim().length > 0;
  const hasRightAod = aodRight.enabled && aodRight.value.trim().length > 0;

  const headerActiveTextRgb = mixRgb(lamp, [255, 240, 210], 0.32);
  const headerAodRgb = mixRgb([0, 0, 0], lamp, 0.30);

  if (t > 0.005) {
    const leftXActive = hasRightActive ? HEADER_DATE_LEFT_X : cx;
    const rightXActive = hasLeftActive ? HEADER_WEATHER_RIGHT_X : cx;

    if (hasLeftActive) {
      drawHeaderSlotCentered(
        ctx,
        bundle,
        activeLeft,
        Math.round(leftXActive + ox),
        Math.round(DATE_LINE_Y + oy),
        lamp,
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
        Math.round(rightXActive + ox),
        Math.round(DATE_LINE_Y + oy),
        lamp,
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

  // 5. Peripheral Widget Slots (Top ring, Bottom ring, Left & Right arcs) — Active glowing + AMOLED-safe AOD outline
  drawGarminWidgets(
    ctx,
    bundle,
    lamp,
    options.activeSlots,
    options.useGarminApproxGlow,
    widgetsAlpha
  );
  drawGarminAodWidgets(ctx, bundle, lamp, options.aodSlots, aodAlpha, ox, oy);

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

    ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
    ctx.strokeRect(
      TUBE_L.tubeXs[0] + 0.5,
      TUBE_L.blockY + 0.5,
      TUBE_L.block[0] - 1,
      TUBE_L.block[1] - 1
    );
    ctx.restore();
  }
}
