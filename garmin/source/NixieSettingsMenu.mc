import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

module NixieMenuLabels {
    const COLOR_IDS as Array<ResourceId> = [
        Rez.Strings.ColorAmber,
        Rez.Strings.ColorCrimson,
        Rez.Strings.ColorEmerald,
        Rez.Strings.ColorCyan,
        Rez.Strings.ColorViolet,
        Rez.Strings.ColorTungsten,
        Rez.Strings.ColorFlame,
        Rez.Strings.ColorGold,
        Rez.Strings.ColorLemon,
        Rez.Strings.ColorLime,
        Rez.Strings.ColorMint,
        Rez.Strings.ColorTeal,
        Rez.Strings.ColorCobalt,
        Rez.Strings.ColorIndigo,
        Rez.Strings.ColorMagenta,
        Rez.Strings.ColorCoral,
        Rez.Strings.ColorIvory,
        Rez.Strings.ColorSilver
    ];

    const ACTIVE_BRIGHT_IDS as Array<ResourceId> = [
        Rez.Strings.ActiveBrightSoft,
        Rez.Strings.ActiveBrightBalanced,
        Rez.Strings.ActiveBrightVivid
    ];

    const IDLE_DIM_IDS as Array<ResourceId> = [
        Rez.Strings.IdleDimOff,
        Rez.Strings.IdleDim5s,
        Rez.Strings.IdleDim8s
    ];

    const AOD_BRIGHT_IDS as Array<ResourceId> = [
        Rez.Strings.AodBrightNight,
        Rez.Strings.AodBrightLow,
        Rez.Strings.AodBrightMed,
        Rez.Strings.AodBrightHigh
    ];

    const ACCENT_IDS as Array<ResourceId> = [
        Rez.Strings.AccentLamp,
        Rez.Strings.AccentSilver
    ];

    const TIME_FORMAT_IDS as Array<ResourceId> = [
        Rez.Strings.TimeSystem,
        Rez.Strings.Time12h,
        Rez.Strings.Time24h
    ];

    const CLOCK_SIZE_IDS as Array<ResourceId> = [
        Rez.Strings.ClockSizeStandard,
        Rez.Strings.ClockSizeLarge,
        Rez.Strings.ClockSizeMax
    ];

    const DIGIT_WIDTH_IDS as Array<ResourceId> = [
        Rez.Strings.DigitWidth100,
        Rez.Strings.DigitWidth115,
        Rez.Strings.DigitWidth130
    ];

    const DATE_FORMAT_IDS as Array<ResourceId> = [
        Rez.Strings.DateSystem,
        Rez.Strings.DateDowDay,
        Rez.Strings.DateDayMon,
        Rez.Strings.DateMonDay,
        Rez.Strings.DateDowDayMon,
        Rez.Strings.DateDowMonDay
    ];

    const METRIC_VALUES as Array<Number> = [
        NixieSettings.METRIC_OFF,
        NixieSettings.METRIC_STEPS,
        NixieSettings.METRIC_DATE,
        NixieSettings.METRIC_TEMP,
        NixieSettings.METRIC_BODY_BATTERY,
        NixieSettings.METRIC_BATTERY,
        NixieSettings.METRIC_STRESS,
        NixieSettings.METRIC_FLOORS,
        NixieSettings.METRIC_HEART,
        NixieSettings.METRIC_ACTIVE_MIN
    ];

    const METRIC_IDS as Array<ResourceId> = [
        Rez.Strings.MetricOff,
        Rez.Strings.MetricSteps,
        Rez.Strings.MetricDate,
        Rez.Strings.MetricTemp,
        Rez.Strings.MetricBodyBattery,
        Rez.Strings.MetricBattery,
        Rez.Strings.MetricStress,
        Rez.Strings.MetricFloors,
        Rez.Strings.MetricHeart,
        Rez.Strings.MetricActiveMin
    ];

    const ARC_METRIC_VALUES as Array<Number> = [
        NixieSettings.METRIC_OFF,
        NixieSettings.METRIC_STEPS,
        NixieSettings.METRIC_BODY_BATTERY,
        NixieSettings.METRIC_BATTERY,
        NixieSettings.METRIC_STRESS,
        NixieSettings.METRIC_FLOORS,
        NixieSettings.METRIC_ACTIVE_MIN
    ];

