import { describe, expect, it } from 'vitest';
import { getInitialDatasets } from '../data/seedData';
import type { IdolRealtimeFeedSnapshot } from '../types/kpi';
import {
  buildPrimeTimeRealtimeCheckMessage,
  evaluateRealtimeEventAlerts,
  getDefaultIdolWebRealtimeConfig,
  getInitialIdolWebRealtimeState,
  indexRealtimeRecords,
  parseBackstageCutoffUtc,
  parseIdolWebPayload,
  reconcileDatasetWithRealtime,
  updateDailyRealtimeLedger,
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

  it('reconciles 2-day Backstage lag via rolling ledger + same-month cross-check, prevents 00:00-06:59 overlap, and never double-counts lagDays=0', () => {
    const datasets = getInitialDatasets();
    const novBase = datasets.find((d) => d.month === '2026-11')!;
    const miuBase = novBase.creators.find((c) => c.id === 'miu6868__')!;

    // 1. Exact T_backstage parser
    const parsedCutoff = parseBackstageCutoffUtc({
      ...novBase,
      lastUpdated: '14/12/2026 21:58:38(UTC+00:00)',
    });
    expect(parsedCutoff.cutoffUtcDate).toBe('2026-12-14');
    expect(parsedCutoff.label).toBe('14/12 21:58 UTC');

    // 2. Scenario A: Backstage delayed 2 days (stuck at 27/11 UTC while today is 29/11 19:00 VN = 12:00 UTC)
    const novLag2 = {
      ...novBase,
      lastUpdated: '27/11/2026 22:00:00(UTC+00:00)',
    };
    const now29 = new Date('2026-11-29T12:00:00Z'); // 19:00 VN
    const snap29: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now29.toISOString(),
      fetchedAtVn: '19:00 29/11/2026',
      fetchedAtTs: now29.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 1,
      records: [
        {
          creatorId: 'miu6868__',
          displayId: 'miu6868__',
          nickname: 'Miu',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 70, // +1 valid day on 29/11
          requiredLiveMinutes: 60,
          diamondsToday: 2_000,
          diamondsMonth: miuBase.diamonds + 5_000,
          monthLiveMinutes: Math.round(miuBase.liveHours * 60) + 150,
          monthLiveDays: miuBase.validLiveDays + 2,
          backstageBaselineDate: '2026-11-27',
          lastLiveEndTs: Math.floor(now29.getTime() / 1000) - 1800,
          offlineText: 'Off',
        },
      ],
    };
    const ledgerWith28 = {
      '2026-11-28': {
        miu6868__: {
          maxTodayMinutes: 80, // +1 valid day on 28/11
          maxTodayDiamonds: 3_000,
          preUtcCutoffMinutes: 0,
          preUtcCutoffDiamonds: 0,
          completedValidDay: true,
          updatedAtIso: '2026-11-28T16:00:00Z',
        },
      },
    };
    const recLag2 = reconcileDatasetWithRealtime(
      novLag2,
      indexRealtimeRecords(snap29, 15 * 60_000, now29.getTime()).byId,
      { nowDate: now29, dailyLedger: ledgerWith28, fetchedAtVn: snap29.fetchedAtVn }
    );
    const miuLag2 = recLag2.dataset.creators.find((c) => c.id === 'miu6868__')!;
    expect(recLag2.meta.lagDays).toBe(2);
    expect(recLag2.meta.reconciledDaysAdded).toEqual(['2026-11-28', '2026-11-29']);
    expect(miuLag2.validLiveDays).toBe(miuBase.validLiveDays + 2);
    expect(miuLag2.diamonds).toBe(miuBase.diamonds + 5_000);

    // 3. Scenario B: Late-night 01:30 VN session (90m, 4000 KC) captured before 07:00 VN rollover MUST NOT double-count at 19:00 VN!
    const earlyMorning29 = new Date('2026-11-28T18:30:00Z'); // 01:30 VN on 29/11
    const snapEarly: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: earlyMorning29.toISOString(),
      fetchedAtVn: '01:30 29/11/2026',
      fetchedAtTs: earlyMorning29.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 1,
      records: [
        {
          ...snap29.records[0],
          todayLiveMinutes: 90,
          diamondsToday: 4_000,
          backstageBaselineDate: undefined,
        },
      ],
    };
    const ledgerAfterLateNight = updateDailyRealtimeLedger(
      {},
      snapEarly,
      getVnTimeParts(earlyMorning29)
    );
    expect(ledgerAfterLateNight['2026-11-29'].miu6868__.preUtcCutoffMinutes).toBe(90);

    // Later at 19:00 VN on 29/11, idol streamed only 20 extra daytime mins (total VN today = 110m, 5000 KC)
    const novNormalLag1 = { ...novBase, lastUpdated: '28/11/2026 22:00:00(UTC+00:00)' };
    const snapEvening29: IdolRealtimeFeedSnapshot = {
      ...snap29,
      records: [
        {
          ...snap29.records[0],
          todayLiveMinutes: 110,
          diamondsToday: 5_000,
          backstageBaselineDate: undefined,
        },
      ],
    };
    const recOverlap = reconcileDatasetWithRealtime(
      novNormalLag1,
      indexRealtimeRecords(snapEvening29, 15 * 60_000, now29.getTime()).byId,
      { nowDate: now29, dailyLedger: ledgerAfterLateNight, fetchedAtVn: snapEvening29.fetchedAtVn }
    );
    const netMiu = recOverlap.netTodayById.get('miu6868__')!;
    const miuOverlap = recOverlap.dataset.creators.find((c) => c.id === 'miu6868__')!;
    expect(netMiu.netMinutes).toBe(20); // 110 - 90 late-night overlap!
    expect(netMiu.netDiamonds).toBe(1_000); // 5000 - 4000!
    expect(netMiu.doneToday).toBe(false); // Only 20 daytime mins, NOT 60!
    expect(miuOverlap.validLiveDays).toBe(miuBase.validLiveDays); // NOT double-added!
    expect(miuOverlap.diamonds).toBe(miuBase.diamonds + 1_000);

    // 4. Scenario C: Backstage mid-day partial update (lagDays = 0) WITH yesterday syncSnapshot!
    //    Reproduces exact live 15/12 22:34 scenario:
    //    - @emvixinh99: Backstage credited +938 KC & +0d (+50m), while Port 8080 tracked +939 KC & 113m (+1d) -> MUST add +1d & +63m!
    //    - @ubb3008: Backstage credited +1,083 KC & +1d, while Port 8080 tracked +1,521 KC & 91m (+1d) -> MUST add +438 KC & +0d (zero double-count)!
    //    - @nii_yeuuu: Backstage credited +5,768 KC & +1d, while Port 8080 tracked +5,762 KC -> MUST add +0 KC & +0d (zero double-count)!
    const emviBase = novBase.creators.find((c) => c.id === 'emvixinh99')!;
    const ubbBase = novBase.creators.find((c) => c.id === 'ubb3008')!;
    const niiBase = novBase.creators.find((c) => c.id === 'nii_yeuuu')!;
    const novMidDaySync = {
      ...novBase,
      lastUpdated: '29/11/2026 15:12:35(UTC+00:00)',
      syncSnapshots: {
        '2026-11-28': {
          emvixinh99: {
            diamonds: emviBase.diamonds - 938,
            battleDiamonds: 0,
            validLiveDays: emviBase.validLiveDays, // Backstage added +0d today
            liveHours: emviBase.liveHours - 50 / 60,
            starDays: 0,
            activeInteractionDays: 0,
            consistentPresenceDays: 0,
          },
          ubb3008: {
            diamonds: ubbBase.diamonds - 1083,
            battleDiamonds: 0,
            validLiveDays: ubbBase.validLiveDays - 1, // Backstage already added +1d today
            liveHours: ubbBase.liveHours - 63 / 60,
            starDays: 0,
            activeInteractionDays: 0,
            consistentPresenceDays: 0,
          },
          nii_yeuuu: {
            diamonds: niiBase.diamonds - 5768,
            battleDiamonds: 0,
            validLiveDays: niiBase.validLiveDays - 1, // Backstage already added +1d today
            liveHours: niiBase.liveHours - 264 / 60,
            starDays: 0,
            activeInteractionDays: 0,
            consistentPresenceDays: 0,
          },
        },
      },
    };
    const snapMidDayLive: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: now29.toISOString(),
      fetchedAtVn: '22:34 29/11/2026',
      fetchedAtTs: now29.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 3,
      records: [
        {
          creatorId: 'emvixinh99',
          displayId: 'emvixinh99',
          nickname: 'Ha Vi',
          isLive: true,
          liveDurationMinutes: 75,
          viewers: 2,
          todayLiveMinutes: 113,
          requiredLiveMinutes: 60,
          diamondsToday: 939,
          diamondsMonth: emviBase.diamonds + 1,
          monthLiveMinutes: 0,
          monthLiveDays: 0,
          lastLiveEndTs: null,
          offlineText: '',
        },
        {
          creatorId: 'ubb3008',
          displayId: 'ubb3008',
          nickname: 'Ubb',
          isLive: false,
          liveDurationMinutes: 0,
          viewers: 0,
          todayLiveMinutes: 91,
          requiredLiveMinutes: 60,
          diamondsToday: 1521,
          diamondsMonth: ubbBase.diamonds + 438,
          monthLiveMinutes: 0,
          monthLiveDays: 0,
          lastLiveEndTs: Math.floor(now29.getTime() / 1000) - 900,
          offlineText: 'Off',
        },
        {
          creatorId: 'nii_yeuuu',
          displayId: 'nii_yeuuu',
          nickname: 'Nii',
          isLive: true,
          liveDurationMinutes: 95,
          viewers: 4,
          todayLiveMinutes: 260,
          requiredLiveMinutes: 60,
          diamondsToday: 5762,
          diamondsMonth: niiBase.diamonds,
          monthLiveMinutes: 0,
          monthLiveDays: 0,
          lastLiveEndTs: null,
          offlineText: '',
        },
      ],
    };
    const recLag0 = reconcileDatasetWithRealtime(
      novMidDaySync,
      indexRealtimeRecords(snapMidDayLive, 15 * 60_000, now29.getTime()).byId,
      { nowDate: now29, fetchedAtVn: snapMidDayLive.fetchedAtVn }
    );
    const emviLag0 = recLag0.dataset.creators.find((c) => c.id === 'emvixinh99')!;
    const ubbLag0 = recLag0.dataset.creators.find((c) => c.id === 'ubb3008')!;
    const niiLag0 = recLag0.dataset.creators.find((c) => c.id === 'nii_yeuuu')!;
    expect(recLag0.meta.lagDays).toBe(0);
    expect(emviLag0.validLiveDays).toBe(emviBase.validLiveDays + 1); // Caught Backstage's delayed +1d!
    expect(emviLag0.diamonds).toBe(emviBase.diamonds + 1); // 939 - 938 = +1 (zero double-count!)
    expect(ubbLag0.validLiveDays).toBe(ubbBase.validLiveDays); // Already +1d in Backstage (zero double-count!)
    expect(ubbLag0.diamonds).toBe(ubbBase.diamonds + 438); // Caught exact missing +438 KC!
    expect(niiLag0.validLiveDays).toBe(niiBase.validLiveDays); // Zero double-count!
    expect(niiLag0.diamonds).toBe(niiBase.diamonds); // Zero double-count!

    // 5. Scenario D: Cross-midnight active UTC day (23:00 VN 40p on 29/11 + 00:30 VN 25p on 30/11 = 65p = EXACTLY +1 valid day!)
    const lateNight30 = new Date('2026-11-29T17:30:00Z'); // 00:30 VN on 30/11 (= still 29/11 UTC!)
    const ledgerNight29 = {
      '2026-11-29': {
        miu6868__: {
          maxTodayMinutes: 40,
          maxTodayDiamonds: 1_200,
          preUtcCutoffMinutes: 0,
          preUtcCutoffDiamonds: 0,
          completedValidDay: false,
          updatedAtIso: '2026-11-29T16:10:00Z',
        },
      },
    };
    const snapAfterMidnight30: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: lateNight30.toISOString(),
      fetchedAtVn: '00:30 30/11/2026',
      fetchedAtTs: lateNight30.getTime(),
      sourceUrl: 'http://127.0.0.1:8080',
      totalFromSource: 1,
      records: [
        {
          ...snap29.records[0],
          todayLiveMinutes: 25,
          diamondsToday: 800,
          backstageBaselineDate: undefined,
        },
      ],
    };
    const recCrossMidnight = reconcileDatasetWithRealtime(
      novNormalLag1, // Backstage closed 28/11 UTC
      indexRealtimeRecords(snapAfterMidnight30, 15 * 60_000, lateNight30.getTime()).byId,
      { nowDate: lateNight30, dailyLedger: ledgerNight29, fetchedAtVn: snapAfterMidnight30.fetchedAtVn }
    );
    const miuCross = recCrossMidnight.dataset.creators.find((c) => c.id === 'miu6868__')!;
    const netCross = recCrossMidnight.netTodayById.get('miu6868__')!;
    expect(netCross.netMinutes).toBe(65); // 40p before midnight + 25p after midnight
    expect(netCross.doneToday).toBe(true);
    expect(miuCross.validLiveDays).toBe(miuBase.validLiveDays + 1); // EXACTLY +1 valid day, NOT 0 and NOT +2!
    expect(miuCross.diamonds).toBe(miuBase.diamonds + 2_000); // 1200 + 800

    // 6. Scenario E: Short-LIVE drop alert MUST NOT fire if lastLiveEndTs is null (prevents stale false positives)
    const snapNullEnd: IdolRealtimeFeedSnapshot = {
      ...snap29,
      records: [
        {
          ...snap29.records[0],
          isLive: false,
          todayLiveMinutes: 42,
          lastLiveEndTs: null,
        },
      ],
    };
    const evalNullEnd = evaluateRealtimeEventAlerts({
      dataset: novNormalLag1,
      snapshot: snapNullEnd,
      config: { ...getDefaultIdolWebRealtimeConfig(), enabled: true, alertShortLiveDrop: true },
      state: getInitialIdolWebRealtimeState(),
      vnNow: getVnTimeParts(now29),
      nowMs: now29.getTime(),
    });
    expect(evalNullEnd.alerts.filter((a) => a.kind === 'short_live_drop')).toHaveLength(0);
  });
});
