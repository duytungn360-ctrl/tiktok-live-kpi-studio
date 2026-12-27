import type {
  DailyRealtimeCreatorLedger,
  IdolRealtimeFeedSnapshot,
  MonthDataset,
  ZaloReportConfig,
} from '../types/kpi';
import { buildTierKeepVsBounceAnalysis } from './managementCoach';
import {
  formatMinutesShort,
  indexRealtimeRecords,
  normalizeIdolHandle,
  reconcileDatasetWithRealtime,
} from './realtimeOverlay';
import {
  DIAMOND_TO_USD,
  REVENUE_TIERS,
  TIER_MIN_LIVE_HOURS,
  TIER_MIN_VALID_DAYS,
  evaluateMonth,
  floorCents,
  formatDiamonds,
  formatHours,
  formatHoursCeil,
  formatUsd,
  getMinDiamondsForTier,
  getRemainingDaysUtc,
} from './kpiEngine';
import { buildAgencyBonusRoadmaps } from './roadmapEngine';

/**
 * Computes realistic daily LIVE hour recommendation matching TikTok's 1-hour valid day rule:
 * - Every valid LIVE day requires >= 1h00m (60 mins) in a UTC+0 day.
 * - If remaining hours <= 2h and daysNeeded <= 1, recommend finishing in ONE session today!
 */
function computeDailyLiveRecommendation(
  daysNeeded: number,
  hoursNeeded: number,
  effectiveRemDays: number
): { targetHours: number; singleSession: boolean; label: string } {
  const singleSession = daysNeeded <= 1 && hoursNeeded <= 2;
  const minValidDayHours = daysNeeded > 0 ? 1 : 0;
  if (singleSession) {
    const hrs = Math.max(minValidDayHours, hoursNeeded);
    return {
      targetHours: hrs,
      singleSession: true,
      label: `≥ ${formatHoursCeil(hrs)} hôm nay (chốt 1 buổi)`,
    };
  }
  const perDay = Math.max(minValidDayHours, hoursNeeded / Math.max(1, effectiveRemDays));
  return {
    targetHours: perDay,
    singleSession: false,
    label: `≥ ${formatHoursCeil(perDay)}/ngày`,
  };
}

export interface VnNowParts {
  dateStr: string; // YYYY-MM-DD
  displayDate: string; // DD/MM/YYYY
  timeStr: string; // HH:MM
  fullTimeStr: string; // HH:MM:SS
  monthKey: string; // YYYY-MM
  dayOfMonth: number;
  minutesSinceMidnight: number;
}

export interface WatchdogBriefingSummary {
  healthScore: number | null;
  unreadTotal: number;
  openAppealsCount: number;
  unreadCreatorCount?: number;
  unreadOperationCount: number;
}

export function getVnTimeParts(now: Date = new Date()): VnNowParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';

  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = get('hour') === '24' ? '00' : get('hour');
  const minute = get('minute');
  const second = get('second');

  const hNum = parseInt(hour, 10) || 0;
  const mNum = parseInt(minute, 10) || 0;

  return {
    dateStr: `${year}-${month}-${day}`,
    displayDate: `${day}/${month}/${year}`,
    timeStr: `${hour}:${minute}`,
    fullTimeStr: `${hour}:${minute}:${second}`,
    monthKey: `${year}-${month}`,
    dayOfMonth: parseInt(day, 10) || 1,
    minutesSinceMidnight: hNum * 60 + mNum,
  };
}

export function getDefaultZaloConfig(): ZaloReportConfig {
  return {
    enabled: true,
    scheduleTime: '08:00',
    timezone: 'Asia/Ho_Chi_Minh',
    zaloGatewayUrl: 'http://127.0.0.1:5055',
    zaloGatewayAuthHeader: 'X-Internal-Token',
    companyId: 'comp_default',
    targetGroupId: '',
    targetGroupName: '',
    reportMonth: 'auto',
    includeHealth: true,
    includeAlerts: true,
    includeOpportunities: true,
    includeTopYesterday: true,
    includeActionChecklist: true,
    autoMonthlyWrapOnDay1: true,
    eveningLiveReminderEnabled: true,
    eveningLiveReminderTime: '19:00',
    dashboardUrl: '',
  };
}

export function buildZaloGatewayAuthHeaders(
  authHeader?: string,
  token?: string
): Record<string, string> {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return {};

  const rawHeader = String(authHeader || 'X-Internal-Token').trim();
  const lower = rawHeader.toLowerCase();
  if (lower === 'authorization-bearer' || lower === 'authorization' || lower === 'bearer') {
    const val = /^bearer\s+/i.test(cleanToken) ? cleanToken : `Bearer ${cleanToken}`;
    return { Authorization: val };
  }

  const safeHeaderName = /^[A-Za-z0-9-]+$/.test(rawHeader) ? rawHeader : 'X-Internal-Token';
  return { [safeHeaderName]: cleanToken };
}