    const ARC_METRIC_IDS as Array<ResourceId> = [
        Rez.Strings.MetricOff,
        Rez.Strings.MetricSteps,
        Rez.Strings.MetricBodyBattery,
        Rez.Strings.MetricBattery,
        Rez.Strings.MetricStress,
        Rez.Strings.MetricFloors,
        Rez.Strings.MetricActiveMin
    ];

    const AOD_METRIC_VALUES as Array<Number> = [
        NixieSettings.METRIC_MIRROR,
        NixieSettings.METRIC_OFF,
        NixieSettings.METRIC_STEPS,
        NixieSettings.METRIC_DATE,
        NixieSettings.METRIC_TEMP,
        NixieSettings.METRIC_BODY_BATTERY,
        NixieSettings.METRIC_BATTERY,
        NixieSettings.METRIC_STRESS,
        NixieSettings.METRIC_FLOORS,
        NixieSettings.METRIC_HEART,
        NixieSettings.METRIC_ACTIVE_MIN
    ];

    const AOD_METRIC_IDS as Array<ResourceId> = [
        Rez.Strings.MetricMirrorActive,
        Rez.Strings.MetricOff,
        Rez.Strings.MetricSteps,
        Rez.Strings.MetricDate,
        Rez.Strings.MetricTemp,
        Rez.Strings.MetricBodyBattery,
        Rez.Strings.MetricBattery,
        Rez.Strings.MetricStress,
        Rez.Strings.MetricFloors,
        Rez.Strings.MetricHeart,
        Rez.Strings.MetricActiveMin
    ];

    const AOD_ARC_METRIC_VALUES as Array<Number> = [
        NixieSettings.METRIC_MIRROR,
        NixieSettings.METRIC_OFF,
        NixieSettings.METRIC_STEPS,
        NixieSettings.METRIC_BODY_BATTERY,
        NixieSettings.METRIC_BATTERY,
        NixieSettings.METRIC_STRESS,
        NixieSettings.METRIC_FLOORS,
        NixieSettings.METRIC_ACTIVE_MIN
    ];

    const AOD_ARC_METRIC_IDS as Array<ResourceId> = [
        Rez.Strings.MetricMirrorActive,
        Rez.Strings.MetricOff,
        Rez.Strings.MetricSteps,
        Rez.Strings.MetricBodyBattery,
        Rez.Strings.MetricBattery,
        Rez.Strings.MetricStress,
        Rez.Strings.MetricFloors,
        Rez.Strings.MetricActiveMin
    ];

    function labelFor(ids as Array<ResourceId>, index as Number) as String {
        if (index < 0 || index >= ids.size()) {
            return "";
        }
        return WatchUi.loadResource(ids[index]) as String;
    }

    function indexOfValue(values as Array<Number>, targetVal as Number) as Number {
        for (var i = 0; i < values.size(); i++) {
            if (values[i] == targetVal) {
                return i;
            }
        }
        return 0;
    }

    function metricLabel(values as Array<Number>, ids as Array<ResourceId>, metricVal as Number) as String {
        return labelFor(ids, indexOfValue(values, metricVal));
    }
}

class NixieColorTitle extends WatchUi.Drawable {
    private var _title as String;

    public function initialize(title as String) {
        Drawable.initialize({});
        _title = title;
    }

    public function draw(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(
            dc.getWidth() / 2,
            dc.getHeight() / 2,
            Graphics.FONT_SMALL,
            _title,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER
        );
    }
}

class NixieColorMenuItem extends WatchUi.CustomMenuItem {
    private var _label as String;
    private var _colorHex as Number;
    private var _isCurrent as Boolean;

    public function initialize(idx as Number, label as String, colorHex as Number, isCurrent as Boolean) {
        CustomMenuItem.initialize(idx, {});
        _label = label;
        _colorHex = colorHex;
        _isCurrent = isCurrent;
    }

