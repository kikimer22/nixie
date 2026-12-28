import Toybox.Application.Properties;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;

class NixieSettings {
    public static const METRIC_MIRROR as Number = -1;
    public static const METRIC_OFF as Number = 0;
    public static const METRIC_STEPS as Number = 1;
    public static const METRIC_BATTERY as Number = 2;
    public static const METRIC_BODY_BATTERY as Number = 3;
    public static const METRIC_FLOORS as Number = 4;
    public static const METRIC_ACTIVE_MIN as Number = 5;
    public static const METRIC_STRESS as Number = 6;
    public static const METRIC_HEART as Number = 7;
    public static const METRIC_TEMP as Number = 8;
    public static const METRIC_DATE as Number = 9;

    public static const LAMP_COLORS as Array<Number> = [
        0xFF5800, // 0 Amber
        0xFF2A2A, // 1 Crimson
        0x2BFFB8, // 2 Emerald
        0x38D9FF, // 3 Cyan
        0xC44DFF, // 4 Violet
        0xFFF2D6, // 5 Tungsten
        0xFF7A1A, // 6 Flame
        0xFFB800, // 7 Gold
        0xFFE838, // 8 Solar
        0x9EFF2A, // 9 Volt
        0x00E676, // 10 Phosphor
        0x00D4B8, // 11 Teal
        0x2979FF, // 12 Cobalt
        0x6C63FF, // 13 Indigo
        0xFF2E93, // 14 Magenta
        0xFF5E6C, // 15 Coral
        0xFFE6C7, // 16 Ivory
        0xD8E4F0  // 17 Ice
    ];

    private static const ACTIVE_SCRIM_ALPHAS as Array<Number> = [
        102, // 0: 60% Soft (40% uniform black scrim)
        51,  // 1: 80% Balanced (20% uniform black scrim)
        0    // 2: 100% Vivid (Default)
    ];

    private static const AOD_BLACK_MIX as Array<Float> = [
        0.65f, // 0: 35% Night
        0.45f, // 1: 55% Subtle
        0.20f, // 2: 80% Balanced (Default)
        0.0f   // 3: 100% High
    ];

    private static const IDLE_DIM_SECONDS as Array<Number> = [
        0, // 0: Off
        5, // 1: 5s Fade
        8  // 2: 8s Fade (Default)
    ];

    private static const CLOCK_SCALE_X as Array<Float> = [1.0f, 1.15f, 1.20f];
    private static const CLOCK_SCALE_Y as Array<Float> = [1.0f, 1.10f, 1.15f];
    private static const CLOCK_SHIFT_Y as Array<Number> = [0, 6, 7];
    private static const CLOCK_PAIR_GAPS as Array<Number> = [17, 6, 3];
    private static const CLOCK_COLON_GAPS as Array<Number> = [32, 20, 16];
    private static const DIGIT_WIDTH_SCALES as Array<Float> = [1.0f, 1.08f, 1.16f];

    public var lampColor as Number = 0;
    public var activeBrightness as Number = 2;
    public var aodBrightness as Number = 2;
    public var aodDndDim as Boolean = true;
    public var aodBurnInShift as Boolean = true;
    public var idleDimMode as Number = 2;
    public var widgetAccent as Number = 0;
    public var showDialBackdrop as Boolean = true;
    public var clockSize as Number = 1;
    public var digitWidth as Number = 0;
    public var timeFormat as Number = 0;
    public var leadingZero as Boolean = true;
    public var colonBlink as Boolean = true;
    public var wakeAnim as Boolean = true;
    public var headerLeft as Number = METRIC_DATE;
    public var headerRight as Number = METRIC_TEMP;
    public var dateFormat as Number = 0;
    public var slot1 as Number = METRIC_STEPS;
    public var slot2 as Number = METRIC_BATTERY;
    public var slot3 as Number = METRIC_BODY_BATTERY;
    public var slot4 as Number = METRIC_STRESS;
    public var aodHeaderLeft as Number = METRIC_MIRROR;
    public var aodHeaderRight as Number = METRIC_MIRROR;
    public var aodSlot1 as Number = METRIC_MIRROR;
    public var aodSlot2 as Number = METRIC_MIRROR;
    public var aodSlot3 as Number = METRIC_MIRROR;
    public var aodSlot4 as Number = METRIC_MIRROR;

