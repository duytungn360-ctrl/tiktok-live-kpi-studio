import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Eye,
  Flame,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Swords,
  TrendingDown,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { formatDiamonds, formatUsd } from '../engine/kpiEngine';
import { buildEcosystemSyncAudit } from '../engine/ecosystemSync';
import { getDefaultManagementCoachConfig } from '../engine/managementCoach';
import {
  buildAgencyXRayReport,
  buildDailyKcLeaderboardMessage,
  buildPrimeTimeStageAndPkMessage,
} from '../engine/revenueAccelerator';
import { getVnTimeParts } from '../engine/reportBuilder';
import type {
  AgencyXRayReport,
  EcosystemSyncAudit,
  IdolXRayCategory,
  ManagementCoachConfig,
  MonthDataset,
} from '../types/kpi';

interface Props {
  activeDataset: MonthDataset | null;
  serverConnected: boolean;
}

const CATEGORY_STYLE: Record<
  IdolXRayCategory,
  { badge: string; border: string; label: string }
> = {
  pk_goldmine: {
    badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40',
    border: 'border-cyan-500/30',
    label: '💎 Mỏ vàng PK / Cận 4%',
  },
  pillar_slump: {
    badge: 'bg-amber-500/20 text-amber-200 border-amber-500/40',
    border: 'border-amber-500/30',
    label: '🌟 Trụ cột giảm nhịp',
  },
  churned_from_prev: {
    badge: 'bg-rose-500/20 text-rose-200 border-rose-500/40',
    border: 'border-rose-500/30',
    label: '🚨 Rớt từ tháng trước',
  },
  low_efficiency: {
    badge: 'bg-purple-500/20 text-purple-200 border-purple-500/40',
    border: 'border-purple-500/30',
    label: '🛠️ Chăm nhưng sai cách',
  },
  star_performer: {
    badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40',
    border: 'border-emerald-500/30',
    label: '🔥 Đang chạy tốt',
  },
  inactive_zero: {
    badge: 'bg-slate-700/60 text-slate-300 border-slate-600/50',
    border: 'border-slate-700',
    label: '💤 0 KC tháng này',
  },
};

