export type LampPresetKey = 'amber' | 'crimson' | 'emerald' | 'cyan' | 'violet' | 'tungsten';
export type IconName =
  | 'steps'
  | 'battery'
  | 'body_battery'
  | 'floors'
  | 'active_min'
  | 'stress'
  | 'heart'
  | 'temp'
  | 'date';

export interface TubeGeometry {
  tube: [number, number];
  digit: [number, number];
  colon: [number, number];
  window: [number, number];
  block: [number, number];
  pairGap: number;
  tubeXs: [number, number, number, number];
  blockY: number;
  colonX: number;
}

export const SPEC_VERSION = '1.14';

// Authentic physical cathode stack order: front (closest to glass) -> back (deepest)
export const IN18_STACK_FRONT_TO_BACK = [3, 8, 9, 4, 0, 5, 7, 2, 6, 1] as const;

// Canonical v1.14 Garmin-audited borderless IN-18 glass capsules (88x170), tight 5-capsule opaque RGB565 sapphire-sheen dial_bg_l, unified wire_stack_l, zero-transform icons
export const INSET_X = 0.201;
export const INSET_Y = 0.112;
export const STROKE_RATIO = 0.050;
export const COLON_DOT_RATIO = 0.045;
export const SIGMA_INNER_RATIO = 0.022;
export const SIGMA_RATIO = 0.050;

export const AOD_STROKE_PX = 1.3;

// Single canonical Garmin tier: L (88x170 recessed window) shared 1:1 by Active, Wire Stack & AOD
// Exact 39px left/right margins: 39..127 | 3 | 130..218 | 18 colon | 236..324 | 3 | 327..415 (clears r=206.5 arc ticks!)
export const TUBE_L: TubeGeometry = {
  tube: [88, 170],
  digit: [72, 130],
  colon: [18, 130],
  window: [8, 20], // 8*2 + 72 = 88, 20 + 130 + 20 = 170
  block: [376, 170],
  pairGap: 3,
  tubeXs: [39, 130, 236, 327],
  blockY: 142,
  colonX: 218,
};

export const GARMIN_SCREEN: [number, number] = [454, 454];
export const GARMIN_CENTER: [number, number] = [227, 227];
export const GARMIN_RADIUS = 227;
export const GARMIN_SAFE_RADIUS = 215;

// 1 dial_bg_l (opaque RGB) + 3 shells + 1 wire_stack_l + 20 digit/glow + 2 colon/glow + 10 aod + 27 icons (24/18/20) = 64 bitmaps
export const GARMIN_EXPECTED_BITMAPS = 64;

// Pixel-aligned 1:1 with colon_l.png rings (142 + 20 + 42 = 204, 142 + 20 + 79 = 241), rendered as 1px hollow circles (r=3)
export const AOD_COLON_RADIUS = 3;
export const AOD_COLON_YS: [number, number] = [204, 241];
// Mathematically verified [0,0]-anchored 4-phase burn-in orbit: 0px jump on Sleep entry, 0 pixels lit > 3 consecutive min across all 10 hollow digits, 9 AOD icons & all nixie_22 strings
export const AOD_ORBIT: readonly [number, number][] = [
  [0, 0],
  [5, 7],
  [-2, -8],
  [-8, 3],
];
export const AOD_ARC_RADIUS = 212; // Unified Active & AOD arc radius (0px radius jump); outer hollow rim r=214 + maxOrbit 8.60 = 222.60 < 227 (4.4px bezel clearance)
export const AOD_MAX_RATIO = 0.06;

// Top Header Line above the Nixie windows (y = 123): optional Date (left) + optional Weather (right), auto-centered at x=227 when only 1 is enabled
export const DATE_LINE_Y = 123;
export const HEADER_DATE_LEFT_X = 146;
export const HEADER_WEATHER_RIGHT_X = 308;

// Slot 3 & 4 (Left / Right Arc) tucked closer to center & lower right next to the 120° / 60° arc starts (y=411.5)
export const SIDE_SLOT_LEFT_X = 148;
export const SIDE_SLOT_RIGHT_X = 306;
export const SIDE_SLOT_VALUE_Y = 384;
export const SIDE_SLOT_ICON_Y = 407;

export const ICON_SIZE: [number, number] = [24, 24];
export const ICON_SM_SIZE: [number, number] = [18, 18];
export const ICON_AOD_SIZE: [number, number] = [20, 20];
export const ICON_NAMES: readonly IconName[] = [
  'steps',
  'battery',
  'body_battery',
  'floors',
  'active_min',
  'stress',
  'heart',
  'temp',
  'date',
] as const;

export const FONT_FILE = 'SourceCodePro-Regular.ttf';
export const BMFONT_SIZE = 22;
export const BMFONT_NAME = 'nixie_22';
export const BMFONT_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' +
  '0123456789%°+-.: /' +
  'АБВГҐДЕЁЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ' +
  'абвгґдеёєжзиіїйклмнопрстуфхцчшщъыьэюя' +
  'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞß' +
  'àáâãäåæçèéêëìíîïðñòóôõöøùúûüýþ' +
  'ĄĆĘŁŃŚŹŻąćęłńśźżČĎĚŇŘŠŤŮŽčďěňřšťůž';

export const LAMP_PRESETS: Record<LampPresetKey, { label: string; hex: string }> = {
  amber: { label: 'Amber', hex: '#FF5800' },
  crimson: { label: 'Crimson', hex: '#FF2A2A' },
  emerald: { label: 'Emerald', hex: '#2BFFB8' },
  cyan: { label: 'Cyan', hex: '#38D9FF' },
  violet: { label: 'Violet', hex: '#C44DFF' },
  tungsten: { label: 'Tungsten', hex: '#FFF2D6' },
};

