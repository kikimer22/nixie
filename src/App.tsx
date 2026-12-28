import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { NixieAssetBundle, loadNixieAssets } from './nixie/assets';
import {
  AodShiftMode,
  DataColorMode,
  HeaderSlotConfig,
  SlotConfig,
  WatchPowerMode,
  WatchRenderOptions,
  WatchSlotSet,
} from './nixie/compositor';
import {
  AOD_DEFAULT_BRIGHTNESS,
  DEFAULT_CLOCK_SIZE,
  DEFAULT_DIGIT_WIDTH,
  DateFormatMode,
  GARMIN_EXPECTED_BITMAPS,
  IDLE_DIM_OPTIONS,
  IconName,
  LAMP_PRESETS,
  LampPresetKey,
  TimeFormatMode,
  WIDGET_METRICS,
  formatDisplayDate,
} from './nixie/spec';
import { DevicePreviewStage } from './components/DevicePreviewStage';
import { ControlsPanel } from './components/ControlsPanel';
import { LayerInspector } from './components/LayerInspector';
import { VerificationPanel } from './components/VerificationPanel';

export type SlotKey = keyof WatchSlotSet;
export type AodSlotSelection = 'mirror' | 'off' | IconName;

type ActiveTab = 'studio' | 'layers' | 'verify';

const PRESET_KEYS = Object.keys(LAMP_PRESETS) as LampPresetKey[];

function parseTimeToDigits(
  useLiveClock: boolean,
  now: Date,
  manualTime: string,
  use24Hour: boolean,
  leadingZero: boolean
): [number, number, number, number] {
  let hours = 11;
  let minutes = 5;
  if (useLiveClock) {
    hours = now.getHours();
    minutes = now.getMinutes();
  } else {
    const [hStr, mStr] = manualTime.split(':');
    hours = Number.isFinite(Number(hStr)) ? Number(hStr) : 11;
    minutes = Number.isFinite(Number(mStr)) ? Number(mStr) : 5;
  }

  if (!use24Hour) {
    hours = hours % 12;
    if (hours === 0) hours = 12;
  }

  const hTens = Math.floor(hours / 10) % 10;
  return [
    hTens === 0 && !leadingZero ? -1 : hTens,
    hours % 10,
    Math.floor(minutes / 10) % 10,
    minutes % 10,
  ];
}

