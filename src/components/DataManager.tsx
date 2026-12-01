import React, { useState } from 'react';
import {
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  downloadImportTemplate,
  exportMonthToExcel,
  parseExcelOrCsvFile,
  parsePastedRows,
} from '../engine/importExport';
import type { CreatorMonthRecord, DailyLogEntry, MonthDataset } from '../types/kpi';

interface Props {
  dataset: MonthDataset;
  allDatasets: MonthDataset[];
  onUpdateDataset: (updated: MonthDataset) => void;
  onReplaceAllDatasets: (datasets: MonthDataset[]) => void;
  onResetToSeed: () => void;
}

export const DataManager: React.FC<Props> = ({
  dataset,
  allDatasets,
  onUpdateDataset,
  onReplaceAllDatasets,
  onResetToSeed,
}) => {
  const [newCreatorId, setNewCreatorId] = useState('');
  const [newPrevTier, setNewPrevTier] = useState(1);
  const [newEligibleDays, setNewEligibleDays] = useState(dataset.daysInMonth);
  const [pasteText, setPasteText] = useState('');
  const [pasteDate, setPasteDate] = useState(
    `${dataset.month}-${String(Math.min(dataset.daysInMonth, dataset.currentDay + 1)).padStart(2, '0')}`
  );
  const [pasteCumulativeMode, setPasteCumulativeMode] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const notify = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleAddCreator = (e: React.FormEvent) => {
    e.preventDefault();
    const id = newCreatorId.trim().replace(/^@/, '');
    if (!id) return;
    if (dataset.creators.some((c) => c.id.toLowerCase() === id.toLowerCase())) {
      notify(`Idol @${id} đã tồn tại trong ${dataset.label}!`);
      return;
    }
    const newRec: CreatorMonthRecord = {
      id,
      manager: dataset.agencyName,
      eligibleDays: newEligibleDays,
      prevMonthTier: newPrevTier,
      prevMonthDiamonds: 0,
      diamonds: 0,
      battleDiamonds: 0,
      validLiveDays: 0,
      liveHours: 0,
      starMaintainEligible: false,
      starBreakthroughEligible: false,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
      syncFromDaily: true,
    };
    onUpdateDataset({
      ...dataset,
      creators: [...dataset.creators, newRec],
      totalEligibleCount: Math.max(dataset.totalEligibleCount, dataset.creators.length + 1),
    });
    setNewCreatorId('');
    notify(`Đã thêm Idol @${id} vào ${dataset.label}.`);
  };

  const handleDeleteCreator = (id: string) => {
    onUpdateDataset({
      ...dataset,
      creators: dataset.creators.filter((c) => c.id !== id),
      dailyLogs: dataset.dailyLogs.filter((l) => l.creatorId !== id),
    });
    notify(`Đã xóa @${id}.`);
  };

  const handleCreatorField = (id: string, patch: Partial<CreatorMonthRecord>) => {
    onUpdateDataset({
      ...dataset,
      creators: dataset.creators.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseExcelOrCsvFile(file, pasteDate, dataset.agencyName);
      if (parsed.mode === 'daily' && parsed.dailyLogs.length > 0) {
        // Merge daily logs and ensure creators exist
        const creatorMap = new Map(dataset.creators.map((c) => [c.id, c]));
        for (const l of parsed.dailyLogs) {
          if (!creatorMap.has(l.creatorId)) {
            creatorMap.set(l.creatorId, {
              id: l.creatorId,
              manager: dataset.agencyName,
              eligibleDays: dataset.daysInMonth,
              prevMonthTier: 1,
              prevMonthDiamonds: 0,
              diamonds: 0,
              battleDiamonds: 0,
              validLiveDays: 0,
              liveHours: 0,
              starMaintainEligible: false,
              starBreakthroughEligible: false,
              starDays: 0,
              activeInteractionDays: 0,
              consistentPresenceDays: 0,
              syncFromDaily: true,
            });
          }
        }
        const newLogIds = new Set(parsed.dailyLogs.map((l) => l.id));
        const mergedLogs = [
          ...dataset.dailyLogs.filter((l) => !newLogIds.has(l.id)),
          ...parsed.dailyLogs,
        ];
        onUpdateDataset({
          ...dataset,
          creators: Array.from(creatorMap.values()),
          dailyLogs: mergedLogs,
        });
        notify(`Đã import ${parsed.dailyLogs.length} dòng nhật ký ngày từ ${file.name}!`);
      } else if (parsed.monthlyCreators.length > 0) {
        const creatorMap = new Map(dataset.creators.map((c) => [c.id, c]));
        for (const mc of parsed.monthlyCreators) {
          if (!mc.id) continue;
          const existing = creatorMap.get(mc.id);
          creatorMap.set(mc.id, {
            id: mc.id,
            manager: mc.manager ?? existing?.manager ?? dataset.agencyName,
            eligibleDays: existing?.eligibleDays ?? dataset.daysInMonth,
            prevMonthTier: mc.prevMonthTier ?? existing?.prevMonthTier ?? 1,
            prevMonthDiamonds: existing?.prevMonthDiamonds ?? 0,
            diamonds: mc.diamonds ?? existing?.diamonds ?? 0,
            battleDiamonds: mc.battleDiamonds ?? existing?.battleDiamonds ?? 0,
            validLiveDays: mc.validLiveDays ?? existing?.validLiveDays ?? 0,
            liveHours: mc.liveHours ?? existing?.liveHours ?? 0,
            starMaintainEligible: existing?.starMaintainEligible ?? false,
            starBreakthroughEligible: existing?.starBreakthroughEligible ?? false,
            starDays: mc.starDays ?? existing?.starDays ?? 0,
            activeInteractionDays: existing?.activeInteractionDays ?? 0,
            consistentPresenceDays: existing?.consistentPresenceDays ?? 0,
            syncFromDaily: false,
          });
        }
        onUpdateDataset({
          ...dataset,
          creators: Array.from(creatorMap.values()),
        });
        notify(`Đã cập nhật tổng tháng cho ${parsed.monthlyCreators.length} Idol từ ${file.name}!`);
      } else {
        notify('Không đọc được dòng dữ liệu hợp lệ nào trong file.');
      }
    } catch (err) {
      notify(`Lỗi đọc file: ${err instanceof Error ? err.message : String(err)}`);
    }
    e.target.value = '';
  };

  const handleSmartPaste = () => {
    const rows = parsePastedRows(pasteText, pasteDate);
    if (rows.length === 0) {
      notify('Không nhận diện được dữ liệu. Định dạng mỗi dòng: TikTokID, KimCương, GiờLIVE, NgàyHợpLệ(1/0), NgôiSao(1/0)');
      return;
    }

    const creatorMap = new Map(dataset.creators.map((c) => [c.id, c]));
    const newLogs: DailyLogEntry[] = [];

    for (const r of rows) {
      if (!creatorMap.has(r.creatorId)) {
        creatorMap.set(r.creatorId, {
          id: r.creatorId,
          manager: dataset.agencyName,
          eligibleDays: dataset.daysInMonth,
          prevMonthTier: 1,
          prevMonthDiamonds: 0,
          diamonds: 0,
          battleDiamonds: 0,
          validLiveDays: 0,
          liveHours: 0,
          starMaintainEligible: false,
          starBreakthroughEligible: false,
          starDays: 0,
          activeInteractionDays: 0,
          consistentPresenceDays: 0,
          syncFromDaily: true,
        });
      }

      let dayDiamonds = r.diamonds;
      let dayHours = r.liveHours;

      if (pasteCumulativeMode) {
        // Auto-compute delta against all logs strictly before pasteDate!
        const priorLogs = dataset.dailyLogs.filter(
          (l) => l.creatorId === r.creatorId && l.date < pasteDate
        );
        const priorDiamonds = priorLogs.reduce((s, l) => s + l.diamonds, 0);
        const priorHours = priorLogs.reduce((s, l) => s + l.liveHours, 0);
        dayDiamonds = Math.max(0, r.diamonds - priorDiamonds);
        dayHours = Math.max(0, Math.round((r.liveHours - priorHours) * 100) / 100);
      }

      newLogs.push({
        id: `${pasteDate}_${r.creatorId}`,
        date: pasteDate,
        creatorId: r.creatorId,
        diamonds: dayDiamonds,
        battleDiamonds: 0,
        liveHours: dayHours,
        isValidDay: r.validDay || dayHours >= 1,
        isStarDay: r.starDay,
        isActiveInteractionDay: r.starDay,
        isConsistentPresenceDay: r.starDay,
      });
    }

    const newIds = new Set(newLogs.map((l) => l.id));
    const dayNum = parseInt(pasteDate.split('-')[2], 10) || dataset.currentDay;

    onUpdateDataset({
      ...dataset,
      currentDay: Math.max(dataset.currentDay, Math.min(dataset.daysInMonth, dayNum)),
      creators: Array.from(creatorMap.values()),
      dailyLogs: [...dataset.dailyLogs.filter((l) => !newIds.has(l.id)), ...newLogs],
    });
    setPasteText('');
    notify(
      `Đã nhập thành công ${newLogs.length} Idol cho ngày ${pasteDate}${
        pasteCumulativeMode ? ' (đã tự tính chênh lệch từ số cộng dồn Backstage)' : ''
      }!`
    );
  };

  const handleBackupJson = () => {
    const blob = new Blob([JSON.stringify(allDatasets, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TikTok_LIVE_KPI_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].month) {
        onReplaceAllDatasets(parsed);
        notify(`Đã khôi phục ${parsed.length} tháng dữ liệu từ bản sao lưu JSON!`);
      } else {
        notify('File JSON không đúng cấu trúc sao lưu.');
      }
    } catch {
      notify('Không thể đọc file JSON.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-200">
          {statusMessage}
        </div>
      )}

      {/* Month Configuration & Import/Export Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Settings className="h-4 w-4 text-amber-400" />
            Cấu hình thông số {dataset.label}
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">Bảng quy chuẩn Kim cương (100%)</span>
              <input
                type="number"
                value={dataset.diamondBenchmark}
                onChange={(e) =>
                  onUpdateDataset({ ...dataset, diamondBenchmark: Math.max(1, Number(e.target.value) || 0) })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Ngày hiện tại trong tháng</span>
              <input
                type="number"
                min={1}
                max={dataset.daysInMonth}
                value={dataset.currentDay}
                onChange={(e) =>
                  onUpdateDataset({
                    ...dataset,
                    currentDay: Math.min(dataset.daysInMonth, Math.max(1, Number(e.target.value) || 1)),
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Tỷ lệ phát LIVE hợp lệ (%)</span>
              <input
                type="number"
                step={0.01}
                value={dataset.validLiveRatePct}
                onChange={(e) =>
                  onUpdateDataset({ ...dataset, validLiveRatePct: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Tổng Idol đủ ĐK trên Backstage</span>
              <input
                type="number"
                min={1}
                value={dataset.totalEligibleCount}
                onChange={(e) =>
                  onUpdateDataset({
                    ...dataset,
                    totalEligibleCount: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-2">
            <button
              onClick={() => exportMonthToExcel(dataset)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-3.5 py-2 text-xs font-bold text-slate-950 transition cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Xuất Báo cáo Excel (4 Sheet)
            </button>
            <button
              onClick={downloadImportTemplate}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Tải file Excel mẫu
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 px-3 py-2 text-xs font-semibold text-cyan-200 cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              Import Excel / CSV
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleExcelUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              onClick={handleBackupJson}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Sao lưu toàn bộ (JSON)
            </button>
            <label className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer">
              Khôi phục JSON
              <input type="file" accept=".json" onChange={handleRestoreJson} className="hidden" />
            </label>
            <button
              onClick={onResetToSeed}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              Khôi phục dữ liệu gốc Backstage T11
            </button>
          </div>
        </div>

        {/* Smart Paste from TikTok Backstage / Sheets */}
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ClipboardPaste className="h-4 w-4 text-rose-400" />
            Dán nhanh dữ liệu từ TikTok Backstage / Excel
          </h3>
          <p className="text-xs text-slate-400">
            Mỗi dòng: <code className="text-cyan-300">TikTokID, KimCương, GiờLIVE, NgàyHợpLệ(1/0), NgôiSao(1/0)</code> (ngăn cách bằng Tab hoặc dấu phẩy).
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Ghi vào ngày:</span>
              <input
                type="date"
                value={pasteDate}
                onChange={(e) => setPasteDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-white"
              />
            </label>
            <label className="flex items-center gap-1.5 text-amber-300 cursor-pointer">
              <input
                type="checkbox"
                checked={pasteCumulativeMode}
                onChange={(e) => setPasteCumulativeMode(e.target.checked)}
                className="accent-amber-500"
              />
              Số liệu là CỘNG DỒN tháng (tự trừ ngày trước để ra số hôm nay)
            </label>
          </div>
          <textarea
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={`emvixinh99, 20000, 4.5, 1, 0\nceeeee07, 8000, 3.5, 1, 1\nnii_yeuuu, 5000, 4.0, 1, 0`}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 focus:border-rose-500 focus:outline-none"
          />
          <button
            onClick={handleSmartPaste}
            className="w-full rounded-xl bg-rose-500 hover:bg-rose-600 py-2 text-xs font-bold text-white transition cursor-pointer"
          >
            Nhập dữ liệu dán vào {pasteDate}
          </button>
        </div>
      </div>

      {/* Creator Roster Management */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white">
              Quản Lý Danh Sách Nhà Sáng Tạo ({dataset.creators.length} Idol)
            </h3>
            <p className="text-xs text-slate-400">
              Cấu hình Bậc tháng trước, Số ngày đủ điều kiện (prorate), và Điều kiện tham gia Quỹ Ngôi sao
            </p>
          </div>

          <form onSubmit={handleAddCreator} className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              value={newCreatorId}
              onChange={(e) => setNewCreatorId(e.target.value)}
              placeholder="TikTok ID mới..."
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white focus:border-rose-500 focus:outline-none"
            />
            <select
              value={newPrevTier}
              onChange={(e) => setNewPrevTier(Number(e.target.value))}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => (
                <option key={t} value={t}>
                  Bậc trước: B{t}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={dataset.daysInMonth}
              value={newEligibleDays}
              onChange={(e) => setNewEligibleDays(Number(e.target.value) || dataset.daysInMonth)}
              className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-center text-slate-200"
              title="Số ngày đủ ĐK"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 hover:bg-cyan-600 px-3 py-1.5 font-bold text-slate-950 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Thêm Idol
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3">TikTok ID</th>
                <th className="py-2 px-2">Bậc trước</th>
                <th className="py-2 px-2">KC tháng trước</th>
                <th className="py-2 px-2">Ngày đủ ĐK</th>
                <th className="py-2 px-2 text-center">ĐK Duy trì Sao</th>
                <th className="py-2 px-2 text-center">ĐK Đột phá Sao</th>
                <th className="py-2 px-2">Ghi chú</th>
                <th className="py-2 pl-2 text-right">Xóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {dataset.creators.map((c) => (
                <tr key={c.id} className="hover:bg-slate-800/40">
                  <td className="py-2 pr-3 font-semibold text-white">@{c.id}</td>
                  <td className="py-2 px-2">
                    <select
                      value={c.prevMonthTier}
                      onChange={(e) =>
                        handleCreatorField(c.id, { prevMonthTier: Number(e.target.value) })
                      }
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => (
                        <option key={t} value={t}>
                          Bậc {t}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      value={c.prevMonthDiamonds}
                      onChange={(e) =>
                        handleCreatorField(c.id, { prevMonthDiamonds: Number(e.target.value) || 0 })
                      }
                      className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-right font-mono text-slate-300"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min={1}
                      max={dataset.daysInMonth}
                      value={c.eligibleDays}
                      onChange={(e) =>
                        handleCreatorField(c.id, {
                          eligibleDays: Math.min(dataset.daysInMonth, Math.max(1, Number(e.target.value) || 1)),
                        })
                      }
                      className="w-16 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-center font-mono text-slate-200"
                    />
                  </td>
                  <td className="py-2 px-2 text-center">
                    <input
                      type="checkbox"
                      checked={c.starMaintainEligible}
                      onChange={(e) =>
                        handleCreatorField(c.id, { starMaintainEligible: e.target.checked })
                      }
                      className="h-4 w-4 accent-violet-500 cursor-pointer"
                    />
                  </td>
                  <td className="py-2 px-2 text-center">
                    <input
                      type="checkbox"
                      checked={c.starBreakthroughEligible}
                      onChange={(e) =>
                        handleCreatorField(c.id, { starBreakthroughEligible: e.target.checked })
                      }
                      className="h-4 w-4 accent-cyan-500 cursor-pointer"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      value={c.notes ?? ''}
                      onChange={(e) => handleCreatorField(c.id, { notes: e.target.value })}
                      className="w-56 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300"
                    />
                  </td>
                  <td className="py-2 pl-2 text-right">
                    <button
                      onClick={() => handleDeleteCreator(c.id)}
                      className="rounded p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                      title="Xóa Idol"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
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
