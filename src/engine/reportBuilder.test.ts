import { describe, expect, it } from 'vitest';
import { getInitialDatasets } from '../data/seedData';
import {
  buildZaloGatewayAuthHeaders,
  buildZaloReportMessage,
  getDefaultZaloConfig,
  maskSecretToken,
  splitMessageForZalo,
} from './reportBuilder';

describe('Zalo 08:00 AM Report Builder', () => {
  it('builds a clean daily briefing that NEVER starts with # (safe for zalo-gateway selfListen)', () => {
    const datasets = getInitialDatasets();
    const config = getDefaultZaloConfig();
    const res = buildZaloReportMessage(datasets, config, {
      now: new Date('2026-11-29T01:00:00Z'), // 08:00 VN
      forceReportType: 'daily',
    });

    expect(res.reportType).toBe('daily');
    expect(res.datasetMonth).toBe('2026-11');
    expect(res.messages.length).toBe(3);
    expect(res.messages.every((m) => !m.startsWith('#'))).toBe(true);
    expect(res.messages[0]).toContain('$509.96');
    expect(res.messages[0]).toContain('+$157.05'); // exact penny match with Backstage Card 3!
    expect(res.messages[0]).toContain('THƯỞNG KHÍCH LỆ TĂNG BẬC');
    expect(res.messages[0]).toContain('THƯỞNG KHÍCH LỆ NĂNG ĐỘNG');
    expect(res.messages[0]).toContain('GIA TĂNG DOANH THU');
    expect(res.messages[0]).toContain('8d/24h3m'); // exact live miu6868__!
    expect(res.messages[0]).toContain('+0h57m'); // exact live miu6868__ gap!
    expect(res.messages[0]).toContain('22d/84h24m'); // exact live nii_yeuuu!
    expect(res.messages[0]).not.toContain('Top ngày 28/11'); // never fabricate daily top from estimated seed!
    expect(res.messages[1]).toContain('LỘ TRÌNH CHỐT');
    expect(res.messages[1]).toContain('@ceeeee07');
    expect(res.messages[1]).toContain('@emvixinh99');
    expect(res.messages[1]).toContain('@nyny17087');
    expect(res.messages[2]).toContain('VIỆC QUAN TRỌNG CẦN LÀM NGAY HÔM NAY');
    expect(res.messages[2]).toContain('ƯU TIÊN SỐ 1');
    expect(res.messages[2]).toContain('ƯU TIÊN SỐ 2');
    expect(res.messages[2]).toContain('ƯU TIÊN SỐ 3');
    expect(res.messages[2]).toContain('1h0m'); // bupbebangbonh valid day >= 1h00m minimum!
    expect(res.messages[2]).not.toContain('$');
  });

  it('builds monthly wrap-up automatically on the 1st of the month (always wrapping prev month & confirming auto-created new month)', () => {
    const datasets = getInitialDatasets();
    const config = getDefaultZaloConfig();
    const res = buildZaloReportMessage(datasets, config, {
      now: new Date('2026-12-01T01:00:00Z'), // 08:00 VN on Dec 1
    });

    expect(res.reportType).toBe('monthly_wrap');
    expect(res.datasetMonth).toBe('2026-11');
    expect(res.message.startsWith('#')).toBe(false);
    expect(res.message).toContain('TỔNG KẾT THÁNG');
    expect(res.message).toContain('Đã tự động tạo Tháng 12/2026');
    expect(res.message).not.toContain('Tạo tháng mới trên Web KPI Studio');
    expect(res.message).toContain('@ubb3008');

    // On Day 2 (02/12 08:00 VN), automatically switches daily report to 2026-12!
    const day2 = buildZaloReportMessage(datasets, config, {
      now: new Date('2026-12-02T01:00:00Z'),
    });
    expect(day2.reportType).toBe('daily');
    expect(day2.datasetMonth).toBe('2026-12');
  });

  it('NEVER falsely flags an active 27/28-day creator (@nyny17087) as absent >= 2 days on in-progress UTC day', () => {
    const datasets = getInitialDatasets();
    const nov = datasets.find((d) => d.month === '2026-11')!;
    // Reproduce exact 29/11 08:40 VN scenario where 28/11 & 29/11 had real sync logs for other creators
    nov.dailyLogs.push(
      {
        id: '2026-11-28_ubb3008_real',
        date: '2026-11-28',
        creatorId: 'ubb3008',
        diamonds: 100,
        battleDiamonds: 0,
        liveHours: 1,
        isValidDay: true,
        isStarDay: false,
        isActiveInteractionDay: false,
        isConsistentPresenceDay: false,
        isEstimated: false,
        notes: 'Đồng bộ Backstage (chrome_manual)',
      },
      {
        id: '2026-11-29_ubb3008_real',
        date: '2026-11-29',
        creatorId: 'ubb3008',
        diamonds: 200,
        battleDiamonds: 0,
        liveHours: 2.5,
        isValidDay: true,
        isStarDay: false,
        isActiveInteractionDay: false,
        isConsistentPresenceDay: false,
        isEstimated: false,
        notes: 'Đồng bộ Backstage (chrome_manual)',
      }
    );
    const res = buildZaloReportMessage(datasets, getDefaultZaloConfig(), {
      now: new Date('2026-11-29T01:40:00Z'), // 29/11 08:40 VN
      forceReportType: 'daily',
    });

    expect(res.messages[2]).not.toContain('nghỉ ≥ 2 ngày');
    expect(res.messages[2]).not.toContain('Gọi ngay Idol trụ cột nghỉ');
  });

  it('builds 19:00 Evening LIVE Reminder that is strictly USD-free, never starts with #, and lists Idol LIVE goals', () => {
    const datasets = getInitialDatasets();
    const config = getDefaultZaloConfig();
    const res = buildZaloReportMessage(datasets, config, {
      now: new Date('2026-11-29T12:00:00Z'), // 19:00 VN
      forceReportType: 'evening_live',
    });

    expect(res.reportType).toBe('evening_live');
    expect(res.messages.length).toBe(1);
    expect(res.message.startsWith('#')).toBe(false);
    expect(res.message).not.toContain('$');
    expect(res.message).toContain('NHẮC IDOL CẦN LÊN LIVE TỐI NAY');
    expect(res.message).toContain('IDOL CẦN LÊN SÓNG PK');
    expect(res.message).toContain('IDOL CẦN MỞ LIVE ĐỦ GIỜ');
    expect(res.message).toContain('06:59 sáng mai');
  });

  it('builds Zalo Gateway auth headers safely for X-Internal-Token, Bearer, custom headers, and empty token', () => {
    expect(buildZaloGatewayAuthHeaders('X-Internal-Token', '')).toEqual({});
    expect(buildZaloGatewayAuthHeaders('X-Internal-Token', '  ')).toEqual({});
    expect(buildZaloGatewayAuthHeaders('X-Internal-Token', 'secret-123')).toEqual({
      'X-Internal-Token': 'secret-123',
    });
    expect(buildZaloGatewayAuthHeaders('authorization-bearer', 'secret-123')).toEqual({
      Authorization: 'Bearer secret-123',
    });
    expect(buildZaloGatewayAuthHeaders('authorization-bearer', 'Bearer already-prefixed')).toEqual({
      Authorization: 'Bearer already-prefixed',
    });
    expect(buildZaloGatewayAuthHeaders('X-API-Key', 'abc999')).toEqual({
      'X-API-Key': 'abc999',
    });
    expect(buildZaloGatewayAuthHeaders('Invalid Header!\r\n', 'tok')).toEqual({
      'X-Internal-Token': 'tok',
    });

    expect(maskSecretToken('')).toBe('');
    expect(maskSecretToken('1234')).toBe('••••');
    expect(maskSecretToken('my-super-secret-9876')).toBe('••••9876');
  });

  it('splits >1800-char Zalo reports cleanly along line boundaries so Zalo never throws "Tham số không hợp lệ"', () => {
    const longReport = Array.from(
      { length: 65 },
      (_, i) => `  ▸ @idol_${i + 1}: 120.00K/200.00K KC — Nhắc đẩy +80.00K KC lên Bậc 3 (+$51.70)`
    ).join('\n');
    expect(longReport.length).toBeGreaterThan(3100);

    const chunks = splitMessageForZalo(longReport, 1800);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(1800);
      expect(c.startsWith('#')).toBe(false);
    }
    expect(chunks[1]).toContain('(Tiếp 2/');

    // Short message stays intact as 1 chunk
    const shortChunks = splitMessageForZalo('#Test short msg', 1800);
    expect(shortChunks).toEqual(['📊 Test short msg']);
  });
});
