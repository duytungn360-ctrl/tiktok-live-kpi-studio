import { describe, expect, it } from 'vitest';
import type { IdolRealtimeFeedSnapshot, MonthDataset } from '../types/kpi';
import { evaluateMonth } from './kpiEngine';
import {
  buildFinalSprintCountdownMessage,
  getDefaultManagementCoachConfig,
  getInitialManagementCoachState,
} from './managementCoach';
import { getVnTimeParts } from './reportBuilder';
import {
  buildAgencyXRayReport,
  buildDailyKcLeaderboardMessage,
  buildPrimeTimeStageAndPkMessage,
  detectLiveStruggleAlerts,
} from './revenueAccelerator';
import { generateActionRecommendations } from './solutionEngine';

function buildRealDec18Dataset(): MonthDataset {
  return {
    month: '2026-12',
    label: 'Tháng 12/2026',
    agencyName: 'samedia2312',
    region: 'VN',
    daysInMonth: 31,
    currentDay: 18,
    lastUpdated: '18/12/2026 08:01:51(UTC+00:00)',
    diamondBenchmark: 1_063_403,
    validLiveRatePct: 24.6,
    totalEligibleCount: 65,
    dailyLogs: [],
    syncSnapshots: {
      '2026-12-06': { emvixinh99: { diamonds: 291_744, battleDiamonds: 200_000, liveHours: 20, validLiveDays: 6, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0 } },
      '2026-12-10': { emvixinh99: { diamonds: 428_482, battleDiamonds: 300_000, liveHours: 30, validLiveDays: 10, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0 } },
      '2026-12-14': { emvixinh99: { diamonds: 533_023, battleDiamonds: 370_000, liveHours: 40, validLiveDays: 14, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0 } },
      '2026-12-15': { emvixinh99: { diamonds: 550_066, battleDiamonds: 380_000, liveHours: 42, validLiveDays: 15, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0 } },
      '2026-12-16': { emvixinh99: { diamonds: 574_321, battleDiamonds: 400_000, liveHours: 44, validLiveDays: 16, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0 } },
      '2026-12-17': { emvixinh99: { diamonds: 587_082, battleDiamonds: 410_000, liveHours: 45, validLiveDays: 17, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0 } },
      '2026-12-18': { emvixinh99: { diamonds: 591_733, battleDiamonds: 415_452, liveHours: 46, validLiveDays: 18, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0 } },
    },
    creators: [
      {
        id: 'emvixinh99',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 4,
        prevMonthDiamonds: 300_087,
        diamonds: 165_024,
        battleDiamonds: 140_000,
        validLiveDays: 11,
        liveHours: 46.2,
        starMaintainEligible: false,
        starBreakthroughEligible: false,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
      },
      {
        id: 'nii_yeuuu',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 2,
        prevMonthDiamonds: 98_192,
        diamonds: 104_127,
        battleDiamonds: 78_000,
        validLiveDays: 17,
        liveHours: 71.8,
        starMaintainEligible: false,
        starBreakthroughEligible: false,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
      },
      {
        id: 'ubb3008',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 1,
        prevMonthDiamonds: 31_980,
        diamonds: 96_098,
        battleDiamonds: 68_000,
        validLiveDays: 16,
        liveHours: 82.2,
        starMaintainEligible: false,
        starBreakthroughEligible: false,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
      },
      {
        id: 'emtam0000',
        manager: 'samedia2312',
        eligibleDays: 28,
        prevMonthTier: 1,
        prevMonthDiamonds: 0,
        diamonds: 60_200,
        battleDiamonds: 38_500,
        validLiveDays: 13,
        liveHours: 63.4,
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
        diamonds: 50_420,
        battleDiamonds: 1_500, // 3% PK!
        validLiveDays: 18,
        liveHours: 67.2,
        starMaintainEligible: false,
        starBreakthroughEligible: true,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
      },
      {
        id: 'lem.8386',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 1,
        prevMonthDiamonds: 0,
        diamonds: 1_981,
        battleDiamonds: 179,
        validLiveDays: 14,
        liveHours: 36.9,
        starMaintainEligible: false,
        starBreakthroughEligible: false,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
      },
      {
        id: 'ch.xala',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 1,
        prevMonthDiamonds: 7,
        diamonds: 138,
        battleDiamonds: 116,
        validLiveDays: 7,
        liveHours: 18.0,
        starMaintainEligible: false,
        starBreakthroughEligible: false,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
      },
      {
        id: 'ceeeee07',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 1,
        prevMonthDiamonds: 72_771,
        diamonds: 0,
        battleDiamonds: 0,
        validLiveDays: 0,
        liveHours: 0,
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

describe('Backstage Tier-Up Audit Fixes + Revenue Accelerator (Features A/B/C/D)', () => {
  it('Backstage audit fix: recommends B1->B2 retroactive 4% jumps (@emtam0000, @jennybolero) and NEVER miscalculates B2->B3 as 4% for dropped B4 pillar (@emvixinh99)', () => {
    const ds = buildRealDec18Dataset();
    const summary = evaluateMonth(ds);
    const recs = generateActionRecommendations(ds, summary);

    // @emtam0000 (60.2K -> 80K, 0% -> 4%) MUST be recommended!
    const emtamRec = recs.find((r) => r.creatorId === 'emtam0000' && r.category === 'tier_up');
    expect(emtamRec).toBeDefined();
    expect(emtamRec!.title).toContain('0% → 4%');
    expect(emtamRec!.directBonusGain).toBeGreaterThanOrEqual(32);

    // @emvixinh99 (prevMonthTier=4, currentTier=2) MUST NOT get a false tier_up for B3 (still 0%!)
    const emviFalseTierUp = recs.find((r) => r.creatorId === 'emvixinh99' && r.category === 'tier_up');
    expect(emviFalseTierUp).toBeUndefined();
    const emviMaintain = recs.find((r) => r.creatorId === 'emvixinh99' && r.category === 'tier_maintain');
    expect(emviMaintain).toBeDefined();

    // Sprint countdown "Mỏ vàng hồi tố 4%" MUST prioritize @emtam0000/@jennybolero, NOT already-4% @ubb3008!
    const sprintMsg = buildFinalSprintCountdownMessage({
      dataset: { ...ds, currentDay: 26 },
      vnNow: getVnTimeParts(new Date('2026-12-26T14:00:00Z')),
      nowDate: new Date('2026-12-26T14:00:00Z'),
    });
    expect(sprintMsg).toContain('@emtam0000');
    expect(sprintMsg).toContain('0%→4%');
    expect(sprintMsg).not.toContain('NaN');
  });

  it('Feature C: X-Ray classifies goldmines, slumping pillars, low-efficiency grinders, churned idols, and pace drop', () => {
    const ds = buildRealDec18Dataset();
    const xray = buildAgencyXRayReport({ dataset: ds, nowDate: new Date('2026-12-18T15:25:00Z') });

    const byId = new Map(xray.records.map((r) => [r.creatorId, r]));
    expect(byId.get('jennybolero')?.category).toBe('pk_goldmine');
    expect(byId.get('emtam0000')?.category).toBe('pk_goldmine');
    expect(byId.get('emvixinh99')?.category).toBe('pillar_slump');
    expect(byId.get('lem.8386')?.category).toBe('low_efficiency');
    expect(byId.get('ceeeee07')?.category).toBe('churned_from_prev');
    expect(byId.get('ubb3008')?.category).toBe('star_performer');

    // Pace dropped significantly from early ~48.6K/d to recent ~14.7K/d
    expect(xray.earlyDailyAvgKc).toBeGreaterThan(40_000);
    expect(xray.recentDailyAvgKc).toBeLessThan(20_000);
    expect(xray.paceChangePct!).toBeLessThan(-50);

    // Smart PK Pairings include cross_pull + peer_pk + rookie_2v2
    expect(xray.pkPairings.some((p) => p.type === 'cross_pull')).toBe(true);
    expect(xray.pkPairings.some((p) => p.type === 'rookie_2v2')).toBe(true);
  });

  it('Feature A: detects live struggling agency rooms (>=45m & <100 KC or <5 viewers), ignores non-agency idols, and deduplicates per day', () => {
    const ds = buildRealDec18Dataset();
    const now = new Date('2026-12-18T14:00:00Z'); // 21:00 VN
    const vnNow = getVnTimeParts(now);
    const snapshot: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now.toISOString(),
      fetchedAtVn: '21:00 18/12/2026',
      fetchedAtTs: now.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 3,
      records: [
        // Struggling agency idol: 65m live, 35 KC, 2 viewers -> MUST ALERT
        {
          creatorId: 'lem.8386',
          displayId: 'lem.8386',
          nickname: 'Lem',
          isLive: true,
          liveDurationMinutes: 65,
          viewers: 2,
          todayLiveMinutes: 65,
          requiredLiveMinutes: 60,
          diamondsToday: 35,
          diamondsMonth: 2016,
          monthLiveMinutes: 2280,
          monthLiveDays: 15,
          lastLiveEndTs: null,
          offlineText: '',
        },
        // Healthy agency idol: 87m live, 8378 KC, 8 viewers -> MUST NOT ALERT
        {
          creatorId: 'jennybolero',
          displayId: 'jennybolero',
          nickname: 'Jenny',
          isLive: true,
          liveDurationMinutes: 87,
          viewers: 8,
          todayLiveMinutes: 87,
          requiredLiveMinutes: 60,
          diamondsToday: 8378,
          diamondsMonth: 58798,
          monthLiveMinutes: 4120,
          monthLiveDays: 19,
          lastLiveEndTs: null,
          offlineText: '',
        },
        // Unrelated non-agency Port 8080 idol -> MUST IGNORE
        {
          creatorId: 'random_external_999',
          displayId: 'random_external_999',
          nickname: 'External',
          isLive: true,
          liveDurationMinutes: 90,
          viewers: 1,
          todayLiveMinutes: 90,
          requiredLiveMinutes: 60,
          diamondsToday: 0,
          diamondsMonth: 0,
          monthLiveMinutes: 90,
          monthLiveDays: 1,
          lastLiveEndTs: null,
          offlineText: '',
        },
      ],
    };

    const cfg = getDefaultManagementCoachConfig();
    const state = getInitialManagementCoachState();

    const first = detectLiveStruggleAlerts({
      dataset: ds,
      snapshot,
      config: cfg,
      state,
      vnNow,
      nowMs: now.getTime(),
    });
    expect(first.alertsToSend).toHaveLength(1);
    expect(first.alertsToSend[0].creatorId).toBe('lem.8386');
    expect(first.alertsToSend[0].message).toContain('CỨU PHÒNG ĐANG LIVE');

    // Second run same day -> deduplicated!
    const second = detectLiveStruggleAlerts({
      dataset: ds,
      snapshot,
      config: cfg,
      state: { ...state, lastRunDate: vnNow.dateStr, liveStruggleSentToday: ['lem.8386'] },
      vnNow,
      nowMs: now.getTime(),
    });
    expect(second.alertsToSend).toHaveLength(0);

    // Midnight rollover (00:01 VN): Port 8080 resets todayLiveMinutes=1 & diamondsToday=0 while liveDurationMinutes=206 -> MUST NOT false-alarm!
    const midnight = new Date('2026-12-26T17:01:35Z'); // 00:01:35 VN Dec 27
    const midnightSnap: IdolRealtimeFeedSnapshot = {
      ...snapshot,
      fetchedAtIso: midnight.toISOString(),
      fetchedAtTs: midnight.getTime(),
      records: [
        {
          creatorId: 'jennybolero',
          displayId: 'jennybolero',
          nickname: 'Jenny',
          isLive: true,
          liveDurationMinutes: 202,
          viewers: 8,
          todayLiveMinutes: 2,
          requiredLiveMinutes: 60,
          diamondsToday: 0,
          diamondsMonth: 109_310,
          monthLiveMinutes: 6800,
          monthLiveDays: 25,
          lastLiveEndTs: null,
          offlineText: '',
        },
      ],
    };
    const atMidnight = detectLiveStruggleAlerts({
      dataset: ds,
      snapshot: midnightSnap,
      config: cfg,
      state,
      vnNow: getVnTimeParts(midnight),
      nowMs: midnight.getTime(),
    });
    expect(atMidnight.allStruggles).toHaveLength(0);
    expect(atMidnight.alertsToSend).toHaveLength(0);
  });

  it('Feature B & D: builds Prime-Time Empty Stage + PK Pairing alert and strictly USD-free Daily KC Leaderboard', () => {
    const ds = buildRealDec18Dataset();
    const now = new Date('2026-12-18T14:30:00Z'); // 21:30 VN
    const vnNow = getVnTimeParts(now);
    const snapshot: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now.toISOString(),
      fetchedAtVn: '21:30 18/12/2026',
      fetchedAtTs: now.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 2,
      records: [
        {
          creatorId: 'jennybolero',
          displayId: 'jennybolero',
          nickname: 'Jenny',
          isLive: true,
          liveDurationMinutes: 87,
          viewers: 8,
          todayLiveMinutes: 120,
          requiredLiveMinutes: 60,
          diamondsToday: 8378,
          diamondsMonth: 58798,
          monthLiveMinutes: 4120,
          monthLiveDays: 19,
          lastLiveEndTs: null,
          offlineText: '',
        },
        {
          creatorId: 'emtam0000',
          displayId: 'emtam0000',
          nickname: 'Em Tam',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 270,
          requiredLiveMinutes: 60,
          diamondsToday: 2813,
          diamondsMonth: 63013,
          monthLiveMinutes: 4070,
          monthLiveDays: 14,
          lastLiveEndTs: Math.floor(now.getTime() / 1000) - 3600,
          offlineText: 'Off',
        },
      ],
    };

    const primeMsg = buildPrimeTimeStageAndPkMessage({
      dataset: ds,
      snapshot,
      vnNow,
      nowDate: now,
    });
    expect(primeMsg.startsWith('#')).toBe(false);
    expect(primeMsg).toContain('TRỐNG SÂN GIỜ VÀNG');
    expect(primeMsg).toContain('GỢI Ý GHÉP KÈO PK');
    expect(primeMsg).toContain('@jennybolero');

    const lbMsg = buildDailyKcLeaderboardMessage({
      dataset: ds,
      snapshot,
      vnNow,
      nowDate: now,
    });
    expect(lbMsg.startsWith('#')).toBe(false);
    expect(lbMsg).not.toContain('$');
    expect(lbMsg).toContain('BẢNG ĐUA TOP KIM CƯƠNG');
    expect(lbMsg).toContain('@jennybolero');
    expect(lbMsg).toContain('@emtam0000');
  });
});
