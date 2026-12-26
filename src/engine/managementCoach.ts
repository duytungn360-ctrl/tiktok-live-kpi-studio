import type {
  CreatorKpiEvaluation,
  DailyRealtimeCreatorLedger,
  IdolRealtimeFeedSnapshot,
  IdolRealtimeRecord,
  KeepVsBounceRecommendation,
  ManagementCoachConfig,
  ManagementCoachState,
  MappedIdolPrivateGroup,
  MonthDataset,
} from '../types/kpi';
import {
  DIAMOND_TO_USD,
  TIER_MAINTAIN_RATE,
  TIER_UP_RATE,
  evaluateMonth,
  floorCents,
  formatDiamonds,
  formatHoursCeil,
  formatUsd,
  getMinDiamondsForTier,
  getRemainingDaysUtc,
  getRevenueTier,
} from './kpiEngine';
import {
  indexRealtimeRecords,
  normalizeIdolHandle,
  reconcileDatasetWithRealtime,
} from './realtimeOverlay';
import type { VnNowParts } from './reportBuilder';

export function getDefaultManagementCoachConfig(): ManagementCoachConfig {
  return {
    alertPillarAbsentEnabled: true,
    pillarAbsentDaysThreshold: 2,
    includeKeepVsBounceInMorning: true,
    sprintCountdownEnabled: true,
    sprintCountdownTimes: ['21:00', '23:00'],
    sprintStartDayFromEnd: 7,
    // Safety-first: direct per-idol private group messaging is OFF by default until user reviews & opts in!
    directIdolCoachingEnabled: false,
    enabledIdolIds: [],
    idolGroupOverrides: {},
    personalShortLiveRescue: true,
    personalDailyGoalReminder: true,
    personalReminderTime: '19:30',
    personalMilestoneCongrats: true,
    // Revenue Accelerator Features A/B/D
    liveStruggleAlertEnabled: true,
    liveStruggleMinMinutes: 45,
    liveStruggleMaxKc: 100,
    liveStruggleMinViewers: 5,
    primeStageAlertEnabled: true,
    primeStageTimes: ['20:30', '21:30'],
    leaderboardEnabled: false,
    leaderboardGroupId: '',
    leaderboardGroupName: '',
    leaderboardTime: '23:30',
    contractRenewalAlertEnabled: true,
    forwardViolationToIdolEnabled: true,
  };
}

export function getInitialManagementCoachState(): ManagementCoachState {
  return {
    initializedMilestones: false,
    lastRunDate: null,
    lastAbsentAlertDate: {},
    completedSprintSlotsToday: [],
    personalShortLiveSentToday: [],
    personalDailyGoalSentToday: [],
    personalMilestoneSentKeys: [],
    knownCreatorMilestones: {},
    liveStruggleSentToday: [],
    completedPrimeStageSlotsToday: [],
    lastLeaderboardSentDate: null,
    contractAlertedKeys: [],
    history: [],
  };
}

function stripUsdStrict(text: string): string {
  return text.replace(/\$[\d.,]+/g, '').replace(/\$/g, '').trim();
}

/**
 * Feature ②: Strategic "Kéo Giữ Bậc (2.5% + Domino Quỹ 3) hay Buông làm Bàn Đạp 4% Tháng Sau"
 * Computes exact USD economics for every prevMonthTier >= 2 creator currently below their previous tier.
 */
