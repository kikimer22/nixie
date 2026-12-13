import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

class NixieView extends WatchUi.WatchFace {
    private static const AOD_ORBIT as Array<Array<Number>> = [
        [0, 0],
        [5, 7],
        [-2, -8],
        [-8, 3]
    ];

    private static const WAKE_SCRIM_ALPHAS as Array<Number> = [200, 120, 45, 0];
    private static const WAKE_FRAME_MS as Number = 65;
    private static const LIGHT_FILTER_ALPHA as Number = 7;
    private static const LIGHT_GLOW_SIZES as Array<Number> = [100, 92, 84, 76, 68, 60, 52, 44, 36, 28, 20];
    private static const LIGHT_GLOW_ALPHAS as Array<Number> = [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 4];

    private var _settings as NixieSettings;
    private var _data as DataService;
    private var _compositor as NixieCompositor;
    private var _header as HeaderRenderer;
    private var _widgets as WidgetRenderer;
    private var _font as FontResource? = null;
    private var _wakeTimer as Timer.Timer? = null;
    private var _wakeStep as Number = 3;
    private var _isSleeping as Boolean = false;
    private var _sleepStartMin as Number = -1;

    public function initialize(settings as NixieSettings, data as DataService) {
        WatchFace.initialize();
        _settings = settings;
        _data = data;
        _compositor = new NixieCompositor();
        _header = new HeaderRenderer();
        _widgets = new WidgetRenderer();
    }

    public function onLayout(dc as Dc) as Void {
        if (_font == null) {
            _font = WatchUi.loadResource(Rez.Fonts.nixie_22) as FontResource;
        }
    }

    public function onShow() as Void {
        if (_font == null) {
            _font = WatchUi.loadResource(Rez.Fonts.nixie_22) as FontResource;
        }
        _settings.refreshDeviceSettings();
        _data.setSleeping(_isSleeping, _settings);
        _compositor.markDirty();
    }

    public function onHide() as Void {
        stopWakeTimer();
        _wakeStep = 3;
        _data.setSleeping(true, _settings);
    }

    public function onEnterSleep() as Void {
        stopWakeTimer();
        _wakeStep = 3;
        _isSleeping = true;
        var nowClock = System.getClockTime();
        _sleepStartMin = (nowClock.hour * 60) + nowClock.min;
        _data.setSleeping(true, _settings);
        _compositor.releaseActiveResources();
        _header.releaseActiveResources();
        _widgets.releaseActiveResources();
        WatchUi.requestUpdate();
    }

    public function onExitSleep() as Void {
        _isSleeping = false;
        _sleepStartMin = -1;
        _settings.refreshDeviceSettings();
        _data.setSleeping(false, _settings);
        _compositor.releaseAodResources();
        _header.releaseAodResources();
        _widgets.releaseAodResources();
        _compositor.markDirty();

        if (_settings.wakeAnim) {
            _wakeStep = 0;
            startWakeTimer();
        } else {
            stopWakeTimer();
            _wakeStep = 3;
        }
        WatchUi.requestUpdate();
    }

    public function onSettingsUpdated() as Void {
        _settings.load();
        _data.refreshSubscriptions(_settings);
        _compositor.markDirty();
        _header.releaseActiveResources();
        _header.releaseAodResources();
        _widgets.releaseActiveResources();
        _widgets.releaseAodResources();
        WatchUi.requestUpdate();
    }

    public function onUpdate(dc as Dc) as Void {
        dc.clearClip();
        _data.beginFrame();
        if (_font == null) {
            _font = WatchUi.loadResource(Rez.Fonts.nixie_22) as FontResource;
        }
        var font = _font as FontResource;
        var clock = System.getClockTime();

        if (_isSleeping) {
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
            dc.clear();
            var nowMin = (clock.hour * 60) + clock.min;
            if (_sleepStartMin < 0) {
                _sleepStartMin = nowMin;
            }
            var elapsed = nowMin - _sleepStartMin;
            if (elapsed < 0) {
                elapsed += 1440;
            }
            var phase = elapsed % 4;
            var offset = AOD_ORBIT[phase];
            var dx = offset[0];
            var dy = offset[1];
            _compositor.drawAodTime(dc, clock, _settings, dx, dy);
            _header.draw(dc, font, _settings, _data, true, dx, dy);
            _widgets.draw(dc, font, _settings, _data, true, dx, dy);
            return;
        }

        _compositor.drawDialBackdrop(dc, _settings);
        _compositor.drawActiveTime(dc, clock, _settings);
        _header.draw(dc, font, _settings, _data, false, 0, 0);
        _widgets.draw(dc, font, _settings, _data, false, 0, 0);
        drawSapphireLightFilter(dc);

        if (_wakeStep < 3) {
            var alpha = WAKE_SCRIM_ALPHAS[_wakeStep];
            if (alpha > 0) {
                dc.setFill(Graphics.createColor(alpha, 0, 0, 0));
                dc.fillRectangle(0, 0, dc.getWidth(), dc.getHeight());
                dc.setFill(Graphics.createColor(255, 0, 0, 0));
                dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
            }
        }
    }

    public function onWakeTick() as Void {
        if (_isSleeping) {
            stopWakeTimer();
            _wakeStep = 3;
            return;
        }
        _wakeStep += 1;
        if (_wakeStep >= 3) {
            _wakeStep = 3;
            stopWakeTimer();
        }
        WatchUi.requestUpdate();
    }

    public function getMetricAt(x as Number, y as Number) as Number {
        var headerHit = _header.hitTest(x, y, _settings);
        if (headerHit > NixieSettings.METRIC_OFF) {
            return headerHit;
        }
        return _widgets.hitTest(x, y, _settings);
    }

    private function startWakeTimer() as Void {
        stopWakeTimer();
        _wakeTimer = new Timer.Timer();
        (_wakeTimer as Timer.Timer).start(method(:onWakeTick), WAKE_FRAME_MS, true);
    }

    private function stopWakeTimer() as Void {
        if (_wakeTimer != null) {
            (_wakeTimer as Timer.Timer).stop();
            _wakeTimer = null;
        }
    }

    private function drawSapphireLightFilter(dc as Dc) as Void {
        var width = dc.getWidth();
        var height = dc.getHeight();
        dc.setFill(Graphics.createColor(LIGHT_FILTER_ALPHA, 190, 222, 255));
        dc.fillRectangle(0, 0, width, height);

        var centerX = (width * 22) / 100;
        var centerY = (height * 12) / 100;
        var baseRadius = width > height ? width : height;
        for (var layer = 0; layer < LIGHT_GLOW_SIZES.size(); layer++) {
            var radius = (baseRadius * LIGHT_GLOW_SIZES[layer]) / 100;
            dc.setFill(Graphics.createColor(LIGHT_GLOW_ALPHAS[layer], 205, 232, 255));
            dc.fillCircle(centerX, centerY, radius);
        }
        dc.setFill(Graphics.createColor(255, 0, 0, 0));
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
    }
}
