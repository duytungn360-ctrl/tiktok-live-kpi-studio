import type {
  AgencyXRayReport,
  CreatorKpiEvaluation,
  DailyRealtimeCreatorLedger,
  IdolRealtimeFeedSnapshot,
  IdolXRayCategory,
  IdolXRayRecord,
  LiveStruggleItem,
  ManagementCoachConfig,
  ManagementCoachState,
  MonthDataset,
  PkPairingSuggestion,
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
} from './kpiEngine';
import {
  indexRealtimeRecords,
  normalizeIdolHandle,
  reconcileDatasetWithRealtime,
} from './realtimeOverlay';
import type { VnNowParts } from './reportBuilder';

function stripUsdStrict(text: string): string {
  return text.replace(/\$[\d.,]+/g, '').replace(/\$/g, '').trim();
}

/**
 * Computes agency daily diamond pace trend from dataset.syncSnapshots
 * (compares early-month daily average vs latest 4-day daily average).
 */
function computeAgencyPaceTrend(dataset: MonthDataset): {
  earlyDailyAvgKc: number | null;
  recentDailyAvgKc: number | null;
  paceChangePct: number | null;
} {
  const snaps = dataset.syncSnapshots;
  if (!snaps) return { earlyDailyAvgKc: null, recentDailyAvgKc: null, paceChangePct: null };

  const dates = Object.keys(snaps)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d.startsWith(dataset.month))
    .sort();
  if (dates.length < 4) {
    return { earlyDailyAvgKc: null, recentDailyAvgKc: null, paceChangePct: null };
  }

  const totals = dates.map((d) => {
    let sum = 0;
    for (const rec of Object.values(snaps[d] || {})) {
      sum += Number(rec.diamonds || 0);
    }
    const dayNum = parseInt(d.slice(8, 10), 10) || 1;
    return { date: d, dayNum, sum };
  });

  const latestPoint = totals[totals.length - 1];
  const recentAnchorIdx = Math.max(0, totals.length - 5);
  const recentAnchor = totals[recentAnchorIdx];

  // Early pace: pick snapshot closest to Day 7–8 (or half of elapsed month) strictly before recentAnchor
  const targetEarlyDay = Math.min(8, Math.max(3, Math.floor(latestPoint.dayNum / 2)));
  const earlyCandidates = totals.slice(0, Math.max(1, recentAnchorIdx));
  let earlyPoint = earlyCandidates[0];
  let bestDist = Math.abs(earlyPoint.dayNum - targetEarlyDay);
  for (const pt of earlyCandidates) {
    const dist = Math.abs(pt.dayNum - targetEarlyDay);
    if (dist < bestDist) {
      bestDist = dist;
      earlyPoint = pt;
    }
  }

  const earlyDays = Math.max(1, earlyPoint.dayNum);
  const earlyDailyAvgKc = Math.round(earlyPoint.sum / earlyDays);

  const recentDays = Math.max(1, latestPoint.dayNum - recentAnchor.dayNum);
  const recentDelta = Math.max(0, latestPoint.sum - recentAnchor.sum);
  const recentDailyAvgKc = Math.round(recentDelta / recentDays);

  const paceChangePct =
    earlyDailyAvgKc > 0
      ? Math.round(((recentDailyAvgKc - earlyDailyAvgKc) / earlyDailyAvgKc) * 1000) / 10
      : null;

  return { earlyDailyAvgKc, recentDailyAvgKc, paceChangePct };
}