export function buildTierKeepVsBounceAnalysis(
  dataset: MonthDataset,
  nowDate: Date = new Date()
): KeepVsBounceRecommendation[] {
  const summary = evaluateMonth(dataset);
  const remainingDays = Math.max(1, getRemainingDaysUtc(dataset, nowDate));
  const curRev = getRevenueTier(summary.totalDiamonds, dataset.diamondBenchmark);
  const curCard3Usd = floorCents(summary.totalDiamonds * DIAMOND_TO_USD * curRev.currentRate);

  const out: KeepVsBounceRecommendation[] = [];

  for (const ev of summary.creatorEvaluations) {
    if (ev.creator.prevMonthTier < 2) continue;
    if (ev.currentTier >= ev.creator.prevMonthTier) continue;

    const targetTier = ev.creator.prevMonthTier;
    const targetDiamonds = getMinDiamondsForTier(targetTier);
    const gapDiamonds = Math.max(0, targetDiamonds - ev.creator.diamonds);
    if (gapDiamonds <= 0) continue;

    const dailyNeededDiamonds = Math.ceil(gapDiamonds / remainingDays);
    const directCard1GainUsd = floorCents(targetDiamonds * DIAMOND_TO_USD * TIER_MAINTAIN_RATE);

    // Exact Domino Card 3 impact if pushing this single creator lifts agency across 70%/80%/90%/100%
    const projectedAgencyDiamonds = summary.totalDiamonds + gapDiamonds;
    const nextRev = getRevenueTier(projectedAgencyDiamonds, dataset.diamondBenchmark);
    const nextCard3Usd = floorCents(projectedAgencyDiamonds * DIAMOND_TO_USD * nextRev.currentRate);
    const dominoCard3GainUsd =
      nextRev.currentRate > curRev.currentRate ? Math.max(0, floorCents(nextCard3Usd - curCard3Usd)) : 0;

    const totalRescueValueUsd = floorCents(directCard1GainUsd + dominoCard3GainUsd);
    const nextMonthBounceExtraUsd = floorCents(
      targetDiamonds * DIAMOND_TO_USD * (TIER_UP_RATE - TIER_MAINTAIN_RATE)
    );
    const roiPer1kDiamonds =
      gapDiamonds > 0 ? Math.round((totalRescueValueUsd / (gapDiamonds / 1000)) * 100) / 100 : 0;

    let verdict: KeepVsBounceRecommendation['verdict'];
    let verdictLabel: string;
    let rationale: string;

    if (dailyNeededDiamonds <= 20_000 || (dailyNeededDiamonds <= 32_000 && dominoCard3GainUsd >= 80)) {
      verdict = 'PULL_HARD';
      verdictLabel = '🔥 DỒN LỰC KÉO GIỮ BẬC';
      rationale =
        dominoCard3GainUsd > 0
          ? `Khả thi (~${formatDiamonds(dailyNeededDiamonds)}/ngày) · vừa giữ ${formatUsd(directCard1GainUsd)} Quỹ 1 vừa kéo Domino mở thêm ${formatUsd(dominoCard3GainUsd)} Quỹ 3!`
          : `Khả thi (~${formatDiamonds(dailyNeededDiamonds)}/ngày) · giữ trọn ${formatUsd(directCard1GainUsd)} Quỹ 1 (ROI ${formatUsd(roiPer1kDiamonds)}/1K KC).`;
    } else if (dailyNeededDiamonds <= 42_000 && roiPer1kDiamonds >= 0.45) {
      verdict = 'SELECTIVE';
      verdictLabel = '⚖️ CÂN NHẮC THEO KÈO PK';
      rationale = `Cần ~${formatDiamonds(dailyNeededDiamonds)}/ngày · chỉ đẩy nếu có kèo PK/user mạnh, tránh bơm mồi tốn chi phí.`;
    } else {
      verdict = 'BOUNCE_NEXT_MONTH';
      verdictLabel = '🎯 BUÔNG CÓ CHỦ ĐÍCH — BÀN ĐẠP 4% THÁNG SAU';
      rationale = `Thiếu quá xa (~${formatDiamonds(dailyNeededDiamonds)}/ngày, còn ${remainingDays}d) · không nên cố bơm phí! Giữ ở B${ev.currentTier} để tháng sau bật lại B${targetTier} ăn 4% (lời thêm +${formatUsd(nextMonthBounceExtraUsd)} so với 2.5%).`;
    }

    out.push({
      creatorId: ev.creator.id,
      prevMonthTier: targetTier,
      currentTier: ev.currentTier,
      currentDiamonds: ev.creator.diamonds,
      targetDiamonds,
      gapDiamonds,
      dailyNeededDiamonds,
      directCard1GainUsd,
      dominoCard3GainUsd,
      totalRescueValueUsd,
      nextMonthBounceExtraUsd,
      roiPer1kDiamonds,
      verdict,
      verdictLabel,
      rationale,
    });
  }

  return out.sort((a, b) => b.totalRescueValueUsd - a.totalRescueValueUsd);
}

/**
 * Feature ①: Detects Pillar Idols who have been offline >= threshold days (default 2 days)
 * using live Port 8080 timestamps/offline_text, with 2-day cooldown per idol so management is alerted early!
 */
export interface PillarAbsentItem {
  creatorId: string;
  absentDays: number;
  currentTier: number;
  prevMonthTier: number;
  currentDiamonds: number;
  stakeNote: string;
}

