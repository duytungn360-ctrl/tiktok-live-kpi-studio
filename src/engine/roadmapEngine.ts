import type { AgencyKpiSummary, CreatorMonthRecord, MonthDataset } from '../types/kpi';
import {
  REVENUE_TIERS,
  evaluateMonth,
  floorCents,
  getMinDiamondsForTier,
  getRemainingDaysUtc,
} from './kpiEngine';

export interface RoadmapCreatorTask {
  creatorId: string;
  extraDiamonds: number;
  dailyDiamonds: number;
  extraDays: number;
  extraHours: number;
  reason: string;
  targetDiamonds: number;
  effectiveMultiplierPct: number;
}

export interface BonusRoadmapTier {
  name: string;
  targetRevenueLevel: number;
  targetRevenuePct: number;
  targetRevenueRate: number;
  targetAgencyDiamonds: number;
  totalExtraDiamonds: number;
  dailyExtraDiamonds: number;
  projectedSummary: AgencyKpiSummary;
  bonusGain: number;
  tasks: RoadmapCreatorTask[];
  pureHourTasks: RoadmapCreatorTask[];
}

export interface TierTrapWarning {
  creatorId: string;
  currentDiamonds: number;
  currentTier: number;
  prevMonthTier: number;
  nextZeroPayoutTier: number;
  gapToZeroTrap: number;
  targetMaintainDiamonds: number;
  gapToMaintain: number;
  message: string;
}

export interface AgencyBonusRoadmaps {
  currentBonus: number;
  currentDiamonds: number;
  remainingDays: number;
  milestone1Safe: BonusRoadmapTier | null; // Next revenue tier (e.g. Cấp 2 - 80%)
  milestone2Stretch: BonusRoadmapTier | null; // Stretch target (e.g. Cấp 3 - 90% -> $1.1K+)
  milestone3Max: BonusRoadmapTier | null; // Max target (e.g. Cấp 4 - 100% -> $1.6K+)
  trapWarnings: TierTrapWarning[];
}

/**
 * Dynamically allocates the minimum-effort, maximum-ROI diamond & LIVE-hour tasks
 * across creators to reach a target Agency Revenue Tier (e.g. Cấp 2 80% or Cấp 3 90% / $1.1K+).
 */
