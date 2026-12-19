import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.WatchUi;

class WidgetRenderer {
    private static const CENTER_X as Number = 227;
    private static const CENTER_Y as Number = 227;

    // 35px top breathing room (y=35..81) clears Garmin pull-down control bar / lock & flashlight icons
    private static const RING_R as Number = 23;
    private static const RING1_Y as Number = 58;
    private static const VAL1_Y as Number = 96;
    private static const RING2_Y as Number = 396;
    private static const VAL2_Y as Number = 358;

    private static const ARC_R as Number = 212;
    private static const SIDE_LEFT_X as Number = 148;
    private static const SIDE_RIGHT_X as Number = 306;
    private static const SIDE_VAL_Y as Number = 384;
    private static const SIDE_ICON_Y as Number = 407;

    private static const ICON_ACTIVE_SIZE as Number = 24;
    private static const ICON_AOD_SIZE as Number = 20;
    private static const DEG_TO_RAD as Float = 0.0174532925f;
    private static const COS_60 as Float = 0.5f;
    private static const SIN_60 as Float = 0.8660254f;

    private static const ACTIVE_ICON_IDS as Array<ResourceId?> = [
        null,
        Rez.Drawables.icon_steps,
        Rez.Drawables.icon_battery,
        Rez.Drawables.icon_body_battery,
        Rez.Drawables.icon_floors,
        Rez.Drawables.icon_active_min,
        Rez.Drawables.icon_stress,
        Rez.Drawables.icon_heart,
        Rez.Drawables.icon_temp,
        Rez.Drawables.icon_date
    ];

    private static const AOD_ICON_IDS as Array<ResourceId?> = [
        null,
        Rez.Drawables.icon_steps_aod,
        Rez.Drawables.icon_battery_aod,
        Rez.Drawables.icon_body_battery_aod,
        Rez.Drawables.icon_floors_aod,
        Rez.Drawables.icon_active_min_aod,
        Rez.Drawables.icon_stress_aod,
        Rez.Drawables.icon_heart_aod,
        Rez.Drawables.icon_temp_aod,
        Rez.Drawables.icon_date_aod
    ];

    private var _activeIcons as Dictionary<Number, BitmapReference>;
    private var _aodIcons as Dictionary<Number, BitmapReference>;
    private var _tickVecX as Array<Float>;
    private var _tickVecY as Array<Float>;
    private var _fadeTintOpts as { :tintColor as Graphics.ColorType };
    private var _lastTrigDeg as Float = -999.0f;
    private var _lastCos as Float = 1.0f;
    private var _lastSin as Float = 0.0f;

    public function initialize() {
        _activeIcons = {} as Dictionary<Number, BitmapReference>;
        _aodIcons = {} as Dictionary<Number, BitmapReference>;
        _tickVecX = [-COS_60, -1.0f, -COS_60, COS_60, 1.0f, COS_60];
        _tickVecY = [-SIN_60, 0.0f, SIN_60, -SIN_60, 0.0f, SIN_60];
        _fadeTintOpts = { :tintColor => 0xFF5800 };
    }

    public function releaseAllResources() as Void {
        _activeIcons = {} as Dictionary<Number, BitmapReference>;
        _aodIcons = {} as Dictionary<Number, BitmapReference>;
    }

    public function draw(
        dc as Dc,
        font as FontResource,
        settings as NixieSettings,
        data as DataService,
        isSleeping as Boolean,
        dx as Number,
        dy as Number,
        fadeRatio as Float
    ) as Void {
        dc.setAntiAlias(!isSleeping);

        var s1 = settings.getSlot(1, isSleeping);
        if (s1 > NixieSettings.METRIC_OFF) {
            drawRingSlot(dc, font, s1, CENTER_X + dx, RING1_Y + dy, VAL1_Y + dy, settings, data, isSleeping, fadeRatio);
        }

        var s2 = settings.getSlot(2, isSleeping);
        if (s2 > NixieSettings.METRIC_OFF) {
            drawRingSlot(dc, font, s2, CENTER_X + dx, RING2_Y + dy, VAL2_Y + dy, settings, data, isSleeping, fadeRatio);
        }

        var s3 = settings.getSlot(3, isSleeping);
        if (s3 > NixieSettings.METRIC_OFF && NixieSettings.hasProgress(s3)) {
            drawArcSlot(dc, font, s3, true, settings, data, isSleeping, dx, dy, fadeRatio);
        }

        var s4 = settings.getSlot(4, isSleeping);
        if (s4 > NixieSettings.METRIC_OFF && NixieSettings.hasProgress(s4)) {
            drawArcSlot(dc, font, s4, false, settings, data, isSleeping, dx, dy, fadeRatio);
        }

        dc.setPenWidth(1);
    }

