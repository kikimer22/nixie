import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

class NixieCompositor {
    public static const BLOCK_X as Number = 39;
    public static const BLOCK_Y as Number = 142;
    public static const BLOCK_W as Number = 376;
    public static const BLOCK_H as Number = 170;

    private static const LOCAL_TUBE_XS as Array<Number> = [0, 91, 197, 288];
    private static const LOCAL_COLON_X as Number = 179;
    private static const WIN_X as Number = 8;
    private static const WIN_Y as Number = 20;

    private static const AOD_COLON_X as Number = 225;
    private static const AOD_COLON_Y1 as Number = 202;
    private static const AOD_COLON_Y2 as Number = 239;
    private static const AOD_COLON_SIZE as Number = 4;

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
    private var _colonRef as BitmapReference? = null;
    private var _glowColonRef as BitmapReference? = null;
    private var _aodDigitRefs as Array<BitmapReference?>;
    private var _digits as Array<Number>;
    private var _lastStateMask as Number = -1;
    private var _dirty as Boolean = true;

    public function initialize() {
        _aodDigitRefs = new Array<BitmapReference?>[10];
        _digits = [0, 0, 0, 0];
    }

    public function markDirty() as Void {
        _dirty = true;
        _lastStateMask = -1;
    }

    public function releaseActiveResources() as Void {
        _bufRef = null;
        _dialBgRef = null;
        _colonRef = null;
        _glowColonRef = null;
        _dirty = true;
        _lastStateMask = -1;
    }

    public function releaseAodResources() as Void {
        for (var i = 0; i < 10; i++) {
            _aodDigitRefs[i] = null;
        }
    }

    public function drawDialBackdrop(dc as Dc, settings as NixieSettings) as Void {
        if (!settings.showDialBackdrop) {
            _dialBgRef = null;
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
            dc.clear();
            return;
        }
        if (_dialBgRef == null) {
            _dialBgRef = WatchUi.loadResource(Rez.Drawables.dial_bg_l) as BitmapReference;
        }
        dc.drawBitmap(0, 0, _dialBgRef as BitmapReference);
    }

