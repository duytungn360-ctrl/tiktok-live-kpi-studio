import type {
  CreatorKpiEvaluation,
  IdolRealtimeFeedSnapshot,
  IdolRealtimeRecord,
  IdolWebRealtimeConfig,
  IdolWebRealtimeState,
  MonthDataset,
} from '../types/kpi';
import {
  TIER_THRESHOLDS,
  evaluateMonth,
  formatDiamonds,
  formatHoursCeil,
  getRemainingDaysUtc,
} from './kpiEngine';
import type { VnNowParts } from './reportBuilder';

export function getDefaultIdolWebRealtimeConfig(): IdolWebRealtimeConfig {
  return {
    enabled: false,
    baseUrl: 'http://127.0.0.1:8080',
    username: '',
    pin: '',
    companyId: '',
    pollIntervalSeconds: 120,
    alertShortLiveDrop: true,
    shortLiveMinMinutes: 20,
    shortLiveGraceSeconds: 180,
    alertNearTierInLive: true,
    nearTierGapDiamonds: 5_000,
    primeTimeCheckEnabled: true,
    primeTimeCheckTime: '21:30',
    quietHoursStart: '00:30',
    quietHoursEnd: '07:00',
  };
}

export function getInitialIdolWebRealtimeState(): IdolWebRealtimeState {
  return {
    lastStatus: 'never',
    lastMessage: 'Chưa kết nối TikTok Idol Web (Port 8080). Nhập tài khoản để bật nhắc nhở Realtime.',
    lastFetchAtVn: null,
    lastFetchTs: 0,
    matchedCreatorsCount: 0,
    liveNowCount: 0,
    doneTodayCount: 0,
    shortLiveRiskCount: 0,
    alertDate: null,
    alertedShortLiveIds: [],
    alertedNearTierKeys: [],
    lastPrimeTimeCheckDate: null,
    alertHistory: [],
  };
}

