import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

class NixieCompositor {
    public static const CANVAS_SIZE as Number = 454;
    public static const BLOCK_X as Number = 39;
    public static const BLOCK_Y as Number = 142;
    public static const BLOCK_W as Number = 376;
    public static const BLOCK_H as Number = 170;

    private static const BUF_X as Number = 19;
    private static const BUF_Y as Number = 130;
    private static const BUF_W as Number = 416;
    private static const BUF_H as Number = 206;

    private static const CANVAS_CENTER as Float = 227.0f;
    private static const BLOCK_HALF_H as Float = 85.0f;
    private static const SHELL_OPAQUE_W as Float = 74.0f;
    private static const SHELL_CENTER_X as Float = 43.5f;
    private static const DIGIT_CENTER_LOCAL_X as Float = 44.0f;
    private static const DIGIT_HALF_W as Float = 36.0f;
    private static const DIGIT_HALF_H as Float = 65.0f;
    private static const COLON_CENTER_X as Float = 8.0f;
    private static const COLON_DOT_CENTER_X as Float = 8.5f;
    private static const WIN_Y as Number = 20;

    private static const AOD_COLON_CX as Number = 227;
    private static const AOD_COLON_Y1 as Number = 204;
    private static const AOD_COLON_Y2 as Number = 241;
    private static const AOD_COLON_R as Number = 3;

    private static const DIGIT_IDS as Array<ResourceId> = [
        Rez.Drawables.digit_0_l,
        Rez.Drawables.digit_1_l,
        Rez.Drawables.digit_2_l,
        Rez.Drawables.digit_3_l,
        Rez.Drawables.digit_4_l,
        Rez.Drawables.digit_5_l,
        Rez.Drawables.digit_6_l,
        Rez.Drawables.digit_7_l,
        Rez.Drawables.digit_8_l,
        Rez.Drawables.digit_9_l
    ];

    private static const GLOW_IDS as Array<ResourceId> = [
        Rez.Drawables.glow_0_l,
        Rez.Drawables.glow_1_l,
        Rez.Drawables.glow_2_l,
        Rez.Drawables.glow_3_l,
        Rez.Drawables.glow_4_l,
        Rez.Drawables.glow_5_l,
        Rez.Drawables.glow_6_l,
        Rez.Drawables.glow_7_l,
        Rez.Drawables.glow_8_l,
        Rez.Drawables.glow_9_l
    ];

    private static const AOD_DIGIT_IDS as Array<ResourceId> = [
        Rez.Drawables.aod_digit_0,
        Rez.Drawables.aod_digit_1,
        Rez.Drawables.aod_digit_2,
        Rez.Drawables.aod_digit_3,
        Rez.Drawables.aod_digit_4,
        Rez.Drawables.aod_digit_5,
        Rez.Drawables.aod_digit_6,
        Rez.Drawables.aod_digit_7,
        Rez.Drawables.aod_digit_8,
        Rez.Drawables.aod_digit_9
    ];

    private var _bufRef as BufferedBitmapReference? = null;
    private var _dialBgRef as BitmapReference? = null;
    private var _shellBackRef as BitmapReference? = null;
    private var _shellFrontRef as BitmapReference? = null;
    private var _wireStackRef as BitmapReference? = null;
    private var _colonShellRef as BitmapReference? = null;
    private var _colonRef as BitmapReference? = null;
    private var _glowColonRef as BitmapReference? = null;
    private var _aodDigitRefs as Array<BitmapReference?>;
    private var _tmpGlows as Array<BitmapReference?>;
    private var _tmpDigits as Array<BitmapReference?>;
    private var _digits as Array<Number>;
    private var _tubeCenters as Array<Float>;
    private var _fadeTintOpts as { :tintColor as Graphics.ColorType };
    private var _shellXform as Graphics.AffineTransform;
    private var _digitXform as Graphics.AffineTransform;
    private var _aodXform as Graphics.AffineTransform;
    private var _shellXformOpts as {
        :transform as Graphics.AffineTransform,
        :filterMode as Graphics.FilterMode
    };
    private var _digitWireOpts as {
        :tintColor as Graphics.ColorType,
        :transform as Graphics.AffineTransform,
        :filterMode as Graphics.FilterMode
    };
    private var _digitGlowOpts as {
        :tintColor as Graphics.ColorType,
        :transform as Graphics.AffineTransform,
        :filterMode as Graphics.FilterMode
    };
    private var _digitCoreOpts as {
        :tintColor as Graphics.ColorType,
        :transform as Graphics.AffineTransform,
        :filterMode as Graphics.FilterMode
    };
    private var _colonGlowXformOpts as {
        :tintColor as Graphics.ColorType,
        :transform as Graphics.AffineTransform,
        :filterMode as Graphics.FilterMode
    };
    private var _colonCoreXformOpts as {
        :tintColor as Graphics.ColorType,
        :transform as Graphics.AffineTransform,
        :filterMode as Graphics.FilterMode
    };
    private var _aodXformOpts as {
        :tintColor as Graphics.ColorType,
        :transform as Graphics.AffineTransform,
        :filterMode as Graphics.FilterMode
    };
    private var _lastStateMask as Number = -1;
    private var _dirty as Boolean = true;