    public function draw(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var selected = isFocused();

        dc.setAntiAlias(true);
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();

        if (selected) {
            dc.setColor(0x181C24, Graphics.COLOR_BLACK);
            dc.fillRoundedRectangle(8, 3, w - 16, h - 6, 12);
            dc.setPenWidth(2);
            dc.setColor(_colorHex, Graphics.COLOR_TRANSPARENT);
            dc.drawRoundedRectangle(8, 3, w - 16, h - 6, 12);
        }

        var swatchX = 42;
        var cy = h / 2;
        dc.setColor(_colorHex, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(swatchX, cy, 13);
        dc.setPenWidth(1);
        dc.setColor(selected ? Graphics.COLOR_WHITE : 0x555B66, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(swatchX, cy, 15);

        dc.setColor(selected ? Graphics.COLOR_WHITE : 0xC8CDD6, Graphics.COLOR_TRANSPARENT);
        dc.drawText(
            70,
            cy,
            selected ? Graphics.FONT_SMALL : Graphics.FONT_TINY,
            _label,
            Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER
        );

        if (_isCurrent) {
            dc.setPenWidth(2);
            dc.setColor(_colorHex, Graphics.COLOR_TRANSPARENT);
            dc.drawCircle(w - 30, cy, 7);
            dc.fillCircle(w - 30, cy, 4);
        }
        dc.setPenWidth(1);
    }
}

class NixieSettingsMenu extends WatchUi.Menu2 {
    private var _settings as NixieSettings;

    public function initialize(settings as NixieSettings) {
        Menu2.initialize({ :title => Rez.Strings.AppName });
        _settings = settings;

        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetLampColor,
            NixieMenuLabels.labelFor(NixieMenuLabels.COLOR_IDS, settings.lampColor),
            "lampColor",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.MenuData,
            null,
            "slotsMenu",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetWidgetAccent,
            NixieMenuLabels.labelFor(NixieMenuLabels.ACCENT_IDS, settings.widgetAccent),
            "widgetAccent",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.MenuAlwaysOn,
            NixieMenuLabels.labelFor(NixieMenuLabels.AOD_BRIGHT_IDS, settings.aodBrightness),
            "alwaysOnMenu",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.MenuStyle,
            NixieMenuLabels.labelFor(NixieMenuLabels.TIME_FORMAT_IDS, settings.timeFormat),
            "styleMenu",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.ResetDefaults,
            null,
            "resetDefaults",
            null
        ));
    }

    public function onShow() as Void {
        Menu2.onShow();
        refreshSubLabels();
    }

    public function refreshSubLabels() as Void {
        setSubLabelFor("lampColor", NixieMenuLabels.labelFor(NixieMenuLabels.COLOR_IDS, _settings.lampColor));
        setSubLabelFor("widgetAccent", NixieMenuLabels.labelFor(NixieMenuLabels.ACCENT_IDS, _settings.widgetAccent));
        setSubLabelFor("alwaysOnMenu", NixieMenuLabels.labelFor(NixieMenuLabels.AOD_BRIGHT_IDS, _settings.aodBrightness));
        setSubLabelFor("styleMenu", NixieMenuLabels.labelFor(NixieMenuLabels.TIME_FORMAT_IDS, _settings.timeFormat));
    }

    private function setSubLabelFor(id as String, label as String) as Void {
        var idx = findItemById(id);
        if (idx >= 0) {
            var item = getItem(idx);
            if (item != null) {
                item.setSubLabel(label);
            }
        }
    }
}

class NixieAlwaysOnMenu extends WatchUi.Menu2 {
    public function initialize(settings as NixieSettings) {
        Menu2.initialize({ :title => Rez.Strings.MenuAlwaysOn });

        var toggleSub = {
            :enabled => Rez.Strings.OptOn,
            :disabled => Rez.Strings.OptOff
        };

        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetAodBrightness,
            NixieMenuLabels.labelFor(NixieMenuLabels.AOD_BRIGHT_IDS, settings.aodBrightness),
            "aodBrightness",
            null
        ));
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetAodDndDim,
            toggleSub,
            "aodDndDim",
            settings.aodDndDim,
            null
        ));
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetAodBurnInShift,
            toggleSub,
            "aodBurnInShift",
            settings.aodBurnInShift,
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.MenuAodData,
            null,
            "aodSlotsMenu",
            null
        ));
    }
}

