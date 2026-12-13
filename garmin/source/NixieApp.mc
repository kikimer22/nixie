import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class NixieApp extends Application.AppBase {
    private var _settings as NixieSettings? = null;
    private var _data as DataService? = null;
    private var _view as NixieView? = null;

    public function initialize() {
        AppBase.initialize();
    }

    public function onStart(state as Dictionary?) as Void {
    }

    public function onStop(state as Dictionary?) as Void {
        if (_data != null) {
            (_data as DataService).dispose();
        }
    }

    public function getInitialView() as [Views] or [Views, InputDelegates] {
        var settings = ensureSettings();
        if (_data == null) {
            _data = new DataService();
        }
        var data = _data as DataService;
        data.initComplications(settings);
        _view = new NixieView(settings, data);
        var delegate = new NixieDelegate(_view as NixieView, data);
        return [_view as NixieView, delegate];
    }

    public function getSettingsView() as [Views] or [Views, InputDelegates] or Null {
        var settings = ensureSettings();
        settings.load();
        var menu = new NixieSettingsMenu(settings);
        return [menu, new NixieSettingsDelegate(settings, self, menu)];
    }

    public function onSettingsChanged() as Void {
        if (_view != null) {
            (_view as NixieView).onSettingsUpdated();
        } else if (_settings != null) {
            (_settings as NixieSettings).load();
        }
    }

    private function ensureSettings() as NixieSettings {
        if (_settings == null) {
            _settings = new NixieSettings();
        }
        return _settings as NixieSettings;
    }
}

function getApp() as NixieApp {
    return Application.getApp() as NixieApp;
}