function computeNextRetroactiveTierJump(ev: CreatorKpiEvaluation): {
  label: string | null;
  gapKc: number | null;
  gainUsd: number | null;
} {
  const c = ev.creator;
  // Case 1: Dropped below prevMonthTier -> must reach prevMonthTier (2.5%) — reaching intermediate tiers is still 0%!
  if (c.prevMonthTier >= 2 && ev.currentTier < c.prevMonthTier) {
    const targetKc = getMinDiamondsForTier(c.prevMonthTier);
    const gapKc = Math.max(0, targetKc - c.diamonds);
    const gainUsd = floorCents(targetKc * DIAMOND_TO_USD * TIER_MAINTAIN_RATE);
    return {
      label: `Giữ B${c.prevMonthTier} (0%→2.5%)`,
      gapKc,
      gainUsd,
    };
  }
  // Case 2: Currently < 4% and next tier > prevMonthTier -> retroactive jump to 4%!
  const nextTier = ev.currentTier + 1;
  if (ev.tierRate < TIER_UP_RATE && nextTier <= 10 && nextTier > c.prevMonthTier) {
    const targetKc = getMinDiamondsForTier(nextTier);
    const gapKc = Math.max(0, targetKc - c.diamonds);
    const newBonus = floorCents(targetKc * DIAMOND_TO_USD * TIER_UP_RATE);
    const gainUsd = Math.max(0, floorCents(newBonus - ev.tierBonus));
    const fromRate = ev.tierRate === 0 ? '0%' : '2.5%';
    return {
      label: `Lên B${nextTier} (${fromRate}→4%)`,
      gapKc,
      gainUsd,
    };
  }
  return { label: null, gapKc: null, gainUsd: null };
}

/**
 * Feature C: Full Idol Performance X-Ray Diagnostics (KC/h, % PK, 4-quadrant action classification)
 * + Feature B Smart PK Pairing + Feature A live struggles snapshot.
 */