class NixieStyleMenu extends WatchUi.Menu2 {
    public function initialize(settings as NixieSettings) {
        Menu2.initialize({ :title => Rez.Strings.MenuStyle });

        var toggleSub = {
            :enabled => Rez.Strings.OptOn,
            :disabled => Rez.Strings.OptOff
        };

        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetActiveBrightness,
            NixieMenuLabels.labelFor(NixieMenuLabels.ACTIVE_BRIGHT_IDS, settings.activeBrightness),
            "activeBrightness",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetIdleDim,
            NixieMenuLabels.labelFor(NixieMenuLabels.IDLE_DIM_IDS, settings.idleDimMode),
            "idleDimMode",
            null
        ));
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetWakeAnim,
            toggleSub,
            "wakeAnim",
            settings.wakeAnim,
            null
        ));
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetDialBackdrop,
            toggleSub,
            "showDialBackdrop",
            settings.showDialBackdrop,
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetClockSize,
            NixieMenuLabels.labelFor(NixieMenuLabels.CLOCK_SIZE_IDS, settings.clockSize),
            "clockSize",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetDigitWidth,
            NixieMenuLabels.labelFor(NixieMenuLabels.DIGIT_WIDTH_IDS, settings.digitWidth),
            "digitWidth",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetTimeFormat,
            NixieMenuLabels.labelFor(NixieMenuLabels.TIME_FORMAT_IDS, settings.timeFormat),
            "timeFormat",
            null
        ));
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetColonBlink,
            toggleSub,
            "colonBlink",
            settings.colonBlink,
            null
        ));
        var leadingZeroSub = {
            :enabled => Rez.Strings.OptLeadingZeroOn,
            :disabled => Rez.Strings.OptLeadingZeroOff
        };
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetLeadingZero,
            leadingZeroSub,
            "leadingZero",
            settings.leadingZero,
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetDateFormat,
            NixieMenuLabels.labelFor(NixieMenuLabels.DATE_FORMAT_IDS, settings.dateFormat),
            "dateFormat",
            null
        ));
    }
}

class NixieSlotsMenu extends WatchUi.Menu2 {
    public function initialize(settings as NixieSettings, isAod as Boolean) {
        Menu2.initialize({
            :title => isAod ? Rez.Strings.MenuAodDataTitle : Rez.Strings.MenuData
        });

        var mVals = isAod ? NixieMenuLabels.AOD_METRIC_VALUES : NixieMenuLabels.METRIC_VALUES;
        var mIds = isAod ? NixieMenuLabels.AOD_METRIC_IDS : NixieMenuLabels.METRIC_IDS;
        var aVals = isAod ? NixieMenuLabels.AOD_ARC_METRIC_VALUES : NixieMenuLabels.ARC_METRIC_VALUES;
        var aIds = isAod ? NixieMenuLabels.AOD_ARC_METRIC_IDS : NixieMenuLabels.ARC_METRIC_IDS;

        addItem(new WatchUi.MenuItem(
            Rez.Strings.SlotTopLeft,
            NixieMenuLabels.metricLabel(mVals, mIds, isAod ? settings.aodHeaderLeft : settings.headerLeft),
            isAod ? "aodHeaderLeft" : "headerLeft",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SlotTopRight,
            NixieMenuLabels.metricLabel(mVals, mIds, isAod ? settings.aodHeaderRight : settings.headerRight),
            isAod ? "aodHeaderRight" : "headerRight",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SlotTopGauge,
            NixieMenuLabels.metricLabel(mVals, mIds, isAod ? settings.aodSlot1 : settings.slot1),
            isAod ? "aodSlot1" : "slot1",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SlotBottomGauge,
            NixieMenuLabels.metricLabel(mVals, mIds, isAod ? settings.aodSlot2 : settings.slot2),
            isAod ? "aodSlot2" : "slot2",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SlotLeftArc,
            NixieMenuLabels.metricLabel(aVals, aIds, isAod ? settings.aodSlot3 : settings.slot3),
            isAod ? "aodSlot3" : "slot3",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SlotRightArc,
            NixieMenuLabels.metricLabel(aVals, aIds, isAod ? settings.aodSlot4 : settings.slot4),
            isAod ? "aodSlot4" : "slot4",
            null
        ));
    }
}

class NixieSettingsDelegate extends WatchUi.Menu2InputDelegate {
    private var _settings as NixieSettings;
    private var _app as NixieApp;
    private var _menu as WatchUi.Menu2;

    public function initialize(settings as NixieSettings, app as NixieApp, menu as WatchUi.Menu2) {
        Menu2InputDelegate.initialize();
        _settings = settings;
        _app = app;
        _menu = menu;
    }

