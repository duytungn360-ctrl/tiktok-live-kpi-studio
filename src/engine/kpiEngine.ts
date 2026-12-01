import type {
  AgencyKpiSummary,
  CreatorKpiEvaluation,
  CreatorMonthRecord,
  DailyLogEntry,
  DailySeriesPoint,
  MonthDataset,
} from '../types/kpi';

export const DIAMOND_TO_USD = 0.01;

// Card 1: Bậc Kim cương [VN] 2026 Fee Policy
export const TIER_THRESHOLDS = [
  { tier: 1, minDiamonds: 0 },
  { tier: 2, minDiamonds: 80_000 },
  { tier: 3, minDiamonds: 200_000 },
  { tier: 4, minDiamonds: 300_000 },
  { tier: 5, minDiamonds: 500_000 },
  { tier: 6, minDiamonds: 700_000 },
  { tier: 7, minDiamonds: 1_000_000 },
  { tier: 8, minDiamonds: 1_600_000 },
  { tier: 9, minDiamonds: 2_500_000 },
  { tier: 10, minDiamonds: 5_000_000 },
] as const;

export const TIER_UP_RATE = 0.04;
export const TIER_MAINTAIN_RATE = 0.025;
export const TIER_MIN_VALID_DAYS = 7;
export const TIER_MIN_LIVE_HOURS = 15;

// Card 2: Thưởng khích lệ năng động (full month 30-day baseline)
export const ACTIVITY_TIERS = [
  { level: 1, minDiamonds: 100, days: 8, hours: 25, rate: 0.005 },
  { level: 2, minDiamonds: 100, days: 15, hours: 45, rate: 0.01 },
  { level: 3, minDiamonds: 100, days: 18, hours: 70, rate: 0.015 },
  { level: 4, minDiamonds: 100, days: 20, hours: 90, rate: 0.02 },
  { level: 5, minDiamonds: 100, days: 22, hours: 110, rate: 0.025 },
] as const;

// Card 3: Thưởng khích lệ gia tăng doanh thu (Agency Benchmark %)
export const REVENUE_TIERS = [
  { level: 1, pct: 0.7, rate: 0.02 },
  { level: 2, pct: 0.8, rate: 0.04 },
  { level: 3, pct: 0.9, rate: 0.07 },
  { level: 4, pct: 1.0, rate: 0.1 },
  { level: 5, pct: 1.1, rate: 0.12 },
  { level: 6, pct: 1.2, rate: 0.13 },
  { level: 7, pct: 1.4, rate: 0.15 },
] as const;

// Regional Star Creator Incentives (Cards 4-7)
export const STAR_MAINTAIN_RATE = 0.02;
export const ACTIVE_INTERACTION_RATE = 0.01;
export const CONSISTENT_PRESENCE_RATE = 0.005;
export const STAR_BREAKTHROUGH_RATE = 0.01;
export const STAR_REQUIRED_DAYS = 20;

export function floorCents(value: number): number {
  return Math.floor(value * 100 + 1e-9) / 100;
}

export function getTierForDiamonds(diamonds: number): number {
  let tier = 1;
  for (const t of TIER_THRESHOLDS) {
    if (diamonds >= t.minDiamonds) {
      tier = t.tier;
    }
  }
  return tier;
}

export function getMinDiamondsForTier(tier: number): number {
  const found = TIER_THRESHOLDS.find((t) => t.tier === tier);
  return found ? found.minDiamonds : 0;
}

export function getProratedTierActivityGate(eligibleDays: number, daysInMonth = 30) {
  const ratio = Math.min(1, Math.max(0, eligibleDays) / Math.max(1, daysInMonth));
  if (ratio >= 0.999) {
    return { days: TIER_MIN_VALID_DAYS, hours: TIER_MIN_LIVE_HOURS };
  }
  // Verified against live Backstage Card 1: 27/30 -> 7d/13h30m; 6/30 -> 2d/3h
  return {
    days: Math.max(1, Math.ceil(TIER_MIN_VALID_DAYS * ratio - 1e-9)),
    hours: Math.round(TIER_MIN_LIVE_HOURS * 60 * ratio) / 60,
  };
}

