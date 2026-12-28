export type LampPresetKey =
  | 'amber'
  | 'crimson'
  | 'emerald'
  | 'cyan'
  | 'violet'
  | 'tungsten'
  | 'flame'
  | 'gold'
  | 'lemon'
  | 'lime'
  | 'mint'
  | 'teal'
  | 'cobalt'
  | 'indigo'
  | 'magenta'
  | 'coral'
  | 'ivory'
  | 'silver';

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

export const SPEC_VERSION = '1.16';

// Authentic physical cathode stack order: front (closest to glass) -> back (deepest)
export const IN18_STACK_FRONT_TO_BACK = [3, 8, 9, 4, 0, 5, 7, 2, 6, 1] as const;

export const INSET_X = 0.201;
export const INSET_Y = 0.112;
export const STROKE_RATIO = 0.050;
export const COLON_DOT_RATIO = 0.045;
export const SIGMA_INNER_RATIO = 0.022;
export const SIGMA_RATIO = 0.050;

export const AOD_STROKE_PX = 1.3;
export const AOD_DEFAULT_BRIGHTNESS = 0.80;

export const ACTIVE_BRIGHTNESS_OPTIONS = [
  { id: 0, label: '60% Soft', factor: 0.60 },
  { id: 1, label: '80% Balanced', factor: 0.80 },
  { id: 2, label: '100% Vivid', factor: 1.00 },
] as const;

export const AOD_BRIGHTNESS_OPTIONS = [
  { id: 0, label: '35% Night', factor: 0.35 },
  { id: 1, label: '55% Subtle', factor: 0.55 },
  { id: 2, label: '80% Balanced', factor: 0.80 },
  { id: 3, label: '100% High', factor: 1.00 },
] as const;

export const IDLE_DIM_OPTIONS = [
  { id: 0, label: 'Off', seconds: 0 },
  { id: 1, label: '5s Fade', seconds: 5 },
  { id: 2, label: '8s Fade', seconds: 8 },
] as const;

export interface ClockSizePreset {
  readonly id: number;
  readonly label: string;
  readonly shortLabel: string;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly shiftY: number;
  readonly pairGap: number;
  readonly colonGap: number;
}

export const CLOCK_SIZE_OPTIONS: ReadonlyArray<ClockSizePreset> = [
  { id: 0, label: '100% Standard', shortLabel: '100%', scaleX: 1.0, scaleY: 1.0, shiftY: 0, pairGap: 17, colonGap: 32 },
  { id: 1, label: '115×110% Large', shortLabel: '115×110', scaleX: 1.15, scaleY: 1.1, shiftY: 6, pairGap: 6, colonGap: 20 },
  { id: 2, label: '120×115% Max', shortLabel: 'Max', scaleX: 1.2, scaleY: 1.15, shiftY: 7, pairGap: 3, colonGap: 16 },
] as const;

export interface DigitWidthPreset {
  readonly id: number;
  readonly label: string;
  readonly shortLabel: string;
  readonly widthScale: number;
}

export const DIGIT_WIDTH_OPTIONS: ReadonlyArray<DigitWidthPreset> = [
  { id: 0, label: '100% Classic', shortLabel: '100%', widthScale: 1.0 },
  { id: 1, label: '108% Subtle', shortLabel: '108%', widthScale: 1.08 },
  { id: 2, label: '116% Wide', shortLabel: '116%', widthScale: 1.16 },
] as const;

export const DEFAULT_CLOCK_SIZE = 1;
export const DEFAULT_DIGIT_WIDTH = 0;

export type TimeFormatMode = 'system' | '12h' | '24h';

export const TIME_FORMAT_OPTIONS: ReadonlyArray<{ id: TimeFormatMode; label: string }> = [
  { id: 'system', label: 'System' },
  { id: '12h', label: '12-Hour' },
  { id: '24h', label: '24-Hour' },
] as const;

export type DateFormatMode =
  | 'system'
  | 'dow_day'
  | 'day_mon'
  | 'mon_day'
  | 'dow_day_mon'
  | 'dow_mon_day';

export const DATE_FORMAT_OPTIONS: ReadonlyArray<{ id: DateFormatMode; label: string }> = [
  { id: 'system', label: 'System (Weekday)' },
  { id: 'dow_day', label: 'THU 19' },
  { id: 'day_mon', label: '19 DEC' },
  { id: 'mon_day', label: 'DEC 19' },
  { id: 'dow_day_mon', label: 'THU 19 DEC' },
  { id: 'dow_mon_day', label: 'THU DEC 19' },
] as const;

export function resolveSystemDateOrder(locale: string, is24Hour: boolean): 'day_mon' | 'mon_day' {
  const norm = locale.trim().toLowerCase();
  if (/^(ja|zh|ko|hu)\b/.test(norm)) {
    return 'mon_day';
  }
  if (/^en\b/.test(norm) && !is24Hour) {
    return 'mon_day';
  }
  return 'day_mon';
}

export function formatDisplayDate(
  date: Date,
  mode: DateFormatMode,
  locale = 'en-GB',
  is24Hour = true
): string {
  const order = resolveSystemDateOrder(locale, is24Hour);
  const effective: Exclude<DateFormatMode, 'system'> =
    mode === 'system' ? (order === 'mon_day' ? 'dow_mon_day' : 'dow_day_mon') : mode;
  const day = String(date.getDate());
  const formatShort = (part: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, part)
      .format(date)
      .replace(/\.$/, '')
      .slice(0, 3)
      .toUpperCase();

  if (effective === 'dow_day') {
    return `${formatShort({ weekday: 'short' })} ${day}`;
  }
  const mon = formatShort({ month: 'short' });
  if (effective === 'day_mon') return `${day} ${mon}`;
  if (effective === 'mon_day') return `${mon} ${day}`;
  const dow = formatShort({ weekday: 'short' });
  return effective === 'dow_day_mon' ? `${dow} ${day} ${mon}` : `${dow} ${mon} ${day}`;
}

