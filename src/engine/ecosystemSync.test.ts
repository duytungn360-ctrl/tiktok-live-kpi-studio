import { describe, expect, it } from 'vitest';
import type { IdolRealtimeFeedSnapshot, MonthDataset } from '../types/kpi';
import {
  buildEcosystemSyncAudit,
  buildPersonalViolationForwardMessages,
  detectContractRenewalAlerts,
} from './ecosystemSync';
import {
  getDefaultManagementCoachConfig,
  getInitialManagementCoachState,
  resolveMappedIdolPrivateGroups,
} from './managementCoach';
import {
  evaluateRealtimeEventAlerts,
  getDefaultIdolWebRealtimeConfig,
  getInitialIdolWebRealtimeState,
  parseIdolWebPayload,
} from './realtimeOverlay';
import { getVnTimeParts } from './reportBuilder';

function buildEcoDataset(): MonthDataset {
  return {
    month: '2026-12',
    label: 'Tháng 12/2026',
    agencyName: 'samedia2312',
    region: 'VN',
    daysInMonth: 31,
    currentDay: 26,
    lastUpdated: '25/12/2026 20:35:37(UTC+00:00)',
    diamondBenchmark: 1_063_403,
    validLiveRatePct: 28,
    totalEligibleCount: 66,
    dailyLogs: [],
    creators: [
      {
        id: 'emvixinh99',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 4,
        prevMonthDiamonds: 300_087,
        diamonds: 196_000, // Only 4K away from B3 (200K), which STILL pays 0% because prevMonthTier=4!
        battleDiamonds: 165_000,
        validLiveDays: 15,
        liveHours: 58,
        starMaintainEligible: false,
        starBreakthroughEligible: false,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
      },
      {
        id: 'jennybolero',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 1,
        prevMonthDiamonds: 1,
        diamonds: 77_682, // 2,318 KC away from B2 (80K) -> REAL 4% retroactive jump!
        battleDiamonds: 5_000,
        validLiveDays: 25,
        liveHours: 113,
        starMaintainEligible: false,
        starBreakthroughEligible: true,
        starDays: 14,
        activeInteractionDays: 12,
        consistentPresenceDays: 16,
        longSessionRatePct: 82.5,
        syncFromDaily: false,
      },
      {
        id: 'narra0102',
        manager: 'samedia2312',
        eligibleDays: 16,
        prevMonthTier: 1,
        prevMonthDiamonds: 0,
        diamonds: 7_969,
        battleDiamonds: 0,
        validLiveDays: 4,
        liveHours: 11.8,
        starMaintainEligible: false,
        starBreakthroughEligible: false,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
      },
    ],
  };
}

