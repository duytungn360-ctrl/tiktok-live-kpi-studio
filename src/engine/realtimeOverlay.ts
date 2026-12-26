import type {
  CreatorKpiEvaluation,
  DailyRealtimeCreatorLedger,
  IdolRealtimeFeedSnapshot,
  IdolRealtimeRecord,
  IdolWebRealtimeConfig,
  IdolWebRealtimeState,
  MonthDataset,
  RealtimeReconciliationMeta,
} from '../types/kpi';
import {
  TIER_THRESHOLDS,
  evaluateMonth,
  formatDiamonds,
  formatHoursCeil,
  getRemainingDaysUtc,
} from './kpiEngine';
import { getVnTimeParts, type VnNowParts } from './reportBuilder';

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
    dailyLedger: {},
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
    const rawBaseDate = String(r.backstage_baseline_date || '').trim();
    const backstageBaselineDate = /^\d{4}-\d{2}-\d{2}$/.test(rawBaseDate) ? rawBaseDate : undefined;
    const offlineText = String(r.offline_text || '').trim();
    let offlineDays: number | undefined;
    const offMatch = /off\s+(\d+)\s*ng[aà]y/i.exec(offlineText);
    if (offMatch) {
      offlineDays = parseInt(offMatch[1], 10);
    } else if (/h[oô]m qua/i.test(offlineText)) {
      offlineDays = 1;
    }

    // Read per-idol Zalo group mapping from Port 8080 (read-only; safety-filtered later against management/shared groups!)
    let zaloGroupId = String(
      r.own_zalo_group_id || r.zalo_group_id || r.effective_zalo_group_id || ''
    ).trim();
    let zaloGroupName = String(
      r.own_zalo_group_name || r.zalo_group_name || r.effective_zalo_group_name || ''
    ).trim();
    if (!zaloGroupId && Array.isArray(r.linked_zalo_groups) && r.linked_zalo_groups.length > 0) {
      const firstGrp = r.linked_zalo_groups[0] as Record<string, unknown>;
      if (firstGrp && typeof firstGrp === 'object') {
        zaloGroupId = String(firstGrp.group_id || firstGrp.id || '').trim();
        zaloGroupName = String(firstGrp.group_name || firstGrp.name || '').trim();
      }
    }

    const rawContractDays = r.contract_days_left;
    const parsedContractDays =
      rawContractDays !== null && rawContractDays !== undefined && rawContractDays !== '' && Number.isFinite(Number(rawContractDays))
        ? Math.round(Number(rawContractDays))
        : null;
    const contractStart = String(r.contract_start || '').trim() || undefined;
    const contractEnd = String(r.contract_end || '').trim() || undefined;
    const agent = String(r.agent || r.agent_email || '').trim() || undefined;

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
      backstageBaselineDate,
      lastLiveEndTs,
      offlineText,
      offlineDays,
      groupName: String(r.group_name || '').trim() || undefined,
      agent,
      contractStart,
      contractEnd,
      contractDaysLeft: parsedContractDays,
      zaloGroupId: zaloGroupId || undefined,
      zaloGroupName: zaloGroupName || undefined,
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
 * Parses Backstage's exact UTC cutoff timestamp from MonthDataset.lastUpdated
 * (e.g. "14/12/2026 21:58:38(UTC+00:00)" or "2026-12-14 21:58:38 (UTC+00:00)"),
 * falling back to latest syncSnapshots date or dataset.currentDay.
 */