export function detectPillarAbsentAlerts(params: {
  dataset: MonthDataset;
  snapshot: IdolRealtimeFeedSnapshot;
  config: ManagementCoachConfig;
  state: ManagementCoachState;
  vnNow: VnNowParts;
  nowMs?: number;
}): {
  allAbsentPillars: PillarAbsentItem[];
  alertsToSend: Array<{ creatorId: string; summary: string; message: string }>;
} {
  const { dataset, snapshot, config, state, vnNow } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const minDays = Math.max(2, config.pillarAbsentDaysThreshold || 2);

  const byId = new Map<string, IdolRealtimeRecord>();
  for (const r of snapshot.records) byId.set(normalizeIdolHandle(r.creatorId), r);

  const summary = evaluateMonth(dataset);
  const allAbsentPillars: PillarAbsentItem[] = [];
  const alertsToSend: Array<{ creatorId: string; summary: string; message: string }> = [];

  for (const ev of summary.creatorEvaluations) {
    const isPillar =
      ev.creator.diamonds >= 20_000 ||
      ev.creator.prevMonthTier >= 2 ||
      ev.creator.prevMonthDiamonds >= 15_000 ||
      ev.creator.starMaintainEligible;
    if (!isPillar) continue;

    const cid = normalizeIdolHandle(ev.creator.id);
    const rec = byId.get(cid);
    if (!rec) continue;
    if (rec.isLive || rec.todayLiveMinutes > 0) continue;

    let absentDays = 0;
    if (rec.lastLiveEndTs && rec.lastLiveEndTs > 0) {
      const hoursOff = (nowSec - rec.lastLiveEndTs) / 3600;
      if (hoursOff >= minDays * 24 - 4) {
        absentDays = Math.max(minDays, Math.floor((hoursOff + 4) / 24));
      }
    }
    if (absentDays === 0 && typeof rec.offlineDays === 'number' && rec.offlineDays >= minDays) {
      absentDays = rec.offlineDays;
    }
    if (absentDays < minDays) continue;

    const stakeParts: string[] = [];
    if (ev.creator.prevMonthTier >= 2 && ev.currentTier < ev.creator.prevMonthTier) {
      const riskUsd = floorCents(
        getMinDiamondsForTier(ev.creator.prevMonthTier) * DIAMOND_TO_USD * TIER_MAINTAIN_RATE
      );
      stakeParts.push(`đang tụt B${ev.creator.prevMonthTier} → B${ev.currentTier} (nguy cơ mất ${formatUsd(riskUsd)} Quỹ 1)`);
    } else if (ev.nextActivityLevel !== null && ev.daysToNextActivity > 0) {
      stakeParts.push(`còn thiếu +${ev.daysToNextActivity}d lên Cấp ${ev.nextActivityLevel}`);
    }
    if (ev.creator.starMaintainEligible && ev.creator.starDays < 20) {
      stakeParts.push(`Ngôi sao ${ev.creator.starDays}/20d`);
    }
    if (stakeParts.length === 0) {
      stakeParts.push(`đã chạy ${formatDiamonds(ev.creator.diamonds)} KC tháng này`);
    }

    const stakeNote = stakeParts.join(' · ');
    allAbsentPillars.push({
      creatorId: ev.creator.id,
      absentDays,
      currentTier: ev.currentTier,
      prevMonthTier: ev.creator.prevMonthTier,
      currentDiamonds: ev.creator.diamonds,
      stakeNote,
    });

    if (!config.alertPillarAbsentEnabled) continue;

    // 2-day cooldown per idol so we never spam management
    const lastAlertYmd = state.lastAbsentAlertDate[cid];
    if (lastAlertYmd) {
      const daysSinceAlert = Math.round(
        (Date.parse(`${vnNow.dateStr}T00:00:00Z`) - Date.parse(`${lastAlertYmd}T00:00:00Z`)) / 86_400_000
      );
      if (daysSinceAlert < 2) continue;
    }

    const msg = [
      `⚠️ CẢNH BÁO RỚT NHỊP — IDOL TRỤ CỘT NGHỈ ${absentDays} NGÀY (${vnNow.timeStr})`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `• @${ev.creator.id} đã OFF ${absentDays} ngày liên tiếp (${rec.offlineText || `trên ${absentDays * 24}h`}).`,
      `• Hiện tại: ${formatDiamonds(ev.creator.diamonds)} KC · ${ev.creator.validLiveDays}d/${formatHoursCeil(ev.creator.liveHours)} · ${stakeNote}.`,
      `👉 Quản lý gọi/nhắn 1-1 hỏi thăm sức khỏe & kéo lịch mở sóng lại ngay kẻo tụt bậc cuối tháng nhé!`,
    ].join('\n');

    alertsToSend.push({
      creatorId: ev.creator.id,
      summary: `@${ev.creator.id} nghỉ ${absentDays} ngày (${stakeNote})`,
      message: msg,
    });
  }

  return { allAbsentPillars, alertsToSend };
}

/**
 * Feature ④: Final-7-Days Card 3 Sprint Countdown + Keep-vs-Bounce Strategic Briefing
 * Sent to Management Group (TIK TĂNG TRƯỞNG) — includes exact USD & Domino PK targets!
 */