export function buildAgencyXRayReport(params: {
  dataset: MonthDataset;
  snapshot?: IdolRealtimeFeedSnapshot | null;
  dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
  coachConfig?: Partial<ManagementCoachConfig>;
  nowDate?: Date;
}): AgencyXRayReport {
  const { dataset, snapshot, dailyLedger, coachConfig } = params;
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
  const elapsedDays = Math.max(1, effDataset.currentDay);
  const paceFactor = effDataset.daysInMonth / Math.min(elapsedDays, effDataset.daysInMonth);

  const records: IdolXRayRecord[] = [];
  const counts = {
    pillar_slump: 0,
    pk_goldmine: 0,
    low_efficiency: 0,
    churned_from_prev: 0,
    star_performer: 0,
    inactive_zero: 0,
  };

  for (const ev of summary.creatorEvaluations) {
    const c = ev.creator;
    const cid = normalizeIdolHandle(c.id);
    const rt = rtIndex.fresh ? rtIndex.byId.get(cid) : undefined;
    const pkSharePct = c.diamonds > 0 ? Math.round((c.battleDiamonds / c.diamonds) * 100) : 0;
    const kcPerHour = c.liveHours >= 0.25 ? Math.round(c.diamonds / c.liveHours) : 0;
    const projectedKc = Math.round(c.diamonds * paceFactor);
    const retro = computeNextRetroactiveTierJump(ev);

    let category: IdolXRayCategory;
    let categoryLabel: string;
    let actionAdvice: string;

    if (c.prevMonthDiamonds >= 8_000 && c.diamonds < 2_000) {
      category = 'churned_from_prev';
      categoryLabel = '🚨 Rớt từ tháng trước';
      counts.churned_from_prev += 1;
      actionAdvice = `Tháng trước ${formatDiamonds(c.prevMonthDiamonds)} KC (B${c.prevMonthTier}) → tháng này ${formatDiamonds(c.diamonds)} KC. Gọi 1-1 ngay để tìm lý do nghỉ & kéo quay lại!`;
    } else if (
      c.diamonds > 0 &&
      ((c.prevMonthTier >= 2 && ev.currentTier < c.prevMonthTier) ||
        (c.prevMonthDiamonds >= 80_000 && projectedKc < c.prevMonthDiamonds * 0.8))
    ) {
      category = 'pillar_slump';
      categoryLabel = '🌟 Trụ cột giảm nhịp';
      counts.pillar_slump += 1;
      const dailyNeed = retro.gapKc ? Math.ceil(retro.gapKc / remainingDays) : 0;
      const midTrap =
        c.prevMonthTier - ev.currentTier >= 2
          ? ` (Lưu ý: lên B${ev.currentTier + 1} vẫn 0% Quỹ 1 — phải chạm hẳn B${c.prevMonthTier} mới ăn 2.5%!)`
          : '';
      actionAdvice =
        retro.gapKc && retro.gainUsd
          ? `Đang tụt B${c.prevMonthTier}→B${ev.currentTier} (0% Quỹ 1). Cần ~${formatDiamonds(dailyNeed)}/ngày để giữ B${c.prevMonthTier} (+${formatUsd(retro.gainUsd)}) — nếu quá sức thì buông làm bàn đạp 4% tháng sau${midTrap}.`
          : `Nhịp tháng này thấp hơn tháng trước (${formatDiamonds(c.prevMonthDiamonds)} KC). Chốt 2 trận PK Đinh/tuần khung 21h30 & báo trước fan VIP 24h!`;
    } else if (
      (c.diamonds >= 15_000 && pkSharePct < 50) ||
      (ev.tierRate < TIER_UP_RATE &&
        retro.gapKc !== null &&
        retro.gapKc > 0 &&
        retro.gapKc <= 55_000 &&
        c.diamonds >= 25_000)
    ) {
      category = 'pk_goldmine';
      categoryLabel = '💎 Mỏ vàng PK / Cận 4%';
      counts.pk_goldmine += 1;
      if (pkSharePct < 45) {
        actionAdvice = `Quà tự nhiên cực mạnh (${formatDiamonds(c.diamonds)} KC, chỉ ${pkSharePct}% PK)! Ghép kèo PK giao lưu đúng tệp để đẩy thêm ${retro.gapKc ? formatDiamonds(retro.gapKc) : '30K'} KC chốt ${retro.label || 'Bậc mới 4%'}${retro.gainUsd ? ` (+${formatUsd(retro.gainUsd)})` : ''}!`;
      } else {
        actionAdvice = `Cận ngưỡng hồi tố 4%! Chỉ thiếu ${formatDiamonds(retro.gapKc || 0)} KC là ${retro.label} (+${formatUsd(retro.gainUsd || 0)} Quỹ 1). Ưu tiên 1–2 kèo PK giờ vàng chốt ngay!`;
      }
    } else if (
      (c.liveHours >= 5 || c.validLiveDays >= 3) &&
      kcPerHour < 250 &&
      c.diamonds < 10_000
    ) {
      category = 'low_efficiency';
      categoryLabel = '🛠️ Chăm nhưng sai cách';
      counts.low_efficiency += 1;
      actionAdvice = `Rất chăm (${c.validLiveDays}d/${formatHoursCeil(c.liveHours)}) nhưng chỉ đạt ${kcPerHour} KC/giờ (${pkSharePct}% PK). Ngừng ngồi solo — gom vào phòng PK 2v2 tập sự có quản lý dẫn nhịp + đăng video ngắn trước khi mở LIVE 30p!`;
    } else if (c.diamonds > 0 || c.liveHours > 0) {
      category = 'star_performer';
      categoryLabel = '🔥 Đang chạy tốt';
      counts.star_performer += 1;
      if (ev.tierRate >= TIER_UP_RATE) {
        actionAdvice = `Đang ăn trọn 4% Quỹ 1 (${formatDiamonds(c.diamonds)} KC · ${kcPerHour} KC/h). Giữ đều lịch giờ vàng & ghép kéo chéo để mở Quỹ 3 toàn đại lý!`;
      } else if (retro.gapKc && retro.gainUsd) {
        actionAdvice = `Phong độ ổn (${kcPerHour} KC/h · ${pkSharePct}% PK). Thiếu ${formatDiamonds(retro.gapKc)} KC là ${retro.label} (+${formatUsd(retro.gainUsd)}) — lên kèo PK Đinh cuối tuần!`;
      } else {
        actionAdvice = `Duy trì nhịp LIVE đều khung giờ vàng 20h–23h30 (${kcPerHour} KC/h).`;
      }
    } else {
      category = 'inactive_zero';
      categoryLabel = '💤 Chưa mở sóng';
      counts.inactive_zero += 1;
      actionAdvice = `0 KC / 0h tháng này. Nhắn kiểm tra 1 lần: đưa vào Bootcamp 7 ngày hoặc lọc khỏi nhóm ưu tiên.`;
    }

    records.push({
      creatorId: c.id,
      category,
      categoryLabel,
      diamonds: c.diamonds,
      battleDiamonds: c.battleDiamonds,
      pkSharePct,
      liveHours: Math.round(c.liveHours * 100) / 100,
      validLiveDays: c.validLiveDays,
      kcPerHour,
      prevMonthTier: c.prevMonthTier,
      currentTier: ev.currentTier,
      prevMonthDiamonds: c.prevMonthDiamonds,
      tierRatePct: Math.round(ev.tierRate * 1000) / 10,
      nextRetroJumpLabel: retro.label,
      nextRetroJumpGapKc: retro.gapKc,
      nextRetroJumpUsd: retro.gainUsd,
      actionAdvice,
      isLiveNow: Boolean(rt?.isLive),
      viewersNow: rt?.viewers ?? 0,
      todayMinutes: rt?.todayLiveMinutes ?? 0,
      todayDiamonds: rt?.diamondsToday ?? 0,
    });
  }

  // Sort actionable categories first (pk_goldmine -> pillar_slump -> churned -> low_efficiency -> star -> inactive)
  const catOrder: Record<IdolXRayCategory, number> = {
    pk_goldmine: 1,
    pillar_slump: 2,
    churned_from_prev: 3,
    low_efficiency: 4,
    star_performer: 5,
    inactive_zero: 6,
  };
  records.sort(
    (a, b) =>
      catOrder[a.category] - catOrder[b.category] ||
      b.diamonds - a.diamonds ||
      b.prevMonthDiamonds - a.prevMonthDiamonds ||
      b.liveHours - a.liveHours
  );

  const pkPairings = buildSmartPkPairings(records);
  const liveStrugglesNow = findCurrentLiveStruggles({
    records,
    snapshot,
    minMinutes: coachConfig?.liveStruggleMinMinutes ?? 45,
    maxKc: coachConfig?.liveStruggleMaxKc ?? 100,
    minViewers: coachConfig?.liveStruggleMinViewers ?? 5,
    nowMs: nowDate.getTime(),
  });

  const pace = computeAgencyPaceTrend(dataset);
  const activeCreators = records.filter((r) => r.diamonds > 0 || r.liveHours > 0).length;
  const zeroKcCreators = records.filter((r) => r.diamonds === 0).length;
  const agencyPkSharePct =
    summary.totalDiamonds > 0
      ? Math.round((summary.totalBattleDiamonds / summary.totalDiamonds) * 1000) / 10
      : 0;

  return {
    month: dataset.month,
    totalCreators: records.length,
    activeCreators,
    zeroKcCreators,
    agencyPkSharePct,
    earlyDailyAvgKc: pace.earlyDailyAvgKc,
    recentDailyAvgKc: pace.recentDailyAvgKc,
    paceChangePct: pace.paceChangePct,
    counts,
    records,
    pkPairings,
    liveStrugglesNow,
  };
}