    public var lampColorHex as Number = 0xFF5800;
    public var wireTintHex as Number = 0x7A543E;
    public var digitTintHex as Number = 0xFFB281;
    public var headerTextHex as Number = 0xFF9C66;
    public var widgetAccentHex as Number = 0xFF8747;
    public var widgetAccentOpaqueArgb as Number = 0xFFFF8747;
    public var widgetTrackHex as Number = 0x290E00;
    public var widgetTrackOpaqueArgb as Number = 0xFF290E00;
    public var widgetHaloArgb as Number = 0x40FF5800;
    public var activeDialScrimAlpha as Number = 0;
    public var aodColorHex as Number = 0xCC4600;
    public var aodColorOpaqueArgb as Number = 0xFFCC4600;

    public var lampTintOpts as { :tintColor as Graphics.ColorType };
    public var widgetIconTintOpts as { :tintColor as Graphics.ColorType };
    public var digitTintOpts as { :tintColor as Graphics.ColorType };
    public var wireTintOpts as { :tintColor as Graphics.ColorType };
    public var aodTintOpts as { :tintColor as Graphics.ColorType };

    public var is24Hour as Boolean = true;
    public var isStatuteTemp as Boolean = false;
    public var isDndActive as Boolean = false;
    public var systemDateOrder as Number = 2;

    public function initialize() {
        lampTintOpts = { :tintColor => lampColorHex };
        widgetIconTintOpts = { :tintColor => lampColorHex };
        digitTintOpts = { :tintColor => digitTintHex };
        wireTintOpts = { :tintColor => wireTintHex };
        aodTintOpts = { :tintColor => aodColorHex };
        load();
    }

    public function load() as Void {
        lampColor = readNumber("lampColor", 0, 0, LAMP_COLORS.size() - 1);
        activeBrightness = readNumber("activeBrightness", 2, 0, 2);
        aodBrightness = readNumber("aodBrightness", 2, 0, 3);
        aodDndDim = readBoolean("aodDndDim", true);
        aodBurnInShift = readBoolean("aodBurnInShift", true);
        idleDimMode = readNumber("idleDimMode", 2, 0, 2);
        widgetAccent = readNumber("widgetAccent", 0, 0, 1);
        showDialBackdrop = readBoolean("showDialBackdrop", true);
        clockSize = readNumber("clockSize", 1, 0, 2);
        digitWidth = readNumber("digitWidth", 0, 0, 2);
        timeFormat = readNumber("timeFormat", 0, 0, 2);
        leadingZero = readBoolean("leadingZero", true);
        colonBlink = readBoolean("colonBlink", true);
        wakeAnim = readBoolean("wakeAnim", true);
        headerLeft = readNumber("headerLeft", METRIC_DATE, 0, 9);
        headerRight = readNumber("headerRight", METRIC_TEMP, 0, 9);
        dateFormat = readNumber("dateFormat", 0, 0, 5);
        slot1 = readNumber("slot1", METRIC_STEPS, 0, 9);
        slot2 = readNumber("slot2", METRIC_BATTERY, 0, 9);
        slot3 = readNumber("slot3", METRIC_BODY_BATTERY, 0, 6);
        slot4 = readNumber("slot4", METRIC_STRESS, 0, 6);
        aodHeaderLeft = readNumber("aodHeaderLeft", METRIC_MIRROR, METRIC_MIRROR, 9);
        aodHeaderRight = readNumber("aodHeaderRight", METRIC_MIRROR, METRIC_MIRROR, 9);
        aodSlot1 = readNumber("aodSlot1", METRIC_MIRROR, METRIC_MIRROR, 9);
        aodSlot2 = readNumber("aodSlot2", METRIC_MIRROR, METRIC_MIRROR, 9);
        aodSlot3 = readNumber("aodSlot3", METRIC_MIRROR, METRIC_MIRROR, 6);
        aodSlot4 = readNumber("aodSlot4", METRIC_MIRROR, METRIC_MIRROR, 6);
        migrateDefaults();
        refreshDeviceSettings();
        recomputeColors();
    }

