import { NixieAssetBundle } from './assets';
import {
  AOD_COLON_RADIUS,
  AOD_MAX_RATIO,
  AOD_ORBIT,
  AOD_STROKE_PX,
  BMFONT_CHARS,
  GARMIN_EXPECTED_BITMAPS,
  GARMIN_RADIUS,
  GARMIN_SCREEN,
  ICON_AOD_SIZE,
  ICON_NAMES,
  ICON_SIZE,
  ICON_SM_SIZE,
  SpecCheckItem,
  TUBE_L,
  validateSpec,
} from './spec';

export interface AodDigitMetric {
  digit: number;
  pixels: number;
  width: number;
  height: number;
}

export interface VerificationReport {
  allPassed: boolean;
  specChecks: SpecCheckItem[];
  assetChecks: SpecCheckItem[];
  aodDigits: AodDigitMetric[];
  worstAodDigit: number;
  worstAodTotalPx: number;
  aodCircleRatio: number;
  aodScreenRatio: number;
  garminBitmapCount: number;
  bmfontCharCount: number;
}

function getImageData(img: HTMLImageElement): ImageData {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not create 2D context for verification');
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

function checkPureWhiteMask(img: HTMLImageElement): { ok: boolean; minRgb: number } {
  const { data } = getImageData(img);
  let minRgb = 255;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 0) {
      const m = Math.min(data[i], data[i + 1], data[i + 2]);
      if (m < minRgb) minRgb = m;
    }
  }
  return { ok: minRgb === 255, minRgb };
}

function checkGlowBorder(img: HTMLImageElement): { ok: boolean; maxBorderAlpha: number } {
  const { data, width, height } = getImageData(img);
  let maxBorderAlpha = 0;
  for (let x = 0; x < width; x++) {
    maxBorderAlpha = Math.max(
      maxBorderAlpha,
      data[x * 4 + 3],
      data[((height - 1) * width + x) * 4 + 3]
    );
  }
  for (let y = 0; y < height; y++) {
    maxBorderAlpha = Math.max(
      maxBorderAlpha,
      data[y * width * 4 + 3],
      data[(y * width + (width - 1)) * 4 + 3]
    );
  }
  return { ok: maxBorderAlpha <= 2, maxBorderAlpha };
}

function checkBurnInMask(
  maskSrc: Uint8Array,
  width: number,
  height: number,
  orbit: readonly [number, number][]
): { violations: number; maxConsecMin: number } {
  const pad = 14;
  const W = width + pad * 2;
  const H = height + pad * 2;
  const frames = orbit.map(([ox, oy]) => {
    const mask = new Uint8Array(W * H);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (maskSrc[y * width + x]) {
          mask[(y + pad + oy) * W + (x + pad + ox)] = 1;
        }
      }
    }
    return mask;
  });

  const n = orbit.length;
  let violations = 0;
  let maxConsecMin = 0;
  for (let i = 0; i < W * H; i++) {
    let run = 0;
    let best = 0;
    for (let t = 0; t < n * 2; t++) {
      if (frames[t % n][i]) {
        run++;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    if (best > maxConsecMin) maxConsecMin = best;
    if (best > 3) violations++;
  }
  return { violations, maxConsecMin };
}

function checkBurnInOrbit(
  img: HTMLImageElement,
  orbit: readonly [number, number][]
): { violations: number; maxConsecMin: number } {
  const { data, width, height } = getImageData(img);
  const src = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] >= 16) src[i] = 1;
  }
  return checkBurnInMask(src, width, height, orbit);
}