export function maskSecretToken(token?: string): string {
  const clean = String(token || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

function selectTargetDataset(
  datasets: MonthDataset[],
  reportMonth: 'auto' | string,
  vnNow: VnNowParts,
  isDay1Wrap = false
): { current: MonthDataset; previous: MonthDataset | null } {
  const sorted = [...datasets].sort((a, b) => a.month.localeCompare(b.month));
  let idx = -1;

  if (reportMonth !== 'auto') {
    idx = sorted.findIndex((d) => d.month === reportMonth);
  }

  // On Mùng 1 Monthly Wrap-Up: ALWAYS summarize the JUST-CLOSED previous month (e.g. 2026-11 on 01/12/2026)!
  if (idx === -1 && isDay1Wrap) {
    const [yStr, mStr] = vnNow.monthKey.split('-');
    let py = parseInt(yStr, 10) || 2026;
    let pm = (parseInt(mStr, 10) || 1) - 1;
    if (pm < 1) {
      pm = 12;
      py -= 1;
    }
    const prevKey = `${py}-${String(pm).padStart(2, '0')}`;
    idx = sorted.findIndex((d) => d.month === prevKey);
  }

  // On normal daily briefings (Day 2+): prefer the current calendar month whenever it exists!
  if (idx === -1) {
    const exactIdx = sorted.findIndex((d) => d.month === vnNow.monthKey);
    if (exactIdx !== -1) {
      const exactHasActivity =
        sorted[exactIdx].creators.some((c) => c.diamonds > 0 || c.liveHours > 0) ||
        sorted[exactIdx].dailyLogs.length > 0;
      if (exactHasActivity || vnNow.dayOfMonth >= 2) {
        idx = exactIdx;
      }
    }
  }
  if (idx === -1) {
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (
        sorted[i].creators.some((c) => c.diamonds > 0) ||
        sorted[i].dailyLogs.length > 0
      ) {
        idx = i;
        break;
      }
    }
  }
  if (idx === -1) idx = sorted.length - 1;

  return {
    current: sorted[idx],
    previous: idx > 0 ? sorted[idx - 1] : null,
  };
}

export function buildZaloReportMessage(
  datasets: MonthDataset[],
  config: ZaloReportConfig,
  options?: {
    now?: Date;
    forceReportType?: 'daily' | 'monthly_wrap' | 'evening_live';
    watchdogSummary?: WatchdogBriefingSummary;
    realtimeSnapshot?: IdolRealtimeFeedSnapshot | null;
    realtimeDailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
    trialStuckUsernames?: string[];
  }
): {
  reportType: 'daily' | 'monthly_wrap' | 'evening_live';
  datasetMonth: string;
  message: string;
  messages: string[];
} {
  const nowDate = options?.now ?? new Date();
  const vnNow = getVnTimeParts(nowDate);

  if (options?.forceReportType === 'evening_live') {
    const { current } = selectTargetDataset(datasets, config.reportMonth, vnNow, false);
    const msg = buildEveningLiveReminderMessage(
      current,
      config,
      vnNow,
      nowDate,
      options?.realtimeSnapshot,
      options?.realtimeDailyLedger
    );
    return {
      reportType: 'evening_live',
      datasetMonth: current.month,
      message: msg,
      messages: [msg],
    };
  }

  const isDay1Wrap =
    options?.forceReportType === 'monthly_wrap' ||
    (options?.forceReportType !== 'daily' &&
      config.autoMonthlyWrapOnDay1 &&
      vnNow.dayOfMonth === 1);

  const { current, previous } = selectTargetDataset(datasets, config.reportMonth, vnNow, isDay1Wrap);

  if (isDay1Wrap) {
    const msg = buildMonthlyWrapMessage(current, previous, config, vnNow);
    return {
      reportType: 'monthly_wrap',
      datasetMonth: current.month,
      message: msg,
      messages: [msg],
    };
  }

  const messages = buildDailyBriefingMessages(
    current,
    previous,
    config,
    vnNow,
    nowDate,
    options?.watchdogSummary,
    options?.trialStuckUsernames,
    options?.realtimeSnapshot,
    options?.realtimeDailyLedger
  );

  return {
    reportType: 'daily',
    datasetMonth: current.month,
    message: messages
      .map((m, i) => (messages.length > 1 ? `── [TIN NHẮN ${i + 1}/${messages.length}] ──\n${m}` : m))
      .join('\n\n'),
    messages,
  };
}

function buildDailyBriefingMessages(
  rawDataset: MonthDataset,
  prevDataset: MonthDataset | null,
  config: ZaloReportConfig,
  vnNow: VnNowParts,
  nowDate: Date,
  watchdogSummary?: WatchdogBriefingSummary,
  trialStuckUsernames?: string[],
  realtimeSnapshot?: IdolRealtimeFeedSnapshot | null,
  realtimeDailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>
): string[] {
  // Reconcile Backstage lag with live Port 8080 Idol Web data (when fresh within 60 mins)
  const rawSummary = evaluateMonth(rawDataset);
  const rtIndex = indexRealtimeRecords(realtimeSnapshot, 60 * 60_000, nowDate.getTime());
  const reconciled = rtIndex.fresh
    ? reconcileDatasetWithRealtime(rawDataset, rtIndex.byId, {
        nowDate,
        dailyLedger: realtimeDailyLedger,
        fetchedAtVn: realtimeSnapshot?.fetchedAtVn,
      })
    : null;
  const dataset = reconciled ? reconciled.dataset : rawDataset;

  const summary = evaluateMonth(dataset);
  const prevSummary = prevDataset ? evaluateMonth(prevDataset) : null;
  const remainingDays = getRemainingDaysUtc(dataset, nowDate);
  const effectiveRemDays = Math.max(1, remainingDays);

  const rtDeltaKc = reconciled ? Math.max(0, summary.totalDiamonds - rawSummary.totalDiamonds) : 0;
  const rtDeltaUsd = reconciled ? Math.max(0, floorCents(summary.totalBonus - rawSummary.totalBonus)) : 0;
  const rtBannerLine = reconciled
    ? rtDeltaKc > 0
      ? `⚡ Đối chiếu Realtime 8080 (${realtimeSnapshot?.fetchedAtVn || vnNow.timeStr}): Backstage ${formatDiamonds(rawSummary.totalDiamonds)} + bù +${formatDiamonds(rtDeltaKc)} KC chưa chốt = ${formatDiamonds(summary.totalDiamonds)} KC${rtDeltaUsd > 0 ? ` (+${formatUsd(rtDeltaUsd)})` : ''}`
      : `⚡ ${reconciled.meta.summaryLine}`
    : null;

  const avgDailyDiamonds = Math.round(summary.totalDiamonds / Math.max(1, dataset.currentDay));
  const pkSharePct =
    summary.totalDiamonds > 0
      ? (summary.totalBattleDiamonds / summary.totalDiamonds) * 100
      : 0;
  const momPct =
    prevSummary && prevSummary.totalDiamonds > 0
      ? ((summary.totalDiamonds - prevSummary.totalDiamonds) / prevSummary.totalDiamonds) * 100
      : null;

  const shortMonth = `T${parseInt(dataset.month.split('-')[1] || '1', 10)}/${dataset.month.split('-')[0]}`;

  // ════════════════════════════════════════════════════════════════
  // MESSAGE 1: DEEP ANALYSIS OF ALL 3 CORE INCENTIVE FUNDS + DAILY IDOL REMINDERS
  // ════════════════════════════════════════════════════════════════
  const m1: string[] = [];
  // NEVER start with '#' (safe for zalo-gateway selfListen)
  m1.push(`📊 PHÂN TÍCH 3 QUỸ KPI & NHẮC IDOL`);
  m1.push(`🗓️ ${vnNow.displayDate}  |  ⏰ ${config.scheduleTime}`);
  m1.push(`🏢 ${dataset.agencyName} (${shortMonth}) · Ngày ${dataset.currentDay}/${dataset.daysInMonth} (còn ${remainingDays}d)`);
  if (dataset.lastUpdated) {
    m1.push(`🔄 Dữ liệu Backstage: ${dataset.lastUpdated}`);
  }
  if (rtBannerLine) {
    m1.push(rtBannerLine);
  }
  m1.push(`═══════════════════`);

  if (config.includeHealth) {
    m1.push('');
    m1.push(`💰 TỔNG THƯỞNG TẠM TÍNH: ${formatUsd(summary.totalBonus)} (${summary.effectiveAgencyRatePct.toFixed(2)}%)`);
    m1.push(
      `💎 Kim cương: ${formatDiamonds(summary.totalDiamonds)} / ${formatDiamonds(summary.diamondBenchmark)} (${summary.benchmarkProgressPct.toFixed(1)}%)${momPct !== null ? ` · MoM ${momPct >= 0 ? '+' : ''}${momPct.toFixed(1)}%` : ''}`
    );
    m1.push(
      `👥 Đội ngũ: ${summary.diamondGeneratingCount}/${summary.totalEligibleCreators} có KC (${summary.activeCreatorsCount} hoạt động) · LIVE: ${summary.validLiveRatePct.toFixed(2)}%`
    );
  }

  // ── FUND 1: THƯỞNG KHÍCH LỆ TĂNG BẬC ──
  m1.push('');
  m1.push(`───────────────────`);
  m1.push(`🏆 1. THƯỞNG KHÍCH LỆ TĂNG BẬC: ${formatUsd(summary.card1TierBonus)}`);
  m1.push(
    `• Đạt thưởng: ${summary.tierCounts.upgraded} tăng bậc (4%) · ${summary.tierCounts.maintained} duy trì có thưởng (2.5%)`
  );
  m1.push(`• ĐK hoạt động: ≥ ${TIER_MIN_VALID_DAYS} ngày & ≥ ${TIER_MIN_LIVE_HOURS} giờ (tính tỷ lệ với Idol mới)`);

  // Build prioritized daily reminder list for Card 1
  const tierReminders: Array<{ priority: number; text: string[] }> = [];
  for (const ev of summary.creatorEvaluations) {
    const c = ev.creator;
    if (c.diamonds < 5_000 && c.prevMonthTier <= 1) continue;

    // Case A: Dropped previous tier (e.g. ceeeee07, ubb3008, miu6868__)
    if (ev.tierStatus === 'dropped' || ev.tierStatus === 'ineligible_activity') {
      const targetDm = getMinDiamondsForTier(c.prevMonthTier);
      const gapDm = Math.max(0, targetDm - c.diamonds);
      const dailyDm = Math.ceil(gapDm / effectiveRemDays);
      const gain = floorCents(targetDm * DIAMOND_TO_USD * 0.025);
      const gateMiss: string[] = [];
      if (c.validLiveDays < ev.requiredTierDays) gateMiss.push(`+${ev.requiredTierDays - c.validLiveDays}d`);
      if (c.liveHours < ev.requiredTierHours - 1e-6) {
        gateMiss.push(`+${formatHoursCeil(ev.requiredTierHours - c.liveHours)}`);
      }
      const gateStr =
        gateMiss.length > 0
          ? ` · ⚠️ Thiếu ĐK hoạt động: ${gateMiss.join(' & ')}`
          : ` · Đủ ĐK (${c.validLiveDays}d/${formatHours(c.liveHours)})`;

      tierReminders.push({
        priority: gapDm <= 20_000 ? 1 : gapDm <= 60_000 ? 3 : 5,
        text: [
          `  ▸ @${c.id} (B${c.prevMonthTier} → tụt B${ev.currentTier}): ${formatDiamonds(c.diamonds)}/${formatDiamonds(targetDm)}`,
          `    → Nhắc đẩy +${formatDiamonds(gapDm)} KC (~${formatDiamonds(dailyDm)}/ngày) giữ B${c.prevMonthTier} (+${formatUsd(gain)})${gateStr}`,
        ],
      });
    } else if (
      ev.nextTierTargetDiamonds !== null &&
      ev.diamondsToNextTier > 0 &&
      ev.diamondsToNextTier <= 115_000 &&
      ev.currentTier + 1 > c.prevMonthTier
    ) {
      const nextT = ev.currentTier + 1;
      const dailyDm = Math.ceil(ev.diamondsToNextTier / effectiveRemDays);
      const newCard1 = ev.nextTierTargetDiamonds * DIAMOND_TO_USD * 0.04;
      const gain = floorCents(newCard1 - ev.tierBonusExact);
      const rateJump =
        ev.tierRate === 0 ? '0% → 4%' : ev.tierRate < 0.04 ? '2.5% → 4%' : 'giữ 4%';

      tierReminders.push({
        priority: ev.tierRate === 0.025 ? 2 : ev.tierRate === 0.04 ? 4 : 6,
        text: [
          `  ▸ @${c.id} (B${ev.currentTier} → B${nextT}): ${formatDiamonds(c.diamonds)}/${formatDiamonds(ev.nextTierTargetDiamonds)}`,
          `    → Nhắc đẩy +${formatDiamonds(ev.diamondsToNextTier)} KC (~${formatDiamonds(dailyDm)}/ngày) lên B${nextT} (${rateJump}, +${formatUsd(gain)})`,
        ],
      });
    }
  }

  tierReminders.sort((a, b) => a.priority - b.priority);
  if (tierReminders.length > 0) {
    m1.push(`📌 Idol cần nhắc Tăng/Giữ bậc hôm nay:`);
    tierReminders.slice(0, 6).forEach((item) => item.text.forEach((l) => m1.push(l)));
  }

  // ── FUND 2: THƯỞNG KHÍCH LỆ NĂNG ĐỘNG ──
  const activeTierCount = summary.creatorEvaluations.filter((e) => e.activityLevel > 0).length;
  const maxedCreators = summary.creatorEvaluations
    .filter((e) => e.activityLevel === 5)
    .map((e) => `@${e.creator.id}`);

  m1.push('');
  m1.push(`───────────────────`);
  m1.push(`⏱️ 2. THƯỞNG KHÍCH LỆ NĂNG ĐỘNG: ${formatUsd(summary.card2ActivityBonus)}`);
  m1.push(
    `• ${activeTierCount} Idol đạt Cấp 1–5${maxedCreators.length > 0 ? ` | Max Cấp 5: ${maxedCreators.join(', ')}` : ''}`
  );

  // List EVERY Idol with diamonds >= 1,000 who can still level up Activity!
  const activityReminders = summary.creatorEvaluations
    .filter((ev) => ev.nextActivityLevel !== null && ev.creator.diamonds >= 1_000)
    .map((ev) => {
      const nextTh = ev.proratedActivityThresholds.find((t) => t.level === ev.nextActivityLevel);
      const rateDelta = nextTh ? nextTh.rate - ev.activityRate : 0.005;
      const gain = floorCents(ev.creator.diamonds * DIAMOND_TO_USD * rateDelta);
      const rec = computeDailyLiveRecommendation(
        ev.daysToNextActivity,
        ev.hoursToNextActivity,
        effectiveRemDays
      );
      const doable = ev.daysToNextActivity <= remainingDays && rec.targetHours <= 7;
      const tight = rec.targetHours > 6;
      return { ev, nextTh, gain, rec, doable, tight };
    })
    .filter((x) => x.doable || x.ev.creator.diamonds >= 10_000)
    .sort((a, b) => b.gain - a.gain);

  if (activityReminders.length > 0) {
    m1.push(`📌 Idol cần nhắc Ngày & Giờ LIVE hôm nay (0 cần KC):`);
    activityReminders.slice(0, 8).forEach(({ ev, gain, rec, doable, tight }) => {
      const c = ev.creator;
      const prorateTag = c.eligibleDays < dataset.daysInMonth ? ` (${c.eligibleDays}d ĐK)` : '';
      const needParts = [
        ev.daysToNextActivity > 0 ? `+${ev.daysToNextActivity} ngày` : 'Đủ ngày',
        ev.hoursToNextActivity > 0 ? `+${formatHoursCeil(ev.hoursToNextActivity)}` : 'Đủ giờ',
      ];
      const todayNote =
        ev.hoursToNextActivity > 0 || ev.daysToNextActivity > 0 ? ` · ${rec.label}` : '';
      m1.push(
        `  ▸ @${c.id}${prorateTag}: Cấp ${ev.activityLevel} → ${ev.nextActivityLevel} (+${formatUsd(gain)})`
      );
      m1.push(
        `    → Hiện ${c.validLiveDays}d/${formatHours(c.liveHours)} | Cần: ${needParts.join(' & ')}${todayNote}${!doable || tight ? ' ⚠️ Gấp' : ''}`
      );
    });
  }

  // ── FUND 3: THƯỞNG KHÍCH LỆ GIA TĂNG DOANH THU ──
  m1.push('');
  m1.push(`───────────────────`);
  m1.push(`📈 3. GIA TĂNG DOANH THU: ${formatUsd(summary.card3RevenueBonus)}`);
  m1.push(
    `• Hiện đạt: ${formatDiamonds(summary.totalDiamonds)} / ${formatDiamonds(summary.diamondBenchmark)} (${summary.benchmarkProgressPct.toFixed(1)}% — Cấp ${summary.revenueLevel}: ${(summary.revenueRate * 100).toFixed(0)}%)`
  );
  m1.push(
    `• Tốc độ TB: ${formatDiamonds(avgDailyDiamonds)}/ngày · Tỷ trọng PK: ${pkSharePct.toFixed(1)}%`
  );

  // Show next 2-3 revenue milestones with exact gap & daily pace & exact Backstage-matched bonus jump!
  const upcomingRevTiers = REVENUE_TIERS.filter((t) => t.level > summary.revenueLevel).slice(0, 3);
  upcomingRevTiers.forEach((t) => {
    const targetDm = Math.ceil(dataset.diamondBenchmark * t.pct);
    const gap = Math.max(0, targetDm - summary.totalDiamonds);
    const dailyNeed = Math.ceil(gap / effectiveRemDays);
    const newCard3Exact = targetDm * DIAMOND_TO_USD * t.rate;
    const card3Jump = floorCents(newCard3Exact - summary.card3Exact);
    m1.push(
      `  ▸ Cấp ${t.level} (${Math.round(t.pct * 100)}% → ${(t.rate * 100).toFixed(0)}%): thiếu ${formatDiamonds(gap)} KC (~${formatDiamonds(dailyNeed)}/ngày) → Quỹ 3 +${formatUsd(card3Jump)}`
    );
  });

  // ── FUND 4-7: NGÔI SAO + TOP NGÀY THỰC TẾ ──
  const starMaintList = summary.creatorEvaluations.filter((e) => e.creator.starMaintainEligible);
  const starBreakZero = summary.creatorEvaluations.filter(
    (e) => e.creator.starBreakthroughEligible && e.creator.starDays === 0
  ).length;

  m1.push('');
  m1.push(`───────────────────`);
  m1.push(`⭐ 4. NGÔI SAO (${formatUsd(summary.card4StarMaintainBonus)}) & ĐIỂM NÓNG`);
  if (starMaintList.length > 0) {
    const starText = starMaintList
      .map((e) => `@${e.creator.id} (${e.creator.starDays}/20d${e.creator.starDays >= 20 ? '✅' : '⚠️'})`)
      .join(', ');
    m1.push(`• Duy trì Ngôi sao: ${starText}`);
  }
  if (starBreakZero > 0) {
    m1.push(`• Quỹ 5–7 ($0): ${starBreakZero} Idol ở 0/20d (cần ≥5d/tuần & phiên ≥25p)`);
  }
  m1.push(`• Tập trung rủi ro: Top 4 gánh ${summary.top4DiamondSharePct.toFixed(1)}% KC (${summary.zeroDiamondCount} Idol 0 KC)`);

  // CRITICAL FOR 100% ACCURACY: Only show "Top ngày" from REAL synced/manual logs (NEVER synthetic seed estimates!)
  const realDailyLogs = dataset.dailyLogs.filter((l) => !l.isEstimated);
  if (config.includeTopYesterday && realDailyLogs.length > 0) {
    const latestDate = realDailyLogs.reduce((max, l) => (l.date > max ? l.date : max), '');
    const latestLogs = latestDate
      ? realDailyLogs
          .filter((l) => l.date === latestDate && (l.diamonds > 0 || l.liveHours > 0))
          .sort((a, b) => b.diamonds - a.diamonds)
      : [];
    if (latestLogs.length > 0) {
      const shortDate = `${latestDate.slice(8, 10)}/${latestDate.slice(5, 7)}`;
      const topStr = latestLogs
        .slice(0, 3)
        .map((l, i) => `${i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}@${l.creatorId} (${formatDiamonds(l.diamonds)})`)
        .join(' · ');
      m1.push(`• Top ngày ${shortDate}: ${topStr}`);
    }
  }

  if (watchdogSummary && (watchdogSummary.healthScore !== null || watchdogSummary.unreadTotal > 0)) {
    m1.push(
      `• 🛡️ Tuân thủ: ${watchdogSummary.healthScore ?? 'N/A'}/100 · Vi phạm mở KN: ${watchdogSummary.openAppealsCount} · Chuông mới: ${watchdogSummary.unreadTotal}`
    );
  }

  m1.push('');
  m1.push(`═══════════════════`);
  if (config.dashboardUrl.trim()) {
    m1.push(`🌐 Web KPI: ${config.dashboardUrl.trim()}`);
  }
  m1.push(`🤖 TikTok LIVE KPI Studio`);

  const outputMessages: string[] = [m1.join('\n').trim()];
  const sharedRoadmaps = buildAgencyBonusRoadmaps(dataset, summary, nowDate);

  // ════════════════════════════════════════════════════════════════
  // MESSAGE 2 (Sent Separately): CONCRETE REALTIME ROADMAP TO MAX BONUS ($1.1K+ -> $1.6K+)!
  // ════════════════════════════════════════════════════════════════
  if (config.includeOpportunities) {
    const m1Tier = sharedRoadmaps.milestone1Safe;
    const m2Tier = sharedRoadmaps.milestone2Stretch;
    const m3Tier = sharedRoadmaps.milestone3Max;
    const showM3 = Boolean(m3Tier && m3Tier.dailyExtraDiamonds <= 65_000);

    const headlineTarget = m2Tier
      ? `${formatUsd(m2Tier.projectedSummary.totalBonus)}`
      : m1Tier
      ? `${formatUsd(m1Tier.projectedSummary.totalBonus)}`
      : formatUsd(summary.totalBonus);

    const m2: string[] = [];
    m2.push(`🎯 LỘ TRÌNH CHỐT ${headlineTarget} THƯỞNG${showM3 && m3Tier ? ` (MAX ${formatUsd(m3Tier.projectedSummary.totalBonus)})` : ''}`);
    m2.push(`🗓️ ${vnNow.displayDate}  |  ⏳ Còn ${remainingDays} ngày chốt UTC+0`);
    m2.push(`📍 Hiện tại: ${formatUsd(summary.totalBonus)} (Cấp ${summary.revenueLevel} - ${(summary.revenueRate * 100).toFixed(0)}% · ${formatDiamonds(summary.totalDiamonds)} KC)`);
    if (rtBannerLine) {
      m2.push(rtBannerLine);
    }
    m2.push(`═══════════════════`);

    if (sharedRoadmaps.trapWarnings.length > 0) {
      m2.push('');
      m2.push(`⚠️ CẢNH BÁO BẪY TỤT BẬC (TRÁNH MẤT OAN THƯỞNG):`);
      sharedRoadmaps.trapWarnings.slice(0, 2).forEach((w) => {
        m2.push(`• ${w.message}`);
      });
    }

    if (!m1Tier && !m2Tier) {
      m2.push('');
      m2.push(`🏆 Đại lý đã đạt mốc cao nhất Cấp 7 (15%) — tiếp tục đẩy doanh số tối đa!`);
    } else {
      if (m1Tier) {
        m2.push('');
        m2.push(`✅ MỐC 1 (CHẮC TAY): ${formatUsd(m1Tier.projectedSummary.totalBonus)} (+${formatUsd(m1Tier.bonusGain)})`);
        m2.push(
          `Mở Cấp ${m1Tier.targetRevenueLevel} (${m1Tier.targetRevenuePct}% = ${formatDiamonds(m1Tier.targetAgencyDiamonds)} · ${(m1Tier.targetRevenueRate * 100).toFixed(0)}%)`
        );
        m2.push(
          `Cần tổng: +${formatDiamonds(m1Tier.totalExtraDiamonds)} KC (~${formatDiamonds(m1Tier.dailyExtraDiamonds)}/ngày)`
        );
        m1Tier.tasks.forEach((t, idx) => {
          const timeSuffix =
            t.extraDays > 0 || t.extraHours > 0
              ? ` + LIVE ${t.extraDays > 0 ? `${t.extraDays}d & ` : ''}${formatHoursCeil(t.extraHours)}`
              : '';
          m2.push('');
          m2.push(`${idx + 1}. @${t.creatorId} → +${formatDiamonds(t.extraDiamonds)} KC (${formatDiamonds(t.dailyDiamonds)}/ngày)`);
          m2.push(`   ▸ ${t.reason}${timeSuffix}`);
        });
      }

      if (m2Tier) {
        const m1Ids = new Set((m1Tier?.tasks ?? []).map((t) => t.creatorId));
        const extraTasks = m2Tier.tasks.filter((t) => !m1Ids.has(t.creatorId));
        const expandedTasks = m2Tier.tasks.filter((t) => {
          const prev = m1Tier?.tasks.find((p) => p.creatorId === t.creatorId);
          return prev && t.extraDiamonds > prev.extraDiamonds;
        });
        const additionalWork = [...extraTasks, ...expandedTasks];

        m2.push('');
        m2.push(`───────────────────`);
        m2.push(`🚀 MỐC 2 (CHINH PHỤC ${formatUsd(m2Tier.projectedSummary.totalBonus)}): +${formatUsd(m2Tier.bonusGain)}`);
        m2.push(
          `Mở Cấp ${m2Tier.targetRevenueLevel} (${m2Tier.targetRevenuePct}% = ${formatDiamonds(m2Tier.targetAgencyDiamonds)} · ${(m2Tier.targetRevenueRate * 100).toFixed(0)}%)`
        );
        m2.push(
          `Cần tổng: +${formatDiamonds(m2Tier.totalExtraDiamonds)} KC (~${formatDiamonds(m2Tier.dailyExtraDiamonds)}/ngày)`
        );
        m2.push('');
        m2.push(`📌 Làm đủ Mốc 1 + đẩy thêm:`);
        additionalWork.forEach((t, idx) => {
          const stepNo = (m1Tier?.tasks.length ?? 0) + idx + 1;
          const timeSuffix =
            t.extraDays > 0 || t.extraHours > 0
              ? ` + LIVE ${t.extraDays > 0 ? `${t.extraDays}d & ` : ''}${formatHoursCeil(t.extraHours)}`
              : '';
          m2.push(`${stepNo}. @${t.creatorId} → +${formatDiamonds(t.extraDiamonds)} KC (${formatDiamonds(t.dailyDiamonds)}/ngày)`);
          m2.push(`   ▸ ${t.reason}${timeSuffix}`);
        });

        if (m2Tier.pureHourTasks.length > 0) {
          m2.push('');
          m2.push(`⏱️ Khóa thêm giờ LIVE (0 cần KC — tiền miễn phí Quỹ 2):`);
          m2Tier.pureHourTasks.slice(0, 6).forEach((t) => {
            const parts = [
              t.extraDays > 0 ? `+${t.extraDays}d` : '',
              t.extraHours > 0 ? `+${formatHoursCeil(t.extraHours)}` : '',
            ].filter(Boolean);
            m2.push(`  • @${t.creatorId}: ${parts.join(' & ')} (${t.reason})`);
          });
        }

        const ps = m2Tier.projectedSummary;
        m2.push('');
        m2.push(`💰 Cơ cấu thưởng khi chạm ${formatUsd(ps.totalBonus)}:`);
        m2.push(`  ▸ Tăng bậc: ${formatUsd(ps.card1TierBonus)} (+${formatUsd(floorCents(ps.card1TierBonus - summary.card1TierBonus))})`);
        m2.push(`  ▸ Năng động: ${formatUsd(ps.card2ActivityBonus)} (+${formatUsd(floorCents(ps.card2ActivityBonus - summary.card2ActivityBonus))})`);
        m2.push(`  ▸ Doanh thu (${(ps.revenueRate * 100).toFixed(0)}%): ${formatUsd(ps.card3RevenueBonus)} (+${formatUsd(floorCents(ps.card3RevenueBonus - summary.card3RevenueBonus))})`);
        m2.push(`  ▸ Ngôi sao: ${formatUsd(ps.card4StarMaintainBonus)} (+${formatUsd(floorCents(ps.card4StarMaintainBonus - summary.card4StarMaintainBonus))})`);
      }

      if (showM3 && m3Tier) {
        m2.push('');
        m2.push(`───────────────────`);
        m2.push(`🏆 MỐC 3 (MAX THƯỞNG ${formatUsd(m3Tier.projectedSummary.totalBonus)}): +${formatUsd(m3Tier.bonusGain)}`);
        m2.push(
          `Mở Cấp ${m3Tier.targetRevenueLevel} (${m3Tier.targetRevenuePct}% = ${formatDiamonds(m3Tier.targetAgencyDiamonds)} · ${(m3Tier.targetRevenueRate * 100).toFixed(0)}%) · Cần +${formatDiamonds(m3Tier.totalExtraDiamonds)} KC (~${formatDiamonds(m3Tier.dailyExtraDiamonds)}/ngày)`
        );
        m3Tier.tasks.slice(0, 4).forEach((t) => {
          m2.push(`  ▸ @${t.creatorId}: +${formatDiamonds(t.extraDiamonds)} KC (${t.reason})`);
        });
      }
    }

    // Days 22–31: Automatic Strategic Keep-vs-Bounce analysis for dropped-tier pillars!
    if (dataset.daysInMonth - dataset.currentDay <= 9) {
      const keepVsBounce = buildTierKeepVsBounceAnalysis(dataset, nowDate);
      if (keepVsBounce.length > 0) {
        m2.push('');
        m2.push(`───────────────────`);
        m2.push(`⚖️ CHIẾN THUẬT CUỐI THÁNG (KÉO GIỮ BẬC HAY BUÔNG BÀN ĐẠP 4%):`);
        keepVsBounce.slice(0, 3).forEach((item) => {
          m2.push(`• @${item.creatorId} (B${item.prevMonthTier} → B${item.currentTier}): ${item.verdictLabel}`);
          m2.push(`  → ${item.rationale}`);
        });
      }
    }

    // Recruitment v3: Pending Trial-LIVE stuck candidates reminder (already agreed to join!)
    if (trialStuckUsernames && trialStuckUsernames.length > 0) {
      m2.push('');
      m2.push(`───────────────────`);
      m2.push(`🆘 ỨNG VIÊN KẸT THỬ THÁCH LIVE (${trialStuckUsernames.length} bạn đã đồng ý vào team):`);
      m2.push(
        `• ${trialStuckUsernames.slice(0, 8).map((u) => `@${u.replace(/^@/, '')}`).join(', ')}`
      );
      m2.push(`  → Nhắn/gọi hướng dẫn mở LIVE thử 10–30p để TikTok duyệt vào team ngay!`);
    }

    m2.push('');
    m2.push(`═══════════════════`);
    m2.push(`📌 Ghim riêng để giao KPI từng Idol hôm nay!`);

    outputMessages.push(m2.join('\n').trim());
  }

  // ════════════════════════════════════════════════════════════════
  // MESSAGE 3 (Sent Separately): PRIORITY-RANKED STAFF EXECUTION CHECKLIST (100% USD-FREE)
  // ════════════════════════════════════════════════════════════════
  if (config.includeActionChecklist) {
    const m1Tier = sharedRoadmaps.milestone1Safe;
    const m2Tier = sharedRoadmaps.milestone2Stretch;

    // Detect top creators (>= 30K KC) who were genuinely absent across 2 FULL COMPLETED UTC days
    // 3-layer safeguard against false alarms (never count today's in-progress UTC day or first baseline sync!):
    //  1) Mathematical sanity: dataset.currentDay - validLiveDays >= 2 (impossible for 27/28d Idol to miss 2 days!)
    //  2) Only evaluate COMPLETED UTC dates strictly before today UTC (d < utcTodayStr)
    //  3) Require >= 3 real Backstage syncSnapshots before today so we have 2 full 24h day-over-day diffs!
    const utcTodayStr = `${nowDate.getUTCFullYear()}-${String(nowDate.getUTCMonth() + 1).padStart(2, '0')}-${String(nowDate.getUTCDate()).padStart(2, '0')}`;
    const snapMap = dataset.syncSnapshots ?? {};
    const completedSnapDates = Object.keys(snapMap)
      .filter((d) => d < utcTodayStr)
      .sort();
    const absentTopCreators: string[] = [];
    if (completedSnapDates.length >= 3) {
      const d0 = snapMap[completedSnapDates[completedSnapDates.length - 3]];
      const d1 = snapMap[completedSnapDates[completedSnapDates.length - 2]];
      const d2 = snapMap[completedSnapDates[completedSnapDates.length - 1]];
      for (const ev of summary.creatorEvaluations) {
        if (ev.creator.diamonds < 30_000) continue;
        // Mathematical impossibility check (e.g., 27 valid days out of 28 elapsed = max 1 missed day)
        if (dataset.currentDay - ev.creator.validLiveDays < 2) continue;
        const key = ev.creator.id.toLowerCase();
        const s0 = d0?.[key];
        const s1 = d1?.[key];
        const s2 = d2?.[key];
        if (!s0 || !s1 || !s2) continue;
        const noChangeDay1 =
          s1.diamonds <= s0.diamonds &&
          s1.liveHours <= s0.liveHours &&
          s1.validLiveDays <= s0.validLiveDays;
        const noChangeDay2 =
          s2.diamonds <= s1.diamonds &&
          s2.liveHours <= s1.liveHours &&
          s2.validLiveDays <= s1.validLiveDays;
        if (noChangeDay1 && noChangeDay2) {
          absentTopCreators.push(ev.creator.id);
        }
      }
    }

    const m3: string[] = [];
    let taskNo = 1;
    m3.push(`📋 VIỆC QUAN TRỌNG CẦN LÀM NGAY HÔM NAY`);
    m3.push(`🗓️ ${vnNow.displayDate}  |  ⏳ Còn ${remainingDays} ngày chốt tháng`);
    m3.push(`═══════════════════`);

    // 🔴 PRIORITY 1: Urgent Appeals + Absent Top Idols + Tier/PK Targets + Daily Agency Goal
    m3.push('');
    m3.push(`🔴 ƯU TIÊN SỐ 1 — CHỐT BẬC & KÈO PK`);

    if (watchdogSummary && watchdogSummary.openAppealsCount > 0) {
      m3.push(`[ ] ${taskNo++}. 🚨 Xử lý GẤP ${watchdogSummary.openAppealsCount} vi phạm đang mở khiếu nại`);
      m3.push(`    ▸ Vào Trung tâm vi phạm trên Backstage nộp khiếu nại ngay`);
    }

    if (absentTopCreators.length > 0) {
      m3.push(
        `[ ] ${taskNo++}. ⚠️ Gọi ngay Idol trụ cột nghỉ ≥ 2 ngày: ${absentTopCreators.slice(0, 3).map((id) => `@${id}`).join(', ')}`
      );
      m3.push(`    ▸ Kiểm tra lý do nghỉ sóng & chốt giờ mở LIVE tối nay`);
    }

    const p1Tasks = m1Tier?.tasks ?? [];
    for (const t of p1Tasks.slice(0, 3)) {
      const hasHours = t.extraDays > 0 || t.extraHours > 0;
      const isMainPush = t.extraDiamonds >= 20_000;
      const shortGoal = t.reason.split('+')[0].trim().replace(/\s*\([^)]*\)/g, '');
      m3.push(`[ ] ${taskNo++}. @${t.creatorId}`);
      m3.push(
        `    ▸ Ghép kèo PK mục tiêu: +${formatDiamonds(t.dailyDiamonds)} KC hôm nay${isMainPush ? ' + cấp Thẻ bùng nổ' : ''}`
      );
      if (hasHours) {
        const rec = computeDailyLiveRecommendation(t.extraDays, t.extraHours, effectiveRemDays);
        m3.push(
          `    ▸ Khóa lịch LIVE ${rec.label} (tổng ${t.extraDays > 0 ? `+${t.extraDays}d & ` : ''}+${formatHoursCeil(t.extraHours)} · ${t.reason.includes('Cấp') ? t.reason.slice(t.reason.indexOf('Lên Cấp')) : 'tăng Cấp Năng động'})`
        );
      } else {
        m3.push(`    ▸ Tổng cần: +${formatDiamonds(t.extraDiamonds)} KC (${shortGoal})`);
      }
    }

    // Daily Agency Diamond Target (Safe Cấp 2 & Stretch Cấp 3 — strictly USD-free!)
    if (m1Tier || m2Tier) {
      m3.push(`[ ] ${taskNo++}. Mục tiêu KC toàn đại lý hôm nay:`);
      if (m1Tier) {
        m3.push(
          `    ▸ Chắc tay Cấp ${m1Tier.targetRevenueLevel} (${m1Tier.targetRevenuePct}%): ≥ ${formatDiamonds(m1Tier.dailyExtraDiamonds)} KC`
        );
      }
      if (m2Tier) {
        const m1Set = new Set(p1Tasks.map((t) => t.creatorId));
        const extraPush = m2Tier.tasks
          .filter((t) => !m1Set.has(t.creatorId))
          .slice(0, 2)
          .map((t) => `@${t.creatorId} ~${formatDiamonds(t.dailyDiamonds)}`)
          .join(' & ');
        m3.push(
          `    ▸ Chốt Cấp ${m2Tier.targetRevenueLevel} (${m2Tier.targetRevenuePct}%): ≥ ${formatDiamonds(m2Tier.dailyExtraDiamonds)} KC`
        );
        if (extraPush) {
          m3.push(`      (đẩy thêm ${extraPush})`);
        }
      }
    }

    // 🟡 PRIORITY 2: Pure LIVE Hours Reminders (ZERO extra diamonds needed!)
    const p1HourHandled = new Set(
      p1Tasks.filter((t) => t.extraHours > 0 || t.extraDays > 0).map((t) => t.creatorId)
    );
    const pureActivityList = summary.creatorEvaluations
      .filter(
        (ev) =>
          ev.nextActivityLevel !== null &&
          ev.creator.diamonds >= 1_000 &&
          !p1HourHandled.has(ev.creator.id)
      )
      .map((ev) => {
        const rec = computeDailyLiveRecommendation(
          ev.daysToNextActivity,
          ev.hoursToNextActivity,
          effectiveRemDays
        );
        const doable = ev.daysToNextActivity <= remainingDays && rec.targetHours <= 7;
        const tight = rec.targetHours > 6;
        return { ev, rec, doable, tight };
      })
      .filter((x) => x.doable || x.ev.creator.diamonds >= 10_000)
      .sort((a, b) => b.ev.creator.diamonds - a.ev.creator.diamonds);

    if (pureActivityList.length > 0) {
      m3.push('');
      m3.push(`───────────────────`);
      m3.push(`🟡 ƯU TIÊN SỐ 2 — NHẮC GIỜ LIVE (0 CẦN THÊM KC)`);
      const mainHourIdols = pureActivityList.filter((x) => x.ev.creator.diamonds >= 10_000);
      const smallerHourIdols = pureActivityList.filter((x) => x.ev.creator.diamonds < 10_000);

      mainHourIdols.slice(0, 4).forEach(({ ev, rec, tight }) => {
        if (rec.singleSession) {
          m3.push(
            `[ ] ${taskNo++}. @${ev.creator.id} → Nhắc LIVE ≥ ${formatHoursCeil(rec.targetHours)} hôm nay (chốt 1 buổi · lên Cấp ${ev.nextActivityLevel})`
          );
        } else {
          const totalStr = ev.daysToNextActivity > 0
            ? `+${ev.daysToNextActivity}d & +${formatHoursCeil(ev.hoursToNextActivity)}`
            : `+${formatHoursCeil(ev.hoursToNextActivity)}`;
          m3.push(
            `[ ] ${taskNo++}. @${ev.creator.id} → Nhắc LIVE ${rec.label} (tổng ${totalStr} · lên Cấp ${ev.nextActivityLevel}${tight ? ' · gấp' : ''})`
          );
        }
      });

      if (smallerHourIdols.length > 0) {
        m3.push(`[ ] ${taskNo++}. Nhắc nhóm Idol mới / hạng trung mở LIVE đủ giờ:`);
        smallerHourIdols.slice(0, 5).forEach(({ ev, rec }) => {
          const validNote = ev.daysToNextActivity > 0 ? ` · đủ +${ev.daysToNextActivity} ngày hợp lệ` : '';
          m3.push(`    ▸ @${ev.creator.id}: ${rec.label}${validNote} (lên Cấp ${ev.nextActivityLevel})`);
        });
      }
    }

    // 🛡️ PRIORITY 3: Backstage Ops, Recovery Calls & Quality Discipline
    m3.push('');
    m3.push(`───────────────────`);
    m3.push(`🛡️ ƯU TIÊN SỐ 3 — BACKSTAGE & CHĂM SÓC IDOL`);

    if (watchdogSummary && (watchdogSummary.unreadCreatorCount ?? 0) > 0) {
      m3.push(
        `[ ] ${taskNo++}. Duyệt ${watchdogSummary.unreadCreatorCount} thông báo mục Nhà sáng tạo trên Backstage`
      );
    }

    const severeDrops = summary.creatorEvaluations
      .filter(
        (e) =>
          e.creator.prevMonthDiamonds >= 80_000 &&
          e.momDiamondsPct !== null &&
          e.momDiamondsPct <= -55
      )
      .slice(0, 3);
    if (severeDrops.length > 0) {
      const names = severeDrops.map((e) => `@${e.creator.id}`).join(', ');
      m3.push(`[ ] ${taskNo++}. Gọi 1-1 ${names} hỗ trợ lịch & chốt kế hoạch bật lại bậc`);
    }

    const starBreakZero = summary.creatorEvaluations.filter(
      (e) => e.creator.starBreakthroughEligible && e.creator.starDays === 0
    ).length;
    if (dataset.currentDay <= 12 && starBreakZero > 0) {
      m3.push(
        `[ ] ${taskNo++}. Khóa lịch ≥ 5d/tuần cho ${starBreakZero} Idol nhóm Ngôi sao mới`
      );
    }

    if (watchdogSummary && watchdogSummary.healthScore !== null) {
      m3.push(
        `[ ] ${taskNo++}. Kiểm tra vi phạm & điểm tuân thủ (${watchdogSummary.healthScore}/100 · ${watchdogSummary.openAppealsCount} mở KN)`
      );
    } else {
      m3.push(`[ ] ${taskNo++}. Kiểm tra Trung tâm vi phạm & thông báo mới trên Backstage`);
    }

    m3.push(`[ ] ${taskNo++}. Nhắc Idol giữ mỗi phiên LIVE ≥ 25 phút & ≥ 1h/ngày để tính hợp lệ`);

    m3.push('');
    m3.push(`═══════════════════`);
    m3.push(`⏰ Chốt ngày TikTok: 06:59 sáng mai (UTC+0)`);
    m3.push(`📌 Nhân viên làm xong mục nào báo lại trên nhóm!`);

    outputMessages.push(m3.join('\n').trim());
  }

  return outputMessages;
}

