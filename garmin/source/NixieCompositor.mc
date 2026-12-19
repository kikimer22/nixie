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

    private static const LOCAL_TUBE_XS as Array<Number> = [0, 91, 197, 288];
    private static const LOCAL_COLON_X as Number = 179;
    private static const WIN_X as Number = 8;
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
    private var _fadeTintOpts as { :tintColor as Graphics.ColorType };
    private var _dialCropOpts as {
        :bitmapX as Number,
        :bitmapY as Number,
        :bitmapWidth as Number,
        :bitmapHeight as Number
    };
    private var _opaqueBlackArgb as Number = 0;
    private var _lastStateMask as Number = -1;
    private var _dirty as Boolean = true;

    public function initialize() {
        _aodDigitRefs = new Array<BitmapReference?>[10];
        _tmpGlows = new Array<BitmapReference?>[10];
        _tmpDigits = new Array<BitmapReference?>[10];
        _digits = [0, 0, 0, 0];
        _fadeTintOpts = { :tintColor => 0xFF5800 };
        _dialCropOpts = {
            :bitmapX => BLOCK_X,
            :bitmapY => BLOCK_Y,
            :bitmapWidth => BLOCK_W,
            :bitmapHeight => BLOCK_H
        };
        _opaqueBlackArgb = Graphics.createColor(255, 0, 0, 0);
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
        // Bits: [0]=colonBlink, [1]=backdrop, [2..6]=lampColor(0..17), [7..10]=d3, [11..14]=d2, [15..18]=d1, [19..22]=d0+1
        var stateMask =
            ((_digits[0] + 1) << 19) |
            (_digits[1] << 15) |
            (_digits[2] << 11) |
            (_digits[3] << 7) |
            (settings.lampColor << 2) |
            (settings.showDialBackdrop ? 2 : 0) |
            (settings.colonBlink ? 1 : 0);

        if (stateMask != _lastStateMask) {
            _lastStateMask = stateMask;
            _dirty = true;
        }

        try {
            if (_bufRef == null) {
                _bufRef = Graphics.createBufferedBitmap({
                    :width => BLOCK_W,
                    :height => BLOCK_H,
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
                    composeTubesAt(bmp.getDc(), 0, 0, settings);
                    _dirty = false;
                }
                dc.drawBitmap(BLOCK_X + ox, BLOCK_Y + oy, bmp);
            } else {
                _bufRef = null;
                composeTubesAt(dc, BLOCK_X + ox, BLOCK_Y + oy, settings);
            }
        } catch (e instanceof Lang.Exception) {
            _bufRef = null;
            composeTubesAt(dc, BLOCK_X + ox, BLOCK_Y + oy, settings);
        }

        if (settings.colonBlink) {
            if ((t.sec % 2) == 0) {
                if (_glowColonRef == null) {
                    _glowColonRef = WatchUi.loadResource(Rez.Drawables.glow_colon_l) as BitmapReference;
                }
                if (_colonRef == null) {
                    _colonRef = WatchUi.loadResource(Rez.Drawables.colon_l) as BitmapReference;
                }
                var cx = BLOCK_X + LOCAL_COLON_X + ox;
                var cy = BLOCK_Y + WIN_Y + oy;
                dc.drawBitmap2(cx, cy, _glowColonRef as BitmapReference, settings.lampTintOpts);
                dc.drawBitmap2(cx, cy, _colonRef as BitmapReference, settings.digitTintOpts);
            }
        } else {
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

        var digitY = BLOCK_Y + WIN_Y + dy;

        for (var i = 0; i < 4; i++) {
            var d = _digits[i];
            if (d >= 0) {
                var aodRef = _aodDigitRefs[d];
                if (aodRef == null) {
                    aodRef = WatchUi.loadResource(AOD_DIGIT_IDS[d]) as BitmapReference;
                    _aodDigitRefs[d] = aodRef;
                }
                var x = BLOCK_X + LOCAL_TUBE_XS[i] + WIN_X + dx;
                dc.drawBitmap2(x, digitY, aodRef, tint);
            }
        }

        dc.setPenWidth(1);
        dc.setStroke(opaqueArgb);
        dc.setColor(colorHex, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(AOD_COLON_CX + dx, AOD_COLON_Y1 + dy, AOD_COLON_R);
        dc.drawCircle(AOD_COLON_CX + dx, AOD_COLON_Y2 + dy, AOD_COLON_R);
    }

    private function composeTubesAt(targetDc as Dc, ox as Number, oy as Number, settings as NixieSettings) as Void {
        if (settings.showDialBackdrop) {
            if (_dialBgRef == null) {
                _dialBgRef = WatchUi.loadResource(Rez.Drawables.dial_bg_l) as BitmapReference;
            }
            targetDc.drawBitmap2(ox, oy, _dialBgRef as BitmapReference, _dialCropOpts);
        } else {
            targetDc.setFill(_opaqueBlackArgb);
            targetDc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
            targetDc.fillRectangle(ox, oy, BLOCK_W, BLOCK_H);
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

        var wireOpts = settings.wireTintOpts;
        var glowOpts = settings.lampTintOpts;
        var digitOpts = settings.digitTintOpts;

        for (var i = 0; i < 4; i++) {
            var tx = ox + LOCAL_TUBE_XS[i];
            var d = _digits[i];
            targetDc.drawBitmap(tx, oy, shellBack);
            targetDc.drawBitmap2(tx + WIN_X, oy + WIN_Y, wireStack, wireOpts);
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
                targetDc.drawBitmap2(tx + WIN_X, oy + WIN_Y, glowRef, glowOpts);
                targetDc.drawBitmap2(tx + WIN_X, oy + WIN_Y, digitRef, digitOpts);
            }
            targetDc.drawBitmap(tx, oy, shellFront);
        }

        for (var k = 0; k < 10; k++) {
            _tmpGlows[k] = null;
            _tmpDigits[k] = null;
        }

        var cx = ox + LOCAL_COLON_X;
        targetDc.drawBitmap(cx, oy, colonShell);

        if (!settings.colonBlink) {
            if (_glowColonRef == null) {
                _glowColonRef = WatchUi.loadResource(Rez.Drawables.glow_colon_l) as BitmapReference;
            }
            if (_colonRef == null) {
                _colonRef = WatchUi.loadResource(Rez.Drawables.colon_l) as BitmapReference;
            }
            targetDc.drawBitmap2(cx, oy + WIN_Y, _glowColonRef as BitmapReference, glowOpts);
            targetDc.drawBitmap2(cx, oy + WIN_Y, _colonRef as BitmapReference, digitOpts);
        }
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