/**
 * Feature B helper: Generates actionable PK pairing suggestions:
 * 1) Cross-pull (High-PK Pillar pulls High-Organic / Near-4% Gem)
 * 2) Peer PK (Two similar KC/h idols pushing 4% tier-up together)
 * 3) Rookie 2v2 (Groups active low-KC/h grinders so they stop sitting solo!)
 */
export function buildSmartPkPairings(records: IdolXRayRecord[]): PkPairingSuggestion[] {
  const pairings: PkPairingSuggestion[] = [];

  // High-PK Pillars (strong PK experience >= 65% PK and >= 900 KC/h)
  const pkPillars = records
    .filter((r) => r.diamonds >= 60_000 && r.pkSharePct >= 65 && r.kcPerHour >= 900)
    .sort((a, b) => Number(b.isLiveNow) - Number(a.isLiveNow) || b.kcPerHour - a.kcPerHour);

  // Goldmines needing PK boost or close to 4%
  const goldmines = records
    .filter((r) => r.category === 'pk_goldmine')
    .sort((a, b) => Number(b.isLiveNow) - Number(a.isLiveNow) || b.diamonds - a.diamonds);

  // 1. Cross-pull pairing (Pillar + Organic/Near-4% Gem)
  if (pkPillars.length > 0 && goldmines.length > 0) {
    const pillar = pkPillars[0];
    const gem = goldmines.find((g) => g.creatorId !== pillar.creatorId);
    if (gem) {
      const pair = [pillar, gem];
      pairings.push({
        type: 'cross_pull',
        typeLabel: '🤝 Kèo Kéo Chéo (Trụ cột kéo Mỏ vàng 4%)',
        idols: pair.map((p) => p.creatorId),
        onlineCount: pair.filter((p) => p.isLiveNow).length,
        reason: `@${pillar.creatorId} (${pillar.pkSharePct}% PK, ${pillar.kcPerHour} KC/h) kéo kèo giao lưu cho @${gem.creatorId} (${gem.pkSharePct}% PK${gem.nextRetroJumpLabel ? ` · ${gem.nextRetroJumpLabel}` : ''}) để kéo fan VIP chéo & bật 4%!`,
        suggestedSlot: '21:00 – 22:00',
      });
    }
  }

  // 2. Peer PK (Two strong/mid idols of similar pace pushing tiers)
  const peerPool = records
    .filter((r) => r.diamonds >= 35_000 && r.kcPerHour >= 500)
    .sort((a, b) => Number(b.isLiveNow) - Number(a.isLiveNow) || b.diamonds - a.diamonds);

  const usedFirstPair = new Set(pairings[0]?.idols || []);
  const peerCandidates = peerPool.filter((p) => !usedFirstPair.has(p.creatorId));
  const finalPeers = peerCandidates.length >= 2 ? peerCandidates.slice(0, 2) : peerPool.slice(0, 2);
  if (finalPeers.length >= 2) {
    pairings.push({
      type: 'peer_pk',
      typeLabel: '⚔️ Kèo PK Cân Sức (Đẩy Quỹ 1 + Quỹ 3)',
      idols: finalPeers.map((p) => p.creatorId),
      onlineCount: finalPeers.filter((p) => p.isLiveNow).length,
      reason: `@${finalPeers[0].creatorId} (${finalPeers[0].kcPerHour} KC/h) đấu @${finalPeers[1].creatorId} (${finalPeers[1].kcPerHour} KC/h) — ngang tầm dễ lên nhiệt, hẹn trước fan 24h để bùng nổ Quỹ 3!`,
      suggestedSlot: '21:30 – 22:30',
    });
  }

  // 3. Rookie 2v2 (Active but low KC/h grinders)
  const rookies = records
    .filter((r) => r.category === 'low_efficiency')
    .sort((a, b) => Number(b.isLiveNow) - Number(a.isLiveNow) || b.liveHours - a.liveHours)
    .slice(0, 4);
  if (rookies.length >= 2) {
    pairings.push({
      type: 'rookie_2v2',
      typeLabel: '🎓 Phòng PK 2v2 Tập Sự (Cứu nhóm chăm ít KC)',
      idols: rookies.map((r) => r.creatorId),
      onlineCount: rookies.filter((r) => r.isLiveNow).length,
      reason: `Gom ${rookies.map((r) => `@${r.creatorId}`).join(', ')} đánh 2v2 có quản lý dẫn nhịp + quà mồi nhỏ để kéo mắt xem, tránh ngồi solo 3 tiếng tay trắng!`,
      suggestedSlot: '20:30 – 21:30',
    });
  }

  return pairings;
}