describe('Ecosystem Sync v4 & Production Bug Fixes', () => {
  it('Bug Fixes #1 & #2: NEVER alerts 0%-payout intermediate B3 for dropped B4 pillar (@emvixinh99), and NEVER duplicates near_tier_live across 00:00 VN midnight', () => {
    const ds = buildEcoDataset();
    const t24 = new Date('2026-12-24T13:37:00Z'); // 20:37 VN Dec 24
    const t25 = new Date('2026-12-24T17:00:47Z'); // 00:00:47 VN Dec 25 (midnight rollover!)
    const rtCfg = getDefaultIdolWebRealtimeConfig();
    const baseState = getInitialIdolWebRealtimeState();

    const snap: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: t24.toISOString(),
      fetchedAtVn: '20:37 24/12/2026',
      fetchedAtTs: t24.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 2,
      records: [
        {
          creatorId: 'emvixinh99',
          displayId: 'emvixinh99',
          nickname: 'Ha Vi',
          isLive: true,
          liveDurationMinutes: 40,
          viewers: 35,
          todayLiveMinutes: 40,
          requiredLiveMinutes: 60,
          diamondsToday: 0,
          diamondsMonth: 196_000,
          monthLiveMinutes: 3480,
          monthLiveDays: 15,
          lastLiveEndTs: null,
          offlineText: '',
        },
        {
          creatorId: 'jennybolero',
          displayId: 'jennybolero',
          nickname: 'Jenny',
          isLive: true,
          liveDurationMinutes: 60,
          viewers: 12,
          todayLiveMinutes: 60,
          requiredLiveMinutes: 60,
          diamondsToday: 0,
          diamondsMonth: 77_682,
          monthLiveMinutes: 6780,
          monthLiveDays: 25,
          lastLiveEndTs: null,
          offlineText: '',
        },
      ],
    };

    // Run 1 at 20:37 Dec 24:
    // - @emvixinh99 MUST NOT trigger (B3 is still 0% because prevMonthTier=4!)
    // - @jennybolero MUST trigger (B2 = 4% retroactive!)
    const ev1 = evaluateRealtimeEventAlerts({
      dataset: ds,
      snapshot: snap,
      config: rtCfg,
      state: baseState,
      vnNow: getVnTimeParts(t24),
      nowMs: t24.getTime(),
    });
    expect(ev1.alerts.some((a) => a.creatorId === 'emvixinh99')).toBe(false);
    const jennyAlert = ev1.alerts.find((a) => a.creatorId === 'jennybolero' && a.kind === 'near_tier_live');
    expect(jennyAlert).toBeDefined();
    expect(jennyAlert!.dedupKey).toBe('2026-12_jennybolero_B2');

    // Run 2 at 00:00:47 Dec 25 (next VN day!): @jennybolero MUST NOT duplicate!
    const stateAfterEv1 = {
      ...baseState,
      alertDate: '2026-12-24',
      alertedNearTierKeys: ev1.nextAlertedNearTierKeys,
    };
    const ev2 = evaluateRealtimeEventAlerts({
      dataset: ds,
      snapshot: { ...snap, fetchedAtTs: t25.getTime(), fetchedAtIso: t25.toISOString() },
      config: rtCfg,
      state: stateAfterEv1,
      vnNow: getVnTimeParts(t25),
      nowMs: t25.getTime(),
    });
    expect(ev2.alerts.some((a) => a.creatorId === 'jennybolero' && a.kind === 'near_tier_live')).toBe(false);

    // Run 3: When @emvixinh99 reaches 296,000 KC (4K away from B4 = 300K maintain 2.5%) -> MUST trigger!
    const dsNearB4: MonthDataset = {
      ...ds,
      creators: ds.creators.map((c) => (c.id === 'emvixinh99' ? { ...c, diamonds: 296_000 } : c)),
    };
    const ev3 = evaluateRealtimeEventAlerts({
      dataset: dsNearB4,
      snapshot: snap,
      config: rtCfg,
      state: stateAfterEv1,
      vnNow: getVnTimeParts(t24),
      nowMs: t24.getTime(),
    });
    const emviB4 = ev3.alerts.find((a) => a.creatorId === 'emvixinh99' && a.kind === 'near_tier_live');
    expect(emviB4).toBeDefined();
    expect(emviB4!.message).toContain('giữ Bậc 4');
  });

  it('parses Port 8080 contracts & agents, detects Backstage<->8080 sync diffs, Star Cards 5-7, Contract Renewal alerts, and USD-free personal violation forwarding', () => {
    const ds = buildEcoDataset();
    const now = new Date('2026-12-26T05:10:00Z'); // 12:10 VN
    const vnNow = getVnTimeParts(now);
    const mgmtGid = '1126912709468018001';

    // Parse raw Port 8080 payload including contract_days_left, contract_end, agent, zalo_group_id
    const parsed8080 = parseIdolWebPayload({
      idols: [
        {
          tiktok_unique_id: 'emvixinh99',
          nickname: 'Ha Vi',
          is_live: false,
          today_live_minutes: 0,
          diamonds_today: 0,
          diamonds_month: 196_000,
          month_live_minutes: 3480,
          month_live_days: 15,
          contract_start: '2025-01-10',
          contract_end: '2027-01-08',
          contract_days_left: 13, // <= 14d critical!
          agent: 'Quản lý A',
          zalo_group_id: '555000111',
          zalo_group_name: 'Nhóm riêng Em Vi',
        },
        {
          tiktok_unique_id: 'jennybolero',
          nickname: 'Jenny',
          is_live: true,
          today_live_minutes: 90,
          diamonds_today: 2000,
          diamonds_month: 79_682,
          month_live_minutes: 6870,
          month_live_days: 26,
          contract_days_left: 180,
          agent: 'Quản lý B',
          zalo_group_id: '555000222',
          zalo_group_name: 'Nhóm riêng Jenny',
        },
      ],
    });
    expect(parsed8080).toHaveLength(2);
    expect(parsed8080[0].contractDaysLeft).toBe(13);
    expect(parsed8080[0].agent).toBe('Quản lý A');

    const snapshot: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now.toISOString(),
      fetchedAtVn: '12:10 26/12/2026',
      fetchedAtTs: now.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 2,
      records: parsed8080,
    };

    const coachCfg = {
      ...getDefaultManagementCoachConfig(),
      directIdolCoachingEnabled: true,
      enabledIdolIds: ['jennybolero'],
    };
    const mapped = resolveMappedIdolPrivateGroups({
      dataset: ds,
      snapshot,
      coachConfig: coachCfg,
      managementGroupId: mgmtGid,
      nowDate: now,
    });

    const audit = buildEcosystemSyncAudit({
      dataset: ds,
      snapshot,
      mappedPrivateGroups: mapped,
      nowMs: now.getTime(),
    });

    // @narra0102 has 7,969 KC on Backstage but is missing from Port 8080!
    expect(audit.matchedCount).toBe(2);
    expect(audit.missingIn8080Active.map((m) => m.creatorId)).toEqual(['narra0102']);
    // @emvixinh99 has 13d contract left -> critical_14d!
    expect(audit.contractAlerts).toHaveLength(1);
    expect(audit.contractAlerts[0].creatorId).toBe('emvixinh99');
    expect(audit.contractAlerts[0].urgency).toBe('critical_14d');
    // Star Breakthrough watch catches @jennybolero (+2.5%)
    expect(audit.starBreakthroughWatch.some((s) => s.creatorId === 'jennybolero' && s.potentialExtraRatePct === 2.5)).toBe(true);
    // Agent scorecards separate Quản lý A, Quản lý B, and samedia2312
    expect(audit.agentScorecards.some((a) => a.agentName === 'Quản lý A')).toBe(true);
    expect(audit.agentScorecards.some((a) => a.agentName === 'Quản lý B')).toBe(true);

    // Contract alert fires once and deduplicates
    const cAlerts1 = detectContractRenewalAlerts({
      audit,
      config: coachCfg,
      state: getInitialManagementCoachState(),
      vnNow,
    });
    expect(cAlerts1.alertsToSend).toHaveLength(1);
    expect(cAlerts1.alertsToSend[0].message).toContain('HỢP ĐỒNG IDOL SẮP HẾT HẠN');

    const cAlerts2 = detectContractRenewalAlerts({
      audit,
      config: coachCfg,
      state: { ...getInitialManagementCoachState(), contractAlertedKeys: [cAlerts1.alertsToSend[0].dedupKey] },
      vnNow,
    });
    expect(cAlerts2.alertsToSend).toHaveLength(0);

    // Violation forwarder sends ONLY to opted-in @jennybolero, ignores bogus "@1" & non-opted-in @emvixinh99, strictly USD-free!
    const forwards = buildPersonalViolationForwardMessages({
      newViolations: [
        {
          id: 'v1',
          creatorId: '1',
          reason: 'Hình ảnh tĩnh',
          violationTime: '26/12',
          penalty: 'Cảnh báo',
          appealStatus: '',
          appealDeadline: '',
          manager: '',
          month: '2026-12',
        },
        {
          id: 'v2',
          creatorId: 'emvixinh99',
          reason: 'Âm thanh',
          violationTime: '26/12',
          penalty: 'Cảnh báo',
          appealStatus: '',
          appealDeadline: '',
          manager: '',
          month: '2026-12',
        },
        {
          id: 'v3',
          creatorId: 'jennybolero',
          reason: 'Hình ảnh tĩnh với chất lượng thấp',
          violationTime: '26/12',
          penalty: 'Hạn chế đề xuất',
          appealStatus: 'Có thể kháng cáo',
          appealDeadline: '27/12 12:00',
          manager: '',
          month: '2026-12',
        },
      ],
      mappedPrivateGroups: mapped,
      coachConfig: coachCfg,
      managementGroupId: mgmtGid,
      vnNow,
    });
    expect(forwards).toHaveLength(1);
    expect(forwards[0].creatorId).toBe('jennybolero');
    expect(forwards[0].targetGroupId).toBe('555000222');
    expect(forwards[0].message).not.toContain('$');
    expect(forwards[0].message).toContain('Hình ảnh tĩnh');
  });
});
