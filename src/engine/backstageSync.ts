import { createNextMonthFromPrevious } from '../data/seedData';
import type {
  BackstageSyncConfig,
  BackstageSyncPayload,
  CreatorMonthRecord,
  DailyLogEntry,
  MonthDataset,
} from '../types/kpi';
import { DIAMOND_TO_USD, REVENUE_TIERS, evaluateMonth, getRevenueTier } from './kpiEngine';
import { getVnTimeParts } from './reportBuilder';

/**
 * Mathematically verifies & corrects the 100% Agency Diamond Benchmark using Backstage's own
 * Card 3 actual bonus (e.g., $141.63 on 708,191 KC => 2% = Cấp 1 [70%..80%]) and gap to next tier
 * (e.g., "Nhận 38,54K Kim cương nữa..." => (708,191 + 38,540) / 0.80 = 933,413).
 * Prevents ever mistaking the Cấp 1 (70% = 653.39K) threshold for the 100% Benchmark (933.41K)!
 */
export function resolveVerifiedDiamondBenchmark(params: {
  candidateBenchmark?: number;
  totalDiamonds: number;
  card3ActualBonusUsd?: number;
  card3GapToNextDiamonds?: number;
  existingBenchmark?: number;
}): number | undefined {
  const {
    candidateBenchmark = 0,
    totalDiamonds,
    card3ActualBonusUsd,
    card3GapToNextDiamonds,
    existingBenchmark = 0,
  } = params;

  // Infer exact actual Card 3 rate from Backstage's own Card 3 USD figure
  let expectedRate: number | null = null;
  if (totalDiamonds > 1000 && card3ActualBonusUsd !== undefined && card3ActualBonusUsd >= 0) {
    const rawRate = card3ActualBonusUsd / (totalDiamonds * DIAMOND_TO_USD);
    if (rawRate < 0.01) {
      expectedRate = 0;
    } else {
      let bestRate: number = REVENUE_TIERS[0].rate;
      let bestDiff = Infinity;
      for (const t of REVENUE_TIERS) {
        const diff = Math.abs(rawRate - t.rate);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestRate = t.rate;
        }
      }
      if (bestDiff <= 0.004) expectedRate = bestRate;
    }
  }

  const matchesExpectedRate = (bench: number): boolean => {
    if (bench <= 0) return false;
    if (expectedRate === null) return true;
    const rev = getRevenueTier(totalDiamonds, bench);
    return Math.abs(rev.currentRate - expectedRate) < 1e-6;
  };

  // 1. If candidateBenchmark directly matches Card 3's actual rate -> perfect!
  if (candidateBenchmark > 0 && matchesExpectedRate(candidateBenchmark)) {
    return Math.round(candidateBenchmark);
  }

  // 2. Classic bug guard: if scraped number was Cấp 1 (70%) threshold (e.g., 653,390), dividing by 0.70 yields 933,414!
  if (candidateBenchmark > 0) {
    for (const tier of REVENUE_TIERS) {
      if (tier.pct === 1.0) continue;
      const adjusted = Math.round(candidateBenchmark / tier.pct);
      if (matchesExpectedRate(adjusted)) {
        // Also verify against gap-to-next if available
        if (card3GapToNextDiamonds && card3GapToNextDiamonds > 0) {
          const rev = getRevenueTier(totalDiamonds, adjusted);
          if (Math.abs(rev.diamondsToNext - card3GapToNextDiamonds) <= adjusted * 0.015) {
            return adjusted;
          }
        } else {
          return adjusted;
        }
      }
    }
  }

  // 3. Derive exact 100% benchmark from (totalDiamonds + gapToNext) / nextTier.pct!
  if (
    expectedRate !== null &&
    card3GapToNextDiamonds !== undefined &&
    card3GapToNextDiamonds > 0
  ) {
    const curIdx = REVENUE_TIERS.findIndex((t) => Math.abs(t.rate - expectedRate) < 1e-6);
    const nextTier =
      expectedRate === 0
        ? REVENUE_TIERS[0]
        : curIdx >= 0 && curIdx + 1 < REVENUE_TIERS.length
        ? REVENUE_TIERS[curIdx + 1]
        : null;
    if (nextTier) {
      const derived = Math.round((totalDiamonds + card3GapToNextDiamonds) / nextTier.pct);
      if (matchesExpectedRate(derived)) {
        // If existing benchmark is within 0.2% of derived (e.g. 933,410 vs 933,414 due to K rounding), keep exact existing!
        if (existingBenchmark > 0 && Math.abs(existingBenchmark - derived) / derived < 0.002) {
          return existingBenchmark;
        }
        return derived;
      }
    }
  }

  // 4. Preserve existing valid benchmark if it matches actual Card 3 rate
  if (existingBenchmark > 0 && matchesExpectedRate(existingBenchmark)) {
    return existingBenchmark;
  }

  return candidateBenchmark > 0 ? Math.round(candidateBenchmark) : existingBenchmark || undefined;
}