export function buildFinalSprintCountdownMessage(params: {
  dataset: MonthDataset;
  snapshot?: IdolRealtimeFeedSnapshot | null;
  dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
  vnNow: VnNowParts;
  nowDate?: Date;
}): string {
  const { dataset, snapshot, dailyLedger, vnNow } = params;
  const nowDate = params.nowDate ?? new Date();
  const rtIndex = indexRealtimeRecords(snapshot, 20 * 60_000, nowDate.getTime());
  const reconciled = rtIndex.fresh
    ? reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
        nowDate,
        dailyLedger,
        fetchedAtVn: snapshot?.fetchedAtVn,
      })
    : null;
  const effDataset = reconciled ? reconciled.dataset : dataset;
  const summary = evaluateMonth(effDataset);
  const remainingDays = Math.max(1, getRemainingDaysUtc(effDataset, nowDate));
  const curRev = getRevenueTier(summary.totalDiamonds, effDataset.diamondBenchmark);

  // Next Card 3 milestone
  const nextCard3Tier = curRev.nextTier;
  const curCard3Usd = floorCents(summary.totalDiamonds * DIAMOND_TO_USD * curRev.currentRate);

  const lines: string[] = [];
  lines.push(`🏁 CHIẾN LƯỢC CHỐT THÁNG & ĐẾM NGƯỢC QUỸ 3 (${vnNow.timeStr})`);
  lines.push(`🗓️ ${vnNow.displayDate} · ⏳ Còn ${remainingDays} ngày cuối tháng (${effDataset.label})`);
  if (reconciled) {
    lines.push(`⚡ ${reconciled.meta.summaryLine}`);
  }
  lines.push(`═══════════════════`);
  lines.push('');

  // 1. Card 3 Countdown
  lines.push(`💎 1. ĐẾM NGƯỢC QUỸ 3 (DOANH THU TOÀN ĐẠI LÝ):`);
  lines.push(
    `• Hiện tại: ${formatDiamonds(summary.totalDiamonds)} / ${formatDiamonds(effDataset.diamondBenchmark)} KC (${summary.benchmarkProgressPct.toFixed(1)}%) → Quỹ 3 đang đạt ${formatUsd(curCard3Usd)} (${(curRev.currentRate * 100).toFixed(0)}%)`
  );
  if (nextCard3Tier) {
    const targetKc = Math.ceil(effDataset.diamondBenchmark * nextCard3Tier.pct);
    const gapKc = Math.max(0, targetKc - summary.totalDiamonds);
    const unlockedUsd = floorCents(targetKc * DIAMOND_TO_USD * nextCard3Tier.rate);
    const gainUsd = floorCents(unlockedUsd - curCard3Usd);
    const perDay = Math.ceil(gapKc / remainingDays);
    lines.push(
      `• Mốc kế tiếp ${Math.round(nextCard3Tier.pct * 100)}% (${formatDiamonds(targetKc)} KC): thiếu ${formatDiamonds(gapKc)} KC (~${formatDiamonds(perDay)}/ngày) → NỔ THÊM +${formatUsd(gainUsd)} (tổng Quỹ 3 lên ${formatUsd(unlockedUsd)})!`
    );
  } else {
    lines.push(`• 🏆 Đã chạm trần Quỹ 3 cao nhất (${(curRev.currentRate * 100).toFixed(0)}%)!`);
  }

  // 2. Top 3 High-ROI Retroactive 4% Tier-Up Domino Candidates
  // STRICT Backstage rule: ONLY Idols currently < 4% whose nextTier > prevMonthTier trigger a retroactive jump (0%->4% or 2.5%->4%)!
  const highRoiUps = summary.creatorEvaluations
    .map((ev) => {
      if (ev.tierRate >= TIER_UP_RATE) return null; // Already earning 4% on every diamond — no retroactive jump!
      const nextTier = Math.max(ev.currentTier + 1, 2);
      if (nextTier > 10) return null;
      if (nextTier <= ev.creator.prevMonthTier) return null; // Dropped pillar -> handled in Keep-vs-Bounce below
      const targetKc = getMinDiamondsForTier(nextTier);
      const gap = Math.max(0, targetKc - ev.creator.diamonds);
      if (gap <= 0 || gap > 120_000) return null;
      const newBonus = floorCents(targetKc * DIAMOND_TO_USD * TIER_UP_RATE);
      const gainUsd = Math.max(0, floorCents(newBonus - ev.tierBonus));
      const roi = gainUsd / (gap / 1000);
      const jumpLabel = ev.tierRate === 0 ? '0%→4%' : '2.5%→4%';
      const gateNote = ev.meetsActivityGate
        ? ''
        : ` [cần đủ ${ev.requiredTierDays}d/${formatHoursCeil(ev.requiredTierHours)}]`;
      return { ev, nextTier, gap, gainUsd, roi, jumpLabel, gateNote };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.roi - a.roi)
    .slice(0, 3);

  if (highRoiUps.length > 0) {
    lines.push('');
    lines.push(`🚀 2. MỎ VÀNG HỒI TỐ 4% (ĐẨY 1 KÈO PK ĂN ĐÔI QUỸ 1 + QUỸ 3):`);
    highRoiUps.forEach((x, idx) => {
      const rt = rtIndex.fresh ? rtIndex.byId.get(normalizeIdolHandle(x.ev.creator.id)) : undefined;
      const liveTag = rt?.isLive ? ' [🔴 Đang LIVE]' : '';
      lines.push(
        `  ${idx + 1}. @${x.ev.creator.id} → thiếu ${formatDiamonds(x.gap)} KC lên B${x.nextTier} (${x.jumpLabel}, +${formatUsd(x.gainUsd)} · ROI ${formatUsd(x.roi)}/1K KC)${x.gateNote}${liveTag}`
      );
    });
  }

  // 3. Keep vs Bounce Strategy
  const keepVsBounce = buildTierKeepVsBounceAnalysis(effDataset, nowDate);
  if (keepVsBounce.length > 0) {
    lines.push('');
    lines.push(`⚖️ 3. CHIẾN THUẬT KÉO GIỮ BẬC HAY BUÔNG LÀM BÀN ĐẠP 4%:`);
    keepVsBounce.slice(0, 4).forEach((item) => {
      lines.push(
        `  ▸ @${item.creatorId} (B${item.prevMonthTier} → đang B${item.currentTier}, thiếu ${formatDiamonds(item.gapDiamonds)} KC): ${item.verdictLabel}`
      );
      lines.push(`     ${item.rationale}`);
    });
  }

  // 4. Free Money (Activity Level Up needing ONLY <= 4 days, ZERO extra diamonds!)
  const freeMoney = summary.creatorEvaluations
    .filter(
      (ev) =>
        ev.nextActivityLevel !== null &&
        ev.creator.diamonds >= 15_000 &&
        ev.daysToNextActivity > 0 &&
        ev.daysToNextActivity <= Math.min(4, remainingDays) &&
        ev.hoursToNextActivity <= ev.daysToNextActivity * 3
    )
    .sort((a, b) => b.creator.diamonds - a.creator.diamonds)
    .slice(0, 4);

  if (freeMoney.length > 0) {
    lines.push('');
    lines.push(`💰 4. TIỀN MIỄN PHÍ (CHỈ CẦN THÊM NGÀY LIVE — KHÔNG CẦN THÊM KC):`);
    freeMoney.forEach((ev) => {
      const hrPart = ev.hoursToNextActivity > 0 ? ` & +${formatHoursCeil(ev.hoursToNextActivity)}` : '';
      lines.push(
        `  ▸ @${ev.creator.id}: chỉ thiếu +${ev.daysToNextActivity}d${hrPart} → lên Cấp ${ev.nextActivityLevel}`
      );
    });
  }

  lines.push('');
  lines.push(`═══════════════════`);
  lines.push(`🤖 Trợ Lý Chiến Lược · TikTok LIVE KPI Studio`);
  return lines.join('\n').trim();
}

