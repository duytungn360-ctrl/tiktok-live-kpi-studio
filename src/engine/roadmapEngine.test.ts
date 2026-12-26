import { describe, expect, it } from 'vitest';
import { getInitialDatasets } from '../data/seedData';
import type { IdolRealtimeFeedSnapshot, MonthDataset } from '../types/kpi';
import { buildZaloReportMessage, getDefaultZaloConfig } from './reportBuilder';
import { buildAgencyBonusRoadmaps } from './roadmapEngine';

describe('Dynamic $1.1K+ Max-Bonus Roadmap Engine', () => {
  it('generates both Safe (~$772) and $1.1K+ ($1,130+) concrete creator action plans for Nov 2026', () => {
    const nov = getInitialDatasets().find((d) => d.month === '2026-11')!;
    const roadmaps = buildAgencyBonusRoadmaps(nov);

    expect(roadmaps.currentBonus).toBe(509.96);
    expect(roadmaps.milestone1Safe).not.toBeNull();
    expect(roadmaps.milestone2Stretch).not.toBeNull();

    // Milestone 1: Cấp 2 (80%) -> ~$772
    expect(roadmaps.milestone1Safe!.targetRevenueLevel).toBe(2);
    expect(roadmaps.milestone1Safe!.projectedSummary.totalBonus).toBeGreaterThan(770);
    expect(roadmaps.milestone1Safe!.tasks.some((t) => t.creatorId === 'ceeeee07')).toBe(true);
    expect(roadmaps.milestone1Safe!.tasks.some((t) => t.creatorId === 'emvixinh99')).toBe(true);

    // Milestone 2: Cấp 3 (90%) -> > $1,100 ($1.1K target!)
    expect(roadmaps.milestone2Stretch!.targetRevenueLevel).toBe(3);
    expect(roadmaps.milestone2Stretch!.projectedSummary.totalBonus).toBeGreaterThan(1100);
    expect(roadmaps.milestone2Stretch!.tasks.some((t) => t.creatorId === 'nyny17087')).toBe(true);
    expect(roadmaps.milestone2Stretch!.tasks.some((t) => t.creatorId === 'emvixinh99')).toBe(true);
    expect(roadmaps.milestone2Stretch!.tasks.some((t) => t.creatorId === 'ceeeee07')).toBe(true);
  });

  it('reconciles daily 08:00 report with Port 8080 realtime data, warns on dropped-tier trap (@emvixinh99), and builds 3-tier Max-Bonus roadmap', () => {
    const now = new Date('2026-12-26T14:20:00Z'); // 21:20 VN Dec 26
    const dec26: MonthDataset = {
      month: '2026-12',
      label: 'Tháng 12/2026',
      agencyName: 'samedia2312',
      region: 'VN',
      daysInMonth: 31,
      currentDay: 26,
      lastUpdated: '25/12/2026 20:35:37(UTC+00:00)',
      diamondBenchmark: 1_063_403,
      validLiveRatePct: 26,
      totalEligibleCount: 66,
      dailyLogs: [],
      creators: [
        { id: 'emvixinh99', manager: 'samedia2312', eligibleDays: 31, prevMonthTier: 4, prevMonthDiamonds: 300_087, diamonds: 198_642, battleDiamonds: 165_000, validLiveDays: 15, liveHours: 58.1, starMaintainEligible: false, starBreakthroughEligible: false, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0, syncFromDaily: false },
        { id: 'ubb3008', manager: 'samedia2312', eligibleDays: 31, prevMonthTier: 1, prevMonthDiamonds: 31_980, diamonds: 126_742, battleDiamonds: 78_000, validLiveDays: 20, liveHours: 108.5, starMaintainEligible: false, starBreakthroughEligible: false, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0, syncFromDaily: false },
        { id: 'nyny17087', manager: 'samedia2312', eligibleDays: 31, prevMonthTier: 3, prevMonthDiamonds: 252_212, diamonds: 117_942, battleDiamonds: 94_000, validLiveDays: 16, liveHours: 57.4, starMaintainEligible: true, starBreakthroughEligible: false, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0, syncFromDaily: false },
        { id: 'nii_yeuuu', manager: 'samedia2312', eligibleDays: 31, prevMonthTier: 2, prevMonthDiamonds: 98_192, diamonds: 113_192, battleDiamonds: 83_000, validLiveDays: 22, liveHours: 90.8, starMaintainEligible: false, starBreakthroughEligible: false, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0, syncFromDaily: false },
        { id: 'emtam0000', manager: 'samedia2312', eligibleDays: 28, prevMonthTier: 1, prevMonthDiamonds: 0, diamonds: 102_400, battleDiamonds: 65_000, validLiveDays: 21, liveHours: 108.2, starMaintainEligible: false, starBreakthroughEligible: false, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0, syncFromDaily: false },
        { id: 'jennybolero', manager: 'samedia2312', eligibleDays: 31, prevMonthTier: 1, prevMonthDiamonds: 1, diamonds: 94_744, battleDiamonds: 7_000, validLiveDays: 25, liveHours: 113.5, starMaintainEligible: false, starBreakthroughEligible: true, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0, syncFromDaily: false },
        { id: 'camtuu511', manager: 'samedia2312', eligibleDays: 31, prevMonthTier: 1, prevMonthDiamonds: 7_730, diamonds: 32_717, battleDiamonds: 11_000, validLiveDays: 25, liveHours: 104.1, starMaintainEligible: false, starBreakthroughEligible: true, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0, syncFromDaily: false },
        { id: 'narra0102', manager: 'samedia2312', eligibleDays: 16, prevMonthTier: 1, prevMonthDiamonds: 0, diamonds: 7_969, battleDiamonds: 0, validLiveDays: 4, liveHours: 11.8, starMaintainEligible: false, starBreakthroughEligible: false, starDays: 0, activeInteractionDays: 0, consistentPresenceDays: 0, syncFromDaily: false },
      ],
    };

    const rtSnap: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now.toISOString(),
      fetchedAtVn: '21:20 26/12/2026',
      fetchedAtTs: now.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 3,
      records: [
        { creatorId: 'narra0102', displayId: 'narra0102', nickname: 'Narra', isLive: true, liveDurationMinutes: 45, viewers: 7, todayLiveMinutes: 45, requiredLiveMinutes: 60, diamondsToday: 10_374, diamondsMonth: 18_343, monthLiveMinutes: 750, monthLiveDays: 4, lastLiveEndTs: null, offlineText: '' },
        { creatorId: 'emtam0000', displayId: 'emtam0000', nickname: 'Tam', isLive: true, liveDurationMinutes: 127, viewers: 6, todayLiveMinutes: 249, requiredLiveMinutes: 60, diamondsToday: 9_043, diamondsMonth: 111_443, monthLiveMinutes: 6740, monthLiveDays: 22, lastLiveEndTs: null, offlineText: '' },
        { creatorId: 'jennybolero', displayId: 'jennybolero', nickname: 'Jenny', isLive: true, liveDurationMinutes: 41, viewers: 9, todayLiveMinutes: 41, requiredLiveMinutes: 60, diamondsToday: 4_466, diamondsMonth: 99_210, monthLiveMinutes: 6850, monthLiveDays: 25, lastLiveEndTs: null, offlineText: '' },
      ],
    };

    // 1. Roadmap engine detects @emvixinh99 B4->B3 0% trap and never assigns partial B3 push
    const rm = buildAgencyBonusRoadmaps(dec26, undefined, now);
    expect(rm.trapWarnings.some((w) => w.creatorId === 'emvixinh99' && w.nextZeroPayoutTier === 3)).toBe(true);
    expect(rm.milestone1Safe!.tasks.some((t) => t.creatorId === 'emvixinh99' && t.targetDiamonds < 300_000)).toBe(false);
    expect(rm.milestone3Max).not.toBeNull();
    expect(rm.milestone3Max!.targetRevenuePct).toBe(100);

    // 2. Daily 08:00 report reconciles with Port 8080 realtime data across ALL 3 messages!
    const report = buildZaloReportMessage([dec26], getDefaultZaloConfig(), {
      now,
      forceReportType: 'daily',
      realtimeSnapshot: rtSnap,
    });
    expect(report.messages).toHaveLength(3);
    expect(report.messages[0]).toContain('Đối chiếu Realtime 8080');
    expect(report.messages[0]).toContain('+23.88K KC');
    expect(report.messages[1]).toContain('Đối chiếu Realtime 8080');
    expect(report.messages[1]).toContain('CẢNH BÁO BẪY TỤT BẬC');
    expect(report.messages[1]).toContain('@emvixinh99');
    expect(report.messages[1]).toContain('MỐC 3 (MAX THƯỞNG');
    expect(report.messages[2]).not.toContain('$');
  });
});
