import React from 'react';
import { Clock, Palette, Sliders, Cpu } from 'lucide-react';
import {
  DataColorMode,
  HeaderSlotConfig,
  SlotConfig,
  WatchPowerMode,
  WatchSlotSet,
} from '../nixie/compositor';
import {
  ACTIVE_BRIGHTNESS_OPTIONS,
  AOD_BRIGHTNESS_OPTIONS,
  DATE_FORMAT_OPTIONS,
  DateFormatMode,
  IconName,
  LAMP_PRESETS,
  LampPresetKey,
  TUBE_L,
  WIDGET_METRICS,
  formatDisplayDate,
} from '../nixie/spec';
import type { AodSlotSelection, SlotKey } from '../App';

interface ControlsPanelProps {
  powerMode: WatchPowerMode;
  onPowerModeChange: (mode: WatchPowerMode) => void;
  activeBrightness: number;
  onActiveBrightnessChange: (factor: number) => void;
  aodBrightness: number;
  onAodBrightnessChange: (factor: number) => void;
  aodDndDim: boolean;
  onAodDndDimChange: (val: boolean) => void;
  dataColorMode: DataColorMode;
  onDataColorModeChange: (mode: DataColorMode) => void;
  lampHex: string;
  onLampHexChange: (hex: string) => void;
  useLiveClock: boolean;
  onUseLiveClockChange: (live: boolean) => void;
  manualTime: string;
  onManualTimeChange: (hhmm: string) => void;
  use24Hour: boolean;
  onUse24HourChange: (val: boolean) => void;
  leadingZero: boolean;
  onLeadingZeroChange: (val: boolean) => void;
  dateFormat: DateFormatMode;
  onDateFormatChange: (fmt: DateFormatMode) => void;
  defaultDateText: string;
  colonBlink: boolean;
  onColonBlinkChange: (val: boolean) => void;
  showDialBackdrop: boolean;
  onShowDialBackdropChange: (val: boolean) => void;
  useGarminApproxGlow: boolean;
  onUseGarminApproxGlowChange: (val: boolean) => void;
  activeSlots: WatchSlotSet;
  aodSlots: WatchSlotSet;
  aodSelections: Record<SlotKey, AodSlotSelection>;
  onAodSelectionChange: (key: SlotKey, selection: AodSlotSelection) => void;
  slotEditorTarget: 'active' | 'aod';
  onSlotEditorTargetChange: (target: 'active' | 'aod') => void;
  onUpdateHeaderSlot: (
    target: 'active' | 'aod',
    key: 'headerLeft' | 'headerRight',
    patch: Partial<HeaderSlotConfig>
  ) => void;
  onUpdatePeripheralSlot: (
    target: 'active' | 'aod',
    key: 'top' | 'bottom' | 'left' | 'right',
    patch: Partial<SlotConfig>
  ) => void;
  onSetAllSlots: (target: 'active' | 'aod', enabled: boolean) => void;
}