export function parseBackstageCutoffUtc(dataset: MonthDataset): {
  cutoffUtcMs: number | null;
  cutoffUtcDate: string | null;
  label: string;
} {
  const raw = String(dataset.lastUpdated || '').trim();

  // Pattern 1: DD/MM/YYYY HH:mm:ss(UTC+00:00)
  const dmyMatch = /(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?/.exec(raw);
  if (dmyMatch && /utc\+00|utc\+0\b|\(utc\)/i.test(raw)) {
    const [, dd, mm, yyyy, hh, min, ss = '00'] = dmyMatch;
    const iso = `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}Z`;
    const ms = Date.parse(iso);
    if (Number.isFinite(ms)) {
      return {
        cutoffUtcMs: ms,
        cutoffUtcDate: `${yyyy}-${mm}-${dd}`,
        label: `${dd}/${mm} ${hh}:${min} UTC`,
      };
    }
  }

  // Pattern 2: YYYY-MM-DD HH:mm:ss(UTC+00:00)
  const ymdMatch = /(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/.exec(raw);
  if (ymdMatch && /utc\+00|utc\+0\b|\(utc\)/i.test(raw)) {
    const [, yyyy, mm, dd, hh, min, ss = '00'] = ymdMatch;
    const iso = `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}Z`;
    const ms = Date.parse(iso);
    if (Number.isFinite(ms)) {
      return {
        cutoffUtcMs: ms,
        cutoffUtcDate: `${yyyy}-${mm}-${dd}`,
        label: `${dd}/${mm} ${hh}:${min} UTC`,
      };
    }
  }

  // Fallback 1: latest syncSnapshots date (YYYY-MM-DD)
  if (dataset.syncSnapshots && typeof dataset.syncSnapshots === 'object') {
    const dates = Object.keys(dataset.syncSnapshots)
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
      .sort();
    if (dates.length > 0) {
      const latest = dates[dates.length - 1];
      const [, m, d] = latest.split('-');
      return {
        cutoffUtcMs: Date.parse(`${latest}T23:59:59Z`),
        cutoffUtcDate: latest,
        label: `hết ${d}/${m} UTC`,
      };
    }
  }

  // Fallback 2: dataset.month + dataset.currentDay
  if (/^\d{4}-\d{2}$/.test(dataset.month) && dataset.currentDay >= 1) {
    const dd = String(Math.min(31, dataset.currentDay)).padStart(2, '0');
    const cutoffDate = `${dataset.month}-${dd}`;
    const mm = dataset.month.split('-')[1];
    return {
      cutoffUtcMs: Date.parse(`${cutoffDate}T23:59:59Z`),
      cutoffUtcDate: cutoffDate,
      label: `hết ${dd}/${mm} UTC`,
    };
  }

  return { cutoffUtcMs: null, cutoffUtcDate: null, label: 'chưa rõ mốc' };
}

function getUtcDateStr(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffIsoDays(fromYmd: string, toYmd: string): number {
  const a = Date.parse(`${fromYmd}T00:00:00Z`);
  const b = Date.parse(`${toYmd}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 1;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Updates the rolling 4-day VN calendar ledger on every Port 8080 poll.
 * Captures pre-07:00 VN (late-night 00:00–06:59) totals separately so sessions that already closed
 * in Backstage's previous UTC day are NEVER double-counted!
 */
export function updateDailyRealtimeLedger(
  prevLedger: Record<string, Record<string, DailyRealtimeCreatorLedger>> | undefined,
  snapshot: IdolRealtimeFeedSnapshot,
  vnNow: VnNowParts
): Record<string, Record<string, DailyRealtimeCreatorLedger>> {
  const next: Record<string, Record<string, DailyRealtimeCreatorLedger>> = {};
  const todayKey = vnNow.dateStr;

  // Keep only the most recent 4 calendar days
  if (prevLedger && typeof prevLedger === 'object') {
    const keptDates = Object.keys(prevLedger)
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
      .sort()
      .slice(-4);
    for (const d of keptDates) {
      next[d] = { ...prevLedger[d] };
    }
  }

  if (!next[todayKey]) next[todayKey] = {};
  const isBeforeTikTokUtcRollover = vnNow.minutesSinceMidnight < 7 * 60; // 00:00–06:59 VN

  for (const rec of snapshot.records) {
    const cid = normalizeIdolHandle(rec.creatorId);
    const prev = next[todayKey][cid];
    const maxTodayMinutes = Math.max(prev?.maxTodayMinutes ?? 0, rec.todayLiveMinutes);
    const maxTodayDiamonds = Math.max(prev?.maxTodayDiamonds ?? 0, rec.diamondsToday);
    const preUtcCutoffMinutes = isBeforeTikTokUtcRollover
      ? Math.max(prev?.preUtcCutoffMinutes ?? 0, rec.todayLiveMinutes)
      : prev?.preUtcCutoffMinutes ?? 0;
    const preUtcCutoffDiamonds = isBeforeTikTokUtcRollover
      ? Math.max(prev?.preUtcCutoffDiamonds ?? 0, rec.diamondsToday)
      : prev?.preUtcCutoffDiamonds ?? 0;

    const netPostUtcMins = Math.max(0, maxTodayMinutes - preUtcCutoffMinutes);
    next[todayKey][cid] = {
      maxTodayMinutes,
      maxTodayDiamonds,
      preUtcCutoffMinutes,
      preUtcCutoffDiamonds,
      completedValidDay: netPostUtcMins >= 60,
      updatedAtIso: snapshot.fetchedAtIso,
    };
  }

  // Final prune to max 4 dates
  const finalDates = Object.keys(next).sort().slice(-4);
  const pruned: Record<string, Record<string, DailyRealtimeCreatorLedger>> = {};
  for (const d of finalDates) pruned[d] = next[d];
  return pruned;
}

export interface NetTodayIdolStatus {
  netMinutes: number;
  netDiamonds: number;
  preUtcOverlapMinutes: number;
  doneToday: boolean;
}

/**
 * 3-Layer Perfect Reconciliation between KPI Studio (Backstage official baseline at T_backstage)
 * and TikTok Idol Web Port 8080 (live tracker + rolling 4-day ledger + same-month cumulative cross-check):
 *  - lagDays === 0 (Backstage already updated today UTC): never double-counts full today; safe max cross-check only.
 *  - lagDays === 1 (Normal 07:45 Backstage close = yesterday UTC): adds net post-07:00 VN minutes/diamonds
 *    (subtracting any 00:00–06:59 overlap already in Backstage) + safe same-month max cross-check.
 *  - lagDays >= 2 (Backstage delayed 1+ extra full days!): sums ALL missing post-cutoff days from dailyLedger
 *    (e.g. yesterday + today) AND cross-checks same-month Port 8080 totals so zero days/KC are lost!
 */
export function reconcileDatasetWithRealtime(
  dataset: MonthDataset,
  realtimeById: Map<string, IdolRealtimeRecord>,
  options?: {
    nowDate?: Date;
    dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
    fetchedAtVn?: string;
  }
): {
  dataset: MonthDataset;
  meta: RealtimeReconciliationMeta;
  netTodayById: Map<string, NetTodayIdolStatus>;
} {
  const nowDate = options?.nowDate ?? new Date();
  const vnNow = getVnTimeParts(nowDate);
  const nowUtcDate = getUtcDateStr(nowDate);
  const cutoff = parseBackstageCutoffUtc(dataset);
  const rawLag = cutoff.cutoffUtcDate ? diffIsoDays(cutoff.cutoffUtcDate, nowUtcDate) : 1;
  const lagDays = Math.max(0, Math.min(5, rawLag));
  const ledger = options?.dailyLedger || {};
  const netTodayById = new Map<string, NetTodayIdolStatus>();

  if (realtimeById.size === 0) {
    return {
      dataset,
      meta: {
        backstageCutoffUtcDate: cutoff.cutoffUtcDate,
        backstageCutoffLabel: cutoff.label,
        nowUtcDate,
        lagDays,
        reconciledDaysAdded: [],
        usedMonthCrossCheck: false,
        summaryLine: `Chưa có dữ liệu Realtime 8080 (đang dùng mốc Backstage ${cutoff.label})`,
      },
      netTodayById,
    };
  }

  const isAfterTikTokUtcRollover = vnNow.minutesSinceMidnight >= 7 * 60;
  const todayLedgerMap = ledger[vnNow.dateStr] || {};

  // Collect historical ledger dates strictly after Backstage cutoff and before VN today:
  // - Strictly earlier completed days (< nowUtcDate): each adds its own independent valid day.
  // - If currently 00:00–06:59 VN (!isAfterTikTokUtcRollover), ledger[nowUtcDate] is the daytime half
  //   of the SAME active TikTok UTC day as live rec (00:00–06:59 VN) -> merged into ONE single active UTC day!
  const completedPastLedgerDates: string[] = [];
  let activeUtcPrevVnDate: string | null = null;
  if (lagDays >= 1 && cutoff.cutoffUtcDate) {
    for (const d of Object.keys(ledger).sort()) {
      if (d <= cutoff.cutoffUtcDate || d >= vnNow.dateStr || !d.startsWith(dataset.month)) {
        continue;
      }
      if (!isAfterTikTokUtcRollover && d === nowUtcDate) {
        activeUtcPrevVnDate = d;
      } else {
        completedPastLedgerDates.push(d);
      }
    }
  }

  const reconciledDaysAdded: string[] = [...completedPastLedgerDates];
  if (activeUtcPrevVnDate && !reconciledDaysAdded.includes(activeUtcPrevVnDate)) {
    reconciledDaysAdded.push(activeUtcPrevVnDate);
  }
  if (lagDays >= 1 && !reconciledDaysAdded.includes(vnNow.dateStr)) {
    reconciledDaysAdded.push(vnNow.dateStr);
  }
  let usedMonthCrossCheck = false;

  // Find the most recent clean Backstage snapshot strictly BEFORE today's active UTC date (e.g. yesterday 07:45 sync)
  // so even if Backstage partially updated mid-day today (lagDays === 0), we compute EXACT unreflected delta:
  //   missingToday = max(0, realtimeToday - alreadyInBackstageToday)
  // -> Catches delayed validLiveDays (e.g. @emvixinh99 9d -> 10d) & delayed KC (e.g. @ubb3008 +438 KC) with ZERO double-counting!
  let prevDayBackstageSnap:
    | Record<string, { diamonds: number; validLiveDays: number; liveHours: number }>
    | null = null;
  if (lagDays === 0 && dataset.syncSnapshots && typeof dataset.syncSnapshots === 'object') {
    const earlierSnapDates = Object.keys(dataset.syncSnapshots)
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k < nowUtcDate && k.startsWith(dataset.month))
      .sort();
    if (earlierSnapDates.length > 0) {
      prevDayBackstageSnap = dataset.syncSnapshots[earlierSnapDates[earlierSnapDates.length - 1]] || null;
    }
  }

  const adjustedCreators = dataset.creators.map((c) => {
    const cid = normalizeIdolHandle(c.id);
    const rec = realtimeById.get(cid);
    if (!rec) return c;

    // 1. Compute net active TikTok UTC day activity:
    //    - Daytime/evening (07:00–23:59 VN): subtract 00:00–06:59 pre-cutoff overlap already inside Backstage 07:45!
    //    - Late night (00:00–06:59 VN): merge yesterday VN's post-07:00 ledger + tonight's 00:00–06:59 live into ONE active UTC day!
    const todayEntry = todayLedgerMap[cid];
    const preOverlapMins =
      lagDays <= 1 && isAfterTikTokUtcRollover
        ? Math.max(0, todayEntry?.preUtcCutoffMinutes ?? 0)
        : 0;
    const preOverlapDias =
      lagDays <= 1 && isAfterTikTokUtcRollover
        ? Math.max(0, todayEntry?.preUtcCutoffDiamonds ?? 0)
        : 0;

    let activeDayBaseMins = 0;
    let activeDayBaseDias = 0;
    if (activeUtcPrevVnDate) {
      const prevHalf = ledger[activeUtcPrevVnDate]?.[cid];
      if (prevHalf) {
        activeDayBaseMins = Math.max(
          0,
          prevHalf.maxTodayMinutes - (prevHalf.preUtcCutoffMinutes ?? 0)
        );
        activeDayBaseDias = Math.max(
          0,
          prevHalf.maxTodayDiamonds - (prevHalf.preUtcCutoffDiamonds ?? 0)
        );
      }
    }

    const netTodayMins = activeDayBaseMins + Math.max(0, rec.todayLiveMinutes - preOverlapMins);
    const netTodayDias = activeDayBaseDias + Math.max(0, rec.diamondsToday - preOverlapDias);
    const doneToday = netTodayMins >= 60;

    netTodayById.set(cid, {
      netMinutes: netTodayMins,
      netDiamonds: netTodayDias,
      preUtcOverlapMinutes: preOverlapMins,
      doneToday,
    });

    // 2. Compute extra minutes, diamonds & valid days strictly NOT YET reflected in Backstage
    let extraMins = 0;
    let extraDias = 0;
    let extraValidDays = 0;

    if (lagDays >= 1) {
      // Backstage hasn't updated for today's UTC date at all -> add full net active UTC day!
      extraMins += netTodayMins;
      extraDias += netTodayDias;
      if (doneToday) extraValidDays += 1;

      // Strictly earlier missed completed UTC days (when Backstage lagged >= 2 days)
      for (const pastDate of completedPastLedgerDates) {
        const pastEntry = ledger[pastDate]?.[cid];
        if (!pastEntry) continue;
        const pastNetMins = Math.max(
          0,
          pastEntry.maxTodayMinutes - (pastEntry.preUtcCutoffMinutes ?? 0)
        );
        const pastNetDias = Math.max(
          0,
          pastEntry.maxTodayDiamonds - (pastEntry.preUtcCutoffDiamonds ?? 0)
        );
        extraMins += pastNetMins;
        extraDias += pastNetDias;
        if (pastNetMins >= 60 || pastEntry.completedValidDay) extraValidDays += 1;
      }
    } else if (prevDayBackstageSnap) {
      // Backstage updated mid-day today (lagDays === 0), BUT TikTok Backstage still lags on validLiveDays,
      // in-progress session minutes, and recent gifts -> subtract what Backstage already credited since yesterday's snapshot!
      const prevRec =
        prevDayBackstageSnap[cid] ||
        prevDayBackstageSnap[c.id] ||
        Object.entries(prevDayBackstageSnap).find(([k]) => normalizeIdolHandle(k) === cid)?.[1];
      if (prevRec) {
        const bsAlreadyDias = Math.max(0, c.diamonds - prevRec.diamonds);
        const bsAlreadyMins = Math.max(0, Math.round((c.liveHours - prevRec.liveHours) * 60));
        const bsAlreadyDays = Math.max(0, c.validLiveDays - prevRec.validLiveDays);

        extraDias += Math.max(0, netTodayDias - bsAlreadyDias);
        extraMins += Math.max(0, netTodayMins - bsAlreadyMins);
        if (doneToday && bsAlreadyDays === 0) {
          extraValidDays += 1;
        }
      }
    }

    let nextDiamonds = c.diamonds + extraDias;
    let nextHours = Number((c.liveHours + extraMins / 60).toFixed(4));
    let nextValidDays = Math.min(dataset.daysInMonth, c.validLiveDays + extraValidDays);

    // 3. Cross-check against Port 8080's calendar-month cumulative totals (catches 1-2 day Backstage lag even on Day 1!):
    //    Safeguard: ONLY apply when Port 8080's baseline date is strictly in the SAME calendar month (prevents last-month leakage!)
    const hasSameMonth8080Baseline = Boolean(
      rec.backstageBaselineDate && rec.backstageBaselineDate.startsWith(dataset.month)
    );
    const maxPlausibleMonthDays = Math.min(dataset.daysInMonth, Math.max(dataset.currentDay, vnNow.dayOfMonth));
    if (hasSameMonth8080Baseline) {
      if (rec.diamondsMonth > nextDiamonds) {
        nextDiamonds = rec.diamondsMonth;
        usedMonthCrossCheck = true;
      }
      if (rec.monthLiveMinutes > 0 && rec.monthLiveMinutes / 60 > nextHours) {
        nextHours = Number((rec.monthLiveMinutes / 60).toFixed(4));
        usedMonthCrossCheck = true;
      }
      if (rec.monthLiveDays > nextValidDays && rec.monthLiveDays <= maxPlausibleMonthDays) {
        nextValidDays = rec.monthLiveDays;
        usedMonthCrossCheck = true;
      }
    }

    const addedDaysActual = Math.max(0, nextValidDays - c.validLiveDays);
    const nextStarDays =
      addedDaysActual > 0 && (c.starMaintainEligible || c.starBreakthroughEligible)
        ? Math.min(dataset.daysInMonth, c.starDays + addedDaysActual)
        : c.starDays;

    return {
      ...c,
      diamonds: nextDiamonds,
      liveHours: nextHours,
      validLiveDays: nextValidDays,
      starDays: nextStarDays,
    };
  });

  const liveClock = options?.fetchedAtVn || `${vnNow.timeStr} ${vnNow.displayDate}`;
  let summaryLine: string;
  if (lagDays === 0) {
    summaryLine = prevDayBackstageSnap
      ? `Đối chiếu bù trễ thời gian thực: Backstage ${cutoff.label} + bù phần chênh chưa cập nhật từ 8080 lúc ${liveClock}`
      : `Đối chiếu chuẩn: Backstage ${cutoff.label} + kiểm chéo Realtime 8080 lúc ${liveClock}`;
  } else if (lagDays === 1) {
    summaryLine = `Đối chiếu bù trễ 1 ngày: Backstage chốt ${cutoff.label} + Realtime 8080 hôm nay lúc ${liveClock}`;
  } else {
    const shortDays = reconciledDaysAdded.map((d) => d.slice(5).split('-').reverse().join('/')).join(', ');
    summaryLine = `Đối chiếu bù trễ ${lagDays} ngày: Backstage mới chốt ${cutoff.label} → tự bù ${shortDays || 'dữ liệu mới'}${usedMonthCrossCheck ? ' + lũy kế tháng 8080' : ''} lúc ${liveClock}`;
  }

  return {
    dataset: {
      ...dataset,
      creators: adjustedCreators,
    },
    meta: {
      backstageCutoffUtcDate: cutoff.cutoffUtcDate,
      backstageCutoffLabel: cutoff.label,
      nowUtcDate,
      lagDays,
      reconciledDaysAdded,
      usedMonthCrossCheck,
      summaryLine,
    },
    netTodayById,
  };
}

/**
 * Backward-compatible wrapper around reconcileDatasetWithRealtime.
 */
export function buildRealtimeAdjustedDataset(
  dataset: MonthDataset,
  realtimeById: Map<string, IdolRealtimeRecord>,
  options?: {
    nowDate?: Date;
    dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
  }
): MonthDataset {
  return reconcileDatasetWithRealtime(dataset, realtimeById, options).dataset;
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
  reconciliation: RealtimeReconciliationMeta;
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
  // Production Bug Fix #2: Keep month-scoped near-tier dedup keys across midnight VN (NEVER reset at 00:00 VN!)
  const alertedNearSet = new Set(state.alertedNearTierKeys || []);

  const byId = new Map<string, IdolRealtimeRecord>();
  for (const r of snapshot.records) {
    byId.set(normalizeIdolHandle(r.creatorId), r);
  }

  const baseSummary = evaluateMonth(dataset);
  const reconciled = reconcileDatasetWithRealtime(dataset, byId, {
    nowDate: new Date(nowMs),
    dailyLedger: state.dailyLedger,
    fetchedAtVn: snapshot.fetchedAtVn,
  });
  const adjustedSummary = evaluateMonth(reconciled.dataset);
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
    const netToday = reconciled.netTodayById.get(key);
    const effectiveTodayMins = netToday ? netToday.netMinutes : rec.todayLiveMinutes;
    const adjEv = adjustedEvalById.get(key) ?? baseEv;

    matchedCreatorsCount += 1;
    if (rec.isLive) liveNowCount += 1;
    if (effectiveTodayMins >= 60) doneTodayCount += 1;
    if (!rec.isLive && effectiveTodayMins >= config.shortLiveMinMinutes && effectiveTodayMins < 60) {
      shortLiveRiskCount += 1;
    }

    // 1. Alert A — Short-LIVE Drop Rescue (20..59 net mins today, offline >= graceSeconds & <= 2 hours)
    // Require valid lastLiveEndTs so stale/unknown-end sessions never trigger a false "vừa tắt LIVE" alert!
    if (
      config.alertShortLiveDrop &&
      !rec.isLive &&
      rec.lastLiveEndTs !== null &&
      effectiveTodayMins >= Math.max(10, config.shortLiveMinMinutes) &&
      effectiveTodayMins < 60 &&
      !alertedShortSet.has(key)
    ) {
      const endedAgoSec = nowSec - rec.lastLiveEndTs;
      const withinRescueWindow =
        endedAgoSec >= Math.max(60, config.shortLiveGraceSeconds) && endedAgoSec <= 2 * 3600;

      const hasKpiStake =
        adjEv.nextActivityLevel !== null ||
        adjEv.creator.starMaintainEligible ||
        adjEv.creator.starBreakthroughEligible ||
        adjEv.creator.diamonds >= 500 ||
        adjEv.creator.prevMonthDiamonds >= 5_000;

      if (withinRescueWindow && hasKpiStake) {
        const missingMins = 60 - effectiveTodayMins;
        const contextParts: string[] = [];
        if (adjEv.nextActivityLevel !== null) {
          contextParts.push(
            `${adjEv.creator.validLiveDays}d → cần +${adjEv.daysToNextActivity}d lên Cấp ${adjEv.nextActivityLevel}`
          );
        }
        if (adjEv.creator.starMaintainEligible || adjEv.creator.starBreakthroughEligible) {
          contextParts.push(`Ngôi sao ${adjEv.creator.starDays}/20d`);
        }
        const ctxLine =
          contextParts.length > 0
            ? `• Mục tiêu KPI (đã đối chiếu): ${contextParts.join(' · ')}`
            : `• Đã tích lũy ${adjEv.creator.validLiveDays} ngày hợp lệ trong tháng`;

        const msg = [
          `🚨 CỨU NGÀY HỢP LỆ (REALTIME — ${vnNow.timeStr})`,
          `━━━━━━━━━━━━━━━━━━━━`,
          `• @${baseEv.creator.id} vừa tắt LIVE khi phiên hôm nay mới đạt ${effectiveTodayMins}/60 phút!`,
          `• Chỉ còn thiếu +${missingMins} phút nữa là chốt tròn 1 ngày hợp lệ (trước 06:59 sáng mai).`,
          ctxLine,
          `👉 Nhắc @${baseEv.creator.id} mở LIVE thêm ~${missingMins + 2} phút ngay kẻo mất oan 1 ngày nhé!`,
        ].join('\n');

        alertedShortSet.add(key);
        alerts.push({
          kind: 'short_live_drop',
          creatorId: baseEv.creator.id,
          dedupKey: key,
          summary: `@${baseEv.creator.id} tắt LIVE lúc ${effectiveTodayMins}p (thiếu +${missingMins}p)`,
          message: msg,
        });
      }
    }

    // 2. Alert B — Near Tier Breakthrough WHILE ON LIVE!
    // Production Bug Fix #1: STRICT Backstage payout rule — ONLY alert when approaching a REAL bonus-paying tier:
    //  - Dropped pillar (currentTier < prevMonthTier): ONLY alert when close to prevMonthTier (2.5% maintain!), NEVER intermediate 0% tiers!
    //  - Otherwise: alert when approaching nextTier > prevMonthTier (4% retroactive jump or continuing 4%!).
    if (config.alertNearTierInLive && rec.isLive) {
      let targetTier: number | null = null;
      let targetActionLabel = '';
      if (adjEv.creator.prevMonthTier >= 2 && adjEv.currentTier < adjEv.creator.prevMonthTier) {
        targetTier = adjEv.creator.prevMonthTier;
        targetActionLabel = `giữ Bậc ${targetTier} (mở lại mốc 2.5%)`;
      } else {
        const nextT = adjEv.currentTier + 1;
        if (nextT <= 10 && nextT > adjEv.creator.prevMonthTier) {
          targetTier = nextT;
          targetActionLabel =
            adjEv.tierRate < 0.04
              ? `lên Bậc ${targetTier} (nhảy hồi tố 4%)`
              : `chạm Bậc ${targetTier}`;
        }
      }
      const targetTierDef = targetTier ? TIER_THRESHOLDS.find((t) => t.tier === targetTier) : null;
      if (targetTierDef) {
        const gap = targetTierDef.minDiamonds - adjEv.creator.diamonds;
        const nearKey = `${dataset.month}_${key}_B${targetTierDef.tier}`;
        const legacyNearKey = `${key}_B${targetTierDef.tier}`;
        if (
          gap > 0 &&
          gap <= Math.max(500, config.nearTierGapDiamonds) &&
          !alertedNearSet.has(nearKey) &&
          !alertedNearSet.has(legacyNearKey)
        ) {
          const msg = [
            `🔥 ĐẨY KÈO NGAY (REALTIME — ${vnNow.timeStr})`,
            `━━━━━━━━━━━━━━━━━━━━`,
            `• @${baseEv.creator.id} đang ON LIVE (${formatMinutesShort(rec.liveDurationMinutes)}${rec.viewers > 0 ? ` · ${rec.viewers} mắt xem` : ''}) — hôm nay đã +${formatDiamonds(rec.diamondsToday)} KC!`,
            `• Lũy kế đối chiếu: ~${formatDiamonds(adjEv.creator.diamonds)} / ${formatDiamonds(targetTierDef.minDiamonds)} KC → CHỈ THIẾU ${formatDiamonds(gap)} KC là ${targetActionLabel}!`,
            `👉 Quản lý vào hỗ trợ ghép kèo PK / bơm thẻ bùng nổ chốt mốc ngay trong phiên này nhé!`,
          ].join('\n');

          alertedNearSet.add(nearKey);
          alerts.push({
            kind: 'near_tier_live',
            creatorId: baseEv.creator.id,
            dedupKey: nearKey,
            summary: `@${baseEv.creator.id} đang LIVE, thiếu ${formatDiamonds(gap)} KC ${targetActionLabel}`,
            message: msg,
          });
        }
      }
    }
  }

  return {
    alerts,
    nextAlertedShortLiveIds: Array.from(alertedShortSet),
    nextAlertedNearTierKeys: Array.from(alertedNearSet),
    reconciliation: reconciled.meta,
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
 * and are NOT currently live (plus any idols currently stuck at 1..59 mins offline).
 * Uses full reconciled KPI totals (auto-compensating any 1-2 day Backstage lag!).
 * Strictly USD-free and returns null if everyone priority is already LIVE or done >= 60p!
 */
export function buildPrimeTimeRealtimeCheckMessage(params: {
  dataset: MonthDataset;
  snapshot: IdolRealtimeFeedSnapshot;
  vnNow: VnNowParts;
  nowDate?: Date;
  dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
}): string | null {
  const { dataset, snapshot, vnNow, dailyLedger } = params;
  const nowDate = params.nowDate ?? new Date();
  const remainingDays = getRemainingDaysUtc(dataset, nowDate);
  const byId = new Map<string, IdolRealtimeRecord>();
  for (const r of snapshot.records) {
    byId.set(normalizeIdolHandle(r.creatorId), r);
  }

  const reconciled = reconcileDatasetWithRealtime(dataset, byId, {
    nowDate,
    dailyLedger,
    fetchedAtVn: snapshot.fetchedAtVn,
  });
  const summary = evaluateMonth(reconciled.dataset);

  const liveNowList: Array<{ id: string; mins: number; kc: number }> = [];
  const doneTodayList: string[] = [];
  const shortOfflineList: Array<{ id: string; mins: number; goal: string }> = [];
  const zeroTodayPriority: Array<{ id: string; goal: string; priorityScore: number }> = [];

  for (const ev of summary.creatorEvaluations) {
    const cid = normalizeIdolHandle(ev.creator.id);
    const rec = byId.get(cid);
    if (!rec) continue;
    const netToday = reconciled.netTodayById.get(cid);
    const effectiveTodayMins = netToday ? netToday.netMinutes : rec.todayLiveMinutes;

    if (rec.isLive) {
      liveNowList.push({ id: ev.creator.id, mins: rec.liveDurationMinutes, kc: rec.diamondsToday });
      continue;
    }
    if (effectiveTodayMins >= 60) {
      doneTodayList.push(ev.creator.id);
      continue;
    }

    const goalParts: string[] = [];
    let score = 0;
    if (
      ev.nextActivityLevel !== null &&
      (ev.daysToNextActivity > 0 || ev.hoursToNextActivity > 0) &&
      ev.daysToNextActivity <= Math.max(remainingDays, 1)
    ) {
      const extraHours =
        ev.hoursToNextActivity > 0 ? ` & +${formatHoursCeil(ev.hoursToNextActivity)}` : '';
      const dayPart =
        ev.daysToNextActivity > 0
          ? `thiếu +${ev.daysToNextActivity}d${extraHours}`
          : `thiếu +${formatHoursCeil(ev.hoursToNextActivity)}`;
      goalParts.push(`${dayPart} lên Cấp ${ev.nextActivityLevel}`);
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

    if (effectiveTodayMins > 0 && effectiveTodayMins < 60) {
      shortOfflineList.push({ id: ev.creator.id, mins: effectiveTodayMins, goal: goalText });
    } else if (effectiveTodayMins === 0) {
      zeroTodayPriority.push({
        id: ev.creator.id,
        goal: goalText,
        priorityScore: score + ev.creator.diamonds / 10_000,
      });
    }
  }

  if (shortOfflineList.length === 0 && zeroTodayPriority.length === 0) {
    return null;
  }

  zeroTodayPriority.sort((a, b) => b.priorityScore - a.priorityScore);
  shortOfflineList.sort((a, b) => b.mins - a.mins);

  const lines: string[] = [];
  lines.push(`⏰ ĐIỂM DANH GIỜ VÀNG REALTIME (${vnNow.timeStr} · ${vnNow.displayDate})`);
  lines.push(`⚡ ${reconciled.meta.summaryLine}`);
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
      .map(
        (x) =>
          `@${x.id} (${formatMinutesShort(x.mins)}${x.kc > 0 ? ` · +${formatDiamonds(x.kc)}` : ''})`
      )
      .join(', ');
    lines.push(
      `🔴 Đang ON LIVE (đã tự bỏ qua không nhắc): ${livePreview}${liveNowList.length > 6 ? ` (+${liveNowList.length - 6})` : ''}`
    );
  }

  lines.push('');
  lines.push(`═══════════════════`);
  lines.push(`⏰ Chốt ngày hợp lệ lúc 06:59 sáng mai (≥ 60 phút, mỗi phiên ≥ 25p).`);
  lines.push(`🤖 TikTok LIVE KPI Studio × TikTok Idol Web`);
  return lines.join('\n').trim();
}