export function getPrevMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  let y = parseInt(yStr, 10) || 2026;
  let m = parseInt(mStr, 10) || 1;
  m -= 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function getNextMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  let y = parseInt(yStr, 10) || 2026;
  let m = parseInt(mStr, 10) || 1;
  m += 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

/**
 * Automatically ensures the current VN calendar month exists in datasets AND stays synced
 * with the finalized previous month's closing tiers/diamonds while still an empty placeholder.
 * Guarantees 100% zero-touch month rollover on Mùng 1 of every month forever!
 */
export function ensureCurrentMonthDataset(
  datasets: MonthDataset[],
  now: Date = new Date()
): { datasets: MonthDataset[]; changed: boolean; createdMonth: string | null } {
  if (!Array.isArray(datasets) || datasets.length === 0) {
    return { datasets, changed: false, createdMonth: null };
  }

  const vn = getVnTimeParts(now);
  const currentMonthKey = vn.monthKey;
  const prevMonthKey = getPrevMonthKey(currentMonthKey);

  const sorted = [...datasets].sort((a, b) => a.month.localeCompare(b.month));
  const prevDs =
    sorted.find((d) => d.month === prevMonthKey) ??
    sorted.filter((d) => d.month < currentMonthKey).slice(-1)[0] ??
    null;

  const existingIdx = sorted.findIndex((d) => d.month === currentMonthKey);

  // Case 1: Current month does not exist yet -> auto-create immediately from previous month!
  if (existingIdx === -1) {
    if (!prevDs) return { datasets: sorted, changed: false, createdMonth: null };
    const created = createNextMonthFromPrevious(prevDs, currentMonthKey);
    const nextList = [...sorted, created].sort((a, b) => a.month.localeCompare(b.month));
    return { datasets: nextList, changed: true, createdMonth: currentMonthKey };
  }

  // Case 2: Current month exists ONLY as an empty pre-seeded placeholder (0 diamonds, 0 real syncs)
  // AND previous month has newer final closing data (e.g. Nov 30 closed at 785.58K vs Nov 28 seed 708K)
  // -> auto-refresh starting tiers & previous-month diamonds from finalized previous month!
  const curDs = sorted[existingIdx];
  const curHasDiamonds = curDs.creators.some((c) => c.diamonds > 0 || c.liveHours > 0 || c.validLiveDays > 0);
  const curHasRealSync =
    Boolean(curDs.syncSnapshots && Object.keys(curDs.syncSnapshots).length > 0) ||
    curDs.dailyLogs.some((l) => !l.isEstimated);

  if (!curHasDiamonds && !curHasRealSync && prevDs) {
    const prevSum = prevDs.creators.reduce((s, c) => s + c.diamonds, 0);
    const curPrevSum = curDs.creators.reduce((s, c) => s + c.prevMonthDiamonds, 0);
    if (prevSum > 0 && (prevSum !== curPrevSum || curDs.creators.length !== prevDs.creators.length)) {
      const refreshed = createNextMonthFromPrevious(prevDs, currentMonthKey);
      const nextList = sorted.map((d, idx) => (idx === existingIdx ? refreshed : d));
      return { datasets: nextList, changed: true, createdMonth: null };
    }
  }

  return { datasets: sorted, changed: false, createdMonth: null };
}

export function getDefaultBackstageConfig(): BackstageSyncConfig {
  return {
    autoSyncEnabled: false,
    syncTime: '07:45',
    backstageUrl: 'https://live-backstage.tiktok.com/portal/revenue/task',
    alertZaloOnAuthRequired: true,
    headless: false,
    chromeProfileDir: 'data/chrome_backstage_profile',
  };
}