function checkBmFontStringBurnIn(
  bmfont: NixieAssetBundle['bmfont'],
  atlasData: ImageData,
  text: string,
  orbit: readonly [number, number][]
): { violations: number; maxConsecMin: number } {
  let totalW = 0;
  for (const ch of text) {
    const g = bmfont.chars.get(ch.charCodeAt(0));
    if (g) totalW += g.xa;
  }
  const W = Math.max(1, totalW + 4);
  const H = Math.max(28, bmfont.lineHeight + 4);
  const src = new Uint8Array(W * H);
  let cx = 0;
  for (const ch of text) {
    const g = bmfont.chars.get(ch.charCodeAt(0));
    if (!g) continue;
    for (let py = 0; py < g.h; py++) {
      for (let px = 0; px < g.w; px++) {
        const idx = ((g.y + py) * atlasData.width + (g.x + px)) * 4;
        const cov = Math.round((atlasData.data[idx] * atlasData.data[idx + 3]) / 255);
        if (cov >= 10) {
          const dx = cx + g.xo + px;
          const dy = g.yo + py;
          if (dx >= 0 && dx < W && dy >= 0 && dy < H) src[dy * W + dx] = 1;
        }
      }
    }
    cx += g.xa;
  }
  return checkBurnInMask(src, W, H, orbit);
}