function buildMonthlyWrapMessage(
  dataset: MonthDataset,
  prevDataset: MonthDataset | null,
  config: ZaloReportConfig,
  vnNow: VnNowParts
): string {
  const summary = evaluateMonth(dataset);
  const prevSummary = prevDataset ? evaluateMonth(prevDataset) : null;

  const lines: string[] = [];
  lines.push(`🏆 TỔNG KẾT THÁNG & KẾ HOẠCH MỚI`);
  lines.push(`🗓️ ${vnNow.displayDate}  |  🏢 ${dataset.agencyName}`);
  lines.push(`═══════════════════`);
  lines.push('');
  lines.push(`📊 1. KẾT QUẢ CHỐT ${dataset.label.toUpperCase()}`);
  lines.push(`• Tổng thưởng: ${formatUsd(summary.totalBonus)} (${summary.effectiveAgencyRatePct.toFixed(2)}%)`);
  lines.push(`  ▸ Tăng bậc: ${formatUsd(summary.card1TierBonus)}`);
  lines.push(`  ▸ Năng động: ${formatUsd(summary.card2ActivityBonus)}`);
  lines.push(`  ▸ Doanh thu: ${formatUsd(summary.card3RevenueBonus)}`);
  lines.push(`  ▸ Ngôi sao: ${formatUsd(summary.card4StarMaintainBonus)}`);
  lines.push(
    `• Kim cương: ${formatDiamonds(summary.totalDiamonds)} / ${formatDiamonds(summary.diamondBenchmark)} (${summary.benchmarkProgressPct.toFixed(1)}%)`
  );
  if (prevSummary && prevSummary.totalDiamonds > 0) {
    const diffPct =
      ((summary.totalDiamonds - prevSummary.totalDiamonds) / prevSummary.totalDiamonds) * 100;
    lines.push(
      `• So ${prevDataset?.label}: ${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(1)}% KC`
    );
  }

  const bounceBack = summary.creatorEvaluations.filter(
    (e) => e.tierStatus === 'dropped' && e.creator.prevMonthTier >= 2
  );
  lines.push('');
  lines.push(`───────────────────`);
  lines.push(`🚀 2. KẾ HOẠCH THÁNG MỚI`);

  if (bounceBack.length > 0) {
    lines.push('');
    lines.push(`🔥 Bàn đạp ăn 4% (nhóm vừa hạ bậc):`);
    bounceBack.slice(0, 5).forEach((e) => {
      lines.push(`  • @${e.creator.id}: B${e.currentTier} → bật lại B${e.creator.prevMonthTier}`);
    });
  }

  const [curY, curM] = dataset.month.split('-').map(Number);
  const nextM = curM === 12 ? 1 : curM + 1;
  const nextY = curM === 12 ? curY + 1 : curY;
  lines.push('');
  lines.push(`✅ 3 việc khóa ngay ngày Mùng 1–3:`);
  lines.push(`  1. Chốt lịch ≥ 5d/tuần cho Top Idol & Ngôi sao`);
  lines.push(`  2. Phân nhóm lại ${summary.zeroDiamondCount} Idol 0 KC`);
  lines.push(`  3. Đã tự động tạo Tháng ${nextM}/${nextY} — bot tự đồng bộ 07:45 khi Backstage mở bảng mới`);
  lines.push('');
  lines.push(`═══════════════════`);
  if (config.dashboardUrl.trim()) {
    lines.push(`🌐 Web KPI: ${config.dashboardUrl.trim()}`);
  }
  lines.push(`🤖 TikTok LIVE KPI Studio`);

  return lines.join('\n').trim();
}

