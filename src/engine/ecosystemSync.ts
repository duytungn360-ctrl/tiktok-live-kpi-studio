import type {
  BackstageViolationItem,
  EcosystemSyncAudit,
  IdolRealtimeFeedSnapshot,
  IdolRealtimeRecord,
  ManagementCoachConfig,
  ManagementCoachState,
  MappedIdolPrivateGroup,
  MonthDataset,
} from '../types/kpi';
import { DIAMOND_TO_USD, evaluateMonth, floorCents, formatDiamonds } from './kpiEngine';
import { indexRealtimeRecords, normalizeIdolHandle } from './realtimeOverlay';
import type { VnNowParts } from './reportBuilder';

function stripUsdStrict(text: string): string {
  return text.replace(/\$[\d.,]+/g, '').replace(/\$/g, '').trim();
}

/**
 * Ecosystem Sync v4 — Unified 360° Cross-System Audit between:
 *  - TikTok LIVE Backstage (authoritative 7-card payouts & creator list)
 *  - TikTok Idol Web Port 8080 (read-only realtime live status, private Zalo groups, contracts & agents)
 */
export function buildEcosystemSyncAudit(params: {
  dataset: MonthDataset;
  snapshot?: IdolRealtimeFeedSnapshot | null;
  mappedPrivateGroups?: MappedIdolPrivateGroup[];
  nowMs?: number;
}): EcosystemSyncAudit {
  const { dataset, snapshot, mappedPrivateGroups } = params;
  const nowMs = params.nowMs ?? Date.now();

  // Accept up to 4 hours old cached snapshot for structural audits (contracts / agent / missing IDs)
  const rtIndex = indexRealtimeRecords(snapshot, 4 * 60 * 60_000, nowMs);
  const port8080Available = rtIndex.fresh && rtIndex.byId.size > 0;
  const summary = evaluateMonth(dataset);
  const mappedById = new Map(
    (mappedPrivateGroups || []).map((m) => [normalizeIdolHandle(m.creatorId), m])
  );

  const bsSet = new Set<string>();
  let matchedCount = 0;
  const missingIn8080Active: EcosystemSyncAudit['missingIn8080Active'] = [];
  const missingPrivateZaloGroup: EcosystemSyncAudit['missingPrivateZaloGroup'] = [];
  const contractAlerts: EcosystemSyncAudit['contractAlerts'] = [];
  const starBreakthroughWatch: EcosystemSyncAudit['starBreakthroughWatch'] = [];

  // Agent scorecard accumulator
  const agentMap = new Map<
    string,
    {
      agentName: string;
      idolCount: number;
      activeIdols: number;
      totalDiamonds: number;
      totalHours: number;
      liveNowCount: number;
      done60mTodayCount: number;
      slumpingCount: number;
    }
  >();

  for (const ev of summary.creatorEvaluations) {
    const c = ev.creator;
    if (!c.id || c.id === '-') continue;
    const cid = normalizeIdolHandle(c.id);
    bsSet.add(cid);

    const rec: IdolRealtimeRecord | undefined = port8080Available ? rtIndex.byId.get(cid) : undefined;
    if (rec) {
      matchedCount += 1;
    } else if (
      port8080Available &&
      (c.diamonds > 0 || c.validLiveDays > 0 || c.prevMonthDiamonds >= 5_000)
    ) {
      missingIn8080Active.push({
        creatorId: c.id,
        diamonds: c.diamonds,
        validLiveDays: c.validLiveDays,
        liveHours: Math.round(c.liveHours * 10) / 10,
        prevMonthDiamonds: c.prevMonthDiamonds,
      });
    }

    const agentLabel =
      (rec?.agent && rec.agent.trim()) ||
      (rec?.groupName && rec.groupName.trim()) ||
      (c.manager && c.manager.trim()) ||
      'Chưa gán quản lý';

    // Track missing safe 1-1 private Zalo group for active earning idols (>= 5K KC)
    if (port8080Available && c.diamonds >= 5_000) {
      const m = mappedById.get(cid);
      if (m && !m.isSafePrivateGroup) {
        missingPrivateZaloGroup.push({
          creatorId: c.id,
          diamonds: c.diamonds,
          agent: agentLabel,
        });
      }
    }

    // Contract Renewal Guard (from Port 8080 contract_days_left <= 60 for earning idols)
    if (
      rec &&
      typeof rec.contractDaysLeft === 'number' &&
      rec.contractDaysLeft >= 0 &&
      rec.contractDaysLeft <= 60 &&
      (c.diamonds >= 10_000 || c.prevMonthDiamonds >= 15_000 || c.prevMonthTier >= 2)
    ) {
      const urgency: EcosystemSyncAudit['contractAlerts'][number]['urgency'] =
        rec.contractDaysLeft <= 14
          ? 'critical_14d'
          : rec.contractDaysLeft <= 30
          ? 'warning_30d'
          : 'upcoming_60d';
      contractAlerts.push({
        creatorId: c.id,
        diamonds: c.diamonds,
        contractEnd: rec.contractEnd || `Còn ${rec.contractDaysLeft} ngày`,
        contractDaysLeft: rec.contractDaysLeft,
        urgency,
        agent: agentLabel,
      });
    }

    // Star Cards 4–7 Watch (Maintain +2% OR Breakthrough +2.5% = 1% + 0.5% + 1%)
    if (
      (c.starMaintainEligible || c.starBreakthroughEligible) &&
      (c.diamonds >= 1_000 || c.prevMonthDiamonds >= 10_000)
    ) {
      const kind: 'maintain' | 'breakthrough' = c.starMaintainEligible
        ? 'maintain'
        : 'breakthrough';
      const potentialExtraRatePct = kind === 'maintain' ? 2.0 : 2.5;
      const alreadyEarnedRate =
        kind === 'maintain'
          ? ev.starMaintainRate * 100
          : (ev.activeInteractionRate + ev.consistentPresenceRate + ev.starBreakthroughRate) * 100;
      const remainingRate = Math.max(0, potentialExtraRatePct - alreadyEarnedRate);
      const potentialExtraUsd = floorCents(c.diamonds * DIAMOND_TO_USD * (remainingRate / 100));

      starBreakthroughWatch.push({
        creatorId: c.id,
        diamonds: c.diamonds,
        kind,
        starDays: c.starDays,
        activeInteractionDays: c.activeInteractionDays,
        consistentPresenceDays: c.consistentPresenceDays,
        longSessionRatePct:
          typeof c.longSessionRatePct === 'number' && Number.isFinite(c.longSessionRatePct)
            ? c.longSessionRatePct
            : null,
        potentialExtraRatePct,
        potentialExtraUsd,
      });
    }

    // Agent Accountability Scorecard
    const bucket = agentMap.get(agentLabel) ?? {
      agentName: agentLabel,
      idolCount: 0,
      activeIdols: 0,
      totalDiamonds: 0,
      totalHours: 0,
      liveNowCount: 0,
      done60mTodayCount: 0,
      slumpingCount: 0,
    };
    bucket.idolCount += 1;
    if (c.diamonds > 0 || c.validLiveDays > 0 || c.liveHours > 0) bucket.activeIdols += 1;
    bucket.totalDiamonds += c.diamonds;
    bucket.totalHours += c.liveHours;
    if (rec?.isLive) bucket.liveNowCount += 1;
    if (rec && rec.todayLiveMinutes >= 60) bucket.done60mTodayCount += 1;
    if (c.prevMonthTier >= 2 && ev.currentTier < c.prevMonthTier) bucket.slumpingCount += 1;
    agentMap.set(agentLabel, bucket);
  }

  let onlyIn8080Count = 0;
  if (port8080Available) {
    for (const cid of rtIndex.byId.keys()) {
      if (!bsSet.has(cid)) onlyIn8080Count += 1;
    }
  }

  missingIn8080Active.sort((a, b) => b.diamonds - a.diamonds || b.prevMonthDiamonds - a.prevMonthDiamonds);
  missingPrivateZaloGroup.sort((a, b) => b.diamonds - a.diamonds);
  contractAlerts.sort((a, b) => a.contractDaysLeft - b.contractDaysLeft || b.diamonds - a.diamonds);
  starBreakthroughWatch.sort((a, b) => b.diamonds - a.diamonds);

  const agentScorecards = Array.from(agentMap.values())
    .map((a) => ({
      agentName: a.agentName,
      idolCount: a.idolCount,
      activeIdols: a.activeIdols,
      totalDiamonds: a.totalDiamonds,
      avgKcPerHour: a.totalHours >= 0.5 ? Math.round(a.totalDiamonds / a.totalHours) : 0,
      liveNowCount: a.liveNowCount,
      done60mTodayCount: a.done60mTodayCount,
      slumpingCount: a.slumpingCount,
    }))
    .sort((a, b) => b.totalDiamonds - a.totalDiamonds || b.activeIdols - a.activeIdols);

  return {
    port8080Available,
    port8080FetchedAtVn: snapshot?.fetchedAtVn ?? null,
    backstageTotal: bsSet.size,
    port8080Total: port8080Available ? rtIndex.byId.size : 0,
    matchedCount,
    missingIn8080Active,
    missingPrivateZaloGroup,
    onlyIn8080Count,
    contractAlerts,
    agentScorecards,
    starBreakthroughWatch,
  };
}