    public function initialize() {
        _aodDigitRefs = new Array<BitmapReference?>[10];
        _tmpGlows = new Array<BitmapReference?>[10];
        _tmpDigits = new Array<BitmapReference?>[10];
        _digits = [0, 0, 0, 0];
        _tubeCenters = [0.0f, 0.0f, 0.0f, 0.0f];
        _fadeTintOpts = { :tintColor => 0xFF5800 };
        _shellXform = new Graphics.AffineTransform();
        _digitXform = new Graphics.AffineTransform();
        _aodXform = new Graphics.AffineTransform();
        _shellXformOpts = {
            :transform => _shellXform,
            :filterMode => Graphics.FILTER_MODE_BILINEAR
        };
        _digitWireOpts = {
            :tintColor => 0x7A543E,
            :transform => _digitXform,
            :filterMode => Graphics.FILTER_MODE_BILINEAR
        };
        _digitGlowOpts = {
            :tintColor => 0xFF5800,
            :transform => _digitXform,
            :filterMode => Graphics.FILTER_MODE_BILINEAR
        };
        _digitCoreOpts = {
            :tintColor => 0xFFB281,
            :transform => _digitXform,
            :filterMode => Graphics.FILTER_MODE_BILINEAR
        };
        _colonGlowXformOpts = {
            :tintColor => 0xFF5800,
            :transform => _shellXform,
            :filterMode => Graphics.FILTER_MODE_BILINEAR
        };
        _colonCoreXformOpts = {
            :tintColor => 0xFFB281,
            :transform => _shellXform,
            :filterMode => Graphics.FILTER_MODE_BILINEAR
        };
        _aodXformOpts = {
            :tintColor => 0xCC4600,
            :transform => _aodXform,
            :filterMode => Graphics.FILTER_MODE_BILINEAR
        };
    }

    public function markDirty() as Void {
        _dirty = true;
        _lastStateMask = -1;
    }

    public function releaseAllResources() as Void {
        _bufRef = null;
        _dialBgRef = null;
        _shellBackRef = null;
        _shellFrontRef = null;
        _wireStackRef = null;
        _colonShellRef = null;
        _colonRef = null;
        _glowColonRef = null;
        for (var i = 0; i < 10; i++) {
            _aodDigitRefs[i] = null;
            _tmpGlows[i] = null;
            _tmpDigits[i] = null;
        }
        _dirty = true;
        _lastStateMask = -1;
    }

    public function drawDialBackdrop(dc as Dc, settings as NixieSettings, ox as Number, oy as Number) as Void {
        if (!settings.showDialBackdrop) {
            _dialBgRef = null;
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
            dc.clear();
            return;
        }
        if (ox > 0 || oy > 0) {
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
            dc.clear();
        }
        if (_dialBgRef == null) {
            _dialBgRef = WatchUi.loadResource(Rez.Drawables.dial_bg_l) as BitmapReference;
        }
        dc.drawBitmap(ox, oy, _dialBgRef as BitmapReference);
    }