    public function resetToDefaults() as Void {
        setProp("lampColor", 0);
        setProp("activeBrightness", 2);
        setProp("aodBrightness", 2);
        setProp("aodDndDim", true);
        setProp("aodBurnInShift", true);
        setProp("idleDimMode", 2);
        setProp("widgetAccent", 0);
        setProp("showDialBackdrop", true);
        setProp("clockSize", 1);
        setProp("digitWidth", 0);
        setProp("timeFormat", 0);
        setProp("leadingZero", true);
        setProp("colonBlink", true);
        setProp("wakeAnim", true);
        setProp("headerLeft", METRIC_DATE);
        setProp("headerRight", METRIC_TEMP);
        setProp("dateFormat", 0);
        setProp("slot1", METRIC_STEPS);
        setProp("slot2", METRIC_BATTERY);
        setProp("slot3", METRIC_BODY_BATTERY);
        setProp("slot4", METRIC_STRESS);
        setProp("aodHeaderLeft", METRIC_MIRROR);
        setProp("aodHeaderRight", METRIC_MIRROR);
        setProp("aodSlot1", METRIC_MIRROR);
        setProp("aodSlot2", METRIC_MIRROR);
        setProp("aodSlot3", METRIC_MIRROR);
        setProp("aodSlot4", METRIC_MIRROR);
        setProp("widgetDefaultsVersion", 6);
        load();
    }

    private function migrateDefaults() as Void {
        var defaultsVersion = readNumber("widgetDefaultsVersion", 0, 0, 6);
        if (defaultsVersion >= 6) {
            return;
        }

        if (defaultsVersion == 0) {
            var allActiveSlotsOff = slot1 == METRIC_OFF && slot2 == METRIC_OFF &&
                slot3 == METRIC_OFF && slot4 == METRIC_OFF;
            if (allActiveSlotsOff) {
                slot1 = METRIC_STEPS;
                slot2 = METRIC_BATTERY;
                slot3 = METRIC_BODY_BATTERY;
                slot4 = METRIC_STRESS;
                setProp("slot1", slot1);
                setProp("slot2", slot2);
                setProp("slot3", slot3);
                setProp("slot4", slot4);
                showDialBackdrop = true;
                leadingZero = true;
                setProp("showDialBackdrop", true);
                setProp("leadingZero", true);
            }
        }

        if (defaultsVersion < 3) {
            colonBlink = true;
            setProp("colonBlink", true);
        }

        if (defaultsVersion < 4) {
            aodBrightness = (aodBrightness < 3) ? (aodBrightness + 1) : 3;
            setProp("aodBrightness", aodBrightness);
            activeBrightness = 2;
            aodDndDim = true;
            aodBurnInShift = true;
            idleDimMode = 2;
            setProp("activeBrightness", 2);
            setProp("aodDndDim", true);
            setProp("aodBurnInShift", true);
            setProp("idleDimMode", 2);
        }

        if (defaultsVersion < 5) {
            if (defaultsVersion == 4 && dateFormat >= 0 && dateFormat <= 2) {
                dateFormat = dateFormat + 1;
            } else {
                dateFormat = 0;
            }
            setProp("dateFormat", dateFormat);
            if (readBoolean("aodMirrorActive", true)) {
                aodHeaderLeft = METRIC_MIRROR;
                aodHeaderRight = METRIC_MIRROR;
                aodSlot1 = METRIC_MIRROR;
                aodSlot2 = METRIC_MIRROR;
                aodSlot3 = METRIC_MIRROR;
                aodSlot4 = METRIC_MIRROR;
                setProp("aodHeaderLeft", METRIC_MIRROR);
                setProp("aodHeaderRight", METRIC_MIRROR);
                setProp("aodSlot1", METRIC_MIRROR);
                setProp("aodSlot2", METRIC_MIRROR);
                setProp("aodSlot3", METRIC_MIRROR);
                setProp("aodSlot4", METRIC_MIRROR);
            }
        }

        if (defaultsVersion < 6) {
            clockSize = 1;
            digitWidth = 0;
            setProp("clockSize", 1);
            setProp("digitWidth", 0);
        }

        setProp("widgetDefaultsVersion", 6);
    }

