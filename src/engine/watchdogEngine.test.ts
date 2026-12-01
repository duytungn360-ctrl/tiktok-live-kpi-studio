import { describe, expect, it } from 'vitest';
import { getVnTimeParts } from './reportBuilder';
import {
  diffAndBuildWatchdogAlerts,
  getDefaultWatchdogConfig,
  getInitialWatchdogState,
  isWithinQuietHours,
} from './watchdogEngine';

describe('Backstage Watchdog (Notifications & Violations) Engine', () => {
  it('respects quiet hours 00:00 - 07:00 VN cleanly', () => {
    const vn2am = getVnTimeParts(new Date('2026-11-28T19:00:00Z')); // 02:00 VN
    const vn8am = getVnTimeParts(new Date('2026-11-29T01:00:00Z')); // 08:00 VN
    expect(isWithinQuietHours(vn2am, '00:00', '07:00')).toBe(true);
    expect(isWithinQuietHours(vn8am, '00:00', '07:00')).toBe(false);
  });

  it('does NOT spam old notifications on first baseline scan, then alerts ONLY on new items', () => {
    const cfg = getDefaultWatchdogConfig();
    const vnNow = getVnTimeParts(new Date('2026-11-29T03:00:00Z')); // 10:00 VN

    const firstSnap = {
      month: '2026-11',
      healthScore: 100,
      unreadTotal: 33,
      unreadByCategory: { creator: 8, violation: 0, operation: 25 },
      notices: [
        {
          id: 'n_old_1',
          category: 'creator' as const,
          categoryLabel: 'Nhà sáng tạo',
          title: 'Thêm chủ phòng',
          content: 'Ngoctrinh Tran đã tham gia',
          sendTime: 1795000000,
          sendTimeText: '3 ngày trước',
          readStatus: 'unread' as const,
        },
      ],
      violations: [
        {
          id: 'v_old_1',
          creatorId: 'ceeeee07',
          reason: 'Hình ảnh tĩnh chất lượng thấp',
          violationTime: '10/11/2026 01:23:51',
          penalty: 'Khấu trừ thưởng',
          appealStatus: 'Đã phê duyệt',
          appealDeadline: '17/11/2026 19:06:35',
          month: '2026-11',
        },
      ],
    };

    const run1 = diffAndBuildWatchdogAlerts(getInitialWatchdogState(), firstSnap, cfg, vnNow);
    expect(run1.isBaselineInit).toBe(true);
    expect(run1.alerts.length).toBe(0); // Zero spam on baseline init!

    // Second scan: 1 new violation + 1 new creator notice + score drop to 90!
    const secondSnap = {
      ...firstSnap,
      healthScore: 90,
      unreadTotal: 34,
      notices: [
        {
          id: 'n_new_2',
          category: 'creator' as const,
          categoryLabel: 'Nhà sáng tạo',
          title: 'Cập nhật chiêu mộ',
          content: 'Có 2 Idol mới đăng ký gia nhập',
          sendTime: 1795900000,
          sendTimeText: 'Vừa xong',
          readStatus: 'unread' as const,
        },
        ...firstSnap.notices,
      ],
      violations: [
        {
          id: 'v_new_2',
          creatorId: 'emvixinh99',
          reason: 'Nội dung không phù hợp',
          violationTime: '29/11/2026 09:30:00',
          penalty: 'Khấu trừ thưởng phiên LIVE',
          appealStatus: 'Đang mở để khiếu nại',
          appealDeadline: '06/12/2026 09:30:00',
          month: '2026-11',
        },
        ...firstSnap.violations,
      ],
    };

    const run2 = diffAndBuildWatchdogAlerts(run1.nextState, secondSnap, cfg, vnNow);
    expect(run2.isBaselineInit).toBe(false);
    expect(run2.alerts.length).toBe(3); // score_drop + new violation + new notice
    expect(run2.alerts.every((a) => !a.message.startsWith('#'))).toBe(true);
    expect(run2.alerts.some((a) => a.kind === 'violation' && a.message.includes('@emvixinh99'))).toBe(true);
    expect(run2.alerts.some((a) => a.kind === 'score_drop' && a.message.includes('90/100'))).toBe(true);
    expect(run2.alerts.some((a) => a.kind === 'notice' && a.message.includes('Cập nhật chiêu mộ'))).toBe(true);

    // Third scan with identical data -> ZERO alerts (100% deduplicated!)
    const run3 = diffAndBuildWatchdogAlerts(run2.nextState, secondSnap, cfg, vnNow);
    expect(run3.alerts.length).toBe(0);
  });
});