export function parseBackstageNumber(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  let s = String(raw || '').trim();
  if (!s) return 0;
  // Remove currency symbols and spaces
  s = s.replace(/[$\s%]/g, '');
  let mult = 1;
  if (/[Kk]$/.test(s)) {
    mult = 1_000;
    s = s.slice(0, -1);
  } else if (/[Mm]$/.test(s)) {
    mult = 1_000_000;
    s = s.slice(0, -1);
  }
  // Handle Vietnamese/English K/M values like "708,19K" or "1,176.99K"
  if (mult > 1) {
    if (s.includes('.') && s.includes(',')) {
      s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else {
      s = s.replace(',', '.');
    }
    return Math.round((parseFloat(s) || 0) * mult);
  }
  // Mixed separators (e.g. "$1.176,99" Vietnamese OR "$1,176.99" English)
  if (s.includes('.') && s.includes(',')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      // Vietnamese: 1.176,99
      return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
    }
    // English: 1,176.99
    return parseFloat(s.replace(/,/g, '')) || 0;
  }
  // Pure thousands grouping without decimal (e.g. "262,201" or "262.201" or "1.234.567")
  if (/^\d{1,3}(,\d{3})+$/.test(s)) {
    return parseInt(s.replace(/,/g, ''), 10) || 0;
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    return parseInt(s.replace(/\./g, ''), 10) || 0;
  }
  s = s.replace(/,/g, '.');
  return parseFloat(s) || 0;
}

export function parseBackstageHours(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? Math.round(raw * 10000) / 10000 : 0;
  const s = String(raw || '').trim();
  if (!s) return 0;

  // Match "130h1m", "130h 1m", "130 giờ 1 phút", "130h"
  const hm = s.match(/(\d+)\s*(?:h|giờ)\s*(?:(\d+)\s*(?:m|phút|p))?/i);
  if (hm) {
    const h = parseInt(hm[1], 10) || 0;
    const m = parseInt(hm[2] || '0', 10) || 0;
    return Math.round((h + m / 60) * 10000) / 10000;
  }

  // Match minutes-only strings like "27m", "56m", "27 phút" (NEVER parse "27m" as 27 hours!)
  const minsOnly = s.match(/^(\d+)\s*(?:m|phút|p)\b/i);
  if (minsOnly) {
    const m = parseInt(minsOnly[1], 10) || 0;
    return Math.round((m / 60) * 10000) / 10000;
  }

  // Fallback decimal hours
  const num = parseFloat(s.replace(',', '.'));
  return Number.isFinite(num) ? Math.round(num * 10000) / 10000 : 0;
}

export function resolveSyncTargetDate(
  month: string,
  daysInMonth: number,
  now: Date = new Date(),
  override?: string,
  lastUpdatedText?: string,
  updateTimeUnix?: number
): { targetDate: string; dayNum: number } {
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override) && override.startsWith(month)) {
    const d = Math.min(daysInMonth, Math.max(1, parseInt(override.slice(8, 10), 10) || 1));
    return { targetDate: `${month}-${String(d).padStart(2, '0')}`, dayNum: d };
  }

  // 1. Prefer Backstage's own exact UTC+0 UpdateTime (Unix seconds) if provided!
  if (updateTimeUnix && Number.isFinite(updateTimeUnix) && updateTimeUnix > 1_000_000_000) {
    const dt = new Date(updateTimeUnix > 1e12 ? updateTimeUnix : updateTimeUnix * 1000);
    const utcMonth = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    if (utcMonth === month) {
      const d = Math.min(daysInMonth, Math.max(1, dt.getUTCDate()));
      return { targetDate: `${month}-${String(d).padStart(2, '0')}`, dayNum: d };
    }
  }

  // 2. Parse exact date from Backstage's own "Cập nhật gần nhất: DD/MM/YYYY HH:mm:ss(UTC+00:00)"
  if (lastUpdatedText) {
    const m = lastUpdatedText.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) {
      const dd = parseInt(m[1], 10);
      const mm = String(parseInt(m[2], 10)).padStart(2, '0');
      const yyyy = m[3];
      if (`${yyyy}-${mm}` === month && dd >= 1 && dd <= daysInMonth) {
        return { targetDate: `${month}-${String(dd).padStart(2, '0')}`, dayNum: dd };
      }
    }
  }

  // 3. Fallback to UTC+0 clock (matching Backstage's native UTC+0 day boundaries)
  const utcMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  if (month < utcMonth) {
    return {
      targetDate: `${month}-${String(daysInMonth).padStart(2, '0')}`,
      dayNum: daysInMonth,
    };
  }
  let dayNum = now.getUTCDate();
  // Between 00:00 and 01:30 UTC (07:00-08:30 VN), Backstage's overnight snapshot reflects the just-closed UTC day
  if (month === utcMonth && now.getUTCHours() < 2 && dayNum > 1) {
    dayNum = dayNum - 1;
  }
  dayNum = Math.min(daysInMonth, Math.max(1, dayNum));
  return {
    targetDate: `${month}-${String(dayNum).padStart(2, '0')}`,
    dayNum,
  };
}

