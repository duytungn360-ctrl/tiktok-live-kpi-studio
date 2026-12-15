import { describe, expect, it } from 'vitest';
import { getInitialDatasets } from '../data/seedData';
import type { IdolRealtimeFeedSnapshot } from '../types/kpi';
import {
  buildPrimeTimeRealtimeCheckMessage,
  evaluateRealtimeEventAlerts,
  getDefaultIdolWebRealtimeConfig,
  getInitialIdolWebRealtimeState,
  parseIdolWebPayload,
} from './realtimeOverlay';
import { buildZaloReportMessage, getDefaultZaloConfig, getVnTimeParts } from './reportBuilder';

describe('Realtime Idol Overlay Engine (KPI Studio × TikTok Idol Web Port 8080)', () => {
  it('parses exact GET /api/tiktok/idols enriched JSON schema cleanly', () => {
    const raw = {
      ok: true,
      idols: [
        {
          id: '1',
          company_id: 'comp_default',
          tiktok_unique_id: '@Nii_Yeuuu',
          nickname: 'Nii',
          status: 'LIVE',
          is_live: true,
          last_live_end_ts: null,
          live_duration_minutes: 42,
          viewers: 95,
          required_live_minutes: 60,
          today_live_minutes: 42,
          diamonds_today: 4500,
          diamonds_month: 102000,
          month_live_minutes: 3300,
          month_live_days: 14,
        },
        {
          id: '2',
          tiktok_unique_id: 'emvixinh99',
          nickname: 'Em Vi',
          status: 'OFF',
          is_live: false,
          last_live_end_ts: 1796000000,
          live_duration_minutes: 0,
          viewers: 0,
          today_live_minutes: 46,
          diamonds_today: 1200,
          diamonds_month: 155000,
          month_live_minutes: 2400,
          month_live_days: 9,
        },
      ],
    };

    const parsed = parseIdolWebPayload(raw);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].creatorId).toBe('nii_yeuuu');
    expect(parsed[0].isLive).toBe(true);
    expect(parsed[0].liveDurationMinutes).toBe(42);
    expect(parsed[0].diamondsToday).toBe(4500);
    expect(parsed[1].creatorId).toBe('emvixinh99');
    expect(parsed[1].isLive).toBe(false);
    expect(parsed[1].todayLiveMinutes).toBe(46);
    expect(parsed[1].lastLiveEndTs).toBe(1796000000);
  });

  it('upgrades 19:00 Evening LIVE Reminder with realtime overlay: skips >=60p idols, tags ON LIVE, strictly USD-free', () => {
    const datasets = getInitialDatasets();
    const now = new Date('2026-11-29T12:00:00Z'); // 19:00 VN
    const snapshot: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now.toISOString(),
      fetchedAtVn: '19:00 29/11/2026',
      fetchedAtTs: now.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 3,
      records: [
        {
          creatorId: 'miu6868__',
          displayId: 'miu6868__',
          nickname: 'Miu',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 75, // Already finished >= 60p today!
          requiredLiveMinutes: 60,
          diamondsToday: 1500,
          diamondsMonth: 35000,
          monthLiveMinutes: 1500,
          monthLiveDays: 9,
          lastLiveEndTs: Math.floor(now.getTime() / 1000) - 900,
          offlineText: 'Off',
        },
        {
          creatorId: 'ceeeee07',
          displayId: 'ceeeee07',
          nickname: 'Ce',
          isLive: true,
          liveDurationMinutes: 38,
          viewers: 120,
          todayLiveMinutes: 38,
          requiredLiveMinutes: 60,
          diamondsToday: 6200,
          diamondsMonth: 195000,
          monthLiveMinutes: 3000,
          monthLiveDays: 14,
          lastLiveEndTs: null,
          offlineText: '',
        },
      ],
    };

    const res = buildZaloReportMessage(datasets, getDefaultZaloConfig(), {
      now,
      forceReportType: 'evening_live',
      realtimeSnapshot: snapshot,
    });

    expect(res.message.startsWith('#')).toBe(false);
    expect(res.message).not.toContain('$');
    expect(res.message).toContain('REALTIME');
    expect(res.message).toContain('ĐANG ON LIVE NGAY LÚC NÀY');
    expect(res.message).toContain('@ceeeee07');
    expect(res.message).toContain('ĐÃ CHỐT ≥ 60p HÔM NAY');
    expect(res.message).toContain('@miu6868__');
  });

  it('triggers Short-LIVE drop rescue (respecting grace period & daily dedup) and Near-Tier in-LIVE push', () => {
    const datasets = getInitialDatasets();
    const nov = datasets.find((d) => d.month === '2026-11')!;
    const now = new Date('2026-11-29T14:30:00Z'); // 21:30 VN
    const nowSec = Math.floor(now.getTime() / 1000);
    const vnNow = getVnTimeParts(now);

    const cfg = {
      ...getDefaultIdolWebRealtimeConfig(),
      enabled: true,
      alertShortLiveDrop: true,
      shortLiveMinMinutes: 20,
      shortLiveGraceSeconds: 180,
      alertNearTierInLive: true,
      nearTierGapDiamonds: 5_000,
    };

    // Find @ceeeee07 baseline in Nov seed to set a near-B3 gap while live
    const ce = nov.creators.find((c) => c.id === 'ceeeee07')!;
    const gapTo200k = Math.max(0, 200_000 - ce.diamonds);
    const diamondsTodayForNearB3 = Math.max(0, gapTo200k - 2_500);

    const snapshot: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now.toISOString(),
      fetchedAtVn: '21:30 29/11/2026',
      fetchedAtTs: now.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 3,
      records: [
        // 1. Offline 46m ago with 44p -> SHOULD trigger rescue!
        {
          creatorId: 'miu6868__',
          displayId: 'miu6868__',
          nickname: 'Miu',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 44,
          requiredLiveMinutes: 60,
          diamondsToday: 500,
          diamondsMonth: 35000,
          monthLiveMinutes: 1500,
          monthLiveDays: 8,
          lastLiveEndTs: nowSec - 300, // 5 mins ago (> 180s grace)
          offlineText: 'Off',
        },
        // 2. Offline only 45s ago -> MUST NOT trigger yet (still inside 180s reconnect grace!)
        {
          creatorId: 'nyny17087',
          displayId: 'nyny17087',
          nickname: 'Nyny',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 35,
          requiredLiveMinutes: 60,
          diamondsToday: 400,
          diamondsMonth: 80000,
          monthLiveMinutes: 2000,
          monthLiveDays: 10,
          lastLiveEndTs: nowSec - 45,
          offlineText: 'Off',
        },
        // 3. ON LIVE & 2,500 KC away from B3 -> SHOULD trigger near-tier push!
        {
          creatorId: 'ceeeee07',
          displayId: 'ceeeee07',
          nickname: 'Ce',
          isLive: true,
          liveDurationMinutes: 50,
          viewers: 110,
          todayLiveMinutes: 50,
          requiredLiveMinutes: 60,
          diamondsToday: diamondsTodayForNearB3,
          diamondsMonth: 197500,
          monthLiveMinutes: 3000,
          monthLiveDays: 14,
          lastLiveEndTs: null,
          offlineText: '',
        },
      ],
    };

    const st = getInitialIdolWebRealtimeState();
    const res1 = evaluateRealtimeEventAlerts({
      dataset: nov,
      snapshot,
      config: cfg,
      state: st,
      vnNow,
      nowMs: now.getTime(),
    });

    expect(res1.alerts.some((a) => a.kind === 'short_live_drop' && a.creatorId === 'miu6868__')).toBe(true);
    expect(res1.alerts.some((a) => a.creatorId === 'nyny17087')).toBe(false);
    expect(res1.alerts.some((a) => a.kind === 'near_tier_live' && a.creatorId === 'ceeeee07')).toBe(true);
    expect(res1.alerts.every((a) => !a.message.includes('$') && !a.message.startsWith('#'))).toBe(true);

    // Dedup check: running again with updated state MUST emit 0 duplicate alerts!
    const res2 = evaluateRealtimeEventAlerts({
      dataset: nov,
      snapshot,
      config: cfg,
      state: {
        ...st,
        alertDate: vnNow.dateStr,
        alertedShortLiveIds: res1.nextAlertedShortLiveIds,
        alertedNearTierKeys: res1.nextAlertedNearTierKeys,
      },
      vnNow,
      nowMs: now.getTime() + 120_000,
    });
    expect(res2.alerts).toHaveLength(0);
  });

  it('builds USD-free 21:30 Prime-Time check listing only 0p & short-offline priority idols', () => {
    const datasets = getInitialDatasets();
    const nov = datasets.find((d) => d.month === '2026-11')!;
    const now = new Date('2026-11-29T14:30:00Z');
    const vnNow = getVnTimeParts(now);

    const snapshot: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now.toISOString(),
      fetchedAtVn: '21:30 29/11/2026',
      fetchedAtTs: now.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 3,
      records: [
        {
          creatorId: 'miu6868__',
          displayId: 'miu6868__',
          nickname: 'Miu',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 0,
          requiredLiveMinutes: 60,
          diamondsToday: 0,
          diamondsMonth: 35000,
          monthLiveMinutes: 1440,
          monthLiveDays: 8,
          lastLiveEndTs: null,
          offlineText: 'Off 1 ngày',
        },
        {
          creatorId: 'ceeeee07',
          displayId: 'ceeeee07',
          nickname: 'Ce',
          isLive: true,
          liveDurationMinutes: 40,
          viewers: 80,
          todayLiveMinutes: 40,
          requiredLiveMinutes: 60,
          diamondsToday: 2500,
          diamondsMonth: 185000,
          monthLiveMinutes: 3000,
          monthLiveDays: 14,
          lastLiveEndTs: null,
          offlineText: '',
        },
      ],
    };

    const msg = buildPrimeTimeRealtimeCheckMessage({
      dataset: nov,
      snapshot,
      vnNow,
      nowDate: now,
    });

    expect(msg).not.toBeNull();
    expect(msg!).not.toContain('$');
    expect(msg!.startsWith('#')).toBe(false);
    expect(msg!).toContain('ĐIỂM DANH GIỜ VÀNG REALTIME');
    expect(msg!).toContain('@miu6868__');
    expect(msg!).toContain('Đang ON LIVE (đã tự bỏ qua không nhắc): @ceeeee07');
  });
});