// Single canonical Garmin tier: L (88x170 recessed window) shared 1:1 by Active, Wire Stack & AOD
export const TUBE_L: TubeGeometry = {
  tube: [88, 170],
  digit: [72, 130],
  colon: [18, 130],
  window: [8, 20],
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

export const TOP_CLEARANCE_Y = 34;
export const RING_RADIUS = 23;
export const RING_TOP_Y = 58;
export const RING_TOP_VAL_Y = 96;
export const RING_BOT_Y = 396;
export const RING_BOT_VAL_Y = 358;
export const AOD_RING_INNER_R = 21;
export const AOD_RING_OUTER_R = 25;

export const GARMIN_EXPECTED_BITMAPS = 64;

export const AOD_COLON_RADIUS = 3;
export const AOD_COLON_YS: [number, number] = [204, 241];
export const AOD_ORBIT: readonly [number, number][] = [
  [0, 0],
  [5, 7],
  [-2, -8],
  [-8, 3],
];
export const AOD_ARC_RADIUS = 212;
export const AOD_MAX_RATIO = 0.06;

export const DATE_LINE_Y = 128;
export const HEADER_DATE_LEFT_X = 146;
export const HEADER_WEATHER_RIGHT_X = 308;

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

export const FONT_FILE = 'Exo2-Medium.ttf';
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
  tungsten: { label: 'Warm White', hex: '#FFF2D6' },
  flame: { label: 'Flame Orange', hex: '#FF7A1A' },
  gold: { label: 'Gold', hex: '#FFB800' },
  lemon: { label: 'Solar Yellow', hex: '#FFE838' },
  lime: { label: 'Lime', hex: '#9EFF2A' },
  mint: { label: 'Green', hex: '#00E676' },
  teal: { label: 'Teal', hex: '#00D4B8' },
  cobalt: { label: 'Cobalt Blue', hex: '#2979FF' },
  indigo: { label: 'Indigo', hex: '#6C63FF' },
  magenta: { label: 'Magenta', hex: '#FF2E93' },
  coral: { label: 'Coral', hex: '#FF5E6C' },
  ivory: { label: 'Ivory', hex: '#FFE6C7' },
  silver: { label: 'Ice', hex: '#D8E4F0' },
};

export interface WidgetMetricOption {
  id: IconName;
  widgetNumber: number;
  label: string;
  defaultValue: string;
  defaultProgress: number;
  arcCompatible: boolean;
}

export const WIDGET_METRICS: WidgetMetricOption[] = [
  { id: 'steps', widgetNumber: 1, label: 'Steps', defaultValue: '6420', defaultProgress: 0.72, arcCompatible: true },
  { id: 'date', widgetNumber: 2, label: 'Date', defaultValue: 'SAT 19 DEC', defaultProgress: 0.50, arcCompatible: false },
  { id: 'temp', widgetNumber: 3, label: 'Temperature', defaultValue: '19°C', defaultProgress: 0.50, arcCompatible: false },
  { id: 'body_battery', widgetNumber: 4, label: 'Body Battery', defaultValue: '80', defaultProgress: 0.80, arcCompatible: true },
  { id: 'battery', widgetNumber: 5, label: 'Battery', defaultValue: '85%', defaultProgress: 0.85, arcCompatible: true },
  { id: 'stress', widgetNumber: 6, label: 'Stress', defaultValue: '32', defaultProgress: 0.32, arcCompatible: true },
  { id: 'floors', widgetNumber: 7, label: 'Floors Climbed', defaultValue: '12', defaultProgress: 0.60, arcCompatible: true },
  { id: 'heart', widgetNumber: 8, label: 'Heart Rate', defaultValue: '68', defaultProgress: 0.55, arcCompatible: false },
  { id: 'active_min', widgetNumber: 9, label: 'Intensity Minutes', defaultValue: '48', defaultProgress: 0.75, arcCompatible: true },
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

  const topEdgeY = RING_TOP_Y - RING_RADIUS;
  const botEdgeY = RING_BOT_Y + RING_RADIUS;
  results.push({
    id: 'top-bezel-clearance',
    label: 'Top Gauge clearance for Garmin pull-down flashlight & lock bar',
    passed: topEdgeY >= TOP_CLEARANCE_Y && topEdgeY + botEdgeY === GARMIN_SCREEN[1],
    detail: `Top gauge starts at y=${topEdgeY}px (≥ ${TOP_CLEARANCE_Y}px drawer zone), symmetric bottom=${botEdgeY}px`,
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
  const maxArcR = AOD_ARC_RADIUS + 2 + maxOrbitR;
  const maxTickR = AOD_ARC_RADIUS + 4 + maxOrbitR;
  results.push({
    id: 'aod-burnin-shift',
    label: 'Zero-jump [0,0]-anchored 4-phase AOD burn-in orbit & bezel clearance',
    passed:
      startsAtOrigin &&
      minJump > AOD_STROKE_PX * 3 &&
      maxArcR < GARMIN_RADIUS - 4 &&
      maxTickR < GARMIN_RADIUS,
    detail: `Phase 0=(0,0), min jump ${minJump.toFixed(1)} px (> 3× ${AOD_STROKE_PX}px wall), rim r=${maxArcR.toFixed(1)}, tick r=${maxTickR.toFixed(1)} < ${GARMIN_RADIUS}`,
  });

  return results;
}