export const ControlsPanel: React.FC<ControlsPanelProps> = ({
  powerMode,
  onPowerModeChange,
  activeBrightness,
  onActiveBrightnessChange,
  aodBrightness,
  onAodBrightnessChange,
  aodDndDim,
  onAodDndDimChange,
  dataColorMode,
  onDataColorModeChange,
  lampHex,
  onLampHexChange,
  useLiveClock,
  onUseLiveClockChange,
  manualTime,
  onManualTimeChange,
  use24Hour,
  onUse24HourChange,
  leadingZero,
  onLeadingZeroChange,
  dateFormat,
  onDateFormatChange,
  defaultDateText,
  colonBlink,
  onColonBlinkChange,
  showDialBackdrop,
  onShowDialBackdropChange,
  useGarminApproxGlow,
  onUseGarminApproxGlowChange,
  activeSlots,
  aodSlots,
  aodSelections,
  onAodSelectionChange,
  slotEditorTarget,
  onSlotEditorTargetChange,
  onUpdateHeaderSlot,
  onUpdatePeripheralSlot,
  onSetAllSlots,
}) => {
  const editingTarget: 'active' | 'aod' = slotEditorTarget;
  const currentSlots = editingTarget === 'aod' ? aodSlots : activeSlots;

  const anySlotOn =
    currentSlots.headerLeft.enabled ||
    currentSlots.headerRight.enabled ||
    currentSlots.top.enabled ||
    currentSlots.bottom.enabled ||
    currentSlots.left.enabled ||
    currentSlots.right.enabled;

  const activePreset = (
    Object.values(LAMP_PRESETS) as Array<{ label: string; hex: string }>
  ).find((p) => p.hex.toLowerCase() === lampHex.toLowerCase());

  const handleHeaderMetricSelect = (key: 'headerLeft' | 'headerRight', rawValue: string) => {
    if (editingTarget === 'aod') {
      onAodSelectionChange(key, rawValue as AodSlotSelection);
      return;
    }
    const found = WIDGET_METRICS.find((m) => m.id === rawValue);
    if (!found) return;
    onUpdateHeaderSlot('active', key, {
      metric: found.id,
      value: found.id === 'date' ? defaultDateText : found.defaultValue,
    });
  };

  const handlePeripheralMetricSelect = (
    slotKey: 'top' | 'bottom' | 'left' | 'right',
    rawValue: string
  ) => {
    if (editingTarget === 'aod') {
      onAodSelectionChange(slotKey, rawValue as AodSlotSelection);
      return;
    }
    const found = WIDGET_METRICS.find((m) => m.id === rawValue);
    if (!found) return;
    onUpdatePeripheralSlot('active', slotKey, {
      metric: found.id,
      value: found.id === 'date' ? defaultDateText : found.defaultValue,
      progress: found.defaultProgress,
    });
  };

  return (
    <div className="space-y-6">
      {/* Display & Always On (matches Garmin fēnix Customize menu) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-zinc-300">Display & Always On</h3>
          <span className="text-[11px] font-mono-nixie text-zinc-500">
            Single L · {TUBE_L.tube[0]}×{TUBE_L.tube[1]}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onPowerModeChange('active')}
            className={`text-left px-3 py-2 rounded-lg border transition cursor-pointer ${
              powerMode === 'active'
                ? 'bg-zinc-900 border-zinc-500 text-zinc-100'
                : 'bg-[#090b0f] border-zinc-800/80 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            }`}
          >
            <div className="text-xs font-semibold">Active</div>
            <div className="text-[11px] font-mono-nixie text-zinc-500">
              {ACTIVE_BRIGHTNESS_OPTIONS.find((o) => Math.abs(o.factor - activeBrightness) < 0.02)?.label ?? `${Math.round(activeBrightness * 100)}%`} · Tubes
            </div>
          </button>
          <button
            type="button"
            onClick={() => onPowerModeChange('aod')}
            className={`text-left px-3 py-2 rounded-lg border transition cursor-pointer ${
              powerMode === 'aod'
                ? 'bg-zinc-900 border-zinc-500 text-zinc-100'
                : 'bg-[#090b0f] border-zinc-800/80 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            }`}
          >
            <div className="text-xs font-semibold">Always On (AOD)</div>
            <div className="text-[11px] font-mono-nixie text-zinc-500">
              {aodDndDim ? '35% DND' : `${Math.round(aodBrightness * 100)}% Glow`} · &lt;6%
            </div>
          </button>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Active Brightness</span>
            <span className="font-mono-nixie text-zinc-300">{Math.round(activeBrightness * 100)}%</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {ACTIVE_BRIGHTNESS_OPTIONS.map((opt) => {
              const selected = Math.abs(activeBrightness - opt.factor) < 0.02;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onActiveBrightnessChange(opt.factor)}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-zinc-900 border-zinc-500 text-zinc-100'
                      : 'bg-[#090b0f] border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>AOD Brightness</span>
            <span className="font-mono-nixie text-zinc-300">
              {aodDndDim ? '35% (DND)' : `${Math.round(aodBrightness * 100)}%`}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {AOD_BRIGHTNESS_OPTIONS.map((opt) => {
              const selected = Math.abs(aodBrightness - opt.factor) < 0.02;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onAodBrightnessChange(opt.factor)}
                  className={`px-1.5 py-1.5 rounded-lg text-[10.5px] font-medium border transition cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-zinc-900 border-zinc-500 text-zinc-100'
                      : 'bg-[#090b0f] border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 text-xs text-zinc-300 gap-3">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <Cpu className="w-3.5 h-3.5 text-zinc-400" />
            <span>Dial Texture</span>
            <input
              type="checkbox"
              checked={showDialBackdrop}
              onChange={(e) => onShowDialBackdropChange(e.target.checked)}
              className="accent-orange-500 rounded ml-1"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <span>DND Auto-Dim</span>
            <input
              type="checkbox"
              checked={aodDndDim}
              onChange={(e) => onAodDndDimChange(e.target.checked)}
              className="accent-orange-500 rounded"
            />
          </label>
        </div>
      </section>

      {/* Accent Color (18 Garmin Connect IQ Presets) */}
      <section className="space-y-2.5 pt-4 border-t border-zinc-800/70">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-zinc-400" />
            Accent Color (18)
          </h3>
          <span className="text-xs font-mono-nixie text-zinc-400">
            {activePreset ? `${activePreset.label} · ${lampHex}` : lampHex.toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-6 gap-1.5">
          {(Object.entries(LAMP_PRESETS) as [LampPresetKey, { label: string; hex: string }][]).map(
            ([key, preset]) => {
              const selected = lampHex.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={key}
                  type="button"
                  title={`${preset.label} (${preset.hex})`}
                  aria-label={`${preset.label} (${preset.hex})`}
                  onClick={() => onLampHexChange(preset.hex)}
                  className={`group flex flex-col items-center justify-start gap-1 py-1.5 px-0.5 rounded-lg border transition cursor-pointer h-full ${
                    selected
                      ? 'bg-zinc-900 border-zinc-300 text-zinc-100 ring-1 ring-zinc-400/50'
                      : 'bg-[#090b0f] border-zinc-800/80 text-zinc-400 hover:border-zinc-600'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full border border-white/20 shrink-0 transition-transform group-hover:scale-110"
                    style={{
                      backgroundColor: preset.hex,
                      boxShadow: selected ? `0 0 12px ${preset.hex}` : `0 0 5px ${preset.hex}88`,
                    }}
                  />
                  <span className="text-[9px] tracking-tight leading-[1.12] w-full px-0.5 text-center break-words">
                    {preset.label}
                  </span>
                </button>
              );
            }
          )}
        </div>

        <label className="flex items-center justify-between gap-3 pt-1 text-xs text-zinc-400">
          <span>Custom Tint</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={lampHex}
              onChange={(e) => onLampHexChange(e.target.value.toUpperCase())}
              className="w-7 h-7 rounded bg-transparent border border-zinc-700 cursor-pointer"
            />
            <input
              type="text"
              value={lampHex}
              onChange={(e) => {
                const v = e.target.value;
                if (/^#[0-9a-fA-F]{0,6}$/.test(v)) onLampHexChange(v);
              }}
              className="w-24 px-2 py-1 rounded bg-[#090b0f] border border-zinc-800 text-xs font-mono-nixie text-zinc-200 focus:outline-none focus:border-zinc-500"
            />
          </div>
        </label>
      </section>

      {/* Time & Style */}
      <section className="space-y-3 pt-4 border-t border-zinc-800/70">
        <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-zinc-400" />
          Style & Time
        </h3>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onUseLiveClockChange(false)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
              !useLiveClock
                ? 'bg-zinc-900 border-zinc-500 text-zinc-100'
                : 'bg-[#090b0f] border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Reference Time
          </button>
          <button
            type="button"
            onClick={() => onUseLiveClockChange(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
              useLiveClock
                ? 'bg-zinc-900 border-zinc-500 text-zinc-100'
                : 'bg-[#090b0f] border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            System Clock
          </button>
        </div>

        {!useLiveClock && (
          <div className="flex items-center justify-between gap-2">
            <input
              type="time"
              value={manualTime}
              onChange={(e) => onManualTimeChange(e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#090b0f] border border-zinc-800 text-xs font-mono-nixie text-zinc-100 focus:outline-none focus:border-zinc-500"
            />
            <button
              type="button"
              onClick={() => onManualTimeChange('11:05')}
              className="px-2 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-mono-nixie text-zinc-300 cursor-pointer"
            >
              11:05
            </button>
            <button
              type="button"
              onClick={() => onManualTimeChange('10:08')}
              className="px-2 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-mono-nixie text-zinc-300 cursor-pointer"
            >
              10:08
            </button>
            <button
              type="button"
              onClick={() => onManualTimeChange('23:58')}
              className="px-2 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-mono-nixie text-zinc-300 cursor-pointer"
            >
              23:58
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-300">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={use24Hour}
              onChange={(e) => onUse24HourChange(e.target.checked)}
              className="accent-orange-500 rounded"
            />
            24-Hour
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={leadingZero}
              onChange={(e) => onLeadingZeroChange(e.target.checked)}
              className="accent-orange-500 rounded"
            />
            <span>Leading Zero ({leadingZero ? '09:05' : '9:05'})</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={colonBlink}
              onChange={(e) => onColonBlinkChange(e.target.checked)}
              className="accent-orange-500 rounded"
            />
            Blinking Colon
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 text-xs text-zinc-300">
          <span className="text-zinc-400">Date Format</span>
          <select
            value={dateFormat}
            onChange={(e) => onDateFormatChange(e.target.value as DateFormatMode)}
            className="px-2 py-1 rounded bg-[#090b0f] border border-zinc-800 text-[11px] text-zinc-200"
          >
            {DATE_FORMAT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.id === 'system' ? `System (${defaultDateText})` : opt.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Data (Garmin Native Field & Color Hierarchy) */}
      <section className="space-y-3 pt-4 border-t border-zinc-800/70">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-zinc-400" />
            Data Fields (6)
          </h3>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSetAllSlots(editingTarget, !anySlotOn)}
              className="text-[11px] text-zinc-400 hover:text-zinc-100 underline underline-offset-2 cursor-pointer"
            >
              {anySlotOn ? 'Hide all' : 'Show all'}
            </button>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={useGarminApproxGlow}
                onChange={(e) => onUseGarminApproxGlowChange(e.target.checked)}
                className="accent-orange-500"
              />
              CIQ Halo
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onDataColorModeChange('accent')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              dataColorMode === 'accent'
                ? 'bg-zinc-900 border-zinc-500 text-zinc-100'
                : 'bg-[#090b0f] border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Data Color · Match Accent
          </button>
          <button
            type="button"
            onClick={() => onDataColorModeChange('silver')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              dataColorMode === 'silver'
                ? 'bg-zinc-900 border-zinc-500 text-zinc-100'
                : 'bg-[#090b0f] border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Data Color · White
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSlotEditorTargetChange('active')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              editingTarget === 'active'
                ? 'bg-zinc-800 border-zinc-500 text-zinc-100'
                : 'bg-[#090b0f] border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Active Data
          </button>
          <button
            type="button"
            onClick={() => onSlotEditorTargetChange('aod')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              editingTarget === 'aod'
                ? 'bg-orange-950/50 border-orange-500/70 text-orange-200'
                : 'bg-[#090b0f] border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            AOD Data
          </button>
        </div>

        <div className="divide-y divide-zinc-800/70 border-y border-zinc-800/70">
          {(
            [
              { key: 'headerLeft', title: 'Top Left' },
              { key: 'headerRight', title: 'Top Right' },
            ] as const
          ).map(({ key, title }) => {
            const hSlot = currentSlots[key];
            const isAod = editingTarget === 'aod';
            const aodSel = aodSelections[key];
            const showValueEditor = isAod
              ? aodSel !== 'mirror' && aodSel !== 'off'
              : hSlot.enabled;

            return (
              <div key={key} className="py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  {isAod ? (
                    <span className="text-xs font-medium text-zinc-200">{title}</span>
                  ) : (
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hSlot.enabled}
                        onChange={(e) =>
                          onUpdateHeaderSlot('active', key, { enabled: e.target.checked })
                        }
                        className="accent-orange-500"
                      />
                      {title}
                    </label>
                  )}
                  <select
                    value={isAod ? aodSel : hSlot.metric}
                    disabled={!isAod && !hSlot.enabled}
                    onChange={(e) => handleHeaderMetricSelect(key, e.target.value)}
                    className="px-2 py-1 rounded bg-[#090b0f] border border-zinc-800 text-[11px] text-zinc-200 disabled:opacity-40"
                  >
                    {isAod && (
                      <>
                        <option value="mirror">Same as Active</option>
                        <option value="off">Off</option>
                      </>
                    )}
                    {WIDGET_METRICS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {showValueEditor && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={hSlot.value}
                      maxLength={12}
                      onChange={(e) =>
                        onUpdateHeaderSlot(editingTarget, key, { value: e.target.value })
                      }
                      className="flex-1 px-2 py-1 rounded bg-[#090b0f] border border-zinc-800 text-xs font-mono-nixie text-zinc-100"
                    />
                    {hSlot.metric === 'date' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateHeaderSlot(editingTarget, key, {
                              value: formatDisplayDate(new Date(2026, 11, 19), dateFormat, 'en-GB', use24Hour),
                            })
                          }
                          className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono-nixie text-zinc-300 cursor-pointer"
                        >
                          EN
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateHeaderSlot(editingTarget, key, {
                              value: formatDisplayDate(new Date(2026, 11, 19), dateFormat, 'uk-UA', true),
                            })
                          }
                          className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono-nixie text-zinc-300 cursor-pointer"
                        >
                          UA
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {(
            [
              { key: 'top', title: 'Top Gauge' },
              { key: 'bottom', title: 'Bottom Gauge' },
              { key: 'left', title: 'Left Arc' },
              { key: 'right', title: 'Right Arc' },
            ] as const
          ).map(({ key, title }) => {
            const slot = currentSlots[key];
            const isAod = editingTarget === 'aod';
            const aodSel = aodSelections[key];
            const isArc = key === 'left' || key === 'right';
            const metricList = isArc
              ? WIDGET_METRICS.filter((m) => m.arcCompatible)
              : WIDGET_METRICS;
            const showValueEditor = isAod
              ? aodSel !== 'mirror' && aodSel !== 'off'
              : slot.enabled;

            return (
              <div key={key} className="py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  {isAod ? (
                    <span className="text-xs font-medium text-zinc-200">{title}</span>
                  ) : (
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={slot.enabled}
                        onChange={(e) =>
                          onUpdatePeripheralSlot('active', key, { enabled: e.target.checked })
                        }
                        className="accent-orange-500"
                      />
                      {title}
                    </label>
                  )}
                  <select
                    value={isAod ? aodSel : slot.metric}
                    disabled={!isAod && !slot.enabled}
                    onChange={(e) => handlePeripheralMetricSelect(key, e.target.value)}
                    className="px-2 py-1 rounded bg-[#090b0f] border border-zinc-800 text-[11px] text-zinc-200 disabled:opacity-40"
                  >
                    {isAod && (
                      <>
                        <option value="mirror">Same as Active</option>
                        <option value="off">Off</option>
                      </>
                    )}
                    {metricList.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {showValueEditor && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={slot.value}
                      maxLength={7}
                      onChange={(e) =>
                        onUpdatePeripheralSlot(editingTarget, key, { value: e.target.value })
                      }
                      className="w-20 px-2 py-1 rounded bg-[#090b0f] border border-zinc-800 text-xs font-mono-nixie text-zinc-100"
                    />
                    {WIDGET_METRICS.find((m) => m.id === slot.metric)?.arcCompatible && (
                      <>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(slot.progress * 100)}
                          onChange={(e) =>
                            onUpdatePeripheralSlot(editingTarget, key, {
                              progress: Number(e.target.value) / 100,
                            })
                          }
                          className="flex-1 accent-orange-500"
                        />
                        <span className="w-9 text-right text-[11px] font-mono-nixie text-zinc-400">
                          {Math.round(slot.progress * 100)}%
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