function buildRoadmapForRevenueLevel(
  dataset: MonthDataset,
  baseSummary: AgencyKpiSummary,
  targetLevel: number,
  label: string,
  remainingDaysInput: number
): BonusRoadmapTier | null {
  const tierObj = REVENUE_TIERS.find((t) => t.level === targetLevel);
  if (!tierObj) return null;

  const remainingDays = Math.max(1, remainingDaysInput);
  const elapsedDays = Math.max(1, dataset.currentDay);
  const targetAgencyDiamonds = Math.ceil(dataset.diamondBenchmark * tierObj.pct);
  const minAgencyGap = Math.max(0, targetAgencyDiamonds - baseSummary.totalDiamonds);

  // Clone creators for live exact simulation
  const simMap = new Map<string, CreatorMonthRecord>();
  for (const ev of baseSummary.creatorEvaluations) {
    simMap.set(ev.creator.id, { ...ev.creator, syncFromDaily: false });
  }

  const taskMap = new Map<string, RoadmapCreatorTask>();
  let allocatedDiamonds = 0;

  const addCreatorTask = (
    id: string,
    extraDiamonds: number,
    extraDays: number,
    extraHours: number,
    reason: string,
    multPct: number
  ) => {
    const rec = simMap.get(id);
    if (!rec) return;
    rec.diamonds += extraDiamonds;
    rec.validLiveDays += extraDays;
    rec.liveHours = Math.round((rec.liveHours + extraHours) * 10000) / 10000;
    allocatedDiamonds += extraDiamonds;

    const prev = taskMap.get(id);
    if (prev) {
      prev.extraDiamonds += extraDiamonds;
      prev.dailyDiamonds = Math.ceil(prev.extraDiamonds / remainingDays);
      prev.extraDays += extraDays;
      prev.extraHours = Math.round((prev.extraHours + extraHours) * 10000) / 10000;
      prev.targetDiamonds = rec.diamonds;
      if (!prev.reason.includes(reason)) prev.reason = `${prev.reason} + ${reason}`;
    } else {
      taskMap.set(id, {
        creatorId: id,
        extraDiamonds,
        dailyDiamonds: Math.ceil(extraDiamonds / remainingDays),
        extraDays,
        extraHours: Math.round(extraHours * 10000) / 10000,
        reason,
        targetDiamonds: rec.diamonds,
        effectiveMultiplierPct: multPct,
      });
    }
  };

  // Step 1 + Step 2 UNIFIED: Rank ALL true retroactive Card-1 jumps (both Maintain 0%->2.5% AND Tier-Up 0%/2.5%->4%)
  // by exact Card-1 ROI ($/1K KC) so minimum KC yields MAXIMUM bonus with ZERO unnecessary overshoot!
  // STRICT Backstage anti-trap rule:
  //  - Maintain candidates ONLY allocate FULL diamondsToMaintainTier (never partial 0% trap!)
  //  - Tier-Up candidates ONLY when nextTier > prevMonthTier (true 4% jump!)
  interface RetroCandidate {
    creatorId: string;
    gap: number;
    card1GainUsd: number;
    roiPer1k: number;
    reason: string;
    mult: number;
  }
  const retroCandidates: RetroCandidate[] = [];

  for (const ev of baseSummary.creatorEvaluations) {
    if (!ev.meetsActivityGate) continue;
    const realDailyPace = ev.creator.diamonds / elapsedDays;
    const maxRealisticDaily = Math.max(12_000, realDailyPace * 5);

    // A) Maintain dropped tier (0% -> 2.5% retroactive on ALL prevMonthTier min diamonds)
    if (ev.tierStatus === 'dropped' && ev.diamondsToMaintainTier > 0) {
      const gap = ev.diamondsToMaintainTier;
      const dailyNeed = gap / remainingDays;
      if (
        gap <= Math.max(25_000, minAgencyGap * 0.55) &&
        gap <= minAgencyGap + 15_000 &&
        dailyNeed <= maxRealisticDaily
      ) {
        const targetDm = getMinDiamondsForTier(ev.creator.prevMonthTier);
        const gainUsd = floorCents(targetDm * 0.01 * 0.025);
        retroCandidates.push({
          creatorId: ev.creator.id,
          gap,
          card1GainUsd: gainUsd,
          roiPer1k: gainUsd / (gap / 1000),
          reason: `Giữ Bậc ${ev.creator.prevMonthTier} (0% → 2.5%)`,
          mult: (0.025 + ev.activityRate + tierObj.rate + ev.starMaintainRate) * 100,
        });
      }
      continue;
    }

    // B) Retroactive 4% Tier-Up (B1->B2 0%->4% OR maintained B(k)->B(k+1) 2.5%->4%)
    if (ev.nextTierTargetDiamonds !== null && ev.diamondsToNextTier > 0) {
      const nextTier = ev.currentTier + 1;
      const gap = ev.diamondsToNextTier;
      if (nextTier <= ev.creator.prevMonthTier || gap > minAgencyGap + 15_000) continue;

      const eligibleMaintainUp =
        ev.tierStatus === 'maintained' && gap <= Math.max(95_000, minAgencyGap);
      const eligibleB1Up =
        ev.tierStatus === 'tier1_base' &&
        ev.currentTier === 1 &&
        ev.creator.diamonds >= 25_000 &&
        gap <= 55_000 &&
        gap / remainingDays <= maxRealisticDaily;

      if (eligibleMaintainUp || eligibleB1Up) {
        const newC1 = ev.nextTierTargetDiamonds * 0.01 * 0.04;
        const gainUsd = Math.max(0, floorCents(newC1 - ev.tierBonusExact));
        const jumpDesc = ev.tierRate === 0 ? '0% → 4%' : '2.5% → 4%';
        retroCandidates.push({
          creatorId: ev.creator.id,
          gap,
          card1GainUsd: gainUsd,
          roiPer1k: gainUsd / (gap / 1000),
          reason: `Lên Bậc ${nextTier} (${jumpDesc})`,
          mult: (0.04 + ev.activityRate + tierObj.rate + ev.starMaintainRate) * 100,
        });
      }
    }
  }

  retroCandidates.sort((a, b) => b.roiPer1k - a.roiPer1k || a.gap - b.gap);

  for (const cand of retroCandidates) {
    if (allocatedDiamonds >= minAgencyGap) break;
    // Avoid huge overshoot (> 25K past minAgencyGap) unless ROI is ultra-high (>= $1.20/1K KC, e.g. tiny maintain/tier-up)
    const remaining = minAgencyGap - allocatedDiamonds;
    if (cand.gap > remaining + 25_000 && cand.roiPer1k < 1.2) continue;
    addCreatorTask(cand.creatorId, cand.gap, 0, 0, cand.reason, cand.mult);
  }

  // Step 3: If we still need more Diamonds to reach targetAgencyDiamonds, allocate ONLY to
  // highest-effective-multiplier creators who ACTUALLY earn >=2.5% on incremental KC (upgraded or maintained) —
  // NEVER push a dropped pillar (0% Card 1!) partway into a 0%-payout trap tier (e.g. B4->B2 @emvixinh99 into B3)!
  if (allocatedDiamonds < minAgencyGap) {
    const remainingGap = () => Math.max(0, minAgencyGap - allocatedDiamonds);

    const eligibleVolumeCreators = baseSummary.creatorEvaluations.filter(
      (ev) =>
        ev.creator.diamonds >= 40_000 &&
        ev.meetsActivityGate &&
        (ev.tierStatus === 'upgraded' || ev.tierStatus === 'maintained')
    );
    const fallbackVolumeCreators =
      eligibleVolumeCreators.length > 0
        ? eligibleVolumeCreators
        : baseSummary.creatorEvaluations.filter((ev) => ev.creator.diamonds >= 20_000 && ev.meetsActivityGate);

    const highMultCreators = fallbackVolumeCreators
      .map((ev) => {
        const currentRec = simMap.get(ev.creator.id)!;
        const projectedTierRate =
          ev.tierStatus === 'upgraded' ||
          currentRec.diamonds >= getMinDiamondsForTier(ev.creator.prevMonthTier + 1)
            ? 0.04
            : ev.tierStatus === 'maintained'
            ? 0.025
            : 0;
        const totalMult =
          (projectedTierRate + ev.activityRate + tierObj.rate + ev.starMaintainRate) * 100;
        const nextTier = ev.currentTier + 1;
        const isSafeNextTier = nextTier > ev.creator.prevMonthTier;
        const nextTierGap =
          isSafeNextTier && ev.nextTierTargetDiamonds !== null
            ? Math.max(0, ev.nextTierTargetDiamonds - currentRec.diamonds)
            : 0;
        return { ev, totalMult, nextTierGap };
      })
      .sort((a, b) => b.totalMult - a.totalMult || b.ev.creator.diamonds - a.ev.creator.diamonds);

    for (const item of highMultCreators) {
      const rem = remainingGap();
      if (rem <= 0) break;
      const curRec = simMap.get(item.ev.creator.id)!;
      // Avoid double-pushing someone who already got a big tier-up task unless needed
      if (taskMap.has(item.ev.creator.id) && highMultCreators.length > 2) continue;

      if (item.nextTierGap > 0 && item.nextTierGap <= rem + 15_000 && item.nextTierGap <= 110_000) {
        const pushAmt = Math.min(item.nextTierGap, rem <= item.nextTierGap ? item.nextTierGap : rem);
        addCreatorTask(
          item.ev.creator.id,
          pushAmt,
          0,
          0,
          `Lên Bậc ${item.ev.currentTier + 1} (hệ số cao ${item.totalMult.toFixed(1)}%)`,
          item.totalMult
        );
      } else {
        const cap = Math.min(rem, Math.max(25_000, Math.round(curRec.diamonds * 0.45)));
        if (cap > 0) {
          addCreatorTask(
            item.ev.creator.id,
            cap,
            0,
            0,
            `Đóng tròn mốc ${Math.round(tierObj.pct * 100)}% (hệ số ${item.totalMult.toFixed(1)}%)`,
            item.totalMult
          );
        }
      }
    }

    // If any tiny remainder still exists, assign to highest-multiplier creator not maxed
    const tail = remainingGap();
    if (tail > 0 && baseSummary.creatorEvaluations.length > 0) {
      const anchor = highMultCreators[0]?.ev ?? baseSummary.creatorEvaluations[0];
      const mult = (anchor.tierRate + anchor.activityRate + tierObj.rate + anchor.starMaintainRate) * 100;
      addCreatorTask(
        anchor.creator.id,
        tail,
        0,
        0,
        `Bổ sung chốt đủ mốc ${Math.round(tierObj.pct * 100)}%`,
        mult
      );
    }
  }

  // Step 4: Layer feasible Activity (Card 2) hour/day upgrades (ZERO extra diamonds needed!)
  // Unified feasibility threshold: daysNeeded <= remainingDays && dailyHours <= 6.0h/day
  const pureHourTasks: RoadmapCreatorTask[] = [];
  for (const ev of baseSummary.creatorEvaluations) {
    if (ev.nextActivityLevel === null || ev.creator.diamonds < 1_000) continue;
    const dNeed = ev.daysToNextActivity;
    const hNeed = ev.hoursToNextActivity;
    if (dNeed <= remainingDays && hNeed / remainingDays <= 6.0) {
      const rec = simMap.get(ev.creator.id)!;
      rec.validLiveDays += dNeed;
      // Add tiny buffer (+1/60h) in simulation only if hNeed > 0 so float precision strictly crosses threshold
      rec.liveHours = Math.round((rec.liveHours + hNeed + (hNeed > 0 ? 0.001 : 0)) * 10000) / 10000;

      const existing = taskMap.get(ev.creator.id);
      if (existing) {
        existing.extraDays += dNeed;
        existing.extraHours = Math.round((existing.extraHours + hNeed) * 3600) / 3600;
        existing.reason += ` + Lên Cấp ${ev.nextActivityLevel} Năng động`;
      } else {
        pureHourTasks.push({
          creatorId: ev.creator.id,
          extraDiamonds: 0,
          dailyDiamonds: 0,
          extraDays: dNeed,
          extraHours: Math.round(hNeed * 3600) / 3600,
          reason: `Lên Cấp ${ev.nextActivityLevel} Năng động`,
          targetDiamonds: rec.diamonds,
          effectiveMultiplierPct: 0.5,
        });
      }
    }
  }

  const projectedSummary = evaluateMonth({
    ...dataset,
    creators: Array.from(simMap.values()),
    dailyLogs: [],
  });

  return {
    name: label,
    targetRevenueLevel: tierObj.level,
    targetRevenuePct: Math.round(tierObj.pct * 100),
    targetRevenueRate: tierObj.rate,
    targetAgencyDiamonds,
    totalExtraDiamonds: allocatedDiamonds,
    dailyExtraDiamonds: Math.ceil(allocatedDiamonds / remainingDays),
    projectedSummary,
    bonusGain: floorCents(projectedSummary.totalBonus - baseSummary.totalBonus),
    tasks: Array.from(taskMap.values()),
    pureHourTasks,
  };
}

