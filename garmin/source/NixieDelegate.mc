import Toybox.Complications;
import Toybox.Lang;
import Toybox.WatchUi;

class NixieDelegate extends WatchUi.WatchFaceDelegate {
    private var _view as NixieView;
    private var _data as DataService;

    public function initialize(view as NixieView, data as DataService) {
        WatchFaceDelegate.initialize();
        _view = view;
        _data = data;
    }

    public function onPress(clickEvent as WatchUi.ClickEvent) as Boolean {
        var coords = clickEvent.getCoordinates();
        if (coords.size() < 2) {
            return _view.wakeIdleDim();
        }
        if (coords[1] < (34 + _view.getOriginY())) {
            _view.wakeIdleDim();
            return false;
        }
        if (_view.wakeIdleDim()) {
            return true;
        }
        if (!(Toybox has :Complications)) {
            return false;
        }
        var metric = _view.getMetricAt(coords[0], coords[1]);
        if (metric <= NixieSettings.METRIC_OFF) {
            return false;
        }
        var compId = _data.getComplicationId(metric);
        if (compId == null) {
            return false;
        }
        try {
            Complications.exitTo(compId);
            return true;
        } catch (e instanceof Lang.Exception) {
            return false;
        }
    }
}