    public function refreshDeviceSettings() as Boolean {
        var dev = System.getDeviceSettings();
        var next24Hour = dev.is24Hour;
        var nextStatute = (dev.temperatureUnits == System.UNIT_STATUTE);
        var fmtChanged = (next24Hour != is24Hour) || (nextStatute != isStatuteTemp);
        is24Hour = next24Hour;
        isStatuteTemp = nextStatute;
        var nextDateOrder = resolveSystemDateOrder(dev);
        var dateOrderChanged = (nextDateOrder != systemDateOrder);
        systemDateOrder = nextDateOrder;

        var dndNow = (dev has :doNotDisturb && dev.doNotDisturb != null) ? (dev.doNotDisturb == true) : false;
        if (dndNow != isDndActive) {
            isDndActive = dndNow;
            recomputeColors();
            return true;
        }
        return dateOrderChanged || fmtChanged;
    }

    private function resolveSystemDateOrder(dev as System.DeviceSettings) as Number {
        var lang = (dev has :systemLanguage) ? dev.systemLanguage : null;
        if (lang == System.LANGUAGE_JPN ||
            lang == System.LANGUAGE_CHS ||
            lang == System.LANGUAGE_CHT ||
            lang == System.LANGUAGE_KOR ||
            lang == System.LANGUAGE_HUN) {
            return 3; // MON DAY
        }
        if (lang == System.LANGUAGE_ENG && !dev.is24Hour) {
            return 3; // US EN: MON DAY
        }
        return 2; // DAY MON (UKR / EU / 24h)
    }

    public function getEffectiveDateFormat() as Number {
        if (dateFormat != 0) {
            return dateFormat;
        }
        return (systemDateOrder == 3) ? 5 : 4;
    }

    public function getClockScaleX() as Float {
        return CLOCK_SCALE_X[clockSize];
    }

    public function getClockScaleY() as Float {
        return CLOCK_SCALE_Y[clockSize];
    }

    public function getClockShiftY() as Number {
        return CLOCK_SHIFT_Y[clockSize];
    }

    public function getClockPairGap() as Number {
        return CLOCK_PAIR_GAPS[clockSize];
    }

    public function getClockColonGap() as Number {
        return CLOCK_COLON_GAPS[clockSize];
    }

    public function getDigitWidthScale() as Float {
        return DIGIT_WIDTH_SCALES[digitWidth];
    }

    public function getIdleDimSec() as Number {
        return IDLE_DIM_SECONDS[idleDimMode];
    }

