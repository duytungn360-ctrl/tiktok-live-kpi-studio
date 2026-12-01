import * as XLSX from 'xlsx';
import type { CreatorMonthRecord, DailyLogEntry, MonthDataset } from '../types/kpi';
import { evaluateMonth, formatHours } from './kpiEngine';
import { generateActionRecommendations } from './solutionEngine';

export function exportMonthToExcel(dataset: MonthDataset) {
  const summary = evaluateMonth(dataset);
  const actions = generateActionRecommendations(dataset, summary);

  const wb = XLSX.utils.book_new();

  // Sheet 1: Tổng quan tháng
  const overviewRows = [
    ['BÁO CÁO KPI TIKTOK LIVE BACKSTAGE', dataset.label],
    ['Đại lý', dataset.agencyName],
    ['Khu vực', dataset.region],
    ['Cập nhật gần nhất', dataset.lastUpdated],
    ['Tiến độ ngày', `${dataset.currentDay} / ${dataset.daysInMonth}`],
    [],
    ['CHỈ SỐ TỔNG QUAN', 'GIÁ TRỊ'],
    ['Tổng thưởng tạm tính (USD)', summary.totalBonus],
    ['Dự báo cuối tháng (USD)', summary.projectedMonthEndBonus],
    ['Tổng Kim cương', summary.totalDiamonds],
    ['Bảng quy chuẩn Kim cương', summary.diamondBenchmark],
    ['Tỷ lệ đạt quy chuẩn (%)', Number(summary.benchmarkProgressPct.toFixed(2))],
    ['Tỷ lệ thưởng thực nhận / Doanh thu (%)', Number(summary.effectiveAgencyRatePct.toFixed(2))],
    ['Tỷ lệ phát LIVE hợp lệ (%)', summary.validLiveRatePct],
    ['Idol đủ điều kiện', summary.totalEligibleCreators],
    ['Idol hiện hoạt', summary.activeCreatorsCount],
    ['Idol có Kim cương', summary.diamondGeneratingCount],
    ['Tập trung Top 4 Kim cương (%)', Number(summary.top4DiamondSharePct.toFixed(2))],
    [],
    ['7 QUỸ THƯỞNG KHÍCH LỆ', 'SỐ TIỀN (USD)'],
    ['1. Thưởng tăng bậc / duy trì bậc', summary.card1TierBonus],
    ['2. Thưởng năng động', summary.card2ActivityBonus],
    ['3. Thưởng gia tăng doanh thu', summary.card3RevenueBonus],
    ['4. Duy trì nhãn Ngôi sao', summary.card4StarMaintainBonus],
    ['5. Tương tác tích cực', summary.card5ActiveInteractionBonus],
    ['6. Hiện diện đều đặn', summary.card6ConsistentPresenceBonus],
    ['7. Đột phá Ngôi sao', summary.card7StarBreakthroughBonus],
  ];
  const wsOverview = XLSX.utils.aoa_to_sheet(overviewRows);
  XLSX.utils.book_append_sheet(wb, wsOverview, 'TongQuan');

  // Sheet 2: Chi tiết Idol
  const creatorRows = summary.creatorEvaluations.map((ev, idx) => ({
    STT: idx + 1,
    'TikTok ID': ev.creator.id,
    'Đại diện': ev.creator.manager,
    'Kim cương': ev.creator.diamonds,
    'KC Đấu PK': ev.creator.battleDiamonds,
    'KC Tháng trước': ev.creator.prevMonthDiamonds,
    'MoM (%)': ev.momDiamondsPct !== null ? Number(ev.momDiamondsPct.toFixed(2)) : '',
    'Bậc tháng trước': ev.creator.prevMonthTier,
    'Bậc hiện tại': ev.currentTier,
    'Trạng thái bậc': ev.tierStatus,
    'Ngày LIVE hợp lệ': ev.creator.validLiveDays,
    'Giờ LIVE': Number(ev.creator.liveHours.toFixed(2)),
    'Giờ LIVE (h:m)': formatHours(ev.creator.liveHours),
    'Ngày đủ ĐK': ev.creator.eligibleDays,
    'Cấp Năng động': ev.activityLevel,
    'Ngày Ngôi sao': ev.creator.starDays,
    'Quỹ 1 Tăng bậc ($)': ev.tierBonus,
    'Quỹ 2 Năng động ($)': ev.activityBonus,
    'Quỹ 3 Doanh thu ($)': ev.revenueBonus,
    'Quỹ 4 Duy trì Sao ($)': ev.starMaintainBonus,
    'Tổng thưởng ($)': ev.totalBonus,
    'Tỷ lệ thưởng (%)': Number((ev.totalEffectiveRate * 100).toFixed(2)),
    'Ghi chú': ev.creator.notes ?? '',
  }));
  const wsCreators = XLSX.utils.json_to_sheet(creatorRows);
  XLSX.utils.book_append_sheet(wb, wsCreators, 'ChiTietIdol');

  // Sheet 3: Nhật ký từng ngày
  const dailyRows = [...dataset.dailyLogs]
    .sort((a, b) => a.date.localeCompare(b.date) || b.diamonds - a.diamonds)
    .map((l) => ({
      Ngày: l.date,
      'TikTok ID': l.creatorId,
      'Kim cương': l.diamonds,
      'KC Đấu PK': l.battleDiamonds,
      'Giờ LIVE': l.liveHours,
      'Ngày hợp lệ': l.isValidDay ? 1 : 0,
      'Ngày Ngôi sao': l.isStarDay ? 1 : 0,
      'Tương tác tích cực': l.isActiveInteractionDay ? 1 : 0,
      'Hiện diện đều đặn': l.isConsistentPresenceDay ? 1 : 0,
      'Ghi chú': l.notes ?? '',
    }));
  const wsDaily = XLSX.utils.json_to_sheet(dailyRows);
  XLSX.utils.book_append_sheet(wb, wsDaily, 'NhatKyNgay');

  // Sheet 4: Đề xuất giải pháp
  const actionRows = actions.map((a, idx) => ({
    STT: idx + 1,
    'Mức ưu tiên': a.priority.toUpperCase(),
    Idol: a.creatorId ?? 'Toàn đại lý',
    'Giải pháp': a.title,
    'KC cần thêm': a.diamondsNeeded,
    'Ngày cần thêm': a.daysNeeded,
    'Giờ cần thêm': a.hoursNeeded,
    'Thưởng trực tiếp ($)': a.directBonusGain,
    'Thưởng Domino Quỹ 3 ($)': a.dominoBonusGain,
    'Tổng thưởng tăng ($)': a.totalBonusGain,
    'Khả thi': a.feasibility,
    'Chi tiết hành động': a.actionSteps.join(' | '),
  }));
  const wsActions = XLSX.utils.json_to_sheet(actionRows);
  XLSX.utils.book_append_sheet(wb, wsActions, 'GiaiPhapKPI');

  XLSX.writeFile(wb, `TikTok_LIVE_KPI_${dataset.agencyName}_${dataset.month}.xlsx`);
}

