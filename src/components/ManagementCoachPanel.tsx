import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  Flag,
  Lock,
  MessageSquareHeart,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Target,
  XCircle,
} from 'lucide-react';
import { formatDiamonds, formatUsd } from '../engine/kpiEngine';
import {
  getDefaultManagementCoachConfig,
  getInitialManagementCoachState,
  type PillarAbsentItem,
} from '../engine/managementCoach';
import type {
  KeepVsBounceRecommendation,
  ManagementCoachConfig,
  ManagementCoachState,
  MappedIdolPrivateGroup,
} from '../types/kpi';

interface Props {
  serverConnected: boolean;
}

interface CoachStrategyPayload {
  keepVsBounce: KeepVsBounceRecommendation[];
  absentPillars: PillarAbsentItem[];
  mappedIdols: MappedIdolPrivateGroup[];
  sprintPreview: string;
  reconciliationLine: string | null;
}

export const ManagementCoachPanel: React.FC<Props> = ({ serverConnected }) => {
  const [config, setConfig] = useState<ManagementCoachConfig>(getDefaultManagementCoachConfig());
  const [state, setState] = useState<ManagementCoachState>(getInitialManagementCoachState());
  const [strategy, setStrategy] = useState<CoachStrategyPayload>({
    keepVsBounce: [],
    absentPillars: [],
    mappedIdols: [],
    sprintPreview: '',
    reconciliationLine: null,
  });
  const [overrideDrafts, setOverrideDrafts] = useState<Record<string, { groupId: string; groupName: string }>>({});
  const [showSprintPreview, setShowSprintPreview] = useState(false);
  const [expandedIdolMsg, setExpandedIdolMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendingSprint, setSendingSprint] = useState(false);
  const [sendingIdol, setSendingIdol] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const flashNotice = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 6000);
  };

  const loadCoach = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/coach/status');
      if (r.ok) {
        const d = await r.json();
        if (d.config) setConfig(d.config);
        if (d.state) setState(d.state);
        if (d.strategy) setStrategy(d.strategy);
      }
    } catch {
      // ignore offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!serverConnected) return;
    void loadCoach();
  }, [serverConnected]);

  const persistConfig = async (nextCfg: ManagementCoachConfig, toast?: string) => {
    setSaving(true);
    try {
      const r = await fetch('/api/coach/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: nextCfg }),
      });
      const d = await r.json();
      if (r.ok && d.config) {
        setConfig(d.config);
        flashNotice(true, toast || '✅ Đã lưu cấu hình Trợ Lý Quản Lý & Tối Ưu Thưởng lên VPS!');
        await loadCoach();
      } else {
        flashNotice(false, d.msg || 'Không lưu được cấu hình Trợ Lý Quản Lý.');
      }
    } catch {
      flashNotice(false, 'Không kết nối được server KPI Studio.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleIdolOptIn = (creatorId: string, checked: boolean) => {
    const cur = new Set(config.enabledIdolIds);
    if (checked) cur.add(creatorId);
    else cur.delete(creatorId);
    const nextCfg: ManagementCoachConfig = { ...config, enabledIdolIds: Array.from(cur) };
    setConfig(nextCfg);
    void persistConfig(
      nextCfg,
      checked
        ? `✅ Đã bật nhận nhắc nhóm riêng cho @${creatorId}`
        : `Đã tắt nhắc nhóm riêng cho @${creatorId}`
    );
  };

  const handleSaveIdolOverride = (creatorId: string) => {
    const draft = overrideDrafts[creatorId];
    if (!draft) return;
    const nextOverrides = { ...(config.idolGroupOverrides || {}) };
    if (draft.groupId.trim()) {
      nextOverrides[creatorId] = {
        groupId: draft.groupId.trim(),
        groupName: draft.groupName.trim() || `Nhóm riêng @${creatorId}`,
      };
    } else {
      delete nextOverrides[creatorId];
    }
    const nextCfg: ManagementCoachConfig = { ...config, idolGroupOverrides: nextOverrides };
    setConfig(nextCfg);
    void persistConfig(nextCfg, `✅ Đã cập nhật Group ID riêng cho @${creatorId}`);
  };

  const handleSendSprintNow = async () => {
    setSendingSprint(true);
    try {
      const r = await fetch('/api/coach/send-sprint-now', { method: 'POST' });
      const d = await r.json();
      if (d.state) setState(d.state);
      flashNotice(Boolean(d.ok), d.msg || 'Đã gửi bản tin Chiến lược & Đếm ngược Quỹ 3 vào nhóm Quản lý!');
    } catch {
      flashNotice(false, 'Không gọi được API gửi bản tin Chiến lược.');
    } finally {
      setSendingSprint(false);
    }
  };

  const handleSendIdolTest = async (creatorId: string) => {
    setSendingIdol(creatorId);
    try {
      const r = await fetch('/api/coach/send-idol-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creatorId }),
      });
      const d = await r.json();
      if (d.state) setState(d.state);
      flashNotice(Boolean(d.ok), d.msg || `Đã gửi tin nhắn thử vào nhóm riêng @${creatorId}!`);
    } catch {
      flashNotice(false, 'Không gọi được API gửi thử nhóm riêng Idol.');
    } finally {
      setSendingIdol(null);
    }
  };

  const safeMappedCount = strategy.mappedIdols.filter((m) => m.isSafePrivateGroup).length;
  const optedInCount = strategy.mappedIdols.filter((m) => m.optedIn).length;

  return (
    <div className="glass-panel rounded-2xl p-5 space-y-5 border border-violet-500/30">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Target className="h-4 w-4 text-violet-400" />
            Trợ Lý Quản Lý Idol &amp; Tối Ưu Thưởng TikTok (①②③④)
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            ① Báo trụ cột nghỉ ≥ 2 ngày · ② Chiến thuật <strong className="text-violet-300">Kéo giữ bậc hay Buông làm bàn đạp 4%</strong> · ③ Nhắc nhóm Zalo riêng từng Idol (không lộ tiền $) · ④ Đếm ngược Quỹ 3 trong 7 ngày cuối tháng.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadCoach()}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Cập nhật phân tích
        </button>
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

      {/* PART A: Strategy Keep-vs-Bounce (②) + Pillar Absent (①) + Final Sprint Countdown (④) -> Management Group */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-violet-200 flex items-center gap-1.5">
            <Flag className="h-3.5 w-3.5 text-violet-400" />
            Lớp 1 — Chiến thuật Quản lý &amp; Tối đa hóa Thưởng (gửi về nhóm Quản lý)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSprintPreview((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              {showSprintPreview ? 'Ẩn bản xem trước' : 'Xem bản tin Chiến lược'}
            </button>
            <button
              type="button"
              onClick={handleSendSprintNow}
              disabled={sendingSprint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500 hover:bg-violet-600 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
            >
              <Send className="h-3 w-3" />
              {sendingSprint ? 'Đang gửi...' : 'Gửi Chiến lược & Đếm ngược Quỹ 3 ngay'}
            </button>
          </div>
        </div>

        {/* Management Group Toggles */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 text-xs">
          <label className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.alertPillarAbsentEnabled}
              onChange={(e) => {
                const next = { ...config, alertPillarAbsentEnabled: e.target.checked };
                setConfig(next);
                void persistConfig(next);
              }}
              className="mt-0.5 accent-amber-400"
            />
            <span className="text-slate-300">
              <strong className="text-amber-300">① Cảnh báo rớt nhịp:</strong> Báo nhóm quản lý khi Idol trụ cột nghỉ ≥{' '}
              <code>{config.pillarAbsentDaysThreshold}</code> ngày liên tiếp (cách nhau 2 ngày/lần).
            </span>
          </label>

          <label className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.sprintCountdownEnabled}
              onChange={(e) => {
                const next = { ...config, sprintCountdownEnabled: e.target.checked };
                setConfig(next);
                void persistConfig(next);
              }}
              className="mt-0.5 accent-violet-400"
            />
            <span className="text-slate-300">
              <strong className="text-violet-300">④ Đếm ngược Quỹ 3 ({config.sprintStartDayFromEnd} ngày cuối tháng):</strong>{' '}
              Tự gửi lúc <code>{config.sprintCountdownTimes.join(' & ')}</code> + chèn phân tích Kéo/Buông vào bản tin 08:00 từ ngày 22.
            </span>
          </label>
        </div>

        {/* Live Absent Pillars Alert Strip */}
        {strategy.absentPillars.length > 0 && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-3 space-y-1.5 text-xs">
            <div className="font-bold text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              Idol trụ cột đang nghỉ ≥ {config.pillarAbsentDaysThreshold} ngày ({strategy.absentPillars.length}):
            </div>
            <div className="space-y-1">
              {strategy.absentPillars.map((p) => (
                <div key={p.creatorId} className="text-[11px] text-amber-100">
                  • <strong>@{p.creatorId}</strong> — nghỉ <strong>{p.absentDays} ngày</strong> ({p.stakeNote})
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live Keep-vs-Bounce Strategy Cards (②) */}
        {strategy.keepVsBounce.length > 0 ? (
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-slate-300">
              ⚖️ Phân tích trực tiếp nhóm đang tụt bậc tháng này (Kéo giữ 2.5% + Domino Quỹ 3 hay Buông bàn đạp 4% tháng sau):
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {strategy.keepVsBounce.map((item) => (
                <div
                  key={item.creatorId}
                  className={`rounded-xl border p-3 space-y-1.5 text-xs ${
                    item.verdict === 'PULL_HARD'
                      ? 'border-emerald-500/35 bg-emerald-950/20'
                      : item.verdict === 'SELECTIVE'
                      ? 'border-amber-500/35 bg-amber-950/20'
                      : 'border-indigo-500/35 bg-indigo-950/25'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-bold text-white font-mono">
                      @{item.creatorId}{' '}
                      <span className="text-slate-400 font-normal">
                        (B{item.prevMonthTier} → đang B{item.currentTier})
                      </span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.verdict === 'PULL_HARD'
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : item.verdict === 'SELECTIVE'
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-indigo-500/25 text-indigo-200'
                      }`}
                    >
                      {item.verdictLabel}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>
                      Thiếu: <strong className="text-white">{formatDiamonds(item.gapDiamonds)} KC</strong> (~{formatDiamonds(item.dailyNeededDiamonds)}/ngày)
                    </span>
                    <span>
                      Giá trị cứu: <strong className="text-emerald-300">{formatUsd(item.totalRescueValueUsd)}</strong>
                      {item.dominoCard3GainUsd > 0 ? ` (gồm +${formatUsd(item.dominoCard3GainUsd)} Quỹ 3)` : ''}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{item.rationale}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/15 px-3 py-2 text-xs text-emerald-200">
            ✅ Hiện chưa có Idol trụ cột B2+ nào bị tụt bậc trong tháng này.
          </div>
        )}

        {showSprintPreview && strategy.sprintPreview && (
          <pre className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 text-[11px] text-slate-200 whitespace-pre-wrap font-sans leading-relaxed max-h-72 overflow-y-auto">
            {strategy.sprintPreview}
          </pre>
        )}
      </div>

      {/* PART B: Direct Per-Idol Private Zalo Group Coaching (③ — Safe Opt-in!) */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-cyan-200 flex items-center gap-1.5">
              <MessageSquareHeart className="h-3.5 w-3.5 text-cyan-400" />
              Lớp 2 — Nhắc thẳng Nhóm Zalo Riêng từng Idol (③ · Tuyệt đối không lộ tiền $)
            </div>
            <div className="text-[11px] text-slate-400">
              Tự đọc nhóm riêng từ Port 8080 · <strong>Khóa cứng không bao giờ gửi vào nhóm quản lý chung hay nhóm nhiều Idol</strong> · Đã chọn:{' '}
              <strong className="text-cyan-300">{optedInCount}</strong> / {safeMappedCount} nhóm riêng hợp lệ.
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={config.directIdolCoachingEnabled}
              onChange={(e) => {
                const next = { ...config, directIdolCoachingEnabled: e.target.checked };
                setConfig(next);
                void persistConfig(
                  next,
                  e.target.checked
                    ? '✅ Đã BẬT tự động nhắc nhóm Zalo riêng cho các Idol anh đã tích chọn!'
                    : 'Đã TẮT tự động nhắc nhóm Zalo riêng của Idol.'
                );
              }}
              className="h-4 w-4 accent-cyan-400"
            />
            <span className={config.directIdolCoachingEnabled ? 'text-emerald-300' : 'text-amber-300'}>
              {config.directIdolCoachingEnabled ? 'ĐANG BẬT NHẮC RIÊNG' : 'Đang tắt (An toàn)'}
            </span>
          </label>
        </div>

        {/* 3 Personal Message Type Toggles */}
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3 text-xs">
          <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.personalShortLiveRescue}
              onChange={(e) => setConfig({ ...config, personalShortLiveRescue: e.target.checked })}
              className="accent-amber-400"
            />
            <span className="text-slate-300">🚨 Cứu ngày khi tắt LIVE 20–59p</span>
          </label>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.personalDailyGoalReminder}
                onChange={(e) => setConfig({ ...config, personalDailyGoalReminder: e.target.checked })}
                className="accent-cyan-400"
              />
              <span className="text-slate-300">🎯 Nhắc mục tiêu ngày</span>
            </label>
            <input
              type="time"
              value={config.personalReminderTime}
              onChange={(e) => setConfig({ ...config, personalReminderTime: e.target.value })}
              className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-[11px] text-white"
            />
          </div>
          <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.personalMilestoneCongrats}
              onChange={(e) => setConfig({ ...config, personalMilestoneCongrats: e.target.checked })}
              className="accent-emerald-400"
            />
            <span className="text-slate-300 flex items-center gap-1">
              <Award className="h-3.5 w-3.5 text-emerald-400" />
              🎉 Chúc mừng lên Cấp / Bậc
            </span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void persistConfig(config)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            Lưu quy tắc nhắc riêng
          </button>
        </div>

        {/* Per-Idol Group Mapping & Opt-In Table */}
        <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
          {strategy.mappedIdols.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-400">
              Chưa thấy Idol nào có hoạt động tháng này hoặc chưa kết nối Realtime Port 8080.
            </div>
          ) : (
            strategy.mappedIdols.slice(0, 20).map((m) => {
              const draft = overrideDrafts[m.creatorId] ?? {
                groupId: config.idolGroupOverrides?.[m.creatorId]?.groupId ?? '',
                groupName: config.idolGroupOverrides?.[m.creatorId]?.groupName ?? '',
              };
              const isExpanded = expandedIdolMsg === m.creatorId;
              return (
                <div
                  key={m.creatorId}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={m.optedIn}
                        disabled={!m.isSafePrivateGroup || saving}
                        onChange={(e) => handleToggleIdolOptIn(m.creatorId, e.target.checked)}
                        className="h-4 w-4 accent-cyan-400 disabled:opacity-30 cursor-pointer"
                        title={
                          m.isSafePrivateGroup
                            ? 'Tích để cho phép bot nhắn vào nhóm Zalo riêng của Idol này'
                            : m.unsafeReason
                        }
                      />
                      <span className="font-mono font-bold text-white">@{m.displayId}</span>
                      <span className="text-[11px] text-slate-400 truncate">{m.goalSummary}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {m.isSafePrivateGroup ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                          <ShieldCheck className="h-3 w-3" />
                          {m.groupName} ({m.groupId})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-[10px] text-amber-200">
                          <Lock className="h-3 w-3" />
                          {m.unsafeReason}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedIdolMsg(isExpanded ? null : m.creatorId)}
                        className="rounded-md bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-300 cursor-pointer"
                      >
                        {isExpanded ? 'Đóng' : 'Xem mẫu / Gán nhóm'}
                      </button>

                      {m.isSafePrivateGroup && (
                        <button
                          type="button"
                          onClick={() => void handleSendIdolTest(m.creatorId)}
                          disabled={sendingIdol === m.creatorId}
                          className="inline-flex items-center gap-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 px-2 py-1 text-[10px] font-bold text-cyan-200 cursor-pointer disabled:opacity-50"
                        >
                          <Send className="h-2.5 w-2.5" />
                          {sendingIdol === m.creatorId ? 'Đang gửi...' : 'Gửi thử'}
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-2 border-t border-slate-800 space-y-2">
                      <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2.5 text-[11px] text-slate-200 leading-relaxed">
                        <div className="text-[10px] text-cyan-300 font-semibold mb-1">
                          Mẫu tin nhắn cá nhân (không kèm tiền $):
                        </div>
                        {m.sampleMessage}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={draft.groupId}
                          onChange={(e) =>
                            setOverrideDrafts({
                              ...overrideDrafts,
                              [m.creatorId]: { ...draft, groupId: e.target.value },
                            })
                          }
                          placeholder="Nhập Group ID Zalo riêng 1-1 (nếu muốn gán thủ công)..."
                          className="flex-1 min-w-[180px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-white"
                        />
                        <input
                          type="text"
                          value={draft.groupName}
                          onChange={(e) =>
                            setOverrideDrafts({
                              ...overrideDrafts,
                              [m.creatorId]: { ...draft, groupName: e.target.value },
                            })
                          }
                          placeholder="Tên nhóm riêng (tùy chọn)"
                          className="w-44 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveIdolOverride(m.creatorId)}
                          disabled={saving}
                          className="rounded-lg bg-violet-500/25 hover:bg-violet-500/35 border border-violet-500/40 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200 cursor-pointer"
                        >
                          Lưu nhóm riêng
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Recent Coach Delivery History */}
      {state.history.length > 0 && (
        <div className="border-t border-slate-800 pt-3 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-400">
            Lịch sử gửi của Trợ Lý Quản Lý ({state.history.length}):
          </div>
          <div className="space-y-1 max-h-36 overflow-y-auto">
            {state.history.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-slate-900/80 border border-slate-800 px-3 py-1.5 text-[11px] flex items-center justify-between gap-2"
              >
                <span className={item.ok ? 'text-emerald-200 truncate' : 'text-rose-300 truncate'}>
                  {item.ok ? '✅' : '❌'} [{item.targetGroupName}] {item.summary}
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
