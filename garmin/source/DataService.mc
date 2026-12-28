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
    private static const SENTINEL as Number = -999999;

    private var _subscribedIds as Dictionary<Number, Complications.Id>;
    private var _subMetrics as Array<Number>;
    private var _subIds as Array<Complications.Id>;
    private var _compValues as Dictionary<Number, Object?>;
    private var _hrCompId as Complications.Id? = null;
    private var _hrSubscribed as Boolean = false;
    private var _frameActivityInfo as ActivityMonitor.Info? = null;
    private var _snapshots as Array<MetricSnapshot>;
    private var _cachedKeys as Array<Number>;
    private var _cachedGoals as Array<Number>;
    private var _isSleeping as Boolean = false;
    private var _hasComplications as Boolean = false;
    private var _cachedDateMinute as Number = -1;
    private var _cachedDateFmt as Number = -1;
    private var _cachedTempKey as Number = SENTINEL;
    private var _lastWeatherSec as Number = -1;
    private var _lastValidWeatherSec as Number = -1;
    private var _weatherRetrySec as Number = 300;
    private var _cachedWeatherTempC as Float? = null;

    public function initialize() {
        _subscribedIds = {} as Dictionary<Number, Complications.Id>;
        _subMetrics = [] as Array<Number>;
        _subIds = [] as Array<Complications.Id>;
        _compValues = {} as Dictionary<Number, Object?>;
        _snapshots = new Array<MetricSnapshot>[10];
        _cachedKeys = new Array<Number>[10];
        _cachedGoals = new Array<Number>[10];
        for (var i = 0; i < 10; i++) {
            _snapshots[i] = new MetricSnapshot();
            _cachedKeys[i] = SENTINEL;
            _cachedGoals[i] = SENTINEL;
        }
        _hasComplications = (Toybox has :Complications);
    }

    public function beginFrame() as Void {
        _frameActivityInfo = null;
    }

    public function invalidateCaches() as Void {
        _frameActivityInfo = null;
        _cachedDateMinute = -1;
        _cachedTempKey = SENTINEL;
        if (_cachedWeatherTempC == null) {
            _lastWeatherSec = -1;
        }
        for (var i = 0; i < 10; i++) {
            _cachedKeys[i] = SENTINEL;
            _cachedGoals[i] = SENTINEL;
        }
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
                _cachedKeys[k] = SENTINEL;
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
                        _cachedKeys[metric] = SENTINEL;
                        Complications.subscribeToUpdates(id);
                        _subscribedIds[metric] = id;
                    } catch (e instanceof Lang.Exception) {
                    }
                }
            }
        }

        _subMetrics = [] as Array<Number>;
        _subIds = [] as Array<Complications.Id>;
        var rebuiltKeys = _subscribedIds.keys();
        for (var i = 0; i < rebuiltKeys.size(); i++) {
            var rk = rebuiltKeys[i];
            var rid = _subscribedIds[rk];
            if (rid != null) {
                _subMetrics.add(rk);
                _subIds.add(rid);
            }
        }

        syncHeartRateSubscription(settings);
    }

    public function setSleeping(sleeping as Boolean, settings as NixieSettings) as Void {
        _isSleeping = sleeping;
        syncHeartRateSubscription(settings);
    }

    public function refreshOnWake(settings as NixieSettings) as Void {
        _frameActivityInfo = null;
        if (_hasComplications) {
            var count = _subMetrics.size();
            for (var i = 0; i < count; i++) {
                var metric = _subMetrics[i];
                var subId = _subIds[i];
                try {
                    var comp = Complications.getComplication(subId);
                    var prevVal = _compValues[metric];
                    if (!valuesEqual(prevVal, comp.value)) {
                        _compValues[metric] = comp.value;
                        _cachedKeys[metric] = SENTINEL;
                        if (metric == NixieSettings.METRIC_TEMP) {
                            _cachedTempKey = SENTINEL;
                        }
                    }
                } catch (e instanceof Lang.Exception) {
                }
            }
            if (_hrSubscribed && _hrCompId != null) {
                try {
                    var hrComp = Complications.getComplication(_hrCompId as Complications.Id);
                    var prevHr = _compValues[NixieSettings.METRIC_HEART];
                    if (!valuesEqual(prevHr, hrComp.value)) {
                        _compValues[NixieSettings.METRIC_HEART] = hrComp.value;
                        _cachedKeys[NixieSettings.METRIC_HEART] = SENTINEL;
                    }
                } catch (e instanceof Lang.Exception) {
                }
            }
        }
        var nowSec = Time.now().value();
        if (_lastWeatherSec < 0 || nowSec < _lastWeatherSec || (nowSec - _lastWeatherSec) >= _weatherRetrySec) {
            _lastWeatherSec = -1;
        }
    }

    public function dispose() as Void {
        if (_hasComplications) {
            try {
                Complications.unsubscribeFromAllUpdates();
            } catch (e instanceof Lang.Exception) {
            }
        }
        _subscribedIds = {} as Dictionary<Number, Complications.Id>;
        _subMetrics = [] as Array<Number>;
        _subIds = [] as Array<Complications.Id>;
        _compValues = {} as Dictionary<Number, Object?>;
        _hrCompId = null;
        _hrSubscribed = false;
    }

    public function onComplicationChanged(id as Complications.Id) as Void {
        var changed = false;
        if (_hrSubscribed && _hrCompId != null && (_hrCompId as Complications.Id).equals(id)) {
            try {
                var hrComp = Complications.getComplication(id);
                var prevHr = _compValues[NixieSettings.METRIC_HEART];
                if (!valuesEqual(prevHr, hrComp.value)) {
                    _compValues[NixieSettings.METRIC_HEART] = hrComp.value;
                    _cachedKeys[NixieSettings.METRIC_HEART] = SENTINEL;
                    changed = true;
                }
            } catch (e instanceof Lang.Exception) {
            }
        } else {
            var count = _subMetrics.size();
            for (var i = 0; i < count; i++) {
                if (_subIds[i].equals(id)) {
                    var metric = _subMetrics[i];
                    try {
                        var comp = Complications.getComplication(id);
                        var prevVal = _compValues[metric];
                        if (!valuesEqual(prevVal, comp.value)) {
                            _compValues[metric] = comp.value;
                            _cachedKeys[metric] = SENTINEL;
                            if (metric == NixieSettings.METRIC_TEMP) {
                                _cachedTempKey = SENTINEL;
                            }
                            changed = true;
                        }
                    } catch (e instanceof Lang.Exception) {
                    }
                    break;
                }
            }
        }
        if (changed && !_isSleeping) {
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
                _cachedKeys[NixieSettings.METRIC_HEART] = SENTINEL;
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
            return readDate(settings.getEffectiveDateFormat());
        }
        _snapshots[0].set("", 0.0f, false);
        return _snapshots[0];
    }

    private function readSteps() as MetricSnapshot {
        var idx = NixieSettings.METRIC_STEPS;
        var snap = _snapshots[idx];
        var info = getActivityInfoCached();
        var steps = info.steps;
        var goal = info.stepGoal;
        var gInt = (goal != null && goal > 0) ? goal : 10000;
        var sKey = (steps != null) ? steps : -1;
        if (sKey == _cachedKeys[idx] && gInt == _cachedGoals[idx]) {
            return snap;
        }
        _cachedKeys[idx] = sKey;
        _cachedGoals[idx] = gInt;
        if (steps != null) {
            snap.set(steps.toString(), steps.toFloat() / gInt.toFloat(), true);
        } else {
            snap.set("--", 0.0f, true);
        }
        return snap;
    }

    private function readBattery() as MetricSnapshot {
        var idx = NixieSettings.METRIC_BATTERY;
        var snap = _snapshots[idx];
        var bat = System.getSystemStats().battery;
        var pct = (bat + 0.5f).toNumber();
        if (pct < 0) { pct = 0; }
        if (pct > 100) { pct = 100; }
        if (pct == _cachedKeys[idx]) {
            return snap;
        }
        _cachedKeys[idx] = pct;
        snap.set(pct.toString() + "%", bat / 100.0f, true);
        return snap;
    }

    private function readPercentComplication(metric as Number) as MetricSnapshot {
        var snap = _snapshots[metric];
        var val = toFloatOrNull(_compValues[metric]);
        var n = -1;
        if (val != null) {
            n = (val + 0.5f).toNumber();
            if (n < 0) { n = 0; }
            if (n > 100) { n = 100; }
        }
        if (n == _cachedKeys[metric]) {
            return snap;
        }
        _cachedKeys[metric] = n;
        if (n >= 0) {
            snap.set(n.toString(), n.toFloat() / 100.0f, true);
        } else {
            snap.set("--", 0.0f, true);
        }
        return snap;
    }

    private function readFloors() as MetricSnapshot {
        var idx = NixieSettings.METRIC_FLOORS;
        var snap = _snapshots[idx];
        var info = getActivityInfoCached();
        var floors = (info has :floorsClimbed) ? info.floorsClimbed : null;
        var goal = (info has :floorsClimbedGoal) ? info.floorsClimbedGoal : null;
        var gInt = (goal != null && goal > 0) ? goal : 10;
        var fKey = (floors != null) ? floors : -1;
        if (fKey == _cachedKeys[idx] && gInt == _cachedGoals[idx]) {
            return snap;
        }
        _cachedKeys[idx] = fKey;
        _cachedGoals[idx] = gInt;
        if (floors != null) {
            snap.set(floors.toString(), floors.toFloat() / gInt.toFloat(), true);
        } else {
            snap.set("--", 0.0f, true);
        }
        return snap;
    }

    private function readActiveMinutes() as MetricSnapshot {
        var idx = NixieSettings.METRIC_ACTIVE_MIN;
        var snap = _snapshots[idx];
        var info = getActivityInfoCached();
        var mins = null;
        var week = info.activeMinutesWeek;
        if (week != null) {
            mins = week.total;
        }
        var goal = info.activeMinutesWeekGoal;
        var gInt = (goal != null && goal > 0) ? goal : 150;
        var mKey = (mins != null) ? mins : -1;
        if (mKey == _cachedKeys[idx] && gInt == _cachedGoals[idx]) {
            return snap;
        }
        _cachedKeys[idx] = mKey;
        _cachedGoals[idx] = gInt;
        if (mins != null) {
            snap.set(mins.toString(), mins.toFloat() / gInt.toFloat(), true);
        } else {
            snap.set("--", 0.0f, true);
        }
        return snap;
    }

    private function readHeartRate() as MetricSnapshot {
        var idx = NixieSettings.METRIC_HEART;
        var snap = _snapshots[idx];
        var hr = null;
        if (_hrSubscribed) {
            hr = toNumberOrNull(_compValues[idx]);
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
        if ((hr == null || hr <= 0) && !_isSleeping) {
            var actInfo = Activity.getActivityInfo();
            if (actInfo != null) {
                var actHr = actInfo.currentHeartRate;
                if (actHr != null) {
                    hr = actHr;
                }
            }
        }
        var validHr = (hr != null && hr > 0 && hr != ActivityMonitor.INVALID_HR_SAMPLE) ? hr : -1;
        if (validHr == _cachedKeys[idx]) {
            return snap;
        }
        _cachedKeys[idx] = validHr;
        if (validHr > 0) {
            snap.set(validHr.toString(), 0.0f, false);
        } else {
            snap.set("--", 0.0f, false);
        }
        return snap;
    }

    private function readTemperature(isStatuteTemp as Boolean) as MetricSnapshot {
        var idx = NixieSettings.METRIC_TEMP;
        var snap = _snapshots[idx];
        var tempC = toFloatOrNull(_compValues[idx]);
        if (tempC == null && (Toybox has :Weather)) {
            var nowSec = Time.now().value();
            if (_lastWeatherSec < 0 || nowSec < _lastWeatherSec || (nowSec - _lastWeatherSec) >= _weatherRetrySec) {
                _lastWeatherSec = nowSec;
                _weatherRetrySec = 30;
                var fetched = false;
                try {
                    var cond = Weather.getCurrentConditions();
                    if (cond != null) {
                        var ct = cond.temperature;
                        if (ct != null) {
                            _cachedWeatherTempC = ct.toFloat();
                            _lastValidWeatherSec = nowSec;
                            _weatherRetrySec = 300;
                            fetched = true;
                        }
                    }
                } catch (e instanceof Lang.Exception) {
                }
                if (!fetched && (_lastValidWeatherSec < 0 || nowSec < _lastValidWeatherSec || (nowSec - _lastValidWeatherSec) >= 1800)) {
                    _cachedWeatherTempC = null;
                    _lastValidWeatherSec = -1;
                }
            }
            tempC = _cachedWeatherTempC;
        }

        var unitFlag = isStatuteTemp ? 1 : 0;
        var rounded = SENTINEL;
        if (tempC != null) {
            var display = isStatuteTemp ? ((tempC * 9.0f / 5.0f) + 32.0f) : tempC;
            rounded = (display >= 0.0f) ? (display + 0.5f).toNumber() : (display - 0.5f).toNumber();
        }
        var cacheKey = (rounded == SENTINEL) ? (SENTINEL + unitFlag) : ((rounded * 2) + unitFlag);
        if (cacheKey == _cachedTempKey) {
            return snap;
        }
        _cachedTempKey = cacheKey;
        var unit = isStatuteTemp ? "°F" : "°C";
        if (rounded != SENTINEL) {
            snap.set(rounded.toString() + unit, 0.0f, false);
        } else {
            snap.set("--" + unit, 0.0f, false);
        }
        return snap;
    }

    private function readDate(dateFormat as Number) as MetricSnapshot {
        var idx = NixieSettings.METRIC_DATE;
        var snap = _snapshots[idx];
        var now = Time.now();
        var minuteEpoch = now.value() / 60;
        if (minuteEpoch == _cachedDateMinute && dateFormat == _cachedDateFmt) {
            return snap;
        }

        var med = Gregorian.info(now, Time.FORMAT_MEDIUM);
        var dayStr = med.day.toString();
        var formatted = "";

        if (dateFormat == 1 || dateFormat == 4 || dateFormat == 5) {
            var dowStr = "";
            if (med.day_of_week instanceof Lang.String) {
                dowStr = Utf8Util.toUpperTrimmed(med.day_of_week as String, 3);
            } else {
                var shDow = Gregorian.info(now, Time.FORMAT_SHORT);
                var dowIdx = (shDow.day_of_week as Number) - 1;
                dowStr = (dowIdx >= 0 && dowIdx < 7) ? FALLBACK_DOW[dowIdx] : "DAY";
            }
            if (dateFormat == 1) {
                formatted = dowStr + " " + dayStr;
            } else {
                var monStrW = resolveMonthShort(med, now);
                formatted = (dateFormat == 5)
                    ? (dowStr + " " + monStrW + " " + dayStr)
                    : (dowStr + " " + dayStr + " " + monStrW);
            }
        } else {
            var monStr = resolveMonthShort(med, now);
            formatted = (dateFormat == 2) ? (dayStr + " " + monStr) : (monStr + " " + dayStr);
        }

        _cachedDateMinute = minuteEpoch;
        _cachedDateFmt = dateFormat;
        snap.set(formatted, 0.0f, false);
        return snap;
    }

    private function resolveMonthShort(med as Gregorian.Info, now as Time.Moment) as String {
        if (med.month instanceof Lang.String) {
            return Utf8Util.toUpperTrimmed(med.month as String, 3);
        }
        var sh = Gregorian.info(now, Time.FORMAT_SHORT);
        var monIdx = (sh.month as Number) - 1;
        return (monIdx >= 0 && monIdx < 12) ? FALLBACK_MON[monIdx] : "MON";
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

    private function valuesEqual(a as Object?, b as Object?) as Boolean {
        if (a == null && b == null) { return true; }
        if (a == null || b == null) { return false; }
        return a.equals(b);
    }
}
