import Toybox.Activity;
import Toybox.ActivityMonitor;
import Toybox.Complications;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.WatchUi;
import Toybox.Weather;

class MetricSnapshot {
    public var value as String = "--";
    public var progress as Float = 0.0f;
    public var hasProgress as Boolean = false;

    public function set(v as String, p as Float, hasP as Boolean) as Void {
        value = v;
        if (p < 0.0f) {
            progress = 0.0f;
        } else if (p > 1.0f) {
            progress = 1.0f;
        } else {
            progress = p;
        }
        hasProgress = hasP;
    }
}

class DataService {
    private static const FALLBACK_DOW as Array<String> = [
        "SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"
    ];
    private static const FALLBACK_MON as Array<String> = [
        "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
        "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"
    ];

    private var _subscribedIds as Dictionary<Number, Complications.Id>;
    private var _compValues as Dictionary<Number, Object?>;
    private var _hrCompId as Complications.Id? = null;
    private var _hrSubscribed as Boolean = false;
    private var _frameActivityInfo as ActivityMonitor.Info? = null;
    private var _snapshot as MetricSnapshot;
    private var _isSleeping as Boolean = false;
    private var _hasComplications as Boolean = false;
    private var _cachedDateMinute as Number = -1;
    private var _cachedDateFmt as Number = -1;
    private var _cachedDateStr as String = "";
    private var _lastWeatherSec as Number = -1;
    private var _cachedWeatherTempC as Float? = null;

    public function initialize() {
        _subscribedIds = {} as Dictionary<Number, Complications.Id>;
        _compValues = {} as Dictionary<Number, Object?>;
        _snapshot = new MetricSnapshot();
        _hasComplications = (Toybox has :Complications);
    }

    public function beginFrame() as Void {
        _frameActivityInfo = null;
    }

    public function initComplications(settings as NixieSettings) as Void {
        if (!_hasComplications) {
            return;
        }
        try {
            Complications.registerComplicationChangeCallback(method(:onComplicationChanged));
        } catch (e instanceof Lang.Exception) {
            return;
        }
        refreshSubscriptions(settings);
    }

    public function refreshSubscriptions(settings as NixieSettings) as Void {
        if (!_hasComplications) {
            return;
        }
        var desired = settings.getSlowComplicationMetrics();
        var desiredMap = {} as Dictionary<Number, Boolean>;
        for (var i = 0; i < desired.size(); i++) {
            desiredMap[desired[i]] = true;
        }

        var existingKeys = _subscribedIds.keys();
        for (var i = 0; i < existingKeys.size(); i++) {
            var k = existingKeys[i];
            if (desiredMap[k] == null) {
                var oldId = _subscribedIds[k];
                if (oldId != null) {
                    try {
                        Complications.unsubscribeFromUpdates(oldId);
                    } catch (e instanceof Lang.Exception) {
                    }
                }
                _subscribedIds.remove(k);
                _compValues.remove(k);
            }
        }

        for (var i = 0; i < desired.size(); i++) {
            var metric = desired[i];
            if (_subscribedIds[metric] == null) {
                var compType = metricToComplicationType(metric);
                if (compType != null) {
                    try {
                        var id = new Complications.Id(compType);
                        var comp = Complications.getComplication(id);
                        _compValues[metric] = comp.value;
                        Complications.subscribeToUpdates(id);
                        _subscribedIds[metric] = id;
                    } catch (e instanceof Lang.Exception) {
                    }
                }
            }
        }

        syncHeartRateSubscription(settings);
    }

    public function setSleeping(sleeping as Boolean, settings as NixieSettings) as Void {
        _isSleeping = sleeping;
        syncHeartRateSubscription(settings);
    }

    public function dispose() as Void {
        if (_hasComplications) {
            try {
                Complications.unsubscribeFromAllUpdates();
            } catch (e instanceof Lang.Exception) {
            }
        }
        _subscribedIds = {} as Dictionary<Number, Complications.Id>;
        _hrSubscribed = false;
    }