    public function drawActiveTime(dc as Dc, t as System.ClockTime, settings as NixieSettings, ox as Number, oy as Number) as Void {
        computeDigits(t, settings);
        // Bits: [0]=colonBlink, [1]=backdrop, [2..3]=clockSize, [4..5]=digitWidth, [6..10]=lampColor, [11..14]=d3, [15..18]=d2, [19..22]=d1, [23..26]=d0+1
        var stateMask =
            ((_digits[0] + 1) << 23) |
            (_digits[1] << 19) |
            (_digits[2] << 15) |
            (_digits[3] << 11) |
            (settings.lampColor << 6) |
            (settings.digitWidth << 4) |
            (settings.clockSize << 2) |
            (settings.showDialBackdrop ? 2 : 0) |
            (settings.colonBlink ? 1 : 0);

        if (stateMask != _lastStateMask) {
            _lastStateMask = stateMask;
            _dirty = true;
        }

        try {
            if (_bufRef == null) {
                _bufRef = Graphics.createBufferedBitmap({
                    :width => BUF_W,
                    :height => BUF_H,
                    :alphaBlending => Graphics.ALPHA_BLENDING_FULL
                });
                _dirty = true;
            }
            var rawBmp = (_bufRef as BufferedBitmapReference).get();
            if (rawBmp instanceof Graphics.BufferedBitmap) {
                var bmp = rawBmp as BufferedBitmap;
                if (!bmp.isCached()) {
                    _dirty = true;
                }
                if (_dirty) {
                    composeTubesAt(bmp.getDc(), BUF_W * 0.5f, (CANVAS_CENTER - BUF_Y), settings, true);
                    _dirty = false;
                }
                dc.drawBitmap(BUF_X + ox, BUF_Y + oy, bmp);
            } else {
                _bufRef = null;
                composeTubesAt(dc, CANVAS_CENTER + ox, CANVAS_CENTER + oy, settings, false);
            }
        } catch (e instanceof Lang.Exception) {
            _bufRef = null;
            composeTubesAt(dc, CANVAS_CENTER + ox, CANVAS_CENTER + oy, settings, false);
        }

        if (settings.colonBlink && (t.sec % 2) == 0) {
            if (_glowColonRef == null) {
                _glowColonRef = WatchUi.loadResource(Rez.Drawables.glow_colon_l) as BitmapReference;
            }
            if (_colonRef == null) {
                _colonRef = WatchUi.loadResource(Rez.Drawables.colon_l) as BitmapReference;
            }
            var sx = settings.getClockScaleX();
            var sy = settings.getClockScaleY();
            var shiftY = settings.getClockShiftY();
            var dotX = (CANVAS_CENTER - (COLON_DOT_CENTER_X * sx) + 0.5f).toNumber() + ox;
            var dotY = (CANVAS_CENTER + shiftY + ((WIN_Y - BLOCK_HALF_H) * sy) + 0.5f).toNumber() + oy;
            if (settings.clockSize > 0) {
                _shellXform.setMatrix([sx, 0.0f, 0.0f, 0.0f, sy, 0.0f]);
                _colonGlowXformOpts[:tintColor] = settings.lampColorHex;
                _colonCoreXformOpts[:tintColor] = settings.digitTintHex;
                dc.drawBitmap2(dotX, dotY, _glowColonRef as BitmapReference, _colonGlowXformOpts);
                dc.drawBitmap2(dotX, dotY, _colonRef as BitmapReference, _colonCoreXformOpts);
            } else {
                dc.drawBitmap2(dotX, dotY, _glowColonRef as BitmapReference, settings.lampTintOpts);
                dc.drawBitmap2(dotX, dotY, _colonRef as BitmapReference, settings.digitTintOpts);
            }
        } else if (!settings.colonBlink) {
            _glowColonRef = null;
            _colonRef = null;
        }
    }

