import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  getDefaultWatchdogConfig,
  getInitialWatchdogState,
} from '../engine/watchdogEngine';
import type {
  BackstageWatchdogConfig,
  BackstageWatchdogState,
} from '../types/kpi';

interface Props {
  serverConnected: boolean;
}

export const WatchdogPanel: React.FC<Props> = ({ serverConnected }) => {
  const [config, setConfig] = useState<BackstageWatchdogConfig>(getDefaultWatchdogConfig);
  const [state, setState] = useState<BackstageWatchdogState>(getInitialWatchdogState);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const showNotice = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 6000);
  };

  const loadStatus = async () => {
    try {
      const r = await fetch('/api/watchdog/status');
      if (r.ok) {
        const d = await r.json();
        if (d.config) setConfig(d.config);
        if (d.state) setState(d.state);
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    if (serverConnected) {
      loadStatus();
    }
  }, [serverConnected]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const r = await fetch('/api/watchdog/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config }),
      });
      if (r.ok) {
        const d = await r.json();
        if (d.config) setConfig(d.config);
        showNotice(
          true,
          `Đã lưu cấu hình Giám sát Thông báo & Vi phạm (${config.enabled ? `Quét mỗi ${config.intervalMinutes} phút, nghỉ đêm ${config.quietHoursStart}–${config.quietHoursEnd}` : 'Đang tắt'}).`
        );
      } else {
        showNotice(false, 'Không lưu được cấu hình Watchdog.');
      }
    } catch {
      showNotice(false, 'Không kết nối được Backend Server.');
    } finally {
      setSaving(false);
    }
  };

  const handleScanNow = async () => {
    setScanning(true);
    showNotice(true, '⏳ Đang quét Chuông thông báo, Trung tâm vi phạm & Điểm tuân thủ trên Backstage (~10–15 giây)...');
    try {
      const r = await fetch('/api/watchdog/scan-now', { method: 'POST' });
      const d = await r.json();
      if (d.state) setState(d.state);
      if (d.ok) {
        showNotice(true, `✅ ${d.state?.lastMessage || 'Quét thành công!'}`);
      } else {
        showNotice(false, d.msg || d.state?.lastMessage || 'Quét chưa thành công.');
      }
    } catch {
      showNotice(false, 'Không gọi được API quét Watchdog.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-5 space-y-5 border-violet-500/30">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-violet-400" />
            Giám Sát Thông Báo TikTok & Trung Tâm Vi Phạm (Báo vào nhóm Zalo KPI)
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Tự quét định kỳ mỗi {config.intervalMinutes} phút (nghỉ đêm {config.quietHoursStart}–{config.quietHoursEnd}) · Lần đầu tạo mốc chống xả tin cũ, sau đó CHỈ báo khi có vi phạm / thông báo MỚI!
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
            className="h-4 w-4 accent-violet-500"
          />
          <span className={config.enabled ? 'text-violet-300' : 'text-slate-400'}>
            {config.enabled ? 'ĐANG GIÁM SÁT TỰ ĐỘNG' : 'Đang tắt'}
          </span>
        </label>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold flex items-center gap-2 ${
            notice.ok
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
              : 'border-amber-500/40 bg-amber-500/15 text-amber-200'
          }`}
        >
          {notice.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* 3 Status KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-slate-400">
            <span>Điểm tuân thủ đại lý</span>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-white">
            {state.healthScore !== null ? `${state.healthScore}/100` : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {state.lastScanAtVn ? `Quét lúc: ${state.lastScanAtVn}` : 'Chưa quét lần nào'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-slate-400">
            <span>Hồ sơ Trung tâm Vi phạm</span>
            <AlertTriangle className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-300">
            {state.latestViolations.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Cảnh báo ngay vi phạm mới & nhắc trước 24h hạn khiếu nại
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-slate-400">
            <span>Chuông Thông báo TikTok</span>
            <BellRing className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-cyan-300">
            {state.unreadTotal}{' '}
            <span className="text-xs font-normal text-slate-400">chưa đọc</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Idol: {state.unreadByCategory.creator} · Vi phạm: {state.unreadByCategory.violation} · Vận hành: {state.unreadByCategory.operation}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 text-xs">
        <div className="space-y-3 lg:col-span-5">
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-slate-400">Chu kỳ quét</span>
              <select
                value={config.intervalMinutes}
                onChange={(e) => setConfig({ ...config, intervalMinutes: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-white"
              >
                <option value={30}>30 phút</option>
                <option value={60}>60 phút</option>
                <option value={120}>2 giờ</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Nghỉ đêm từ</span>
              <input
                type="time"
                value={config.quietHoursStart}
                onChange={(e) => setConfig({ ...config, quietHoursStart: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 font-mono text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Đến sáng</span>
              <input
                type="time"
                value={config.quietHoursEnd}
                onChange={(e) => setConfig({ ...config, quietHoursEnd: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 font-mono text-white"
              />
            </label>
          </div>

          <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="font-semibold text-slate-200 mb-1">Loại cảnh báo bắn ngay vào nhóm Zalo:</div>
            {[
              { key: 'alertViolationsImmediate', label: '🔴 Vi phạm mới & cập nhật kết quả khiếu nại' },
              { key: 'alertAppealDeadline24h', label: '⏰ Nhắc gấp trước 24h hết hạn khiếu nại' },
              { key: 'alertScoreDrop', label: '🚨 Tụt Điểm tuân thủ đại lý (< 100)' },
              { key: 'alertNoticeViolation', label: '🔔 Chuông TikTok: mục Vi phạm' },
              { key: 'alertNoticeCreator', label: '🔔 Chuông TikTok: mục Nhà sáng tạo (tuyển dụng, duyệt...)' },
              { key: 'alertNoticeOperation', label: '🔔 Chuông TikTok: mục Vận hành (mặc định gộp vào bản tin 08:00)' },
            ].map((opt) => (
              <label key={opt.key} className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(config[opt.key as keyof BackstageWatchdogConfig])}
                  onChange={(e) => setConfig({ ...config, [opt.key]: e.target.checked })}
                  className="accent-violet-500"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleSave}
              disabled={saving || !serverConnected}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-500 hover:bg-violet-600 px-4 py-2 text-xs font-bold text-white transition cursor-pointer disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Đang lưu...' : 'Lưu cấu hình Watchdog'}
            </button>
            <button
              onClick={handleScanNow}
              disabled={scanning || !serverConnected}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/40 hover:bg-cyan-500/25 px-4 py-2 text-xs font-bold text-cyan-200 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
              {scanning ? 'Đang quét Backstage...' : 'Quét Thông báo & Vi phạm ngay'}
            </button>
          </div>
        </div>

        {/* Live feed of violations & notices */}
        <div className="space-y-3 lg:col-span-7">
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 space-y-2">
            <div className="font-bold text-slate-200 flex items-center justify-between">
              <span>Hồ sơ Trung tâm Vi phạm ({state.latestViolations.length})</span>
              <span className="text-[10px] text-slate-500 font-normal">
                {state.initialized ? 'Đã khởi tạo mốc chống trùng' : 'Chưa khởi tạo mốc'}
              </span>
            </div>
            {state.latestViolations.length === 0 ? (
              <div className="text-[11px] text-slate-500 py-2">
                Chưa có bản ghi vi phạm nào được quét (bấm "Quét Thông báo & Vi phạm ngay" để nạp mốc đầu tiên).
              </div>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {state.latestViolations.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-lg border border-slate-800 bg-slate-900/90 p-2.5 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-amber-300">@{v.creatorId}</span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-200">
                        {v.appealStatus}
                      </span>
                    </div>
                    <div className="text-slate-200 mt-0.5">{v.reason}</div>
                    <div className="text-slate-400 mt-0.5 flex flex-wrap gap-x-3">
                      <span>🕒 {v.violationTime}</span>
                      {v.appealDeadline && <span>⏰ Hạn KN: {v.appealDeadline}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 space-y-2">
            <div className="font-bold text-slate-200">
              Thông báo Chuông TikTok gần nhất ({state.latestNotices.length})
            </div>
            {state.latestNotices.length === 0 ? (
              <div className="text-[11px] text-slate-500 py-2">
                Chưa có danh sách thông báo — bấm "Quét Thông báo & Vi phạm ngay" trên VPS để đọc dữ liệu thật.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {state.latestNotices.slice(0, 8).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-2 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white truncate">
                        <span className="mr-1.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-cyan-300">
                          {n.categoryLabel}
                        </span>
                        {n.title}
                      </span>
                      <span className="text-[10px] text-slate-500 shrink-0 flex items-center gap-1">
                        <Clock className="h-2.5 w-2.5" />
                        {n.sendTimeText || n.readStatus}
                      </span>
                    </div>
                    {n.content && (
                      <div className="text-slate-400 mt-1 line-clamp-2">{n.content}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