/**
 * Builds a warm, strictly USD-free personal coaching message for an individual idol.
 */
export function buildPersonalIdolGoalMessage(
  ev: CreatorKpiEvaluation,
  remainingDays: number,
  netTodayMins = 0
): { goalSummary: string; message: string } | null {
  const id = ev.creator.id;
  if (netTodayMins >= 60) return null;

  // Priority 1: Short-LIVE partial progress today (1..59 mins)
  if (netTodayMins > 0 && netTodayMins < 60) {
    const missing = 60 - netTodayMins;
    const goalSummary = `Đã live ${netTodayMins}/60p (thiếu +${missing}p chốt ngày)`;
    const msg = stripUsdStrict(
      `Chào em @${id} 👋 Hôm nay em đã mở LIVE được ${netTodayMins}/60 phút rồi đó — cố mở thêm khoảng ${missing + 2} phút nữa trước 06:59 sáng mai để chốt tròn 1 ngày hợp lệ kẻo phí buổi LIVE hôm nay nhé! 💪`
    );
    return { goalSummary, message: msg };
  }

  // Priority 2: Close to Activity Level Up (needs <= remainingDays)
  if (
    ev.nextActivityLevel !== null &&
    (ev.daysToNextActivity > 0 || ev.hoursToNextActivity > 0) &&
    ev.daysToNextActivity <= Math.max(remainingDays, 1) &&
    (ev.creator.diamonds >= 1_000 || ev.creator.prevMonthDiamonds >= 10_000)
  ) {
    const daysText =
      ev.daysToNextActivity === 1
        ? 'đúng 1 buổi LIVE đủ 1 tiếng nữa'
        : ev.daysToNextActivity > 1
        ? `${ev.daysToNextActivity} ngày LIVE nữa`
        : `${formatHoursCeil(ev.hoursToNextActivity)} LIVE nữa`;
    const extraHr =
      ev.daysToNextActivity > 0 && ev.hoursToNextActivity > ev.daysToNextActivity
        ? ` (tổng thiếu ${formatHoursCeil(ev.hoursToNextActivity)})`
        : '';
    const goalSummary = `Thiếu +${ev.daysToNextActivity}d${ev.hoursToNextActivity > 0 ? ` & +${formatHoursCeil(ev.hoursToNextActivity)}` : ''} lên Cấp ${ev.nextActivityLevel}`;
    const msg = stripUsdStrict(
      `Chào em @${id} 🌟 Hôm nay cố gắng mở LIVE đủ 1 tiếng nhé — chỉ còn ${daysText}${extraHr} là em đạt mốc Cấp ${ev.nextActivityLevel} Năng động rồi! Cần team hỗ trợ ghép kèo PK hay thẻ đẩy view cứ nhắn anh nhé 💪`
    );
    return { goalSummary, message: msg };
  }

  // Priority 3: Star Creator maintaining 20 days
  if (
    (ev.creator.starMaintainEligible || ev.creator.starBreakthroughEligible) &&
    ev.creator.starDays < 20
  ) {
    const leftDays = 20 - ev.creator.starDays;
    const goalSummary = `Ngôi sao ${ev.creator.starDays}/20d (thiếu +${leftDays}d)`;
    const msg = stripUsdStrict(
      `Chào em @${id} ⭐ Hôm nay lên sóng đủ 1 tiếng (mỗi phiên ≥ 25 phút) để giữ mạch Nhãn Ngôi sao nhé — hiện em đạt ${ev.creator.starDays}/20 ngày rồi, cố lên nha! 🔥`
    );
    return { goalSummary, message: msg };
  }

  // Priority 4: Pillar / Tier-push idol
  if (ev.creator.diamonds >= 20_000 || ev.creator.prevMonthTier >= 2) {
    const targetTier = Math.max(ev.creator.prevMonthTier, ev.currentTier + 1, 2);
    const targetKc = getMinDiamondsForTier(targetTier);
    const gap = Math.max(0, targetKc - ev.creator.diamonds);
    const dailyKc = Math.ceil(gap / Math.max(1, remainingDays));
    const goalSummary =
      gap > 0
        ? `Mục tiêu B${targetTier} (còn ${formatDiamonds(gap)} KC · ~${formatDiamonds(dailyKc)}/ngày)`
        : `Giữ vững phong độ B${ev.currentTier}`;
    const msg = stripUsdStrict(
      gap > 0
        ? `Chào em @${id} 🔥 Tối nay lên sóng khung giờ vàng (20h–23h30) cùng team nhé — mục tiêu nhẹ khoảng +${formatDiamonds(dailyKc)} KC mỗi ngày là chạm đẹp mốc Bậc ${targetTier} tháng này! Cần ghép kèo PK báo anh hỗ trợ ngay nha 💪`
        : `Chào em @${id} 🔥 Tối nay lên sóng giữ nhiệt khung giờ vàng cùng team nhé — cần ghép kèo PK hay thẻ đẩy view cứ báo anh hỗ trợ ngay!`
    );
    return { goalSummary, message: msg };
  }

  return null;
}