/**
 * Builds the 19:00 VN Evening LIVE Reminder (strictly USD-free, never starts with '#')
 * before prime-time PK hours (20:00–23:30) so staff immediately remind Idols who need LIVE hours/days/PK tonight!
 */
export function buildEveningLiveReminderMessage(
  dataset: MonthDataset,
  config: ZaloReportConfig,
  vnNow: VnNowParts,
  nowDate: Date,
  realtimeSnapshot?: IdolRealtimeFeedSnapshot | null,
  realtimeDailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>
): string {
  const rtIndex = indexRealtimeRecords(realtimeSnapshot, 15 * 60_000, nowDate.getTime());
  const baseSummary = rtIndex.fresh ? evaluateMonth(dataset) : null;
  const baseEvalById = new Map<string, ReturnType<typeof evaluateMonth>['creatorEvaluations'][number]>();
  if (baseSummary) {
    for (const ev of baseSummary.creatorEvaluations) {
      baseEvalById.set(normalizeIdolHandle(ev.creator.id), ev);
    }
  }
  const reconciled = rtIndex.fresh
    ? reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
        nowDate,
        dailyLedger: realtimeDailyLedger,
        fetchedAtVn: realtimeSnapshot?.fetchedAtVn,
      })
    : null;
  const effectiveDataset = reconciled ? reconciled.dataset : dataset;
  const summary = evaluateMonth(effectiveDataset);
  const remainingDays = getRemainingDaysUtc(effectiveDataset, nowDate);
  const effectiveRemDays = Math.max(1, remainingDays);
  const roadmaps = buildAgencyBonusRoadmaps(effectiveDataset, summary, nowDate);
  const baseRoadmaps = baseSummary ? buildAgencyBonusRoadmaps(dataset, baseSummary, nowDate) : null;
  const baseTaskDailyById = new Map<string, number>();
  for (const bt of baseRoadmaps?.milestone1Safe?.tasks ?? []) {
    baseTaskDailyById.set(normalizeIdolHandle(bt.creatorId), bt.dailyDiamonds);
  }

  const lines: string[] = [];
  // NEVER start with '#' (safe for shared zalo-gateway selfListen!)
  lines.push(
    rtIndex.fresh
      ? `📺 NHẮC IDOL CẦN LÊN LIVE TỐI NAY (⚡ REALTIME)`
      : `📺 NHẮC IDOL CẦN LÊN LIVE TỐI NAY`
  );
  lines.push(`🗓️ ${vnNow.displayDate}  |  ⏰ ${config.eveningLiveReminderTime || '19:00'} (Trước khung giờ vàng 20h–23h30)`);
  if (reconciled) {
    lines.push(`⚡ ${reconciled.meta.summaryLine}`);
  }
  lines.push(`⏳ Còn ${remainingDays} ngày chốt tháng (chốt ngày lúc 06:59 sáng mai)`);
  lines.push(`═══════════════════`);

  // Live right now summary (only when realtime feed is active)
  const doneTodaySkippedIds: string[] = [];
  if (rtIndex.fresh) {
    const agencyIdSet = new Set(dataset.creators.map((c) => normalizeIdolHandle(c.id)));
    const currentlyLive = Array.from(rtIndex.byId.values())
      .filter((r) => r.isLive && agencyIdSet.has(r.creatorId))
      .sort((a, b) => b.diamondsToday - a.diamondsToday);
    if (currentlyLive.length > 0) {
      const liveText = currentlyLive
        .slice(0, 6)
        .map(
          (r) =>
            `@${r.displayId} (${formatMinutesShort(r.liveDurationMinutes)}${r.diamondsToday > 0 ? ` · +${formatDiamonds(r.diamondsToday)} KC` : ''})`
        )
        .join(', ');
      lines.push('');
      lines.push(
        `🔴 ĐANG ON LIVE NGAY LÚC NÀY (${currentlyLive.length} Idol): ${liveText}${currentlyLive.length > 6 ? ` (+${currentlyLive.length - 6})` : ''}`
      );
    }
  }

  // 1. Prime-time PK / Tier push Idols
  const pkTasks = roadmaps.milestone1Safe?.tasks ?? [];
  if (pkTasks.length > 0) {
    lines.push('');
    lines.push(`🔥 1. IDOL CẦN LÊN SÓNG PK CHỐT BẬC TỐI NAY:`);
    pkTasks.slice(0, 3).forEach((t, idx) => {
      const shortGoal = t.reason
        .split('+')[0]
        .trim()
        .replace(/\s*\([^)]*\)/g, '')
        .replace(/\$[\d.,]+/g, '');
      const cid = normalizeIdolHandle(t.creatorId);
      const rt = rtIndex.fresh ? rtIndex.byId.get(cid) : undefined;
      const net = reconciled?.netTodayById.get(cid);
      const netTodayKc = net ? net.netDiamonds : rt?.diamondsToday ?? 0;
      const liveBadge = rt?.isLive
        ? ` [🔴 Đang LIVE ${formatMinutesShort(rt.liveDurationMinutes)}]`
        : '';

      if (rtIndex.fresh && netTodayKc > 0) {
        const morningDailyQuota = baseTaskDailyById.get(cid) ?? t.dailyDiamonds;
        const remainingTonight = Math.max(0, morningDailyQuota - netTodayKc);
        if (remainingTonight === 0) {
          lines.push(
            `  ${idx + 1}. @${t.creatorId} → ✅ Đã vượt chỉ tiêu ngày (+${formatDiamonds(netTodayKc)} KC hôm nay · ${shortGoal})${liveBadge}`
          );
        } else {
          lines.push(
            `  ${idx + 1}. @${t.creatorId} → Còn +${formatDiamonds(remainingTonight)} KC tối nay (đã +${formatDiamonds(netTodayKc)} KC hôm nay · ${shortGoal})${liveBadge}`
          );
        }
      } else {
        lines.push(
          `  ${idx + 1}. @${t.creatorId} → Mục tiêu +${formatDiamonds(t.dailyDiamonds)} KC tối nay (${shortGoal})${liveBadge}`
        );
      }
    });
  }

  // 2. Idols needing LIVE hours/days to unlock Activity Level Up (ZERO extra diamonds needed!)
  // When Realtime is connected: automatically skip idols who already completed >= 60 net mins today!
  const doneTodayLabels: string[] = [];
  const markDoneToday = (creatorId: string, ev: (typeof summary.creatorEvaluations)[number]) => {
    if (doneTodaySkippedIds.includes(creatorId)) return;
    doneTodaySkippedIds.push(creatorId);
    const baseEv = baseEvalById.get(normalizeIdolHandle(creatorId));
    const leveledUp = baseEv && ev.activityLevel > baseEv.activityLevel;
    doneTodayLabels.push(
      leveledUp ? `@${creatorId} (🎉 lên Cấp ${ev.activityLevel}!)` : `@${creatorId}`
    );
  };

  const hourNeedList = summary.creatorEvaluations
    .filter(
      (ev) =>
        ev.nextActivityLevel !== null &&
        (ev.daysToNextActivity > 0 || ev.hoursToNextActivity > 0) &&
        (ev.creator.diamonds >= 1_000 || ev.creator.prevMonthDiamonds >= 20_000)
    )
    .filter((ev) => {
      if (!rtIndex.fresh) return true;
      const cid = normalizeIdolHandle(ev.creator.id);
      const net = reconciled?.netTodayById.get(cid);
      const rt = rtIndex.byId.get(cid);
      const effectiveMins = net ? net.netMinutes : rt?.todayLiveMinutes ?? 0;
      if (effectiveMins >= 60) {
        markDoneToday(ev.creator.id, ev);
        return false;
      }
      return true;
    })
    .map((ev) => {
      const rec = computeDailyLiveRecommendation(
        ev.daysToNextActivity,
        ev.hoursToNextActivity,
        effectiveRemDays
      );
      return { ev, rec };
    })
    .filter((x) => x.ev.daysToNextActivity <= Math.max(remainingDays, 1) && x.rec.targetHours <= 7)
    .sort((a, b) => b.ev.creator.diamonds - a.ev.creator.diamonds);

  if (hourNeedList.length > 0) {
    lines.push('');
    lines.push(`⏱️ 2. IDOL CẦN MỞ LIVE ĐỦ GIỜ (TĂNG CẤP NĂNG ĐỘNG):`);
    hourNeedList.slice(0, 8).forEach(({ ev, rec }) => {
      const totalStr =
        ev.daysToNextActivity > 0
          ? `+${ev.daysToNextActivity}d & +${formatHoursCeil(ev.hoursToNextActivity)}`
          : `+${formatHoursCeil(ev.hoursToNextActivity)}`;
      const cid = normalizeIdolHandle(ev.creator.id);
      const rt = rtIndex.fresh ? rtIndex.byId.get(cid) : undefined;
      const net = reconciled?.netTodayById.get(cid);
      const effectiveMins = net ? net.netMinutes : rt?.todayLiveMinutes ?? 0;
      if (rt && rt.isLive) {
        const left = Math.max(0, 60 - effectiveMins);
        const liveStr =
          left > 0
            ? `🔴 Đang LIVE ${effectiveMins}p — giữ thêm +${left}p chốt ngày`
            : `🔴 Đang LIVE (${formatMinutesShort(effectiveMins)})`;
        lines.push(
          `  ▸ @${ev.creator.id}: ${liveStr} (còn thiếu ${totalStr} → lên Cấp ${ev.nextActivityLevel})`
        );
      } else if (rt && effectiveMins > 0 && effectiveMins < 60) {
        lines.push(
          `  ▸ @${ev.creator.id}: ⚠️ Cần thêm +${60 - effectiveMins}p hôm nay (đã ${effectiveMins}/60p · còn thiếu ${totalStr} → lên Cấp ${ev.nextActivityLevel})`
        );
      } else {
        lines.push(
          `  ▸ @${ev.creator.id}: ${rec.label} (còn thiếu ${totalStr} → lên Cấp ${ev.nextActivityLevel})`
        );
      }
    });
  }

  // 3. Star Creators still building toward 20/20 days
  const starNeedLive = summary.creatorEvaluations.filter((ev) => {
    const eligible =
      (ev.creator.starMaintainEligible || ev.creator.starBreakthroughEligible) &&
      ev.creator.starDays < 20 &&
      20 - ev.creator.starDays <= remainingDays + 2;
    if (!eligible) return false;
    if (rtIndex.fresh) {
      const cid = normalizeIdolHandle(ev.creator.id);
      const net = reconciled?.netTodayById.get(cid);
      const rt = rtIndex.byId.get(cid);
      const effectiveMins = net ? net.netMinutes : rt?.todayLiveMinutes ?? 0;
      if (effectiveMins >= 60) {
        markDoneToday(ev.creator.id, ev);
        return false;
      }
    }
    return true;
  });
  if (starNeedLive.length > 0) {
    lines.push('');
    lines.push(`⭐ 3. NHÓM NGÔI SAO CẦN DUY TRÌ NGÀY LIVE (${starNeedLive.length} Idol):`);
    starNeedLive.slice(0, 6).forEach((ev) => {
      const cid = normalizeIdolHandle(ev.creator.id);
      const rt = rtIndex.fresh ? rtIndex.byId.get(cid) : undefined;
      const net = reconciled?.netTodayById.get(cid);
      const effectiveMins = net ? net.netMinutes : rt?.todayLiveMinutes ?? 0;
      const rtTag = rt?.isLive
        ? ` · 🔴 Đang LIVE ${effectiveMins}p`
        : rt && effectiveMins > 0
        ? ` · đã ${effectiveMins}p (thiếu +${60 - effectiveMins}p)`
        : '';
      lines.push(
        `  ▸ @${ev.creator.id} (${ev.creator.starDays}/20d) → Cần ≥ 1h/ngày & phiên ≥ 25p${rtTag}`
      );
    });
  }

  if (rtIndex.fresh && doneTodayLabels.length > 0) {
    lines.push('');
    lines.push(
      `✅ ĐÃ CHỐT ≥ 60p HÔM NAY (tự ẩn khỏi danh sách nhắc): ${doneTodayLabels.slice(0, 8).join(', ')}${doneTodayLabels.length > 8 ? ` (+${doneTodayLabels.length - 8})` : ''}`
    );
  }

  // Fallback for very early days of the month (Day 1-2 with 0 diamonds yet)
  if (pkTasks.length === 0 && hourNeedList.length === 0 && starNeedLive.length === 0 && doneTodaySkippedIds.length === 0) {
    const bounceOrTop = summary.creatorEvaluations
      .filter((e) => e.creator.prevMonthDiamonds >= 10_000 || e.creator.starMaintainEligible)
      .slice(0, 6);
    lines.push('');
    lines.push(`🚀 KHỞI ĐỘNG ĐẦU THÁNG — NHẮC TOP IDOL MỞ SÓNG SỚM:`);
    bounceOrTop.forEach((ev) => {
      lines.push(
        `  ▸ @${ev.creator.id} (Tháng trước B${ev.creator.prevMonthTier}) → Chốt lịch ≥ 5d/tuần & ≥ 1h/ngày`
      );
    });
  }

  lines.push('');
  lines.push(`═══════════════════`);
  lines.push(`📌 Lưu ý: 1 ngày LIVE hợp lệ cần ≥ 1 giờ (mỗi phiên ≥ 25 phút), chốt lúc 06:59 sáng mai!`);
  lines.push(`🤖 TikTok LIVE KPI Studio`);

  return lines.join('\n').trim();
}

