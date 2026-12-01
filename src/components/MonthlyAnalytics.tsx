import React from 'react';
import { CalendarPlus, Layers, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { evaluateMonth, formatDiamonds, formatUsd } from '../engine/kpiEngine';
import type { MonthDataset } from '../types/kpi';

interface Props {
  datasets: MonthDataset[];
  activeMonth: string;
  onSelectMonth: (month: string) => void;
  onCreateNextMonth: () => void;
}

export const MonthlyAnalytics: React.FC<Props> = ({
  datasets,
  activeMonth,
  onSelectMonth,
  onCreateNextMonth,
}) => {
  const sorted = [...datasets].sort((a, b) => a.month.localeCompare(b.month));
  const evaluated = sorted.map((ds) => ({ dataset: ds, summary: evaluateMonth(ds) }));

  const chartData = evaluated.map(({ dataset, summary }) => ({
    month: dataset.label,
    monthKey: dataset.month,
    totalDiamonds: summary.totalDiamonds,
    benchmark: summary.diamondBenchmark,
    card1: summary.card1TierBonus,
    card2: summary.card2ActivityBonus,
    card3: summary.card3RevenueBonus,
    card4:
      summary.card4StarMaintainBonus +
      summary.card5ActiveInteractionBonus +
      summary.card6ConsistentPresenceBonus +
      summary.card7StarBreakthroughBonus,
    totalBonus: summary.totalBonus,
    effectiveRate: Number(summary.effectiveAgencyRatePct.toFixed(2)),
    validLiveRate: dataset.validLiveRatePct,
    activeCreators: summary.activeCreatorsCount,
  }));

  // Build creator MoM cohort across all months
  const allCreatorIds = Array.from(
    new Set(evaluated.flatMap(({ dataset }) => dataset.creators.map((c) => c.id)))
  );

  const creatorCohort = allCreatorIds
    .map((id) => {
      const byMonth = evaluated.map(({ dataset, summary }) => {
        const ev = summary.creatorEvaluations.find((e) => e.creator.id === id);
        return {
          month: dataset.month,
          diamonds: ev?.creator.diamonds ?? 0,
          tier: ev?.currentTier ?? 0,
          bonus: ev?.totalBonus ?? 0,
        };
      });
      const maxDiamonds = Math.max(...byMonth.map((m) => m.diamonds));
      const activeIdx = evaluated.findIndex((e) => e.dataset.month === activeMonth);
      const curr = byMonth[activeIdx] ?? byMonth[byMonth.length - 1];
      const prev = activeIdx > 0 ? byMonth[activeIdx - 1] : null;
      const momPct =
        prev && prev.diamonds > 0 ? ((curr.diamonds - prev.diamonds) / prev.diamonds) * 100 : null;

      let tag: { text: string; cls: string } = { text: 'Ngủ đông', cls: 'bg-slate-800 text-slate-400' };
      if (curr.diamonds === 0 && (!prev || prev.diamonds === 0)) {
        tag = { text: 'Ngủ đông', cls: 'bg-slate-800 text-slate-400' };
      } else if (!prev || prev.diamonds === 0) {
        tag = { text: 'Idol mới', cls: 'bg-cyan-500/15 text-cyan-300' };
      } else if (momPct !== null && momPct >= 50) {
        tag = { text: 'Bứt phá mạnh', cls: 'bg-emerald-500/20 text-emerald-300' };
      } else if (momPct !== null && momPct >= -15) {
        tag = { text: 'Ổn định', cls: 'bg-amber-500/15 text-amber-300' };
      } else {
        tag = { text: 'Rớt phong độ', cls: 'bg-rose-500/20 text-rose-300' };
      }

      return { id, byMonth, maxDiamonds, momPct, tag };
    })
    .filter((r) => r.maxDiamonds > 0)
    .sort((a, b) => b.maxDiamonds - a.maxDiamonds);

  return (
    <div className="space-y-6">
      {/* Header action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Layers className="h-5 w-5 text-rose-400" />
            Phân Tích & So Sánh Từng Tháng (Multi-Month Cohort)
          </h2>
          <p className="text-xs text-slate-400">
            Theo dõi xu hướng Kim cương, cơ cấu 7 Quỹ thưởng, tỷ suất hoa hồng thực nhận và độ bền vững của từng Idol qua các tháng
          </p>
        </div>
        <button
          onClick={onCreateNextMonth}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-rose-500/20 transition cursor-pointer"
        >
          <CalendarPlus className="h-4 w-4" />
          Tạo tháng kế tiếp (tự chuyển Bậc nền)
        </button>
      </div>

      {/* Month Summary Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {evaluated.map(({ dataset, summary }) => {
          const isCurrent = dataset.month === activeMonth;
          return (
            <div
              key={dataset.month}
              onClick={() => onSelectMonth(dataset.month)}
              className={`rounded-2xl border p-4 cursor-pointer transition ${
                isCurrent
                  ? 'border-rose-500/60 bg-rose-500/10'
                  : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">{dataset.label}</span>
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[10px] font-semibold text-slate-300">
                  {dataset.currentDay}/{dataset.daysInMonth} ngày
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-400">Tổng thưởng</div>
                  <div className="text-lg font-bold text-amber-300">{formatUsd(summary.totalBonus)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Tổng Kim cương</div>
                  <div className="text-lg font-bold text-white">{formatDiamonds(summary.totalDiamonds)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Đạt Quy chuẩn</div>
                  <div className="font-semibold text-rose-300">
                    {summary.benchmarkProgressPct.toFixed(1)}% (Cấp {summary.revenueLevel})
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Tỷ suất / LIVE hợp lệ</div>
                  <div className="font-semibold text-cyan-300">
                    {summary.effectiveAgencyRatePct.toFixed(2)}% · {dataset.validLiveRatePct}%
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Multi-month Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white mb-1">
            Cơ cấu Thưởng khích lệ theo tháng (USD)
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            So sánh tỷ trọng Tăng bậc, Năng động, Doanh thu & Ngôi sao qua từng tháng
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `$${v}`} />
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
                <Bar dataKey="card1" stackId="b" name="Tăng bậc" fill="#f59e0b" />
                <Bar dataKey="card2" stackId="b" name="Năng động" fill="#06b6d4" />
                <Bar dataKey="card3" stackId="b" name="Doanh thu" fill="#f43f5e" />
                <Bar dataKey="card4" stackId="b" name="Ngôi sao" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white mb-1">
            Kim cương thực tế vs Quy chuẩn & Tỷ suất thưởng (%)
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Theo dõi hiệu quả khai thác hoa hồng trên mỗi 100$ doanh thu Kim cương
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis
                  yAxisId="left"
                  stroke="#64748b"
                  fontSize={11}
                  tickFormatter={(v) => `${Math.round(v / 1000)}K`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#10b981"
                  fontSize={11}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="left" dataKey="totalDiamonds" name="Kim cương thực tế" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                <Bar yAxisId="left" dataKey="benchmark" name="Bảng quy chuẩn" fill="#334155" radius={[6, 6, 0, 0]} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="effectiveRate"
                  name="Tỷ suất thưởng (%)"
                  stroke="#10b981"
                  strokeWidth={2.5}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Creator Month-over-Month Cohort Table */}
      <div className="glass-panel rounded-2xl p-5">
        <h3 className="text-base font-bold text-white mb-1">
          Ma Trận Phong Độ Idol Qua Các Tháng
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Dễ dàng nhận diện Idol đang bứt phá để nhân rộng và Idol tụt phong độ cần hỗ trợ / tận dụng hạ bậc tháng sau
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3">TikTok ID</th>
                {evaluated.map(({ dataset }) => (
                  <th key={dataset.month} className="py-2.5 px-3 text-right">
                    {dataset.label}
                  </th>
                ))}
                <th className="py-2.5 px-3 text-right">Biến động MoM</th>
                <th className="py-2.5 pl-3 text-center">Phân loại</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {creatorCohort.map((row) => (
                <tr key={row.id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3 font-semibold text-white">@{row.id}</td>
                  {row.byMonth.map((m) => (
                    <td key={m.month} className="py-2.5 px-3 text-right">
                      <div className="font-mono text-slate-200">
                        {m.diamonds.toLocaleString('vi-VN')}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        B{m.tier} · {formatUsd(m.bonus)}
                      </div>
                    </td>
                  ))}
                  <td className="py-2.5 px-3 text-right font-semibold">
                    {row.momPct === null ? (
                      <span className="text-slate-500">—</span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-0.5 ${
                          row.momPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {row.momPct >= 0 ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : (
                          <TrendingDown className="h-3 w-3" />
                        )}
                        {row.momPct >= 0 ? '+' : ''}
                        {row.momPct.toFixed(1)}%
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pl-3 text-center">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${row.tag.cls}`}>
                      {row.tag.text}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
