import Toybox.Lang;
import Toybox.WatchUi;

module NixieMenuLabels {
    const COLOR_IDS as Array<ResourceId> = [
        Rez.Strings.ColorAmber,
        Rez.Strings.ColorCrimson,
        Rez.Strings.ColorEmerald,
        Rez.Strings.ColorCyan,
        Rez.Strings.ColorViolet,
        Rez.Strings.ColorTungsten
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

    const DATE_FORMAT_IDS as Array<ResourceId> = [
        Rez.Strings.DateDowDay,
        Rez.Strings.DateDayMon,
        Rez.Strings.DateMonDay
    ];

    const METRIC_IDS as Array<ResourceId> = [
        Rez.Strings.MetricOff,
        Rez.Strings.MetricSteps,
        Rez.Strings.MetricBattery,
        Rez.Strings.MetricBodyBattery,
        Rez.Strings.MetricFloors,
        Rez.Strings.MetricActiveMin,
        Rez.Strings.MetricStress,
        Rez.Strings.MetricHeart,
        Rez.Strings.MetricTemp,
        Rez.Strings.MetricDate
    ];

    const ARC_METRIC_IDS as Array<ResourceId> = [
        Rez.Strings.MetricOff,
        Rez.Strings.MetricSteps,
        Rez.Strings.MetricBattery,
        Rez.Strings.MetricBodyBattery,
        Rez.Strings.MetricFloors,
        Rez.Strings.MetricActiveMin,
        Rez.Strings.MetricStress
    ];

    function labelFor(ids as Array<ResourceId>, index as Number) as String {
        if (index < 0 || index >= ids.size()) {
            return "";
        }
        return WatchUi.loadResource(ids[index]) as String;
    }
}

class NixieSettingsMenu extends WatchUi.Menu2 {
    public function initialize(settings as NixieSettings) {
        Menu2.initialize({ :title => Rez.Strings.AppName });

        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetLampColor,
            NixieMenuLabels.labelFor(NixieMenuLabels.COLOR_IDS, settings.lampColor),
            "lampColor",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetWidgetAccent,
            NixieMenuLabels.labelFor(NixieMenuLabels.ACCENT_IDS, settings.widgetAccent),
            "widgetAccent",
            null
        ));
        var toggleSub as { :enabled as String or ResourceId or Null, :disabled as String or ResourceId or Null } = {
            :enabled => Rez.Strings.OptOn,
            :disabled => Rez.Strings.OptOff
        };
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetDialBackdrop,
            toggleSub,
            "showDialBackdrop",
            settings.showDialBackdrop,
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetTimeFormat,
            NixieMenuLabels.labelFor(NixieMenuLabels.TIME_FORMAT_IDS, settings.timeFormat),
            "timeFormat",
            null
        ));
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetLeadingZero,
            toggleSub,
            "leadingZero",
            settings.leadingZero,
            null
        ));
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetColonBlink,
            toggleSub,
            "colonBlink",
            settings.colonBlink,
            null
        ));
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetWakeAnim,
            toggleSub,
            "wakeAnim",
            settings.wakeAnim,
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetDateFormat,
            NixieMenuLabels.labelFor(NixieMenuLabels.DATE_FORMAT_IDS, settings.dateFormat),
            "dateFormat",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetHeaderLeft,
            NixieMenuLabels.labelFor(NixieMenuLabels.METRIC_IDS, settings.headerLeft),
            "headerLeft",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetHeaderRight,
            NixieMenuLabels.labelFor(NixieMenuLabels.METRIC_IDS, settings.headerRight),
            "headerRight",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetSlot1,
            NixieMenuLabels.labelFor(NixieMenuLabels.METRIC_IDS, settings.slot1),
            "slot1",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetSlot2,
            NixieMenuLabels.labelFor(NixieMenuLabels.METRIC_IDS, settings.slot2),
            "slot2",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetSlot3,
            NixieMenuLabels.labelFor(NixieMenuLabels.ARC_METRIC_IDS, settings.slot3),
            "slot3",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetSlot4,
            NixieMenuLabels.labelFor(NixieMenuLabels.ARC_METRIC_IDS, settings.slot4),
            "slot4",
            null
        ));
        addItem(new WatchUi.ToggleMenuItem(
            Rez.Strings.SetAodMirror,
            toggleSub,
            "aodMirrorActive",
            settings.aodMirrorActive,
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.MenuAodSlots,
            settings.aodMirrorActive ? Rez.Strings.SubMirroringActive : Rez.Strings.SubCustom,
            "aodSlotsMenu",
            null
        ));
    }
}

