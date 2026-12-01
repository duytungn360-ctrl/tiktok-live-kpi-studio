import React, { useMemo, useState } from 'react';
import { Flame, RotateCcw, Sliders, Sparkles, Zap } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { evaluateMonth, floorCents, formatDiamonds, formatHours, formatUsd } from '../engine/kpiEngine';
import type { AgencyKpiSummary, MonthDataset } from '../types/kpi';

interface Props {
  dataset: MonthDataset;
  actualSummary: AgencyKpiSummary;
}

interface SimDelta {
  extraDiamonds: number;
  extraDays: number;
  extraHours: number;
  extraStarDays: number;
}

export const WhatIfSimulator: React.FC<Props> = ({ dataset, actualSummary }) => {
  const [deltas, setDeltas] = useState<Record<string, SimDelta>>({});

  const getDelta = (id: string): SimDelta =>
    deltas[id] ?? { extraDiamonds: 0, extraDays: 0, extraHours: 0, extraStarDays: 0 };

  const setCreatorDelta = (id: string, patch: Partial<SimDelta>) => {
    setDeltas((prev) => ({
      ...prev,
      [id]: { ...getDelta(id), ...patch },
    }));
  };

  // Presets tailored dynamically to current month data
  const applyPreset48hSprint = () => {
    const next: Record<string, SimDelta> = {};
    for (const ev of actualSummary.creatorEvaluations) {
      const c = ev.creator;
      if (c.id === 'emvixinh99') {
        next[c.id] = {
          extraDiamonds: Math.max(0, 300_000 - c.diamonds),
          extraDays: Math.max(0, 18 - c.validLiveDays),
          extraHours: Math.max(0, Math.ceil((70 - c.liveHours) * 10) / 10),
          extraStarDays: 0,
        };
      } else if (c.id === 'ceeeee07') {
        next[c.id] = {
          extraDiamonds: Math.max(0, 80_000 - c.diamonds),
          extraDays: 0,
          extraHours: 0,
          extraStarDays: 0,
        };
      } else if (c.id === 'nii_yeuuu') {
        next[c.id] = {
          extraDiamonds: 0,
          extraDays: 0,
          extraHours: Math.max(0, Math.ceil((90 - c.liveHours) * 10) / 10),
          extraStarDays: 0,
        };
      } else if (c.id === 'cobecuoito26') {
        next[c.id] = {
          extraDiamonds: 0,
          extraDays: 0,
          extraHours: Math.max(0, ev.hoursToNextActivity),
          extraStarDays: 0,
        };
      } else if (c.id === 'camtuu511' || c.id === 'bupbebangbonh') {
        next[c.id] = {
          extraDiamonds: 0,
          extraDays: ev.daysToNextActivity,
          extraHours: ev.hoursToNextActivity,
          extraStarDays: 0,
        };
      }
    }
    setDeltas(next);
  };

  const applyPresetLevel3 = () => {
    const next: Record<string, SimDelta> = {};
    for (const ev of actualSummary.creatorEvaluations) {
      const c = ev.creator;
      if (c.id === 'emvixinh99') {
        next[c.id] = {
          extraDiamonds: Math.max(0, 300_000 - c.diamonds),
          extraDays: Math.max(0, 18 - c.validLiveDays),
          extraHours: Math.max(0, Math.ceil((70 - c.liveHours) * 10) / 10),
          extraStarDays: 0,
        };
      } else if (c.id === 'ceeeee07') {
        next[c.id] = {
          extraDiamonds: Math.max(0, 80_000 - c.diamonds),
          extraDays: 0,
          extraHours: 0,
          extraStarDays: 0,
        };
      } else if (c.id === 'nyny17087') {
        next[c.id] = {
          extraDiamonds: Math.max(0, 300_000 - c.diamonds),
          extraDays: 0,
          extraHours: 0,
          extraStarDays: 0,
        };
      } else if (c.id === 'nii_yeuuu') {
        next[c.id] = {
          extraDiamonds: 6_000,
          extraDays: 0,
          extraHours: Math.max(0, Math.ceil((90 - c.liveHours) * 10) / 10),
          extraStarDays: 0,
        };
      }
    }
    setDeltas(next);
  };

  const applyPreset100Pct = () => {
    const gap = Math.max(0, dataset.diamondBenchmark - actualSummary.totalDiamonds);
    const next: Record<string, SimDelta> = {};
    const top4 = actualSummary.creatorEvaluations.slice(0, 4);
    const shares = [0.35, 0.35, 0.2, 0.1];
    top4.forEach((ev, idx) => {
      next[ev.creator.id] = {
        extraDiamonds: Math.ceil(gap * shares[idx]),
        extraDays: ev.daysToNextActivity,
        extraHours: ev.hoursToNextActivity,
        extraStarDays: 0,
      };
    });
    setDeltas(next);
  };

  const simSummary = useMemo(() => {
    const simCreators = actualSummary.creatorEvaluations.map((ev) => {
      const d = getDelta(ev.creator.id);
      return {
        ...ev.creator,
        syncFromDaily: false,
        diamonds: ev.creator.diamonds + d.extraDiamonds,
        validLiveDays: ev.creator.validLiveDays + d.extraDays,
        liveHours: Math.round((ev.creator.liveHours + d.extraHours) * 100) / 100,
        starDays: ev.creator.starDays + d.extraStarDays,
      };
    });
    return evaluateMonth({ ...dataset, creators: simCreators, dailyLogs: [] });
  }, [dataset, actualSummary, deltas]);

  const totalExtraDiamonds = Object.values(deltas).reduce((s, d) => s + d.extraDiamonds, 0);
  const bonusDelta = floorCents(simSummary.totalBonus - actualSummary.totalBonus);
  const roiPer1k =
    totalExtraDiamonds > 0 ? floorCents((bonusDelta / totalExtraDiamonds) * 1000) : null;

  const compareData = [
    { name: 'Quỹ 1: Tăng bậc', actual: actualSummary.card1TierBonus, simulated: simSummary.card1TierBonus },
    { name: 'Quỹ 2: Năng động', actual: actualSummary.card2ActivityBonus, simulated: simSummary.card2ActivityBonus },
    { name: 'Quỹ 3: Doanh thu', actual: actualSummary.card3RevenueBonus, simulated: simSummary.card3RevenueBonus },
    {
      name: 'Quỹ 4–7: Ngôi sao',
      actual:
        actualSummary.card4StarMaintainBonus +
        actualSummary.card5ActiveInteractionBonus +
        actualSummary.card6ConsistentPresenceBonus +
        actualSummary.card7StarBreakthroughBonus,
      simulated:
        simSummary.card4StarMaintainBonus +
        simSummary.card5ActiveInteractionBonus +
        simSummary.card6ConsistentPresenceBonus +
        simSummary.card7StarBreakthroughBonus,
    },
  ];

  const adjustableCreators = actualSummary.creatorEvaluations.slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Preset Action Bar */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Sliders className="h-5 w-5 text-emerald-400" />
              Mô Phỏng "What-If" — Tính Chính Xác Hiệu Ứng Domino Khi Đẩy KPI
            </h2>
            <p className="text-xs text-slate-400">
              Chọn kịch bản gợi ý hoặc tự kéo Kim cương / Giờ LIVE cho từng Idol để xem tổng thưởng nhảy vọt thế nào
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={applyPreset48hSprint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30 transition cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5" />
              Kịch bản 1: Sprint 48h Cấp 2 (80%)
            </button>
            <button
              onClick={applyPresetLevel3}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/30 transition cursor-pointer"
            >
              <Flame className="h-3.5 w-3.5" />
              Kịch bản 2: Đột phá Cấp 3 (90%)
            </button>
            <button
              onClick={applyPreset100Pct}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/30 transition cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Kịch bản 3: Full 100% Quy chuẩn
            </button>
            <button
              onClick={() => setDeltas({})}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Impact Summary */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-4">
            <div className="text-xs text-slate-400">Thưởng hiện tại</div>
            <div className="mt-1 text-2xl font-bold text-slate-300">
              {formatUsd(actualSummary.totalBonus)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {formatDiamonds(actualSummary.totalDiamonds)} KC · Cấp {actualSummary.revenueLevel} ({(actualSummary.revenueRate * 100).toFixed(0)}%)
            </div>
          </div>

          <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/40 p-4">
            <div className="text-xs text-emerald-300 font-semibold">Thưởng sau mô phỏng</div>
            <div className="mt-1 text-2xl font-bold text-white">
              {formatUsd(simSummary.totalBonus)}
            </div>
            <div className="mt-1 text-[11px] text-emerald-300">
              {formatDiamonds(simSummary.totalDiamonds)} KC ({simSummary.benchmarkProgressPct.toFixed(1)}%) · Cấp {simSummary.revenueLevel} ({(simSummary.revenueRate * 100).toFixed(0)}%)
            </div>
          </div>

          <div className="rounded-xl bg-amber-950/40 border border-amber-500/40 p-4">
            <div className="text-xs text-amber-300 font-semibold">Thưởng TĂNG THÊM</div>
            <div className="mt-1 text-2xl font-bold text-amber-200">
              +{formatUsd(bonusDelta)}
            </div>
            <div className="mt-1 text-[11px] text-amber-300/80">
              {actualSummary.totalBonus > 0
                ? `+${((bonusDelta / actualSummary.totalBonus) * 100).toFixed(1)}% so với hiện tại`
                : '—'}
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-4">
            <div className="text-xs text-slate-400">Hiệu suất đầu tư (ROI)</div>
            <div className="mt-1 text-2xl font-bold text-cyan-300">
              {roiPer1k !== null ? `${formatUsd(roiPer1k)}/1K KC` : 'Thuần giờ LIVE'}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              KC cần đẩy thêm: +{formatDiamonds(totalExtraDiamonds)}
            </div>
          </div>
        </div>
      </div>

      {/* Chart + Sliders */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="glass-panel rounded-2xl p-5 lg:col-span-2">
          <h3 className="text-sm font-bold text-white mb-3">So sánh Thực tế vs Mô phỏng theo Quỹ</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={compareData} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" stroke="#64748b" fontSize={11} tickFormatter={(v) => `$${v}`} />
                <YAxis type="category" dataKey="name" stroke="#cbd5e1" fontSize={11} width={115} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(v: unknown, name: unknown) => [formatUsd(Number(v)), String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="actual" name="Hiện tại" fill="#475569" radius={[0, 4, 4, 0]} />
                <Bar dataKey="simulated" name="Mô phỏng" fill="#10b981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 lg:col-span-3">
          <h3 className="text-sm font-bold text-white mb-3">Điều chỉnh KPI mục tiêu cho Top Idol</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-2">Idol (Hiện tại)</th>
                  <th className="py-2 px-2">+ Kim cương</th>
                  <th className="py-2 px-2">+ Ngày</th>
                  <th className="py-2 px-2">+ Giờ LIVE</th>
                  <th className="py-2 pl-2 text-right">Thưởng mới</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {adjustableCreators.map((ev) => {
                  const d = getDelta(ev.creator.id);
                  const simEv = simSummary.creatorEvaluations.find(
                    (se) => se.creator.id === ev.creator.id
                  );
                  const diff = simEv ? floorCents(simEv.totalBonus - ev.totalBonus) : 0;
                  return (
                    <tr key={ev.creator.id} className="hover:bg-slate-800/30">
                      <td className="py-2 pr-2">
                        <div className="font-semibold text-white">@{ev.creator.id}</div>
                        <div className="text-[10px] text-slate-400">
                          {formatDiamonds(ev.creator.diamonds)} · B{ev.currentTier} · {ev.creator.validLiveDays}d/{formatHours(ev.creator.liveHours)}
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          value={d.extraDiamonds || ''}
                          placeholder="0"
                          onChange={(e) =>
                            setCreatorDelta(ev.creator.id, {
                              extraDiamonds: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-right font-mono text-amber-300 focus:border-amber-500 focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          max={15}
                          value={d.extraDays || ''}
                          placeholder="0"
                          onChange={(e) =>
                            setCreatorDelta(ev.creator.id, {
                              extraDays: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-14 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-right font-mono text-cyan-300 focus:border-cyan-500 focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={d.extraHours || ''}
                          placeholder="0"
                          onChange={(e) =>
                            setCreatorDelta(ev.creator.id, {
                              extraHours: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-right font-mono text-cyan-300 focus:border-cyan-500 focus:outline-none"
                        />
                      </td>
                      <td className="py-2 pl-2 text-right font-mono">
                        <div className="font-bold text-white">
                          {formatUsd(simEv?.totalBonus ?? ev.totalBonus)}
                        </div>
                        {diff > 0 && (
                          <div className="text-[10px] text-emerald-400">+{formatUsd(diff)}</div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
