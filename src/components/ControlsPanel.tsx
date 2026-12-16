import React from 'react';
import { Clock, Palette, Sliders, Cpu } from 'lucide-react';
import {
  HeaderSlotConfig,
  SlotConfig,
  WatchPowerMode,
  WatchSlotSet,
} from '../nixie/compositor';
import {
  DATE_LINE_Y,
  IconName,
  LAMP_PRESETS,
  LampPresetKey,
  TUBE_L,
  WIDGET_METRICS,
} from '../nixie/spec';

interface ControlsPanelProps {
  powerMode: WatchPowerMode;
  onPowerModeChange: (mode: WatchPowerMode) => void;
  lampHex: string;
  onLampHexChange: (hex: string) => void;
  useLiveClock: boolean;
  onUseLiveClockChange: (live: boolean) => void;
  manualTime: string;
  onManualTimeChange: (hhmm: string) => void;
  use24Hour: boolean;
  onUse24HourChange: (val: boolean) => void;
  colonBlink: boolean;
  onColonBlinkChange: (val: boolean) => void;
  showDialBackdrop: boolean;
  onShowDialBackdropChange: (val: boolean) => void;
  useGarminApproxGlow: boolean;
  onUseGarminApproxGlowChange: (val: boolean) => void;
  activeSlots: WatchSlotSet;
  aodSlots: WatchSlotSet;
  aodMirrorActive: boolean;
  onAodMirrorActiveChange: (mirror: boolean) => void;
  slotEditorTarget: 'active' | 'aod';
  onSlotEditorTargetChange: (target: 'active' | 'aod') => void;
  onCopyActiveToAod: () => void;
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
  lampHex,
  onLampHexChange,
  useLiveClock,
  onUseLiveClockChange,
  manualTime,
  onManualTimeChange,
  use24Hour,
  onUse24HourChange,
  colonBlink,
  onColonBlinkChange,
  showDialBackdrop,
  onShowDialBackdropChange,
  useGarminApproxGlow,
  onUseGarminApproxGlowChange,
  activeSlots,
  aodSlots,
  aodMirrorActive,
  onAodMirrorActiveChange,
  slotEditorTarget,
  onSlotEditorTargetChange,
  onCopyActiveToAod,
  onUpdateHeaderSlot,
  onUpdatePeripheralSlot,
  onSetAllSlots,
}) => {
  const editingTarget: 'active' | 'aod' = aodMirrorActive ? 'active' : slotEditorTarget;
  const currentSlots = editingTarget === 'aod' ? aodSlots : activeSlots;

  const anySlotOn =
    currentSlots.headerLeft.enabled ||
    currentSlots.headerRight.enabled ||
    currentSlots.top.enabled ||
    currentSlots.bottom.enabled ||
    currentSlots.left.enabled ||
    currentSlots.right.enabled;

  const handleHeaderMetricSelect = (key: 'headerLeft' | 'headerRight', metricId: IconName) => {
    const found = WIDGET_METRICS.find((m) => m.id === metricId);
    if (!found) return;
    const defaultVal = found.id === 'temp' ? '19°C' : found.defaultValue;
    onUpdateHeaderSlot(editingTarget, key, {
      metric: found.id,
      value: defaultVal,
    });
  };

  const handlePeripheralMetricSelect = (
    slotKey: 'top' | 'bottom' | 'left' | 'right',
    metricId: IconName
  ) => {
    const found = WIDGET_METRICS.find((m) => m.id === metricId);
    if (!found) return;
    onUpdatePeripheralSlot(editingTarget, slotKey, {
      metric: found.id,
      value: found.defaultValue,
      progress: found.defaultProgress,
    });
  };

  return (
    <div className="space-y-6">
      {/* Power State: Active (L) vs AOD (L-matched) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-zinc-300">Display State</h3>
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
            <div className="text-xs font-semibold">Active (Garmin L)</div>
            <div className="text-[11px] font-mono-nixie text-zinc-500">
              {TUBE_L.block[0]}×{TUBE_L.block[1]} · Full Tubes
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
            <div className="text-xs font-semibold">Always-On (AOD)</div>
            <div className="text-[11px] font-mono-nixie text-zinc-500">
              {TUBE_L.digit[0]}×{TUBE_L.digit[1]} · 1:1 Aligned
            </div>
          </button>
        </div>

        <label className="flex items-center justify-between pt-1 text-xs text-zinc-300 cursor-pointer">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-zinc-400" />
            Circuit Dial Substrate (Active)
          </span>
          <input
            type="checkbox"
            checked={showDialBackdrop}
            onChange={(e) => onShowDialBackdropChange(e.target.checked)}
            className="accent-orange-500 rounded"
          />
        </label>
      </section>

      {/* Lamp Phosphor Color */}
      <section className="space-y-2.5 pt-4 border-t border-zinc-800/70">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-zinc-400" />
            Lamp Phosphor
          </h3>
          <span className="text-xs font-mono-nixie text-zinc-400 uppercase">{lampHex}</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(Object.entries(LAMP_PRESETS) as [LampPresetKey, { label: string; hex: string }][]).map(
            ([key, preset]) => {
              const selected = lampHex.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onLampHexChange(preset.hex)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs transition cursor-pointer ${
                    selected
                      ? 'bg-zinc-900 border-zinc-400 text-zinc-100'
                      : 'bg-[#090b0f] border-zinc-800/80 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: preset.hex,
                      boxShadow: `0 0 8px ${preset.hex}`,
                    }}
                  />
                  <span className="truncate">{preset.label}</span>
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

      {/* Time & Colon */}
      <section className="space-y-3 pt-4 border-t border-zinc-800/70">
        <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-zinc-400" />
          Time & Colon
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
            Live System Clock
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

        <div className="flex items-center justify-between text-xs text-zinc-300">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={use24Hour}
              onChange={(e) => onUse24HourChange(e.target.checked)}
              className="accent-orange-500 rounded"
            />
            24-Hour Format
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={colonBlink}
              onChange={(e) => onColonBlinkChange(e.target.checked)}
              className="accent-orange-500 rounded"
            />
            1 Hz Colon Blink
          </label>
        </div>
      </section>

      {/* Unified Complication Slots (All 6 Slots — AOD mirrors Active by default, or configure AOD separately) */}
      <section className="space-y-3 pt-4 border-t border-zinc-800/70">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-zinc-400" />
            Complication Slots (6)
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

        {/* AOD Slot Behavior: Mirror Active (Default) vs Custom AOD */}
        <div className="rounded-lg bg-[#090b0f] border border-zinc-800/80 p-2.5 space-y-2">
          <label className="flex items-center justify-between text-xs text-zinc-200 cursor-pointer">
            <span>AOD mirrors Active slots</span>
            <input
              type="checkbox"
              checked={aodMirrorActive}
              onChange={(e) => onAodMirrorActiveChange(e.target.checked)}
              className="accent-orange-500 rounded"
            />
          </label>

          {!aodMirrorActive && (
            <div className="space-y-1.5 pt-1 border-t border-zinc-800/70">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onSlotEditorTargetChange('active')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium border transition cursor-pointer ${
                    editingTarget === 'active'
                      ? 'bg-zinc-800 border-zinc-500 text-zinc-100'
                      : 'bg-[#0d0f14] border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Active Slots
                </button>
                <button
                  type="button"
                  onClick={() => onSlotEditorTargetChange('aod')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium border transition cursor-pointer ${
                    editingTarget === 'aod'
                      ? 'bg-orange-950/50 border-orange-500/70 text-orange-200'
                      : 'bg-[#0d0f14] border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  AOD Slots (Custom)
                </button>
              </div>
              {editingTarget === 'aod' && (
                <button
                  type="button"
                  onClick={onCopyActiveToAod}
                  className="w-full py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-300 transition cursor-pointer"
                >
                  Reset AOD slots from Active
                </button>
              )}
            </div>
          )}
        </div>

        <div className="divide-y divide-zinc-800/70 border-y border-zinc-800/70">
          {/* Header Slots (y = 123, auto-centered when 1 is active) */}
          {(
            [
              { key: 'headerLeft', title: `Header Left (y=${DATE_LINE_Y})` },
              { key: 'headerRight', title: `Header Right (y=${DATE_LINE_Y})` },
            ] as const
          ).map(({ key, title }) => {
            const hSlot = currentSlots[key];
            return (
              <div key={key} className="py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hSlot.enabled}
                      onChange={(e) =>
                        onUpdateHeaderSlot(editingTarget, key, { enabled: e.target.checked })
                      }
                      className="accent-orange-500"
                    />
                    {title}
                  </label>
                  <select
                    value={hSlot.metric}
                    disabled={!hSlot.enabled}
                    onChange={(e) => handleHeaderMetricSelect(key, e.target.value as IconName)}
                    className="px-2 py-1 rounded bg-[#090b0f] border border-zinc-800 text-[11px] text-zinc-200 disabled:opacity-40"
                  >
                    {WIDGET_METRICS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {hSlot.enabled && (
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
                            onUpdateHeaderSlot(editingTarget, key, { value: 'THU 19' })
                          }
                          className="px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono-nixie text-zinc-300 cursor-pointer"
                        >
                          EN
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateHeaderSlot(editingTarget, key, { value: 'ЧТ 19' })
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

          {/* Peripheral Slots 1–4 */}
          {(
            [
              { key: 'top', title: 'Slot 1 · Top Ring' },
              { key: 'bottom', title: 'Slot 2 · Bottom Ring' },
              { key: 'left', title: 'Slot 3 · Left Arc' },
              { key: 'right', title: 'Slot 4 · Right Arc' },
            ] as const
          ).map(({ key, title }) => {
            const slot = currentSlots[key];
            const isArc = key === 'left' || key === 'right';
            const metricList = isArc
              ? WIDGET_METRICS.filter((m) => m.arcCompatible)
              : WIDGET_METRICS;

            return (
              <div key={key} className="py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={slot.enabled}
                      onChange={(e) =>
                        onUpdatePeripheralSlot(editingTarget, key, { enabled: e.target.checked })
                      }
                      className="accent-orange-500"
                    />
                    {title}
                  </label>
                  <select
                    value={slot.metric}
                    disabled={!slot.enabled}
                    onChange={(e) => handlePeripheralMetricSelect(key, e.target.value as IconName)}
                    className="px-2 py-1 rounded bg-[#090b0f] border border-zinc-800 text-[11px] text-zinc-200 disabled:opacity-40"
                  >
                    {metricList.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {slot.enabled && (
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
