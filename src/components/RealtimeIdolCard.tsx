import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Radio,
  RefreshCw,
  Save,
  Send,
  Trash2,
  XCircle,
  Zap,
} from 'lucide-react';
import { formatDiamonds } from '../engine/kpiEngine';
import {
  formatMinutesShort,
  getDefaultIdolWebRealtimeConfig,
  getInitialIdolWebRealtimeState,
} from '../engine/realtimeOverlay';
import type {
  IdolWebRealtimeAuthMeta,
  IdolWebRealtimeConfig,
  IdolWebRealtimeState,
  RealtimeReconciliationMeta,
} from '../types/kpi';

interface Props {
  serverConnected: boolean;
}

interface LiveSummaryUi {
  fetchedAtVn: string | null;
  reconciliation?: RealtimeReconciliationMeta;
  ledgerDays?: string[];
  liveNow: Array<{ id: string; nickname: string; mins: number; viewers: number; diamondsToday: number }>;
  shortLiveRisk: Array<{ id: string; mins: number; missingMins: number }>;
  doneToday: Array<{ id: string; mins: number; diamondsToday: number }>;
}

export const RealtimeIdolCard: React.FC<Props> = ({ serverConnected }) => {
  const [config, setConfig] = useState<IdolWebRealtimeConfig>(getDefaultIdolWebRealtimeConfig());
  const [authMeta, setAuthMeta] = useState<IdolWebRealtimeAuthMeta>({
    hasCredentials: false,
    username: '',
    pinHint: '',
    connected: false,
    userDisplayName: '',
  });
  const [state, setState] = useState<IdolWebRealtimeState>(getInitialIdolWebRealtimeState());
  const [liveSummary, setLiveSummary] = useState<LiveSummaryUi>({
    fetchedAtVn: null,
    liveNow: [],
    shortLiveRisk: [],
    doneToday: [],
  });
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [saving, setSaving] = useState(false);
  const [polling, setPolling] = useState(false);
  const [sendingPrime, setSendingPrime] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const flashNotice = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 6000);
  };

  const loadStatus = async () => {
    try {
      const r = await fetch('/api/realtime/status');
      if (r.ok) {
        const d = await r.json();
        if (d.config) setConfig(d.config);
        if (d.authMeta) setAuthMeta(d.authMeta);
        if (d.state) setState(d.state);
        if (d.liveSummary) setLiveSummary(d.liveSummary);
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    if (!serverConnected) return;
    void loadStatus();
    const t = setInterval(() => {
      void loadStatus();
    }, 60_000);
    return () => clearInterval(t);
  }, [serverConnected]);

  const saveConfig = async (
    nextCfg: IdolWebRealtimeConfig,
    options?: { connectNow?: boolean; clearPin?: boolean; newPin?: string }
  ) => {
    setSaving(true);
    try {
      const payloadCfg: IdolWebRealtimeConfig = {
        ...nextCfg,
        ...(options?.newPin?.trim() ? { pin: options.newPin.trim() } : { pin: '' }),
      };
      const r = await fetch('/api/realtime/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: payloadCfg,
          connectNow: Boolean(options?.connectNow),
          clearPin: Boolean(options?.clearPin),
        }),
      });
      const d = await r.json();
      if (d.config) setConfig(d.config);
      if (d.authMeta) setAuthMeta(d.authMeta);
      if (d.state) setState(d.state);
      if (d.liveSummary) setLiveSummary(d.liveSummary);
      if (options?.newPin?.trim() || options?.clearPin) {
        setPinInput('');
      }
      flashNotice(Boolean(d.ok), d.msg || 'Đã lưu cấu hình Realtime.');
    } catch {
      flashNotice(false, 'Không gọi được API lưu cấu hình Realtime trên VPS.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndConnect = async () => {
    const nextCfg: IdolWebRealtimeConfig = {
      ...config,
      enabled: true,
    };
    setConfig(nextCfg);
    await saveConfig(nextCfg, {
      connectNow: true,
      newPin: pinInput.trim(),
    });
  };

  const handlePollNow = async () => {
    setPolling(true);
    try {
      const r = await fetch('/api/realtime/poll-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dispatchAlerts: false }),
      });
      const d = await r.json();
      if (d.authMeta) setAuthMeta(d.authMeta);
      if (d.state) setState(d.state);
      if (d.liveSummary) setLiveSummary(d.liveSummary);
      flashNotice(Boolean(d.ok), d.msg || 'Đã làm mới trạng thái LIVE Realtime.');
    } catch {
      flashNotice(false, 'Không thể kết nối tới backend KPI Studio.');
    } finally {
      setPolling(false);
    }
  };

  const handleSendPrimeCheckNow = async () => {
    setSendingPrime(true);
    try {
      const r = await fetch('/api/realtime/send-prime-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const d = await r.json();
      if (d.state) setState(d.state);
      flashNotice(Boolean(d.ok), d.msg || 'Đã gửi điểm danh giờ vàng Realtime vào Zalo!');
    } catch {
      flashNotice(false, 'Không gọi được API gửi điểm danh Realtime.');
    } finally {
      setSendingPrime(false);
    }
  };

  const isHealthy = state.lastStatus === 'ok' && authMeta.hasCredentials;

  return (
    <div className="glass-panel rounded-2xl p-5 space-y-4 border border-cyan-500/25">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Zap className="h-4 w-4 text-cyan-400" />
            Nhắc Nhở Idol Realtime (Đọc dữ liệu LIVE từ TikTok Idol Web — Port 8080)
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Kết nối <strong className="text-cyan-300">chỉ đọc (RAM cache + ETag 304)</strong> sang cổng{' '}
            <code>8080</code> — 0% sửa code bên kia, 0% CAPTCHA. Tự cộng KC &amp; phút LIVE hôm nay vào bản tin{' '}
            <strong>19:00</strong>, tự ẩn Idol đã đủ 60 phút, và bắn cảnh báo nóng về Zalo.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => {
              const nextCfg = { ...config, enabled: e.target.checked };
              setConfig(nextCfg);
              void saveConfig(nextCfg, { connectNow: e.target.checked && authMeta.hasCredentials });
            }}
            className="h-4 w-4 accent-cyan-400"
          />
          <span className={config.enabled ? 'text-cyan-300' : 'text-slate-400'}>
            {config.enabled ? 'ĐANG BẬT REALTIME' : 'Đang tắt'}
          </span>
        </label>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
            notice.ok
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
          }`}
        >
          {notice.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Status Summary Banner */}
      <div
        className={`rounded-xl border p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
          isHealthy
            ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
            : state.lastStatus === 'auth_required' || state.lastStatus === 'error'
            ? 'border-amber-500/40 bg-amber-950/25 text-amber-200'
            : 'border-slate-800 bg-slate-900/70 text-slate-300'
        }`}
      >
        <div className="space-y-0.5">
          <div className="font-semibold flex items-center gap-1.5">
            <Radio className={`h-3.5 w-3.5 ${isHealthy ? 'text-emerald-400 animate-pulse' : 'text-slate-400'}`} />
            {isHealthy
              ? `Đang kết nối Realtime (${authMeta.userDisplayName || authMeta.username})`
              : state.lastMessage}
          </div>
          {isHealthy && (
            <div className="text-[11px] text-emerald-300/85 space-y-0.5">
              <div>{state.lastMessage}</div>
              {liveSummary.reconciliation && (
                <div className="text-cyan-200/90">
                  ⚡ {liveSummary.reconciliation.summaryLine}
                  {liveSummary.ledgerDays && liveSummary.ledgerDays.length > 0 && (
                    <span className="text-slate-400">
                      {' '}
                      · Sổ đối chiếu lưu {liveSummary.ledgerDays.length} ngày ({liveSummary.ledgerDays.map((d) => d.slice(5).split('-').reverse().join('/')).join(', ')})
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        {authMeta.hasCredentials && (
          <button
            type="button"
            onClick={handlePollNow}
            disabled={polling}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${polling ? 'animate-spin' : ''}`} />
            Làm mới LIVE
          </button>
        )}
      </div>

      {/* Live Snapshot Strip (visible once connected) */}
      {isHealthy && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3 space-y-1.5">
            <div className="font-bold text-rose-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5" />
                Đang ON LIVE ngay lúc này
              </span>
              <span className="font-mono text-sm">{liveSummary.liveNow.length}</span>
            </div>
            {liveSummary.liveNow.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {liveSummary.liveNow.slice(0, 6).map((x) => (
                  <span
                    key={x.id}
                    className="rounded-md bg-rose-500/20 border border-rose-500/30 px-2 py-0.5 text-[11px] text-rose-100 font-mono"
                  >
                    @{x.id} · {formatMinutesShort(x.mins)}
                    {x.diamondsToday > 0 ? ` · +${formatDiamonds(x.diamondsToday)}` : ''}
                  </span>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-slate-400">Hiện chưa có Idol nào mở sóng.</div>
            )}
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 space-y-1.5">
            <div className="font-bold text-amber-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5" />
                Live dở 15–59p (chưa chốt ngày)
              </span>
              <span className="font-mono text-sm">{liveSummary.shortLiveRisk.length}</span>
            </div>
            {liveSummary.shortLiveRisk.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {liveSummary.shortLiveRisk.slice(0, 6).map((x) => (
                  <span
                    key={x.id}
                    className="rounded-md bg-amber-500/20 border border-amber-500/30 px-2 py-0.5 text-[11px] text-amber-100 font-mono"
                  >
                    @{x.id} · {x.mins}p (-{x.missingMins}p)
                  </span>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-slate-400">Không có Idol nào bị hụt phút chốt ngày.</div>
            )}
          </div>

          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 space-y-1.5">
            <div className="font-bold text-emerald-300 flex items-center justify-between">
              <span>✅ Đã xong ≥ 60p hôm nay</span>
              <span className="font-mono text-sm">{liveSummary.doneToday.length}</span>
            </div>
            {liveSummary.doneToday.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {liveSummary.doneToday.slice(0, 6).map((x) => (
                  <span
                    key={x.id}
                    className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] text-emerald-100 font-mono"
                  >
                    @{x.id} ({formatMinutesShort(x.mins)})
                  </span>
                ))}
                {liveSummary.doneToday.length > 6 && (
                  <span className="text-[11px] text-emerald-300/80">
                    +{liveSummary.doneToday.length - 6} khác
                  </span>
                )}
              </div>
            ) : (
              <div className="text-[11px] text-slate-400">Chưa có Idol nào đủ 60 phút hôm nay.</div>
            )}
          </div>
        </div>
      )}

      {/* Credentials & Connection Config */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <label className="space-y-1">
          <span className="text-slate-400">URL TikTok Idol Web (Port 8080)</span>
          <input
            type="text"
            value={config.baseUrl}
            onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
            placeholder="http://127.0.0.1:8080"
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
          />
        </label>
        <label className="space-y-1">
          <span className="text-slate-400">Tên đăng nhập (Web 8080)</span>
          <input
            type="text"
            value={config.username}
            onChange={(e) => setConfig({ ...config, username: e.target.value })}
            placeholder="admin / tài khoản quản lý"
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
          />
        </label>
        <label className="space-y-1">
          <span className="text-slate-400">
            Mã PIN / Mật khẩu {authMeta.hasCredentials ? `(${authMeta.pinHint})` : ''}
          </span>
          <div className="relative flex items-center">
            <input
              type={showPin ? 'text' : 'password'}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              autoComplete="new-password"
              placeholder={
                authMeta.hasCredentials
                  ? 'Để trống để giữ PIN cũ'
                  : 'Nhập mã PIN đăng nhập web 8080'
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-900 pl-3 pr-9 py-2 font-mono text-white placeholder:text-slate-500"
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              className="absolute right-2.5 text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              {showPin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </label>
        <label className="space-y-1">
          <span className="text-slate-400">Company ID (tùy chọn)</span>
          <input
            type="text"
            value={config.companyId}
            onChange={(e) => setConfig({ ...config, companyId: e.target.value })}
            placeholder="Để trống = tự theo tài khoản"
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white placeholder:text-slate-500"
          />
        </label>
      </div>

      {/* Realtime Alert Rules */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2.5 text-xs">
        <div className="font-semibold text-slate-200">Quy tắc nhắc nhở Realtime về nhóm Zalo (không kèm tiền $):</div>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          <label className="flex items-start gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={config.alertShortLiveDrop}
              onChange={(e) => setConfig({ ...config, alertShortLiveDrop: e.target.checked })}
              className="mt-0.5 accent-amber-400"
            />
            <span>
              <strong className="text-amber-300">🚨 Cứu ngày hợp lệ:</strong> Báo ngay khi Idol tắt LIVE lúc{' '}
              <code>{config.shortLiveMinMinutes}–59p</code> (đợi 3p chống rớt mạng)
            </span>
          </label>

          <label className="flex items-start gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={config.alertNearTierInLive}
              onChange={(e) => setConfig({ ...config, alertNearTierInLive: e.target.checked })}
              className="mt-0.5 accent-rose-400"
            />
            <span>
              <strong className="text-rose-300">🔥 Đẩy kèo cận mốc:</strong> Báo nóng khi Idol đang LIVE &amp; thiếu ≤{' '}
              <code>{formatDiamonds(config.nearTierGapDiamonds)} KC</code> lên Bậc mới
            </span>
          </label>

          <div className="flex items-start justify-between gap-2 text-slate-300">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.primeTimeCheckEnabled}
                onChange={(e) => setConfig({ ...config, primeTimeCheckEnabled: e.target.checked })}
                className="mt-0.5 accent-cyan-400"
              />
              <span>
                <strong className="text-cyan-300">⏰ Điểm danh giờ vàng:</strong> Nhắc Idol ưu tiên chưa lên sóng (0p)
              </span>
            </label>
            <input
              type="time"
              value={config.primeTimeCheckTime}
              onChange={(e) => setConfig({ ...config, primeTimeCheckTime: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white shrink-0"
            />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          Tài khoản &amp; PIN chỉ lưu cục bộ trong <code>data/idol_web_realtime_config.json</code> trên VPS (không lưu trình duyệt).
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {authMeta.hasCredentials && (
            <button
              type="button"
              onClick={() => void saveConfig({ ...config, enabled: false }, { clearPin: true })}
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa PIN
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveAndConnect}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-600 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20 cursor-pointer disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Đang kết nối...' : 'Lưu & Kết nối Realtime 8080'}
          </button>
          {isHealthy && (
            <button
              type="button"
              onClick={handleSendPrimeCheckNow}
              disabled={sendingPrime}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 px-3.5 py-2 text-xs font-bold text-indigo-200 cursor-pointer disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingPrime ? 'Đang gửi...' : 'Gửi Điểm danh Realtime ngay'}
            </button>
          )}
        </div>
      </div>

      {/* Recent Realtime Alerts */}
      {state.alertHistory.length > 0 && (
        <div className="border-t border-slate-800 pt-3 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-400">
            Lịch sử nhắc nhở Realtime gần nhất ({state.alertHistory.length}):
          </div>
          <div className="space-y-1 max-h-36 overflow-y-auto">
            {state.alertHistory.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-slate-900/80 border border-slate-800 px-3 py-1.5 text-[11px] flex items-center justify-between gap-2"
              >
                <span className={item.ok ? 'text-emerald-200 truncate' : 'text-rose-300 truncate'}>
                  {item.ok ? '✅' : '❌'} {item.summary}
                </span>
                <span className="font-mono text-slate-500 shrink-0">{item.sentAtVn}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
