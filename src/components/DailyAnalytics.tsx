import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Flame, Plus, Save, Star } from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDiamonds, formatHours } from '../engine/kpiEngine';
import type { AgencyKpiSummary, DailyLogEntry, DailySeriesPoint, MonthDataset } from '../types/kpi';

interface Props {
  dataset: MonthDataset;
  summary: AgencyKpiSummary;
  dailySeries: DailySeriesPoint[];
  onSaveDailyLogsForDate: (date: string, logs: DailyLogEntry[], advanceCurrentDay?: number) => void;
}

interface DraftRow {
  creatorId: string;
  diamonds: number;
  battleDiamonds: number;
  liveHours: number;
  isValidDay: boolean;
  isStarDay: boolean;
  isActiveInteractionDay: boolean;
  isConsistentPresenceDay: boolean;
  notes: string;
}

export const DailyAnalytics: React.FC<Props> = ({
  dataset,
  summary,
  dailySeries,
  onSaveDailyLogsForDate,
}) => {
  const defaultDay = Math.min(dataset.daysInMonth, dataset.currentDay);
  const [selectedDay, setSelectedDay] = useState<number>(defaultDay);
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedDate = `${dataset.month}-${String(selectedDay).padStart(2, '0')}`;

  const existingLogsForDate = useMemo(() => {
    const map = new Map<string, DailyLogEntry>();
    for (const l of dataset.dailyLogs) {
      if (l.date === selectedDate) map.set(l.creatorId, l);
    }
    return map;
  }, [dataset.dailyLogs, selectedDate]);

  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});

  // Get row value (draft overrides persisted)
  const getRow = (creatorId: string): DraftRow => {
    const key = `${selectedDate}_${creatorId}`;
    if (drafts[key]) return drafts[key];
    const ex = existingLogsForDate.get(creatorId);
    return {
      creatorId,
      diamonds: ex?.diamonds ?? 0,
      battleDiamonds: ex?.battleDiamonds ?? 0,
      liveHours: ex?.liveHours ?? 0,
      isValidDay: ex?.isValidDay ?? false,
      isStarDay: ex?.isStarDay ?? false,
      isActiveInteractionDay: ex?.isActiveInteractionDay ?? false,
      isConsistentPresenceDay: ex?.isConsistentPresenceDay ?? false,
      notes: ex?.notes ?? '',
    };
  };

  const updateRow = (creatorId: string, patch: Partial<DraftRow>) => {
    const key = `${selectedDate}_${creatorId}`;
    const current = getRow(creatorId);
    const next = { ...current, ...patch };
    // Auto-check valid day if liveHours >= 1 and user just edited hours
    if (patch.liveHours !== undefined && patch.liveHours >= 1 && !current.isValidDay) {
      next.isValidDay = true;
    }
    setDrafts((prev) => ({ ...prev, [key]: next }));
  };

  const handleSaveDay = () => {
    const logs: DailyLogEntry[] = [];
    for (const c of dataset.creators) {
      const r = getRow(c.id);
      if (
        r.diamonds > 0 ||
        r.liveHours > 0 ||
        r.isValidDay ||
        r.isStarDay ||
        r.isActiveInteractionDay ||
        r.isConsistentPresenceDay ||
        r.notes.trim() !== ''
      ) {
        logs.push({
          id: `${selectedDate}_${c.id}`,
          date: selectedDate,
          creatorId: c.id,
          diamonds: Math.max(0, Math.round(r.diamonds)),
          battleDiamonds: Math.max(0, Math.round(r.battleDiamonds)),
          liveHours: Math.max(0, Math.round(r.liveHours * 100) / 100),
          isValidDay: r.isValidDay,
          isStarDay: r.isStarDay,
          isActiveInteractionDay: r.isActiveInteractionDay,
          isConsistentPresenceDay: r.isConsistentPresenceDay,
          notes: r.notes.trim() || undefined,
        });
      }
    }
    onSaveDailyLogsForDate(
      selectedDate,
      logs,
      selectedDay > dataset.currentDay ? selectedDay : undefined
    );
    // Clear drafts for this date
    setDrafts((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${selectedDate}_`)) delete next[k];
      }
      return next;
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const remainingDays = Math.max(1, dataset.daysInMonth - dataset.currentDay);
  const gap80 = Math.max(0, Math.ceil(dataset.diamondBenchmark * 0.8) - summary.totalDiamonds);
  const gap90 = Math.max(0, Math.ceil(dataset.diamondBenchmark * 0.9) - summary.totalDiamonds);
  const gap100 = Math.max(0, dataset.diamondBenchmark - summary.totalDiamonds);

  const selectedPoint = dailySeries.find((p) => p.dayNum === selectedDay);

  // Build heatmap lookup: creatorId -> dayNum -> log
  const logLookup = useMemo(() => {
    const map = new Map<string, DailyLogEntry>();
    for (const l of dataset.dailyLogs) {
      map.set(`${l.creatorId}_${l.date}`, l);
    }
    return map;
  }, [dataset.dailyLogs]);

  const topCreatorsForHeatmap = summary.creatorEvaluations.slice(0, 12);

  return (
    <div className="space-y-6">
      {/* Daily Pace Banner */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="glass-panel rounded-xl p-4">
          <div className="text-xs text-slate-400">TB Kim cương / ngày (đến ngày {dataset.currentDay})</div>
          <div className="mt-1 text-2xl font-bold text-white">
            {formatDiamonds(Math.round(summary.totalDiamonds / Math.max(1, dataset.currentDay)))}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Ngày {selectedDay}: <strong className="text-rose-300">{formatDiamonds(selectedPoint?.dailyDiamonds ?? 0)}</strong> KC
          </div>
        </div>
        <div className="glass-panel rounded-xl p-4 border-amber-500/30">
          <div className="text-xs text-amber-300 font-medium">Cần mỗi ngày để đạt Cấp 2 (80%)</div>
          <div className="mt-1 text-2xl font-bold text-amber-200">
            {gap80 === 0 ? 'ĐÃ ĐẠT' : `${formatDiamonds(Math.ceil(gap80 / remainingDays))}/ngày`}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Còn thiếu {formatDiamonds(gap80)} KC ({remainingDays} ngày cuối)
          </div>
        </div>
        <div className="glass-panel rounded-xl p-4 border-rose-500/30">
          <div className="text-xs text-rose-300 font-medium">Cần mỗi ngày để đạt Cấp 3 (90%)</div>
          <div className="mt-1 text-2xl font-bold text-rose-200">
            {gap90 === 0 ? 'ĐÃ ĐẠT' : `${formatDiamonds(Math.ceil(gap90 / remainingDays))}/ngày`}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Còn thiếu {formatDiamonds(gap90)} KC (Quỹ 3 nhảy lên 7%)
          </div>
        </div>
        <div className="glass-panel rounded-xl p-4 border-emerald-500/30">
          <div className="text-xs text-emerald-300 font-medium">Cần mỗi ngày để đạt 100% Quy chuẩn</div>
          <div className="mt-1 text-2xl font-bold text-emerald-200">
            {gap100 === 0 ? 'ĐÃ ĐẠT' : `${formatDiamonds(Math.ceil(gap100 / remainingDays))}/ngày`}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Còn thiếu {formatDiamonds(gap100)} KC (Quỹ 3 nhảy lên 10%)
          </div>
        </div>
      </div>

      {/* Daily Trend Chart */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white">
              Biểu đồ Biến Động Từng Ngày — {dataset.label}
            </h3>
            <p className="text-xs text-slate-400">
              Kim cương phát sinh theo ngày (cột), Tổng giờ LIVE (đường xanh) & Idol lên sóng
            </p>
          </div>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={dailySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="dayLabel" stroke="#64748b" fontSize={11} />
              <YAxis
                yAxisId="left"
                stroke="#64748b"
                fontSize={11}
                tickFormatter={(v) => `${Math.round(v / 1000)}K`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#06b6d4"
                fontSize={11}
                tickFormatter={(v) => `${v}h`}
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
              <Bar
                yAxisId="left"
                dataKey="dailyDiamonds"
                name="Kim cương ngày"
                fill="#f43f5e"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                yAxisId="left"
                dataKey="dailyBattleDiamonds"
                name="KC Đấu PK"
                fill="#f59e0b"
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="dailyHours"
                name="Tổng giờ LIVE"
                stroke="#06b6d4"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 30-Day Consistency Heatmap */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Flame className="h-4 w-4 text-rose-400" />
              Bản Đồ Chuyên Cần Từng Ngày (Theo dõi chuỗi 8/15/18/20/22 ngày & 20 ngày Ngôi Sao)
            </h3>
            <p className="text-xs text-slate-400">
              Nhấn trực tiếp vào bất kỳ ngày nào bên dưới để nhập hoặc chỉnh sửa số liệu ngày đó
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded bg-violet-500 inline-block" /> Ngày Ngôi sao
            </span>
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded bg-emerald-500 inline-block" /> Ngày hợp lệ (≥10K KC)
            </span>
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded bg-cyan-600/80 inline-block" /> Ngày hợp lệ
            </span>
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded bg-slate-800 inline-block" /> Nghỉ sóng
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[11px] border-separate border-spacing-1">
            <thead>
              <tr>
                <th className="text-left text-slate-400 font-semibold pr-2 min-w-[125px]">TikTok ID</th>
                <th className="text-center text-slate-400 font-semibold px-1 min-w-[68px]">Tiến độ</th>
                {Array.from({ length: dataset.daysInMonth }, (_, i) => i + 1).map((d) => (
                  <th key={d} className="text-center">
                    <button
                      onClick={() => setSelectedDay(d)}
                      className={`w-6 h-6 rounded text-[10px] font-semibold transition cursor-pointer ${
                        selectedDay === d
                          ? 'bg-rose-500 text-white'
                          : d === dataset.currentDay
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'text-slate-500 hover:bg-slate-800'
                      }`}
                    >
                      {d}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {topCreatorsForHeatmap.map((ev) => (
                <tr key={ev.creator.id}>
                  <td className="font-medium text-slate-200 pr-2 truncate max-w-[130px]">
                    @{ev.creator.id}
                  </td>
                  <td className="text-center font-mono text-[10px] text-slate-300">
                    {ev.creator.validLiveDays}d · {Math.round(ev.creator.liveHours)}h
                  </td>
                  {Array.from({ length: dataset.daysInMonth }, (_, i) => i + 1).map((d) => {
                    const date = `${dataset.month}-${String(d).padStart(2, '0')}`;
                    const log = logLookup.get(`${ev.creator.id}_${date}`);
                    let cls = 'bg-slate-900 border border-slate-800/80';
                    if (log?.isStarDay) {
                      cls = 'bg-violet-500/85 text-white';
                    } else if (log?.isValidDay && log.diamonds >= 10_000) {
                      cls = 'bg-emerald-500/85 text-slate-950';
                    } else if (log?.isValidDay) {
                      cls = 'bg-cyan-600/75 text-white';
                    } else if (log && (log.diamonds > 0 || log.liveHours > 0)) {
                      cls = 'bg-amber-500/40 text-amber-200';
                    }
                    return (
                      <td key={d} className="text-center">
                        <button
                          onClick={() => setSelectedDay(d)}
                          title={
                            log
                              ? `${date} | @${ev.creator.id}: ${log.diamonds.toLocaleString('vi-VN')} KC · ${formatHours(log.liveHours)}${log.isStarDay ? ' · Ngôi sao' : ''}`
                              : `${date} | @${ev.creator.id}: Chưa có dữ liệu`
                          }
                          className={`w-6 h-6 rounded flex items-center justify-center text-[9px] font-bold transition hover:scale-110 cursor-pointer ${cls} ${
                            selectedDay === d ? 'ring-2 ring-rose-400' : ''
                          }`}
                        >
                          {log?.isStarDay ? '★' : log?.isValidDay ? '✓' : ''}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daily Entry Editor */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Calendar className="h-4 w-4 text-cyan-400" />
              Nhật Ký Nhập Số Liệu Ngày: <span className="text-rose-400">{selectedDate}</span>
            </h3>
            <p className="text-xs text-slate-400">
              Cập nhật Kim cương, Giờ LIVE, Ngày hợp lệ & Ngày Ngôi sao — Toàn bộ 7 quỹ thưởng tháng tự tính lại ngay lập tức
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedDay}
              onChange={(e) => setSelectedDay(Number(e.target.value))}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
            >
              {Array.from({ length: dataset.daysInMonth }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Ngày {String(d).padStart(2, '0')}/{dataset.month.split('-')[1]}
                  {d === dataset.currentDay ? ' (Hôm nay)' : d > dataset.currentDay ? ' (Chốt cuối tháng)' : ''}
                </option>
              ))}
            </select>

            {dataset.currentDay < dataset.daysInMonth && selectedDay !== dataset.currentDay + 1 && (
              <button
                onClick={() => setSelectedDay(dataset.currentDay + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Ghi ngày tiếp theo ({dataset.currentDay + 1}/{dataset.month.split('-')[1]})
              </button>
            )}

            <button
              onClick={handleSaveDay}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 px-4 py-1.5 text-xs font-bold text-white shadow-lg shadow-rose-500/20 transition cursor-pointer"
            >
              {savedNotice ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Đã lưu & cập nhật KPI!
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Lưu ngày {selectedDate}
                </>
              )}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3">TikTok ID</th>
                <th className="py-2 px-2">Kim cương ngày</th>
                <th className="py-2 px-2">KC Đấu PK</th>
                <th className="py-2 px-2">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Giờ LIVE
                  </span>
                </th>
                <th className="py-2 px-2 text-center">Hợp lệ</th>
                <th className="py-2 px-2 text-center">
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3 w-3 text-violet-400" /> Ngôi sao
                  </span>
                </th>
                <th className="py-2 px-2 text-center">Tương tác</th>
                <th className="py-2 px-2 text-center">Hiện diện</th>
                <th className="py-2 pl-2">Ghi chú ngày</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {dataset.creators.map((c) => {
                const row = getRow(c.id);
                return (
                  <tr key={c.id} className="hover:bg-slate-800/40">
                    <td className="py-2 pr-3 font-semibold text-slate-200">@{c.id}</td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        value={row.diamonds || ''}
                        placeholder="0"
                        onChange={(e) => updateRow(c.id, { diamonds: Number(e.target.value) || 0 })}
                        className="w-28 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-right font-mono text-white focus:border-rose-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        value={row.battleDiamonds || ''}
                        placeholder="0"
                        onChange={(e) =>
                          updateRow(c.id, { battleDiamonds: Number(e.target.value) || 0 })
                        }
                        className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-right font-mono text-slate-300 focus:border-amber-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        step={0.25}
                        value={row.liveHours || ''}
                        placeholder="0"
                        onChange={(e) =>
                          updateRow(c.id, { liveHours: Number(e.target.value) || 0 })
                        }
                        className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-right font-mono text-cyan-300 focus:border-cyan-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <input
                        type="checkbox"
                        checked={row.isValidDay}
                        onChange={(e) => updateRow(c.id, { isValidDay: e.target.checked })}
                        className="h-4 w-4 accent-emerald-500 cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <input
                        type="checkbox"
                        checked={row.isStarDay}
                        onChange={(e) => updateRow(c.id, { isStarDay: e.target.checked })}
                        className="h-4 w-4 accent-violet-500 cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <input
                        type="checkbox"
                        checked={row.isActiveInteractionDay}
                        onChange={(e) =>
                          updateRow(c.id, { isActiveInteractionDay: e.target.checked })
                        }
                        className="h-4 w-4 accent-cyan-500 cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-2 text-center">
                      <input
                        type="checkbox"
                        checked={row.isConsistentPresenceDay}
                        onChange={(e) =>
                          updateRow(c.id, { isConsistentPresenceDay: e.target.checked })
                        }
                        className="h-4 w-4 accent-amber-500 cursor-pointer"
                      />
                    </td>
                    <td className="py-2 pl-2">
                      <input
                        type="text"
                        value={row.notes}
                        placeholder="Kèo PK / lý do nghỉ..."
                        onChange={(e) => updateRow(c.id, { notes: e.target.value })}
                        className="w-44 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-300 focus:border-slate-500 focus:outline-none"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