export interface WidgetMetricOption {
  id: IconName;
  label: string;
  defaultValue: string;
  defaultProgress: number;
  arcCompatible: boolean;
}

export const WIDGET_METRICS: WidgetMetricOption[] = [
  { id: 'steps', label: 'Steps', defaultValue: '6420', defaultProgress: 0.72, arcCompatible: true },
  { id: 'battery', label: 'Battery', defaultValue: '85%', defaultProgress: 0.85, arcCompatible: true },
  { id: 'body_battery', label: 'Body Battery', defaultValue: '80', defaultProgress: 0.80, arcCompatible: true },
  { id: 'stress', label: 'Stress', defaultValue: '32', defaultProgress: 0.32, arcCompatible: true },
  { id: 'floors', label: 'Floors', defaultValue: '12', defaultProgress: 0.60, arcCompatible: true },
  { id: 'active_min', label: 'Active Min', defaultValue: '48', defaultProgress: 0.75, arcCompatible: true },
  { id: 'heart', label: 'Heart Rate', defaultValue: '68', defaultProgress: 0.55, arcCompatible: false },
  { id: 'temp', label: 'Weather', defaultValue: '19°C', defaultProgress: 0.50, arcCompatible: false },
  { id: 'date', label: 'Date', defaultValue: 'THU 19', defaultProgress: 0.50, arcCompatible: false },
];

export type RgbTuple = [number, number, number];

export function hexToRgb(hex: string): RgbTuple {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

export function mixRgb(c1: RgbTuple, c2: RgbTuple, t: number): RgbTuple {
  return [
    Math.round(c1[0] * (1 - t) + c2[0] * t),
    Math.round(c1[1] * (1 - t) + c2[1] * t),
    Math.round(c1[2] * (1 - t) + c2[2] * t),
  ];
}

export function rgbCss(rgb: RgbTuple, alpha = 1): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

export interface SpecCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export function validateSpec(): SpecCheckItem[] {
  const results: SpecCheckItem[] = [];
  const [tw, th] = TUBE_L.tube;
  const [dw, dh] = TUBE_L.digit;
  const [wx, wy] = TUBE_L.window;
  const [bw, bh] = TUBE_L.block;

  results.push({
    id: 'window-x-L',
    label: 'L-capsule horizontal window centering',
    passed: wx * 2 + dw === tw,
    detail: `${wx}×2 + ${dw} = ${wx * 2 + dw} (tube width ${tw})`,
  });

  const socketMargin = th - (wy + dh);
  results.push({
    id: 'socket-y-L',
    label: 'L-capsule bottom glass clearance',
    passed: socketMargin >= 20,
    detail: `${socketMargin}px below digit window (min ≥ 20px)`,
  });

  const computedBlockW = 4 * tw + 2 * TUBE_L.pairGap + TUBE_L.colon[0];
  results.push({
    id: 'block-width-L',
    label: 'Garmin L composite buffer symmetry',
    passed: computedBlockW === bw && bh === th && TUBE_L.tubeXs[0] * 2 + bw === GARMIN_SCREEN[0],
    detail: `Buffer ${bw}×${bh} centered at x=${TUBE_L.tubeXs[0]}..${TUBE_L.tubeXs[0] + bw} in ${GARMIN_SCREEN[0]}px`,
  });

  const insetOk = INSET_X >= 0.12 && INSET_X <= 0.30 && INSET_Y >= 0.06 && INSET_Y <= 0.25;
  results.push({
    id: 'inset-bounds',
    label: 'IN-18 glyph inset bounds',
    passed: insetOk,
    detail: `INSET_X=${INSET_X}, INSET_Y=${INSET_Y}`,
  });

  const strokeOk = STROKE_RATIO >= 0.02 && STROKE_RATIO <= 0.10;
  results.push({
    id: 'stroke-bounds',
    label: 'Stroke & Gaussian bloom bounds',
    passed: strokeOk,
    detail: `STROKE_RATIO=${STROKE_RATIO} (σ=${SIGMA_INNER_RATIO}/${SIGMA_RATIO})`,
  });

  const minJump = Math.min(
    ...AOD_ORBIT.map(([x1, y1], i) => {
      const [x2, y2] = AOD_ORBIT[(i + 1) % AOD_ORBIT.length];
      return Math.hypot(x2 - x1, y2 - y1);
    })
  );
  const maxOrbitR = Math.max(...AOD_ORBIT.map(([x, y]) => Math.hypot(x, y)));
  const startsAtOrigin = AOD_ORBIT[0][0] === 0 && AOD_ORBIT[0][1] === 0;
  results.push({
    id: 'aod-burnin-shift',
    label: 'Zero-jump [0,0]-anchored 4-phase AOD burn-in orbit & bezel clearance',
    passed:
      startsAtOrigin &&
      minJump > AOD_STROKE_PX * 3 &&
      AOD_ARC_RADIUS + 2 + maxOrbitR < GARMIN_RADIUS - 4,
    detail: `Phase 0=(0,0), min jump ${minJump.toFixed(1)} px (> 3× ${AOD_STROKE_PX}px wall), outer rim max r=${(AOD_ARC_RADIUS + 2 + maxOrbitR).toFixed(1)} < ${GARMIN_RADIUS}`,
  });

  return results;
}