class NixieAodSlotsMenu extends WatchUi.Menu2 {
    public function initialize(settings as NixieSettings) {
        Menu2.initialize({ :title => Rez.Strings.MenuAodSlotsTitle });

        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetAodHeaderLeft,
            NixieMenuLabels.labelFor(NixieMenuLabels.METRIC_IDS, settings.aodHeaderLeft),
            "aodHeaderLeft",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetAodHeaderRight,
            NixieMenuLabels.labelFor(NixieMenuLabels.METRIC_IDS, settings.aodHeaderRight),
            "aodHeaderRight",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetAodSlot1,
            NixieMenuLabels.labelFor(NixieMenuLabels.METRIC_IDS, settings.aodSlot1),
            "aodSlot1",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetAodSlot2,
            NixieMenuLabels.labelFor(NixieMenuLabels.METRIC_IDS, settings.aodSlot2),
            "aodSlot2",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetAodSlot3,
            NixieMenuLabels.labelFor(NixieMenuLabels.ARC_METRIC_IDS, settings.aodSlot3),
            "aodSlot3",
            null
        ));
        addItem(new WatchUi.MenuItem(
            Rez.Strings.SetAodSlot4,
            NixieMenuLabels.labelFor(NixieMenuLabels.ARC_METRIC_IDS, settings.aodSlot4),
            "aodSlot4",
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
            if (id.equals("aodMirrorActive")) {
                var aodIdx = _menu.findItemById("aodSlotsMenu");
                if (aodIdx >= 0) {
                    var aodItem = _menu.getItem(aodIdx);
                    if (aodItem != null) {
                        aodItem.setSubLabel(enabled ? Rez.Strings.SubMirroringActive : Rez.Strings.SubCustom);
                    }
                }
            }
            return;
        }

        if (id.equals("aodSlotsMenu")) {
            var subMenu = new NixieAodSlotsMenu(_settings);
            WatchUi.pushView(subMenu, new NixieSettingsDelegate(_settings, _app, subMenu), WatchUi.SLIDE_LEFT);
            return;
        }

        var options = optionsForKey(id);
        if (options != null) {
            var picker = new WatchUi.Menu2({ :title => item.getLabel() });
            for (var i = 0; i < options.size(); i++) {
                picker.addItem(new WatchUi.MenuItem(options[i], null, i, null));
            }
            var currentIdx = _settings.getOptionValue(id);
            if (currentIdx >= 0 && currentIdx < options.size()) {
                picker.setFocus(currentIdx);
            }
            WatchUi.pushView(
                picker,
                new NixieOptionPickerDelegate(id, item, options, _app),
                WatchUi.SLIDE_LEFT
            );
        }
    }

    public function onBack() as Void {
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }

    private function optionsForKey(key as String) as Array<ResourceId>? {
        if (key.equals("lampColor")) { return NixieMenuLabels.COLOR_IDS; }
        if (key.equals("widgetAccent")) { return NixieMenuLabels.ACCENT_IDS; }
        if (key.equals("timeFormat")) { return NixieMenuLabels.TIME_FORMAT_IDS; }
        if (key.equals("dateFormat")) { return NixieMenuLabels.DATE_FORMAT_IDS; }
        if (key.equals("slot3") || key.equals("slot4") || key.equals("aodSlot3") || key.equals("aodSlot4")) {
            return NixieMenuLabels.ARC_METRIC_IDS;
        }
        if (key.equals("headerLeft") || key.equals("headerRight") ||
            key.equals("slot1") || key.equals("slot2") ||
            key.equals("aodHeaderLeft") || key.equals("aodHeaderRight") ||
            key.equals("aodSlot1") || key.equals("aodSlot2")) {
            return NixieMenuLabels.METRIC_IDS;
        }
        return null;
    }
}

class NixieOptionPickerDelegate extends WatchUi.Menu2InputDelegate {
    private var _propKey as String;
    private var _parentItem as WatchUi.MenuItem;
    private var _options as Array<ResourceId>;
    private var _app as NixieApp;

    public function initialize(
        propKey as String,
        parentItem as WatchUi.MenuItem,
        options as Array<ResourceId>,
        app as NixieApp
    ) {
        Menu2InputDelegate.initialize();
        _propKey = propKey;
        _parentItem = parentItem;
        _options = options;
        _app = app;
    }

    public function onSelect(item as WatchUi.MenuItem) as Void {
        var idx = item.getId() as Number;
        NixieSettings.setProp(_propKey, idx);
        _parentItem.setSubLabel(NixieMenuLabels.labelFor(_options, idx));
        _app.onSettingsChanged();
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }

    public function onBack() as Void {
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }
}
