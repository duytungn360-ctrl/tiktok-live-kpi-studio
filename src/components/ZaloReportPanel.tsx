import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { buildZaloReportMessage, getDefaultZaloConfig } from '../engine/reportBuilder';
import { BackstageSyncCard } from './BackstageSyncCard';
import { ManagementCoachPanel } from './ManagementCoachPanel';
import { RealtimeIdolCard } from './RealtimeIdolCard';
import { RecruiterPanel } from './RecruiterPanel';
import { RevenueAcceleratorPanel } from './RevenueAcceleratorPanel';
import { WatchdogPanel } from './WatchdogPanel';
import type {
  MonthDataset,
  ZaloGatewayAuthMeta,
  ZaloGatewayHealth,
  ZaloGroupInfo,
  ZaloReportConfig,
  ZaloReportState,
} from '../types/kpi';

const GATEWAY_AUTH_HEADER_PRESETS = [
  { value: 'X-Internal-Token', label: 'X-Internal-Token (Phổ biến nhất)' },
  { value: 'authorization-bearer', label: 'Authorization: Bearer <token>' },
  { value: 'X-API-Key', label: 'X-API-Key' },
  { value: 'X-Gateway-Token', label: 'X-Gateway-Token' },
  { value: 'X-Bot-Token', label: 'X-Bot-Token' },
] as const;

const PRESET_HEADER_VALUES = new Set<string>(GATEWAY_AUTH_HEADER_PRESETS.map((p) => p.value));

interface Props {
  datasets: MonthDataset[];
  activeMonth: string;
  serverConnected: boolean;
  onDatasetsSynced: (datasets: MonthDataset[]) => void;
}

const LOCAL_ZALO_CFG_KEY = 'tiktok_live_kpi_zalo_cfg_v1';