function findCurrentLiveStruggles(params: {
  records: IdolXRayRecord[];
  snapshot?: IdolRealtimeFeedSnapshot | null;
  minMinutes: number;
  maxKc: number;
  minViewers: number;
  nowMs: number;
}): LiveStruggleItem[] {
  const { records, snapshot, minMinutes, maxKc, minViewers, nowMs } = params;
  const rtIndex = indexRealtimeRecords(snapshot, 15 * 60_000, nowMs);
  if (!rtIndex.fresh) return [];

  const byId = new Map(records.map((r) => [normalizeIdolHandle(r.creatorId), r]));
  const struggles: LiveStruggleItem[] = [];

  for (const [cid, rec] of rtIndex.byId.entries()) {
    if (!rec.isLive) continue;
    const xr = byId.get(cid);
    if (!xr) continue; // strictly agency idols only

    // Cross-midnight safeguard: at 00:00 VN, Port 8080 resets todayLiveMinutes & diamondsToday to 0
    // while liveDurationMinutes keeps counting from before midnight (e.g. 206p live with 0 KC today!).
    // Use the smaller of liveDurationMinutes and todayLiveMinutes when todayLiveMinutes < liveDurationMinutes - 10
    // so overnight sessions that already earned KC before midnight NEVER falsely trigger low_kc at 00:01!
    const crossedMidnight =
      rec.liveDurationMinutes > 0 && rec.todayLiveMinutes + 10 < rec.liveDurationMinutes;
    const durForKc = crossedMidnight
      ? rec.todayLiveMinutes
      : Math.max(rec.liveDurationMinutes || 0, rec.todayLiveMinutes || 0);
    const durForViewers = Math.max(rec.liveDurationMinutes || 0, rec.todayLiveMinutes || 0);
    const isLowKc = durForKc >= minMinutes && rec.diamondsToday < maxKc;
    const isLowViewers =
      !crossedMidnight && durForViewers >= 30 && rec.viewers < minViewers && rec.diamondsToday < 300;
    if (!isLowKc && !isLowViewers) continue;

    struggles.push({
      creatorId: xr.creatorId,
      liveDurationMinutes: rec.liveDurationMinutes || durForViewers,
      todayLiveMinutes: rec.todayLiveMinutes,
      diamondsToday: rec.diamondsToday,
      viewers: rec.viewers,
      reason: isLowKc && isLowViewers ? 'both' : isLowKc ? 'low_kc' : 'low_viewers',
      kcPerHourHistorical: xr.kcPerHour,
      pkSharePct: xr.pkSharePct,
    });
  }

  return struggles.sort((a, b) => b.liveDurationMinutes - a.liveDurationMinutes);
}

