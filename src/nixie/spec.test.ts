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

test('Garmin resources, metadata, and Monkey C constants stay in 1:1 parity with web preview', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const crypto = await import('node:crypto');
  const spec = await import('./spec');

  // 1. Metadata & HTML spec version sync
  const metadata = JSON.parse(fs.readFileSync('metadata.json', 'utf8'));
  const html = fs.readFileSync('index.html', 'utf8');
  assert.ok(metadata.description.includes(`Spec v${spec.SPEC_VERSION}`));
  assert.ok(html.includes(`Spec v${spec.SPEC_VERSION}`));

  // 2. All 64 drawables byte-synced between garmin/ and public/
  const gDir = 'garmin/resources/drawables';
  const pDir = 'public/nixie/garmin/drawables';
  const gPngs = fs.readdirSync(gDir).filter((f) => f.endsWith('.png')).sort();
  const pPngs = fs.readdirSync(pDir).filter((f) => f.endsWith('.png')).sort();
  assert.equal(gPngs.length, spec.GARMIN_EXPECTED_BITMAPS);
  assert.deepEqual(gPngs, pPngs);
  for (const f of gPngs) {
    const h1 = crypto.createHash('sha256').update(fs.readFileSync(path.join(gDir, f))).digest('hex');
    const h2 = crypto.createHash('sha256').update(fs.readFileSync(path.join(pDir, f))).digest('hex');
    assert.equal(h1, h2, `Drawable mismatch: ${f}`);
  }

  // 3. XML settings/properties/strings parity
  const propsXml = fs.readFileSync('garmin/resources/settings/properties.xml', 'utf8');
  const settingsXml = fs.readFileSync('garmin/resources/settings/settings.xml', 'utf8');
  const strEn = fs.readFileSync('garmin/resources/strings/strings.xml', 'utf8');
  const strUkr = fs.readFileSync('garmin/resources-ukr/strings/strings.xml', 'utf8');
  const propIds = [...propsXml.matchAll(/<property id="([^"]+)"/g)].map((m) => m[1]);
  const settingKeys = [...settingsXml.matchAll(/propertyKey="@Properties\.([^"]+)"/g)].map((m) => m[1]);
  for (const k of settingKeys) {
    assert.ok(propIds.includes(k), `Setting references missing property: ${k}`);
  }
  const enIds = [...strEn.matchAll(/<string id="([^"]+)"/g)].map((m) => m[1]).sort();
  const ukrIds = [...strUkr.matchAll(/<string id="([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(enIds, ukrIds);
  for (const [, ref] of settingsXml.matchAll(/@Strings\.([A-Za-z0-9_]+)/g)) {
    assert.ok(enIds.includes(ref), `Missing string ID: ${ref}`);
  }

  // 4. Constants parity across HeaderRenderer, WidgetRenderer, NixieSettings, NixieCompositor
  const hdrMc = fs.readFileSync('garmin/source/HeaderRenderer.mc', 'utf8');
  const wgtMc = fs.readFileSync('garmin/source/WidgetRenderer.mc', 'utf8');
  const setMc = fs.readFileSync('garmin/source/NixieSettings.mc', 'utf8');
  const cmpMc = fs.readFileSync('garmin/source/NixieCompositor.mc', 'utf8');

  assert.equal(Number(hdrMc.match(/LINE_Y\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.DATE_LINE_Y);
  assert.equal(Number(hdrMc.match(/LEFT_X\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.HEADER_DATE_LEFT_X);
  assert.equal(Number(hdrMc.match(/RIGHT_X\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.HEADER_WEATHER_RIGHT_X);
  assert.equal(Number(wgtMc.match(/RING1_Y\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.RING_TOP_Y);
  assert.equal(Number(wgtMc.match(/VAL1_Y\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.RING_TOP_VAL_Y);
  assert.equal(Number(wgtMc.match(/RING2_Y\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.RING_BOT_Y);
  assert.equal(Number(wgtMc.match(/VAL2_Y\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.RING_BOT_VAL_Y);
  assert.equal(Number(wgtMc.match(/ARC_R\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.AOD_ARC_RADIUS);
  assert.equal(Number(wgtMc.match(/SIDE_LEFT_X\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.SIDE_SLOT_LEFT_X);
  assert.equal(Number(wgtMc.match(/SIDE_RIGHT_X\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.SIDE_SLOT_RIGHT_X);
  assert.equal(Number(wgtMc.match(/SIDE_VAL_Y\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.SIDE_SLOT_VALUE_Y);
  assert.equal(Number(wgtMc.match(/SIDE_ICON_Y\s+as\s+Number\s*=\s*(\d+)/)?.[1]), spec.SIDE_SLOT_ICON_Y);

  const parseArr = (name: string) =>
    (setMc.match(new RegExp(`${name}[^=]*=\\s*\\[([^\\]]+)\\]`))?.[1] ?? '')
      .split(',')
      .map((s) => Number(s.trim().replace(/f$/i, '')));
  assert.deepEqual(parseArr('CLOCK_SCALE_X'), spec.CLOCK_SIZE_OPTIONS.map((p) => p.scaleX));
  assert.deepEqual(parseArr('CLOCK_SCALE_Y'), spec.CLOCK_SIZE_OPTIONS.map((p) => p.scaleY));
  assert.deepEqual(parseArr('CLOCK_SHIFT_Y'), spec.CLOCK_SIZE_OPTIONS.map((p) => p.shiftY));
  assert.deepEqual(parseArr('CLOCK_PAIR_GAPS'), spec.CLOCK_SIZE_OPTIONS.map((p) => p.pairGap));
  assert.deepEqual(parseArr('CLOCK_COLON_GAPS'), spec.CLOCK_SIZE_OPTIONS.map((p) => p.colonGap));
  assert.deepEqual(parseArr('DIGIT_WIDTH_SCALES'), spec.DIGIT_WIDTH_OPTIONS.map((p) => p.widthScale));
  assert.equal(Number(propsXml.match(/id="clockSize"[^>]*>(\d+)</)?.[1]), spec.DEFAULT_CLOCK_SIZE);
  assert.equal(Number(propsXml.match(/id="digitWidth"[^>]*>(\d+)</)?.[1]), spec.DEFAULT_DIGIT_WIDTH);
  assert.equal(Number(propsXml.match(/id="widgetDefaultsVersion"[^>]*>(\d+)</)?.[1]), 6);

  // 5. BufferedBitmap bounds contain Max + W116%
  const bufX = Number(cmpMc.match(/BUF_X\s+as\s+Number\s*=\s*(\d+)/)?.[1]);
  const bufY = Number(cmpMc.match(/BUF_Y\s+as\s+Number\s*=\s*(\d+)/)?.[1]);
  const bufW = Number(cmpMc.match(/BUF_W\s+as\s+Number\s*=\s*(\d+)/)?.[1]);
  const bufH = Number(cmpMc.match(/BUF_H\s+as\s+Number\s*=\s*(\d+)/)?.[1]);
  const maxS = spec.CLOCK_SIZE_OPTIONS[2];
  const maxW = spec.DIGIT_WIDTH_OPTIONS[2].widthScale;
  const tw = 74 * maxS.scaleX;
  const t0 = 227 - maxS.colonGap / 2 - tw / 2 - maxS.pairGap - tw;
  const t3 = 227 + maxS.colonGap / 2 + tw / 2 + maxS.pairGap + tw;
  assert.ok(t0 - 43.5 * maxS.scaleX >= bufX);
  assert.ok(t0 + 0.5 * maxS.scaleX - 36 * maxS.scaleX * maxW >= bufX);
  assert.ok(t3 + 44.5 * maxS.scaleX <= bufX + bufW);
  assert.ok(t3 + 0.5 * maxS.scaleX + 36 * maxS.scaleX * maxW <= bufX + bufW);
  assert.ok(227 + maxS.shiftY - 85 * maxS.scaleY >= bufY);
  assert.ok(227 + maxS.shiftY + 85 * maxS.scaleY <= bufY + bufH);
});