    private function recomputeColors() as Void {
        var baseLamp = LAMP_COLORS[lampColor];
        lampColorHex = baseLamp;
        activeDialScrimAlpha = ACTIVE_SCRIM_ALPHAS[activeBrightness];

        wireTintHex = mixColor(0x444044, baseLamp, 0.28f);
        digitTintHex = mixColor(baseLamp, 0xFFF9F0, 0.54f);
        headerTextHex = (widgetAccent == 1)
            ? 0xD8DCE3
            : mixColor(baseLamp, 0xFFFFFF, 0.40f);

        var accentBase = (widgetAccent == 1) ? 0xD0D5DD : baseLamp;
        widgetAccentHex = (widgetAccent == 1)
            ? accentBase
            : mixColor(baseLamp, 0xFFFFFF, 0.28f);
        widgetAccentOpaqueArgb = makeAlphaColor(widgetAccentHex, 255);
        widgetTrackHex = mixColor(accentBase, 0x000000, 0.84f);
        widgetTrackOpaqueArgb = makeAlphaColor(widgetTrackHex, 255);
        widgetHaloArgb = makeAlphaColor(accentBase, 64);

        var effectiveAodIdx = (aodDndDim && isDndActive) ? 0 : aodBrightness;
        var darkenRatio = AOD_BLACK_MIX[effectiveAodIdx];
        aodColorHex = (darkenRatio <= 0.001f)
            ? baseLamp
            : mixColor(baseLamp, 0x000000, darkenRatio);
        aodColorOpaqueArgb = makeAlphaColor(aodColorHex, 255);

        lampTintOpts = { :tintColor => lampColorHex };
        widgetIconTintOpts = { :tintColor => accentBase };
        digitTintOpts = { :tintColor => digitTintHex };
        wireTintOpts = { :tintColor => wireTintHex };
        aodTintOpts = { :tintColor => aodColorHex };
    }

    public function getOptionValue(key as String) as Number {
        if (key.equals("lampColor")) { return lampColor; }
        if (key.equals("activeBrightness")) { return activeBrightness; }
        if (key.equals("aodBrightness")) { return aodBrightness; }
        if (key.equals("idleDimMode")) { return idleDimMode; }
        if (key.equals("widgetAccent")) { return widgetAccent; }
        if (key.equals("clockSize")) { return clockSize; }
        if (key.equals("digitWidth")) { return digitWidth; }
        if (key.equals("timeFormat")) { return timeFormat; }
        if (key.equals("dateFormat")) { return dateFormat; }
        if (key.equals("headerLeft")) { return headerLeft; }
        if (key.equals("headerRight")) { return headerRight; }
        if (key.equals("slot1")) { return slot1; }
        if (key.equals("slot2")) { return slot2; }
        if (key.equals("slot3")) { return slot3; }
        if (key.equals("slot4")) { return slot4; }
        if (key.equals("aodHeaderLeft")) { return aodHeaderLeft; }
        if (key.equals("aodHeaderRight")) { return aodHeaderRight; }
        if (key.equals("aodSlot1")) { return aodSlot1; }
        if (key.equals("aodSlot2")) { return aodSlot2; }
        if (key.equals("aodSlot3")) { return aodSlot3; }
        if (key.equals("aodSlot4")) { return aodSlot4; }
        return 0;
    }

    public function getHeaderLeft(isSleeping as Boolean) as Number {
        return (isSleeping && aodHeaderLeft != METRIC_MIRROR) ? aodHeaderLeft : headerLeft;
    }

    public function getHeaderRight(isSleeping as Boolean) as Number {
        return (isSleeping && aodHeaderRight != METRIC_MIRROR) ? aodHeaderRight : headerRight;
    }

    public function getSlot(slotIndex as Number, isSleeping as Boolean) as Number {
        if (slotIndex == 1) { return (isSleeping && aodSlot1 != METRIC_MIRROR) ? aodSlot1 : slot1; }
        if (slotIndex == 2) { return (isSleeping && aodSlot2 != METRIC_MIRROR) ? aodSlot2 : slot2; }
        if (slotIndex == 3) { return (isSleeping && aodSlot3 != METRIC_MIRROR) ? aodSlot3 : slot3; }
        if (slotIndex == 4) { return (isSleeping && aodSlot4 != METRIC_MIRROR) ? aodSlot4 : slot4; }
        return METRIC_OFF;
    }