    public function drawActiveTime(dc as Dc, t as System.ClockTime, settings as NixieSettings) as Void {
        computeDigits(t, settings);
        var stateMask =
            ((_digits[0] + 1) << 20) |
            (_digits[1] << 16) |
            (_digits[2] << 12) |
            (_digits[3] << 8) |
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
                dc.drawBitmap(BLOCK_X, BLOCK_Y, bmp);
            } else {
                _bufRef = null;
                composeTubesAt(dc, BLOCK_X, BLOCK_Y, settings);
            }
        } catch (e instanceof Lang.Exception) {
            _bufRef = null;
            composeTubesAt(dc, BLOCK_X, BLOCK_Y, settings);
        }

        if (settings.colonBlink) {
            if ((t.sec % 2) == 0) {
                if (_glowColonRef == null) {
                    _glowColonRef = WatchUi.loadResource(Rez.Drawables.glow_colon_l) as BitmapReference;
                }
                if (_colonRef == null) {
                    _colonRef = WatchUi.loadResource(Rez.Drawables.colon_l) as BitmapReference;
                }
                var cx = BLOCK_X + LOCAL_COLON_X;
                var cy = BLOCK_Y + WIN_Y;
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
        dy as Number
    ) as Void {
        computeDigits(t, settings);
        dc.setAntiAlias(false);
        var tint = settings.aodTintOpts;
        var digitY = BLOCK_Y + WIN_Y + dy;
        var usedMask = 0;

        for (var i = 0; i < 4; i++) {
            var d = _digits[i];
            if (d >= 0) {
                usedMask |= (1 << d);
                var aodRef = _aodDigitRefs[d];
                if (aodRef == null) {
                    aodRef = WatchUi.loadResource(AOD_DIGIT_IDS[d]) as BitmapReference;
                    _aodDigitRefs[d] = aodRef;
                }
                var x = BLOCK_X + LOCAL_TUBE_XS[i] + WIN_X + dx;
                dc.drawBitmap2(x, digitY, aodRef, tint);
            }
        }

        for (var j = 0; j < 10; j++) {
            if ((usedMask & (1 << j)) == 0) {
                _aodDigitRefs[j] = null;
            }
        }

        dc.setFill(settings.aodColorOpaqueArgb);
        dc.setColor(settings.aodColorHex, Graphics.COLOR_TRANSPARENT);
        dc.fillRectangle(AOD_COLON_X + dx, AOD_COLON_Y1 + dy, AOD_COLON_SIZE, AOD_COLON_SIZE);
        dc.fillRectangle(AOD_COLON_X + dx, AOD_COLON_Y2 + dy, AOD_COLON_SIZE, AOD_COLON_SIZE);
    }

    private function composeTubesAt(targetDc as Dc, ox as Number, oy as Number, settings as NixieSettings) as Void {
        if (settings.showDialBackdrop) {
            if (_dialBgRef == null) {
                _dialBgRef = WatchUi.loadResource(Rez.Drawables.dial_bg_l) as BitmapReference;
            }
            targetDc.drawBitmap2(ox, oy, _dialBgRef as BitmapReference, {
                :bitmapX => BLOCK_X,
                :bitmapY => BLOCK_Y,
                :bitmapWidth => BLOCK_W,
                :bitmapHeight => BLOCK_H
            });
        } else {
            targetDc.setFill(Graphics.createColor(255, 0, 0, 0));
            targetDc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
            targetDc.fillRectangle(ox, oy, BLOCK_W, BLOCK_H);
        }

        var shellBack = WatchUi.loadResource(Rez.Drawables.shell_back_l) as BitmapReference;
        var shellFront = WatchUi.loadResource(Rez.Drawables.shell_front_l) as BitmapReference;
        var wireStack = WatchUi.loadResource(Rez.Drawables.wire_stack_l) as BitmapReference;
        var colonShell = WatchUi.loadResource(Rez.Drawables.colon_shell_l) as BitmapReference;

        var wireOpts = settings.wireTintOpts;
        var glowOpts = settings.lampTintOpts;
        var digitOpts = settings.digitTintOpts;
        var localGlows = new Array<BitmapReference?>[10];
        var localDigits = new Array<BitmapReference?>[10];

        for (var i = 0; i < 4; i++) {
            var tx = ox + LOCAL_TUBE_XS[i];
            var d = _digits[i];
            targetDc.drawBitmap(tx, oy, shellBack);
            targetDc.drawBitmap2(tx + WIN_X, oy + WIN_Y, wireStack, wireOpts);
            if (d >= 0) {
                var glowRef = localGlows[d];
                if (glowRef == null) {
                    glowRef = WatchUi.loadResource(GLOW_IDS[d]) as BitmapReference;
                    localGlows[d] = glowRef;
                }
                var digitRef = localDigits[d];
                if (digitRef == null) {
                    digitRef = WatchUi.loadResource(DIGIT_IDS[d]) as BitmapReference;
                    localDigits[d] = digitRef;
                }
                targetDc.drawBitmap2(tx + WIN_X, oy + WIN_Y, glowRef, glowOpts);
                targetDc.drawBitmap2(tx + WIN_X, oy + WIN_Y, digitRef, digitOpts);
            }
            targetDc.drawBitmap(tx, oy, shellFront);
        }

        var cx = ox + LOCAL_COLON_X;
        targetDc.drawBitmap(cx, oy, colonShell);

        if (!settings.colonBlink) {
            var glowColon = WatchUi.loadResource(Rez.Drawables.glow_colon_l) as BitmapReference;
            var colonBmp = WatchUi.loadResource(Rez.Drawables.colon_l) as BitmapReference;
            targetDc.drawBitmap2(cx, oy + WIN_Y, glowColon, glowOpts);
            targetDc.drawBitmap2(cx, oy + WIN_Y, colonBmp, digitOpts);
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