    public function onComplicationChanged(id as Complications.Id) as Void {
        var matched = false;
        if (_hrSubscribed && _hrCompId != null && (_hrCompId as Complications.Id).equals(id)) {
            try {
                var hrComp = Complications.getComplication(id);
                _compValues[NixieSettings.METRIC_HEART] = hrComp.value;
                matched = true;
            } catch (e instanceof Lang.Exception) {
            }
        } else {
            var keys = _subscribedIds.keys();
            for (var i = 0; i < keys.size(); i++) {
                var metric = keys[i];
                var subId = _subscribedIds[metric];
                if (subId != null && subId.equals(id)) {
                    try {
                        var comp = Complications.getComplication(id);
                        _compValues[metric] = comp.value;
                        matched = true;
                    } catch (e instanceof Lang.Exception) {
                    }
                    break;
                }
            }
        }
        if (matched && !_isSleeping) {
            WatchUi.requestUpdate();
        }
    }

    private function syncHeartRateSubscription(settings as NixieSettings) as Void {
        if (!_hasComplications) {
            return;
        }
        var shouldSubscribe = (!_isSleeping && settings.usesActiveHeartRate());
        if (shouldSubscribe && !_hrSubscribed) {
            try {
                if (_hrCompId == null) {
                    _hrCompId = new Complications.Id(Complications.COMPLICATION_TYPE_HEART_RATE);
                }
                var id = _hrCompId as Complications.Id;
                var comp = Complications.getComplication(id);
                _compValues[NixieSettings.METRIC_HEART] = comp.value;
                Complications.subscribeToUpdates(id);
                _hrSubscribed = true;
            } catch (e instanceof Lang.Exception) {
            }
        } else if (!shouldSubscribe && _hrSubscribed) {
            if (_hrCompId != null) {
                try {
                    Complications.unsubscribeFromUpdates(_hrCompId as Complications.Id);
                } catch (e instanceof Lang.Exception) {
                }
            }
            _hrSubscribed = false;
        }
    }

    private function getActivityInfoCached() as ActivityMonitor.Info {
        if (_frameActivityInfo == null) {
            _frameActivityInfo = ActivityMonitor.getInfo();
        }
        return _frameActivityInfo as ActivityMonitor.Info;
    }

    public function getComplicationId(metric as Number) as Complications.Id? {
        if (!_hasComplications) {
            return null;
        }
        var existing = _subscribedIds[metric];
        if (existing != null) {
            return existing;
        }
        var compType = metricToComplicationType(metric);
        if (compType == null) {
            return null;
        }
        try {
            return new Complications.Id(compType);
        } catch (e instanceof Lang.Exception) {
            return null;
        }
    }

    public function getMetricData(metric as Number, settings as NixieSettings) as MetricSnapshot {
        if (metric == NixieSettings.METRIC_STEPS) {
            return readSteps();
        }
        if (metric == NixieSettings.METRIC_BATTERY) {
            return readBattery();
        }
        if (metric == NixieSettings.METRIC_BODY_BATTERY) {
            return readPercentComplication(NixieSettings.METRIC_BODY_BATTERY);
        }
        if (metric == NixieSettings.METRIC_FLOORS) {
            return readFloors();
        }
        if (metric == NixieSettings.METRIC_ACTIVE_MIN) {
            return readActiveMinutes();
        }
        if (metric == NixieSettings.METRIC_STRESS) {
            return readPercentComplication(NixieSettings.METRIC_STRESS);
        }
        if (metric == NixieSettings.METRIC_HEART) {
            return readHeartRate();
        }
        if (metric == NixieSettings.METRIC_TEMP) {
            return readTemperature(settings.isStatuteTemp);
        }
        if (metric == NixieSettings.METRIC_DATE) {
            return readDate(settings.dateFormat);
        }
        _snapshot.set("", 0.0f, false);
        return _snapshot;
    }

    private function readSteps() as MetricSnapshot {
        var info = getActivityInfoCached();
        var steps = info.steps;
        var goal = info.stepGoal;
        if (steps != null) {
            var g = (goal != null && goal > 0) ? goal.toFloat() : 10000.0f;
            _snapshot.set(steps.toString(), steps.toFloat() / g, true);
        } else {
            _snapshot.set("--", 0.0f, true);
        }
        return _snapshot;
    }