/**
 * Detects earning Idols whose contract (from Port 8080) has reached <= 60d, <= 30d, or <= 14d
 * with milestone-bucket dedup so management is warned early and NEVER spammed!
 */
export function detectContractRenewalAlerts(params: {
  audit: EcosystemSyncAudit;
  config: ManagementCoachConfig;
  state: ManagementCoachState;
  vnNow: VnNowParts;
}): {
  alertsToSend: Array<{ creatorId: string; dedupKey: string; summary: string; message: string }>;
} {
  const { audit, config, state, vnNow } = params;
  if (config.contractRenewalAlertEnabled === false || audit.contractAlerts.length === 0) {
    return { alertsToSend: [] };
  }

  const seen = new Set(state.contractAlertedKeys || []);
  const alertsToSend: Array<{ creatorId: string; dedupKey: string; summary: string; message: string }> = [];

  for (const item of audit.contractAlerts) {
    const cid = normalizeIdolHandle(item.creatorId);
    const dedupKey = `${cid}_${item.urgency}`;
    if (seen.has(dedupKey)) continue;

    const tag =
      item.urgency === 'critical_14d'
        ? '🚨 KHẨN CẤP (≤ 14 NGÀY)'
        : item.urgency === 'warning_30d'
        ? '⚠️ CẢNH BÁO (≤ 30 NGÀY)'
        : '📅 SẮP TỚI HẠN (≤ 60 NGÀY)';

    const msg = [
      `${tag} — HỢP ĐỒNG IDOL SẮP HẾT HẠN (${vnNow.displayDate})`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `• @${item.creatorId} (doanh số tháng: ${formatDiamonds(item.diamonds)} KC · Phụ trách: ${item.agent})`,
      `• Thời hạn HĐ (Port 8080): còn ${item.contractDaysLeft} ngày (hết hạn: ${item.contractEnd}).`,
      `👉 Liên hệ 1-1 chăm sóc & chốt gia hạn sớm kẻo đối thủ kéo mất trụ cột nhé!`,
    ].join('\n');

    alertsToSend.push({
      creatorId: item.creatorId,
      dedupKey,
      summary: `HĐ @${item.creatorId} còn ${item.contractDaysLeft} ngày (${item.contractEnd})`,
      message: msg,
    });
  }

  return { alertsToSend };
}

