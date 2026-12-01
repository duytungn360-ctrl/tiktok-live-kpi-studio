import { describe, expect, it } from 'vitest';
import { getInitialDatasets } from '../data/seedData';
import {
  applyBackstageSnapshotToDatasets,
  ensureCurrentMonthDataset,
  parseBackstageHours,
  parseBackstageNumber,
  resolveVerifiedDiamondBenchmark,
} from './backstageSync';
import { evaluateMonth } from './kpiEngine';

describe('Backstage Daily Delta Sync Engine', () => {
  it('parses Vietnamese & English Backstage numeric and hour formats cleanly (including $1,176.99 & 27m)', () => {
    expect(parseBackstageNumber('708,19K')).toBe(708_190);
    expect(parseBackstageNumber('933.41K')).toBe(933_410);
    expect(parseBackstageNumber('1,6M')).toBe(1_600_000);
    expect(parseBackstageNumber('262,201')).toBe(262_201);
    expect(parseBackstageNumber('262.201')).toBe(262_201);
    expect(parseBackstageNumber('10,54%')).toBe(10.54);
    expect(parseBackstageNumber('$1,176.99')).toBe(1176.99);
    expect(parseBackstageNumber('$1.176,99')).toBe(1176.99);

    expect(parseBackstageHours('130h1m')).toBeCloseTo(130 + 1 / 60, 3);
    expect(parseBackstageHours('24h3m')).toBeCloseTo(24.05, 2);
    expect(parseBackstageHours('27m')).toBeCloseTo(0.45, 3);
    expect(parseBackstageHours('56m')).toBeCloseTo(56 / 60, 3);
    expect(parseBackstageHours('27 phút')).toBeCloseTo(0.45, 3);
  });

  it('computes idempotent daily delta on Day 29 and unlocks Card 3 Level 2 automatically', () => {
    const initial = getInitialDatasets();
    const payload = {
      source: 'chrome_auto_0745' as const,
      capturedAt: '2026-11-29T12:00:00Z',
      month: '2026-11',
      diamondBenchmark: 933_410,
      validLiveRatePct: 11.1,
      activeCreatorsCount: 25,
      totalEligibleCount: 56,
      targetDateOverride: '2026-11-29',
      creators: [
        {
          id: 'emvixinh99',
          diamonds: 300_000, // +37,799 delta
          battleDiamonds: 285_000,
          validLiveDays: 18, // +1 day
          liveHours: 70.2, // +9.07h
          prevMonthTier: 3,
        },
        {
          id: 'ceeeee07',
          diamonds: 80_000, // +7,667 delta
          validLiveDays: 23,
          liveHours: 140.5,
          starDays: 28,
          prevMonthTier: 2,
        },
      ],
    };

    const run1 = applyBackstageSnapshotToDatasets(initial, payload);
    expect(run1.deltaDiamonds).toBe(37_799 + 7_667);
    expect(run1.totalDiamonds).toBe(708_191 + 37_799 + 7_667);
    expect(run1.totalBonus).toBeGreaterThan(760);

    // Re-running the EXACT same snapshot on the same day must be 100% idempotent (0 duplicate delta!)
    const run2 = applyBackstageSnapshotToDatasets(run1.datasets, payload);
    expect(run2.deltaDiamonds).toBe(0);
    expect(run2.totalDiamonds).toBe(run1.totalDiamonds);
    expect(run2.totalBonus).toBe(run1.totalBonus);
  });

  it('auto-rolls over to a brand new month (2027-01) cleanly', () => {
    const initial = getInitialDatasets();
    const res = applyBackstageSnapshotToDatasets(initial, {
      source: 'bookmarklet',
      capturedAt: '2027-01-02T01:00:00Z',
      month: '2027-01',
      diamondBenchmark: 950_000,
      creators: [
        { id: 'emvixinh99', diamonds: 15_000, validLiveDays: 1, liveHours: 4.0, prevMonthTier: 3 },
      ],
    });
    expect(res.datasets.some((d) => d.month === '2027-01')).toBe(true);
    const jan = res.datasets.find((d) => d.month === '2027-01')!;
    expect(evaluateMonth(jan).totalDiamonds).toBe(15_000);
  });

  it('auto-corrects 70% Cấp 1 threshold (653.39K) back to true 100% benchmark (933.41K) using Card 3 actual bonus', () => {
    const fixed = resolveVerifiedDiamondBenchmark({
      candidateBenchmark: 653_390, // accidental 70% threshold scrape!
      totalDiamonds: 708_191,
      card3ActualBonusUsd: 141.63, // proves actual rate is 2% (Cấp 1), NOT 10%!
      card3GapToNextDiamonds: 38_540,
      existingBenchmark: 933_410,
    });
    expect(fixed).toBeGreaterThanOrEqual(933_400);
    expect(fixed).toBeLessThanOrEqual(933_420);
  });

  it('auto-creates brand new month on Mùng 1 (2027-01) and refreshes empty placeholder month from finalized prev month', () => {
    const initial = getInitialDatasets();
    // 1. Simulate Nov 30 final closing higher than Nov 28 seed -> Dec placeholder must auto-refresh!
    const nov = initial.find((d) => d.month === '2026-11')!;
    const emvi = nov.creators.find((c) => c.id === 'emvixinh99')!;
    emvi.diamonds = 310_000; // jumped to Bậc 4 on Nov 30!
    const refreshedDec = ensureCurrentMonthDataset(initial, new Date('2026-12-01T01:00:00Z'));
    expect(refreshedDec.changed).toBe(true);
    const dec = refreshedDec.datasets.find((d) => d.month === '2026-12')!;
    expect(dec.creators.find((c) => c.id === 'emvixinh99')!.prevMonthTier).toBe(4);
    expect(dec.creators.find((c) => c.id === 'emvixinh99')!.prevMonthDiamonds).toBe(310_000);

    // 2. On Jan 1, 2027 -> auto-creates 2027-01 immediately without manual click!
    const autoJan = ensureCurrentMonthDataset(refreshedDec.datasets, new Date('2027-01-01T01:00:00Z'));
    expect(autoJan.changed).toBe(true);
    expect(autoJan.createdMonth).toBe('2027-01');
    expect(autoJan.datasets.some((d) => d.month === '2027-01')).toBe(true);
  });
});