export function buildAgencyBonusRoadmaps(
  dataset: MonthDataset,
  baseSummary?: AgencyKpiSummary,
  now?: Date
): AgencyBonusRoadmaps {
  const summary = baseSummary ?? evaluateMonth(dataset);
  const remainingDays = now
    ? getRemainingDaysUtc(dataset, now)
    : Math.max(0, dataset.daysInMonth - dataset.currentDay);

  const curLevel = summary.revenueLevel;
  const level1Target = Math.min(7, curLevel + 1);
  const level2Target = Math.min(7, curLevel + 2);
  const level3Target = Math.min(7, curLevel + 3);

  const milestone1Safe =
    curLevel < 7
      ? buildRoadmapForRevenueLevel(
          dataset,
          summary,
          level1Target,
          `Mốc Chắc Tay (Cấp ${level1Target})`,
          remainingDays
        )
      : null;

  const milestone2Stretch =
    level2Target > level1Target && level2Target <= 7
      ? buildRoadmapForRevenueLevel(
          dataset,
          summary,
          level2Target,
          `Mốc Đột Phá (Cấp ${level2Target})`,
          remainingDays
        )
      : null;

  const milestone3Max =
    level3Target > level2Target && level3Target <= 7
      ? buildRoadmapForRevenueLevel(
          dataset,
          summary,
          level3Target,
          `Mốc Max Thưởng (Cấp ${level3Target})`,
          remainingDays
        )
      : null;

  // Detect dangerous "0%-payout intermediate tier traps" (e.g. prevMonthTier=4, currentTier=2, near B3 200K!)
  // Crossing B3 without reaching B4 yields 0% this month AND raises next month's baseline from B2 -> B3 (losing 4% bounce!).
  const trapWarnings: TierTrapWarning[] = [];
  for (const ev of summary.creatorEvaluations) {
    if (ev.creator.prevMonthTier - ev.currentTier >= 2 && ev.nextTierTargetDiamonds !== null) {
      const gapToTrap = Math.max(0, ev.nextTierTargetDiamonds - ev.creator.diamonds);
      if (gapToTrap > 0 && gapToTrap <= 25_000) {
        const nextZeroTier = ev.currentTier + 1;
        const targetMaintainDiamonds = getMinDiamondsForTier(ev.creator.prevMonthTier);
        const gapToMaintain = Math.max(0, targetMaintainDiamonds - ev.creator.diamonds);
        trapWarnings.push({
          creatorId: ev.creator.id,
          currentDiamonds: ev.creator.diamonds,
          currentTier: ev.currentTier,
          prevMonthTier: ev.creator.prevMonthTier,
          nextZeroPayoutTier: nextZeroTier,
          gapToZeroTrap: gapToTrap,
          targetMaintainDiamonds,
          gapToMaintain,
          message: `@${ev.creator.id} (B${ev.creator.prevMonthTier} → đang B${ev.currentTier}) chỉ cách B${nextZeroTier} đúng ${gapToTrap.toLocaleString('vi-VN')} KC! Tránh chạm B${nextZeroTier} rồi dừng (vẫn 0% Quỹ 1 & làm tăng nền tháng sau) — HOẶC đẩy hẳn +${gapToMaintain.toLocaleString('vi-VN')} KC lên B${ev.creator.prevMonthTier} (2.5%), HOẶC giữ dưới mốc B${nextZeroTier} để tháng sau nhảy 4%!`,
        });
      }
    }
  }

  return {
    currentBonus: summary.totalBonus,
    currentDiamonds: summary.totalDiamonds,
    remainingDays,
    milestone1Safe,
    milestone2Stretch,
    milestone3Max,
    trapWarnings,
  };
}
