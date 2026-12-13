import React, { useMemo } from 'react';
import { CheckCircle2, XCircle, ShieldCheck, Activity } from 'lucide-react';
import { NixieAssetBundle } from '../nixie/assets';
import { runVerificationSuite } from '../nixie/verifier';
import {
  AOD_MAX_RATIO,
  AOD_STROKE_PX,
  GARMIN_EXPECTED_BITMAPS,
  GARMIN_RADIUS,
  SPEC_VERSION,
  TUBE_L,
} from '../nixie/spec';

interface VerificationPanelProps {
  bundle: NixieAssetBundle;
}

export const VerificationPanel: React.FC<VerificationPanelProps> = ({ bundle }) => {
  const report = useMemo(() => runVerificationSuite(bundle), [bundle]);
  const circleArea = Math.PI * GARMIN_RADIUS * GARMIN_RADIUS;
  const maxDigitPx = Math.max(...report.aodDigits.map((d) => d.pixels), 1);

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <div
        className={`rounded-xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
          report.allPassed
            ? 'bg-emerald-950/15 border-emerald-800/50'
            : 'bg-red-950/15 border-red-800/50'
        }`}
      >
        <div className="flex items-center gap-3">
          <ShieldCheck
            className={`w-6 h-6 ${report.allPassed ? 'text-emerald-400' : 'text-red-400'}`}
          />
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              {report.allPassed
                ? `All Nixie Pro Spec v${SPEC_VERSION} Checks Passed`
                : 'Verification Discrepancies Detected'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Garmin-only single L tier ({TUBE_L.tube.join('×')}) with 1:1 L-aligned AOD ({TUBE_L.digit.join('×')})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 text-right font-mono-nixie">
          <div>
            <div className="text-[11px] text-zinc-500">Garmin Bitmaps</div>
            <div className="text-sm font-semibold text-zinc-100">{report.garminBitmapCount} PNG</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">BMFont Glyphs</div>
            <div className="text-sm font-semibold text-zinc-100">{report.bmfontCharCount}</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Worst AOD</div>
            <div className="text-sm font-semibold text-emerald-400">
              {(report.aodCircleRatio * 100).toFixed(2)}%
            </div>
          </div>
        </div>
      </div>

      {/* AOD 4px Pixel Budget Chart */}
      <section className="rounded-xl bg-[#0d0f14] border border-zinc-800/80 p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
            <Activity className="w-4 h-4 text-orange-400" />
            Garmin AMOLED Hollow AOD Pixel Budget ({TUBE_L.digit.join('×')} · {AOD_STROKE_PX}px Wall)
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Exact non-zero alpha pixels per aod_digit_0..9.png · Worst-case 4× hollow digit_{report.worstAodDigit} + hollow rings ={' '}
            <span className="font-mono-nixie text-zinc-200">
              {report.worstAodTotalPx.toLocaleString()} px
            </span>{' '}
            ({(report.aodCircleRatio * 100).toFixed(2)}% of 454px circle · Spec limit &lt; {(AOD_MAX_RATIO * 100).toFixed(0)}% · Garmin ≤ 10%)
          </p>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 pt-2">
          {report.aodDigits.map((item) => {
            const pct = (item.pixels / maxDigitPx) * 100;
            const fourDigitCirclePct = ((item.pixels * 4 + 38) / circleArea) * 100;
            const isWorst = item.digit === report.worstAodDigit;
            return (
              <div
                key={item.digit}
                className={`rounded-lg border p-2.5 flex flex-col items-center justify-end gap-2 bg-black ${
                  isWorst ? 'border-orange-500/60' : 'border-zinc-800/80'
                }`}
              >
                <div className="text-[10px] font-mono-nixie text-zinc-400">
                  {fourDigitCirclePct.toFixed(1)}%
                </div>
                <div className="w-full h-24 bg-zinc-900/70 rounded flex items-end overflow-hidden p-0.5">
                  <div
                    className={`w-full rounded-sm transition-all ${
                      isWorst ? 'bg-orange-500' : 'bg-zinc-500'
                    }`}
                    style={{ height: `${Math.max(12, pct)}%` }}
                  />
                </div>
                <div className="text-center">
                  <div className="text-xs font-mono-nixie font-semibold text-zinc-100">
                    {item.digit}
                  </div>
                  <div className="text-[10px] font-mono-nixie text-zinc-500">{item.pixels}px</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Checklists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl bg-[#0d0f14] border border-zinc-800/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-zinc-100">
            Asset Integrity & Export Checks ({GARMIN_EXPECTED_BITMAPS} Garmin Bitmaps)
          </h3>
          <div className="divide-y divide-zinc-800/70">
            {report.assetChecks.map((check) => (
              <div key={check.id} className="py-2.5 flex items-start gap-2.5">
                {check.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-200">{check.label}</div>
                  <div className="text-[11px] font-mono-nixie text-zinc-500 mt-0.5">
                    {check.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-[#0d0f14] border border-zinc-800/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-zinc-100">
            Canonical Geometry Invariants (Spec v{SPEC_VERSION})
          </h3>
          <div className="divide-y divide-zinc-800/70">
            {report.specChecks.map((check) => (
              <div key={check.id} className="py-2.5 flex items-start gap-2.5">
                {check.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-200">{check.label}</div>
                  <div className="text-[11px] font-mono-nixie text-zinc-500 mt-0.5">
                    {check.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