export function normalizeIdolHandle(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

export function parseIdolWebPayload(rawPayload: unknown): IdolRealtimeRecord[] {
  let list: unknown[] = [];
  if (Array.isArray(rawPayload)) {
    list = rawPayload;
  } else if (rawPayload && typeof rawPayload === 'object') {
    const obj = rawPayload as Record<string, unknown>;
    if (Array.isArray(obj.idols)) list = obj.idols;
    else if (Array.isArray(obj.data)) list = obj.data;
    else if (Array.isArray(obj.items)) list = obj.items;
  }

  const out: IdolRealtimeRecord[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const rawUid = String(r.tiktok_unique_id || r.unique_id || r.username || '').trim();
    const displayId = rawUid.replace(/^@+/, '');
    const creatorId = displayId.toLowerCase();
    if (!creatorId || seen.has(creatorId)) continue;
    seen.add(creatorId);

    const statusStr = String(r.status || '').toUpperCase();
    const isLive = Boolean(r.is_live) || statusStr === 'LIVE';
    const liveDurationMinutes = Math.max(0, Math.round(Number(r.live_duration_minutes || 0) || 0));
    const todayLiveMinutes = Math.max(
      liveDurationMinutes,
      Math.round(Number(r.today_live_minutes || 0) || 0)
    );
    const reqMins = Math.max(30, Math.round(Number(r.required_live_minutes || 60) || 60));
    const viewers = Math.max(0, Math.round(Number(r.viewers || 0) || 0));
    const diamondsToday = Math.max(0, Math.round(Number(r.diamonds_today || 0) || 0));
    const diamondsMonth = Math.max(0, Math.round(Number(r.diamonds_month || 0) || 0));
    const monthLiveMinutes = Math.max(0, Math.round(Number(r.month_live_minutes || 0) || 0));
    const monthLiveDays = Math.max(0, Math.round(Number(r.month_live_days || 0) || 0));
    const rawEndTs = Number(r.last_live_end_ts);
    const lastLiveEndTs = Number.isFinite(rawEndTs) && rawEndTs > 0 ? Math.floor(rawEndTs) : null;

    out.push({
      creatorId,
      displayId,
      nickname: String(r.nickname || displayId).trim(),
      isLive,
      liveDurationMinutes,
      viewers,
      todayLiveMinutes,
      requiredLiveMinutes: reqMins,
      diamondsToday,
      diamondsMonth,
      monthLiveMinutes,
      monthLiveDays,
      lastLiveEndTs,
      offlineText: String(r.offline_text || '').trim(),
      groupName: String(r.group_name || '').trim() || undefined,
    });
  }
  return out;
}

export function indexRealtimeRecords(
  snapshot?: IdolRealtimeFeedSnapshot | null,
  maxAgeMs = 15 * 60_000,
  nowMs = Date.now()
): { fresh: boolean; byId: Map<string, IdolRealtimeRecord> } {
  const byId = new Map<string, IdolRealtimeRecord>();
  if (!snapshot || !Array.isArray(snapshot.records) || snapshot.records.length === 0) {
    return { fresh: false, byId };
  }
  const fresh = nowMs - snapshot.fetchedAtTs <= maxAgeMs;
  if (!fresh) return { fresh: false, byId };
  for (const rec of snapshot.records) {
    byId.set(normalizeIdolHandle(rec.creatorId), rec);
  }
  return { fresh: true, byId };
}

/**
 * Produces a non-mutating realtime overlay of a MonthDataset by adding today's live minutes & diamonds
 * from TikTok Idol Web onto the morning 07:45 Backstage baseline (avoiding double-counting when
 * Backstage already synced today's UTC date).
 */
export function buildRealtimeAdjustedDataset(
  dataset: MonthDataset,
  realtimeById: Map<string, IdolRealtimeRecord>,
  options?: { addTodayValidDay?: boolean }
): MonthDataset {
  if (realtimeById.size === 0) return dataset;
  const addDay = options?.addTodayValidDay !== false;
  return {
    ...dataset,
    creators: dataset.creators.map((c) => {
      const rec = realtimeById.get(normalizeIdolHandle(c.id));
      if (!rec) return c;
      const nextDiamonds = c.diamonds + Math.max(0, rec.diamondsToday);
      const nextHours = Number((c.liveHours + Math.max(0, rec.todayLiveMinutes) / 60).toFixed(4));
      const completedToday = rec.todayLiveMinutes >= 60;
      const nextValidDays =
        addDay && completedToday ? Math.min(dataset.daysInMonth, c.validLiveDays + 1) : c.validLiveDays;
      const nextStarDays =
        addDay && completedToday && (c.starMaintainEligible || c.starBreakthroughEligible)
          ? Math.min(dataset.daysInMonth, c.starDays + 1)
          : c.starDays;
      return {
        ...c,
        diamonds: nextDiamonds,
        liveHours: nextHours,
        validLiveDays: nextValidDays,
        starDays: nextStarDays,
      };
    }),
  };
}

export function formatMinutesShort(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  if (m < 60) return `${m}p`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h${rem}p`;
}

export interface PendingRealtimeAlert {
  kind: 'short_live_drop' | 'near_tier_live' | 'prime_time_check';
  creatorId?: string;
  dedupKey: string;
  summary: string;
  message: string;
}

/**
 * Evaluates live event alerts (Short-LIVE drop rescue + Near-Tier in-LIVE push) cleanly with daily dedup.
 * Strictly USD-free and never starts with '#'.
 */
export function evaluateRealtimeEventAlerts(params: {
  dataset: MonthDataset;
  snapshot: IdolRealtimeFeedSnapshot;
  config: IdolWebRealtimeConfig;
  state: IdolWebRealtimeState;
  vnNow: VnNowParts;
  nowMs?: number;
}): {
  alerts: PendingRealtimeAlert[];
  nextAlertedShortLiveIds: string[];
  nextAlertedNearTierKeys: string[];
  stats: {
    matchedCreatorsCount: number;
    liveNowCount: number;
    doneTodayCount: number;
    shortLiveRiskCount: number;
  };
} {
  const { dataset, snapshot, config, state, vnNow } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1000);

  const isSameDay = state.alertDate === vnNow.dateStr;
  const alertedShortSet = new Set(isSameDay ? state.alertedShortLiveIds : []);
  const alertedNearSet = new Set(isSameDay ? state.alertedNearTierKeys : []);

  const byId = new Map<string, IdolRealtimeRecord>();
  for (const r of snapshot.records) {
    byId.set(normalizeIdolHandle(r.creatorId), r);
  }

  const baseSummary = evaluateMonth(dataset);
  const adjustedDataset = buildRealtimeAdjustedDataset(dataset, byId);
  const adjustedSummary = evaluateMonth(adjustedDataset);
  const adjustedEvalById = new Map<string, CreatorKpiEvaluation>();
  for (const ev of adjustedSummary.creatorEvaluations) {
    adjustedEvalById.set(normalizeIdolHandle(ev.creator.id), ev);
  }

  let matchedCreatorsCount = 0;
  let liveNowCount = 0;
  let doneTodayCount = 0;
  let shortLiveRiskCount = 0;
  const alerts: PendingRealtimeAlert[] = [];

  for (const baseEv of baseSummary.creatorEvaluations) {
    const key = normalizeIdolHandle(baseEv.creator.id);
    const rec = byId.get(key);
    if (!rec) continue;

    matchedCreatorsCount += 1;
    if (rec.isLive) liveNowCount += 1;
    if (rec.todayLiveMinutes >= 60) doneTodayCount += 1;
    if (!rec.isLive && rec.todayLiveMinutes >= config.shortLiveMinMinutes && rec.todayLiveMinutes < 60) {
      shortLiveRiskCount += 1;
    }

    // 1. Alert A — Short-LIVE Drop Rescue (20..59 mins, offline for >= graceSeconds & <= 2 hours)
    if (
      config.alertShortLiveDrop &&
      !rec.isLive &&
      rec.todayLiveMinutes >= Math.max(10, config.shortLiveMinMinutes) &&
      rec.todayLiveMinutes < 60 &&
      !alertedShortSet.has(key)
    ) {
      const endedAgoSec = rec.lastLiveEndTs ? nowSec - rec.lastLiveEndTs : config.shortLiveGraceSeconds + 1;
      const withinRescueWindow =
        endedAgoSec >= Math.max(60, config.shortLiveGraceSeconds) && endedAgoSec <= 2 * 3600;

      // Only alert idols who actually have an active KPI goal (tier, activity level, star, or active >= 500 KC / prev >= 5K KC)
      const hasKpiStake =
        baseEv.nextActivityLevel !== null ||
        baseEv.creator.starMaintainEligible ||
        baseEv.creator.starBreakthroughEligible ||
        baseEv.creator.diamonds >= 500 ||
        baseEv.creator.prevMonthDiamonds >= 5_000;

      if (withinRescueWindow && hasKpiStake) {
        const missingMins = 60 - rec.todayLiveMinutes;
        const contextParts: string[] = [];
        if (baseEv.nextActivityLevel !== null) {
          contextParts.push(
            `${baseEv.creator.validLiveDays}d → cần +${baseEv.daysToNextActivity}d lên Cấp ${baseEv.nextActivityLevel}`
          );
        }
        if (baseEv.creator.starMaintainEligible || baseEv.creator.starBreakthroughEligible) {
          contextParts.push(`Ngôi sao ${baseEv.creator.starDays}/20d`);
        }
        const ctxLine =
          contextParts.length > 0
            ? `• Mục tiêu KPI: ${contextParts.join(' · ')}`
            : `• Đã tích lũy ${baseEv.creator.validLiveDays} ngày hợp lệ trong tháng`;

        const msg = [
          `🚨 CỨU NGÀY HỢP LỆ (REALTIME — ${vnNow.timeStr})`,
          `━━━━━━━━━━━━━━━━━━━━`,
          `• @${baseEv.creator.id} vừa tắt LIVE khi hôm nay mới đạt ${rec.todayLiveMinutes}/60 phút!`,
          `• Chỉ còn thiếu +${missingMins} phút nữa là chốt tròn 1 ngày hợp lệ (trước 06:59 sáng mai).`,
          ctxLine,
          `👉 Nhắc @${baseEv.creator.id} mở LIVE thêm ~${missingMins + 2} phút ngay kẻo mất oan 1 ngày nhé!`,
        ].join('\n');

        alertedShortSet.add(key);
        alerts.push({
          kind: 'short_live_drop',
          creatorId: baseEv.creator.id,
          dedupKey: key,
          summary: `@${baseEv.creator.id} tắt LIVE lúc ${rec.todayLiveMinutes}p (thiếu +${missingMins}p)`,
          message: msg,
        });
      }
    }

    // 2. Alert B — Near Tier Breakthrough WHILE ON LIVE!
    if (config.alertNearTierInLive && rec.isLive) {
      const adjEv = adjustedEvalById.get(key);
      if (adjEv) {
        const nextTierDef = TIER_THRESHOLDS.find((t) => t.tier === adjEv.currentTier + 1);
        if (nextTierDef) {
          const gap = nextTierDef.minDiamonds - adjEv.creator.diamonds;
          const nearKey = `${key}_B${nextTierDef.tier}`;
          if (gap > 0 && gap <= Math.max(500, config.nearTierGapDiamonds) && !alertedNearSet.has(nearKey)) {
            const msg = [
              `🔥 ĐẨY KÈO NGAY (REALTIME — ${vnNow.timeStr})`,
              `━━━━━━━━━━━━━━━━━━━━`,
              `• @${baseEv.creator.id} đang ON LIVE (${formatMinutesShort(rec.liveDurationMinutes)}${rec.viewers > 0 ? ` · ${rec.viewers} mắt xem` : ''}) — hôm nay đã +${formatDiamonds(rec.diamondsToday)} KC!`,
              `• Lũy kế realtime: ~${formatDiamonds(adjEv.creator.diamonds)} / ${formatDiamonds(nextTierDef.minDiamonds)} KC → CHỈ THIẾU ${formatDiamonds(gap)} KC là lên Bậc ${nextTierDef.tier}!`,
              `👉 Quản lý vào hỗ trợ ghép kèo PK / bơm thẻ bùng nổ chốt mốc ngay trong phiên này nhé!`,
            ].join('\n');

            alertedNearSet.add(nearKey);
            alerts.push({
              kind: 'near_tier_live',
              creatorId: baseEv.creator.id,
              dedupKey: nearKey,
              summary: `@${baseEv.creator.id} đang LIVE, thiếu ${formatDiamonds(gap)} KC lên Bậc ${nextTierDef.tier}`,
              message: msg,
            });
          }
        }
      }
    }
  }

  return {
    alerts,
    nextAlertedShortLiveIds: Array.from(alertedShortSet),
    nextAlertedNearTierKeys: Array.from(alertedNearSet),
    stats: {
      matchedCreatorsCount,
      liveNowCount,
      doneTodayCount,
      shortLiveRiskCount,
    },
  };
}

/**
 * Builds the 21:30 VN Prime-Time Realtime Check — ONLY flags priority idols who STILL have 0 mins today
 * and are NOT currently live (plus any idols currently stuck at 20-59 mins offline).
 * Strictly USD-free and returns null if everyone priority is already LIVE or done >= 60p!
 */
export function buildPrimeTimeRealtimeCheckMessage(params: {
  dataset: MonthDataset;
  snapshot: IdolRealtimeFeedSnapshot;
  vnNow: VnNowParts;
  nowDate?: Date;
}): string | null {
  const { dataset, snapshot, vnNow } = params;
  const nowDate = params.nowDate ?? new Date();
  const remainingDays = getRemainingDaysUtc(dataset, nowDate);
  const byId = new Map<string, IdolRealtimeRecord>();
  for (const r of snapshot.records) {
    byId.set(normalizeIdolHandle(r.creatorId), r);
  }

  const baseSummary = evaluateMonth(dataset);
  const liveNowList: Array<{ id: string; mins: number; kc: number }> = [];
  const doneTodayList: string[] = [];
  const shortOfflineList: Array<{ id: string; mins: number; goal: string }> = [];
  const zeroTodayPriority: Array<{ id: string; goal: string; priorityScore: number }> = [];

  for (const ev of baseSummary.creatorEvaluations) {
    const rec = byId.get(normalizeIdolHandle(ev.creator.id));
    if (!rec) continue;

    if (rec.isLive) {
      liveNowList.push({ id: ev.creator.id, mins: rec.liveDurationMinutes, kc: rec.diamondsToday });
      continue;
    }
    if (rec.todayLiveMinutes >= 60) {
      doneTodayList.push(ev.creator.id);
      continue;
    }

    const goalParts: string[] = [];
    let score = 0;
    if (ev.nextActivityLevel !== null && ev.daysToNextActivity <= Math.max(remainingDays, 1)) {
      const extraHours =
        ev.hoursToNextActivity > 0 ? ` & +${formatHoursCeil(ev.hoursToNextActivity)}` : '';
      goalParts.push(`thiếu +${ev.daysToNextActivity}d${extraHours} lên Cấp ${ev.nextActivityLevel}`);
      score += ev.daysToNextActivity <= 2 ? 100 : 60;
    }
    if (
      (ev.creator.starMaintainEligible || ev.creator.starBreakthroughEligible) &&
      ev.creator.starDays < 20
    ) {
      goalParts.push(`Ngôi sao ${ev.creator.starDays}/20d`);
      score += 80;
    }
    if (ev.creator.diamonds >= 20_000 || ev.creator.prevMonthDiamonds >= 40_000) {
      score += 40;
      if (goalParts.length === 0) goalParts.push(`giữ nhịp B${ev.currentTier}`);
    }

    if (goalParts.length === 0) continue;
    const goalText = goalParts.join(' · ');

    if (rec.todayLiveMinutes > 0 && rec.todayLiveMinutes < 60) {
      shortOfflineList.push({ id: ev.creator.id, mins: rec.todayLiveMinutes, goal: goalText });
    } else if (rec.todayLiveMinutes === 0) {
      zeroTodayPriority.push({ id: ev.creator.id, goal: goalText, priorityScore: score + ev.creator.diamonds / 10_000 });
    }
  }

  if (shortOfflineList.length === 0 && zeroTodayPriority.length === 0) {
    return null;
  }

  zeroTodayPriority.sort((a, b) => b.priorityScore - a.priorityScore);
  shortOfflineList.sort((a, b) => b.mins - a.mins);

  const lines: string[] = [];
  lines.push(`⏰ ĐIỂM DANH GIỜ VÀNG REALTIME (${vnNow.timeStr} · ${vnNow.displayDate})`);
  lines.push(`⚡ Cập nhật trực tiếp từ TikTok Idol Web (${snapshot.fetchedAtVn})`);
  lines.push(
    `📊 Hiện tại: 🔴 ${liveNowList.length} đang LIVE · ✅ ${doneTodayList.length} đã xong ≥ 60p hôm nay`
  );
  lines.push(`═══════════════════`);

  if (shortOfflineList.length > 0) {
    lines.push('');
    lines.push(`🚨 ĐÃ LIVE DỞ NHƯNG CHƯA ĐỦ 60 PHÚT (ưu tiên gọi mở bù ngay!):`);
    shortOfflineList.slice(0, 6).forEach((item) => {
      lines.push(
        `  ▸ @${item.id}: mới ${item.mins}/60p (thiếu +${60 - item.mins}p) — ${item.goal}`
      );
    });
  }

  if (zeroTodayPriority.length > 0) {
    lines.push('');
    lines.push(`📢 IDOL ƯU TIÊN CHƯA LÊN SÓNG HÔM NAY (0 phút):`);
    zeroTodayPriority.slice(0, 10).forEach((item) => {
      lines.push(`  ▸ @${item.id} → ${item.goal}`);
    });
  }

  if (liveNowList.length > 0) {
    lines.push('');
    const livePreview = liveNowList
      .slice(0, 6)
      .map((x) => `@${x.id} (${formatMinutesShort(x.mins)}${x.kc > 0 ? ` · +${formatDiamonds(x.kc)}` : ''})`)
      .join(', ');
    lines.push(`🔴 Đang ON LIVE (đã tự bỏ qua không nhắc): ${livePreview}${liveNowList.length > 6 ? ` (+${liveNowList.length - 6})` : ''}`);
  }

  lines.push('');
  lines.push(`═══════════════════`);
  lines.push(`⏰ Chốt ngày hợp lệ lúc 06:59 sáng mai (≥ 60 phút, mỗi phiên ≥ 25p).`);
  lines.push(`🤖 TikTok LIVE KPI Studio × TikTok Idol Web`);
  return lines.join('\n').trim();
}