/**
 * Resolves every active agency idol's private Zalo group mapping with HARD SAFETY ISOLATION:
 * - NEVER allows managementGroupId to be treated as an idol's private group.
 * - Flags any group shared by > 1 idol as unsafe (shared agency group) unless explicitly overridden.
 */
export function resolveMappedIdolPrivateGroups(params: {
  dataset: MonthDataset;
  snapshot?: IdolRealtimeFeedSnapshot | null;
  dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
  coachConfig: ManagementCoachConfig;
  managementGroupId: string;
  nowDate?: Date;
}): MappedIdolPrivateGroup[] {
  const { dataset, snapshot, dailyLedger, coachConfig, managementGroupId } = params;
  const nowDate = params.nowDate ?? new Date();
  const mgmtGid = String(managementGroupId || '').trim();
  const rtIndex = indexRealtimeRecords(snapshot, 60 * 60_000, nowDate.getTime());
  const reconciled = rtIndex.fresh
    ? reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
        nowDate,
        dailyLedger,
        fetchedAtVn: snapshot?.fetchedAtVn,
      })
    : null;
  const effDataset = reconciled ? reconciled.dataset : dataset;
  const summary = evaluateMonth(effDataset);
  const remainingDays = Math.max(1, getRemainingDaysUtc(effDataset, nowDate));

  // Count how many idols share each Port-8080 group ID so shared agency groups are NEVER misclassified as 1-1 private groups!
  const groupShareCount = new Map<string, number>();
  for (const r of rtIndex.byId.values()) {
    const gid = String(r.zaloGroupId || '').trim();
    if (gid) groupShareCount.set(gid, (groupShareCount.get(gid) || 0) + 1);
  }

  const optedInSet = new Set((coachConfig.enabledIdolIds || []).map(normalizeIdolHandle));
  const list: MappedIdolPrivateGroup[] = [];

  for (const ev of summary.creatorEvaluations) {
    const cid = normalizeIdolHandle(ev.creator.id);
    const rt = rtIndex.byId.get(cid);
    const override = coachConfig.idolGroupOverrides?.[cid];
    const isRelevant =
      ev.creator.diamonds > 0 ||
      ev.creator.validLiveDays > 0 ||
      ev.creator.prevMonthDiamonds >= 5_000 ||
      Boolean(override?.groupId) ||
      Boolean(rt?.zaloGroupId);
    if (!isRelevant) continue;

    let groupId = '';
    let groupName = '';
    let source: MappedIdolPrivateGroup['source'] = 'none';
    if (override && override.groupId.trim()) {
      groupId = override.groupId.trim();
      groupName = override.groupName.trim() || groupId;
      source = 'override';
    } else if (rt && rt.zaloGroupId) {
      groupId = rt.zaloGroupId.trim();
      groupName = rt.zaloGroupName?.trim() || groupId;
      source = 'idol_web';
    }

    let isSafePrivateGroup = false;
    let unsafeReason: string | undefined;
    if (!groupId) {
      unsafeReason = 'Chưa có nhóm Zalo riêng (có thể nhập Group ID riêng bên cạnh)';
    } else if (mgmtGid && groupId === mgmtGid) {
      unsafeReason = 'Trùng nhóm quản lý chung (đã khóa an toàn)';
    } else if (source === 'idol_web' && (groupShareCount.get(groupId) || 0) > 1) {
      unsafeReason = `Nhóm chung (${groupShareCount.get(groupId)} Idol) — khóa an toàn, hãy gán nhóm riêng 1-1`;
    } else {
      isSafePrivateGroup = true;
    }

    const netMins = reconciled?.netTodayById.get(cid)?.netMinutes ?? rt?.todayLiveMinutes ?? 0;
    const goalInfo = buildPersonalIdolGoalMessage(ev, remainingDays, netMins);

    list.push({
      creatorId: cid,
      displayId: ev.creator.id,
      groupId,
      groupName,
      source,
      isSafePrivateGroup,
      unsafeReason,
      optedIn: isSafePrivateGroup && optedInSet.has(cid),
      goalSummary:
        goalInfo?.goalSummary ||
        (netMins >= 60 ? `✅ Đã đủ ${netMins}p hôm nay` : `B${ev.currentTier} · ${ev.creator.validLiveDays}d`),
      sampleMessage:
        goalInfo?.message ||
        stripUsdStrict(
          `Chào em @${ev.creator.id} 🌟 Hôm nay cố gắng mở LIVE đều lịch cùng team nhé, cần hỗ trợ ghép kèo PK hay thẻ đẩy view cứ nhắn anh!`
        ),
    });
  }

  return list.sort((a, b) => {
    if (a.isSafePrivateGroup !== b.isSafePrivateGroup) return a.isSafePrivateGroup ? -1 : 1;
    const evA = summary.creatorEvaluations.find((e) => normalizeIdolHandle(e.creator.id) === a.creatorId);
    const evB = summary.creatorEvaluations.find((e) => normalizeIdolHandle(e.creator.id) === b.creatorId);
    return (evB?.creator.diamonds ?? 0) - (evA?.creator.diamonds ?? 0);
  });
}