export function App() {
  const [bundle, setBundle] = useState<NixieAssetBundle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');

  const [powerMode, setPowerMode] = useState<WatchPowerMode>('active');
  const [activeMix, setActiveMix] = useState<number>(1);
  const [idleDimMix, setIdleDimMix] = useState<number>(0);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);

  const [lampHex, setLampHex] = useState<string>(LAMP_PRESETS.amber.hex);
  const [activeBrightness, setActiveBrightness] = useState<number>(1.0);
  const [idleDimMode, setIdleDimMode] = useState<number>(2);
  const [wakeAnim, setWakeAnim] = useState<boolean>(true);
  const [aodBrightness, setAodBrightness] = useState<number>(AOD_DEFAULT_BRIGHTNESS);
  const [aodDndDim, setAodDndDim] = useState<boolean>(true);
  const [dndActive, setDndActive] = useState<boolean>(false);
  const [aodBurnInShift, setAodBurnInShift] = useState<boolean>(true);
  const [dataColorMode, setDataColorMode] = useState<DataColorMode>('accent');
  const [useLiveClock, setUseLiveClock] = useState<boolean>(false);
  const [manualTime, setManualTime] = useState<string>('11:05');
  const [timeFormat, setTimeFormat] = useState<TimeFormatMode>('system');
  const [leadingZero, setLeadingZero] = useState<boolean>(true);
  const [dateFormat, setDateFormat] = useState<DateFormatMode>('system');
  const [colonBlink, setColonBlink] = useState<boolean>(true);
  const [showDialBackdrop, setShowDialBackdrop] = useState<boolean>(true);
  const [clockSize, setClockSize] = useState<number>(DEFAULT_CLOCK_SIZE);
  const [digitWidth, setDigitWidth] = useState<number>(DEFAULT_DIGIT_WIDTH);
  const [aodShiftMode, setAodShiftMode] = useState<AodShiftMode>('none');
  const [showSafeGuides, setShowSafeGuides] = useState<boolean>(false);
  const [useGarminApproxGlow, setUseGarminApproxGlow] = useState<boolean>(false);

  const [now, setNow] = useState<Date>(() => new Date());
  const rafRef = useRef<number | null>(null);
  const dimRafRef = useRef<number | null>(null);
  const activeMixRef = useRef<number>(1);
  const idleDimMixRef = useRef<number>(0);
  const watchCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const systemLocale =
    typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-GB';
  const systemIs24Hour = useMemo(() => {
    try {
      const resolved = new Intl.DateTimeFormat(systemLocale, { hour: 'numeric' }).resolvedOptions();
      if (resolved.hourCycle) {
        return resolved.hourCycle === 'h23' || resolved.hourCycle === 'h24';
      }
      return resolved.hour12 !== true;
    } catch {
      return true;
    }
  }, [systemLocale]);
  const use24Hour = timeFormat === 'system' ? systemIs24Hour : timeFormat === '24h';
  const defaultDateText = useMemo(
    () => formatDisplayDate(now, dateFormat, systemLocale, use24Hour),
    [now, dateFormat, systemLocale, use24Hour]
  );

  const [activeSlots, setActiveSlots] = useState<WatchSlotSet>({
    headerLeft: { enabled: true, metric: 'date', value: defaultDateText },
    headerRight: { enabled: true, metric: 'temp', value: '19°C' },
    top: { enabled: true, metric: 'steps', value: '6420', progress: 0.72 },
    bottom: { enabled: true, metric: 'battery', value: '85%', progress: 0.85 },
    left: { enabled: true, metric: 'body_battery', value: '80', progress: 0.80 },
    right: { enabled: true, metric: 'stress', value: '32', progress: 0.32 },
  });

  const [aodSelections, setAodSelections] = useState<Record<SlotKey, AodSlotSelection>>({
    headerLeft: 'mirror',
    headerRight: 'mirror',
    top: 'mirror',
    bottom: 'mirror',
    left: 'mirror',
    right: 'mirror',
  });
  const [customAodSlots, setCustomAodSlots] = useState<WatchSlotSet>({
    headerLeft: { enabled: true, metric: 'date', value: defaultDateText },
    headerRight: { enabled: true, metric: 'temp', value: '19°C' },
    top: { enabled: true, metric: 'steps', value: '6420', progress: 0.72 },
    bottom: { enabled: true, metric: 'battery', value: '85%', progress: 0.85 },
    left: { enabled: true, metric: 'body_battery', value: '80', progress: 0.80 },
    right: { enabled: true, metric: 'stress', value: '32', progress: 0.32 },
  });
  const [slotEditorTarget, setSlotEditorTarget] = useState<'active' | 'aod'>('active');

  const lastDefaultDateRef = useRef<string>(defaultDateText);

  useEffect(() => {
    const prevDate = lastDefaultDateRef.current;
    if (prevDate === defaultDateText) return;
    lastDefaultDateRef.current = defaultDateText;
    const syncRollover = (prev: WatchSlotSet): WatchSlotSet => ({
      headerLeft:
        prev.headerLeft.metric === 'date' && prev.headerLeft.value === prevDate
          ? { ...prev.headerLeft, value: defaultDateText }
          : prev.headerLeft,
      headerRight:
        prev.headerRight.metric === 'date' && prev.headerRight.value === prevDate
          ? { ...prev.headerRight, value: defaultDateText }
          : prev.headerRight,
      top:
        prev.top.metric === 'date' && prev.top.value === prevDate
          ? { ...prev.top, value: defaultDateText }
          : prev.top,
      bottom:
        prev.bottom.metric === 'date' && prev.bottom.value === prevDate
          ? { ...prev.bottom, value: defaultDateText }
          : prev.bottom,
      left: prev.left,
      right: prev.right,
    });
    setActiveSlots(syncRollover);
    setCustomAodSlots(syncRollover);
  }, [defaultDateText]);

  useEffect(() => {
    loadNixieAssets()
      .then(setBundle)
      .catch((err) => setLoadError(err instanceof Error ? err.message : String(err)));
  }, []);

  useEffect(() => {
    if (!useLiveClock && (!colonBlink || powerMode === 'aod')) return;
    let lastSec = new Date().getSeconds();
    const id = window.setInterval(() => {
      const d = new Date();
      const s = d.getSeconds();
      if (s !== lastSec) {
        lastSec = s;
        setNow(d);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [useLiveClock, colonBlink, powerMode]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (dimRafRef.current !== null) window.cancelAnimationFrame(dimRafRef.current);
    };
  }, []);

  const animateIdleDim = (to: number, durationMs = 250) => {
    if (dimRafRef.current !== null) {
      window.cancelAnimationFrame(dimRafRef.current);
      dimRafRef.current = null;
    }
    const from = idleDimMixRef.current;
    if (!wakeAnim || Math.abs(from - to) < 0.001) {
      idleDimMixRef.current = to;
      setIdleDimMix(to);
      return;
    }
    const startTime = performance.now();
    const tick = (tNow: number) => {
      const raw = Math.min(1, (tNow - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - raw, 3);
      const val = from + (to - from) * eased;
      idleDimMixRef.current = val;
      setIdleDimMix(val);
      if (raw < 1) {
        dimRafRef.current = window.requestAnimationFrame(tick);
      } else {
        idleDimMixRef.current = to;
        setIdleDimMix(to);
        dimRafRef.current = null;
      }
    };
    dimRafRef.current = window.requestAnimationFrame(tick);
  };

  const animatePowerTransition = (targetMode: WatchPowerMode, durationMs = 280) => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (targetMode === 'active') {
      setAodShiftMode('none');
      animateIdleDim(0, 140);
    }

    const from = activeMixRef.current;
    const to = targetMode === 'active' ? 1 : 0;
    setPowerMode(targetMode);

    if (!wakeAnim || Math.abs(from - to) < 0.001) {
      activeMixRef.current = to;
      setActiveMix(to);
      setIsAnimating(false);
      return;
    }

    setIsAnimating(true);
    const startTime = performance.now();

    const tick = (tNow: number) => {
      const raw = Math.min(1, (tNow - startTime) / durationMs);
      const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      const val = from + (to - from) * eased;
      activeMixRef.current = val;
      setActiveMix(val);

      if (raw < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        activeMixRef.current = to;
        setActiveMix(to);
        setIsAnimating(false);
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  const handleTriggerWake = () => {
    setAodShiftMode('none');
    animateIdleDim(0, 120);
    if (wakeAnim && activeMixRef.current > 0.95) {
      activeMixRef.current = 0;
      setActiveMix(0);
    }
    animatePowerTransition('active', 280);
  };

  const handleTriggerSleep = () => {
    animateIdleDim(0, 120);
    animatePowerTransition('aod', 280);
  };

  const handleIdleDimModeChange = (mode: number) => {
    setIdleDimMode(mode);
    if (mode === 0 && idleDimMixRef.current > 0) {
      animateIdleDim(0, 120);
    }
  };

  const handleAodBurnInShiftChange = (enabled: boolean) => {
    setAodBurnInShift(enabled);
    if (!enabled) {
      setAodShiftMode('none');
    }
  };

  const handleResetDefaults = () => {
    setLampHex(LAMP_PRESETS.amber.hex);
    setActiveBrightness(1.0);
    setIdleDimMode(2);
    setWakeAnim(true);
    setAodBrightness(AOD_DEFAULT_BRIGHTNESS);
    setAodDndDim(true);
    setDndActive(false);
    setAodBurnInShift(true);
    setDataColorMode('accent');
    setTimeFormat('system');
    setLeadingZero(true);
    setDateFormat('system');
    setColonBlink(true);
    setShowDialBackdrop(true);
    setClockSize(DEFAULT_CLOCK_SIZE);
    setDigitWidth(DEFAULT_DIGIT_WIDTH);
    setAodShiftMode('none');
    animateIdleDim(0, 120);
    const sysDate = formatDisplayDate(now, 'system', systemLocale, systemIs24Hour);
    const defaultSet: WatchSlotSet = {
      headerLeft: { enabled: true, metric: 'date', value: sysDate },
      headerRight: { enabled: true, metric: 'temp', value: '19°C' },
      top: { enabled: true, metric: 'steps', value: '6420', progress: 0.72 },
      bottom: { enabled: true, metric: 'battery', value: '85%', progress: 0.85 },
      left: { enabled: true, metric: 'body_battery', value: '80', progress: 0.80 },
      right: { enabled: true, metric: 'stress', value: '32', progress: 0.32 },
    };
    setActiveSlots(defaultSet);
    setCustomAodSlots(defaultSet);
    setAodSelections({
      headerLeft: 'mirror',
      headerRight: 'mirror',
      top: 'mirror',
      bottom: 'mirror',
      left: 'mirror',
      right: 'mirror',
    });
  };

  const handleToggleIdleFade = () => {
    if (powerMode !== 'active') {
      handleTriggerWake();
      return;
    }
    animateIdleDim(idleDimMixRef.current > 0.5 ? 0 : 1, 250);
  };

  const handleCycleAodShift = () => {
    setAodShiftMode((cur) =>
      cur === 'none'
        ? 'p0'
        : cur === 'p0'
          ? 'p1'
          : cur === 'p1'
            ? 'p2'
            : cur === 'p2'
              ? 'p3'
              : 'none'
    );
  };

  const handleCycleLamp = (dir: 1 | -1) => {
    const curIdx = PRESET_KEYS.findIndex(
      (k) => LAMP_PRESETS[k].hex.toLowerCase() === lampHex.toLowerCase()
    );
    const nextIdx =
      curIdx === -1 ? 0 : (curIdx + dir + PRESET_KEYS.length) % PRESET_KEYS.length;
    setLampHex(LAMP_PRESETS[PRESET_KEYS[nextIdx]].hex);
  };

  const syncDateSlots = (fmt: DateFormatMode, is24h: boolean) => {
    const formatted = formatDisplayDate(now, fmt, systemLocale, is24h);
    const patchDate = (prev: WatchSlotSet): WatchSlotSet => ({
      headerLeft: prev.headerLeft.metric === 'date' ? { ...prev.headerLeft, value: formatted } : prev.headerLeft,
      headerRight: prev.headerRight.metric === 'date' ? { ...prev.headerRight, value: formatted } : prev.headerRight,
      top: prev.top.metric === 'date' ? { ...prev.top, value: formatted } : prev.top,
      bottom: prev.bottom.metric === 'date' ? { ...prev.bottom, value: formatted } : prev.bottom,
      left: prev.left,
      right: prev.right,
    });
    setActiveSlots(patchDate);
    setCustomAodSlots(patchDate);
  };

  const handleDateFormatChange = (next: DateFormatMode) => {
    setDateFormat(next);
    syncDateSlots(next, use24Hour);
  };

  const handleTimeFormatChange = (next: TimeFormatMode) => {
    setTimeFormat(next);
    const next24h = next === 'system' ? systemIs24Hour : next === '24h';
    if (dateFormat === 'system') {
      syncDateSlots(dateFormat, next24h);
    }
  };

  const handleSlotEditorTargetChange = (target: 'active' | 'aod') => {
    setSlotEditorTarget(target);
    animatePowerTransition(target, 280);
  };

  const handleAodSelectionChange = (key: SlotKey, selection: AodSlotSelection) => {
    setAodSelections((prev) => ({ ...prev, [key]: selection }));
    if (selection !== 'mirror' && selection !== 'off') {
      const found = WIDGET_METRICS.find((m) => m.id === selection);
      if (found) {
        const value = selection === 'date' ? defaultDateText : found.defaultValue;
        setCustomAodSlots((prev) => {
          if (key === 'headerLeft' || key === 'headerRight') {
            return { ...prev, [key]: { enabled: true, metric: selection, value } };
          }
          return {
            ...prev,
            [key]: { enabled: true, metric: selection, value, progress: found.defaultProgress },
          };
        });
      }
    }
  };

  const handleUpdateHeaderSlot = (
    target: 'active' | 'aod',
    key: 'headerLeft' | 'headerRight',
    patch: Partial<HeaderSlotConfig>
  ) => {
    const setter = target === 'aod' ? setCustomAodSlots : setActiveSlots;
    setter((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const handleUpdatePeripheralSlot = (
    target: 'active' | 'aod',
    key: 'top' | 'bottom' | 'left' | 'right',
    patch: Partial<SlotConfig>
  ) => {
    const setter = target === 'aod' ? setCustomAodSlots : setActiveSlots;
    setter((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const handleSetAllSlots = (target: 'active' | 'aod', enabled: boolean) => {
    if (target === 'aod') {
      const val: AodSlotSelection = enabled ? 'mirror' : 'off';
      setAodSelections({
        headerLeft: val,
        headerRight: val,
        top: val,
        bottom: val,
        left: val,
        right: val,
      });
      return;
    }
    setActiveSlots((prev) => ({
      headerLeft: { ...prev.headerLeft, enabled },
      headerRight: { ...prev.headerRight, enabled },
      top: { ...prev.top, enabled },
      bottom: { ...prev.bottom, enabled },
      left: { ...prev.left, enabled },
      right: { ...prev.right, enabled },
    }));
  };

  const effectiveAodSlots: WatchSlotSet = useMemo(() => {
    const resolveHeader = (key: 'headerLeft' | 'headerRight'): HeaderSlotConfig => {
      const sel = aodSelections[key];
      if (sel === 'mirror') return activeSlots[key];
      if (sel === 'off') return { ...activeSlots[key], enabled: false };
      return { ...customAodSlots[key], enabled: true, metric: sel };
    };
    const resolveSlot = (key: 'top' | 'bottom' | 'left' | 'right'): SlotConfig => {
      const sel = aodSelections[key];
      if (sel === 'mirror') return activeSlots[key];
      if (sel === 'off') return { ...activeSlots[key], enabled: false };
      return { ...customAodSlots[key], enabled: true, metric: sel };
    };
    return {
      headerLeft: resolveHeader('headerLeft'),
      headerRight: resolveHeader('headerRight'),
      top: resolveSlot('top'),
      bottom: resolveSlot('bottom'),
      left: resolveSlot('left'),
      right: resolveSlot('right'),
    };
  }, [activeSlots, aodSelections, customAodSlots]);

  const handleToggleAllSlots = () => {
    const cur = powerMode === 'aod' ? effectiveAodSlots : activeSlots;
    const anyOn =
      cur.headerLeft.enabled ||
      cur.headerRight.enabled ||
      cur.top.enabled ||
      cur.bottom.enabled ||
      cur.left.enabled ||
      cur.right.enabled;
    handleSetAllSlots(powerMode === 'aod' ? 'aod' : 'active', !anyOn);
  };

  const digits = useMemo(
    () => parseTimeToDigits(useLiveClock, now, manualTime, use24Hour, leadingZero),
    [useLiveClock, now, manualTime, use24Hour, leadingZero]
  );

  const colonVisible = !colonBlink || now.getSeconds() % 2 === 0;

  const renderOptions: WatchRenderOptions = useMemo(
    () => ({
      activeMix,
      digits,
      lampHex,
      colonVisible,
      showDialBackdrop,
      clockSize,
      digitWidth,
      aodShiftMode: aodBurnInShift ? aodShiftMode : 'none',
      activeBrightness,
      aodBrightness,
      aodDndDim: aodDndDim && dndActive,
      idleDimMix,
      dataColorMode,
      showSafeGuides,
      useGarminApproxGlow,
      activeSlots,
      aodSlots: effectiveAodSlots,
    }),
    [
      activeMix,
      digits,
      lampHex,
      colonVisible,
      showDialBackdrop,
      clockSize,
      digitWidth,
      aodBurnInShift,
      aodShiftMode,
      activeBrightness,
      aodBrightness,
      aodDndDim,
      dndActive,
      idleDimMix,
      dataColorMode,
      showSafeGuides,
      useGarminApproxGlow,
      activeSlots,
      effectiveAodSlots,
    ]
  );

  // Trigger smooth idle backlight dim preview after configured Idle Auto-Dim delay when not dimming
  useEffect(() => {
    if (powerMode !== 'active' || isAnimating || idleDimMix > 0.01) return;
    const opt = IDLE_DIM_OPTIONS.find((o) => o.id === idleDimMode);
    if (!opt || opt.seconds <= 0) return;
    const id = window.setTimeout(() => {
      animateIdleDim(1, 250);
    }, opt.seconds * 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [powerMode, isAnimating, idleDimMode, idleDimMix, activeBrightness, wakeAnim]);

  const handleExportPng = () => {
    if (activeTab !== 'studio') {
      setActiveTab('studio');
      return;
    }
    const canvas = watchCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `nixie_garmin_${powerMode}_${digits.join('')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="min-h-screen bg-[#07080a] text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-[#07080a]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 md:py-0 md:h-14 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <span className="text-base font-semibold tracking-tight text-zinc-100 whitespace-nowrap shrink-0">
            Nixie Pro Studio
          </span>

          <button
            type="button"
            onClick={handleExportPng}
            className="md:order-3 inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-white text-zinc-950 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export 454px PNG</span>
            <span className="sm:hidden">Export PNG</span>
          </button>

          <nav className="md:order-2 w-full md:w-auto flex items-center justify-between sm:justify-start gap-4 sm:gap-6 text-sm font-medium border-t border-zinc-800/70 pt-2 md:border-t-0 md:pt-0">
            {(
              [
                { id: 'studio', label: 'Watch Face' },
                { id: 'layers', label: 'Layer Inspector' },
                { id: 'verify', label: 'Asset Verifier' },
              ] as const
            ).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer text-xs sm:text-sm ${
                  activeTab === id
                    ? 'border-orange-500 text-zinc-100'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {loadError ? (
          <div className="rounded-xl border border-red-900/60 bg-red-950/20 p-6 text-sm text-red-200">
            Failed to load Nixie Pro assets: {loadError}
          </div>
        ) : !bundle ? (
          <div className="min-h-[460px] flex flex-col items-center justify-center gap-3 text-zinc-400 text-sm">
            <div className="w-6 h-6 rounded-full border-2 border-zinc-700 border-t-orange-500 animate-spin" />
            <span className="font-mono-nixie text-xs">
              Loading {GARMIN_EXPECTED_BITMAPS} Garmin L drawables & BMFont atlas…
            </span>
          </div>
        ) : activeTab === 'studio' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 xl:col-span-8 lg:sticky lg:top-20 rounded-xl bg-[#0d0f14] border border-zinc-800/80 overflow-hidden">
              <DevicePreviewStage
                bundle={bundle}
                options={renderOptions}
                powerMode={powerMode}
                aodBurnInShift={aodBurnInShift}
                wakeAnim={wakeAnim}
                canvasRef={watchCanvasRef}
                onTriggerWake={handleTriggerWake}
                onTriggerSleep={handleTriggerSleep}
                onToggleIdleFade={handleToggleIdleFade}
                onCycleAodShift={handleCycleAodShift}
                onToggleGuides={() => setShowSafeGuides((v) => !v)}
                onCycleLamp={handleCycleLamp}
                onToggleAllSlots={handleToggleAllSlots}
                isAnimating={isAnimating}
                isIdleDimmed={idleDimMix > 0.5}
              />
            </div>

            <div className="lg:col-span-5 xl:col-span-4 rounded-xl bg-[#0d0f14] border border-zinc-800/80 p-5">
              <ControlsPanel
                powerMode={powerMode}
                onPowerModeChange={(next) => animatePowerTransition(next, 280)}
                activeBrightness={activeBrightness}
                onActiveBrightnessChange={(factor) => {
                  setActiveBrightness(factor);
                  if (powerMode === 'active' && idleDimMixRef.current > 0) animateIdleDim(0, 120);
                }}
                idleDimMode={idleDimMode}
                onIdleDimModeChange={handleIdleDimModeChange}
                wakeAnim={wakeAnim}
                onWakeAnimChange={setWakeAnim}
                aodBrightness={aodBrightness}
                onAodBrightnessChange={setAodBrightness}
                aodDndDim={aodDndDim}
                onAodDndDimChange={setAodDndDim}
                dndActive={dndActive}
                onDndActiveChange={setDndActive}
                aodBurnInShift={aodBurnInShift}
                onAodBurnInShiftChange={handleAodBurnInShiftChange}
                dataColorMode={dataColorMode}
                onDataColorModeChange={(mode) => {
                  setDataColorMode(mode);
                  if (powerMode === 'active' && idleDimMixRef.current > 0) animateIdleDim(0, 120);
                }}
                lampHex={lampHex}
                onLampHexChange={(hex) => {
                  setLampHex(hex);
                  if (powerMode === 'active' && idleDimMixRef.current > 0) animateIdleDim(0, 120);
                }}
                useLiveClock={useLiveClock}
                onUseLiveClockChange={setUseLiveClock}
                manualTime={manualTime}
                onManualTimeChange={setManualTime}
                timeFormat={timeFormat}
                onTimeFormatChange={handleTimeFormatChange}
                use24Hour={use24Hour}
                leadingZero={leadingZero}
                onLeadingZeroChange={setLeadingZero}
                dateFormat={dateFormat}
                onDateFormatChange={handleDateFormatChange}
                defaultDateText={defaultDateText}
                colonBlink={colonBlink}
                onColonBlinkChange={setColonBlink}
                showDialBackdrop={showDialBackdrop}
                onShowDialBackdropChange={(val) => {
                  setShowDialBackdrop(val);
                  if (powerMode === 'active' && idleDimMixRef.current > 0) animateIdleDim(0, 120);
                }}
                clockSize={clockSize}
                onClockSizeChange={(size) => {
                  setClockSize(size);
                  if (powerMode === 'active' && idleDimMixRef.current > 0) animateIdleDim(0, 120);
                }}
                digitWidth={digitWidth}
                onDigitWidthChange={(width) => {
                  setDigitWidth(width);
                  if (powerMode === 'active' && idleDimMixRef.current > 0) animateIdleDim(0, 120);
                }}
                useGarminApproxGlow={useGarminApproxGlow}
                onUseGarminApproxGlowChange={setUseGarminApproxGlow}
                activeSlots={activeSlots}
                aodSlots={effectiveAodSlots}
                aodSelections={aodSelections}
                onAodSelectionChange={handleAodSelectionChange}
                slotEditorTarget={slotEditorTarget}
                onSlotEditorTargetChange={handleSlotEditorTargetChange}
                onUpdateHeaderSlot={handleUpdateHeaderSlot}
                onUpdatePeripheralSlot={handleUpdatePeripheralSlot}
                onSetAllSlots={handleSetAllSlots}
                onResetDefaults={handleResetDefaults}
              />
            </div>
          </div>
        ) : activeTab === 'layers' ? (
          <LayerInspector bundle={bundle} lampHex={lampHex} />
        ) : (
          <VerificationPanel bundle={bundle} />
        )}
      </main>
    </div>
  );
}

export default App;