export const ZaloReportPanel: React.FC<Props> = ({
  datasets,
  activeMonth,
  serverConnected,
  onDatasetsSynced,
}) => {
  const [config, setConfig] = useState<ZaloReportConfig>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_ZALO_CFG_KEY);
      if (saved) return { ...getDefaultZaloConfig(), ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return getDefaultZaloConfig();
  });

  const [state, setState] = useState<ZaloReportState>({
    lastAutoSentDate: null,
    lastAttemptDate: null,
    failedAttemptsToday: 0,
    history: [],
  });
  const [gatewayHealth, setGatewayHealth] = useState<ZaloGatewayHealth | null>(null);
  const [authMeta, setAuthMeta] = useState<ZaloGatewayAuthMeta>({
    hasToken: false,
    tokenHint: '',
    source: 'none',
    authHeader: 'X-Internal-Token',
  });
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [customHeaderSelected, setCustomHeaderSelected] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [groups, setGroups] = useState<ZaloGroupInfo[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [groupSearch, setGroupSearch] = useState('');
  const [previewMode, setPreviewMode] = useState<'daily' | 'evening_live' | 'monthly_wrap'>('daily');
  const [serverEveningPreview, setServerEveningPreview] = useState<{
    reportType: 'daily' | 'monthly_wrap' | 'evening_live';
    datasetMonth: string;
    message: string;
    messages: string[];
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [vnClock, setVnClock] = useState('');

  const showFeedback = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  // Load config + gateway health from backend API if available
  const loadFromServer = async () => {
    try {
      const r = await fetch('/api/zalo/config');
      if (r.ok) {
        const data = await r.json();
        if (data.config) {
          setConfig(data.config);
          const hdr = String(data.config.zaloGatewayAuthHeader || 'X-Internal-Token');
          setCustomHeaderSelected(!PRESET_HEADER_VALUES.has(hdr));
        }
        if (data.authMeta) setAuthMeta(data.authMeta);
        if (data.state) setState(data.state);
        if (data.vnTime) {
          setVnClock(`${data.vnTime.displayDate} ${data.vnTime.fullTimeStr}`);
        }
      }
    } catch {
      // offline/dev-only mode
    }
  };

  const checkGateway = async (override?: { url?: string; authHeader?: string; token?: string }) => {
    setCheckingHealth(true);
    try {
      const targetUrl = override?.url ?? config.zaloGatewayUrl;
      const targetHeader = override?.authHeader ?? config.zaloGatewayAuthHeader ?? 'X-Internal-Token';
      const targetToken = override?.token !== undefined ? override.token : tokenInput.trim();
      const r = await fetch('/api/zalo/gateway-health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: targetUrl,
          authHeader: targetHeader,
          token: targetToken || undefined,
        }),
      });
      if (r.ok) {
        setGatewayHealth(await r.json());
      } else {
        setGatewayHealth({
          reachable: false,
          ok: false,
          has_active_bot: false,
          default_bot_name: '',
          error: 'Backend API chưa chạy (hãy chạy npm start hoặc triển khai lên VPS).',
        });
      }
    } catch {
      setGatewayHealth({
        reachable: false,
        ok: false,
        has_active_bot: false,
        default_bot_name: '',
        error: 'Chưa kết nối được Backend Server của KPI Studio.',
      });
    } finally {
      setCheckingHealth(false);
    }
  };

  const loadGroups = async (refresh = false) => {
    setLoadingGroups(true);
    try {
      const r = await fetch(
        `/api/zalo/groups?url=${encodeURIComponent(config.zaloGatewayUrl)}&companyId=${encodeURIComponent(config.companyId)}&refresh=${refresh ? '1' : '0'}`
      );
      if (r.ok) {
        const data = await r.json();
        if (Array.isArray(data.groups)) {
          setGroups(data.groups);
          if (data.groups.length === 0) {
            showFeedback(false, data.msg || 'Chưa tải được nhóm nào từ Zalo Gateway.');
          } else {
            showFeedback(true, `Đã tải ${data.groups.length} nhóm Zalo từ Gateway (Port 5055).`);
          }
        }
      } else {
        showFeedback(false, 'Không gọi được API lấy nhóm Zalo.');
      }
    } catch {
      showFeedback(false, 'Chưa kết nối được Zalo Gateway (sẽ hoạt động ngay khi chạy chung trên VPS với Port 5055).');
    } finally {
      setLoadingGroups(false);
    }
  };

  useEffect(() => {
    if (serverConnected) {
      loadFromServer().then(() => checkGateway());
    }
    const timer = setInterval(() => {
      const nowStr = new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date());
      setVnClock(nowStr);
    }, 1000);
    return () => clearInterval(timer);
  }, [serverConnected]);

  const saveZaloConfigPayload = async (
    nextCfg: ZaloReportConfig,
    customToast?: string,
    options?: { newToken?: string; clearGatewayToken?: boolean; recheckGateway?: boolean }
  ) => {
    setSaving(true);
    try {
      const localSafeCfg: ZaloReportConfig = { ...nextCfg, zaloGatewayToken: '' };
      localStorage.setItem(LOCAL_ZALO_CFG_KEY, JSON.stringify(localSafeCfg));
      const payloadCfg: ZaloReportConfig = {
        ...localSafeCfg,
        ...(options?.newToken?.trim() ? { zaloGatewayToken: options.newToken.trim() } : {}),
      };
      const r = await fetch('/api/zalo/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: payloadCfg,
          clearGatewayToken: Boolean(options?.clearGatewayToken),
        }),
      });
      if (r.ok) {
        const data = await r.json();
        if (data.config) setConfig(data.config);
        if (data.authMeta) setAuthMeta(data.authMeta);
        if (options?.newToken?.trim() || options?.clearGatewayToken) {
          setTokenInput('');
        }
        showFeedback(
          true,
          customToast ||
            `Đã lưu cấu hình lịch gửi ${nextCfg.scheduleTime} (UTC+7) lên Server VPS thành công!`
        );
        if (options?.recheckGateway) {
          await checkGateway({
            url: nextCfg.zaloGatewayUrl,
            authHeader: nextCfg.zaloGatewayAuthHeader,
            token: '',
          });
        }
      } else {
        showFeedback(true, 'Đã lưu cấu hình cục bộ (trình duyệt).');
      }
    } catch {
      showFeedback(true, 'Đã lưu cấu hình cục bộ (sẽ đồng bộ server khi chạy trên VPS).');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfig = async () => {
    await saveZaloConfigPayload(config, undefined, {
      newToken: tokenInput.trim(),
      recheckGateway: Boolean(tokenInput.trim()),
    });
  };

  const handleSaveGatewayAuthAndCheck = async () => {
    await saveZaloConfigPayload(
      config,
      tokenInput.trim()
        ? '✅ Đã lưu Mã xác thực Zalo Gateway lên VPS và đang kiểm tra kết nối...'
        : '✅ Đã lưu cài đặt kết nối Zalo Gateway lên VPS và đang kiểm tra lại...',
      {
        newToken: tokenInput.trim(),
        recheckGateway: true,
      }
    );
  };

  const handleClearGatewayToken = async () => {
    await saveZaloConfigPayload(
      config,
      'Đã xóa Mã xác thực Zalo Gateway lưu trong cấu hình VPS.',
      {
        clearGatewayToken: true,
        recheckGateway: true,
      }
    );
  };

  const handleSendTestNow = async () => {
    if (!config.targetGroupId.trim()) {
      showFeedback(false, 'Vui lòng chọn hoặc nhập Group ID / Tên nhóm Zalo nhận báo cáo trước.');
      return;
    }
    setSending(true);
    try {
      // Save config first so VPS state (including any newly entered gateway token) is up-to-date
      const payloadCfg: ZaloReportConfig = {
        ...config,
        ...(tokenInput.trim() ? { zaloGatewayToken: tokenInput.trim() } : {}),
      };
      const saveResp = await fetch('/api/zalo/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: payloadCfg }),
      }).catch(() => null);
      if (saveResp && saveResp.ok) {
        const savedData = await saveResp.json().catch(() => null);
        if (savedData?.authMeta) setAuthMeta(savedData.authMeta);
        if (tokenInput.trim()) setTokenInput('');
      }

      const r = await fetch('/api/zalo/send-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: payloadCfg,
          reportType: previewMode,
        }),
      });
      const data = await r.json();
      if (data.state) setState(data.state);
      if (data.ok) {
        showFeedback(true, `🎉 ${data.log?.statusMessage || 'Đã gửi báo cáo vào nhóm Zalo thành công!'}`);
      } else {
        showFeedback(false, data.log?.statusMessage || 'Gửi thất bại. Kiểm tra Zalo Gateway trên Port 5055.');
      }
    } catch {
      showFeedback(false, 'Không gọi được API gửi Zalo (hãy chắc chắn server KPI Studio đang chạy).');
    } finally {
      setSending(false);
    }
  };

  // Fetch live server-side reconciled preview for 19:00 Evening LIVE Reminder (includes Port 8080 realtime overlay!)
  useEffect(() => {
    if (!serverConnected || previewMode !== 'evening_live') {
      setServerEveningPreview(null);
      return;
    }
    let cancelled = false;
    fetch('/api/zalo/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config: {
          ...config,
          zaloGatewayToken: '',
          reportMonth: config.reportMonth === 'auto' ? activeMonth : config.reportMonth,
        },
        reportType: 'evening_live',
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d && d.ok && Array.isArray(d.messages)) {
          setServerEveningPreview({
            reportType: d.reportType,
            datasetMonth: d.datasetMonth,
            message: d.message,
            messages: d.messages,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [serverConnected, previewMode, activeMonth, config.eveningLiveReminderTime, config.reportMonth]);

  const previewReport = useMemo(() => {
    if (previewMode === 'evening_live' && serverEveningPreview) {
      return serverEveningPreview;
    }
    const effectiveCfg: ZaloReportConfig = {
      ...config,
      reportMonth: config.reportMonth === 'auto' ? activeMonth : config.reportMonth,
    };
    return buildZaloReportMessage(datasets, effectiveCfg, { forceReportType: previewMode });
  }, [datasets, config, activeMonth, previewMode, serverEveningPreview]);

  const filteredGroups = useMemo(() => {
    const q = groupSearch.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) => g.name.toLowerCase().includes(q) || String(g.id).includes(q)
    );
  }, [groups, groupSearch]);

  const handleCopyPreview = () => {
    navigator.clipboard.writeText(previewReport.message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Isolation & Safety Guarantee Banner */}
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div className="font-bold text-emerald-200">
              Cơ chế dùng chung Zalo Gateway an toàn tuyệt đối (100% không ảnh hưởng dự án TikTok Idol Manager)
            </div>
            <p className="text-slate-300 leading-relaxed">
              App chỉ gọi HTTP REST API tới <code className="text-cyan-300">zalo-gateway</code> hiện có (cổng <code className="text-cyan-300">5055</code>) với cờ{' '}
              <code className="text-amber-300">strict_group: true</code> để gửi tin vào đúng 1 nhóm anh chọn.{' '}
              <strong>Không mở phiên Zalo thứ 2</strong> (không gây văng WebSocket), <strong>không sửa file cấu hình</strong>, không chạm vào cổng <code>8080</code> hay <code>tiktok-tracker</code>.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 border border-slate-700 px-3 py-1 font-mono text-cyan-300">
            <Clock className="h-3.5 w-3.5" />
            VN: {vnClock || 'Đang đồng bộ...'}
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Automated Backstage Ingestion (07:45 Chrome Profile + 1-Click Bookmarklet) */}
      <BackstageSyncCard
        serverConnected={serverConnected}
        onDatasetsSynced={onDatasetsSynced}
      />

      {/* Realtime Idol Live Overlay & Event Alerts (Read-Only from TikTok Idol Web Port 8080) */}
      <RealtimeIdolCard serverConnected={serverConnected} />

      {/* Automated Management Coach & Bonus Optimizer (Features ①②③④) */}
      <ManagementCoachPanel serverConnected={serverConnected} />

      {/* Revenue Accelerator: Idol X-Ray, Live Struggle Rescue, Smart PK Pairing & USD-Free Leaderboard */}
      <RevenueAcceleratorPanel
        activeDataset={datasets.find((d) => d.month === activeMonth) ?? datasets[datasets.length - 1] ?? null}
        serverConnected={serverConnected}
      />

      {/* Automated Notifications & Violation Center Watchdog */}
      <WatchdogPanel serverConnected={serverConnected} />

      {/* Automated 2-Stage Creator Recruitment & Standard Inviter */}
      <RecruiterPanel serverConnected={serverConnected} />

      {/* Main 2-column layout: Settings Left, Live Preview Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Configuration */}
        <div className="space-y-5 lg:col-span-6">
          {/* Gateway Connection Card */}
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                {gatewayHealth?.ok && gatewayHealth?.has_active_bot ? (
                  <Wifi className="h-4 w-4 text-emerald-400" />
                ) : (
                  <WifiOff className="h-4 w-4 text-amber-400" />
                )}
                Kết nối Zalo Gateway dùng chung (Port 5055)
              </h3>
              <button
                onClick={() => checkGateway()}
                disabled={checkingHealth}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
                Kiểm tra
              </button>
            </div>

            {gatewayHealth ? (
              gatewayHealth.ok && gatewayHealth.has_active_bot ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  ✅ Đã kết nối Zalo Gateway! Bot đang hoạt động:{' '}
                  <strong>{gatewayHealth.default_bot_name || 'Bot Server'}</strong>
                  {gatewayHealth.sessions && gatewayHealth.sessions.length > 0 && (
                    <div className="mt-1 text-[11px] text-emerald-300/80">
                      Phiên khả dụng: {gatewayHealth.sessions.map((s) => s.company_id).join(', ')}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                  ⚠️ {gatewayHealth.error || 'Zalo Gateway phản hồi nhưng chưa có Bot đăng nhập.'}
                  <div className="mt-1 text-[11px] text-slate-300">
                    Khi đẩy app lên VPS (nơi <code>zalo-gateway.service</code> đang chạy ở cổng 5055), kết nối này sẽ tự động xanh ngay.
                  </div>
                </div>
              )
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-xs text-slate-400">
                Nhấn "Kiểm tra" để kiểm tra kết nối tới <code>{config.zaloGatewayUrl}</code>.
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">URL Zalo Gateway (trên VPS)</span>
                <input
                  type="text"
                  value={config.zaloGatewayUrl}
                  onChange={(e) => setConfig({ ...config, zaloGatewayUrl: e.target.value })}
                  placeholder="http://127.0.0.1:5055"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Company ID trên Zalo Gateway</span>
                <input
                  type="text"
                  value={config.companyId}
                  onChange={(e) => setConfig({ ...config, companyId: e.target.value })}
                  placeholder="comp_default"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
                />
              </label>
            </div>

            {/* Internal Auth Header + Token (Sanctioned config for Port 5055 HTTP 401) */}
            <div
              className={`rounded-xl border p-3.5 space-y-3 text-xs ${
                gatewayHealth?.error?.includes('401')
                  ? 'border-amber-500/50 bg-amber-950/25'
                  : 'border-slate-800 bg-slate-950/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                  Xác thực nội bộ Zalo Gateway (Internal Token)
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    authMeta.hasToken
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {authMeta.hasToken
                    ? `Đã cấu hình (${authMeta.source === 'env' ? 'ENV' : 'VPS'}: ${authMeta.tokenHint})`
                    : 'Chưa cấu hình token'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-slate-400">Kiểu Header xác thực</span>
                  <select
                    value={
                      customHeaderSelected
                        ? '__custom__'
                        : PRESET_HEADER_VALUES.has(config.zaloGatewayAuthHeader || 'X-Internal-Token')
                        ? config.zaloGatewayAuthHeader || 'X-Internal-Token'
                        : '__custom__'
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        setCustomHeaderSelected(true);
                      } else {
                        setCustomHeaderSelected(false);
                        setConfig({ ...config, zaloGatewayAuthHeader: val });
                      }
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  >
                    {GATEWAY_AUTH_HEADER_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                    <option value="__custom__">Tên Header tùy chỉnh...</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-slate-400">
                    Mã xác thực (Token){authMeta.hasToken ? ' — để trống để giữ mã cũ' : ''}
                  </span>
                  <div className="relative flex items-center">
                    <input
                      type={showToken ? 'text' : 'password'}
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      autoComplete="new-password"
                      placeholder={
                        authMeta.hasToken
                          ? `Đang dùng ${authMeta.tokenHint} (nhập mã mới nếu muốn đổi)`
                          : 'Dán Internal Token từ file .env cổng 5055...'
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 pl-3 pr-9 py-2 font-mono text-white placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      title={showToken ? 'Ẩn mã' : 'Hiện mã'}
                      className="absolute right-2.5 text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </label>
              </div>

              {(customHeaderSelected ||
                !PRESET_HEADER_VALUES.has(config.zaloGatewayAuthHeader || 'X-Internal-Token')) && (
                <label className="block space-y-1">
                  <span className="text-slate-400">Tên HTTP Header tùy chỉnh (chỉ gồm chữ, số, dấu -)</span>
                  <input
                    type="text"
                    value={config.zaloGatewayAuthHeader || ''}
                    onChange={(e) => setConfig({ ...config, zaloGatewayAuthHeader: e.target.value })}
                    placeholder="Ví dụ: X-Zalo-Secret hoặc X-Internal-Auth"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-white"
                  />
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-400">
                  Mã chỉ lưu cục bộ trong <code>data/zalo_report_config.json</code> trên VPS (không lưu trình duyệt, không đẩy lên GitHub).
                </span>
                <div className="flex items-center gap-2">
                  {authMeta.hasToken && authMeta.source === 'config' && (
                    <button
                      type="button"
                      onClick={handleClearGatewayToken}
                      disabled={saving}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      Xóa mã
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveGatewayAuthAndCheck}
                    disabled={saving || checkingHealth}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 px-3 py-1.5 text-[11px] font-bold text-amber-200 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Lưu xác thực & Kiểm tra
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Schedule & Target Group Card */}
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Bell className="h-4 w-4 text-rose-400" />
                Lịch Báo Cáo Tự Động & Chọn Nhóm Zalo
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => {
                    const nextCfg = { ...config, enabled: e.target.checked };
                    setConfig(nextCfg);
                    void saveZaloConfigPayload(
                      nextCfg,
                      e.target.checked
                        ? `✅ Đã BẬT & lưu lịch tự gửi Zalo lúc ${nextCfg.scheduleTime} (UTC+7) trên Server VPS!`
                        : 'Đã TẮT lịch tự gửi Zalo tự động trên Server VPS.'
                    );
                  }}
                  className="h-4 w-4 accent-rose-500"
                />
                <span className={config.enabled ? 'text-emerald-300' : 'text-amber-300'}>
                  {config.enabled ? 'ĐANG BẬT TỰ ĐỘNG' : 'Đang tắt (Bấm để bật)'}
                </span>
              </label>
            </div>

            {!config.enabled && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                ⚠️ <strong>Lịch tự gửi Zalo lúc {config.scheduleTime} đang TẮT!</strong> Gạt công tắc góc trên bên phải sang{' '}
                <strong className="text-emerald-300">ĐANG BẬT TỰ ĐỘNG</strong> để sáng mai bot tự gửi 3 tin vào nhóm Zalo.
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Giờ gửi hàng ngày (Giờ VN UTC+7)</span>
                <input
                  type="time"
                  value={config.scheduleTime}
                  onChange={(e) => setConfig({ ...config, scheduleTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Tháng dữ liệu báo cáo</span>
                <select
                  value={config.reportMonth}
                  onChange={(e) => setConfig({ ...config, reportMonth: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                >
                  <option value="auto">Tự động chọn tháng hiện hành</option>
                  {datasets.map((d) => (
                    <option key={d.month} value={d.month}>
                      Cố định: {d.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Target Group Picker */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Nhóm Zalo nhận báo cáo KPI (bắt buộc — strict_group)
                </span>
                <button
                  onClick={() => loadGroups(true)}
                  disabled={loadingGroups}
                  className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/15 border border-cyan-500/40 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingGroups ? 'animate-spin' : ''}`} />
                  Tải danh sách nhóm từ Zalo
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                <input
                  type="text"
                  value={config.targetGroupId}
                  onChange={(e) => setConfig({ ...config, targetGroupId: e.target.value })}
                  placeholder="Nhập Group ID số hoặc Tên nhóm Zalo..."
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white focus:border-rose-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={config.targetGroupName}
                  onChange={(e) => setConfig({ ...config, targetGroupName: e.target.value })}
                  placeholder="Tên hiển thị của nhóm (tùy chọn)"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-200 focus:border-slate-500 focus:outline-none"
                />
              </div>

              {groups.length > 0 && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 space-y-2">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-2" />
                    <input
                      type="text"
                      value={groupSearch}
                      onChange={(e) => setGroupSearch(e.target.value)}
                      placeholder={`Tìm trong ${groups.length} nhóm Zalo...`}
                      className="w-full rounded-lg border border-slate-800 bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-800/70">
                    {filteredGroups.slice(0, 50).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          setConfig({
                            ...config,
                            enabled: true,
                            targetGroupId: String(g.id),
                            targetGroupName: g.name,
                          })
                        }
                        className={`w-full text-left px-2.5 py-1.5 text-xs flex items-center justify-between hover:bg-slate-800/80 transition cursor-pointer ${
                          config.targetGroupId === String(g.id)
                            ? 'bg-rose-500/15 text-rose-200 font-semibold'
                            : 'text-slate-300'
                        }`}
                      >
                        <span className="truncate pr-2">{g.name}</span>
                        <span className="font-mono text-[10px] text-slate-500 shrink-0">{g.id}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Evening LIVE Reminder (19:00) */}
            <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/25 p-3.5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 font-semibold text-indigo-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.eveningLiveReminderEnabled !== false}
                    onChange={(e) => {
                      const nextCfg = {
                        ...config,
                        eveningLiveReminderEnabled: e.target.checked,
                      };
                      setConfig(nextCfg);
                      void saveZaloConfigPayload(
                        nextCfg,
                        e.target.checked
                          ? `✅ Đã BẬT lịch tự nhắc Idol lên LIVE buổi tối lúc ${nextCfg.eveningLiveReminderTime || '19:00'} (UTC+7)!`
                          : 'Đã TẮT lịch nhắc Idol lên LIVE buổi tối.'
                      );
                    }}
                    className="h-4 w-4 accent-indigo-500"
                  />
                  <span>📺 Tự nhắc Idol cần lên LIVE buổi tối (không kèm số tiền $)</span>
                </label>
                <input
                  type="time"
                  value={config.eveningLiveReminderTime || '19:00'}
                  onChange={(e) =>
                    setConfig({ ...config, eveningLiveReminderTime: e.target.value })
                  }
                  className="rounded-lg border border-indigo-500/40 bg-slate-900 px-2.5 py-1 font-mono text-xs text-white"
                />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Trước khung giờ vàng PK (20h–23h30), bot tự gửi danh sách Idol cần lên sóng PK, Idol cần cày thêm giờ LIVE lên cấp Năng động & nhóm Ngôi sao cần duy trì ngày. 5 ngày cuối tháng tự kéo lại Backstage lúc <code>18:50</code> trước khi báo!
              </p>
            </div>

            {/* Content Toggles */}
            <div className="space-y-2 pt-2 border-t border-slate-800 text-xs">
              <div className="font-semibold text-slate-200">Nội dung đưa vào bản tin 08:00:</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  { key: 'includeHealth', label: '1. Nhịp tim Đại lý & Đòn bẩy Quỹ 3' },
                  { key: 'includeAlerts', label: '2. Đèn đỏ & Cảnh báo mất thưởng' },
                  { key: 'includeOpportunities', label: '3. Cận ngưỡng vàng theo ROI' },
                  { key: 'includeTopYesterday', label: '4. Top 3 điểm sáng ngày gần nhất' },
                  { key: 'includeActionChecklist', label: '5. Danh sách đầu việc hôm nay' },
                  { key: 'autoMonthlyWrapOnDay1', label: 'Tự động gửi Tổng kết tháng vào Mùng 1' },
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(config[item.key as keyof ZaloReportConfig])}
                      onChange={(e) =>
                        setConfig({ ...config, [item.key]: e.target.checked })
                      }
                      className="accent-rose-500"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
              <label className="block space-y-1 pt-2">
                <span className="text-slate-400">Link Web Dashboard đính kèm cuối tin (tùy chọn)</span>
                <input
                  type="text"
                  value={config.dashboardUrl}
                  onChange={(e) => setConfig({ ...config, dashboardUrl: e.target.value })}
                  placeholder="http://103.90.226.99:5178"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-white"
                />
              </label>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                onClick={handleSaveConfig}
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-rose-500/20 transition cursor-pointer disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Đang lưu...' : 'Lưu cấu hình lịch 08:00'}
              </button>
              <button
                onClick={handleSendTestNow}
                disabled={sending}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 hover:bg-emerald-500/30 px-4 py-2.5 text-xs font-bold text-emerald-200 transition cursor-pointer disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {sending ? 'Đang gửi...' : 'Gửi thử ngay vào Zalo'}
              </button>
            </div>

            {(state.lastAutoSentDate || state.lastEveningReminderDate) && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                {state.lastAutoSentDate && (
                  <span>
                    Báo cáo sáng gần nhất: <strong className="text-emerald-300">{state.lastAutoSentDate}</strong>
                  </span>
                )}
                {state.lastEveningReminderDate && (
                  <span>
                    Nhắc LIVE tối gần nhất: <strong className="text-indigo-300">{state.lastEveningReminderDate}</strong>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Preview + Delivery History */}
        <div className="space-y-5 lg:col-span-6">
          <div className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Xem Trước Tin Nhắn Zalo</h3>
                <p className="text-[11px] text-slate-400">
                  Tự động tạo theo dữ liệu mới nhất — không bắt đầu bằng dấu <code>#</code> (tránh kích hoạt lệnh Bot)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setPreviewMode('daily')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    previewMode === 'daily'
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  Sáng 08:00
                </button>
                <button
                  onClick={() => setPreviewMode('evening_live')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    previewMode === 'evening_live'
                      ? 'bg-indigo-500 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  📺 Nhắc LIVE {config.eveningLiveReminderTime || '19:00'}
                </button>
                <button
                  onClick={() => setPreviewMode('monthly_wrap')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    previewMode === 'monthly_wrap'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  Mùng 1
                </button>
                <button
                  onClick={handleCopyPreview}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Đã copy' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="space-y-3 max-h-[470px] overflow-y-auto pr-1">
              {previewReport.messages.map((msgText, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-800 bg-[#0b1220] p-4 space-y-2"
                >
                  {previewReport.messages.length > 1 && (
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-cyan-300 border-b border-slate-800 pb-1.5">
                      <span>
                        {idx === 0
                          ? `Tin nhắn 1/${previewReport.messages.length} — Phân tích 3 Quỹ KPI & Nhắc Idol`
                          : idx === 1
                          ? `Tin nhắn 2/${previewReport.messages.length} — Lộ trình chốt thưởng $1.1K`
                          : `Tin nhắn 3/${previewReport.messages.length} — Checklist việc nhân viên làm ngay`}
                      </span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(msgText);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1800);
                        }}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        Copy tin {idx + 1}
                      </button>
                    </div>
                  )}
                  <div className="font-sans text-xs text-slate-100 whitespace-pre-wrap leading-relaxed">
                    {msgText}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Delivery Log History */}
          <div className="glass-panel rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-3">
              Lịch Sử Gửi Báo Cáo Zalo ({state.history.length})
            </h3>
            {state.history.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">
                Chưa có lịch sử gửi nào. Bấm "Gửi thử ngay vào Zalo" sau khi chọn nhóm trên VPS để kiểm tra.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {state.history.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        {h.ok ? '✅' : '❌'} {h.targetGroupName || h.targetGroupId}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{h.sentAtVn}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      [
                      {h.trigger === 'auto_schedule'
                        ? h.reportType === 'evening_live'
                          ? 'Tự động Nhắc LIVE 19:00'
                          : h.reportType === 'monthly_wrap'
                          ? 'Tự động Mùng 1'
                          : 'Tự động 08:00'
                        : h.reportType === 'evening_live'
                        ? 'Gửi thủ công Nhắc LIVE'
                        : 'Gửi thủ công'}
                      ] {h.statusMessage}
                    </div>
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