export interface PendingDirectIdolMessage {
  kind: 'personal_short_live' | 'personal_daily_goal' | 'personal_milestone_win';
  creatorId: string;
  targetGroupId: string;
  targetGroupName: string;
  dedupKey: string;
  summary: string;
  message: string;
}

/**
 * Feature ③: Evaluates personal USD-free Zalo messages ONLY for opted-in idols with verified
 * SAFE private Zalo groups (NEVER touches managementGroupId or unapproved shared groups!).
 */
export function evaluateDirectIdolCoaching(params: {
  dataset: MonthDataset;
  snapshot: IdolRealtimeFeedSnapshot;
  dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
  coachConfig: ManagementCoachConfig;
  coachState: ManagementCoachState;
  managementGroupId: string;
  vnNow: VnNowParts;
  nowMs?: number;
  allowDailyReminderNow?: boolean;
}): {
  messages: PendingDirectIdolMessage[];
  nextKnownMilestones: ManagementCoachState['knownCreatorMilestones'];
  wasBaselineInit: boolean;
} {
  const {
    dataset,
    snapshot,
    dailyLedger,
    coachConfig,
    coachState,
    managementGroupId,
    vnNow,
    allowDailyReminderNow,
  } = params;
  const nowMs = params.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const nowDate = new Date(nowMs);

  const rtIndex = indexRealtimeRecords(snapshot, 15 * 60_000, nowMs);
  const reconciled = reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
    nowDate,
    dailyLedger,
    fetchedAtVn: snapshot.fetchedAtVn,
  });
  const summary = evaluateMonth(reconciled.dataset);
  const remainingDays = Math.max(1, getRemainingDaysUtc(reconciled.dataset, nowDate));

  // Always maintain milestone baseline cleanly so turning ON direct coaching NEVER spams old achievements!
  const nextKnownMilestones: ManagementCoachState['knownCreatorMilestones'] = {
    ...(coachState.knownCreatorMilestones || {}),
  };
  const wasBaselineInit = !coachState.initializedMilestones;

  const evalById = new Map<string, CreatorKpiEvaluation>();
  for (const ev of summary.creatorEvaluations) {
    const cid = normalizeIdolHandle(ev.creator.id);
    evalById.set(cid, ev);
  }

  const mapped = resolveMappedIdolPrivateGroups({
    dataset,
    snapshot,
    dailyLedger,
    coachConfig,
    managementGroupId,
    nowDate,
  });

  const isSameDay = coachState.lastRunDate === vnNow.dateStr;
  const shortSent = new Set(isSameDay ? coachState.personalShortLiveSentToday : []);
  const dailySent = new Set(isSameDay ? coachState.personalDailyGoalSentToday : []);
  const milestoneSent = new Set(coachState.personalMilestoneSentKeys || []);

  const messages: PendingDirectIdolMessage[] = [];

  for (const ev of summary.creatorEvaluations) {
    const cid = normalizeIdolHandle(ev.creator.id);
    const prevKnown = nextKnownMilestones[cid];
    const prevSameMonth = prevKnown && prevKnown.month === dataset.month;

    const targetMap = mapped.find((m) => m.creatorId === cid);
    const canSendToThisIdol =
      coachConfig.directIdolCoachingEnabled &&
      Boolean(targetMap && targetMap.isSafePrivateGroup && targetMap.optedIn);

    // 1. Milestone Celebration (only after baseline initialized & strictly NEW higher tier or activity level in same month!)
    if (!wasBaselineInit && prevSameMonth && canSendToThisIdol && coachConfig.personalMilestoneCongrats && targetMap) {
      if (ev.currentTier > prevKnown.tier && ev.currentTier >= 2) {
        const mKey = `${dataset.month}_${cid}_tier${ev.currentTier}`;
        if (!milestoneSent.has(mKey)) {
          milestoneSent.add(mKey);
          messages.push({
            kind: 'personal_milestone_win',
            creatorId: ev.creator.id,
            targetGroupId: targetMap.groupId,
            targetGroupName: targetMap.groupName,
            dedupKey: mKey,
            summary: `🎉 Chúc mừng @${ev.creator.id} lên Bậc ${ev.currentTier} (nhóm riêng)`,
            message: stripUsdStrict(
              `🎉 Chúc mừng @${ev.creator.id} vừa chính thức chinh phục mốc Bậc ${ev.currentTier} tháng này nhé! Quá đỉnh luôn — tiếp tục giữ lửa để bứt phá tiếp nha em! 🔥👏`
            ),
          });
        }
      } else if (ev.activityLevel > prevKnown.activityLevel && ev.activityLevel >= 1) {
        const mKey = `${dataset.month}_${cid}_act${ev.activityLevel}`;
        if (!milestoneSent.has(mKey)) {
          milestoneSent.add(mKey);
          messages.push({
            kind: 'personal_milestone_win',
            creatorId: ev.creator.id,
            targetGroupId: targetMap.groupId,
            targetGroupName: targetMap.groupName,
            dedupKey: mKey,
            summary: `🎉 Chúc mừng @${ev.creator.id} đạt Cấp ${ev.activityLevel} Năng động (nhóm riêng)`,
            message: stripUsdStrict(
              `🎉 Chúc mừng @${ev.creator.id} vừa chốt thành công mốc Cấp ${ev.activityLevel} Năng động tháng này nhé! Chăm chỉ quá tuyệt vời — giữ đều lịch LIVE để tiến tiếp mốc mới nha em! 🌟👏`
            ),
          });
        }
      }
    }

    // Update known milestone monotonically within same month
    nextKnownMilestones[cid] = {
      month: dataset.month,
      tier: prevSameMonth ? Math.max(prevKnown.tier, ev.currentTier) : ev.currentTier,
      activityLevel: prevSameMonth
        ? Math.max(prevKnown.activityLevel, ev.activityLevel)
        : ev.activityLevel,
    };

    if (!canSendToThisIdol || !targetMap) continue;
    const rec = rtIndex.byId.get(cid);
    if (!rec) continue;
    const netMins = reconciled.netTodayById.get(cid)?.netMinutes ?? rec.todayLiveMinutes;

    // 2. Personal Short-LIVE Drop Rescue (20..59 net mins, offline 3m..2h, valid lastLiveEndTs)
    if (
      coachConfig.personalShortLiveRescue &&
      !rec.isLive &&
      rec.lastLiveEndTs !== null &&
      netMins >= 20 &&
      netMins < 60 &&
      !shortSent.has(cid)
    ) {
      const endedAgoSec = nowSec - rec.lastLiveEndTs;
      if (endedAgoSec >= 180 && endedAgoSec <= 2 * 3600) {
        const missing = 60 - netMins;
        shortSent.add(cid);
        messages.push({
          kind: 'personal_short_live',
          creatorId: ev.creator.id,
          targetGroupId: targetMap.groupId,
          targetGroupName: targetMap.groupName,
          dedupKey: cid,
          summary: `🚨 Nhắc riêng @${ev.creator.id} mở bù +${missing}p (đang ${netMins}/60p)`,
          message: stripUsdStrict(
            `Chào em @${ev.creator.id} 👋 Phiên LIVE hôm nay em mới đạt ${netMins}/60 phút thôi đó — mở LIVE thêm khoảng ${missing + 2} phút nữa trước 06:59 sáng mai để chốt tròn 1 ngày hợp lệ kẻo phí buổi LIVE hôm nay nhé! 💪`
          ),
        });
      }
    }

    // 3. Daily Personal Goal Reminder (1x/day at personalReminderTime, ONLY if !isLive, netMins < 60, and not already reminded via short-live today!)
    if (
      allowDailyReminderNow &&
      coachConfig.personalDailyGoalReminder &&
      !rec.isLive &&
      netMins < 60 &&
      !shortSent.has(cid) &&
      !dailySent.has(cid)
    ) {
      const goalInfo = buildPersonalIdolGoalMessage(ev, remainingDays, netMins);
      if (goalInfo) {
        dailySent.add(cid);
        messages.push({
          kind: 'personal_daily_goal',
          creatorId: ev.creator.id,
          targetGroupId: targetMap.groupId,
          targetGroupName: targetMap.groupName,
          dedupKey: cid,
          summary: `🎯 Nhắc mục tiêu ngày riêng @${ev.creator.id} (${goalInfo.goalSummary})`,
          message: goalInfo.message,
        });
      }
    }
  }

  return {
    messages,
    nextKnownMilestones,
    wasBaselineInit,
  };
}