export function downloadImportTemplate() {
  const wb = XLSX.utils.book_new();
  const sampleDaily = [
    {
      Date: '2026-11-29',
      TikTokID: 'emvixinh99',
      Diamonds: 20000,
      BattleDiamonds: 18000,
      LiveHours: 4.5,
      ValidDay: 1,
      StarDay: 0,
      Notes: 'Kèo PK tối 21h',
    },
    {
      Date: '2026-11-29',
      TikTokID: 'ceeeee07',
      Diamonds: 8000,
      BattleDiamonds: 5500,
      LiveHours: 4.0,
      ValidDay: 1,
      StarDay: 1,
      Notes: 'Chốt duy trì Bậc 2',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleDaily);
  XLSX.utils.book_append_sheet(wb, ws, 'DailyImport');
  XLSX.writeFile(wb, 'Mau_Nhap_KPI_Theo_Ngay_TikTok_LIVE.xlsx');
}

function parseNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val !== 'string') return 0;
  const cleaned = val.trim().replace(/,/g, '').replace(/\s+/g, '');
  if (!cleaned) return 0;
  if (cleaned.endsWith('K') || cleaned.endsWith('k')) {
    return (parseFloat(cleaned.slice(0, -1)) || 0) * 1000;
  }
  if (cleaned.endsWith('M') || cleaned.endsWith('m')) {
    return (parseFloat(cleaned.slice(0, -1)) || 0) * 1_000_000;
  }
  return parseFloat(cleaned) || 0;
}

export function parseLiveHoursString(val: unknown): number {
  if (typeof val === 'number') return val;
  if (typeof val !== 'string') return 0;
  const match = val.match(/(\d+)\s*h\s*(\d+)?/i);
  if (match) {
    const h = parseInt(match[1], 10) || 0;
    const m = parseInt(match[2] ?? '0', 10) || 0;
    return Math.round((h + m / 60) * 1000) / 1000;
  }
  return parseNumber(val);
}