    public function onSelect(item as WatchUi.MenuItem) as Void {
        var id = item.getId() as String;

        if (item instanceof WatchUi.ToggleMenuItem) {
            var toggle = item as WatchUi.ToggleMenuItem;
            var enabled = toggle.isEnabled();
            NixieSettings.setProp(id, enabled);
            _app.onSettingsChanged();
            return;
        }

        if (id.equals("lampColor")) {
            var titleStr = WatchUi.loadResource(Rez.Strings.SetLampColor) as String;
            var customMenu = new WatchUi.CustomMenu(58, Graphics.COLOR_BLACK, {
                :title => new NixieColorTitle(titleStr),
                :focus => _settings.lampColor
            });
            var count = NixieSettings.LAMP_COLORS.size();
            for (var i = 0; i < count; i++) {
                var cname = NixieMenuLabels.labelFor(NixieMenuLabels.COLOR_IDS, i);
                customMenu.addItem(new NixieColorMenuItem(
                    i,
                    cname,
                    NixieSettings.LAMP_COLORS[i],
                    i == _settings.lampColor
                ));
            }
            WatchUi.pushView(
                customMenu,
                new NixieColorPickerDelegate(item, _app),
                WatchUi.SLIDE_LEFT
            );
            return;
        }

        if (id.equals("slotsMenu")) {
            var slotsMenu = new NixieSlotsMenu(_settings, false);
            WatchUi.pushView(slotsMenu, new NixieSettingsDelegate(_settings, _app, slotsMenu), WatchUi.SLIDE_LEFT);
            return;
        }

        if (id.equals("alwaysOnMenu")) {
            var aodMenu = new NixieAlwaysOnMenu(_settings);
            WatchUi.pushView(aodMenu, new NixieSettingsDelegate(_settings, _app, aodMenu), WatchUi.SLIDE_LEFT);
            return;
        }

        if (id.equals("styleMenu")) {
            var styleMenu = new NixieStyleMenu(_settings);
            WatchUi.pushView(styleMenu, new NixieSettingsDelegate(_settings, _app, styleMenu), WatchUi.SLIDE_LEFT);
            return;
        }

        if (id.equals("aodSlotsMenu")) {
            var aodSlotsMenu = new NixieSlotsMenu(_settings, true);
            WatchUi.pushView(aodSlotsMenu, new NixieSettingsDelegate(_settings, _app, aodSlotsMenu), WatchUi.SLIDE_LEFT);
            return;
        }

        if (id.equals("resetDefaults")) {
            var confirmPrompt = WatchUi.loadResource(Rez.Strings.ResetConfirm) as String;
            WatchUi.pushView(
                new WatchUi.Confirmation(confirmPrompt),
                new NixieResetConfirmDelegate(_settings, _app, _menu),
                WatchUi.SLIDE_LEFT
            );
            return;
        }

        var options = optionsForKey(id);
        var values = valuesForKey(id);
        if (options != null) {
            var picker = new WatchUi.Menu2({ :title => item.getLabel() });
            for (var i = 0; i < options.size(); i++) {
                var val = (values != null) ? values[i] : i;
                picker.addItem(new WatchUi.MenuItem(options[i], null, val, null));
            }
            var currentVal = _settings.getOptionValue(id);
            var focusIdx = (values != null)
                ? NixieMenuLabels.indexOfValue(values, currentVal)
                : currentVal;
            if (focusIdx >= 0 && focusIdx < options.size()) {
                picker.setFocus(focusIdx);
            }
            WatchUi.pushView(
                picker,
                new NixieOptionPickerDelegate(id, item, options, values, _app),
                WatchUi.SLIDE_LEFT
            );
        }
    }

    public function onBack() as Void {
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }

    private function optionsForKey(key as String) as Array<ResourceId>? {
        if (key.equals("activeBrightness")) { return NixieMenuLabels.ACTIVE_BRIGHT_IDS; }
        if (key.equals("idleDimMode")) { return NixieMenuLabels.IDLE_DIM_IDS; }
        if (key.equals("aodBrightness")) { return NixieMenuLabels.AOD_BRIGHT_IDS; }
        if (key.equals("widgetAccent")) { return NixieMenuLabels.ACCENT_IDS; }
        if (key.equals("clockSize")) { return NixieMenuLabels.CLOCK_SIZE_IDS; }
        if (key.equals("digitWidth")) { return NixieMenuLabels.DIGIT_WIDTH_IDS; }
        if (key.equals("timeFormat")) { return NixieMenuLabels.TIME_FORMAT_IDS; }
        if (key.equals("dateFormat")) { return NixieMenuLabels.DATE_FORMAT_IDS; }
        if (key.equals("slot3") || key.equals("slot4")) {
            return NixieMenuLabels.ARC_METRIC_IDS;
        }
        if (key.equals("aodSlot3") || key.equals("aodSlot4")) {
            return NixieMenuLabels.AOD_ARC_METRIC_IDS;
        }
        if (key.equals("headerLeft") || key.equals("headerRight") ||
            key.equals("slot1") || key.equals("slot2")) {
            return NixieMenuLabels.METRIC_IDS;
        }
        if (key.equals("aodHeaderLeft") || key.equals("aodHeaderRight") ||
            key.equals("aodSlot1") || key.equals("aodSlot2")) {
            return NixieMenuLabels.AOD_METRIC_IDS;
        }
        return null;
    }