export function getProratedActivityThresholds(eligibleDays: number, daysInMonth = 30) {
  const ratio = Math.min(1, Math.max(0, eligibleDays) / Math.max(1, daysInMonth));
  return ACTIVITY_TIERS.map((t) => {
    if (ratio >= 0.999) {
      return { level: t.level, days: t.days, hours: t.hours, rate: t.rate };
    }
    // Verified against live Backstage Card 2:
    // Days use Math.ceil (e.g., 27/30*8=7.2->8d, 11/30*20=7.33->8d, 6/30*8=1.6->2d)
    // Hours scale proportionally to exact minutes (e.g., 11/30*25h=550m, 11/30*45h=990m, 11/30*70h=1540m)
    return {
      level: t.level,
      days: Math.max(1, Math.ceil(t.days * ratio - 1e-9)),
      hours: Math.round(t.hours * 60 * ratio) / 60,
      rate: t.rate,
    };
  });
}

/**
 * Computes exact remaining LIVE days in UTC+0 for the dataset month.
 * TikTok LIVE Backstage resets days strictly at 00:00 UTC+0 (= 07:00 VN).
 * - If now is before 16:00 UTC (before 23:00 VN), today's UTC day still has >= 8h to earn a valid day.
 * - If now is >= 16:00 UTC (23:00–06:59 VN), today's UTC day is closing, so count full remaining days (min 1 on final day).
 */
export function getRemainingDaysUtc(dataset: MonthDataset, now: Date = new Date()): number {
  const utcYear = now.getUTCFullYear();
  const utcMonth = String(now.getUTCMonth() + 1).padStart(2, '0');
  const utcMonthKey = `${utcYear}-${utcMonth}`;

  if (dataset.month < utcMonthKey) return 0;
  if (dataset.month > utcMonthKey) return dataset.daysInMonth;

  const utcDay = now.getUTCDate();
  const utcHour = now.getUTCHours();
  if (utcHour < 16) {
    return Math.max(1, dataset.daysInMonth - utcDay + 1);
  }
  return Math.max(1, dataset.daysInMonth - utcDay);
}

export function getRevenueTier(totalDiamonds: number, benchmark: number) {
  const pct = benchmark > 0 ? totalDiamonds / benchmark : 0;
  let currentLevel = 0;
  let currentRate = 0;
  for (const rt of REVENUE_TIERS) {
    if (pct >= rt.pct - 1e-9) {
      currentLevel = rt.level;
      currentRate = rt.rate;
    }
  }
  const nextTier = REVENUE_TIERS.find((rt) => rt.level === currentLevel + 1) ?? null;
  const nextThresholdDiamonds = nextTier ? Math.ceil(benchmark * nextTier.pct) : null;
  const diamondsToNext =
    nextThresholdDiamonds !== null ? Math.max(0, nextThresholdDiamonds - totalDiamonds) : 0;

  return {
    pct,
    currentLevel,
    currentRate,
    nextTier,
    nextThresholdDiamonds,
    diamondsToNext,
  };
}

export function aggregateCreatorFromDailyLogs(
  creator: CreatorMonthRecord,
  dailyLogs: DailyLogEntry[]
): CreatorMonthRecord {
  const logs = dailyLogs.filter((l) => l.creatorId === creator.id);
  if (logs.length === 0 || creator.syncFromDaily === false) {
    return creator;
  }
  const diamonds = logs.reduce((s, l) => s + l.diamonds, 0);
  const battleDiamonds = logs.reduce((s, l) => s + l.battleDiamonds, 0);
  const liveHours = Math.round(logs.reduce((s, l) => s + l.liveHours, 0) * 1000) / 1000;
  const validLiveDays = logs.filter((l) => l.isValidDay).length;
  const starDays = logs.filter((l) => l.isStarDay).length;
  const activeInteractionDays = logs.filter((l) => l.isActiveInteractionDay).length;
  const consistentPresenceDays = logs.filter((l) => l.isConsistentPresenceDay).length;

  return {
    ...creator,
    diamonds,
    battleDiamonds,
    liveHours,
    validLiveDays,
    starDays,
    activeInteractionDays,
    consistentPresenceDays,
  };
}

