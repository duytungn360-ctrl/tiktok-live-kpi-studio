import { describe, expect, it } from 'vitest';
import { getInitialDatasets } from '../data/seedData';
import type { IdolRealtimeFeedSnapshot, MonthDataset } from '../types/kpi';
import {
  buildFinalSprintCountdownMessage,
  buildTierKeepVsBounceAnalysis,
  detectPillarAbsentAlerts,
  evaluateDirectIdolCoaching,
  getDefaultManagementCoachConfig,
  getInitialManagementCoachState,
  resolveMappedIdolPrivateGroups,
} from './managementCoach';
import { getVnTimeParts } from './reportBuilder';

function buildDecLikeDataset(): MonthDataset {
  const base = getInitialDatasets().find((d) => d.month === '2026-11')!;
  return {
    ...base,
    month: '2026-12',
    label: 'Tháng 12/2026',
    daysInMonth: 31,
    currentDay: 15,
    diamondBenchmark: 1_063_403,
    lastUpdated: '14/12/2026 22:00:00(UTC+00:00)',
    creators: [
      {
        id: 'emvixinh99',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 4,
        prevMonthDiamonds: 300_087,
        diamonds: 154_000,
        battleDiamonds: 140_000,
        validLiveDays: 10,
        liveHours: 41,
        starMaintainEligible: false,
        starBreakthroughEligible: false,
        starDays: 0,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
      },
      {
        id: 'nyny17087',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 3,
        prevMonthDiamonds: 252_212,
        diamonds: 80_000,
        battleDiamonds: 70_000,
        validLiveDays: 9,
        liveHours: 34,
        starMaintainEligible: true,
        starBreakthroughEligible: false,
        starDays: 9,
        activeInteractionDays: 0,
        consistentPresenceDays: 0,
        syncFromDaily: false,
      },
      {
        id: 'emtam0000',
        manager: 'samedia2312',
        eligibleDays: 31,
        prevMonthTier: 1,
        prevMonthDiamonds: 0,
        diamonds: 48_000,
        battleDiamonds: 40_000,
        validLiveDays: 11,
        liveHours: 51,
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
        diamonds: 88_000,
        battleDiamonds: 70_000,
        validLiveDays: 14,
        liveHours: 73,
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

describe('Management Coach & Bonus Optimizer (Features ①②③④)', () => {
  it('Feature ②: recommends PULL_HARD mid-month vs BOUNCE_NEXT_MONTH when gap is unrealistic on Day 29', () => {
    const ds = buildDecLikeDataset();

    // Mid-month (Dec 15 -> 17 days remaining): @emvixinh99 needs 146K / 17 = ~8.6K/day -> PULL_HARD!
    const midRes = buildTierKeepVsBounceAnalysis(ds, new Date('2026-12-15T12:00:00Z'));
    const emviMid = midRes.find((x) => x.creatorId === 'emvixinh99')!;
    expect(emviMid).toBeDefined();
    expect(emviMid.verdict).toBe('PULL_HARD');
    expect(emviMid.directCard1GainUsd).toBe(75);
    expect(emviMid.nextMonthBounceExtraUsd).toBe(45); // 300K * 1% * (4% - 2.5%)

    // Late month (Dec 29 -> 3 days remaining): 146K / 3 = ~48.7K/day -> BOUNCE_NEXT_MONTH!
    const lateRes = buildTierKeepVsBounceAnalysis(
      { ...ds, currentDay: 29 },
      new Date('2026-12-29T12:00:00Z')
    );
    const emviLate = lateRes.find((x) => x.creatorId === 'emvixinh99')!;
    expect(emviLate.verdict).toBe('BOUNCE_NEXT_MONTH');
    expect(emviLate.verdictLabel).toContain('BÀN ĐẠP 4%');
  });

  it('Feature ①: detects Pillar Idols absent >= 2 days and enforces 2-day cooldown', () => {
    const ds = buildDecLikeDataset();
    const now = new Date('2026-12-15T12:00:00Z');
    const nowSec = Math.floor(now.getTime() / 1000);
    const vnNow = getVnTimeParts(now);

    const snapshot: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now.toISOString(),
      fetchedAtVn: '19:00 15/12/2026',
      fetchedAtTs: now.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 2,
      records: [
        {
          creatorId: 'nyny17087',
          displayId: 'nyny17087',
          nickname: 'Nyny',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 0,
          requiredLiveMinutes: 60,
          diamondsToday: 0,
          diamondsMonth: 80_000,
          monthLiveMinutes: 2040,
          monthLiveDays: 9,
          lastLiveEndTs: nowSec - 52 * 3600, // 52h offline (>= 2 days!)
          offlineText: 'Off 2 ngày',
          offlineDays: 2,
        },
        {
          creatorId: 'emvixinh99',
          displayId: 'emvixinh99',
          nickname: 'Ha Vi',
          isLive: true,
          liveDurationMinutes: 40,
          viewers: 5,
          todayLiveMinutes: 40,
          requiredLiveMinutes: 60,
          diamondsToday: 1000,
          diamondsMonth: 155_000,
          monthLiveMinutes: 2500,
          monthLiveDays: 10,
          lastLiveEndTs: null,
          offlineText: '',
        },
      ],
    };

    const cfg = getDefaultManagementCoachConfig();
    const st = getInitialManagementCoachState();
    const r1 = detectPillarAbsentAlerts({
      dataset: ds,
      snapshot,
      config: cfg,
      state: st,
      vnNow,
      nowMs: now.getTime(),
    });
    expect(r1.alertsToSend).toHaveLength(1);
    expect(r1.alertsToSend[0].creatorId).toBe('nyny17087');
    expect(r1.alertsToSend[0].message).toContain('NGHỈ 2 NGÀY');

    // Cooldown: next day (only 1 day later) MUST NOT re-alert!
    const nextDay = new Date('2026-12-16T12:00:00Z');
    const r2 = detectPillarAbsentAlerts({
      dataset: ds,
      snapshot,
      config: cfg,
      state: { ...st, lastAbsentAlertDate: { nyny17087: '2026-12-15' } },
      vnNow: getVnTimeParts(nextDay),
      nowMs: nextDay.getTime(),
    });
    expect(r2.alertsToSend).toHaveLength(0);
  });

  it('Feature ④: builds Final-7-Days Card 3 Sprint Countdown with Keep-vs-Bounce & High-ROI 4% targets', () => {
    const ds = buildDecLikeDataset();
    const now = new Date('2026-12-26T14:00:00Z'); // 21:00 VN
    const msg = buildFinalSprintCountdownMessage({
      dataset: { ...ds, currentDay: 26 },
      vnNow: getVnTimeParts(now),
      nowDate: now,
    });

    expect(msg.startsWith('#')).toBe(false);
    expect(msg).not.toContain('NaN');
    expect(msg).toContain('ĐẾM NGƯỢC QUỸ 3');
    expect(msg).toContain('70%');
    expect(msg).toContain('@emtam0000');
    expect(msg).toContain('@emvixinh99');
    expect(msg).toContain('TIỀN MIỄN PHÍ');
  });

  it('Feature ③: strictly isolates management/shared groups, requires opt-in, sends USD-free personal coaching, and never spams baseline milestones', () => {
    const ds = buildDecLikeDataset();
    const now = new Date('2026-12-15T12:30:00Z'); // 19:30 VN
    const nowSec = Math.floor(now.getTime() / 1000);
    const vnNow = getVnTimeParts(now);
    const mgmtGroupId = '1126912709468018001';

    const snapshot: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now.toISOString(),
      fetchedAtVn: '19:30 15/12/2026',
      fetchedAtTs: now.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 4,
      records: [
        // 1. Safe unique private group (opted-in) -> offline 5m with 46p -> SHOULD get personal_short_live + personal_daily_goal!
        {
          creatorId: 'emvixinh99',
          displayId: 'emvixinh99',
          nickname: 'Ha Vi',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 46,
          requiredLiveMinutes: 60,
          diamondsToday: 1200,
          diamondsMonth: 155_200,
          monthLiveMinutes: 2500,
          monthLiveDays: 10,
          lastLiveEndTs: nowSec - 300,
          offlineText: 'Off',
          zaloGroupId: '999000111',
          zaloGroupName: 'Nhóm riêng Em Vi',
        },
        // 2. Mapped to Management Group -> MUST BE BLOCKED!
        {
          creatorId: 'nyny17087',
          displayId: 'nyny17087',
          nickname: 'Nyny',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 0,
          requiredLiveMinutes: 60,
          diamondsToday: 0,
          diamondsMonth: 80_000,
          monthLiveMinutes: 2040,
          monthLiveDays: 9,
          lastLiveEndTs: nowSec - 3600,
          offlineText: 'Off',
          zaloGroupId: mgmtGroupId,
          zaloGroupName: 'TIK TĂNG TRƯỞNG',
        },
        // 3 & 4. Shared group between 2 idols -> BOTH MUST BE BLOCKED!
        {
          creatorId: 'emtam0000',
          displayId: 'emtam0000',
          nickname: 'Em Tam',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 0,
          requiredLiveMinutes: 60,
          diamondsToday: 0,
          diamondsMonth: 48_000,
          monthLiveMinutes: 3060,
          monthLiveDays: 11,
          lastLiveEndTs: nowSec - 3600,
          offlineText: 'Off',
          zaloGroupId: '888777666',
          zaloGroupName: 'Nhóm chung Team A',
        },
        {
          creatorId: 'ubb3008',
          displayId: 'ubb3008',
          nickname: 'Ubb',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 70, // Just completed day 15 -> Level 2!
          requiredLiveMinutes: 60,
          diamondsToday: 1500,
          diamondsMonth: 89_500,
          monthLiveMinutes: 4450,
          monthLiveDays: 15,
          lastLiveEndTs: nowSec - 600,
          offlineText: 'Off',
          zaloGroupId: '888777666',
          zaloGroupName: 'Nhóm chung Team A',
        },
      ],
    };

    const cfg = {
      ...getDefaultManagementCoachConfig(),
      directIdolCoachingEnabled: true,
      enabledIdolIds: ['emvixinh99', 'nyny17087', 'emtam0000', 'ubb3008'],
      // Explicitly give ubb3008 a private override to test milestone congrats!
      idolGroupOverrides: {
        ubb3008: { groupId: '777111222', groupName: 'Nhóm riêng Ubb' },
      },
    };

    const mapped = resolveMappedIdolPrivateGroups({
      dataset: ds,
      snapshot,
      coachConfig: cfg,
      managementGroupId: mgmtGroupId,
      nowDate: now,
    });
    expect(mapped.find((m) => m.creatorId === 'emvixinh99')?.isSafePrivateGroup).toBe(true);
    expect(mapped.find((m) => m.creatorId === 'ubb3008')?.isSafePrivateGroup).toBe(true);
    expect(mapped.find((m) => m.creatorId === 'nyny17087')?.isSafePrivateGroup).toBe(false);
    expect(mapped.find((m) => m.creatorId === 'emtam0000')?.isSafePrivateGroup).toBe(false);

    // Run 1: Baseline initialization -> NEVER sends milestone congrats on first run!
    const baseState = getInitialManagementCoachState();
    const eval1 = evaluateDirectIdolCoaching({
      dataset: ds,
      snapshot,
      coachConfig: cfg,
      coachState: baseState,
      managementGroupId: mgmtGroupId,
      vnNow,
      nowMs: now.getTime(),
      allowDailyReminderNow: true,
    });
    expect(eval1.wasBaselineInit).toBe(true);
    expect(eval1.messages.some((m) => m.kind === 'personal_milestone_win')).toBe(false);
    expect(eval1.messages.every((m) => m.targetGroupId !== mgmtGroupId && m.targetGroupId !== '888777666')).toBe(true);
    expect(eval1.messages.every((m) => !m.message.includes('$') && !m.message.startsWith('#'))).toBe(true);
    expect(eval1.messages.some((m) => m.kind === 'personal_short_live' && m.creatorId === 'emvixinh99')).toBe(true);

    // Run 2: After baseline initialized, ubb3008 crosses from Activity Level 1 -> Level 2 -> SHOULD congratulate!
    const initializedState = {
      ...baseState,
      initializedMilestones: true,
      knownCreatorMilestones: {
        ...eval1.nextKnownMilestones,
        ubb3008: { month: '2026-12', tier: 2, activityLevel: 1 }, // previously Level 1
      },
    };
    const eval2 = evaluateDirectIdolCoaching({
      dataset: ds,
      snapshot,
      coachConfig: cfg,
      coachState: initializedState,
      managementGroupId: mgmtGroupId,
      vnNow,
      nowMs: now.getTime(),
      allowDailyReminderNow: false,
    });
    const celeb = eval2.messages.find((m) => m.kind === 'personal_milestone_win' && m.creatorId === 'ubb3008');
    expect(celeb).toBeDefined();
    expect(celeb!.targetGroupId).toBe('777111222');
    expect(celeb!.message).toContain('Cấp 2 Năng động');
    expect(celeb!.message).not.toContain('$');
  });
});