    private function valuesForKey(key as String) as Array<Number>? {
        if (key.equals("slot3") || key.equals("slot4")) {
            return NixieMenuLabels.ARC_METRIC_VALUES;
        }
        if (key.equals("aodSlot3") || key.equals("aodSlot4")) {
            return NixieMenuLabels.AOD_ARC_METRIC_VALUES;
        }
        if (key.equals("headerLeft") || key.equals("headerRight") ||
            key.equals("slot1") || key.equals("slot2")) {
            return NixieMenuLabels.METRIC_VALUES;
        }
        if (key.equals("aodHeaderLeft") || key.equals("aodHeaderRight") ||
            key.equals("aodSlot1") || key.equals("aodSlot2")) {
            return NixieMenuLabels.AOD_METRIC_VALUES;
        }
        return null;
    }
}

class NixieColorPickerDelegate extends WatchUi.Menu2InputDelegate {
    private var _parentItem as WatchUi.MenuItem;
    private var _app as NixieApp;

    public function initialize(parentItem as WatchUi.MenuItem, app as NixieApp) {
        Menu2InputDelegate.initialize();
        _parentItem = parentItem;
        _app = app;
    }

    public function onSelect(item as WatchUi.MenuItem) as Void {
        var idx = item.getId() as Number;
        NixieSettings.setProp("lampColor", idx);
        _parentItem.setSubLabel(NixieMenuLabels.labelFor(NixieMenuLabels.COLOR_IDS, idx));
        _app.onSettingsChanged();
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }

    public function onBack() as Void {
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }
}

class NixieOptionPickerDelegate extends WatchUi.Menu2InputDelegate {
    private var _propKey as String;
    private var _parentItem as WatchUi.MenuItem;
    private var _options as Array<ResourceId>;
    private var _values as Array<Number>?;
    private var _app as NixieApp;

    public function initialize(
        propKey as String,
        parentItem as WatchUi.MenuItem,
        options as Array<ResourceId>,
        values as Array<Number>?,
        app as NixieApp
    ) {
        Menu2InputDelegate.initialize();
        _propKey = propKey;
        _parentItem = parentItem;
        _options = options;
        _values = values;
        _app = app;
    }

    public function onSelect(item as WatchUi.MenuItem) as Void {
        var val = item.getId() as Number;
        NixieSettings.setProp(_propKey, val);
        if (_values != null) {
            _parentItem.setSubLabel(NixieMenuLabels.metricLabel(_values as Array<Number>, _options, val));
        } else {
            _parentItem.setSubLabel(NixieMenuLabels.labelFor(_options, val));
        }
        _app.onSettingsChanged();
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }

    public function onBack() as Void {
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }
}

class NixieResetConfirmDelegate extends WatchUi.ConfirmationDelegate {
    private var _settings as NixieSettings;
    private var _app as NixieApp;
    private var _menu as WatchUi.Menu2;

    public function initialize(settings as NixieSettings, app as NixieApp, menu as WatchUi.Menu2) {
        ConfirmationDelegate.initialize();
        _settings = settings;
        _app = app;
        _menu = menu;
    }

    public function onResponse(response as WatchUi.Confirm) as Boolean {
        if (response == WatchUi.CONFIRM_YES) {
            _settings.resetToDefaults();
            _app.onSettingsChanged();
            refreshRootSubLabels();
        }
        return true;
    }

    private function refreshRootSubLabels() as Void {
        updateSub("lampColor", NixieMenuLabels.labelFor(NixieMenuLabels.COLOR_IDS, _settings.lampColor));
        updateSub("widgetAccent", NixieMenuLabels.labelFor(NixieMenuLabels.ACCENT_IDS, _settings.widgetAccent));
        updateSub("alwaysOnMenu", NixieMenuLabels.labelFor(NixieMenuLabels.AOD_BRIGHT_IDS, _settings.aodBrightness));
        updateSub("styleMenu", NixieMenuLabels.labelFor(NixieMenuLabels.TIME_FORMAT_IDS, _settings.timeFormat));
    }

    private function updateSub(id as String, text as String) as Void {
        var idx = _menu.findItemById(id);
        if (idx >= 0) {
            var item = _menu.getItem(idx);
            if (item != null) {
                item.setSubLabel(text);
            }
        }
    }
}
