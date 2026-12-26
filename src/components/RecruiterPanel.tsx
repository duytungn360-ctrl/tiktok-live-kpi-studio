import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FlaskConical,
  Gift,
  MessageCircle,
  Play,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Sprout,
  UserPlus,
} from 'lucide-react';
import {
  DEFAULT_CONTACT_ZALO_PHONE,
  buildEffectiveOutreachMessage,
  buildReferralAnnouncementMessage,
  getDefaultRecruiterConfig,
  getInitialRecruiterState,
} from '../engine/recruiterEngine';
import type {
  AutoRecruiterConfig,
  AutoRecruiterState,
  NewIdolOnboardingItem,
} from '../types/kpi';

interface Props {
  serverConnected: boolean;
}

export const RecruiterPanel: React.FC<Props> = ({ serverConnected }) => {
  const [config, setConfig] = useState<AutoRecruiterConfig>(getDefaultRecruiterConfig);
  const [state, setState] = useState<AutoRecruiterState>(getInitialRecruiterState);
  const [onboardingItems, setOnboardingItems] = useState<NewIdolOnboardingItem[]>([]);
  const [scheduleInput, setScheduleInput] = useState('10:00, 14:30, 19:30');
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [scanningIm, setScanningIm] = useState(false);
  const [showReferral, setShowReferral] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const showFeedback = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
    setTimeout(() => setFeedback(null), 7000);
  };

  const fetchStatus = async () => {
    try {
      const r = await fetch('/api/recruiter/status');
      if (r.ok) {
        const d = await r.json();
        if (d.config) {
          setConfig({ ...getDefaultRecruiterConfig(), ...d.config });
          if (Array.isArray(d.config.scheduleTimes)) {
            setScheduleInput(d.config.scheduleTimes.join(', '));
          }
        }
        if (d.state) setState(d.state);
        if (Array.isArray(d.onboardingTracker)) setOnboardingItems(d.onboardingTracker);
      }
    } catch {
      // offline/local preview
    }
  };

  useEffect(() => {
    if (serverConnected) {
      void fetchStatus();
    }
  }, [serverConnected]);

  const parseScheduleTimes = (raw: string): string[] => {
    const parsed = raw
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter((s) => /^\d{2}:\d{2}$/.test(s));
    return parsed.length > 0 ? parsed : ['10:00', '14:30', '19:30'];
  };

  const saveConfigPayload = async (nextCfg: AutoRecruiterConfig, toastMsg?: string) => {
    setSaving(true);
    try {
      const r = await fetch('/api/recruiter/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: nextCfg }),
      });
      if (r.ok) {
        const d = await r.json();
        if (d.config) {
          setConfig(d.config);
          setScheduleInput((d.config.scheduleTimes || []).join(', '));
        }
        if (d.state) setState(d.state);
        showFeedback(
          true,
          toastMsg ||
            `Đã lưu cấu hình Tự động mời Idol (${nextCfg.enabled ? (nextCfg.dryRun ? 'Đang bật CHẠY THỬ' : 'Đang bật MỜI THẬT') : 'Đang tắt'}).`
        );
      } else {
        showFeedback(false, 'Không lưu được cấu hình lên Server VPS.');
      }
    } catch {
      showFeedback(false, 'Chưa kết nối được Backend Server.');
    } finally {
      setSaving(false);
    }
  };

  const handleRunNow = async (dryRunOverride: boolean) => {
    setRunning(true);
    showFeedback(
      true,
      dryRunOverride
        ? '🧪 Đang mở Chrome Profile quét & kiểm tra ứng viên (Chạy thử — KHÔNG gửi lời mời thật)...'
        : '🚀 Đang mở Chrome Profile chạy 1 đợt mời nhà sáng tạo thật (giãn nhịp an toàn, bảo vệ 7 vé Cao cấp)...'
    );
    try {
      const r = await fetch('/api/recruiter/run-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun: dryRunOverride }),
      });
      const d = await r.json();
      if (d.state) setState(d.state);
      showFeedback(Boolean(d.ok), d.log?.message || 'Hoàn tất chạy tuyển dụng.');
    } catch {
      showFeedback(false, 'Không gọi được API Tự động mời trên VPS.');
    } finally {
      setRunning(false);
    }
  };

  const handleScanImRepliesNow = async () => {
    setScanningIm(true);
    showFeedback(true, '💬 Đang mở hộp thư IM Backstage quét tin nhắn phản hồi chưa đọc...');
    try {
      const r = await fetch('/api/recruiter/scan-im-replies', { method: 'POST' });
      const d = await r.json();
      if (d.state) setState(d.state);
      showFeedback(Boolean(d.ok), d.msg || 'Hoàn tất quét hộp thư IM.');
    } catch {
      showFeedback(false, 'Không gọi được API quét IM trên VPS.');
    } finally {
      setScanningIm(false);
    }
  };

  const handleCopyReferral = async () => {
    const txt = buildReferralAnnouncementMessage(config.contactZaloPhone || DEFAULT_CONTACT_ZALO_PHONE);
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-5 space-y-4 border border-violet-500/25">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-violet-400" />
            Tự Động Tuyển Dụng & Mời Nhà Sáng Tạo Vào Team (2 Giai Đoạn Khép Kín)
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
            <strong>Bước 1 (Khám phá):</strong> Tự nhắn chào + gửi thẻ chính chủ <em>"Đăng ký gia nhập Đại lý"</em> qua Tin nhắn tức thì ·{' '}
            <strong>Bước 2 (Đã đăng ký):</strong> Tự động gửi Lời mời hợp đồng <strong>{config.contractYears} năm</strong> (Lời mời thông thường — không cần mã 6 ký tự).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => {
                const next = {
                  ...config,
                  enabled: e.target.checked,
                  scheduleTimes: parseScheduleTimes(scheduleInput),
                };
                setConfig(next);
                void saveConfigPayload(
                  next,
                  e.target.checked
                    ? `✅ Đã BẬT lịch Tự động mời Idol (${next.dryRun ? 'Chế độ CHẠY THỬ' : 'Chế độ GỬI THẬT'})!`
                    : 'Đã TẮT lịch Tự động mời Idol.'
                );
              }}
              className="h-4 w-4 accent-violet-500"
            />
            <span className={config.enabled ? 'text-violet-300' : 'text-slate-400'}>
              {config.enabled ? 'ĐANG BẬT LỊCH TỰ ĐỘNG' : 'Đang tắt tự động'}
            </span>
          </label>
        </div>
      </div>

      {/* Safety Mode Banner (Dry-Run vs Live) + Hard Premium Lock */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div
          className={`rounded-xl border p-3 text-xs flex items-center justify-between gap-3 ${
            config.dryRun
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          <div className="space-y-0.5">
            <div className="font-bold flex items-center gap-1.5">
              {config.dryRun ? (
                <>
                  <FlaskConical className="h-3.5 w-3.5 text-amber-300" />
                  Đang ở chế độ CHẠY THỬ AN TOÀN (Dry-Run)
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                  Đang ở chế độ GỬI LỜI MỜI THẬT (Live)
                </>
              )}
            </div>
            <div className="text-[11px] opacity-85">
              {config.dryRun
                ? 'Chỉ quét lọc & kiểm tra tới bước Xem trước, chưa bấm gửi thật. Anh test thử 1 lần rồi tắt để chạy thật.'
                : `Tự động gửi tối đa ${config.maxInvitesPerDay} lời mời HĐ ${config.contractYears} năm & ${config.maxOutreachPerDay} thẻ Đăng ký/ngày.`}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = { ...config, dryRun: !config.dryRun };
              setConfig(next);
              void saveConfigPayload(
                next,
                next.dryRun
                  ? '🧪 Đã chuyển về chế độ CHẠY THỬ (Dry-Run — không gửi thật).'
                  : '🚀 Đã chuyển sang chế độ GỬI LỜI MỜI THẬT (Live) — vẫn khóa cứng bảo vệ vé Cao cấp!'
              );
            }}
            className="shrink-0 rounded-lg bg-slate-900/90 border border-slate-600 hover:bg-slate-800 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
          >
            {config.dryRun ? 'Chuyển sang Gửi thật' : 'Về Chạy thử'}
          </button>
        </div>

        <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/30 p-3 text-xs text-cyan-200 flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-bold">
              Khóa cứng bảo vệ vé Lời mời cao cấp{' '}
              {state.premiumRemainingCount !== null ? `(còn ${state.premiumRemainingCount} vé)` : '(7 vé)'}
            </div>
            <div className="text-[11px] text-slate-300">
              Chỉ dùng <strong>Lời mời thông thường (Không giới hạn)</strong>. Gặp ứng viên cần vé Cao cấp hoặc có cờ rủi ro / CAPTCHA sẽ tự dừng & giữ lại báo Zalo.
            </div>
          </div>
        </div>
      </div>

      {/* Live Counters */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-2.5">
          <div className="text-[10px] text-slate-400">Lời mời HĐ hôm nay</div>
          <div className="text-base font-bold text-emerald-300 mt-0.5">
            {state.sentTodayCount} / {config.maxInvitesPerDay}
          </div>
          <div className="text-[10px] text-slate-500">Tổng đã mời: {state.totalSentAllTime}</div>
        </div>
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-2.5">
          <div className="text-[10px] text-slate-400">Thẻ Đăng ký IM hôm nay</div>
          <div className="text-base font-bold text-cyan-300 mt-0.5">
            {state.outreachedTodayCount} / {config.maxOutreachPerDay}
          </div>
          <div className="text-[10px] text-slate-500">Tổng đã gửi IM: {state.totalOutreachedAllTime}</div>
        </div>
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-2.5">
          <div className="text-[10px] text-slate-400">Ứng viên Cao cấp giữ lại</div>
          <div className="text-base font-bold text-amber-300 mt-0.5">
            {state.premiumCandidates.length}
          </div>
          <div className="text-[10px] text-slate-500">Chờ anh tự duyệt tay</div>
        </div>
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-2.5">
          <div className="text-[10px] text-slate-400">Lần chạy gần nhất</div>
          <div className="text-xs font-semibold text-white mt-1 truncate">
            {state.lastRunAtVn || 'Chưa chạy'}
          </div>
          <div className="text-[10px] text-slate-400 truncate">{state.lastStatus}</div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Configuration Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
        <label className="space-y-1">
          <span className="text-slate-400">Thời hạn hợp đồng quản lý</span>
          <select
            value={config.contractYears}
            onChange={(e) =>
              setConfig({ ...config, contractYears: Number(e.target.value) as 1 | 2 | 3 })
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          >
            <option value={1}>1 năm</option>
            <option value={2}>2 năm (Khuyên dùng)</option>
            <option value={3}>3 năm</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-slate-400">Tối đa Lời mời HĐ / ngày</span>
          <input
            type="number"
            min={1}
            max={50}
            value={config.maxInvitesPerDay}
            onChange={(e) =>
              setConfig({ ...config, maxInvitesPerDay: Math.max(1, Number(e.target.value) || 20) })
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
          />
        </label>

        <label className="space-y-1">
          <span className="text-slate-400">Tối đa Thẻ Đăng ký IM / ngày</span>
          <input
            type="number"
            min={1}
            max={50}
            value={config.maxOutreachPerDay}
            onChange={(e) =>
              setConfig({ ...config, maxOutreachPerDay: Math.max(1, Number(e.target.value) || 20) })
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
          />
        </label>

        <label className="space-y-1">
          <span className="text-slate-400">Tối đa mỗi đợt (gợi ý 4–5)</span>
          <input
            type="number"
            min={1}
            max={10}
            value={config.maxOutreachPerRun}
            onChange={(e) => {
              const v = Math.max(1, Math.min(10, Number(e.target.value) || 5));
              setConfig({ ...config, maxInvitesPerRun: v, maxOutreachPerRun: v });
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
          />
        </label>

        <label className="space-y-1">
          <span className="text-slate-400">Khung giờ rảnh tự chạy (VN)</span>
          <input
            type="text"
            value={scheduleInput}
            onChange={(e) => setScheduleInput(e.target.value)}
            placeholder="09:00, 11:30, 14:30, 17:30, 20:30"
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
          />
        </label>
      </div>

      {/* Auto-Assign Target Agent */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs items-center rounded-xl bg-slate-900/60 border border-slate-800 p-3">
        <label className="flex items-center gap-2 text-slate-200 font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={config.autoAssignBeforeOutreach}
            onChange={(e) =>
              setConfig({ ...config, autoAssignBeforeOutreach: e.target.checked })
            }
            className="accent-violet-500 h-4 w-4"
          />
          <span>Tự động phân bổ (Chỉ định) ứng viên về đại diện trước khi nhắn/mời</span>
        </label>
        <input
          type="text"
          value={config.assignToAgent}
          onChange={(e) => setConfig({ ...config, assignToAgent: e.target.value })}
          placeholder="samedia2312@gmail.com"
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-cyan-300"
        />
      </div>

      {/* Recruitment v3 Precision Filter & Zalo 1-1 Contact */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs rounded-xl bg-cyan-950/20 border border-cyan-500/30 p-3">
        <label className="space-y-1">
          <span className="text-cyan-200 font-semibold">SĐT Zalo tuyển dụng 1-1</span>
          <input
            type="text"
            value={config.contactZaloPhone ?? DEFAULT_CONTACT_ZALO_PHONE}
            onChange={(e) => setConfig({ ...config, contactZaloPhone: e.target.value })}
            placeholder="0965 973 222"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-cyan-300"
          />
        </label>
        <label className="space-y-1">
          <span className="text-slate-300">Follower tối thiểu (lọc nick trắng)</span>
          <input
            type="number"
            min={0}
            max={50000}
            value={config.minFollowers}
            onChange={(e) =>
              setConfig({ ...config, minFollowers: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-white"
          />
        </label>
        <div className="flex flex-col justify-center gap-1.5">
          <label className="flex items-center gap-2 text-cyan-200 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.requireLiveActivity !== false}
              onChange={(e) => setConfig({ ...config, requireLiveActivity: e.target.checked })}
              className="accent-cyan-500 h-4 w-4"
            />
            <span>Lọc tinh v3: Bắt buộc ĐÃ từng LIVE / 30d</span>
          </label>
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={config.includeZaloInIm !== false}
              onChange={(e) => setConfig({ ...config, includeZaloInIm: e.target.checked })}
              className="accent-cyan-500"
            />
            <span>Gắn kèm ZL 1-1 cuối tin nhắn IM</span>
          </label>
        </div>
      </div>

      {/* Guardrail Checkboxes */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs text-slate-300">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={config.requireVideos}
            onChange={(e) => setConfig({ ...config, requireVideos: e.target.checked })}
            className="accent-violet-500"
          />
          <span>Lọc tài khoản có video (bỏ tài khoản trắng 0 video)</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={config.allowTrialLiveChallenge}
            onChange={(e) => setConfig({ ...config, allowTrialLiveChallenge: e.target.checked })}
            className="accent-violet-500"
          />
          <span>Tự bấm "Tiếp tục mời" (Thử thách LIVE 10p/30p)</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={config.outreachDiscoveryEnabled}
            onChange={(e) => setConfig({ ...config, outreachDiscoveryEnabled: e.target.checked })}
            className="accent-violet-500"
          />
          <span>Tự nhắn & gửi Thẻ Đăng ký cho nhóm Khám phá (Bước 1)</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={config.alertZaloSummary}
            onChange={(e) => setConfig({ ...config, alertZaloSummary: e.target.checked })}
            className="accent-violet-500"
          />
          <span>Gửi báo cáo tuyển dụng & Idol vừa gia nhập vào Zalo</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer text-emerald-300">
          <input
            type="checkbox"
            checked={config.imReplyWatchdogEnabled !== false}
            onChange={(e) => setConfig({ ...config, imReplyWatchdogEnabled: e.target.checked })}
            className="accent-emerald-500"
          />
          <span>🔔 Watchdog Hộp thư IM: Báo Zalo ngay khi ứng viên nhắn lại</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer text-emerald-300">
          <input
            type="checkbox"
            checked={config.newIdolOnboardingAlertEnabled !== false}
            onChange={(e) =>
              setConfig({ ...config, newIdolOnboardingAlertEnabled: e.target.checked })
            }
            className="accent-emerald-500"
          />
          <span>🌱 Bootcamp 7 ngày: Báo Zalo nếu Idol mới 48h chưa mở sóng</span>
        </label>
      </div>

      {/* Editable IM Intro Template + Live Effective Preview */}
      <div className="space-y-1.5 text-xs">
        <span className="text-slate-400">
          Lời chào tự động gửi kèm thẻ "Đăng ký gia nhập Đại lý" (Bước 1 — nhóm Khám phá):
        </span>
        <textarea
          rows={2}
          value={config.outreachMessageTemplate}
          onChange={(e) => setConfig({ ...config, outreachMessageTemplate: e.target.value })}
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 leading-relaxed"
        />
        <div className="rounded-lg bg-slate-950/70 border border-slate-800 px-3 py-1.5 text-[11px] text-cyan-200/90">
          <span className="text-slate-400">Tin thực tế sẽ gửi: </span>
          {buildEffectiveOutreachMessage(config)}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() =>
            void saveConfigPayload({
              ...config,
              scheduleTimes: parseScheduleTimes(scheduleInput),
            })
          }
          disabled={saving || !serverConnected}
          className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          Lưu cấu hình tuyển dụng
        </button>

        <button
          type="button"
          onClick={() => void handleRunNow(true)}
          disabled={running || !serverConnected}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 hover:bg-amber-500/30 px-4 py-2 text-xs font-bold text-amber-200 cursor-pointer disabled:opacity-50"
        >
          {running ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <FlaskConical className="h-3.5 w-3.5" />}
          Chạy thử lọc & kiểm tra ngay (Dry-Run)
        </button>

        <button
          type="button"
          onClick={() => void handleRunNow(false)}
          disabled={running || !serverConnected}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
        >
          {running ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
          Chạy mời 1 đợt thật ngay
        </button>

        <button
          type="button"
          onClick={() => void handleScanImRepliesNow()}
          disabled={scanningIm || running || !serverConnected}
          className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600/25 border border-cyan-500/45 hover:bg-cyan-600/35 px-4 py-2 text-xs font-bold text-cyan-200 cursor-pointer disabled:opacity-50"
        >
          {scanningIm ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <MessageCircle className="h-3.5 w-3.5" />
          )}
          Quét phản hồi IM ngay
        </button>
      </div>

      {/* IM Reply Watchdog + Bootcamp 7-Day New Idol Tracker + Referral Announcement */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Watchdog Hộp thư IM */}
        <div className="rounded-xl border border-cyan-500/30 bg-slate-950/70 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-cyan-300 flex items-center gap-1.5">
              <MessageCircle className="h-3.5 w-3.5" />
              Phản hồi IM Backstage gần nhất ({state.recentImReplies?.length ?? 0})
            </span>
            <span className="text-[10px] text-slate-500">
              {state.lastImReplyScanAtVn ? `Quét lúc ${state.lastImReplyScanAtVn}` : 'Chưa quét'}
            </span>
          </div>
          {state.recentImReplies && state.recentImReplies.length > 0 ? (
            <div className="max-h-36 overflow-y-auto divide-y divide-slate-800/70">
              {state.recentImReplies.slice(0, 8).map((rep) => (
                <div key={rep.id} className="py-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-cyan-200 font-semibold">
                    <span>{rep.sender}</span>
                    <span className="text-[10px] text-slate-500">{rep.detectedAtVn}</span>
                  </div>
                  <div className="text-slate-300 truncate">"{rep.snippet}"</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-slate-400">
              Chưa phát hiện tin nhắn chưa đọc mới. Hệ thống tự quét hộp thư IM mỗi {config.imReplyScanIntervalMinutes || 60} phút (08:00–23:00) và báo Zalo ngay khi ứng viên rep!
            </div>
          )}
        </div>

        {/* Bootcamp 7-Day New Idol Tracker */}
        <div className="rounded-xl border border-emerald-500/30 bg-slate-950/70 p-3 space-y-2 text-xs">
          <div className="font-bold text-emerald-300 flex items-center gap-1.5">
            <Sprout className="h-3.5 w-3.5" />
            Bootcamp 7 ngày đầu — Idol mới tháng này ({onboardingItems.length})
          </div>
          {onboardingItems.length > 0 ? (
            <div className="max-h-36 overflow-y-auto divide-y divide-slate-800/70">
              {onboardingItems.slice(0, 10).map((it) => (
                <div key={it.creatorId} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <span className="font-mono text-white font-semibold">@{it.creatorId}</span>
                    <span className="ml-1.5 text-[10px] text-slate-400">
                      ({it.validLiveDays}d/{it.liveHours}h · {it.diamonds.toLocaleString('vi-VN')} KC)
                    </span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                      it.status === 'thriving'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : it.status === 'warming_up'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {it.statusLabel}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-slate-400">
              Chưa có Idol mới gia nhập trong tháng này để theo dõi Bootcamp.
            </div>
          )}
        </div>
      </div>

      {/* Ready-to-Copy Referral Program Template */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-950/15 p-3 space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-amber-300 flex items-center gap-1.5">
            <Gift className="h-3.5 w-3.5" />
            Mẫu Thông Báo "Idol Giới Thiệu Idol" (300K + 1.000K VNĐ · Sẵn Zalo {config.contactZaloPhone || DEFAULT_CONTACT_ZALO_PHONE})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowReferral((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 border border-slate-700"
            >
              {showReferral ? 'Ẩn mẫu' : 'Xem mẫu'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyReferral()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-[11px] font-semibold text-white"
            >
              {copiedRef ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedRef ? 'Đã sao chép!' : 'Copy gửi nhóm Idol'}
            </button>
          </div>
        </div>
        {showReferral && (
          <pre className="text-[11px] text-slate-200 bg-slate-950 border border-slate-800 rounded-lg p-3 whitespace-pre-wrap font-sans leading-relaxed">
            {buildReferralAnnouncementMessage(config.contactZaloPhone || DEFAULT_CONTACT_ZALO_PHONE)}
          </pre>
        )}
      </div>

      {/* Latest Status + Preview Candidates + Premium Hold List */}
      {state.lastMessage && (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 px-3.5 py-2.5 text-[11px] text-slate-300 space-y-1.5">
          <div>
            <strong className="text-slate-200">Trạng thái gần nhất:</strong> {state.lastMessage}
          </div>
          {state.history[0]?.failedDetails && state.history[0].failedDetails.length > 0 && (
            <div className="text-[11px] text-amber-300/90 border-t border-slate-800/80 pt-1.5 space-y-0.5">
              <div className="font-semibold">Chi tiết hồ sơ bỏ qua/lỗi đợt vừa rồi:</div>
              {state.history[0].failedDetails.slice(0, 5).map((f) => (
                <div key={f.username} className="truncate">
                  • <span className="font-mono">@{f.username}</span>: {f.reason}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {state.premiumCandidates.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 space-y-2 text-xs">
          <div className="font-bold text-amber-300">
            ⭐ Ứng viên Cao cấp đã giữ lại để anh duyệt tay ({state.premiumCandidates.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {state.premiumCandidates.slice(0, 10).map((p) => (
              <span
                key={p.username}
                className="rounded-lg bg-slate-900 border border-amber-500/30 px-2.5 py-1 text-[11px] text-amber-200"
              >
                @{p.username} · {p.followers.toLocaleString('vi-VN')} FL
                {p.diamonds30d > 0 ? ` · ${p.diamonds30d.toLocaleString('vi-VN')} KC` : ''}
              </span>
            ))}
          </div>
        </div>
      )}

      {state.latestPreviewCandidates.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2 text-xs">
          <div className="font-semibold text-slate-200">
            Danh sách ứng viên đạt chuẩn gần nhất ({state.latestPreviewCandidates.length} tài khoản)
          </div>
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-800/70">
            {state.latestPreviewCandidates.slice(0, 15).map((c) => (
              <div key={c.username} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                      c.isApplied
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-cyan-500/20 text-cyan-300'
                    }`}
                  >
                    {c.isApplied ? 'Đã đăng ký → Mời HĐ' : 'Khám phá → Thẻ IM'}
                  </span>
                  <span className="font-mono text-white truncate">@{c.username}</span>
                </div>
                <span className="text-slate-400 shrink-0">
                  {c.videos > 0
                    ? `${c.videos} video · `
                    : c.likes > 0
                    ? `${c.likes.toLocaleString('vi-VN')} thích · `
                    : ''}
                  {c.followers.toLocaleString('vi-VN')} FL
                  {c.diamonds30d > 0 ? ` · ${c.diamonds30d.toLocaleString('vi-VN')} KC` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