/**
 * Feature A: Real-time "Đang LIVE nhưng Đói KC / Ít mắt" alerts -> Management Group (1x/idol/day).
 */
export function detectLiveStruggleAlerts(params: {
  dataset: MonthDataset;
  snapshot: IdolRealtimeFeedSnapshot;
  dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
  config: ManagementCoachConfig;
  state: ManagementCoachState;
  vnNow: VnNowParts;
  nowMs?: number;
}): {
  allStruggles: LiveStruggleItem[];
  alertsToSend: Array<{ creatorId: string; summary: string; message: string }>;
} {
  const { dataset, snapshot, dailyLedger, config, state, vnNow } = params;
  const nowMs = params.nowMs ?? Date.now();
  const report = buildAgencyXRayReport({
    dataset,
    snapshot,
    dailyLedger,
    coachConfig: config,
    nowDate: new Date(nowMs),
  });
  const allStruggles = report.liveStrugglesNow;
  // Never fire live_struggle alerts during quiet hours (00:00–07:30 VN)
  if (
    !config.liveStruggleAlertEnabled ||
    allStruggles.length === 0 ||
    vnNow.minutesSinceMidnight < 7 * 60 + 30
  ) {
    return { allStruggles, alertsToSend: [] };
  }

  const isSameDay = state.lastRunDate === vnNow.dateStr;
  const sentToday = new Set(isSameDay ? state.liveStruggleSentToday || [] : []);
  const alertsToSend: Array<{ creatorId: string; summary: string; message: string }> = [];

  for (const s of allStruggles) {
    const cid = normalizeIdolHandle(s.creatorId);
    if (sentToday.has(cid)) continue;

    const issueLabel =
      s.reason === 'both'
        ? `mới ${s.diamondsToday} KC & chỉ ${s.viewers} mắt xem`
        : s.reason === 'low_kc'
        ? `mới ${s.diamondsToday} KC (chưa có kèo PK)`
        : `chỉ ${s.viewers} mắt xem`;

    const advice =
      s.kcPerHourHistorical >= 700
        ? `Trụ cột thường đạt ${s.kcPerHourHistorical} KC/h (${s.pkSharePct}% PK) nhưng đang ngồi solo! Vào ghép ngay 1 kèo PK để phá băng!`
        : `Vào phòng hỗ trợ mở kèo PK 2v2, nhắc chỉnh góc máy/ánh sáng & thả quà mồi nhỏ kéo đề xuất ngay trong phiên nhé!`;

    const msg = [
      `🚨 CỨU PHÒNG ĐANG LIVE — ĐÓI KC / ÍT MẮT (${vnNow.timeStr})`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `• @${s.creatorId} đang LIVE được ${s.liveDurationMinutes} phút (tổng hôm nay ${s.todayLiveMinutes}p) nhưng ${issueLabel}.`,
      `👉 ${advice}`,
    ].join('\n');

    alertsToSend.push({
      creatorId: s.creatorId,
      summary: `@${s.creatorId} đang LIVE ${s.liveDurationMinutes}p (${issueLabel})`,
      message: msg,
    });
  }

  return { allStruggles, alertsToSend };
}