/**
 * Safely builds a strictly USD-free personal Violation Alert to forward to an opted-in Idol's
 * verified private 1-1 Zalo group (NEVER targets management group or shared multi-idol groups!).
 */
export function buildPersonalViolationForwardMessages(params: {
  newViolations: BackstageViolationItem[];
  mappedPrivateGroups: MappedIdolPrivateGroup[];
  coachConfig: ManagementCoachConfig;
  managementGroupId: string;
  vnNow: VnNowParts;
}): Array<{
  creatorId: string;
  targetGroupId: string;
  targetGroupName: string;
  summary: string;
  message: string;
}> {
  const { newViolations, mappedPrivateGroups, coachConfig, managementGroupId, vnNow } = params;
  if (
    !coachConfig.directIdolCoachingEnabled ||
    coachConfig.forwardViolationToIdolEnabled === false ||
    newViolations.length === 0
  ) {
    return [];
  }

  const mgmtGid = String(managementGroupId || '').trim();
  const byId = new Map(mappedPrivateGroups.map((m) => [normalizeIdolHandle(m.creatorId), m]));
  const out: Array<{
    creatorId: string;
    targetGroupId: string;
    targetGroupName: string;
    summary: string;
    message: string;
  }> = [];

  for (const v of newViolations) {
    const cid = normalizeIdolHandle(v.creatorId);
    if (!cid || /^\d+$/.test(cid) || cid.includes('backstage') || cid.includes('không rõ')) {
      continue;
    }
    const target = byId.get(cid);
    if (!target || !target.isSafePrivateGroup || !target.optedIn || !target.groupId) {
      continue;
    }
    if (mgmtGid && target.groupId === mgmtGid) continue;

    const deadlineNote = v.appealDeadline
      ? `Hạn kháng cáo: ${v.appealDeadline}.`
      : 'Cần kiểm tra & kháng cáo sớm trong vòng 24 giờ.';

    const msg = stripUsdStrict(
      [
        `⚠️ NHẮC KHẨN PHÒNG LIVE — PHÁT HIỆN CẢNH BÁO TỪ TIKTOK (${vnNow.timeStr})`,
        `Chào em @${target.displayId}, hệ thống Backstage vừa ghi nhận 1 cảnh báo trên phòng LIVE của em:`,
        `• Lý do: ${v.reason}`,
        v.penalty ? `• Hình thức: ${v.penalty}` : '',
        `• ${deadlineNote}`,
        `👉 Em điều chỉnh ngay nội dung/góc máy tránh bị khóa phiên và nhắn ngay cho anh nếu cần hỗ trợ gửi kháng cáo 1-1 nhé!`,
      ]
        .filter(Boolean)
        .join('\n')
    );

    out.push({
      creatorId: target.displayId,
      targetGroupId: target.groupId,
      targetGroupName: target.groupName,
      summary: `Chuyển tiếp cảnh báo Vi phạm Backstage → nhóm riêng @${target.displayId}`,
      message: msg,
    });
  }

  return out;
}