export function evaluateCreator(
  creator: CreatorMonthRecord,
  agencyRevenueRate: number,
  daysInMonth = 30
): CreatorKpiEvaluation {
  const grossUsd = creator.diamonds * DIAMOND_TO_USD;

  // Card 1: Tier-up / Tier Maintenance (with official eligibleDays proration!)
  const currentTier = getTierForDiamonds(creator.diamonds);
  const tierGate = getProratedTierActivityGate(creator.eligibleDays, daysInMonth);
  const meetsActivityGate =
    creator.validLiveDays >= tierGate.days && creator.liveHours >= tierGate.hours - 1e-6;

  let tierStatus: CreatorKpiEvaluation['tierStatus'] = 'tier1_base';
  let tierRate = 0;

  if (!meetsActivityGate) {
    tierStatus = creator.prevMonthTier >= 2 ? 'ineligible_activity' : 'tier1_base';
    tierRate = 0;
  } else if (currentTier > creator.prevMonthTier) {
    tierStatus = 'upgraded';
    tierRate = TIER_UP_RATE;
  } else if (currentTier === creator.prevMonthTier && currentTier >= 2) {
    if (currentTier === 10 && creator.prevMonthDiamonds > 0) {
      const maintained80 = creator.diamonds >= creator.prevMonthDiamonds * 0.8;
      tierStatus = maintained80 ? 'maintained' : 'dropped';
      tierRate = maintained80 ? TIER_MAINTAIN_RATE : 0;
    } else {
      tierStatus = 'maintained';
      tierRate = TIER_MAINTAIN_RATE;
    }
  } else if (currentTier < creator.prevMonthTier) {
    tierStatus = 'dropped';
    tierRate = 0;
  } else {
    tierStatus = 'tier1_base';
    tierRate = 0;
  }

  const tierBonusExact = grossUsd * tierRate;
  const nextTier = currentTier < 10 ? currentTier + 1 : null;
  const nextTierTargetDiamonds = nextTier ? getMinDiamondsForTier(nextTier) : null;
  const diamondsToNextTier =
    nextTierTargetDiamonds !== null ? Math.max(0, nextTierTargetDiamonds - creator.diamonds) : 0;
  const maintainTarget = creator.prevMonthTier >= 2 ? getMinDiamondsForTier(creator.prevMonthTier) : 0;
  const diamondsToMaintainTier =
    creator.prevMonthTier >= 2 ? Math.max(0, maintainTarget - creator.diamonds) : 0;

  // Card 2: Activity Incentive
  const proratedActivityThresholds = getProratedActivityThresholds(creator.eligibleDays, daysInMonth);
  let activityLevel = 0;
  let activityRate = 0;
  if (creator.diamonds >= 100) {
    for (const th of proratedActivityThresholds) {
      if (creator.validLiveDays >= th.days && creator.liveHours >= th.hours - 1e-6) {
        activityLevel = th.level;
        activityRate = th.rate;
      }
    }
  }
  const activityBonusExact = grossUsd * activityRate;
  const nextAct = proratedActivityThresholds.find((th) => th.level === activityLevel + 1) ?? null;
  const daysToNextActivity = nextAct ? Math.max(0, nextAct.days - creator.validLiveDays) : 0;
  const hoursToNextActivity = nextAct
    ? Math.max(0, Math.round((nextAct.hours - creator.liveHours) * 3600) / 3600)
    : 0;

  // Card 3: Revenue Growth
  const revenueRate = creator.excludedFromRevenueCard ? 0 : agencyRevenueRate;
  const revenueBonusExact = grossUsd * revenueRate;

  // Card 4: Star Creator Maintenance
  const starMaintainRate =
    creator.starMaintainEligible && creator.starDays >= STAR_REQUIRED_DAYS ? STAR_MAINTAIN_RATE : 0;
  const starMaintainBonusExact = grossUsd * starMaintainRate;

  // Card 5: Active Interaction
  const activeInteractionRate =
    creator.starBreakthroughEligible && creator.activeInteractionDays >= STAR_REQUIRED_DAYS
      ? ACTIVE_INTERACTION_RATE
      : 0;
  const activeInteractionBonusExact = grossUsd * activeInteractionRate;

  // Card 6: Consistent Presence
  const consistentPresenceRate =
    creator.starBreakthroughEligible && creator.consistentPresenceDays >= STAR_REQUIRED_DAYS
      ? CONSISTENT_PRESENCE_RATE
      : 0;
  const consistentPresenceBonusExact = grossUsd * consistentPresenceRate;

  // Card 7: Star Creator Breakthrough
  const starBreakthroughRate =
    creator.starBreakthroughEligible && creator.starDays >= STAR_REQUIRED_DAYS
      ? STAR_BREAKTHROUGH_RATE
      : 0;
  const starBreakthroughBonusExact = grossUsd * starBreakthroughRate;

  const totalEffectiveRate =
    tierRate +
    activityRate +
    revenueRate +
    starMaintainRate +
    activeInteractionRate +
    consistentPresenceRate +
    starBreakthroughRate;

  const totalBonusExact =
    tierBonusExact +
    activityBonusExact +
    revenueBonusExact +
    starMaintainBonusExact +
    activeInteractionBonusExact +
    consistentPresenceBonusExact +
    starBreakthroughBonusExact;

  const momDiamondsPct =
    creator.prevMonthDiamonds > 0
      ? ((creator.diamonds - creator.prevMonthDiamonds) / creator.prevMonthDiamonds) * 100
      : null;

  return {
    creator,
    currentTier,
    tierStatus,
    tierRate,
    tierBonusExact,
    tierBonus: floorCents(tierBonusExact),
    nextTierTargetDiamonds,
    diamondsToNextTier,
    diamondsToMaintainTier,
    requiredTierDays: tierGate.days,
    requiredTierHours: tierGate.hours,
    meetsActivityGate,
    activityLevel,
    activityRate,
    activityBonusExact,
    activityBonus: floorCents(activityBonusExact),
    proratedActivityThresholds,
    nextActivityLevel: nextAct ? nextAct.level : null,
    daysToNextActivity,
    hoursToNextActivity,
    revenueRate,
    revenueBonusExact,
    revenueBonus: floorCents(revenueBonusExact),
    starMaintainRate,
    starMaintainBonusExact,
    starMaintainBonus: floorCents(starMaintainBonusExact),
    activeInteractionRate,
    activeInteractionBonusExact,
    activeInteractionBonus: floorCents(activeInteractionBonusExact),
    consistentPresenceRate,
    consistentPresenceBonusExact,
    consistentPresenceBonus: floorCents(consistentPresenceBonusExact),
    starBreakthroughRate,
    starBreakthroughBonusExact,
    starBreakthroughBonus: floorCents(starBreakthroughBonusExact),
    totalEffectiveRate,
    totalBonusExact,
    totalBonus: floorCents(totalBonusExact),
    momDiamondsPct,
  };
}

