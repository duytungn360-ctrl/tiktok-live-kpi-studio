import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Globe,
  Copy,
  KeyRound,
  RefreshCw,
  Save,
  XCircle,
  Zap,
} from 'lucide-react';
import { getDefaultBackstageConfig } from '../engine/backstageSync';
import { generateBackstageBookmarklet } from '../engine/bookmarkletGenerator';
import { formatDiamonds, formatUsd } from '../engine/kpiEngine';
import type {
  BackstageSyncConfig,
  BackstageSyncState,
  MonthDataset,
} from '../types/kpi';

interface Props {
  serverConnected: boolean;
  onDatasetsSynced: (datasets: MonthDataset[]) => void;
}

export const BackstageSyncCard: React.FC<Props> = ({
  serverConnected,
  onDatasetsSynced,
}) => {
  const [config, setConfig] = useState<BackstageSyncConfig>(getDefaultBackstageConfig);
  const [state, setState] = useState<BackstageSyncState>({
    lastAutoSyncDate: null,
    lastSuccessAtVn: null,
    lastStatus: 'never',
    lastMessage: 'Chưa đồng bộ tự động lần nào.',
    profileExists: false,
    isRunning: false,
    history: [],
  });
  const [bookmarkOrigin, setBookmarkOrigin] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:5178'
  );
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [openingLogin, setOpeningLogin] = useState(false);
  const [copiedBm, setCopiedBm] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const bookmarkLinkRef = useRef<HTMLAnchorElement | null>(null);

  const showNotice = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 6000);
  };

  const fetchStatus = async () => {
    try {
      const r = await fetch('/api/backstage/status');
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
      fetchStatus();
    }
  }, [serverConnected]);

  const bookmarkletHref = useMemo(
    () => generateBackstageBookmarklet(bookmarkOrigin),
    [bookmarkOrigin]
  );

  // Set javascript: href directly via DOM ref to avoid React's security warning on javascript: URLs
  useEffect(() => {
    if (bookmarkLinkRef.current) {
      bookmarkLinkRef.current.setAttribute('href', bookmarkletHref);
    }
  }, [bookmarkletHref]);

  const saveConfigPayload = async (nextCfg: BackstageSyncConfig) => {
    setSaving(true);
    try {
      const r = await fetch('/api/backstage/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: nextCfg }),
      });
      if (r.ok) {
        const d = await r.json();
        if (d.config) setConfig(d.config);
        if (d.state) setState(d.state);
        showNotice(
          true,
          `Đã lưu cấu hình đồng bộ Backstage (${nextCfg.autoSyncEnabled ? `Tự động lúc ${nextCfg.syncTime} VN` : 'Đang tắt tự động'}).`
        );
      } else {
        showNotice(false, 'Không lưu được cấu hình lên server.');
      }
    } catch {
      showNotice(false, 'Chưa kết nối được Backend Server.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfig = async () => {
    await saveConfigPayload(config);
  };

  const handleOpenChromeLogin = async () => {
    setOpeningLogin(true);
    try {
      const r = await fetch('/api/backstage/open-login', { method: 'POST' });
      const d = await r.json();
      showNotice(
        Boolean(d.ok),
        d.msg ||
          'Đang mở Chrome trên màn hình Desktop của VPS. Đăng nhập Backstage xong rồi đóng Chrome để lưu phiên!'
      );
      setTimeout(fetchStatus, 5000);
    } catch {
      showNotice(false, 'Không gọi được lệnh mở Chrome. Anh có thể nhấn đúp file DANG_NHAP_BACKSTAGE_1_LAN.bat trên VPS.');
    } finally {
      setOpeningLogin(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    showNotice(true, '⏳ Đang mở Chrome Profile kéo dữ liệu từ TikTok LIVE Backstage (mất khoảng 15–25 giây)...');
    try {
      const r = await fetch('/api/backstage/run-chrome-sync', { method: 'POST' });
      const d = await r.json();
      if (d.state) setState(d.state);
      if (d.ok && Array.isArray(d.datasets)) {
        onDatasetsSynced(d.datasets);
        showNotice(true, `✅ ${d.log?.message || 'Đồng bộ thành công!'}`);
      } else {
        showNotice(false, d.log?.message || 'Đồng bộ chưa thành công. Kiểm tra phiên đăng nhập Chrome trên VPS.');
      }
    } catch {
      showNotice(false, 'Không kết nối được API đồng bộ Backstage trên VPS.');
    } finally {
      setSyncing(false);
    }
  };

  const handleCopyBookmarklet = () => {
    navigator.clipboard.writeText(bookmarkletHref);
    setCopiedBm(true);
    setTimeout(() => setCopiedBm(false), 2500);
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Mechanism 1: Automated 07:45 AM Chrome Profile Sync */}
        <div className="glass-panel rounded-2xl p-5 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Globe className="h-4 w-4 text-cyan-400" />
                Cơ chế 1: Tự Động Kéo Backstage Lúc 07:45 Sáng (Chrome Profile VPS)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Tự đọc 7 Quỹ thưởng, Quy chuẩn, Ngày/Giờ LIVE & Ngôi sao ngay sau khi TikTok chốt ngày (07:00 VN) — trước giờ gửi Zalo 08:00
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={config.autoSyncEnabled}
                onChange={(e) => {
                  const nextCfg = { ...config, autoSyncEnabled: e.target.checked };
                  setConfig(nextCfg);
                  void saveConfigPayload(nextCfg);
                }}
                className="h-4 w-4 accent-cyan-500"
              />
              <span className={config.autoSyncEnabled ? 'text-cyan-300' : 'text-slate-400'}>
                {config.autoSyncEnabled ? 'ĐANG BẬT 07:45' : 'Đang tắt'}
              </span>
            </label>
          </div>

          {/* Session Profile Status */}
          <div
            className={`rounded-xl border p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
              state.profileExists
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            }`}
          >
            <div>
              <div className="font-bold">
                {state.profileExists
                  ? '✅ Đã có hồ sơ Chrome Backstage trên VPS'
                  : '⚠️ Chưa đăng nhập Backstage trên hồ sơ Chrome của VPS'}
              </div>
              <div className="text-[11px] opacity-85 mt-0.5">
                {state.lastSuccessAtVn
                  ? `Đồng bộ gần nhất: ${state.lastSuccessAtVn} — ${state.lastMessage}`
                  : 'Bấm "Mở Chrome đăng nhập 1 lần" (hoặc nhấn đúp DANG_NHAP_BACKSTAGE_1_LAN.bat trên VPS) để lưu phiên.'}
              </div>
            </div>
            <button
              onClick={handleOpenChromeLogin}
              disabled={openingLogin || !serverConnected}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900/90 border border-slate-600 hover:bg-slate-800 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50 shrink-0"
            >
              <KeyRound className="h-3.5 w-3.5 text-amber-400" />
              Mở Chrome đăng nhập 1 lần
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">Giờ tự kéo (VN UTC+7)</span>
              <input
                type="time"
                value={config.syncTime}
                onChange={(e) => setConfig({ ...config, syncTime: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-slate-400">Link trang Thưởng khích lệ Backstage</span>
              <input
                type="text"
                value={config.backstageUrl}
                onChange={(e) => setConfig({ ...config, backstageUrl: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-slate-200"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-slate-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.alertZaloOnAuthRequired}
                onChange={(e) =>
                  setConfig({ ...config, alertZaloOnAuthRequired: e.target.checked })
                }
                className="accent-amber-500"
              />
              Báo ngay vào Zalo nếu phiên hết hạn / gặp CAPTCHA
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.headless}
                onChange={(e) => setConfig({ ...config, headless: e.target.checked })}
                className="accent-cyan-500"
              />
              Chạy ẩn cửa sổ Chrome (khuyên bỏ chọn trên VPS Windows để ổn định nhất)
            </label>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={handleSaveConfig}
              disabled={saving || !serverConnected}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-600 px-4 py-2 text-xs font-bold text-slate-950 transition cursor-pointer disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Đang lưu...' : 'Lưu lịch 07:45'}
            </button>
            <button
              onClick={handleSyncNow}
              disabled={syncing || !serverConnected}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 hover:bg-emerald-500/30 px-4 py-2 text-xs font-bold text-emerald-200 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Đang kéo Backstage...' : 'Đồng bộ Backstage ngay'}
            </button>
          </div>
        </div>

        {/* Mechanism 2: 1-Click Chrome Bookmarklet */}
        <div className="glass-panel rounded-2xl p-5 space-y-3 lg:col-span-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-amber-400" />
                Cơ chế 2: Nút 1-Click Bookmarklet trên Chrome
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Cập nhật số nóng giữa ngày (VD đang đẩy PK tối) chỉ bằng 1 cú click ngay trên tab Backstage, 0% lo CAPTCHA!
              </p>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Địa chỉ nhận dữ liệu (VPS của anh)</span>
              <input
                type="text"
                value={bookmarkOrigin}
                onChange={(e) => setBookmarkOrigin(e.target.value)}
                placeholder="http://127.0.0.1:5178 hoặc http://IP_VPS:5178"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-white"
              />
            </label>

            <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-3.5 space-y-2.5 text-center">
              <div className="text-[11px] text-amber-200 font-medium">
                Kéo nút bên dưới thả lên <strong>Thanh dấu trang Chrome</strong> (bấm <code>Ctrl+Shift+B</code> nếu chưa hiện thanh):
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <a
                  ref={bookmarkLinkRef}
                  href="#bookmarklet"
                  onClick={(e) => {
                    e.preventDefault();
                    showNotice(
                      true,
                      'Hãy KÉO THẢ nút này lên Thanh dấu trang Chrome (hoặc bấm "Copy mã" rồi tạo Bookmark mới trên Chrome).'
                    );
                  }}
                  draggable
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-4 py-2 text-xs font-extrabold text-white shadow-lg shadow-rose-500/25 cursor-grab active:cursor-grabbing"
                >
                  <Zap className="h-3.5 w-3.5" />
                  ⚡ Đồng bộ TikTok KPI
                </a>
                <button
                  onClick={handleCopyBookmarklet}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  {copiedBm ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Đã copy mã!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy mã
                    </>
                  )}
                </button>
              </div>
            </div>

            <ol className="text-[11px] text-slate-400 space-y-1 list-decimal pl-4">
              <li>Mở trang <code>live-backstage.tiktok.com/portal/revenue/task</code>.</li>
              <li>Chuyển sang tab <strong>Theo nhà sáng tạo</strong> rồi bấm nút <strong>⚡ Đồng bộ TikTok KPI</strong> trên thanh Chrome.</li>
              <li>App tự trích xuất tất cả Idol, tự tính chênh lệch ngày hôm nay và lưu thẳng lên VPS trong 2 giây!</li>
            </ol>
          </div>

          {state.history.length > 0 && (
            <div className="pt-2 border-t border-slate-800">
              <div className="text-[11px] font-semibold text-slate-300 mb-1.5">
                Lịch sử đồng bộ gần nhất ({state.history.length}):
              </div>
              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                {state.history.slice(0, 5).map((h) => (
                  <div
                    key={h.id}
                    className="rounded-lg bg-slate-900/80 border border-slate-800 px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2"
                  >
                    <span className="truncate text-slate-200">
                      {h.status === 'ok' ? (
                        <CheckCircle2 className="h-3 w-3 text-emerald-400 inline mr-1" />
                      ) : h.status === 'auth_required' ? (
                        <AlertTriangle className="h-3 w-3 text-amber-400 inline mr-1" />
                      ) : (
                        <XCircle className="h-3 w-3 text-rose-400 inline mr-1" />
                      )}
                      {h.status === 'ok'
                        ? `${h.creatorsSynced} Idol · ${formatDiamonds(h.totalDiamonds)} KC (${formatUsd(h.totalBonus)})`
                        : h.message}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 shrink-0">
                      {h.syncedAtVn}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