    public function hitTest(x as Number, y as Number, settings as NixieSettings) as Number {
        // Leave y=0..33 free for Garmin top pull-down status / flashlight / control shade
        if (settings.slot1 > NixieSettings.METRIC_OFF) {
            if (y >= 34 && y <= 106 && absInt(x - CENTER_X) <= 34) {
                return settings.slot1;
            }
        }
        if (settings.slot2 > NixieSettings.METRIC_OFF) {
            if (y >= 346 && y <= 424 && absInt(x - CENTER_X) <= 34) {
                return settings.slot2;
            }
        }
        if (settings.slot3 > NixieSettings.METRIC_OFF) {
            if (absInt(x - SIDE_LEFT_X) <= 36 && absInt(y - 396) <= 36) {
                return settings.slot3;
            }
        }
        if (settings.slot4 > NixieSettings.METRIC_OFF) {
            if (absInt(x - SIDE_RIGHT_X) <= 36 && absInt(y - 396) <= 36) {
                return settings.slot4;
            }
        }
        return NixieSettings.METRIC_OFF;
    }

    private function drawRingSlot(
        dc as Dc,
        font as FontResource,
        metric as Number,
        cx as Number,
        cy as Number,
        valY as Number,
        settings as NixieSettings,
        data as DataService,
        isSleeping as Boolean,
        fadeRatio as Float
    ) as Void {
        var snap = data.getMetricData(metric, settings);
        var mainColor = isSleeping ? settings.aodColorHex : settings.widgetAccentHex;
        var tintOpts = isSleeping ? settings.aodTintOpts : settings.widgetIconTintOpts;
        var aodArgb = settings.aodColorOpaqueArgb;
        if (isSleeping && fadeRatio < 0.99f) {
            mainColor = NixieSettings.mixColor(0x000000, settings.aodColorHex, fadeRatio);
            _fadeTintOpts[:tintColor] = mainColor;
            tintOpts = _fadeTintOpts;
            aodArgb = NixieSettings.makeAlphaColor(mainColor, 255);
        }

        if (snap.hasProgress) {
            if (!isSleeping) {
                dc.setPenWidth(4);
                dc.setStroke(settings.widgetTrackOpaqueArgb);
                dc.setColor(settings.widgetTrackHex, Graphics.COLOR_TRANSPARENT);
                dc.drawCircle(cx, cy, RING_R);
            }

            if (snap.progress > 0.01f) {
                var fullCircle = (snap.progress >= 0.995f);
                var endDegFloat = 90.0f - (snap.progress * 360.0f);
                while (endDegFloat < 0.0f) {
                    endDegFloat += 360.0f;
                }
                var endDeg = (endDegFloat + 0.5f).toNumber() % 360;

                if (fullCircle || endDeg != 90) {
                    if (!isSleeping) {
                        dc.setPenWidth(9);
                        dc.setStroke(settings.widgetHaloArgb);
                        if (fullCircle) {
                            dc.drawCircle(cx, cy, RING_R);
                        } else {
                            dc.drawArc(cx, cy, RING_R, Graphics.ARC_CLOCKWISE, 90, endDeg);
                        }
                        dc.setStroke(settings.widgetAccentOpaqueArgb);
                        dc.setColor(mainColor, Graphics.COLOR_TRANSPARENT);
                        dc.setPenWidth(4);
                        if (fullCircle) {
                            dc.drawCircle(cx, cy, RING_R);
                        } else {
                            dc.drawArc(cx, cy, RING_R, Graphics.ARC_CLOCKWISE, 90, endDeg);
                            dc.setFill(settings.widgetAccentOpaqueArgb);
                            drawCap(dc, cx, cy, RING_R.toFloat(), 90.0f, 2);
                            drawCap(dc, cx, cy, RING_R.toFloat(), endDeg.toFloat(), 2);
                        }
                    } else {
                        dc.setStroke(aodArgb);
                        dc.setColor(mainColor, Graphics.COLOR_TRANSPARENT);
                        dc.setPenWidth(1);
                        if (fullCircle) {
                            dc.drawCircle(cx, cy, RING_R - 2);
                            dc.drawCircle(cx, cy, RING_R + 2);
                        } else {
                            dc.drawArc(cx, cy, RING_R - 2, Graphics.ARC_CLOCKWISE, 90, endDeg);
                            dc.drawArc(cx, cy, RING_R + 2, Graphics.ARC_CLOCKWISE, 90, endDeg);
                            drawRadialCap(dc, cx, cy, (RING_R - 2).toFloat(), (RING_R + 2).toFloat(), 90.0f);
                            drawRadialCap(dc, cx, cy, (RING_R - 2).toFloat(), (RING_R + 2).toFloat(), endDeg.toFloat());
                        }
                    }
                }
            }
        }

        var iconRef = loadIcon(metric, isSleeping);
        if (iconRef != null) {
            var sz = isSleeping ? ICON_AOD_SIZE : ICON_ACTIVE_SIZE;
            dc.drawBitmap2(cx - (sz / 2), cy - (sz / 2), iconRef, tintOpts);
        }

        dc.setColor(mainColor, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, valY, font, snap.value, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    private function drawArcSlot(
        dc as Dc,
        font as FontResource,
        metric as Number,
        isLeft as Boolean,
        settings as NixieSettings,
        data as DataService,
        isSleeping as Boolean,
        dx as Number,
        dy as Number,
        fadeRatio as Float
    ) as Void {
        var snap = data.getMetricData(metric, settings);
        var cx = CENTER_X + dx;
        var cy = CENTER_Y + dy;
        var radius = ARC_R;
        var mainColor = isSleeping ? settings.aodColorHex : settings.widgetAccentHex;
        var tintOpts = isSleeping ? settings.aodTintOpts : settings.widgetIconTintOpts;
        var aodArgb = settings.aodColorOpaqueArgb;
        if (isSleeping && fadeRatio < 0.99f) {
            mainColor = NixieSettings.mixColor(0x000000, settings.aodColorHex, fadeRatio);
            _fadeTintOpts[:tintColor] = mainColor;
            tintOpts = _fadeTintOpts;
            aodArgb = NixieSettings.makeAlphaColor(mainColor, 255);
        }

        var startDeg = isLeft ? 240 : 300;
        var fullEndDeg = isLeft ? 120 : 60;
        var dir = isLeft ? Graphics.ARC_CLOCKWISE : Graphics.ARC_COUNTER_CLOCKWISE;

        if (!isSleeping) {
            dc.setPenWidth(5);
            dc.setStroke(settings.widgetTrackOpaqueArgb);
            dc.setColor(settings.widgetTrackHex, Graphics.COLOR_TRANSPARENT);
            dc.drawArc(cx, cy, radius, dir, startDeg, fullEndDeg);
            drawArcTicks(
                dc, cx, cy, 206.5f, 217.5f, isLeft,
                2, settings.widgetTrackHex, settings.widgetTrackOpaqueArgb
            );
        } else {
            drawArcTicks(
                dc, cx, cy, 208.0f, 216.0f, isLeft,
                1, mainColor, aodArgb
            );
        }

        if (snap.progress > 0.01f) {
            var sweep = snap.progress * 120.0f;
            var endDegFloat = isLeft ? (240.0f - sweep) : (300.0f + sweep);
            if (endDegFloat >= 360.0f) {
                endDegFloat -= 360.0f;
            }
            var endDeg = (endDegFloat + 0.5f).toNumber() % 360;

            if (endDeg != startDeg) {
                if (!isSleeping) {
                    dc.setPenWidth(11);
                    dc.setStroke(settings.widgetHaloArgb);
                    dc.drawArc(cx, cy, radius, dir, startDeg, endDeg);

                    dc.setStroke(settings.widgetAccentOpaqueArgb);
                    dc.setColor(mainColor, Graphics.COLOR_TRANSPARENT);
                    dc.setPenWidth(5);
                    dc.drawArc(cx, cy, radius, dir, startDeg, endDeg);
                    dc.setFill(settings.widgetAccentOpaqueArgb);
                    drawCap(dc, cx, cy, radius.toFloat(), startDeg.toFloat(), 2);
                    drawCap(dc, cx, cy, radius.toFloat(), endDeg.toFloat(), 2);
                } else {
                    dc.setStroke(aodArgb);
                    dc.setColor(mainColor, Graphics.COLOR_TRANSPARENT);
                    dc.setPenWidth(1);
                    dc.drawArc(cx, cy, radius - 2, dir, startDeg, endDeg);
                    dc.drawArc(cx, cy, radius + 2, dir, startDeg, endDeg);
                    drawRadialCap(dc, cx, cy, (radius - 2).toFloat(), (radius + 2).toFloat(), startDeg.toFloat());
                    drawRadialCap(dc, cx, cy, (radius - 2).toFloat(), (radius + 2).toFloat(), endDeg.toFloat());
                }
            }
        }

        var slotX = (isLeft ? SIDE_LEFT_X : SIDE_RIGHT_X) + dx;
        var valY = SIDE_VAL_Y + dy;
        var iconY = SIDE_ICON_Y + dy;

        dc.setColor(mainColor, Graphics.COLOR_TRANSPARENT);
        dc.drawText(slotX, valY, font, snap.value, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);

        var iconRef = loadIcon(metric, isSleeping);
        if (iconRef != null) {
            var sz = isSleeping ? ICON_AOD_SIZE : ICON_ACTIVE_SIZE;
            dc.drawBitmap2(slotX - (sz / 2), iconY - (sz / 2), iconRef, tintOpts);
        }
    }

    private function drawArcTicks(
        dc as Dc,
        cx as Number,
        cy as Number,
        rInner as Float,
        rOuter as Float,
        isLeft as Boolean,
        pen as Number,
        color as Number,
        strokeArgb as Number
    ) as Void {
        dc.setPenWidth(pen);
        dc.setStroke(strokeArgb);
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        var startIdx = isLeft ? 0 : 3;
        for (var i = 0; i < 3; i++) {
            var cosA = _tickVecX[startIdx + i];
            var sinA = _tickVecY[startIdx + i];
            var x1 = (cx + (rInner * cosA) + 0.5f).toNumber();
            var y1 = (cy - (rInner * sinA) + 0.5f).toNumber();
            var x2 = (cx + (rOuter * cosA) + 0.5f).toNumber();
            var y2 = (cy - (rOuter * sinA) + 0.5f).toNumber();
            dc.drawLine(x1, y1, x2, y2);
        }
    }

    private function updateTrig(deg as Float) as Void {
        if (deg == _lastTrigDeg) {
            return;
        }
        _lastTrigDeg = deg;
        if (deg == 90.0f) {
            _lastCos = 0.0f;
            _lastSin = 1.0f;
        } else if (deg == 240.0f) {
            _lastCos = -COS_60;
            _lastSin = -SIN_60;
        } else if (deg == 300.0f) {
            _lastCos = COS_60;
            _lastSin = -SIN_60;
        } else {
            var rad = deg * DEG_TO_RAD;
            _lastCos = Math.cos(rad).toFloat();
            _lastSin = Math.sin(rad).toFloat();
        }
    }

    private function drawCap(dc as Dc, cx as Number, cy as Number, radius as Float, deg as Float, capR as Number) as Void {
        updateTrig(deg);
        var px = (cx + (radius * _lastCos) + 0.5f).toNumber();
        var py = (cy - (radius * _lastSin) + 0.5f).toNumber();
        dc.fillCircle(px, py, capR);
    }

    private function drawRadialCap(
        dc as Dc,
        cx as Number,
        cy as Number,
        rIn as Float,
        rOut as Float,
        deg as Float
    ) as Void {
        updateTrig(deg);
        var x1 = (cx + (rIn * _lastCos) + 0.5f).toNumber();
        var y1 = (cy - (rIn * _lastSin) + 0.5f).toNumber();
        var x2 = (cx + (rOut * _lastCos) + 0.5f).toNumber();
        var y2 = (cy - (rOut * _lastSin) + 0.5f).toNumber();
        dc.drawLine(x1, y1, x2, y2);
    }

    private function loadIcon(metric as Number, isSleeping as Boolean) as BitmapReference? {
        if (metric < 1 || metric > 9) {
            return null;
        }
        if (isSleeping) {
            var cachedAod = _aodIcons[metric];
            if (cachedAod != null) {
                return cachedAod;
            }
            var aodId = AOD_ICON_IDS[metric];
            if (aodId == null) {
                return null;
            }
            var aodBmp = WatchUi.loadResource(aodId) as BitmapReference;
            _aodIcons[metric] = aodBmp;
            return aodBmp;
        }
        var cached = _activeIcons[metric];
        if (cached != null) {
            return cached;
        }
        var resId = ACTIVE_ICON_IDS[metric];
        if (resId == null) {
            return null;
        }
        var bmp = WatchUi.loadResource(resId) as BitmapReference;
        _activeIcons[metric] = bmp;
        return bmp;
    }

    private function absInt(v as Number) as Number {
        return (v < 0) ? -v : v;
    }
}