export function evaluateMonth(dataset: MonthDataset): AgencyKpiSummary {
  const syncedCreators = dataset.creators.map((c) =>
    aggregateCreatorFromDailyLogs(c, dataset.dailyLogs)
  );

  const revenueEligibleDiamonds = syncedCreators
    .filter((c) => !c.excludedFromRevenueCard)
    .reduce((sum, c) => sum + c.diamonds, 0);

  const totalDiamonds = syncedCreators.reduce((sum, c) => sum + c.diamonds, 0);
  const totalBattleDiamonds = syncedCreators.reduce((sum, c) => sum + c.battleDiamonds, 0);

  const rev = getRevenueTier(revenueEligibleDiamonds, dataset.diamondBenchmark);

  const creatorEvaluations = syncedCreators
    .map((c) => evaluateCreator(c, rev.currentRate, dataset.daysInMonth))
    .sort((a, b) => b.totalBonusExact - a.totalBonusExact || b.creator.diamonds - a.creator.diamonds);

  const card1Exact = creatorEvaluations.reduce((s, e) => s + e.tierBonusExact, 0);
  const card2Exact = creatorEvaluations.reduce((s, e) => s + e.activityBonusExact, 0);
  const card3Exact = creatorEvaluations.reduce((s, e) => s + e.revenueBonusExact, 0);
  const card4Exact = creatorEvaluations.reduce((s, e) => s + e.starMaintainBonusExact, 0);
  const card5Exact = creatorEvaluations.reduce((s, e) => s + e.activeInteractionBonusExact, 0);
  const card6Exact = creatorEvaluations.reduce((s, e) => s + e.consistentPresenceBonusExact, 0);
  const card7Exact = creatorEvaluations.reduce((s, e) => s + e.starBreakthroughBonusExact, 0);

  const totalBonusExact =
    card1Exact + card2Exact + card3Exact + card4Exact + card5Exact + card6Exact + card7Exact;

  const totalEligibleCreators = Math.max(dataset.totalEligibleCount, syncedCreators.length);
  const diamondGeneratingCount = syncedCreators.filter((c) => c.diamonds > 0).length;
  const zeroDiamondCount = Math.max(0, totalEligibleCreators - diamondGeneratingCount);
  const computedActiveCount = syncedCreators.filter(
    (c) => c.diamonds > 0 || c.validLiveDays > 0 || c.liveHours > 0
  ).length;
  const activeCreatorsCount =
    dataset.activeCreatorsCountOverride !== undefined && dataset.activeCreatorsCountOverride > 0
      ? dataset.activeCreatorsCountOverride
      : computedActiveCount;

  // Top 4 concentration
  const sortedByDiamonds = [...creatorEvaluations].sort(
    (a, b) => b.creator.diamonds - a.creator.diamonds
  );
  const top4Diamonds = sortedByDiamonds.slice(0, 4).reduce((s, e) => s + e.creator.diamonds, 0);
  const top4Bonus = creatorEvaluations.slice(0, 4).reduce((s, e) => s + e.totalBonusExact, 0);

  // Pace projection
  const paceFactor =
    dataset.currentDay > 0 ? dataset.daysInMonth / Math.min(dataset.currentDay, dataset.daysInMonth) : 1;
  const projectedMonthEndDiamonds = Math.round(totalDiamonds * paceFactor);

  // Projected bonus by scaling current creators linearly to month-end
  let projectedMonthEndBonus = floorCents(totalBonusExact);
  if (dataset.currentDay < dataset.daysInMonth && dataset.currentDay > 0) {
    const projectedCreators = syncedCreators.map((c) => ({
      ...c,
      syncFromDaily: false,
      diamonds: Math.round(c.diamonds * paceFactor),
      validLiveDays: Math.min(dataset.daysInMonth, Math.round(c.validLiveDays * paceFactor)),
      liveHours: Math.round(c.liveHours * paceFactor * 10) / 10,
      starDays: Math.min(dataset.daysInMonth, Math.round(c.starDays * paceFactor)),
    }));
    const projRev = getRevenueTier(
      projectedCreators.filter((c) => !c.excludedFromRevenueCard).reduce((s, c) => s + c.diamonds, 0),
      dataset.diamondBenchmark
    );
    const projBonusExact = projectedCreators
      .map((c) => evaluateCreator(c, projRev.currentRate, dataset.daysInMonth))
      .reduce((s, e) => s + e.totalBonusExact, 0);
    projectedMonthEndBonus = floorCents(projBonusExact);
  }

  const upgraded = creatorEvaluations.filter((e) => e.tierStatus === 'upgraded').length;
  const maintained = creatorEvaluations.filter((e) => e.tierStatus === 'maintained').length;
  const droppedOrBase = Math.max(0, totalEligibleCreators - upgraded - maintained);

  return {
    month: dataset.month,
    totalDiamonds,
    totalBattleDiamonds,
    diamondBenchmark: dataset.diamondBenchmark,
    benchmarkProgressPct: rev.pct * 100,
    revenueLevel: rev.currentLevel,
    revenueRate: rev.currentRate,
    nextRevenueLevel: rev.nextTier ? rev.nextTier.level : null,
    nextRevenueThresholdDiamonds: rev.nextThresholdDiamonds,
    diamondsToNextRevenueLevel: rev.diamondsToNext,
    nextRevenueRate: rev.nextTier ? rev.nextTier.rate : null,
    card1TierBonus: floorCents(card1Exact),
    card2ActivityBonus: floorCents(card2Exact),
    card3RevenueBonus: floorCents(card3Exact),
    card4StarMaintainBonus: floorCents(card4Exact),
    card5ActiveInteractionBonus: floorCents(card5Exact),
    card6ConsistentPresenceBonus: floorCents(card6Exact),
    card7StarBreakthroughBonus: floorCents(card7Exact),
    card1Exact,
    card2Exact,
    card3Exact,
    card4Exact,
    totalBonusExact,
    totalBonus: floorCents(totalBonusExact),
    projectedMonthEndDiamonds,
    projectedMonthEndBonus,
    effectiveAgencyRatePct:
      totalDiamonds > 0 ? (totalBonusExact / (totalDiamonds * DIAMOND_TO_USD)) * 100 : 0,
    totalEligibleCreators,
    activeCreatorsCount,
    diamondGeneratingCount,
    zeroDiamondCount,
    validLiveRatePct: dataset.validLiveRatePct,
    top4DiamondSharePct: totalDiamonds > 0 ? (top4Diamonds / totalDiamonds) * 100 : 0,
    top4BonusSharePct: totalBonusExact > 0 ? (top4Bonus / totalBonusExact) * 100 : 0,
    tierCounts: {
      upgraded,
      maintained,
      droppedOrBase,
    },
    creatorEvaluations,
  };
}