export function applyBackstageSnapshotToDatasets(
  datasets: MonthDataset[],
  payload: BackstageSyncPayload,
  now: Date = new Date()
): {
  datasets: MonthDataset[];
  targetMonth: string;
  targetDate: string;
  creatorsSynced: number;
  totalDiamonds: number;
  deltaDiamonds: number;
  totalBonus: number;
  verificationNote: string;
} {
  const month = /^\d{4}-\d{2}$/.test(payload.month)
    ? payload.month
    : getVnTimeParts(now).monthKey;

  const sorted = [...datasets].sort((a, b) => a.month.localeCompare(b.month));
  let targetDs = sorted.find((d) => d.month === month);

  if (!targetDs) {
    const latest = sorted[sorted.length - 1];
    if (latest) {
      targetDs = createNextMonthFromPrevious(latest, month);
    } else {
      const [y, m] = month.split('-').map(Number);
      const daysInMonth = new Date(y, m, 0).getDate();
      targetDs = {
        month,
        label: `Tháng ${m}/${y}`,
        agencyName: payload.agencyName || 'samedia2312',
        region: 'VN',
        daysInMonth,
        currentDay: 1,
        lastUpdated: new Date(payload.capturedAt || now).toLocaleString('vi-VN'),
        diamondBenchmark: payload.diamondBenchmark || 933_410,
        validLiveRatePct: payload.validLiveRatePct || 0,
        totalEligibleCount: payload.totalEligibleCount || payload.creators.length,
        creators: [],
        dailyLogs: [],
      };
    }
    sorted.push(targetDs);
  }

  const prevSummary = evaluateMonth(targetDs);
  const { targetDate, dayNum } = resolveSyncTargetDate(
    month,
    targetDs.daysInMonth,
    now,
    payload.targetDateOverride,
    payload.lastUpdatedText,
    payload.updateTimeUnix
  );

  const creatorMap = new Map<string, CreatorMonthRecord>(
    targetDs.creators.map((c) => [c.id.toLowerCase(), { ...c }])
  );

  // Locate most recent prior REAL Backstage snapshot (strictly before targetDate) for true day-over-day delta
  const existingSnapshots = { ...(targetDs.syncSnapshots ?? {}) };
  const priorSnapDates = Object.keys(existingSnapshots)
    .filter((d) => d < targetDate)
    .sort();
  const prevSnapMap =
    priorSnapDates.length > 0 ? existingSnapshots[priorSnapDates[priorSnapDates.length - 1]] : null;

  const currentSnapRecord: Record<
    string,
    {
      diamonds: number;
      battleDiamonds: number;
      liveHours: number;
      validLiveDays: number;
      starDays: number;
      activeInteractionDays: number;
      consistentPresenceDays: number;
    }
  > = { ...(existingSnapshots[targetDate] ?? {}) };

  const syncedCreatorIdsLower = new Set<string>();
  const newTargetDateLogs: DailyLogEntry[] = [];

  for (const incoming of payload.creators) {
    const cleanId = String(incoming.id || '').trim().replace(/^@/, '');
    if (!cleanId) continue;
    const key = cleanId.toLowerCase();
    syncedCreatorIdsLower.add(key);

    const existing = creatorMap.get(key);
    const canonicalId = existing?.id || cleanId;

    const updatedCreator: CreatorMonthRecord = {
      id: canonicalId,
      manager: incoming.manager || existing?.manager || targetDs.agencyName,
      eligibleDays:
        incoming.eligibleDays && incoming.eligibleDays > 0 && incoming.eligibleDays <= targetDs.daysInMonth
          ? incoming.eligibleDays
          : existing?.eligibleDays ?? targetDs.daysInMonth,
      prevMonthTier:
        incoming.prevMonthTier && incoming.prevMonthTier >= 1
          ? incoming.prevMonthTier
          : existing?.prevMonthTier ?? 1,
      prevMonthDiamonds:
        incoming.prevMonthDiamonds !== undefined && incoming.prevMonthDiamonds > 0
          ? incoming.prevMonthDiamonds
          : existing?.prevMonthDiamonds ?? 0,
      diamonds: Math.max(0, Math.round(incoming.diamonds)),
      battleDiamonds:
        incoming.battleDiamonds !== undefined
          ? Math.max(0, Math.round(incoming.battleDiamonds))
          : existing?.battleDiamonds ?? 0,
      validLiveDays:
        incoming.validLiveDays !== undefined
          ? Math.max(0, Math.round(incoming.validLiveDays))
          : existing?.validLiveDays ?? 0,
      liveHours:
        incoming.liveHours !== undefined
          ? Math.max(0, Math.round(incoming.liveHours * 10000) / 10000)
          : existing?.liveHours ?? 0,
      starMaintainEligible:
        incoming.starMaintainEligible !== undefined
          ? incoming.starMaintainEligible
          : existing?.starMaintainEligible ?? false,
      starBreakthroughEligible:
        incoming.starBreakthroughEligible !== undefined
          ? incoming.starBreakthroughEligible
          : existing?.starBreakthroughEligible ?? false,
      starDays:
        incoming.starDays !== undefined
          ? Math.max(0, Math.round(incoming.starDays))
          : existing?.starDays ?? 0,
      activeInteractionDays:
        incoming.activeInteractionDays !== undefined
          ? Math.max(0, Math.round(incoming.activeInteractionDays))
          : existing?.activeInteractionDays ?? 0,
      consistentPresenceDays:
        incoming.consistentPresenceDays !== undefined
          ? Math.max(0, Math.round(incoming.consistentPresenceDays))
          : existing?.consistentPresenceDays ?? 0,
      longSessionRatePct:
        incoming.longSessionRatePct !== undefined
          ? incoming.longSessionRatePct
          : existing?.longSessionRatePct,
      excludedFromRevenueCard: existing?.excludedFromRevenueCard,
      // CRITICAL FOR 100% ACCURACY: Backstage cumulative totals are ALWAYS authoritative
      // and must NEVER be overwritten or drifted by dailyLogs summation!
      syncFromDaily: false,
      notes: existing?.notes,
    };

    creatorMap.set(key, updatedCreator);

    currentSnapRecord[key] = {
      diamonds: updatedCreator.diamonds,
      battleDiamonds: updatedCreator.battleDiamonds,
      liveHours: updatedCreator.liveHours,
      validLiveDays: updatedCreator.validLiveDays,
      starDays: updatedCreator.starDays,
      activeInteractionDays: updatedCreator.activeInteractionDays,
      consistentPresenceDays: updatedCreator.consistentPresenceDays,
    };

    // Compute TRUE incremental daily log strictly against prior real snapshot (or pre-existing dataset if rolling forward)
    const baseline = prevSnapMap?.[key] ?? (dayNum > targetDs.currentDay ? existing : undefined);
    if (baseline) {
      const deltaDiamonds = Math.max(0, updatedCreator.diamonds - baseline.diamonds);
      const deltaBattle = Math.max(0, updatedCreator.battleDiamonds - baseline.battleDiamonds);
      const deltaHours = Math.max(
        0,
        Math.round((updatedCreator.liveHours - baseline.liveHours) * 10000) / 10000
      );
      const isValidDay = updatedCreator.validLiveDays > baseline.validLiveDays;
      const isStarDay = updatedCreator.starDays > baseline.starDays;
      const isActiveInteractionDay =
        updatedCreator.activeInteractionDays > baseline.activeInteractionDays;
      const isConsistentPresenceDay =
        updatedCreator.consistentPresenceDays > baseline.consistentPresenceDays;

      if (
        deltaDiamonds > 0 ||
        deltaHours > 0 ||
        isValidDay ||
        isStarDay ||
        isActiveInteractionDay ||
        isConsistentPresenceDay
      ) {
        newTargetDateLogs.push({
          id: `${targetDate}_${canonicalId}`,
          date: targetDate,
          creatorId: canonicalId,
          diamonds: deltaDiamonds,
          battleDiamonds: Math.min(deltaDiamonds, deltaBattle),
          liveHours: deltaHours,
          isValidDay,
          isStarDay,
          isActiveInteractionDay,
          isConsistentPresenceDay,
          isEstimated: false,
          notes: `Đồng bộ Backstage (${payload.source})`,
        });
      }
    }
  }

  existingSnapshots[targetDate] = currentSnapRecord;

  // Replace targetDate logs for synced creators only when we actually have real delta logs
  const keptLogs =
    newTargetDateLogs.length > 0
      ? targetDs.dailyLogs.filter(
          (l) => !(l.date === targetDate && syncedCreatorIdsLower.has(l.creatorId.toLowerCase()))
        )
      : targetDs.dailyLogs;

  const vnNow = getVnTimeParts(now);
  const syncedCreatorsList = Array.from(creatorMap.values());
  const sumDiamonds = syncedCreatorsList.reduce((s, c) => s + c.diamonds, 0);
  const verifiedBenchmark = resolveVerifiedDiamondBenchmark({
    candidateBenchmark: payload.diamondBenchmark,
    totalDiamonds: sumDiamonds || payload.totalDiamondsReported || 0,
    card3ActualBonusUsd: payload.card3ActualBonusUsd,
    card3GapToNextDiamonds: payload.card3GapToNextDiamonds,
    existingBenchmark: targetDs.diamondBenchmark,
  });

  const preliminaryDataset: MonthDataset = {
    ...targetDs,
    agencyName: payload.agencyName || targetDs.agencyName,
    currentDay: Math.max(targetDs.currentDay, dayNum),
    lastUpdated:
      payload.lastUpdatedText ||
      `${vnNow.displayDate} ${vnNow.fullTimeStr} (Sync ${payload.source})`,
    diamondBenchmark: verifiedBenchmark ?? targetDs.diamondBenchmark,
    validLiveRatePct:
      payload.validLiveRatePct !== undefined && payload.validLiveRatePct >= 0
        ? payload.validLiveRatePct
        : targetDs.validLiveRatePct,
    totalEligibleCount:
      payload.totalEligibleCount && payload.totalEligibleCount > 0
        ? Math.max(payload.totalEligibleCount, creatorMap.size)
        : Math.max(targetDs.totalEligibleCount, creatorMap.size),
    activeCreatorsCountOverride:
      payload.activeCreatorsCount !== undefined && payload.activeCreatorsCount > 0
        ? payload.activeCreatorsCount
        : targetDs.activeCreatorsCountOverride,
    creators: syncedCreatorsList,
    dailyLogs: [...keptLogs, ...newTargetDateLogs],
    syncSnapshots: existingSnapshots,
    dataSourceNote: `Đồng bộ trực tiếp từ TikTok LIVE Backstage lúc ${vnNow.displayDate} ${vnNow.fullTimeStr} (nguồn: ${payload.source}).`,
  };

  const afterSummary = evaluateMonth(preliminaryDataset);

  // Self-verify computed bonus against TikTok Backstage's own headline bonus!
  let verificationNote = '';
  const reportedTotal = payload.totalBonusReported;
  if (reportedTotal !== undefined && reportedTotal > 0) {
    const deltaUsd = Math.round((afterSummary.totalBonus - reportedTotal) * 100) / 100;
    const verified = Math.abs(deltaUsd) <= 0.15;
    preliminaryDataset.lastSyncVerification = {
      reportedTotalBonus: reportedTotal,
      computedTotalBonus: afterSummary.totalBonus,
      deltaUsd,
      reportedCard1: payload.card1ActualBonusUsd,
      reportedCard2: payload.card2ActualBonusUsd,
      reportedCard3: payload.card3ActualBonusUsd,
      reportedCard4: payload.card4ActualBonusUsd,
      verified,
    };
    verificationNote = verified
      ? `✅ Khớp Backstage ($${afterSummary.totalBonus.toFixed(2)} vs $${reportedTotal.toFixed(2)})`
      : `⚠️ Chênh $${Math.abs(deltaUsd).toFixed(2)} so với Backstage ($${reportedTotal.toFixed(2)})`;
  }

  const finalDatasets = sorted.map((d) => (d.month === month ? preliminaryDataset : d));

  return {
    datasets: finalDatasets,
    targetMonth: month,
    targetDate,
    creatorsSynced: syncedCreatorIdsLower.size,
    totalDiamonds: afterSummary.totalDiamonds,
    deltaDiamonds: afterSummary.totalDiamonds - prevSummary.totalDiamonds,
    totalBonus: afterSummary.totalBonus,
    verificationNote,
  };
}