/**
 * Splits a long Zalo message safely along section/line boundaries so EVERY chunk stays strictly
 * <= maxChars (default 1,800 chars, well below Zalo server's ~2,000–3,000 char "Tham số không hợp lệ" limit)
 * and NEVER starts with '#' (safe for shared zalo-gateway selfListen).
 */
export function splitMessageForZalo(rawText: string, maxChars = 1800): string[] {
  const sanitized = String(rawText || '').trim().replace(/^#+/, '📊 ');
  if (!sanitized) return [];
  const limit = Math.max(400, maxChars);
  if (sanitized.length <= limit) return [sanitized];

  const bodyLimit = limit - 32;
  const lines = sanitized.split('\n');
  const chunks: string[] = [];
  let current = '';

  const pushChunk = (txt: string) => {
    const clean = txt.trim().replace(/^#+/, '📊 ');
    if (clean) chunks.push(clean);
  };

  for (const line of lines) {
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length <= bodyLimit) {
      current = candidate;
      continue;
    }
    if (current) {
      pushChunk(current);
      current = '';
    }
    if (line.length <= bodyLimit) {
      current = line;
    } else {
      let rest = line;
      while (rest.length > bodyLimit) {
        pushChunk(rest.slice(0, bodyLimit));
        rest = rest.slice(bodyLimit);
      }
      current = rest;
    }
  }
  if (current) pushChunk(current);

  if (chunks.length > 1) {
    return chunks.map((c, idx) =>
      idx === 0 ? c : `📌 (Tiếp ${idx + 1}/${chunks.length})\n${c}`
    );
  }
  return chunks;
}
