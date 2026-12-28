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

    // 8-frame cubic ease-out wake ramp (40ms x 7 steps = 280ms total)
    private static const WAKE_STEPS as Number = 7;
    private static const WAKE_SCRIM_ALPHAS as Array<Number> = [225, 190, 148, 105, 68, 38, 15, 0];
    private static const WAKE_AOD_FADES as Array<Float> = [0.85f, 0.55f, 0.25f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f];
    private static const WAKE_FRAME_MS as Number = 40;

    // 6-frame smooth idle backlight dim ramp (50ms x 5 steps = 250ms total, 0..100 eased weight)
    private static const DIM_STEPS as Number = 5;
    private static const DIM_WEIGHTS as Array<Number> = [0, 21, 44, 68, 88, 100];
    private static const DIM_FRAME_MS as Number = 50;

    private var _settings as NixieSettings;
    private var _data as DataService;
    private var _compositor as NixieCompositor;
    private var _header as HeaderRenderer;
    private var _widgets as WidgetRenderer;
    private var _font as FontResource? = null;
    private var _animTimer as Timer.Timer? = null;
    private var _wakeStep as Number = WAKE_STEPS;
    private var _dimStep as Number = 0;
    private var _isDimming as Boolean = false;
    private var _activeElapsedSec as Number = 0;
    private var _lastActiveClockSec as Number = -1;
    private var _isSleeping as Boolean = false;
    private var _sleepStartMin as Number = -1;
    private var _hasDisplayMode as Boolean = false;
    private var _opaqueBlackArgb as Number = 0;
    private var _lastScrimAlpha as Number = -1;
    private var _lastScrimArgb as Number = 0;
    private var _originX as Number = 0;
    private var _originY as Number = 0;

    public function initialize(settings as NixieSettings, data as DataService) {
        WatchFace.initialize();
        _settings = settings;
        _data = data;
        _compositor = new NixieCompositor();
        _header = new HeaderRenderer();
        _widgets = new WidgetRenderer();
        _hasDisplayMode = (System has :getDisplayMode);
        _opaqueBlackArgb = Graphics.createColor(255, 0, 0, 0);
    }

    public function onLayout(dc as Dc) as Void {
        updateViewportOrigin(dc);
        if (_font == null) {
            _font = WatchUi.loadResource(Rez.Fonts.nixie_22) as FontResource;
        }
    }

    public function onShow() as Void {
        if (_font == null) {
            _font = WatchUi.loadResource(Rez.Fonts.nixie_22) as FontResource;
        }
        syncDisplayPowerState();
        _settings.refreshDeviceSettings();
        _data.invalidateCaches();
        _data.setSleeping(_isSleeping, _settings);
        _data.refreshOnWake(_settings);
        _wakeStep = WAKE_STEPS;
        _activeElapsedSec = 0;
        _lastActiveClockSec = -1;
        _dimStep = 0;
        _isDimming = false;
        _compositor.markDirty();
        WatchUi.requestUpdate();
    }

    public function onHide() as Void {
        stopAnimTimer();
        _wakeStep = WAKE_STEPS;
        _dimStep = 0;
        _isDimming = false;
        _activeElapsedSec = 0;
        _lastActiveClockSec = -1;
        _compositor.markDirty();
        _data.setSleeping(true, _settings);
    }

    public function onEnterSleep() as Void {
        stopAnimTimer();
        _wakeStep = WAKE_STEPS;
        _dimStep = 0;
        _isDimming = false;
        _isSleeping = true;
        var nowClock = System.getClockTime();
        _sleepStartMin = (nowClock.hour * 60) + nowClock.min;
        _settings.refreshDeviceSettings();
        _data.invalidateCaches();
        _data.setSleeping(true, _settings);
        _compositor.markDirty();
        WatchUi.requestUpdate();
    }

    public function onExitSleep() as Void {
        _isSleeping = false;
        _sleepStartMin = -1;
        _activeElapsedSec = 0;
        _lastActiveClockSec = -1;
        _dimStep = 0;
        _isDimming = false;
        _settings.refreshDeviceSettings();
        _data.invalidateCaches();
        _data.setSleeping(false, _settings);
        _data.refreshOnWake(_settings);
        _compositor.markDirty();

        if (_settings.wakeAnim && startAnimTimer(false, WAKE_FRAME_MS)) {
            _wakeStep = 0;
        } else {
            stopAnimTimer();
            _wakeStep = WAKE_STEPS;
        }
        WatchUi.requestUpdate();
    }

    public function onSettingsUpdated() as Void {
        stopAnimTimer();
        _wakeStep = WAKE_STEPS;
        _dimStep = 0;
        _isDimming = false;
        _activeElapsedSec = 0;
        _settings.load();
        _data.invalidateCaches();
        _data.refreshSubscriptions(_settings);
        _compositor.markDirty();
        WatchUi.requestUpdate();
    }

    public function wakeIdleDim() as Boolean {
        _activeElapsedSec = 0;
        if (_dimStep > 0 || _isDimming) {
            stopAnimTimer();
            _dimStep = 0;
            _isDimming = false;
            WatchUi.requestUpdate();
            return true;
        }
        return false;
    }

    public function onUpdate(dc as Dc) as Void {
        dc.clearClip();
        updateViewportOrigin(dc);
        if (syncDisplayPowerState()) {
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
            dc.clear();
            return;
        }
        _data.beginFrame();
        if (_font == null) {
            _font = WatchUi.loadResource(Rez.Fonts.nixie_22) as FontResource;
        }
        var font = _font as FontResource;
        var clock = System.getClockTime();

        if (_isSleeping) {
            if (_settings.refreshDeviceSettings()) {
                _compositor.markDirty();
            }
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
            dc.clear();
            var dx = 0;
            var dy = 0;
            if (_settings.aodBurnInShift) {
                var nowMin = (clock.hour * 60) + clock.min;
                if (_sleepStartMin < 0) {
                    _sleepStartMin = nowMin;
                }
                var elapsed = nowMin - _sleepStartMin;
                if (elapsed < 0) {
                    elapsed += 1440;
                }
                var offset = AOD_ORBIT[elapsed % 4];
                dx = offset[0];
                dy = offset[1];
            }
            _compositor.drawAodTime(dc, clock, _settings, _originX + dx, _originY + dy, 1.0f);
            _header.draw(dc, font, _settings, _data, true, _originX + dx, _originY + dy, 1.0f);
            _widgets.draw(dc, font, _settings, _data, true, _originX + dx, _originY + dy, 1.0f);
            return;
        }

        if (_settings.refreshDeviceSettings()) {
            _data.invalidateCaches();
            _compositor.markDirty();
        }

        // Track active seconds cleanly for smooth idle backlight dimming
        if (_lastActiveClockSec < 0) {
            _lastActiveClockSec = clock.sec;
        } else if (clock.sec != _lastActiveClockSec) {
            _lastActiveClockSec = clock.sec;
            if (_wakeStep >= WAKE_STEPS && !_isDimming && _dimStep == 0) {
                _activeElapsedSec += 1;
                var dimTrigger = _settings.getIdleDimSec();
                if (dimTrigger > 0 && _activeElapsedSec >= dimTrigger) {
                    if (!_settings.wakeAnim || !startAnimTimer(true, DIM_FRAME_MS)) {
                        _dimStep = DIM_STEPS;
                    }
                }
            }
        }

        _compositor.drawDialBackdrop(dc, _settings, _originX, _originY);
        _compositor.drawActiveTime(dc, clock, _settings, _originX, _originY);
        _header.draw(dc, font, _settings, _data, false, _originX, _originY, 1.0f);
        _widgets.draw(dc, font, _settings, _data, false, _originX, _originY, 1.0f);

        // Combine wake scrim, user active brightness veil, and smooth idle backlight fade
        var scrimAlpha = _settings.activeDialScrimAlpha;
        if (_wakeStep < WAKE_STEPS) {
            var wakeAlpha = WAKE_SCRIM_ALPHAS[_wakeStep];
            if (wakeAlpha > scrimAlpha) {
                scrimAlpha = wakeAlpha;
            }
        } else if (_dimStep > 0) {
            var maxDim = (scrimAlpha > 80) ? 190 : 156;
            var dimAlpha = scrimAlpha + (((maxDim - scrimAlpha) * DIM_WEIGHTS[_dimStep]) / 100);
            if (dimAlpha > scrimAlpha) {
                scrimAlpha = dimAlpha;
            }
        }

        if (scrimAlpha > 0) {
            if (scrimAlpha != _lastScrimAlpha) {
                _lastScrimAlpha = scrimAlpha;
                _lastScrimArgb = Graphics.createColor(scrimAlpha, 0, 0, 0);
            }
            dc.setFill(_lastScrimArgb);
            dc.fillRectangle(0, 0, dc.getWidth(), dc.getHeight());
            dc.setFill(_opaqueBlackArgb);
            dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        }

        // During early wake ignition, crossfade centered (0,0) AOD wireframe cleanly to zero shift
        if (_wakeStep < WAKE_STEPS) {
            var aodFade = WAKE_AOD_FADES[_wakeStep];
            if (aodFade > 0.01f) {
                _compositor.drawAodTime(dc, clock, _settings, _originX, _originY, aodFade);
                _header.draw(dc, font, _settings, _data, true, _originX, _originY, aodFade);
                _widgets.draw(dc, font, _settings, _data, true, _originX, _originY, aodFade);
            }
        }
    }

    public function onAnimTick() as Void {
        if (_isSleeping || (_hasDisplayMode && System.getDisplayMode() != System.DISPLAY_MODE_HIGH_POWER)) {
            stopAnimTimer();
            _wakeStep = WAKE_STEPS;
            _dimStep = 0;
            return;
        }
        if (_isDimming) {
            _dimStep += 1;
            if (_dimStep >= DIM_STEPS) {
                _dimStep = DIM_STEPS;
                _isDimming = false;
                stopAnimTimer();
            }
        } else {
            _wakeStep += 1;
            if (_wakeStep >= WAKE_STEPS) {
                _wakeStep = WAKE_STEPS;
                stopAnimTimer();
            }
        }
        WatchUi.requestUpdate();
    }

    private function syncDisplayPowerState() as Boolean {
        if (!_hasDisplayMode) {
            return false;
        }
        var mode = System.getDisplayMode();
        if (mode == System.DISPLAY_MODE_OFF) {
            if (!_isSleeping) {
                stopAnimTimer();
                _wakeStep = WAKE_STEPS;
                _dimStep = 0;
                _isDimming = false;
                _isSleeping = true;
                _data.setSleeping(true, _settings);
            }
            return true;
        }
        if (mode == System.DISPLAY_MODE_LOW_POWER && !_isSleeping) {
            stopAnimTimer();
            _wakeStep = WAKE_STEPS;
            _dimStep = 0;
            _isDimming = false;
            _isSleeping = true;
            var nowClock = System.getClockTime();
            _sleepStartMin = (nowClock.hour * 60) + nowClock.min;
            _data.invalidateCaches();
            _data.setSleeping(true, _settings);
            _compositor.markDirty();
        } else if (mode == System.DISPLAY_MODE_HIGH_POWER && _isSleeping) {
            stopAnimTimer();
            _isSleeping = false;
            _sleepStartMin = -1;
            _activeElapsedSec = 0;
            _lastActiveClockSec = -1;
            _dimStep = 0;
            _wakeStep = WAKE_STEPS;
            _settings.refreshDeviceSettings();
            _data.invalidateCaches();
            _data.setSleeping(false, _settings);
            _data.refreshOnWake(_settings);
            _compositor.markDirty();
        }
        return false;
    }

    public function getOriginY() as Number {
        return _originY;
    }

    public function getMetricAt(x as Number, y as Number) as Number {
        var lx = x - _originX;
        var ly = y - _originY;
        var headerHit = _header.hitTest(lx, ly, _settings);
        if (headerHit > NixieSettings.METRIC_OFF) {
            return headerHit;
        }
        return _widgets.hitTest(lx, ly, _settings);
    }

    private function updateViewportOrigin(dc as Dc) as Void {
        _originX = (dc.getWidth() - NixieCompositor.CANVAS_SIZE) / 2;
        _originY = (dc.getHeight() - NixieCompositor.CANVAS_SIZE) / 2;
    }

    private function startAnimTimer(isDimming as Boolean, frameMs as Number) as Boolean {
        stopAnimTimer();
        if (_isSleeping || (_hasDisplayMode && System.getDisplayMode() != System.DISPLAY_MODE_HIGH_POWER)) {
            return false;
        }
        try {
            if (_animTimer == null) {
                _animTimer = new Timer.Timer();
            }
            _isDimming = isDimming;
            (_animTimer as Timer.Timer).start(method(:onAnimTick), frameMs, true);
            return true;
        } catch (e instanceof Lang.Exception) {
            stopAnimTimer();
            return false;
        }
    }

    private function stopAnimTimer() as Void {
        if (_animTimer != null) {
            try {
                (_animTimer as Timer.Timer).stop();
            } catch (e instanceof Lang.Exception) {
            }
        }
        _isDimming = false;
    }
}