    private function readBattery() as MetricSnapshot {
        var bat = System.getSystemStats().battery;
        var pct = (bat + 0.5f).toNumber();
        if (pct < 0) { pct = 0; }
        if (pct > 100) { pct = 100; }
        _snapshot.set(pct.toString() + "%", bat / 100.0f, true);
        return _snapshot;
    }

    private function readPercentComplication(metric as Number) as MetricSnapshot {
        var val = toFloatOrNull(_compValues[metric]);
        if (val != null) {
            var n = (val + 0.5f).toNumber();
            if (n < 0) { n = 0; }
            if (n > 100) { n = 100; }
            _snapshot.set(n.toString(), n.toFloat() / 100.0f, true);
        } else {
            _snapshot.set("--", 0.0f, true);
        }
        return _snapshot;
    }

    private function readFloors() as MetricSnapshot {
        var info = getActivityInfoCached();
        var floors as Number? = (info has :floorsClimbed) ? info.floorsClimbed : null;
        var goal as Number? = (info has :floorsClimbedGoal) ? info.floorsClimbedGoal : null;
        if (floors != null) {
            var g = (goal != null && goal > 0) ? goal.toFloat() : 10.0f;
            _snapshot.set(floors.toString(), floors.toFloat() / g, true);
        } else {
            _snapshot.set("--", 0.0f, true);
        }
        return _snapshot;
    }

    private function readActiveMinutes() as MetricSnapshot {
        var info = getActivityInfoCached();
        var mins as Number? = null;
        var week = info.activeMinutesWeek;
        if (week != null) {
            mins = week.total;
        }
        var goal = info.activeMinutesWeekGoal;
        if (mins != null) {
            var g = (goal != null && goal > 0) ? goal.toFloat() : 150.0f;
            _snapshot.set(mins.toString(), mins.toFloat() / g, true);
        } else {
            _snapshot.set("--", 0.0f, true);
        }
        return _snapshot;
    }

    private function readHeartRate() as MetricSnapshot {
        var hr as Number? = null;
        if (_hrSubscribed) {
            hr = toNumberOrNull(_compValues[NixieSettings.METRIC_HEART]);
        } else if (_hasComplications) {
            try {
                if (_hrCompId == null) {
                    _hrCompId = new Complications.Id(Complications.COMPLICATION_TYPE_HEART_RATE);
                }
                var comp = Complications.getComplication(_hrCompId as Complications.Id);
                hr = toNumberOrNull(comp.value);
            } catch (e instanceof Lang.Exception) {
            }
        }
        if (hr == null || hr <= 0) {
            var actInfo = Activity.getActivityInfo();
            if (actInfo != null) {
                var actHr = actInfo.currentHeartRate;
                if (actHr != null) {
                    hr = actHr;
                }
            }
        }
        if (hr != null && hr > 0 && hr != ActivityMonitor.INVALID_HR_SAMPLE) {
            _snapshot.set(hr.toString(), 0.0f, false);
        } else {
            _snapshot.set("--", 0.0f, false);
        }
        return _snapshot;
    }

    private function readTemperature(isStatuteTemp as Boolean) as MetricSnapshot {
        var tempC = toFloatOrNull(_compValues[NixieSettings.METRIC_TEMP]);
        if (tempC == null && (Toybox has :Weather)) {
            var nowSec = Time.now().value();
            if (_lastWeatherSec < 0 || (nowSec - _lastWeatherSec) >= 60) {
                _lastWeatherSec = nowSec;
                _cachedWeatherTempC = null;
                try {
                    var cond = Weather.getCurrentConditions();
                    if (cond != null) {
                        var ct = cond.temperature;
                        if (ct != null) {
                            _cachedWeatherTempC = ct.toFloat();
                        }
                    }
                } catch (e instanceof Lang.Exception) {
                }
            }
            tempC = _cachedWeatherTempC;
        }
        if (tempC != null) {
            var display = isStatuteTemp ? ((tempC * 9.0f / 5.0f) + 32.0f) : tempC;
            var rounded = (display >= 0.0f) ? (display + 0.5f).toNumber() : (display - 0.5f).toNumber();
            _snapshot.set(rounded.toString() + "°", 0.0f, false);
        } else {
            _snapshot.set("--°", 0.0f, false);
        }
        return _snapshot;
    }

