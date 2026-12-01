import { describe, expect, it } from 'vitest';
import { getInitialDatasets } from '../data/seedData';
import {
  evaluateMonth,
  floorCents,
  formatHours,
  formatHoursCeil,
  getProratedActivityThresholds,
  getProratedTierActivityGate,
  getRemainingDaysUtc,
} from './kpiEngine';
import { generateActionRecommendations } from './solutionEngine';

describe('TikTok LIVE Backstage [VN] 2026 KPI Engine', () => {
  it('matches live TikTok LIVE Backstage November 2026 (28/11 15:33 UTC) to the exact cent', () => {
    const datasets = getInitialDatasets();
    const nov = datasets.find((d) => d.month === '2026-11')!;
    const summary = evaluateMonth(nov);

    expect(summary.totalDiamonds).toBe(708_191);
    expect(summary.totalBattleDiamonds).toBe(553_536);
    expect(summary.card1TierBonus).toBe(191.05);
    expect(summary.card2ActivityBonus).toBe(118.98);
    expect(summary.card3RevenueBonus).toBe(141.63);
    expect(summary.card4StarMaintainBonus).toBe(58.28);
    expect(summary.card5ActiveInteractionBonus).toBe(0);
    expect(summary.card6ConsistentPresenceBonus).toBe(0);
    expect(summary.card7StarBreakthroughBonus).toBe(0);
    expect(summary.totalBonus).toBe(509.96);

    const byId = new Map(summary.creatorEvaluations.map((e) => [e.creator.id, e]));
    expect(byId.get('nyny17087')!.totalBonus).toBe(230.04);
    expect(byId.get('emvixinh99')!.totalBonus).toBe(144.21);
    expect(byId.get('nii_yeuuu')!.totalBonus).toBe(71.01);
    expect(byId.get('ceeeee07')!.totalBonus).toBe(47.01);
    expect(byId.get('ubb3008')!.totalBonus).toBe(10.42);
    expect(byId.get('miu6868__')!.totalBonus).toBe(2.71);
    expect(byId.get('miu6868__')!.meetsActivityGate).toBe(true);
    expect(formatHoursCeil(byId.get('miu6868__')!.hoursToNextActivity)).toBe('0h57m');
    expect(formatHoursCeil(byId.get('nii_yeuuu')!.hoursToNextActivity)).toBe('5h36m');
    expect(byId.get('camtuu511')!.totalBonus).toBe(1.93);
    expect(byId.get('cobecuoito26')!.totalBonus).toBe(1.61);
    expect(byId.get('bupbebangbonh')!.totalBonus).toBe(0.77);
  });

  it('matches live TikTok Backstage proration rules (Card 1 + Card 2 ceil days & exact minutes)', () => {
    // Card 1: 27d -> 7d/13h30m; 6d -> 2d/3h
    const gate27 = getProratedTierActivityGate(27, 30);
    expect(gate27.days).toBe(7);
    expect(formatHours(gate27.hours)).toBe('13h30m');

    const gate6 = getProratedTierActivityGate(6, 30);
    expect(gate6.days).toBe(2);
    expect(formatHours(gate6.hours)).toBe('3h0m');

    // Card 2: Math.ceil for days (27/30*8=7.2->8d, 11/30*20=7.33->8d, 6/30*8=1.6->2d)
    const act27 = getProratedActivityThresholds(27, 30);
    expect(act27[0].days).toBe(8);
    expect(formatHours(act27[0].hours)).toBe('22h30m');

    const act11 = getProratedActivityThresholds(11, 30);
    expect(act11[3].days).toBe(8); // Cấp 4 requires 8d (NOT 7d!)
    expect(formatHours(act11[3].hours)).toBe('33h0m');

    const act6 = getProratedActivityThresholds(6, 30);
    expect(act6[0].days).toBe(2);
    expect(formatHours(act6[0].hours)).toBe('5h0m');
  });

  it('computes exact UTC+0 remaining LIVE days without dropping to 0 on final day', () => {
    const nov = getInitialDatasets().find((d) => d.month === '2026-11')!;
    expect(getRemainingDaysUtc(nov, new Date('2026-11-28T16:30:00Z'))).toBe(2); // 28/11 23:30 VN
    expect(getRemainingDaysUtc(nov, new Date('2026-11-29T01:00:00Z'))).toBe(2); // 29/11 08:00 VN
    expect(getRemainingDaysUtc(nov, new Date('2026-11-30T01:00:00Z'))).toBe(1); // 30/11 08:00 VN
    expect(getRemainingDaysUtc(nov, new Date('2026-11-30T13:00:00Z'))).toBe(1); // 30/11 20:00 VN
    expect(getRemainingDaysUtc(nov, new Date('2026-12-01T01:00:00Z'))).toBe(0); // 01/12 08:00 VN
  });

  it('verifies exact 48-hour sprint domino payout (+$261+)', () => {
    const datasets = getInitialDatasets();
    const nov = datasets.find((d) => d.month === '2026-11')!;
    const base = evaluateMonth(nov);

    const sprintCreators = nov.creators.map((c) => {
      if (c.id === 'emvixinh99') {
        return {
          ...c,
          syncFromDaily: false,
          diamonds: 300_000, // +37,799 -> Bậc 4 (4%)
          validLiveDays: 18, // +1d
          liveHours: 70.1, // +9h -> Cấp 3 (1.5%)
        };
      }
      if (c.id === 'ceeeee07') {
        return {
          ...c,
          syncFromDaily: false,
          diamonds: 80_000, // +7,667 -> Maintain Bậc 2 (2.5%)
        };
      }
      if (c.id === 'nii_yeuuu') {
        return {
          ...c,
          syncFromDaily: false,
          liveHours: 90.1, // +7.7h -> Cấp 4 (2.0%)
        };
      }
      return { ...c, syncFromDaily: false };
    });

    const sprint = evaluateMonth({ ...nov, creators: sprintCreators, dailyLogs: [] });
    expect(sprint.revenueLevel).toBe(2);
    expect(sprint.revenueRate).toBe(0.04);
    expect(sprint.card1TierBonus).toBe(265.5); // +$74.45 exact!
    expect(floorCents(sprint.card1TierBonus - base.card1TierBonus)).toBe(74.45);
    expect(sprint.totalBonus).toBeGreaterThan(770);
  });

  it('generates prioritized actionable recommendations including ceeeee07 & emvixinh99', () => {
    const datasets = getInitialDatasets();
    const nov = datasets.find((d) => d.month === '2026-11')!;
    const summary = evaluateMonth(nov);
    const recs = generateActionRecommendations(nov, summary);

    expect(recs.length).toBeGreaterThanOrEqual(5);
    expect(recs.some((r) => r.creatorId === 'ceeeee07' && r.category === 'tier_maintain')).toBe(true);
    expect(recs.some((r) => r.creatorId === 'emvixinh99' && r.category === 'tier_up')).toBe(true);
    expect(recs.some((r) => r.category === 'revenue_domino')).toBe(true);
  });
});