/**
 * Feature B: Prime-Time Empty Stage & Smart PK Pairing Briefing -> Management Group (20:30 & 21:30 VN).
 */
export function buildPrimeTimeStageAndPkMessage(params: {
  dataset: MonthDataset;
  snapshot?: IdolRealtimeFeedSnapshot | null;
  dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
  vnNow: VnNowParts;
  nowDate?: Date;
}): string {
  const { dataset, snapshot, dailyLedger, vnNow } = params;
  const nowDate = params.nowDate ?? new Date();
  const xray = buildAgencyXRayReport({ dataset, snapshot, dailyLedger, nowDate });

  const pillars = xray.records.filter(
    (r) => r.diamonds >= 20_000 || r.prevMonthTier >= 2 || r.prevMonthDiamonds >= 30_000
  );
  const livePillars = pillars.filter((r) => r.isLiveNow);
  const offPillars = pillars.filter((r) => !r.isLiveNow && r.diamonds > 0);
  const liveAll = xray.records.filter((r) => r.isLiveNow);

  const isEmptyStage = pillars.length >= 2 && livePillars.length < Math.min(2, Math.ceil(pillars.length / 2));

  const lines: string[] = [];
  lines.push(
    isEmptyStage
      ? `🚨 BÁO ĐỘNG TRỐNG SÂN GIỜ VÀNG & GỢI Ý GHÉP PK (${vnNow.timeStr})`
      : `🔥 ĐIỂM DANH GIỜ VÀNG & GỢI Ý GHÉP PK (${vnNow.timeStr})`
  );
  lines.push(`🗓️ ${vnNow.displayDate} · Đang LIVE: ${liveAll.length} Idol (${livePillars.length}/${pillars.length} trụ cột)`);
  if (xray.recentDailyAvgKc !== null && xray.earlyDailyAvgKc !== null && xray.paceChangePct !== null) {
    lines.push(
      `📉 Nhịp doanh thu: ${formatDiamonds(xray.recentDailyAvgKc)} KC/ngày (so với đầu tháng ${formatDiamonds(xray.earlyDailyAvgKc)}/ngày: ${xray.paceChangePct >= 0 ? '+' : ''}${xray.paceChangePct}%)`
    );
  }
  lines.push(`═══════════════════`);

  if (liveAll.length > 0) {
    lines.push('');
    lines.push(`🟢 ĐANG MỞ SÓNG LÚC NÀY (${liveAll.length}):`);
    liveAll.slice(0, 6).forEach((r) => {
      lines.push(
        `  • @${r.creatorId} — ${r.todayMinutes}p · ${r.viewersNow} mắt · ${formatDiamonds(r.todayDiamonds)} KC hôm nay`
      );
    });
  } else {
    lines.push('');
    lines.push(`⚠️ HIỆN CHƯA CÓ IDOL NÀO MỞ SÓNG VÀO KHUNG GIỜ VÀNG!`);
  }

  if (offPillars.length > 0) {
    lines.push('');
    lines.push(`🔴 TRỤ CỘT CHƯA LÊN SÓNG GIỜ VÀNG (${offPillars.length}):`);
    offPillars.slice(0, 6).forEach((r) => {
      const doneTag = r.todayMinutes >= 60 ? `đã live ${r.todayMinutes}p sớm hơn` : r.todayMinutes > 0 ? `mới ${r.todayMinutes}/60p` : 'chưa live hôm nay';
      lines.push(`  ▸ @${r.creatorId} (${formatDiamonds(r.diamonds)} KC · ${doneTag})`);
    });
  }

  if (xray.pkPairings.length > 0) {
    lines.push('');
    lines.push(`🥊 GỢI Ý GHÉP KÈO PK TĂNG DOANH THU TỐI NAY:`);
    xray.pkPairings.forEach((p, idx) => {
      const onlineTag = p.onlineCount > 0 ? ` [${p.onlineCount}/${p.idols.length} đang LIVE]` : '';
      lines.push(`  ${idx + 1}. ${p.typeLabel}${onlineTag} (${p.suggestedSlot})`);
      lines.push(`     → ${p.reason}`);
    });
  }

  lines.push('');
  lines.push(`═══════════════════`);
  lines.push(`🤖 Trợ Lý Tăng Trưởng · TikTok LIVE KPI Studio`);
  return lines.join('\n').trim();
}