    private function readDate(dateFormat as Number) as MetricSnapshot {
        var now = Time.now();
        var minuteEpoch = now.value() / 60;
        if (minuteEpoch == _cachedDateMinute && dateFormat == _cachedDateFmt) {
            _snapshot.set(_cachedDateStr, 0.0f, false);
            return _snapshot;
        }

        var med = Gregorian.info(now, Time.FORMAT_MEDIUM);
        var dayStr = med.day.toString();
        var formatted as String;

        if (dateFormat == 0) {
            var dowStr as String;
            if (med.day_of_week instanceof Lang.String) {
                dowStr = Utf8Util.toUpper(med.day_of_week as String);
            } else {
                var sh = Gregorian.info(now, Time.FORMAT_SHORT);
                var idx = (sh.day_of_week as Number) - 1;
                dowStr = (idx >= 0 && idx < 7) ? FALLBACK_DOW[idx] : "DAY";
            }
            formatted = dowStr + " " + dayStr;
        } else {
            var monStr as String;
            if (med.month instanceof Lang.String) {
                monStr = Utf8Util.toUpper(med.month as String);
            } else {
                var sh = Gregorian.info(now, Time.FORMAT_SHORT);
                var idx = (sh.month as Number) - 1;
                monStr = (idx >= 0 && idx < 12) ? FALLBACK_MON[idx] : "MON";
            }
            formatted = (dateFormat == 1) ? (dayStr + " " + monStr) : (monStr + " " + dayStr);
        }

        _cachedDateMinute = minuteEpoch;
        _cachedDateFmt = dateFormat;
        _cachedDateStr = formatted;
        _snapshot.set(formatted, 0.0f, false);
        return _snapshot;
    }

    private function metricToComplicationType(metric as Number) as Complications.Type? {
        if (metric == NixieSettings.METRIC_STEPS) { return Complications.COMPLICATION_TYPE_STEPS; }
        if (metric == NixieSettings.METRIC_BATTERY) { return Complications.COMPLICATION_TYPE_BATTERY; }
        if (metric == NixieSettings.METRIC_BODY_BATTERY) { return Complications.COMPLICATION_TYPE_BODY_BATTERY; }
        if (metric == NixieSettings.METRIC_FLOORS) { return Complications.COMPLICATION_TYPE_FLOORS_CLIMBED; }
        if (metric == NixieSettings.METRIC_ACTIVE_MIN) { return Complications.COMPLICATION_TYPE_INTENSITY_MINUTES; }
        if (metric == NixieSettings.METRIC_STRESS) { return Complications.COMPLICATION_TYPE_STRESS; }
        if (metric == NixieSettings.METRIC_HEART) { return Complications.COMPLICATION_TYPE_HEART_RATE; }
        if (metric == NixieSettings.METRIC_TEMP) { return Complications.COMPLICATION_TYPE_CURRENT_TEMPERATURE; }
        if (metric == NixieSettings.METRIC_DATE) { return Complications.COMPLICATION_TYPE_DATE; }
        return null;
    }

    private function toNumberOrNull(val as Object?) as Number? {
        if (val instanceof Lang.Number) {
            return val as Number;
        }
        if (val instanceof Lang.Float) {
            return ((val as Float) + 0.5f).toNumber();
        }
        if (val instanceof Lang.Double) {
            return ((val as Double) + 0.5d).toNumber();
        }
        return null;
    }

    private function toFloatOrNull(val as Object?) as Float? {
        if (val instanceof Lang.Float) {
            return val as Float;
        }
        if (val instanceof Lang.Number) {
            return (val as Number).toFloat();
        }
        if (val instanceof Lang.Double) {
            return (val as Double).toFloat();
        }
        return null;
    }
}