export async function parseExcelOrCsvFile(
  file: File,
  defaultDate: string,
  defaultManager: string
): Promise<{
  mode: 'daily' | 'monthly';
  dailyLogs: DailyLogEntry[];
  monthlyCreators: Partial<CreatorMonthRecord>[];
}> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const dailyLogs: DailyLogEntry[] = [];
  const monthlyCreators: Partial<CreatorMonthRecord>[] = [];

  if (rows.length === 0) return { mode: 'daily', dailyLogs, monthlyCreators };

  const headers = Object.keys(rows[0]).map((h) => h.toLowerCase());
  const hasDateCol = headers.some(
    (h) => h.includes('date') || h.includes('ngày') || h.includes('ngay')
  );

  for (const row of rows) {
    const getCol = (...keys: string[]) => {
      for (const [k, v] of Object.entries(row)) {
        const lk = k.toLowerCase();
        if (keys.some((needle) => lk.includes(needle))) return v;
      }
      return '';
    };

    const rawId = String(
      getCol('tiktok', 'creator', 'nhà sáng tạo', 'idol', 'username', 'id')
    ).trim().replace(/^@/, '');
    if (!rawId) continue;

    const diamonds = Math.round(parseNumber(getCol('kim cương', 'kim cuong', 'diamond')));
    const battleDiamonds = Math.round(parseNumber(getCol('thi đấu', 'battle', 'pk')));
    const liveHours = parseLiveHoursString(getCol('giờ', 'gio', 'hour', 'thời lượng', 'duration'));

    if (hasDateCol) {
      let rawDate = String(getCol('date', 'ngày', 'ngay')).trim();
      // Normalize DD/MM/YYYY -> YYYY-MM-DD
      const dmy = rawDate.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (dmy) {
        rawDate = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
      }
      const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : defaultDate;
      const validVal = getCol('valid', 'hợp lệ', 'hop le');
      const isValidDay =
        validVal === '' ? liveHours >= 1 : Boolean(parseNumber(validVal)) || String(validVal).toLowerCase() === 'true';
      const starVal = getCol('star', 'ngôi sao', 'ngoi sao');
      const isStarDay = Boolean(parseNumber(starVal)) || String(starVal).toLowerCase() === 'true';

      dailyLogs.push({
        id: `${date}_${rawId}`,
        date,
        creatorId: rawId,
        diamonds,
        battleDiamonds,
        liveHours,
        isValidDay,
        isStarDay,
        isActiveInteractionDay: isStarDay,
        isConsistentPresenceDay: isStarDay,
        notes: String(getCol('note', 'ghi chú', 'ghi chu') || ''),
      });
    } else {
      const validLiveDays = Math.round(parseNumber(getCol('ngày live', 'valid day', 'ngày hợp lệ', 'days')));
      const starDays = Math.round(parseNumber(getCol('ngôi sao', 'star')));
      const prevTier = Math.max(1, Math.round(parseNumber(getCol('bậc trước', 'prev tier')) || 1));

      monthlyCreators.push({
        id: rawId,
        manager: String(getCol('manager', 'đại diện', 'quản lý') || defaultManager),
        diamonds,
        battleDiamonds,
        liveHours,
        validLiveDays,
        starDays,
        prevMonthTier: prevTier,
      });
    }
  }

  return {
    mode: hasDateCol ? 'daily' : 'monthly',
    dailyLogs,
    monthlyCreators,
  };
}

// Parse TSV / table copied directly from TikTok LIVE Backstage or Google Sheets
export function parsePastedRows(
  text: string,
  targetDate: string
): Array<{ creatorId: string; diamonds: number; liveHours: number; validDay: boolean; starDay: boolean }> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const results: Array<{
    creatorId: string;
    diamonds: number;
    liveHours: number;
    validDay: boolean;
    starDay: boolean;
  }> = [];

  for (const line of lines) {
    const parts = line.includes('\t') ? line.split('\t') : line.split(/[,;|]+/);
    if (parts.length < 2) continue;
    const creatorId = parts[0].trim().replace(/^@/, '');
    if (!creatorId || creatorId.toLowerCase().includes('tiktok') || creatorId.toLowerCase() === 'id') {
      continue;
    }
    const diamonds = Math.round(parseNumber(parts[1]));
    const liveHours = parts[2] ? parseLiveHoursString(parts[2]) : 0;
    const validDay = parts[3] ? parseNumber(parts[3]) > 0 : liveHours >= 1;
    const starDay = parts[4] ? parseNumber(parts[4]) > 0 : false;
    results.push({ creatorId, diamonds, liveHours, validDay, starDay });
  }
  void targetDate;
  return results;
}