export function buildDailySeries(dataset: MonthDataset): DailySeriesPoint[] {
  const points: DailySeriesPoint[] = [];
  const [yearStr, monthStr] = dataset.month.split('-');
  const monthNum = parseInt(monthStr, 10);

  // Pre-group logs by date
  const logsByDate = new Map<string, DailyLogEntry[]>();
  for (const log of dataset.dailyLogs) {
    const arr = logsByDate.get(log.date) ?? [];
    arr.push(log);
    logsByDate.set(log.date, arr);
  }

  // Cumulative state per creator
  const cumMap = new Map<string, CreatorMonthRecord>();
  for (const c of dataset.creators) {
    cumMap.set(c.id, {
      ...c,
      syncFromDaily: false,
      diamonds: 0,
      battleDiamonds: 0,
      validLiveDays: 0,
      liveHours: 0,
      starDays: 0,
      activeInteractionDays: 0,
      consistentPresenceDays: 0,
    });
  }

  let cumDiamonds = 0;

  for (let d = 1; d <= dataset.daysInMonth; d++) {
    const dd = String(d).padStart(2, '0');
    const date = `${yearStr}-${monthStr}-${dd}`;
    const dayLogs = logsByDate.get(date) ?? [];

    let dailyDiamonds = 0;
    let dailyBattleDiamonds = 0;
    let dailyHours = 0;
    const activeSet = new Set<string>();
    const validSet = new Set<string>();

    for (const log of dayLogs) {
      dailyDiamonds += log.diamonds;
      dailyBattleDiamonds += log.battleDiamonds;
      dailyHours += log.liveHours;
      if (log.diamonds > 0 || log.liveHours > 0) activeSet.add(log.creatorId);
      if (log.isValidDay) validSet.add(log.creatorId);

      const rec = cumMap.get(log.creatorId);
      if (rec) {
        rec.diamonds += log.diamonds;
        rec.battleDiamonds += log.battleDiamonds;
        rec.liveHours = Math.round((rec.liveHours + log.liveHours) * 1000) / 1000;
        if (log.isValidDay) rec.validLiveDays += 1;
        if (log.isStarDay) rec.starDays += 1;
        if (log.isActiveInteractionDay) rec.activeInteractionDays += 1;
        if (log.isConsistentPresenceDay) rec.consistentPresenceDays += 1;
      }
    }

    cumDiamonds += dailyDiamonds;

    // Evaluate cumulative bonuses as of day d (only up to currentDay or if logs exist)
    const isFuture = d > dataset.currentDay && dayLogs.length === 0;
    let cumCard1 = 0;
    let cumCard2 = 0;
    let cumCard3 = 0;
    let cumCard4 = 0;
    let cumTotalBonus = 0;

    if (!isFuture) {
      const cumCreators = Array.from(cumMap.values());
      const rev = getRevenueTier(
        cumCreators.filter((c) => !c.excludedFromRevenueCard).reduce((s, c) => s + c.diamonds, 0),
        dataset.diamondBenchmark
      );
      let c1 = 0;
      let c2 = 0;
      let c3 = 0;
      let c4 = 0;
      let total = 0;
      for (const c of cumCreators) {
        const ev = evaluateCreator(c, rev.currentRate, dataset.daysInMonth);
        c1 += ev.tierBonusExact;
        c2 += ev.activityBonusExact;
        c3 += ev.revenueBonusExact;
        c4 +=
          ev.starMaintainBonusExact +
          ev.activeInteractionBonusExact +
          ev.consistentPresenceBonusExact +
          ev.starBreakthroughBonusExact;
        total += ev.totalBonusExact;
      }
      cumCard1 = floorCents(c1);
      cumCard2 = floorCents(c2);
      cumCard3 = floorCents(c3);
      cumCard4 = floorCents(c4);
      cumTotalBonus = floorCents(total);
    }

    points.push({
      date,
      dayNum: d,
      dayLabel: `${d}/${monthNum}`,
      dailyDiamonds,
      dailyBattleDiamonds,
      dailyHours: Math.round(dailyHours * 10) / 10,
      activeCreators: activeSet.size,
      validDayCreators: validSet.size,
      cumDiamonds: isFuture ? 0 : cumDiamonds,
      targetPace80: Math.round((dataset.diamondBenchmark * 0.8 * d) / dataset.daysInMonth),
      targetPace90: Math.round((dataset.diamondBenchmark * 0.9 * d) / dataset.daysInMonth),
      targetPace100: Math.round((dataset.diamondBenchmark * d) / dataset.daysInMonth),
      cumCard1,
      cumCard2,
      cumCard3,
      cumCard4,
      cumTotalBonus,
    });
  }

  return points;
}

export function formatDiamonds(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(2)}K`;
  return val.toLocaleString('vi-VN');
}

export function formatUsd(val: number): string {
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatHours(hours: number): string {
  const totalMins = Math.max(0, Math.floor(hours * 60 + 1e-6));
  const wholeH = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${wholeH}h${mins}m`;
}

/** Rounds UP to the next whole minute for KPI targets so an Idol never falls seconds short of unlocking a tier. */
export function formatHoursCeil(hours: number): string {
  const totalMins = Math.max(0, Math.ceil(hours * 60 - 1e-6));
  const wholeH = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${wholeH}h${mins}m`;
}