/**
 * Feature D: Daily/Weekly KC Leaderboard & Motivation Board — STRICTLY USD-FREE!
 * Safe to send to an Idol Community Zalo Group (contains ONLY KC, LIVE days/minutes, Tiers — ZERO $, ZERO agency %).
 */
export function buildDailyKcLeaderboardMessage(params: {
  dataset: MonthDataset;
  snapshot?: IdolRealtimeFeedSnapshot | null;
  dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
  vnNow: VnNowParts;
  nowDate?: Date;
}): string {
  const { dataset, snapshot, dailyLedger, vnNow } = params;
  const nowDate = params.nowDate ?? new Date();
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

  const lines: string[] = [];
  lines.push(`🏆 BẢNG ĐUA TOP KIM CƯƠNG & CHĂM CHỈ — TEAM SA MEDIA`);
  lines.push(`🗓️ ${vnNow.displayDate} (${vnNow.timeStr}) · ⏳ Còn ${remainingDays} ngày trong ${effDataset.label}`);
  lines.push(`═══════════════════`);

  // 1. Top Today KC from realtime Port 8080
  const agencyIds = new Set(effDataset.creators.map((c) => normalizeIdolHandle(c.id)));
  const todayTop = rtIndex.fresh
    ? Array.from(rtIndex.byId.values())
        .filter((r) => agencyIds.has(normalizeIdolHandle(r.creatorId)) && r.diamondsToday > 0)
        .sort((a, b) => b.diamondsToday - a.diamondsToday)
        .slice(0, 5)
    : [];

  if (todayTop.length > 0) {
    const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
    lines.push('');
    lines.push(`⚡ TOP BỨT PHÁ HÔM NAY:`);
    todayTop.forEach((r, idx) => {
      lines.push(
        `  ${medals[idx] || '•'} @${r.displayId}: +${formatDiamonds(r.diamondsToday)} KC (${r.todayLiveMinutes}p LIVE)`
      );
    });
  }

  // 2. Top Monthly KC & Next Tier Progress
  const monthTop = [...summary.creatorEvaluations]
    .filter((ev) => ev.creator.diamonds > 0)
    .sort((a, b) => b.creator.diamonds - a.creator.diamonds)
    .slice(0, 7);

  if (monthTop.length > 0) {
    const medals = ['👑', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣'];
    lines.push('');
    lines.push(`💎 BẢNG VÀNG LŨY KẾ ${effDataset.label.toUpperCase()}:`);
    monthTop.forEach((ev, idx) => {
      const nextTarget = ev.nextTierTargetDiamonds;
      const pctStr =
        nextTarget && nextTarget > 0
          ? ` (${Math.min(99, Math.round((ev.creator.diamonds / nextTarget) * 100))}% tới B${ev.currentTier + 1})`
          : '';
      lines.push(
        `  ${medals[idx] || '•'} @${ev.creator.id} — ${formatDiamonds(ev.creator.diamonds)} KC · Bậc ${ev.currentTier}${pctStr}`
      );
    });
  }

  // 3. Consistency Heroes (Done >= 60p today OR top valid live days)
  const doneToday = rtIndex.fresh
    ? Array.from(rtIndex.byId.values())
        .filter((r) => agencyIds.has(normalizeIdolHandle(r.creatorId)) && r.todayLiveMinutes >= 60)
        .sort((a, b) => b.todayLiveMinutes - a.todayLiveMinutes)
    : [];

  if (doneToday.length > 0) {
    lines.push('');
    lines.push(
      `⭐ VINH DANH CHỐT NGÀY HỢP LỆ HÔM NAY (${doneToday.length} bạn ≥ 60 phút):`
    );
    lines.push(
      `  ${doneToday.slice(0, 10).map((r) => `@${r.displayId} (${r.todayLiveMinutes}p)`).join(' · ')}`
    );
  }

  lines.push('');
  lines.push(`🔥 Cả nhà giữ đều khung giờ vàng 20h–23h30 & nhắn anh hỗ trợ ghép kèo PK để cùng nhau lên bậc đẹp tháng này nhé! 💪`);
  return stripUsdStrict(lines.join('\n').trim());
}
