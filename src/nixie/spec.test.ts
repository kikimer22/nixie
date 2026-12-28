import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_BRIGHTNESS_OPTIONS,
  AOD_ARC_RADIUS,
  AOD_BRIGHTNESS_OPTIONS,
  AOD_DEFAULT_BRIGHTNESS,
  AOD_ORBIT,
  DATE_FORMAT_OPTIONS,
  GARMIN_RADIUS,
  GARMIN_SCREEN,
  IDLE_DIM_OPTIONS,
  LAMP_PRESETS,
  RING_BOT_Y,
  RING_RADIUS,
  RING_TOP_Y,
  TOP_CLEARANCE_Y,
  WIDGET_METRICS,
  formatDisplayDate,
  hexToRgb,
  mixRgb,
  resolveSystemDateOrder,
  validateSpec,
} from './spec';

test('validateSpec passes all canonical geometry & orbit checks', () => {
  const results = validateSpec();
  assert.ok(results.length > 0);
  for (const check of results) {
    assert.equal(check.passed, true, `${check.id}: ${check.detail}`);
  }
});

test('Top Gauge leaves >= 34px clearance for Garmin flashlight & lock pull-down drawer', () => {
  const topGaugeEdge = RING_TOP_Y - RING_RADIUS;
  const botGaugeEdge = RING_BOT_Y + RING_RADIUS;
  assert.ok(topGaugeEdge >= TOP_CLEARANCE_Y, `topGaugeEdge=${topGaugeEdge}`);
  assert.equal(topGaugeEdge + botGaugeEdge, GARMIN_SCREEN[1]);
});

test('AOD_ORBIT starts at [0, 0] with zero bezel clipping', () => {
  assert.deepEqual(AOD_ORBIT[0], [0, 0]);
  assert.equal(AOD_ORBIT.length, 4);
  for (const [dx, dy] of AOD_ORBIT) {
    const outerArcMax = AOD_ARC_RADIUS + 2 + Math.hypot(dx, dy);
    const outerTickMax = AOD_ARC_RADIUS + 4 + Math.hypot(dx, dy);
    assert.ok(outerArcMax < GARMIN_RADIUS - 4, `outerArcMax=${outerArcMax}`);
    assert.ok(outerTickMax < GARMIN_RADIUS, `outerTickMax=${outerTickMax}`);
  }
});

test('Amber 80% AOD color matches Garmin mixColor(0xFF5800, 0x000000, 0.20f) = #CC4600', () => {
  const amber = hexToRgb(LAMP_PRESETS.amber.hex);
  const aod = mixRgb([0, 0, 0], amber, AOD_DEFAULT_BRIGHTNESS);
  const garminHex = ((aod[0] << 16) | (aod[1] << 8) | aod[2]) >>> 0;
  assert.equal(garminHex, 0xcc4600);
});

test('System date order matches Garmin language and 12h/24h conventions with weekday', () => {
  assert.equal(DATE_FORMAT_OPTIONS[0].id, 'system');
  assert.equal(DATE_FORMAT_OPTIONS.length, 6);
  assert.equal(resolveSystemDateOrder('en-US', false), 'mon_day');
  assert.equal(resolveSystemDateOrder('en-GB', true), 'day_mon');
  assert.equal(resolveSystemDateOrder('uk-UA', true), 'day_mon');
  assert.equal(resolveSystemDateOrder('ja-JP', true), 'mon_day');
  assert.equal(resolveSystemDateOrder('hu-HU', true), 'mon_day');

  const d = new Date(2026, 11, 19); // Sat Dec 19, 2026
  assert.equal(formatDisplayDate(d, 'day_mon', 'en-GB', true), '19 DEC');
  assert.equal(formatDisplayDate(d, 'mon_day', 'en-US', false), 'DEC 19');
  assert.equal(formatDisplayDate(d, 'system', 'en-US', false), 'SAT DEC 19');
  assert.equal(formatDisplayDate(d, 'system', 'en-GB', true), 'SAT 19 DEC');
  assert.equal(formatDisplayDate(d, 'dow_day_mon', 'en-GB', true), 'SAT 19 DEC');
  assert.equal(formatDisplayDate(d, 'dow_mon_day', 'en-US', false), 'SAT DEC 19');
  assert.equal(formatDisplayDate(d, 'dow_day', 'en-US', false), 'SAT 19');
  const dowDe = formatDisplayDate(new Date(2026, 11, 17), 'dow_day', 'de-DE', true);
  assert.ok(dowDe.split(' ')[0].length <= 3, `Expected <=3 char weekday, got ${dowDe}`);
});