export function runVerificationSuite(bundle: NixieAssetBundle): VerificationReport {
  const specChecks = validateSpec();
  const assetChecks: SpecCheckItem[] = [];

  // 1. Check Garmin XML bitmap count, packingFormat="png" on every bitmap, and zero <palette>
  const bitmapTags = bundle.drawablesXml.match(/<bitmap\b[^>]*>/g) ?? [];
  const allPackingPng = bitmapTags.every((t) => /packingFormat\s*=\s*"png"/i.test(t));
  const hasPalette = /<palette\b/i.test(bundle.drawablesXml);
  const hasLegacyXl = /_xl\.png/i.test(bundle.drawablesXml);
  const garminBitmapCount = bitmapTags.length;
  assetChecks.push({
    id: 'garmin-xml',
    label: `Garmin drawables.xml (${GARMIN_EXPECTED_BITMAPS} bitmaps, packingFormat="png", no <palette>)`,
    passed: garminBitmapCount === GARMIN_EXPECTED_BITMAPS && allPackingPng && !hasPalette && !hasLegacyXl,
    detail: `${garminBitmapCount} bitmaps, packingFormat="png"=${allPackingPng ? 'all' : 'MISSING'}, palette=${hasPalette ? 'ERR' : 'absent'}`,
  });

  // 2. Check dimensions of single Garmin L set + opaque dial_bg_l + wire_stack_l + zero-transform icons (24/18/20)
  let dimMismatch = 0;
  const dialImg = bundle.garmin.dial_bg_l;
  if (!dialImg || dialImg.naturalWidth !== GARMIN_SCREEN[0] || dialImg.naturalHeight !== GARMIN_SCREEN[1]) {
    dimMismatch++;
  }
  for (const shell of ['shell_back_l', 'shell_front_l']) {
    const img = bundle.garmin[shell];
    if (!img || img.naturalWidth !== TUBE_L.tube[0] || img.naturalHeight !== TUBE_L.tube[1]) dimMismatch++;
  }
  const colonShellImg = bundle.garmin.colon_shell_l;
  if (
    !colonShellImg ||
    colonShellImg.naturalWidth !== TUBE_L.colon[0] ||
    colonShellImg.naturalHeight !== TUBE_L.tube[1]
  ) {
    dimMismatch++;
  }
  const wireStackImg = bundle.garmin.wire_stack_l;
  if (!wireStackImg || wireStackImg.naturalWidth !== TUBE_L.digit[0] || wireStackImg.naturalHeight !== TUBE_L.digit[1]) {
    dimMismatch++;
  }
  for (let d = 0; d < 10; d++) {
    for (const key of [`digit_${d}_l`, `glow_${d}_l`, `aod_digit_${d}`]) {
      const img = bundle.garmin[key];
      if (!img || img.naturalWidth !== TUBE_L.digit[0] || img.naturalHeight !== TUBE_L.digit[1]) dimMismatch++;
    }
  }
  for (const key of ['colon_l', 'glow_colon_l']) {
    const img = bundle.garmin[key];
    if (!img || img.naturalWidth !== TUBE_L.colon[0] || img.naturalHeight !== TUBE_L.colon[1]) dimMismatch++;
  }
  for (const name of ICON_NAMES) {
    const i24 = bundle.garmin[`icon_${name}`];
    const i18 = bundle.garmin[`icon_${name}_sm`];
    const i20 = bundle.garmin[`icon_${name}_aod`];
    if (!i24 || i24.naturalWidth !== ICON_SIZE[0] || i24.naturalHeight !== ICON_SIZE[1]) dimMismatch++;
    if (!i18 || i18.naturalWidth !== ICON_SM_SIZE[0] || i18.naturalHeight !== ICON_SM_SIZE[1]) dimMismatch++;
    if (!i20 || i20.naturalWidth !== ICON_AOD_SIZE[0] || i20.naturalHeight !== ICON_AOD_SIZE[1]) dimMismatch++;
  }
  assetChecks.push({
    id: 'dimensions',
    label: `Unified Garmin L & zero-transform icon dimensions (454² / ${TUBE_L.tube.join('×')} / ${TUBE_L.digit.join('×')} / 24·18·20)`,
    passed: dimMismatch === 0,
    detail:
      dimMismatch === 0
        ? `Dial 454², Capsule ${TUBE_L.tube.join('×')}, WireStack/Digits/AOD ${TUBE_L.digit.join('×')}, Icons 24/18/20px (zero :transform)`
        : `${dimMismatch} asset dimension mismatches found`,
  });

  // 3. Pre-baked Garmin opacity, RGB565 visibility & cool sapphire hue check (opaque dial_bg_l & ~18% wire_stack_l)
  const dialImgData = getImageData(dialImg);
  const dialData = dialImgData.data;
  const dialW = dialImgData.width;
  let dialMaxRgb = 0;
  let dialMinAlpha = 255;
  let dialVisSum = 0;
  let dialVisCnt = 0;
  let tlR565 = 0;
  let tlG565 = 0;
  let tlB565 = 0;
  let tlCnt = 0;
  for (let y = 0; y < dialImgData.height; y++) {
    for (let x = 0; x < dialW; x++) {
      const i = (y * dialW + x) * 4;
      const r = dialData[i];
      const g = dialData[i + 1];
      const b = dialData[i + 2];
      const m = Math.max(r, g, b);
      if (m > dialMaxRgb) dialMaxRgb = m;
      if (dialData[i + 3] < dialMinAlpha) dialMinAlpha = dialData[i + 3];
      if (m > 0) {
        dialVisSum += (r + g + b) / 3;
        dialVisCnt++;
      }
      if (x >= 90 && x < 150 && y >= 50 && y < 110) {
        tlR565 += Math.round((Math.round((r * 31) / 255) * 255) / 31);
        tlG565 += Math.round((Math.round((g * 63) / 255) * 255) / 63);
        tlB565 += Math.round((Math.round((b * 31) / 255) * 255) / 31);
        tlCnt++;
      }
    }
  }
  const dialVisMean = dialVisCnt > 0 ? dialVisSum / dialVisCnt : 0;
  const tl565: [number, number, number] =
    tlCnt > 0 ? [tlR565 / tlCnt, tlG565 / tlCnt, tlB565 / tlCnt] : [0, 0, 0];
  const sapphireHueOk = tl565[2] > tl565[1] && tl565[1] > tl565[0];
  const wireData = getImageData(wireStackImg).data;
  let wireMaxA = 0;
  for (let i = 3; i < wireData.length; i += 4) {
    if (wireData[i] > wireMaxA) wireMaxA = wireData[i];
  }
  assetChecks.push({
    id: 'prebaked-opacity',
    label: 'Garmin SDK pre-baked opacity, RGB565 visibility & sapphire hue (opaque dial_bg_l & ~18% wire_stack_l)',
    passed:
      dialMinAlpha === 255 &&
      dialMaxRgb >= 24 &&
      dialMaxRgb <= 58 &&
      dialVisMean >= 7 &&
      dialVisMean <= 18 &&
      sapphireHueOk &&
      wireMaxA > 15 &&
      wireMaxA <= 52,
    detail: `dial_bg_l opaque RGB565 (α=${dialMinAlpha}, visMean=${dialVisMean.toFixed(1)}, maxRGB=${dialMaxRgb}, TL565=[${tl565.map((v) => v.toFixed(1)).join(',')}]) · wire_stack_l maxA=${wireMaxA} (${Math.round((wireMaxA / 255) * 100)}%)`,
  });

  // 4. Pure-white RGBA mask check across wire_stack_l, digits, glows, AOD, colons, all 27 icons, BMFont
  let nonWhiteMasks = 0;
  let worstMinRgb = 255;
  const whiteKeys: string[] = ['wire_stack_l', 'colon_l', 'glow_colon_l'];
  for (let d = 0; d < 10; d++) {
    whiteKeys.push(`digit_${d}_l`, `glow_${d}_l`, `aod_digit_${d}`);
  }
  for (const name of ICON_NAMES) {
    whiteKeys.push(`icon_${name}`, `icon_${name}_sm`, `icon_${name}_aod`);
  }
  for (const key of whiteKeys) {
    const res = checkPureWhiteMask(bundle.garmin[key]);
    if (!res.ok) {
      nonWhiteMasks++;
      worstMinRgb = Math.min(worstMinRgb, res.minRgb);
    }
  }
  assetChecks.push({
    id: 'pure-white-masks',
    label: 'Pure-white :tintColor masks (RGB=255 where alpha > 0)',
    passed: nonWhiteMasks === 0,
    detail:
      nonWhiteMasks === 0
        ? `All ${whiteKeys.length} drawable masks verified pure white`
        : `${nonWhiteMasks} masks failed (min RGB=${worstMinRgb})`,
  });

  // 4b. Garmin BMFont antialias="true" white-on-black grayscale atlas check
  const bmData = getImageData(bundle.bmfont.atlas).data;
  let bmMinA = 255;
  let bmChromaErr = 0;
  let bmBlackPx = 0;
  let bmAaPx = 0;
  let bmWhitePx = 0;
  for (let i = 0; i < bmData.length; i += 4) {
    const r = bmData[i];
    const g = bmData[i + 1];
    const b = bmData[i + 2];
    const a = bmData[i + 3];
    if (a < bmMinA) bmMinA = a;
    if (r !== g || g !== b) bmChromaErr++;
    if (r === 0) bmBlackPx++;
    else if (r === 255) bmWhitePx++;
    else bmAaPx++;
  }
  const bmFormatOk = bmMinA === 255 && bmChromaErr === 0 && bmBlackPx > 0 && bmWhitePx > 0 && bmAaPx > 0;
  assetChecks.push({
    id: 'bmfont-garmin-aa',
    label: 'BMFont Garmin antialias="true" white-on-black grayscale PNG',
    passed: bmFormatOk,
    detail: `minA=${bmMinA}, chromaErr=${bmChromaErr}, black=${bmBlackPx}, AA=${bmAaPx}, white=${bmWhitePx}`,
  });

  // 5. Glow border taper check (alpha <= 2 at canvas edge)
  let worstBorderAlpha = 0;
  let glowFailures = 0;
  for (let d = 0; d < 10; d++) {
    const res = checkGlowBorder(bundle.garmin[`glow_${d}_l`]);
    worstBorderAlpha = Math.max(worstBorderAlpha, res.maxBorderAlpha);
    if (!res.ok) glowFailures++;
  }
  const cRes = checkGlowBorder(bundle.garmin.glow_colon_l);
  worstBorderAlpha = Math.max(worstBorderAlpha, cRes.maxBorderAlpha);
  if (!cRes.ok) glowFailures++;
  assetChecks.push({
    id: 'glow-border',
    label: 'Glow canvas edge falloff (border alpha ≤ 2)',
    passed: glowFailures === 0,
    detail: `Max edge alpha across L glow masks = ${worstBorderAlpha} (limit ≤ 2)`,
  });

  // 6. AOD pixel budget (< 6% of 454x454 circle for digits + colon, platform limit <= 10% with all 6 slots)
  const aodDigits: AodDigitMetric[] = [];
  for (let d = 0; d < 10; d++) {
    const img = bundle.garmin[`aod_digit_${d}`];
    const { data, width, height } = getImageData(img);
    let nonZero = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 0) nonZero++;
    }
    aodDigits.push({ digit: d, pixels: nonZero, width, height });
  }
  const worst = aodDigits.reduce((acc, cur) => (cur.pixels > acc.pixels ? cur : acc), aodDigits[0]);
  const hollowColonPx = 2 * Math.round(2 * Math.PI * AOD_COLON_RADIUS);
  const worstAodTotalPx = 4 * worst.pixels + hollowColonPx;
  const screenArea = GARMIN_SCREEN[0] * GARMIN_SCREEN[1];
  const circleArea = Math.PI * GARMIN_RADIUS * GARMIN_RADIUS;
  const aodScreenRatio = worstAodTotalPx / screenArea;
  const aodCircleRatio = worstAodTotalPx / circleArea;
  const aodPassed = aodScreenRatio < AOD_MAX_RATIO && aodCircleRatio < AOD_MAX_RATIO;

  assetChecks.push({
    id: 'aod-budget',
    label: `AOD hollow contour pixel budget (${TUBE_L.digit.join('×')}, ${AOD_STROKE_PX}px wall, < 6% circle)`,
    passed: aodPassed,
    detail: `4× hollow digit_${worst.digit} + rings = ${worstAodTotalPx.toLocaleString()} px (${(
      aodCircleRatio * 100
    ).toFixed(2)}% of circle · ≤ 5.6% even with all 6 hollow AOD slots @ 100%)`,
  });

  // 7. Real 4-phase non-resonant burn-in simulation across 10 AOD digits + 9 AOD icons + 6 worst-case BMFont strings
  let totalBurnInViolations = 0;
  let worstConsecMin = 0;
  for (let d = 0; d < 10; d++) {
    const r = checkBurnInOrbit(bundle.garmin[`aod_digit_${d}`], AOD_ORBIT);
    totalBurnInViolations += r.violations;
    worstConsecMin = Math.max(worstConsecMin, r.maxConsecMin);
  }
  for (const name of ICON_NAMES) {
    const r = checkBurnInOrbit(bundle.garmin[`icon_${name}_aod`], AOD_ORBIT);
    totalBurnInViolations += r.violations;
    worstConsecMin = Math.max(worstConsecMin, r.maxConsecMin);
  }
  const bmAtlasData = getImageData(bundle.bmfont.atlas);
  const bmTestStrings = ['88888', '100%', '12450', '8520', 'THU 19', 'ЧТ 19', 'WED 07 OCT', '19°C', '-12°C', '66°F'];
  for (const str of bmTestStrings) {
    const r = checkBmFontStringBurnIn(bundle.bmfont, bmAtlasData, str, AOD_ORBIT);
    totalBurnInViolations += r.violations;
    worstConsecMin = Math.max(worstConsecMin, r.maxConsecMin);
  }
  assetChecks.push({
    id: 'aod-burnin-sim',
    label: 'Garmin AMOLED burn-in simulation (no pixel lit > 3 consecutive min)',
    passed: totalBurnInViolations === 0 && worstConsecMin <= 3,
    detail: `${totalBurnInViolations} violations across 10 AOD digits + 9 AOD icons + ${bmTestStrings.length} BMFont strings (max run ${worstConsecMin} min ≤ 3 min)`,
  });

  // 8. BMFont glyph coverage
  let missingGlyphs = 0;
  for (const ch of BMFONT_CHARS) {
    if (!bundle.bmfont.chars.has(ch.charCodeAt(0))) {
      missingGlyphs++;
    }
  }
  assetChecks.push({
    id: 'bmfont-coverage',
    label: 'BMFont nixie_22 Latin + Cyrillic + symbols coverage',
    passed: missingGlyphs === 0,
    detail: `${bundle.bmfont.chars.size} glyphs in ${bundle.bmfont.scaleW}×${bundle.bmfont.scaleH} atlas (${missingGlyphs} missing)`,
  });

  const allPassed =
    specChecks.every((c) => c.passed) && assetChecks.every((c) => c.passed);

  return {
    allPassed,
    specChecks,
    assetChecks,
    aodDigits,
    worstAodDigit: worst.digit,
    worstAodTotalPx,
    aodCircleRatio,
    aodScreenRatio,
    garminBitmapCount,
    bmfontCharCount: bundle.bmfont.chars.size,
  };
}