export const RevenueAcceleratorPanel: React.FC<Props> = ({
  activeDataset,
  serverConnected,
}) => {
  const [config, setConfig] = useState<ManagementCoachConfig>(getDefaultManagementCoachConfig());
  const [serverXray, setServerXray] = useState<AgencyXRayReport | null>(null);
  const [serverEcosystem, setServerEcosystem] = useState<EcosystemSyncAudit | null>(null);
  const [serverPrimePreview, setServerPrimePreview] = useState('');
  const [serverLeaderboardPreview, setServerLeaderboardPreview] = useState('');
  const [activeTab, setActiveTab] = useState<'xray' | 'pk' | 'struggle' | 'leaderboard' | 'ecosystem'>('xray');
  const [catFilter, setCatFilter] = useState<'actionable' | IdolXRayCategory>('actionable');
  const [showPrimePreview, setShowPrimePreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingPrime, setSendingPrime] = useState(false);
  const [sendingLb, setSendingLb] = useState(false);
  const [copiedLb, setCopiedLb] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const flash = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 6000);
  };

  const loadData = async () => {
    if (!serverConnected) return;
    setLoading(true);
    try {
      const r = await fetch('/api/coach/status');
      if (r.ok) {
        const d = await r.json();
        if (d.config) setConfig({ ...getDefaultManagementCoachConfig(), ...d.config });
        if (d.strategy?.xray) setServerXray(d.strategy.xray);
        if (d.strategy?.ecosystemAudit) setServerEcosystem(d.strategy.ecosystemAudit);
        if (typeof d.strategy?.primeStagePreview === 'string') {
          setServerPrimePreview(d.strategy.primeStagePreview);
        }
        if (typeof d.strategy?.leaderboardPreview === 'string') {
          setServerLeaderboardPreview(d.strategy.leaderboardPreview);
        }
      }
    } catch {
      // ignore offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [serverConnected]);

  // Fallback local computation if server snapshot hasn't loaded yet
  const localFallback = useMemo(() => {
    if (!activeDataset) return null;
    const vnNow = getVnTimeParts();
    return {
      xray: buildAgencyXRayReport({ dataset: activeDataset, coachConfig: config }),
      ecosystem: buildEcosystemSyncAudit({ dataset: activeDataset }),
      primePreview: buildPrimeTimeStageAndPkMessage({ dataset: activeDataset, vnNow }),
      lbPreview: buildDailyKcLeaderboardMessage({ dataset: activeDataset, vnNow }),
    };
  }, [activeDataset, config]);

  const xray = serverXray ?? localFallback?.xray ?? null;
  const ecosystem = serverEcosystem ?? localFallback?.ecosystem ?? null;
  const primePreview = serverPrimePreview || localFallback?.primePreview || '';
  const leaderboardPreview = serverLeaderboardPreview || localFallback?.lbPreview || '';

  const filteredRecords = useMemo(() => {
    if (!xray) return [];
    if (catFilter === 'actionable') {
      return xray.records.filter((r) => r.category !== 'inactive_zero');
    }
    return xray.records.filter((r) => r.category === catFilter);
  }, [xray, catFilter]);

  const saveConfig = async (nextCfg: ManagementCoachConfig, toast?: string) => {
    if (!serverConnected) {
      flash(false, 'Cần kết nối server KPI Studio để lưu cấu hình lên VPS.');
      return;
    }
    setSaving(true);
    try {
      const r = await fetch('/api/coach/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: nextCfg }),
      });
      const d = await r.json();
      if (r.ok && d.config) {
        setConfig({ ...getDefaultManagementCoachConfig(), ...d.config });
        flash(true, toast || '✅ Đã lưu cấu hình Bộ Tăng Tốc Doanh Thu lên VPS!');
        await loadData();
      } else {
        flash(false, d.msg || 'Không lưu được cấu hình.');
      }
    } catch {
      flash(false, 'Lỗi kết nối server KPI Studio.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendPrimeNow = async () => {
    setSendingPrime(true);
    try {
      const r = await fetch('/api/coach/send-prime-stage-now', { method: 'POST' });
      const d = await r.json();
      flash(Boolean(d.ok), d.ok ? '✅ Đã gửi Điểm danh Giờ Vàng & Gợi ý ghép PK về nhóm quản lý!' : d.msg || 'Gửi thất bại.');
      if (d.messagePreview) setServerPrimePreview(d.messagePreview);
    } catch {
      flash(false, 'Không kết nối được server KPI Studio.');
    } finally {
      setSendingPrime(false);
    }
  };

  const handleSendLeaderboardNow = async () => {
    if (!config.leaderboardGroupId.trim()) {
      flash(false, 'Anh vui lòng nhập Group ID nhóm cộng đồng Idol muốn gửi Bảng Đua Top trước nhé!');
      return;
    }
    setSendingLb(true);
    try {
      const r = await fetch('/api/coach/send-leaderboard-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetGroupId: config.leaderboardGroupId.trim(),
          targetGroupName: config.leaderboardGroupName.trim() || config.leaderboardGroupId.trim(),
        }),
      });
      const d = await r.json();
      flash(Boolean(d.ok), d.ok ? `✅ Đã gửi Bảng Đua Top KC (không USD) vào ${config.leaderboardGroupName || config.leaderboardGroupId}!` : d.msg || 'Gửi thất bại.');
      if (d.messagePreview) setServerLeaderboardPreview(d.messagePreview);
    } catch {
      flash(false, 'Không kết nối được server KPI Studio.');
    } finally {
      setSendingLb(false);
    }
  };

  const handleCopyLeaderboard = async () => {
    try {
      await navigator.clipboard.writeText(leaderboardPreview);
      setCopiedLb(true);
      setTimeout(() => setCopiedLb(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="bg-slate-900/90 border border-emerald-500/35 rounded-2xl p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-emerald-400" />
            Bộ Tăng Tốc Doanh Thu Idol (X-Quang · Cứu Phòng Live · Ghép Kèo PK · Đua Top KC)
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Phân loại hiệu suất KC/giờ & % PK theo đúng quy tắc tăng bậc Backstage 2026 — tự phát hiện phòng đói KC, trống sân giờ vàng & tạo bảng đua top không USD.
          </p>
        </div>
        <button
          onClick={() => void loadData()}
          disabled={loading || !serverConnected}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới X-Quang
        </button>
      </div>

      {notice && (
        <div
          className={`px-3.5 py-2 rounded-xl text-xs border ${
            notice.ok
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Executive Health Strip */}
      {xray && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <Swords className="w-3.5 h-3.5 text-cyan-400" /> Tỉ lệ Doanh thu từ PK
            </div>
            <div className="text-xl font-bold text-cyan-300 mt-1">{xray.agencyPkSharePct}%</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {xray.counts.pk_goldmine} Mỏ vàng chưa khai thác PK / cận 4%
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              {(xray.paceChangePct ?? 0) < 0 ? (
                <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              )}
              Nhịp KC (4 ngày gần nhất)
            </div>
            <div className="text-xl font-bold text-white mt-1 flex items-baseline gap-2">
              {xray.recentDailyAvgKc !== null ? `${formatDiamonds(xray.recentDailyAvgKc)}/d` : '—'}
              {xray.paceChangePct !== null && (
                <span
                  className={`text-xs font-semibold ${
                    xray.paceChangePct < -15
                      ? 'text-rose-400'
                      : xray.paceChangePct > 10
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }`}
                >
                  {xray.paceChangePct >= 0 ? '+' : ''}
                  {xray.paceChangePct}%
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {xray.earlyDailyAvgKc !== null
                ? `Đầu tháng: ${formatDiamonds(xray.earlyDailyAvgKc)} KC/ngày`
                : 'Cần >= 4 ngày snapshot để đo nhịp'}
            </div>
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-emerald-400" /> Độ phủ Idol hoạt động
            </div>
            <div className="text-xl font-bold text-white mt-1">
              {xray.activeCreators}/{xray.totalCreators}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {xray.zeroKcCreators} Idol 0 KC · {xray.counts.churned_from_prev} rớt từ tháng trước
            </div>
          </div>

          <div
            className={`rounded-xl p-3 border ${
              xray.liveStrugglesNow.length > 0
                ? 'bg-rose-950/40 border-rose-500/40'
                : 'bg-slate-950/70 border-slate-800'
            }`}
          >
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <AlertTriangle
                className={`w-3.5 h-3.5 ${
                  xray.liveStrugglesNow.length > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              />
              Phòng LIVE cần cứu NGAY
            </div>
            <div
              className={`text-xl font-bold mt-1 ${
                xray.liveStrugglesNow.length > 0 ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              {xray.liveStrugglesNow.length} phòng
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {xray.liveStrugglesNow.length > 0
                ? xray.liveStrugglesNow.map((s) => `@${s.creatorId}`).join(', ')
                : 'Chưa phát hiện phòng đói KC/ít mắt'}
            </div>
          </div>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'xray', label: '📊 1. X-Quang Hiệu Suất Idol' },
          { id: 'pk', label: '🥊 2. Trống Sân Giờ Vàng & Ghép PK' },
          {
            id: 'struggle',
            label: `🚨 3. Cứu Phòng Đói KC (${xray?.liveStrugglesNow.length ?? 0})`,
          },
          { id: 'leaderboard', label: '🏆 4. Bảng Đua Top KC (Không USD)' },
          {
            id: 'ecosystem',
            label: `🔗 5. Đồng bộ 8080 · HĐ · Ngôi sao 5-7 · Agent`,
          },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
              activeTab === t.id
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: IDOL PERFORMANCE X-RAY */}
      {activeTab === 'xray' && xray && (
        <div className="space-y-3">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setCatFilter('actionable')}
              className={`px-2.5 py-1 rounded-full text-xs border ${
                catFilter === 'actionable'
                  ? 'bg-white/15 border-white/40 text-white font-semibold'
                  : 'bg-slate-800/70 border-slate-700 text-slate-400'
              }`}
            >
              Tất cả cần chú ý ({xray.records.length - xray.counts.inactive_zero})
            </button>
            {(
              [
                'pk_goldmine',
                'pillar_slump',
                'churned_from_prev',
                'low_efficiency',
                'star_performer',
                'inactive_zero',
              ] as IdolXRayCategory[]
            ).map((cat) => (
              <button
                key={cat}
                onClick={() => setCatFilter(cat)}
                className={`px-2.5 py-1 rounded-full text-xs border ${
                  catFilter === cat
                    ? `${CATEGORY_STYLE[cat].badge} font-semibold`
                    : 'bg-slate-800/70 border-slate-700 text-slate-400'
                }`}
              >
                {CATEGORY_STYLE[cat].label} ({xray.counts[cat]})
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/90 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-3">Idol</th>
                  <th className="py-2 px-2">Phân loại</th>
                  <th className="py-2 px-2 text-right">KC tháng</th>
                  <th className="py-2 px-2 text-right">KC / giờ</th>
                  <th className="py-2 px-2 text-right">% PK</th>
                  <th className="py-2 px-2">Bậc (Cũ→Nay)</th>
                  <th className="py-2 px-3">Bước nhảy & Hành động tăng doanh thu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredRecords.slice(0, 35).map((r) => (
                  <tr key={r.creatorId} className="hover:bg-slate-800/35">
                    <td className="py-2 px-3 font-medium text-white whitespace-nowrap">
                      @{r.creatorId}
                      {r.isLiveNow && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-300 text-[10px] font-semibold">
                          LIVE {r.viewersNow}👁
                        </span>
                      )}
                      <div className="text-[10px] text-slate-500">
                        {r.validLiveDays}d · {r.liveHours}h
                      </div>
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[11px] border ${CATEGORY_STYLE[r.category].badge}`}
                      >
                        {r.categoryLabel}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-100 whitespace-nowrap">
                      {formatDiamonds(r.diamonds)}
                      {r.prevMonthDiamonds > 0 && (
                        <div className="text-[10px] text-slate-500">
                          T.trước: {formatDiamonds(r.prevMonthDiamonds)}
                        </div>
                      )}
                    </td>
                    <td
                      className={`py-2 px-2 text-right font-mono font-semibold whitespace-nowrap ${
                        r.kcPerHour >= 1000
                          ? 'text-emerald-300'
                          : r.kcPerHour >= 350
                          ? 'text-cyan-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {r.kcPerHour.toLocaleString('vi-VN')}
                    </td>
                    <td
                      className={`py-2 px-2 text-right font-mono whitespace-nowrap ${
                        r.pkSharePct >= 65
                          ? 'text-emerald-300'
                          : r.pkSharePct >= 30
                          ? 'text-amber-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {r.pkSharePct}%
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <span className="text-slate-200 font-medium">
                        B{r.prevMonthTier} → B{r.currentTier}
                      </span>
                      <div
                        className={`text-[10px] font-semibold ${
                          r.tierRatePct >= 4
                            ? 'text-emerald-400'
                            : r.tierRatePct >= 2.5
                            ? 'text-cyan-400'
                            : 'text-slate-500'
                        }`}
                      >
                        Quỹ 1: {r.tierRatePct}%
                      </div>
                    </td>
                    <td className="py-2 px-3 text-slate-300 leading-relaxed min-w-[260px]">
                      {r.nextRetroJumpLabel && r.nextRetroJumpGapKc !== null && r.nextRetroJumpUsd !== null && (
                        <div className="text-[11px] text-emerald-300 font-semibold mb-0.5">
                          🎯 {r.nextRetroJumpLabel}: thiếu {formatDiamonds(r.nextRetroJumpGapKc)} KC (+{formatUsd(r.nextRetroJumpUsd)})
                        </div>
                      )}
                      {r.actionAdvice}
                    </td>
                  </tr>
                ))}
                {filteredRecords.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500">
                      Không có Idol nào thuộc nhóm này.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PRIME-TIME EMPTY STAGE & SMART PK PAIRING */}
      {activeTab === 'pk' && xray && (
        <div className="space-y-4">
          <div className="grid md:grid-cols-3 gap-3">
            {xray.pkPairings.map((p, idx) => (
              <div
                key={`${p.type}_${idx}`}
                className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-cyan-300">{p.typeLabel}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {p.suggestedSlot}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {p.idols.map((id) => (
                    <span
                      key={id}
                      className="px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-200 text-xs font-medium"
                    >
                      @{id}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{p.reason}</p>
              </div>
            ))}
            {xray.pkPairings.length === 0 && (
              <div className="col-span-3 text-xs text-slate-400 bg-slate-950/60 p-4 rounded-xl border border-slate-800">
                Chưa đủ dữ liệu Idol để ghép kèo PK. Hãy đồng bộ Backstage trước.
              </div>
            )}
          </div>

          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.primeStageAlertEnabled}
                  onChange={(e) => {
                    const next = { ...config, primeStageAlertEnabled: e.target.checked };
                    setConfig(next);
                    void saveConfig(next);
                  }}
                  className="rounded border-slate-600"
                />
                <span>
                  Tự động báo động <strong>Trống Sân Giờ Vàng & Gợi ý ghép PK</strong> lúc{' '}
                  <strong>{(config.primeStageTimes || ['20:30', '21:30']).join(' & ')} VN</strong> về nhóm Quản lý
                </span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowPrimePreview((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {showPrimePreview ? 'Ẩn xem trước' : 'Xem trước tin'}
                </button>
                <button
                  onClick={() => void handleSendPrimeNow()}
                  disabled={sendingPrime || !serverConnected}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingPrime ? 'Đang gửi...' : 'Gửi Điểm danh & Kèo PK ngay'}
                </button>
              </div>
            </div>

            {showPrimePreview && primePreview && (
              <pre className="text-xs text-slate-200 bg-slate-900 border border-slate-700 rounded-xl p-3 whitespace-pre-wrap font-sans leading-relaxed">
                {primePreview}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: LIVE STRUGGLE RESCUE */}
      {activeTab === 'struggle' && xray && (
        <div className="space-y-4">
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
            <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.liveStruggleAlertEnabled}
                onChange={(e) => setConfig({ ...config, liveStruggleAlertEnabled: e.target.checked })}
                className="rounded border-slate-600"
              />
              <span>
                Bật cảnh báo Realtime <strong>Phòng đang LIVE đói KC / ít mắt</strong> về nhóm Quản lý (tối đa 1 lần/Idol/ngày)
              </span>
            </label>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Đã LIVE ít nhất (phút)</label>
                <input
                  type="number"
                  min={15}
                  max={180}
                  value={config.liveStruggleMinMinutes}
                  onChange={(e) =>
                    setConfig({ ...config, liveStruggleMinMinutes: Number(e.target.value) || 45 })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Nhưng KC hôm nay dưới</label>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  value={config.liveStruggleMaxKc}
                  onChange={(e) =>
                    setConfig({ ...config, liveStruggleMaxKc: Number(e.target.value) || 100 })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Hoặc mắt xem dưới (sau 30p)</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={config.liveStruggleMinViewers}
                  onChange={(e) =>
                    setConfig({ ...config, liveStruggleMinViewers: Number(e.target.value) || 5 })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                />
              </div>
            </div>

            <button
              onClick={() => void saveConfig(config, '✅ Đã lưu ngưỡng Cứu phòng đang LIVE!')}
              disabled={saving || !serverConnected}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Đang lưu...' : 'Lưu ngưỡng cảnh báo'}
            </button>
          </div>

          {xray.liveStrugglesNow.length > 0 ? (
            <div className="space-y-2">
              {xray.liveStrugglesNow.map((s) => (
                <div
                  key={s.creatorId}
                  className="bg-rose-950/35 border border-rose-500/40 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-rose-200">@{s.creatorId}</span>{' '}
                    <span className="text-slate-300">
                      đang LIVE <strong>{s.liveDurationMinutes}p</strong> ·{' '}
                      <strong>{s.viewers} mắt</strong> ·{' '}
                      <strong>{s.diamondsToday} KC</strong> hôm nay
                    </span>
                    <div className="text-[11px] text-rose-300/80 mt-0.5">
                      Lịch sử: {s.kcPerHourHistorical} KC/h ({s.pkSharePct}% PK) — vào phòng ghép kèo PK hoặc hỗ trợ kéo mắt ngay!
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-emerald-300 bg-emerald-950/25 border border-emerald-500/30 rounded-xl p-3.5 flex items-center gap-2">
              <Flame className="w-4 h-4 shrink-0" />
              Hiện chưa có phòng đang LIVE nào rơi vào ngưỡng đói KC / ít mắt. Hệ thống vẫn quét Realtime tự động mỗi phút.
            </div>
          )}
        </div>
      )}

      {/* TAB 4: USD-FREE DAILY KC LEADERBOARD */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-4">
          <div className="bg-emerald-950/30 border border-emerald-500/35 rounded-xl p-3 text-xs text-emerald-200 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong>Khóa an toàn 100% KHÔNG USD ($):</strong> Bảng Đua Top chỉ hiện Kim cương, Bậc hiện tại &amp; vinh danh người chốt ≥ 60p để kích thích tinh thần thi đua — tuyệt đối không lộ tiền thưởng hay % hoa hồng đại lý. Mặc định đang <strong>TẮT tự động</strong> cho tới khi anh điền Group ID nhóm cộng đồng Idol và tự bật.
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Group ID nhóm cộng đồng Idol</label>
              <input
                type="text"
                placeholder="VD: 1234567890123456789"
                value={config.leaderboardGroupId}
                onChange={(e) => setConfig({ ...config, leaderboardGroupId: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Tên nhóm hiển thị</label>
              <input
                type="text"
                placeholder="VD: NHÓM IDOL SA MEDIA"
                value={config.leaderboardGroupName}
                onChange={(e) => setConfig({ ...config, leaderboardGroupName: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Giờ tự động gửi (VN)</label>
              <input
                type="time"
                value={config.leaderboardTime || '23:30'}
                onChange={(e) => setConfig({ ...config, leaderboardTime: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.leaderboardEnabled}
                onChange={(e) => setConfig({ ...config, leaderboardEnabled: e.target.checked })}
                className="rounded border-slate-600"
              />
              <span>
                Bật tự động gửi <strong>Bảng Đua Top KC hàng ngày</strong> vào nhóm cộng đồng ở trên
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => void saveConfig(config, '✅ Đã lưu cấu hình Bảng Đua Top KC!')}
                disabled={saving || !serverConnected}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white border border-slate-700 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                Lưu cấu hình
              </button>
              <button
                onClick={() => void handleCopyLeaderboard()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700"
              >
                {copiedLb ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLb ? 'Đã sao chép' : 'Copy bảng'}
              </button>
              <button
                onClick={() => void handleSendLeaderboardNow()}
                disabled={sendingLb || !serverConnected || !config.leaderboardGroupId.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Trophy className="w-3.5 h-3.5" />
                {sendingLb ? 'Đang gửi...' : 'Gửi Bảng Đua Top ngay'}
              </button>
            </div>
          </div>

          {leaderboardPreview && (
            <pre className="text-xs text-slate-200 bg-slate-950 border border-slate-800 rounded-xl p-3.5 whitespace-pre-wrap font-sans leading-relaxed">
              {leaderboardPreview}
            </pre>
          )}
        </div>
      )}

      {/* TAB 5: ECOSYSTEM SYNC v4 (Backstage <-> Port 8080 Audit, Contracts, Star Cards 5-7, Agent Scorecard) */}
      {activeTab === 'ecosystem' && ecosystem && (
        <div className="space-y-4 text-xs">
          {/* Controls */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.contractRenewalAlertEnabled !== false}
                  onChange={(e) => {
                    const next = { ...config, contractRenewalAlertEnabled: e.target.checked };
                    setConfig(next);
                    void saveConfig(next, '✅ Đã lưu cài đặt Cảnh báo gia hạn hợp đồng!');
                  }}
                  className="rounded border-slate-600"
                />
                <span>📅 Tự báo Zalo khi HĐ Idol sắp hết hạn (≤ 60 / 30 / 14 ngày từ Port 8080)</span>
              </label>
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.forwardViolationToIdolEnabled !== false}
                  onChange={(e) => {
                    const next = { ...config, forwardViolationToIdolEnabled: e.target.checked };
                    setConfig(next);
                    void saveConfig(next, '✅ Đã lưu cài đặt Chuyển tiếp cảnh báo Gậy Vi Phạm!');
                  }}
                  className="rounded border-slate-600"
                />
                <span>⚠️ Chuyển tiếp Gậy Vi Phạm Backstage tới nhóm riêng 1-1 Idol (khi bật Tầng 2)</span>
              </label>
            </div>
          </div>

          {/* Sync Diff Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
              <div className="text-[11px] text-slate-400">Khớp Backstage ↔ Port 8080</div>
              <div className="text-lg font-bold text-cyan-300 mt-0.5">
                {ecosystem.port8080Available ? `${ecosystem.matchedCount}/${ecosystem.backstageTotal}` : 'Chưa kết nối 8080'}
              </div>
              <div className="text-[10px] text-slate-500">
                {ecosystem.port8080FetchedAtVn ? `8080 lúc ${ecosystem.port8080FetchedAtVn}` : 'Cần bật nguồn Realtime 8080'}
              </div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
              <div className="text-[11px] text-slate-400">Idol có KC nhưng thiếu trên 8080</div>
              <div className={`text-lg font-bold mt-0.5 ${ecosystem.missingIn8080Active.length > 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                {ecosystem.missingIn8080Active.length} Idol
              </div>
              <div className="text-[10px] text-slate-500">Cần thêm vào app 8080 để theo dõi LIVE</div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
              <div className="text-[11px] text-slate-400">Hợp đồng sắp hết hạn (≤ 60d)</div>
              <div className={`text-lg font-bold mt-0.5 ${ecosystem.contractAlerts.length > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>
                {ecosystem.contractAlerts.length} Idol
              </div>
              <div className="text-[10px] text-slate-500">Đọc từ contract_days_left Port 8080</div>
            </div>
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
              <div className="text-[11px] text-slate-400">Idol Ngôi sao / Đột phá (Quỹ 4–7)</div>
              <div className="text-lg font-bold text-emerald-300 mt-0.5">
                {ecosystem.starBreakthroughWatch.length} Idol
              </div>
              <div className="text-[10px] text-slate-500">Tiềm năng thưởng thêm +2% đến +2.5%</div>
            </div>
          </div>

          {/* Missing in 8080 & Contract Renewal */}
          <div className="grid lg:grid-cols-2 gap-3">
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="font-bold text-rose-300">
                🔍 Idol hoạt động trên Backstage nhưng THIẾU trên Port 8080 ({ecosystem.missingIn8080Active.length})
              </div>
              {ecosystem.missingIn8080Active.length > 0 ? (
                <div className="max-h-40 overflow-y-auto divide-y divide-slate-800/70">
                  {ecosystem.missingIn8080Active.slice(0, 15).map((m) => (
                    <div key={m.creatorId} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-white">@{m.creatorId}</span>
                      <span className="text-slate-400">
                        {formatDiamonds(m.diamonds)} KC · {m.validLiveDays}d/{m.liveHours}h
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-emerald-300">
                  {ecosystem.port8080Available
                    ? '✅ 100% Idol đang phát sinh KC trên Backstage đều đã có trên Port 8080!'
                    : 'Chưa có snapshot từ Port 8080 để đối chiếu.'}
                </div>
              )}
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="font-bold text-amber-300">
                📅 Cảnh báo Hợp đồng sắp hết hạn ≤ 60 ngày ({ecosystem.contractAlerts.length})
              </div>
              {ecosystem.contractAlerts.length > 0 ? (
                <div className="max-h-40 overflow-y-auto divide-y divide-slate-800/70">
                  {ecosystem.contractAlerts.map((c) => (
                    <div key={c.creatorId} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <div>
                        <span className="font-mono text-white font-semibold">@{c.creatorId}</span>{' '}
                        <span className="text-slate-400">({formatDiamonds(c.diamonds)} KC · {c.agent})</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          c.urgency === 'critical_14d'
                            ? 'bg-rose-500/20 text-rose-300'
                            : c.urgency === 'warning_30d'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-cyan-500/20 text-cyan-300'
                        }`}
                      >
                        Còn {c.contractDaysLeft}d ({c.contractEnd})
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-emerald-300">
                  Chưa có Idol trụ cột nào sắp hết hạn hợp đồng trong 60 ngày tới.
                </div>
              )}
            </div>
          </div>

          {/* Star Cards 4-7 Breakthrough Watch */}
          {ecosystem.starBreakthroughWatch.length > 0 && (
            <div className="bg-slate-950/70 border border-emerald-500/30 rounded-xl p-3 space-y-2">
              <div className="font-bold text-emerald-300">
                ⭐ Theo dõi Quỹ Ngôi Sao & Đột Phá (Cards 4–7 · +2% đến +2.5% thưởng miễn phí)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left">
                  <thead className="text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-1.5 px-2">Idol</th>
                      <th className="py-1.5 px-2">Nhóm Quỹ</th>
                      <th className="py-1.5 px-2 text-right">KC tháng</th>
                      <th className="py-1.5 px-2 text-right">Ngày Ngôi sao</th>
                      <th className="py-1.5 px-2 text-right">Tương tác (Card 5)</th>
                      <th className="py-1.5 px-2 text-right">Hiện diện (Card 6)</th>
                      <th className="py-1.5 px-2 text-right">Tỉ lệ phiên ≥25p</th>
                      <th className="py-1.5 px-2 text-right">Tiềm năng thêm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {ecosystem.starBreakthroughWatch.map((st) => (
                      <tr key={st.creatorId}>
                        <td className="py-1.5 px-2 font-mono text-white font-semibold">@{st.creatorId}</td>
                        <td className="py-1.5 px-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] ${st.kind === 'maintain' ? 'bg-amber-500/20 text-amber-200' : 'bg-emerald-500/20 text-emerald-200'}`}>
                            {st.kind === 'maintain' ? 'Duy trì (+2%)' : 'Đột phá (+2.5%)'}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono">{formatDiamonds(st.diamonds)}</td>
                        <td className="py-1.5 px-2 text-right">{st.starDays}/20d</td>
                        <td className="py-1.5 px-2 text-right">{st.activeInteractionDays}/20d</td>
                        <td className="py-1.5 px-2 text-right">{st.consistentPresenceDays}/20d</td>
                        <td className="py-1.5 px-2 text-right">
                          {st.longSessionRatePct !== null ? `${st.longSessionRatePct}%` : '—'}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono text-emerald-300 font-semibold">
                          +{formatUsd(st.potentialExtraUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Agent Accountability Scorecard */}
          {ecosystem.agentScorecards.length > 0 && (
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="font-bold text-cyan-300">
                👥 Bảng Điểm Hiệu Suất Theo Nhân Viên Quản Lý (Agent Scorecard — từ Port 8080 & Backstage)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left">
                  <thead className="text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-1.5 px-2">Quản lý / Team</th>
                      <th className="py-1.5 px-2 text-right">Tổng Idol</th>
                      <th className="py-1.5 px-2 text-right">Có hoạt động</th>
                      <th className="py-1.5 px-2 text-right">Tổng KC tháng</th>
                      <th className="py-1.5 px-2 text-right">TB KC/giờ</th>
                      <th className="py-1.5 px-2 text-right">Đang LIVE / Đủ 60p</th>
                      <th className="py-1.5 px-2 text-right">Đang tụt bậc</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {ecosystem.agentScorecards.map((ag) => (
                      <tr key={ag.agentName}>
                        <td className="py-1.5 px-2 font-semibold text-white">{ag.agentName}</td>
                        <td className="py-1.5 px-2 text-right">{ag.idolCount}</td>
                        <td className="py-1.5 px-2 text-right text-cyan-300">{ag.activeIdols}</td>
                        <td className="py-1.5 px-2 text-right font-mono font-semibold text-emerald-300">
                          {formatDiamonds(ag.totalDiamonds)}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono">{ag.avgKcPerHour}</td>
                        <td className="py-1.5 px-2 text-right">
                          {ag.liveNowCount} LIVE / {ag.done60mTodayCount} đủ 60p
                        </td>
                        <td className={`py-1.5 px-2 text-right font-semibold ${ag.slumpingCount > 0 ? 'text-rose-300' : 'text-slate-400'}`}>
                          {ag.slumpingCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