test('Clock size and digit width presets fit cleanly without overlapping widgets or anode cage', async () => {
  const { CLOCK_SIZE_OPTIONS, DATE_LINE_Y, DIGIT_WIDTH_OPTIONS } = await import('./spec');
  assert.equal(CLOCK_SIZE_OPTIONS.length, 3);
  assert.equal(DIGIT_WIDTH_OPTIONS.length, 3);
  assert.equal(DATE_LINE_Y, 128);

  const cx = 227;
  const cy = 227;
  const headerInkBot = DATE_LINE_Y + 13;
  const botValInkTop = 351;
  const arcTrackInner = 209.5;
  const shellOpaqueW = 74;
  const shellOpaqueTop = 7;
  const shellOpaqueBot = 165;

  for (const preset of CLOCK_SIZE_OPTIONS) {
    assert.ok(preset.scaleX >= preset.scaleY, `size ${preset.id} should not stretch vertically`);
    assert.ok(preset.scaleX / preset.scaleY <= 1.06, `size ${preset.id} aspect too wide`);
    const gTop = cy + preset.shiftY + (shellOpaqueTop - 85) * preset.scaleY;
    const gBot = cy + preset.shiftY + (shellOpaqueBot - 85) * preset.scaleY;
    const tw = shellOpaqueW * preset.scaleX;
    const gLeft = cx - preset.colonGap / 2 - tw - preset.pairGap - tw;
    assert.ok(gTop > headerInkBot + 2, `size ${preset.id} gTop=${gTop} vs hdr=${headerInkBot}`);
    assert.ok(gBot < botValInkTop - 18, `size ${preset.id} gBot=${gBot}`);
    const cr = 20 * Math.min(preset.scaleX, preset.scaleY);
    const maxDy = Math.max(Math.abs(gTop - cy), Math.abs(gBot - cy));
    const halfW = cx - gLeft;
    const cornerR = Math.hypot(halfW - cr, Math.max(0, maxDy - cr)) + cr;
    assert.ok(cornerR < arcTrackInner, `size ${preset.id} cornerR=${cornerR}`);
    const colonPad = (preset.colonGap - 11 * preset.scaleX) / 2;
    assert.ok(colonPad >= 1.0, `size ${preset.id} colonPad=${colonPad}`);
  }

  for (const wPreset of DIGIT_WIDTH_OPTIONS) {
    assert.ok(wPreset.widthScale <= 1.2, `width ${wPreset.id} over-widened`);
    assert.ok(44 * wPreset.widthScale <= 58.6, `width ${wPreset.id} exceeds anode cage`);
  }
});

test('Palette, native metrics, and power dimming steps match Garmin settings', () => {
  assert.equal(Object.keys(LAMP_PRESETS).length, 18);
  assert.equal(ACTIVE_BRIGHTNESS_OPTIONS.length, 3);
  assert.equal(AOD_BRIGHTNESS_OPTIONS.length, 4);
  assert.equal(IDLE_DIM_OPTIONS.length, 3);
  assert.deepEqual(
    WIDGET_METRICS.slice(0, 6).map((m) => m.id),
    ['steps', 'date', 'temp', 'body_battery', 'battery', 'stress']
  );
  assert.deepEqual(
    WIDGET_METRICS.filter((m) => m.arcCompatible).map((m) => m.id),
    ['steps', 'body_battery', 'battery', 'stress', 'floors', 'active_min']
  );
  assert.deepEqual(
    WIDGET_METRICS.map((m) => m.label),
    [
      'Steps',
      'Date',
      'Temperature',
      'Body Battery',
      'Battery',
      'Stress',
      'Floors Climbed',
      'Heart Rate',
      'Intensity Minutes',
    ]
  );
});
