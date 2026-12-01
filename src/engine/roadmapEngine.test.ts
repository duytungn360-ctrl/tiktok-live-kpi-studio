import { describe, expect, it } from 'vitest';
import { getInitialDatasets } from '../data/seedData';
import { buildAgencyBonusRoadmaps } from './roadmapEngine';

describe('Dynamic $1.1K Bonus Roadmap Engine', () => {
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
});
