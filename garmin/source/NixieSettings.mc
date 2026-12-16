import Toybox.Application.Properties;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;

class NixieSettings {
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
        0xFF5800,
        0xFF2A2A,
        0x2BFFB8,
        0x38D9FF,
        0xC44DFF,
        0xFFF2D6
    ];

    public var lampColor as Number = 0;
    public var widgetAccent as Number = 0;
    public var showDialBackdrop as Boolean = true;
    public var timeFormat as Number = 0;
    public var leadingZero as Boolean = true;
    public var colonBlink as Boolean = false;
    public var wakeAnim as Boolean = true;
    public var headerLeft as Number = METRIC_DATE;
    public var headerRight as Number = METRIC_TEMP;
    public var dateFormat as Number = 0;
    public var slot1 as Number = METRIC_STEPS;
    public var slot2 as Number = METRIC_BATTERY;
    public var slot3 as Number = METRIC_BODY_BATTERY;
    public var slot4 as Number = METRIC_STRESS;
    public var aodMirrorActive as Boolean = true;
    public var aodHeaderLeft as Number = METRIC_DATE;
    public var aodHeaderRight as Number = METRIC_TEMP;
    public var aodSlot1 as Number = METRIC_STEPS;
    public var aodSlot2 as Number = METRIC_BATTERY;
    public var aodSlot3 as Number = METRIC_BODY_BATTERY;
    public var aodSlot4 as Number = METRIC_STRESS;

    public var lampColorHex as Number = 0xFF5800;
    public var wireTintHex as Number = 0xFF7518;
    public var digitTintHex as Number = 0xFFA54D;
    public var headerTextHex as Number = 0xFF8943;
    public var widgetAccentHex as Number = 0xFF8747;
    public var widgetAccentOpaqueArgb as Number = 0xFFFF8747;
    public var widgetTrackHex as Number = 0x290E00;
    public var widgetTrackOpaqueArgb as Number = 0xFF290E00;
    public var widgetHaloArgb as Number = 0x40FF5800;
    public var aodColorHex as Number = 0x4D1A00;
    public var aodColorOpaqueArgb as Number = 0xFF4D1A00;

    public var lampTintOpts as { :tintColor as Graphics.ColorType };
    public var widgetIconTintOpts as { :tintColor as Graphics.ColorType };
    public var digitTintOpts as { :tintColor as Graphics.ColorType };
    public var wireTintOpts as { :tintColor as Graphics.ColorType };
    public var aodTintOpts as { :tintColor as Graphics.ColorType };

    public var is24Hour as Boolean = true;
    public var isStatuteTemp as Boolean = false;

    public function initialize() {
        lampTintOpts = { :tintColor => lampColorHex };
        widgetIconTintOpts = { :tintColor => lampColorHex };
        digitTintOpts = { :tintColor => digitTintHex };
        wireTintOpts = { :tintColor => wireTintHex };
        aodTintOpts = { :tintColor => aodColorHex };
        load();
    }

    public function load() as Void {
        lampColor = readNumber("lampColor", 0, 0, 5);
        widgetAccent = readNumber("widgetAccent", 0, 0, 1);
        showDialBackdrop = readBoolean("showDialBackdrop", true);
        timeFormat = readNumber("timeFormat", 0, 0, 2);
        leadingZero = readBoolean("leadingZero", true);
        colonBlink = readBoolean("colonBlink", false);
        wakeAnim = readBoolean("wakeAnim", true);
        headerLeft = readNumber("headerLeft", METRIC_DATE, 0, 9);
        headerRight = readNumber("headerRight", METRIC_TEMP, 0, 9);
        dateFormat = readNumber("dateFormat", 0, 0, 2);
        slot1 = readNumber("slot1", METRIC_STEPS, 0, 9);
        slot2 = readNumber("slot2", METRIC_BATTERY, 0, 9);
        slot3 = readNumber("slot3", METRIC_BODY_BATTERY, 0, 6);
        slot4 = readNumber("slot4", METRIC_STRESS, 0, 6);
        aodMirrorActive = readBoolean("aodMirrorActive", true);
        aodHeaderLeft = readNumber("aodHeaderLeft", METRIC_DATE, 0, 9);
        aodHeaderRight = readNumber("aodHeaderRight", METRIC_TEMP, 0, 9);
        aodSlot1 = readNumber("aodSlot1", METRIC_STEPS, 0, 9);
        aodSlot2 = readNumber("aodSlot2", METRIC_BATTERY, 0, 9);
        aodSlot3 = readNumber("aodSlot3", METRIC_BODY_BATTERY, 0, 6);
        aodSlot4 = readNumber("aodSlot4", METRIC_STRESS, 0, 6);
        migrateWidgetDefaults();
        recomputeColors();
        refreshDeviceSettings();
    }

    private function migrateWidgetDefaults() as Void {
        var defaultsVersion = readNumber("widgetDefaultsVersion", 0, 0, 2);
        if (defaultsVersion >= 2) {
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
                if (aodMirrorActive && aodSlot1 == METRIC_OFF && aodSlot2 == METRIC_OFF &&
                    aodSlot3 == METRIC_OFF && aodSlot4 == METRIC_OFF) {
                    aodSlot1 = METRIC_STEPS;
                    aodSlot2 = METRIC_BATTERY;
                    aodSlot3 = METRIC_BODY_BATTERY;
                    aodSlot4 = METRIC_STRESS;
                    setProp("aodSlot1", aodSlot1);
                    setProp("aodSlot2", aodSlot2);
                    setProp("aodSlot3", aodSlot3);
                    setProp("aodSlot4", aodSlot4);
                }
                showDialBackdrop = true;
                leadingZero = true;
                setProp("showDialBackdrop", true);
                setProp("leadingZero", true);
            }
        }

        setProp("widgetDefaultsVersion", 2);
    }

    public function refreshDeviceSettings() as Void {
        var dev = System.getDeviceSettings();
        is24Hour = dev.is24Hour;
        isStatuteTemp = (dev.temperatureUnits == System.UNIT_STATUTE);
    }

    private function recomputeColors() as Void {
        lampColorHex = LAMP_COLORS[lampColor];
        wireTintHex = mixColor(lampColorHex, 0xFFAA44, 0.35f);
        digitTintHex = mixColor(lampColorHex, 0xFFE08A, 0.56f);
        headerTextHex = mixColor(lampColorHex, 0xFFF0D2, 0.32f);
        var accentBase = (widgetAccent == 1) ? 0xB0B6BE : lampColorHex;
        widgetAccentHex = (widgetAccent == 1) ? 0xB0B6BE : mixColor(lampColorHex, 0xFFFFFF, 0.28f);
        widgetAccentOpaqueArgb = makeAlphaColor(widgetAccentHex, 255);
        widgetTrackHex = mixColor(accentBase, 0x000000, 0.84f);
        widgetTrackOpaqueArgb = makeAlphaColor(widgetTrackHex, 255);
        widgetHaloArgb = makeAlphaColor(accentBase, 64);
        aodColorHex = mixColor(lampColorHex, 0x000000, 0.70f);
        aodColorOpaqueArgb = makeAlphaColor(aodColorHex, 255);

        lampTintOpts = { :tintColor => lampColorHex };
        widgetIconTintOpts = { :tintColor => accentBase };
        digitTintOpts = { :tintColor => digitTintHex };
        wireTintOpts = { :tintColor => wireTintHex };
        aodTintOpts = { :tintColor => aodColorHex };
    }

    public function getOptionValue(key as String) as Number {
        if (key.equals("lampColor")) { return lampColor; }
        if (key.equals("widgetAccent")) { return widgetAccent; }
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
        return (isSleeping && !aodMirrorActive) ? aodHeaderLeft : headerLeft;
    }

    public function getHeaderRight(isSleeping as Boolean) as Number {
        return (isSleeping && !aodMirrorActive) ? aodHeaderRight : headerRight;
    }

    public function getSlot(slotIndex as Number, isSleeping as Boolean) as Number {
        var useAod = isSleeping && !aodMirrorActive;
        if (slotIndex == 1) { return useAod ? aodSlot1 : slot1; }
        if (slotIndex == 2) { return useAod ? aodSlot2 : slot2; }
        if (slotIndex == 3) { return useAod ? aodSlot3 : slot3; }
        if (slotIndex == 4) { return useAod ? aodSlot4 : slot4; }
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
        if (!aodMirrorActive) {
            all.add(aodHeaderLeft);
            all.add(aodHeaderRight);
            all.add(aodSlot1);
            all.add(aodSlot2);
            all.add(aodSlot3);
            all.add(aodSlot4);
        }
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
