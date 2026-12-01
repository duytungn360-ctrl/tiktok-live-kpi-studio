import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Check,
  Copy,
  Flame,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import {
  Area,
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
import {
  formatDiamonds,
  formatHours,
  formatUsd,
} from '../engine/kpiEngine';
import type {
  ActionRecommendation,
  AgencyKpiSummary,
  DailySeriesPoint,
  MonthDataset,
} from '../types/kpi';

interface Props {
  dataset: MonthDataset;
  summary: AgencyKpiSummary;
  prevSummary: AgencyKpiSummary | null;
  dailySeries: DailySeriesPoint[];
  recommendations: ActionRecommendation[];
  onGoToSimulator: () => void;
  onGoToDaily: () => void;
}

const PRIORITY_BADGE: Record<ActionRecommendation['priority'], { label: string; cls: string }> = {
  critical: { label: 'ƯU TIÊN SỐ 1', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  high: { label: 'ƯU TIÊN CAO', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  medium: { label: 'DỄ ĂN THƯỞNG', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  risk: { label: 'CẢNH BÁO RỦI RO', cls: 'bg-red-500/20 text-red-300 border-red-500/40' },
  next_month: { label: 'KẾ HOẠCH THÁNG SAU', cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' },
};

const FEASIBILITY_LABEL: Record<ActionRecommendation['feasibility'], { text: string; cls: string }> = {
  easy: { text: 'Rất khả thi', cls: 'text-emerald-400' },
  moderate: { text: 'Khả thi nếu đẩy PK', cls: 'text-amber-400' },
  stretch: { text: 'Cần bứt tốc mạnh', cls: 'text-orange-400' },
  impossible_this_month: { text: 'Chuẩn bị cho tháng sau', cls: 'text-slate-400' },
};

export const OverviewDashboard: React.FC<Props> = ({
  dataset,
  summary,
  prevSummary,
  dailySeries,
  recommendations,
  onGoToSimulator,
  onGoToDaily,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null);

  const remainingDays = Math.max(0, dataset.daysInMonth - dataset.currentDay);
  const diamondMom =
    prevSummary && prevSummary.totalDiamonds > 0
      ? ((summary.totalDiamonds - prevSummary.totalDiamonds) / prevSummary.totalDiamonds) * 100
      : null;

  const bonusMom =
    prevSummary && prevSummary.totalBonus > 0
      ? ((summary.totalBonus - prevSummary.totalBonus) / prevSummary.totalBonus) * 100
      : null;

  const topImmediateGain = recommendations
    .filter((r) => r.priority === 'critical' && r.category !== 'revenue_domino')
    .reduce((s, r) => s + r.directBonusGain, 0) +
    (recommendations.find((r) => r.category === 'revenue_domino')?.directBonusGain ?? 0);

  const copyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const chartData = dailySeries.filter((p) => p.dayNum <= dataset.currentDay || p.dailyDiamonds > 0);
  const selectedCreatorEval = summary.creatorEvaluations.find(
    (e) => e.creator.id === selectedCreatorId
  );

  const fundCards = [
    {
      num: '1',
      title: 'Thưởng tăng bậc & duy trì',
      amount: summary.card1TierBonus,
      detail: `${summary.tierCounts.upgraded} tăng bậc · ${summary.tierCounts.maintained} duy trì · ${summary.tierCounts.droppedOrBase} chưa đạt`,
      color: 'from-amber-500/20 to-orange-500/5 border-amber-500/30',
      badge: '4% / 2.5%',
      accent: 'text-amber-300',
    },
    {
      num: '2',
      title: 'Thưởng năng động (Ngày & Giờ)',
      amount: summary.card2ActivityBonus,
      detail: `${summary.creatorEvaluations.filter((e) => e.activityLevel > 0).length} Idol đạt Cấp 1–5 (max 2.5%)`,
      color: 'from-cyan-500/20 to-sky-500/5 border-cyan-500/30',
      badge: '0.5% – 2.5%',
      accent: 'text-cyan-300',
    },
    {
      num: '3',
      title: 'Gia tăng doanh thu (Đòn bẩy)',
      amount: summary.card3RevenueBonus,
      detail:
        summary.nextRevenueLevel !== null
          ? `Cấp ${summary.revenueLevel} (${(summary.revenueRate * 100).toFixed(0)}%) · Thiếu ${formatDiamonds(summary.diamondsToNextRevenueLevel)} lên Cấp ${summary.nextRevenueLevel} (${((summary.nextRevenueRate ?? 0) * 100).toFixed(0)}%)`
          : `Đạt mức tối đa Cấp 7 (15%)`,
      color: 'from-rose-500/20 to-pink-500/5 border-rose-500/30',
      badge: `${summary.benchmarkProgressPct.toFixed(1)}% Mốc`,
      accent: 'text-rose-300',
    },
    {
      num: '4',
      title: 'Duy trì nhãn Ngôi sao',
      amount: summary.card4StarMaintainBonus,
      detail: `${summary.creatorEvaluations.filter((e) => e.starMaintainRate > 0).length}/${summary.creatorEvaluations.filter((e) => e.creator.starMaintainEligible).length} Idol đủ ĐK đạt ≥ 20 ngày`,
      color: 'from-violet-500/20 to-purple-500/5 border-violet-500/30',
      badge: '2.0%',
      accent: 'text-violet-300',
    },
    {
      num: '5-7',
      title: 'Ngôi sao Đột phá / Tương tác / Hiện diện',
      amount:
        summary.card5ActiveInteractionBonus +
        summary.card6ConsistentPresenceBonus +
        summary.card7StarBreakthroughBonus,
      detail: `${summary.creatorEvaluations.filter((e) => e.creator.starBreakthroughEligible).length} Idol đủ ĐK (cần theo dõi ≥ 20 ngày từ đầu tháng)`,
      color: 'from-slate-700/30 to-slate-800/20 border-slate-600/40',
      badge: 'Tối đa +2.5%',
      accent: 'text-slate-300',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Data Source & Countdown Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <Sparkles className="h-4 w-4 text-rose-400 shrink-0" />
          <span>{dataset.dataSourceNote}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="rounded-full bg-amber-500/15 px-3 py-1 font-semibold text-amber-300 border border-amber-500/30">
            Tiến độ: Ngày {dataset.currentDay}/{dataset.daysInMonth} (Còn {remainingDays} ngày chốt UTC+0)
          </span>
          <button
            onClick={onGoToDaily}
            className="rounded-lg bg-slate-800 px-3 py-1 font-medium text-cyan-300 hover:bg-slate-700 transition cursor-pointer"
          >
            + Nhập số liệu hôm nay
          </button>
        </div>
      </div>

      {/* Hero KPI Row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="glass-panel rounded-2xl p-5 relative overflow-hidden">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>TỔNG THƯỞNG TẠM TÍNH</span>
            <Award className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-white">
              {formatUsd(summary.totalBonus)}
            </span>
            {bonusMom !== null && (
              <span
                className={`inline-flex items-center text-xs font-semibold ${
                  bonusMom >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {bonusMom >= 0 ? <TrendingUp className="h-3 w-3 mr-0.5" /> : <TrendingDown className="h-3 w-3 mr-0.5" />}
                {bonusMom >= 0 ? '+' : ''}
                {bonusMom.toFixed(1)}%
              </span>
            )}
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>Tỷ suất thực nhận:</span>
            <span className="font-semibold text-amber-300">
              {summary.effectiveAgencyRatePct.toFixed(2)}% doanh thu
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
            <span>Dự báo theo tốc độ hiện tại:</span>
            <span className="font-semibold text-emerald-300">
              {formatUsd(summary.projectedMonthEndBonus)}
            </span>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>TỔNG KIM CƯƠNG THÁNG</span>
            <Target className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-white">
              {formatDiamonds(summary.totalDiamonds)}
            </span>
            {diamondMom !== null && (
              <span
                className={`text-xs font-semibold ${
                  diamondMom >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {diamondMom >= 0 ? '+' : ''}
                {diamondMom.toFixed(2)}% MoM
              </span>
            )}
          </div>
          <div className="mt-3">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">Quy chuẩn: {formatDiamonds(summary.diamondBenchmark)}</span>
              <span className="font-semibold text-rose-300">
                {summary.benchmarkProgressPct.toFixed(2)}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-500"
                style={{ width: `${Math.min(100, summary.benchmarkProgressPct)}%` }}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
              <span>Cấp 1 (70%)</span>
              <span className="text-amber-300 font-medium">Cấp 2 (80%)</span>
              <span>Cấp 3 (90%)</span>
              <span>100%</span>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>SỨC KHỎE ĐỘI NGŨ IDOL</span>
            <Users className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white">
              {summary.activeCreatorsCount}
              <span className="text-lg font-normal text-slate-400">/{summary.totalEligibleCreators}</span>
            </span>
            <span className="text-xs text-cyan-300 font-medium">hiện hoạt</span>
          </div>
          <div className="mt-3 space-y-1 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Tỷ lệ phát LIVE hợp lệ:</span>
              <span className="font-semibold text-amber-300">{summary.validLiveRatePct.toFixed(2)}%</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Có KC / 0 KC:</span>
              <span>
                <strong className="text-emerald-400">{summary.diamondGeneratingCount}</strong> /{' '}
                <strong className="text-rose-400">{summary.zeroDiamondCount}</strong>
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Tập trung Top 4 Idol:</span>
              <span className="font-semibold text-rose-300">
                {summary.top4DiamondSharePct.toFixed(1)}% KC ({summary.top4BonusSharePct.toFixed(1)}% thưởng)
              </span>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border-emerald-500/30 bg-gradient-to-br from-emerald-950/50 to-slate-900/90">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-300">
            <span>TIỀM NĂNG CHỐT THÊM NGAY</span>
            <Flame className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-emerald-300">
              +{formatUsd(Math.max(0, topImmediateGain))}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-300 leading-relaxed">
            Dồn lực đẩy cận ngưỡng (Cấp 2 Doanh thu + Tăng bậc + Năng động) có thể tăng tổng thưởng lên{' '}
            <strong className="text-white">{formatUsd(summary.totalBonus + topImmediateGain)}</strong>!
          </p>
          <button
            onClick={onGoToSimulator}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 transition cursor-pointer"
          >
            Mở Mô phỏng What-If
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 7 Incentive Funds Breakdown */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
        {fundCards.map((fc) => (
          <div
            key={fc.num}
            className={`rounded-xl border bg-gradient-to-br p-4 ${fc.color}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
                Quỹ {fc.num}
              </span>
              <span className={`text-[11px] font-bold ${fc.accent}`}>{fc.badge}</span>
            </div>
            <div className="mt-1 text-xs font-medium text-slate-200 line-clamp-1" title={fc.title}>
              {fc.title}
            </div>
            <div className="mt-2 text-xl font-bold text-white">{formatUsd(fc.amount)}</div>
            <div className="mt-1.5 text-[11px] text-slate-400 leading-snug">{fc.detail}</div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Thưởng cộng dồn từng ngày theo 4 Quỹ chính
              </h3>
              <p className="text-xs text-slate-400">
                Theo dõi điểm nhảy bậc thưởng qua từng ngày trong {dataset.label}
              </p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="dayLabel" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(value: unknown, name: unknown) => [formatUsd(Number(value)), String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="cumCard1" stackId="a" name="Tăng bậc" fill="#f59e0b" />
                <Bar dataKey="cumCard2" stackId="a" name="Năng động" fill="#06b6d4" />
                <Bar dataKey="cumCard3" stackId="a" name="Doanh thu" fill="#f43f5e" />
                <Bar dataKey="cumCard4" stackId="a" name="Ngôi sao" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Tiến độ Kim cương cộng dồn vs Đường mục tiêu 80% / 100%
              </h3>
              <p className="text-xs text-slate-400">
                Phát hiện sớm khoảng cách so với tiến độ chuẩn từng ngày
              </p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="dayLabel" stroke="#64748b" fontSize={11} />
                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  tickFormatter={(v) => `${Math.round(v / 1000)}K`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    `${Number(value).toLocaleString('vi-VN')} KC`,
                    String(name),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="cumDiamonds"
                  name="KC Cộng dồn thực tế"
                  fill="#f43f5e33"
                  stroke="#f43f5e"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="targetPace80"
                  name="Tiến độ Cấp 2 (80%)"
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="targetPace100"
                  name="Tiến độ Cấp 4 (100%)"
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Automated Smart Action Recommendations */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-white">
              <Zap className="h-5 w-5 text-amber-400" />
              Giải Pháp Chốt KPI Tự Động (Xếp hạng theo mức độ ưu tiên & ROI)
            </h3>
            <p className="text-xs text-slate-400">
              Hệ thống tự động quét 7 quỹ thưởng, tính hiệu ứng Domino Quỹ 3 và tạo sẵn tin nhắn nhắc Idol
            </p>
          </div>
          <span className="rounded-lg bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300">
            {recommendations.length} hành động được phát hiện
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {recommendations.map((rec) => {
            const pBadge = PRIORITY_BADGE[rec.priority];
            const fBadge = FEASIBILITY_LABEL[rec.feasibility];
            return (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 hover:border-slate-700 transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${pBadge.cls}`}
                    >
                      {pBadge.label}
                    </span>
                    <span className={`text-xs font-semibold ${fBadge.cls}`}>{fBadge.text}</span>
                  </div>
                  <h4 className="mt-2 text-sm font-bold text-white">{rec.title}</h4>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">{rec.subtitle}</p>

                  {/* Metric chips */}
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                    {rec.diamondsNeeded > 0 && (
                      <span className="rounded-md bg-slate-800 px-2 py-1 text-amber-300 font-medium">
                        Cần +{formatDiamonds(rec.diamondsNeeded)} KC
                      </span>
                    )}
                    {rec.daysNeeded > 0 && (
                      <span className="rounded-md bg-slate-800 px-2 py-1 text-cyan-300 font-medium">
                        +{rec.daysNeeded} ngày hợp lệ
                      </span>
                    )}
                    {rec.hoursNeeded > 0 && (
                      <span className="rounded-md bg-slate-800 px-2 py-1 text-cyan-300 font-medium">
                        +{formatHours(rec.hoursNeeded)} LIVE
                      </span>
                    )}
                    {rec.totalBonusGain > 0 && (
                      <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-1 text-emerald-300 font-bold">
                        +{formatUsd(rec.totalBonusGain)} thưởng
                      </span>
                    )}
                    {rec.roiPer1kDiamonds !== null && rec.roiPer1kDiamonds > 0 && (
                      <span className="rounded-md bg-rose-500/15 px-2 py-1 text-rose-300 font-medium">
                        ROI: {formatUsd(rec.roiPer1kDiamonds)} / 1K KC
                      </span>
                    )}
                  </div>

                  <ul className="mt-3 space-y-1 text-xs text-slate-400 list-disc pl-4">
                    {rec.actionSteps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>

                {rec.copyableMessage && (
                  <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 truncate">
                      Tin nhắn mẫu cho @{rec.creatorId}
                    </span>
                    <button
                      onClick={() => copyText(rec.id, rec.copyableMessage!)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 transition shrink-0 cursor-pointer"
                    >
                      {copiedId === rec.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Đã copy!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy tin nhắn nhắc Idol
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Creators Table */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white">
              Bảng Đóng Góp & Chi Tiết 7 Quỹ Thưởng Theo Nhà Sáng Tạo
            </h3>
            <p className="text-xs text-slate-400">
              Nhấn vào từng Idol để xem khoảng cách lên bậc & cấp năng động tiếp theo
            </p>
          </div>
          <span className="text-xs text-slate-400">
            Hiển thị {summary.creatorEvaluations.length} Idol được theo dõi ({summary.zeroDiamondCount} Idol 0 KC trong tổng {summary.totalEligibleCreators})
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3 font-semibold">#</th>
                <th className="py-2.5 px-2 font-semibold">TikTok ID</th>
                <th className="py-2.5 px-2 text-right font-semibold">Kim cương</th>
                <th className="py-2.5 px-2 text-right font-semibold">MoM</th>
                <th className="py-2.5 px-2 text-center font-semibold">Bậc (Trước→Nay)</th>
                <th className="py-2.5 px-2 text-center font-semibold">Ngày / Giờ</th>
                <th className="py-2.5 px-2 text-right font-semibold">Quỹ 1</th>
                <th className="py-2.5 px-2 text-right font-semibold">Quỹ 2</th>
                <th className="py-2.5 px-2 text-right font-semibold">Quỹ 3</th>
                <th className="py-2.5 px-2 text-right font-semibold">Ngôi sao</th>
                <th className="py-2.5 pl-2 text-right font-semibold text-white">Tổng thưởng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {summary.creatorEvaluations.map((ev, idx) => {
                const isSelected = selectedCreatorId === ev.creator.id;
                return (
                  <tr
                    key={ev.creator.id}
                    onClick={() => setSelectedCreatorId(isSelected ? null : ev.creator.id)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-rose-500/10' : 'hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-2.5 pr-3 text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-2 font-semibold text-white">
                      @{ev.creator.id}
                      {ev.creator.eligibleDays < dataset.daysInMonth && (
                        <span className="ml-1.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                          {ev.creator.eligibleDays}d ĐK
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-200">
                      {ev.creator.diamonds.toLocaleString('vi-VN')}
                    </td>
                    <td className="py-2.5 px-2 text-right font-medium">
                      {ev.momDiamondsPct === null ? (
                        <span className="text-slate-500">Mới</span>
                      ) : (
                        <span
                          className={
                            ev.momDiamondsPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }
                        >
                          {ev.momDiamondsPct >= 0 ? '+' : ''}
                          {ev.momDiamondsPct.toFixed(1)}%
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          ev.tierStatus === 'upgraded'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : ev.tierStatus === 'maintained'
                            ? 'bg-amber-500/15 text-amber-300'
                            : ev.tierStatus === 'dropped'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        B{ev.creator.prevMonthTier} → B{ev.currentTier}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-center text-slate-300">
                      {ev.creator.validLiveDays}d · {formatHours(ev.creator.liveHours)}
                      <span className="ml-1 text-[10px] text-cyan-400">C{ev.activityLevel}</span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-amber-300">
                      {formatUsd(ev.tierBonus)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-cyan-300">
                      {formatUsd(ev.activityBonus)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-rose-300">
                      {formatUsd(ev.revenueBonus)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-violet-300">
                      {formatUsd(
                        ev.starMaintainBonus +
                          ev.activeInteractionBonus +
                          ev.consistentPresenceBonus +
                          ev.starBreakthroughBonus
                      )}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono font-bold text-white">
                      {formatUsd(ev.totalBonus)}
                      <span className="ml-1 text-[10px] font-normal text-slate-400">
                        ({(ev.totalEffectiveRate * 100).toFixed(1)}%)
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {selectedCreatorEval && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-slate-900/90 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-white text-sm">
                Phân tích sâu: @{selectedCreatorEval.creator.id}
              </div>
              <span className="text-slate-400">
                KC Đấu PK: {selectedCreatorEval.creator.battleDiamonds.toLocaleString('vi-VN')} (
                {selectedCreatorEval.creator.diamonds > 0
                  ? `${((selectedCreatorEval.creator.battleDiamonds / selectedCreatorEval.creator.diamonds) * 100).toFixed(1)}%`
                  : '0%'}
                )
              </span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-lg bg-slate-800/70 p-3">
                <div className="text-slate-400">Quỹ 1 (Tăng bậc)</div>
                <div className="mt-1 text-slate-200">
                  {selectedCreatorEval.tierStatus === 'dropped' ? (
                    <span className="text-rose-300 flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Thiếu {formatDiamonds(selectedCreatorEval.diamondsToMaintainTier)} KC để giữ Bậc{' '}
                      {selectedCreatorEval.creator.prevMonthTier}
                    </span>
                  ) : selectedCreatorEval.nextTierTargetDiamonds ? (
                    <span>
                      Thiếu {formatDiamonds(selectedCreatorEval.diamondsToNextTier)} KC để lên Bậc{' '}
                      {selectedCreatorEval.currentTier + 1} ({formatDiamonds(selectedCreatorEval.nextTierTargetDiamonds)})
                    </span>
                  ) : (
                    'Đã đạt bậc cao nhất'
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-slate-800/70 p-3">
                <div className="text-slate-400">Quỹ 2 (Năng động)</div>
                <div className="mt-1 text-slate-200">
                  {selectedCreatorEval.nextActivityLevel ? (
                    <span>
                      Lên Cấp {selectedCreatorEval.nextActivityLevel}: thiếu{' '}
                      <strong>{selectedCreatorEval.daysToNextActivity} ngày</strong> &{' '}
                      <strong>{formatHours(selectedCreatorEval.hoursToNextActivity)}</strong>
                    </span>
                  ) : (
                    <span className="text-emerald-300">Đã tối đa Cấp 5 (2.5%)</span>
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-slate-800/70 p-3">
                <div className="text-slate-400">Quỹ Ngôi sao (Khu vực)</div>
                <div className="mt-1 text-slate-200">
                  Ngày Ngôi sao: <strong>{selectedCreatorEval.creator.starDays}/20</strong> · Hiện diện:{' '}
                  <strong>{selectedCreatorEval.creator.consistentPresenceDays}/20</strong>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