    public function drawAodTime(
        dc as Dc,
        t as System.ClockTime,
        settings as NixieSettings,
        dx as Number,
        dy as Number,
        fadeRatio as Float
    ) as Void {
        computeDigits(t, settings);
        dc.setAntiAlias(false);

        var colorHex = settings.aodColorHex;
        var tint = settings.aodTintOpts;
        var opaqueArgb = settings.aodColorOpaqueArgb;
        if (fadeRatio < 0.99f) {
            colorHex = NixieSettings.mixColor(0x000000, settings.aodColorHex, fadeRatio);
            _fadeTintOpts[:tintColor] = colorHex;
            tint = _fadeTintOpts;
            opaqueArgb = NixieSettings.makeAlphaColor(colorHex, 255);
        }

        var sx = settings.getClockScaleX();
        var sy = settings.getClockScaleY();
        var shiftY = settings.getClockShiftY();
        var dw = settings.getDigitWidthScale();
        var isTransformed = (settings.clockSize > 0) || (settings.digitWidth > 0);
        computeTubeCenters(CANVAS_CENTER + dx, settings);

        var totalSx = sx * dw;
        var digitTopY = (CANVAS_CENTER + shiftY + ((WIN_Y - BLOCK_HALF_H) * sy) + 0.5f).toNumber() + dy;
        if (isTransformed) {
            _aodXform.setMatrix([totalSx, 0.0f, 0.0f, 0.0f, sy, 0.0f]);
            _aodXformOpts[:tintColor] = colorHex;
        }

        for (var i = 0; i < 4; i++) {
            var d = _digits[i];
            if (d >= 0) {
                var aodRef = _aodDigitRefs[d];
                if (aodRef == null) {
                    aodRef = WatchUi.loadResource(AOD_DIGIT_IDS[d]) as BitmapReference;
                    _aodDigitRefs[d] = aodRef;
                }
                var drawX = (_tubeCenters[i] + ((DIGIT_CENTER_LOCAL_X - SHELL_CENTER_X) * sx) - (DIGIT_HALF_W * totalSx) + 0.5f).toNumber();
                if (isTransformed) {
                    dc.drawBitmap2(drawX, digitTopY, aodRef, _aodXformOpts);
                } else {
                    dc.drawBitmap2(drawX, digitTopY, aodRef, tint);
                }
            }
        }

        var colonY1 = (settings.clockSize > 0)
            ? ((CANVAS_CENTER + shiftY + ((AOD_COLON_Y1 - CANVAS_CENTER) * sy) + 0.5f).toNumber() + dy)
            : (AOD_COLON_Y1 + dy);
        var colonY2 = (settings.clockSize > 0)
            ? ((CANVAS_CENTER + shiftY + ((AOD_COLON_Y2 - CANVAS_CENTER) * sy) + 0.5f).toNumber() + dy)
            : (AOD_COLON_Y2 + dy);
        var colonR = (settings.clockSize == 2) ? 4 : AOD_COLON_R;

        dc.setPenWidth(1);
        dc.setStroke(opaqueArgb);
        dc.setColor(colorHex, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(AOD_COLON_CX + dx, colonY1, colonR);
        dc.drawCircle(AOD_COLON_CX + dx, colonY2, colonR);
    }

    private function composeTubesAt(
        targetDc as Dc,
        centerX as Float,
        centerY as Float,
        settings as NixieSettings,
        isOffscreen as Boolean
    ) as Void {
        if (isOffscreen) {
            targetDc.setColor(Graphics.COLOR_TRANSPARENT, Graphics.COLOR_TRANSPARENT);
            targetDc.clear();
        }

        if (_shellBackRef == null) {
            _shellBackRef = WatchUi.loadResource(Rez.Drawables.shell_back_l) as BitmapReference;
        }
        if (_shellFrontRef == null) {
            _shellFrontRef = WatchUi.loadResource(Rez.Drawables.shell_front_l) as BitmapReference;
        }
        if (_wireStackRef == null) {
            _wireStackRef = WatchUi.loadResource(Rez.Drawables.wire_stack_l) as BitmapReference;
        }
        if (_colonShellRef == null) {
            _colonShellRef = WatchUi.loadResource(Rez.Drawables.colon_shell_l) as BitmapReference;
        }

        var shellBack = _shellBackRef as BitmapReference;
        var shellFront = _shellFrontRef as BitmapReference;
        var wireStack = _wireStackRef as BitmapReference;
        var colonShell = _colonShellRef as BitmapReference;

        var sx = settings.getClockScaleX();
        var sy = settings.getClockScaleY();
        var shiftY = settings.getClockShiftY();
        var dw = settings.getDigitWidthScale();
        var scaleShells = settings.clockSize > 0;
        var transformDigits = scaleShells || (settings.digitWidth > 0);
        var totalSx = sx * dw;
        var effCenterY = centerY + shiftY;
        var tubeTopY = (effCenterY - (BLOCK_HALF_H * sy) + 0.5f).toNumber();
        var digitTopY = (effCenterY + ((WIN_Y - BLOCK_HALF_H) * sy) + 0.5f).toNumber();

        computeTubeCenters(centerX, settings);

        var wireOpts = settings.wireTintOpts;
        var glowOpts = settings.lampTintOpts;
        var digitOpts = settings.digitTintOpts;
        if (scaleShells) {
            _shellXform.setMatrix([sx, 0.0f, 0.0f, 0.0f, sy, 0.0f]);
        }
        if (transformDigits) {
            _digitXform.setMatrix([totalSx, 0.0f, 0.0f, 0.0f, sy, 0.0f]);
            _digitWireOpts[:tintColor] = settings.wireTintHex;
            _digitGlowOpts[:tintColor] = settings.lampColorHex;
            _digitCoreOpts[:tintColor] = settings.digitTintHex;
        }

        for (var i = 0; i < 4; i++) {
            var cX = _tubeCenters[i];
            var tx = (cX - (SHELL_CENTER_X * sx) + 0.5f).toNumber();
            var dxPos = (cX + ((DIGIT_CENTER_LOCAL_X - SHELL_CENTER_X) * sx) - (DIGIT_HALF_W * totalSx) + 0.5f).toNumber();
            var d = _digits[i];
            if (scaleShells) {
                targetDc.drawBitmap2(tx, tubeTopY, shellBack, _shellXformOpts);
            } else {
                targetDc.drawBitmap(tx, tubeTopY, shellBack);
            }
            if (transformDigits) {
                targetDc.drawBitmap2(dxPos, digitTopY, wireStack, _digitWireOpts);
            } else {
                targetDc.drawBitmap2(dxPos, digitTopY, wireStack, wireOpts);
            }
            if (d >= 0) {
                var glowRef = _tmpGlows[d];
                if (glowRef == null) {
                    glowRef = WatchUi.loadResource(GLOW_IDS[d]) as BitmapReference;
                    _tmpGlows[d] = glowRef;
                }
                var digitRef = _tmpDigits[d];
                if (digitRef == null) {
                    digitRef = WatchUi.loadResource(DIGIT_IDS[d]) as BitmapReference;
                    _tmpDigits[d] = digitRef;
                }
                if (transformDigits) {
                    targetDc.drawBitmap2(dxPos, digitTopY, glowRef, _digitGlowOpts);
                    targetDc.drawBitmap2(dxPos, digitTopY, digitRef, _digitCoreOpts);
                } else {
                    targetDc.drawBitmap2(dxPos, digitTopY, glowRef, glowOpts);
                    targetDc.drawBitmap2(dxPos, digitTopY, digitRef, digitOpts);
                }
            }
            if (scaleShells) {
                targetDc.drawBitmap2(tx, tubeTopY, shellFront, _shellXformOpts);
            } else {
                targetDc.drawBitmap(tx, tubeTopY, shellFront);
            }
        }

        for (var k = 0; k < 10; k++) {
            _tmpGlows[k] = null;
            _tmpDigits[k] = null;
        }

        var colonShellX = (centerX - (COLON_CENTER_X * sx) + 0.5f).toNumber();
        if (scaleShells) {
            targetDc.drawBitmap2(colonShellX, tubeTopY, colonShell, _shellXformOpts);
        } else {
            targetDc.drawBitmap(colonShellX, tubeTopY, colonShell);
        }

        if (!settings.colonBlink) {
            if (_glowColonRef == null) {
                _glowColonRef = WatchUi.loadResource(Rez.Drawables.glow_colon_l) as BitmapReference;
            }
            if (_colonRef == null) {
                _colonRef = WatchUi.loadResource(Rez.Drawables.colon_l) as BitmapReference;
            }
            var colonDotX = (centerX - (COLON_DOT_CENTER_X * sx) + 0.5f).toNumber();
            if (scaleShells) {
                _colonGlowXformOpts[:tintColor] = settings.lampColorHex;
                _colonCoreXformOpts[:tintColor] = settings.digitTintHex;
                targetDc.drawBitmap2(colonDotX, digitTopY, _glowColonRef as BitmapReference, _colonGlowXformOpts);
                targetDc.drawBitmap2(colonDotX, digitTopY, _colonRef as BitmapReference, _colonCoreXformOpts);
            } else {
                targetDc.drawBitmap2(colonDotX, digitTopY, _glowColonRef as BitmapReference, glowOpts);
                targetDc.drawBitmap2(colonDotX, digitTopY, _colonRef as BitmapReference, digitOpts);
            }
        }
    }

    private function computeTubeCenters(centerX as Float, settings as NixieSettings) as Void {
        var tw = SHELL_OPAQUE_W * settings.getClockScaleX();
        var halfColon = settings.getClockColonGap() * 0.5f;
        var pairGap = settings.getClockPairGap().toFloat();
        var t1 = centerX - halfColon - (tw * 0.5f);
        _tubeCenters[0] = t1 - pairGap - tw;
        _tubeCenters[1] = t1;
        var t2 = centerX + halfColon + (tw * 0.5f);
        _tubeCenters[2] = t2;
        _tubeCenters[3] = t2 + pairGap + tw;
    }

    private function computeDigits(t as System.ClockTime, settings as NixieSettings) as Void {
        var use24h = true;
        if (settings.timeFormat == 0) {
            use24h = settings.is24Hour;
        } else if (settings.timeFormat == 1) {
            use24h = false;
        }

        var h = t.hour;
        if (!use24h) {
            h = h % 12;
            if (h == 0) {
                h = 12;
            }
        }

        var hTens = h / 10;
        var hOnes = h % 10;
        var mTens = t.min / 10;
        var mOnes = t.min % 10;

        _digits[0] = (hTens == 0 && !settings.leadingZero) ? -1 : hTens;
        _digits[1] = hOnes;
        _digits[2] = mTens;
        _digits[3] = mOnes;
    }
}
