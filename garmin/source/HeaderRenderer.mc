import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

class HeaderRenderer {
    public static const LINE_Y as Number = 123;
    public static const LEFT_X as Number = 146;
    public static const RIGHT_X as Number = 308;
    public static const CENTER_X as Number = 227;

    private static const ICON_GAP as Number = 3;
    private static const SM_SIZE as Number = 18;
    private static const AOD_SIZE as Number = 20;
    private static const HIT_HALF_W as Number = 54;
    private static const HIT_HALF_H as Number = 15;

    private static const SM_ICON_IDS as Array<ResourceId?> = [
        null,
        Rez.Drawables.icon_steps_sm,
        Rez.Drawables.icon_battery_sm,
        Rez.Drawables.icon_body_battery_sm,
        Rez.Drawables.icon_floors_sm,
        Rez.Drawables.icon_active_min_sm,
        Rez.Drawables.icon_stress_sm,
        Rez.Drawables.icon_heart_sm,
        Rez.Drawables.icon_temp_sm,
        Rez.Drawables.icon_date_sm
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

    private var _smCache as Dictionary<Number, BitmapReference>;
    private var _aodCache as Dictionary<Number, BitmapReference>;
    private var _widthTexts as Array<String>;
    private var _widthPx as Array<Number>;
    private var _fadeTintOpts as { :tintColor as Graphics.ColorType };

    public function initialize() {
        _smCache = {} as Dictionary<Number, BitmapReference>;
        _aodCache = {} as Dictionary<Number, BitmapReference>;
        _widthTexts = ["", ""];
        _widthPx = [0, 0];
        _fadeTintOpts = { :tintColor => 0xFF5800 };
    }

    public function releaseAllResources() as Void {
        _smCache = {} as Dictionary<Number, BitmapReference>;
        _aodCache = {} as Dictionary<Number, BitmapReference>;
        _widthTexts[0] = "";
        _widthTexts[1] = "";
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
        var leftMetric = settings.getHeaderLeft(isSleeping);
        var rightMetric = settings.getHeaderRight(isSleeping);
        var hasLeft = (leftMetric > NixieSettings.METRIC_OFF);
        var hasRight = (rightMetric > NixieSettings.METRIC_OFF);
        if (!hasLeft && !hasRight) {
            return;
        }

        var cy = LINE_Y + dy;
        if (hasLeft && hasRight) {
            drawHeaderItem(dc, font, leftMetric, LEFT_X + dx, cy, settings, data, isSleeping, 0, fadeRatio);
            drawHeaderItem(dc, font, rightMetric, RIGHT_X + dx, cy, settings, data, isSleeping, 1, fadeRatio);
        } else if (hasLeft) {
            drawHeaderItem(dc, font, leftMetric, CENTER_X + dx, cy, settings, data, isSleeping, 0, fadeRatio);
        } else {
            drawHeaderItem(dc, font, rightMetric, CENTER_X + dx, cy, settings, data, isSleeping, 1, fadeRatio);
        }
    }

    public function hitTest(x as Number, y as Number, settings as NixieSettings) as Number {
        var dy = y - LINE_Y;
        if (dy < -HIT_HALF_H || dy > HIT_HALF_H) {
            return NixieSettings.METRIC_OFF;
        }
        var leftMetric = settings.headerLeft;
        var rightMetric = settings.headerRight;
        var hasLeft = (leftMetric > NixieSettings.METRIC_OFF);
        var hasRight = (rightMetric > NixieSettings.METRIC_OFF);

        if (hasLeft && hasRight) {
            var dLeft = x - LEFT_X;
            if (dLeft >= -HIT_HALF_W && dLeft <= HIT_HALF_W) {
                return leftMetric;
            }
            var dRight = x - RIGHT_X;
            if (dRight >= -HIT_HALF_W && dRight <= HIT_HALF_W) {
                return rightMetric;
            }
        } else if (hasLeft || hasRight) {
            var dCenter = x - CENTER_X;
            if (dCenter >= -HIT_HALF_W && dCenter <= HIT_HALF_W) {
                return hasLeft ? leftMetric : rightMetric;
            }
        }
        return NixieSettings.METRIC_OFF;
    }

    private function drawHeaderItem(
        dc as Dc,
        font as FontResource,
        metric as Number,
        cx as Number,
        cy as Number,
        settings as NixieSettings,
        data as DataService,
        isSleeping as Boolean,
        slotSide as Number,
        fadeRatio as Float
    ) as Void {
        var snap = data.getMetricData(metric, settings);
        var textColor = isSleeping ? settings.aodColorHex : settings.headerTextHex;
        var tintOpts = isSleeping ? settings.aodTintOpts : settings.widgetIconTintOpts;
        if (isSleeping && fadeRatio < 0.99f) {
            textColor = NixieSettings.mixColor(0x000000, settings.aodColorHex, fadeRatio);
            _fadeTintOpts[:tintColor] = textColor;
            tintOpts = _fadeTintOpts;
        }

        if (metric == NixieSettings.METRIC_DATE) {
            dc.setColor(textColor, Graphics.COLOR_TRANSPARENT);
            dc.drawText(cx, cy, font, snap.value, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
            return;
        }

        var iconSize = isSleeping ? AOD_SIZE : SM_SIZE;
        var iconRef = loadIcon(metric, isSleeping);
        var textW = _widthPx[slotSide];
        if (!snap.value.equals(_widthTexts[slotSide])) {
            textW = dc.getTextWidthInPixels(snap.value, font);
            _widthTexts[slotSide] = snap.value;
            _widthPx[slotSide] = textW;
        }

        var totalW = iconSize + ICON_GAP + textW;
        var startX = cx - (totalW / 2);

        if (iconRef != null) {
            dc.drawBitmap2(startX, cy - (iconSize / 2), iconRef, tintOpts);
        }

        dc.setColor(textColor, Graphics.COLOR_TRANSPARENT);
        dc.drawText(
            startX + iconSize + ICON_GAP,
            cy,
            font,
            snap.value,
            Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER
        );
    }

    private function loadIcon(metric as Number, isSleeping as Boolean) as BitmapReference? {
        if (metric < 1 || metric > 9) {
            return null;
        }
        if (isSleeping) {
            var cachedAod = _aodCache[metric];
            if (cachedAod != null) {
                return cachedAod;
            }
            var resId = AOD_ICON_IDS[metric];
            if (resId == null) {
                return null;
            }
            var bmp = WatchUi.loadResource(resId) as BitmapReference;
            _aodCache[metric] = bmp;
            return bmp;
        }
        var cachedSm = _smCache[metric];
        if (cachedSm != null) {
            return cachedSm;
        }
        var smId = SM_ICON_IDS[metric];
        if (smId == null) {
            return null;
        }
        var smBmp = WatchUi.loadResource(smId) as BitmapReference;
        _smCache[metric] = smBmp;
        return smBmp;
    }
}