    public function getSlowComplicationMetrics() as Array<Number> {
        var used = {} as Dictionary<Number, Boolean>;
        var all = collectAllSlotMetrics();
        var result = [] as Array<Number>;
        for (var i = 0; i < all.size(); i++) {
            var m = all[i];
            if ((m == METRIC_BODY_BATTERY || m == METRIC_STRESS || m == METRIC_TEMP) && used[m] == null) {
                used[m] = true;
                result.add(m);
            }
        }
        return result;
    }

    public function usesActiveHeartRate() as Boolean {
        return headerLeft == METRIC_HEART || headerRight == METRIC_HEART ||
            slot1 == METRIC_HEART || slot2 == METRIC_HEART;
    }

    private function collectAllSlotMetrics() as Array<Number> {
        var all = [
            headerLeft, headerRight, slot1, slot2, slot3, slot4
        ] as Array<Number>;
        if (aodHeaderLeft > METRIC_OFF) { all.add(aodHeaderLeft); }
        if (aodHeaderRight > METRIC_OFF) { all.add(aodHeaderRight); }
        if (aodSlot1 > METRIC_OFF) { all.add(aodSlot1); }
        if (aodSlot2 > METRIC_OFF) { all.add(aodSlot2); }
        if (aodSlot3 > METRIC_OFF) { all.add(aodSlot3); }
        if (aodSlot4 > METRIC_OFF) { all.add(aodSlot4); }
        return all;
    }

    public static function hasProgress(metric as Number) as Boolean {
        return metric >= METRIC_STEPS && metric <= METRIC_STRESS;
    }

    public static function setProp(key as String, value as Properties.ValueType) as Void {
        try {
            Properties.setValue(key, value);
        } catch (e instanceof Lang.Exception) {
        }
    }

    public static function mixColor(c1 as Number, c2 as Number, t as Float) as Number {
        var r1 = (c1 >> 16) & 0xFF;
        var g1 = (c1 >> 8) & 0xFF;
        var b1 = c1 & 0xFF;
        var r2 = (c2 >> 16) & 0xFF;
        var g2 = (c2 >> 8) & 0xFF;
        var b2 = c2 & 0xFF;
        var inv = 1.0f - t;
        var r = ((r1 * inv) + (r2 * t) + 0.5f).toNumber();
        var g = ((g1 * inv) + (g2 * t) + 0.5f).toNumber();
        var b = ((b1 * inv) + (b2 * t) + 0.5f).toNumber();
        return ((r & 0xFF) << 16) | ((g & 0xFF) << 8) | (b & 0xFF);
    }

    public static function makeAlphaColor(rgb as Number, alpha as Number) as Number {
        var r = (rgb >> 16) & 0xFF;
        var g = (rgb >> 8) & 0xFF;
        var b = rgb & 0xFF;
        return Graphics.createColor(alpha & 0xFF, r, g, b);
    }

    private function readNumber(key as String, defVal as Number, minVal as Number, maxVal as Number) as Number {
        try {
            var raw = Properties.getValue(key);
            var n = null;
            if (raw instanceof Lang.Number) {
                n = raw as Number;
            } else if (raw instanceof Lang.String) {
                n = (raw as String).toNumber();
            } else if (raw instanceof Lang.Float) {
                n = (raw as Float).toNumber();
            } else if (raw instanceof Lang.Long) {
                n = (raw as Long).toNumber();
            }
            if (n instanceof Lang.Number) {
                var num = n as Number;
                if (num < minVal) { return minVal; }
                if (num > maxVal) { return maxVal; }
                return num;
            }
        } catch (e instanceof Lang.Exception) {
        }
        return defVal;
    }

    private function readBoolean(key as String, defVal as Boolean) as Boolean {
        try {
            var raw = Properties.getValue(key);
            if (raw instanceof Lang.Boolean) {
                return raw as Boolean;
            }
        } catch (e instanceof Lang.Exception) {
        }
        return defVal;
    }
}
