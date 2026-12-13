import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AOD_ARC_RADIUS,
  AOD_ORBIT,
  GARMIN_RADIUS,
  LAMP_PRESETS,
  hexToRgb,
  mixRgb,
  validateSpec,
} from './spec';

test('validateSpec passes all canonical geometry & orbit checks', () => {
  const results = validateSpec();
  assert.ok(results.length > 0);
  for (const check of results) {
    assert.equal(check.passed, true, `${check.id}: ${check.detail}`);
  }
});

test('AOD_ORBIT starts at [0, 0] with zero bezel clipping', () => {
  assert.deepEqual(AOD_ORBIT[0], [0, 0]);
  assert.equal(AOD_ORBIT.length, 4);
  for (const [dx, dy] of AOD_ORBIT) {
    const outerArcMax = AOD_ARC_RADIUS + 2 + Math.hypot(dx, dy);
    assert.ok(outerArcMax < GARMIN_RADIUS - 4, `outerArcMax=${outerArcMax}`);
  }
});

test('Amber 30% AOD color matches Garmin mixColor(0xFF5800, 0x000000, 0.70f) = #4D1A00', () => {
  const amber = hexToRgb(LAMP_PRESETS.amber.hex);
  const aod = mixRgb([0, 0, 0], amber, 0.30);
  const garminHex = ((aod[0] << 16) | (aod[1] << 8) | aod[2]) >>> 0;
  assert.equal(garminHex, 0x4d1a00);
});
