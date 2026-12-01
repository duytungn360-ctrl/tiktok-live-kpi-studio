import type {
  BackstageNoticeItem,
  BackstageViolationItem,
  BackstageWatchdogConfig,
  BackstageWatchdogState,
} from '../types/kpi';
import type { VnNowParts } from './reportBuilder';

export interface WatchdogScanSnapshot {
  month: string;
  healthScore: number | null;
  unreadTotal: number;
  unreadByCategory: {
    creator: number;
    violation: number;
    operation: number;
  };
  notices: BackstageNoticeItem[];
  violations: BackstageViolationItem[];
}

export interface GeneratedWatchdogAlert {
  kind: 'violation' | 'appeal_update' | 'appeal_deadline' | 'score_drop' | 'notice';
  summary: string;
  message: string;
}

export function getDefaultWatchdogConfig(): BackstageWatchdogConfig {
  return {
    enabled: false,
    intervalMinutes: 60,
    quietHoursStart: '00:00',
    quietHoursEnd: '07:00',
    alertViolationsImmediate: true,
    alertAppealDeadline24h: true,
    alertScoreDrop: true,
    alertNoticeViolation: true,
    alertNoticeCreator: true,
    alertNoticeOperation: false, // Operational notices summarized in 08:00 daily briefing to prevent spam
  };
}

export function getInitialWatchdogState(): BackstageWatchdogState {
  return {
    initialized: false,
    lastScanAtVn: null,
    lastScanTs: 0,
    lastStatus: 'never',
    lastMessage: 'Chưa quét thông báo & vi phạm lần nào.',
    healthScore: null,
    unreadTotal: 0,
    unreadByCategory: { creator: 0, violation: 0, operation: 0 },
    seenNoticeIds: [],
    seenViolationStates: {},
    deadlineWarnedIds: [],
    latestNotices: [],
    latestViolations: [],
    alertHistory: [],
  };
}

function toMin(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '00:00').trim());
  if (!m) return 0;
  return Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2]));
}

export function isWithinQuietHours(
  vnNow: VnNowParts,
  quietStart: string,
  quietEnd: string
): boolean {
  const s = toMin(quietStart);
  const e = toMin(quietEnd);
  if (s === e) return false;
  const cur = vnNow.minutesSinceMidnight;
  if (s < e) {
    return cur >= s && cur < e;
  }
  // Overnight wrap, e.g., 23:00 -> 07:00
  return cur >= s || cur < e;
}

export function parseVnDateTimeMs(raw: string): number | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  // Match DD/MM/YYYY HH:mm(:ss)?
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yyyy = dmy[3];
    const hh = (dmy[4] || '23').padStart(2, '0');
    const min = (dmy[5] || '59').padStart(2, '0');
    const sec = (dmy[6] || '00').padStart(2, '0');
    const parsed = Date.parse(`${yyyy}-${mm}-${dd}T${hh}:${min}:${sec}+07:00`);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const iso = Date.parse(s);
  return Number.isFinite(iso) ? iso : null;
}

function isAppealOpenStatus(status: string): boolean {
  const s = String(status || '').toLowerCase();
  return (
    s.includes('đang mở') ||
    s.includes('có thể khiếu nại') ||
    s.includes('open') ||
    s.includes('chưa khiếu nại')
  );
}

export function diffAndBuildWatchdogAlerts(
  prevState: BackstageWatchdogState,
  snapshot: WatchdogScanSnapshot,
  config: BackstageWatchdogConfig,
  vnNow: VnNowParts,
  nowMs: number = Date.now(),
  dashboardUrl = ''
): {
  nextState: BackstageWatchdogState;
  alerts: GeneratedWatchdogAlert[];
  isBaselineInit: boolean;
} {
  const alerts: GeneratedWatchdogAlert[] = [];
  const seenNotices = new Set<string>(prevState.seenNoticeIds);
  const seenViolations: Record<string, string> = { ...prevState.seenViolationStates };
  const deadlineWarned = new Set<string>(prevState.deadlineWarnedIds);

  const isBaselineInit = !prevState.initialized;

  // 1. Check Compliance Health Score drop
  if (
    !isBaselineInit &&
    config.alertScoreDrop &&
    prevState.healthScore !== null &&
    snapshot.healthScore !== null &&
    snapshot.healthScore < prevState.healthScore
  ) {
    const drop = prevState.healthScore - snapshot.healthScore;
    alerts.push({
      kind: 'score_drop',
      summary: `Tụt điểm tuân thủ: ${prevState.healthScore} → ${snapshot.healthScore}/100 (-${drop})`,
      message: [
        `🚨 CẢNH BÁO TỤT ĐIỂM TUÂN THỦ`,
        `🗓️ ${vnNow.displayDate}  |  ⏰ ${vnNow.timeStr}`,
        `═══════════════════`,
        ``,
        `• Điểm cũ: ${prevState.healthScore}/100`,
        `• Điểm mới: ${snapshot.healthScore}/100 (-${drop} điểm)`,
        ``,
        `👉 Vào ngay "Điểm tuân thủ" & "Trung tâm vi phạm" trên Backstage để kiểm tra và khiếu nại sớm!`,
        dashboardUrl ? `🌐 Web KPI: ${dashboardUrl}` : '',
      ]
        .filter((x) => x !== undefined && !(x === '' && !dashboardUrl))
        .join('\n')
        .trim(),
    });
  }

  // 2. Check Violations (new violations, appeal status changes, 24h appeal deadlines)
  for (const v of snapshot.violations) {
    const prevStatus = seenViolations[v.id];

    if (!isBaselineInit && config.alertViolationsImmediate) {
      if (prevStatus === undefined) {
        alerts.push({
          kind: 'violation',
          summary: `Vi phạm mới: @${v.creatorId} — ${v.reason}`,
          message: [
            `🚨 CẢNH BÁO VI PHẠM MỚI`,
            `🗓️ ${v.violationTime || `${vnNow.displayDate} ${vnNow.timeStr}`}`,
            `═══════════════════`,
            ``,
            `👤 Idol: @${v.creatorId}`,
            `📌 Lý do: ${v.reason}`,
            `⚠️ Hình phạt: ${v.penalty || 'Xem trong Trung tâm vi phạm'}`,
            `📋 Trạng thái: ${v.appealStatus || 'Mới ghi nhận'}`,
            v.appealDeadline ? `⏰ Hạn khiếu nại: ${v.appealDeadline}` : '',
            snapshot.healthScore !== null ? `🛡️ Điểm tuân thủ: ${snapshot.healthScore}/100` : '',
            ``,
            `═══════════════════`,
            `👉 Kiểm tra & nộp khiếu nại sớm để tránh trừ thưởng tháng!`,
          ]
            .filter((line) => line !== null && line !== undefined)
            .join('\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim(),
        });
      } else if (v.appealStatus && prevStatus !== v.appealStatus) {
        alerts.push({
          kind: 'appeal_update',
          summary: `Cập nhật khiếu nại @${v.creatorId}: ${prevStatus} → ${v.appealStatus}`,
          message: [
            `⚖️ CẬP NHẬT KẾT QUẢ KHIẾU NẠI VI PHẠM — ${vnNow.displayDate} ${vnNow.timeStr}`,
            `━━━━━━━━━━━━━━━━━━━━`,
            `• Idol: @${v.creatorId}`,
            `• Lý do vi phạm: ${v.reason}`,
            `• Trạng thái: ${prevStatus} → ${v.appealStatus}`,
            v.penalty ? `• Hình phạt gốc: ${v.penalty}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
        });
      }
    }

    // 24h Appeal Deadline Urgent Reminder (fires even on baseline init if truly expiring within 24h!)
    if (
      config.alertAppealDeadline24h &&
      isAppealOpenStatus(v.appealStatus) &&
      v.appealDeadline &&
      !deadlineWarned.has(v.id)
    ) {
      const deadlineMs = parseVnDateTimeMs(v.appealDeadline);
      if (deadlineMs !== null) {
        const hoursLeft = (deadlineMs - nowMs) / (1000 * 60 * 60);
        if (hoursLeft > 0 && hoursLeft <= 24) {
          deadlineWarned.add(v.id);
          alerts.push({
            kind: 'appeal_deadline',
            summary: `Sắp hết hạn khiếu nại @${v.creatorId} (còn ~${Math.ceil(hoursLeft)}h)`,
            message: [
              `⏰ NHẮC GẤP: SẮP HẾT HẠN KHIẾU NẠI VI PHẠM (CÒN ~${Math.ceil(hoursLeft)} GIỜ)`,
              `━━━━━━━━━━━━━━━━━━━━`,
              `• Idol: @${v.creatorId}`,
              `• Lý do: ${v.reason}`,
              `• Hình phạt: ${v.penalty || 'Khấu trừ thưởng / giờ LIVE'}`,
              `• Hạn chót: ${v.appealDeadline}`,
              `👉 Nếu quá hạn sẽ mất quyền khiếu nại vĩnh viễn — anh xử lý ngay nhé!`,
            ].join('\n'),
          });
        }
      }
    }

    seenViolations[v.id] = v.appealStatus || 'Đã ghi nhận';
  }

  // 3. Check New TikTok Notifications (Bell) — grouped cleanly into 1 message to avoid spam!
  const newAlertableNotices: BackstageNoticeItem[] = [];
  for (const n of snapshot.notices) {
    const isNew = !seenNotices.has(n.id);
    seenNotices.add(n.id);

    if (!isBaselineInit && isNew) {
      const allowed =
        (n.category === 'violation' && config.alertNoticeViolation) ||
        (n.category === 'creator' && config.alertNoticeCreator) ||
        (n.category === 'operation' && config.alertNoticeOperation) ||
        (n.category === 'other' && config.alertNoticeOperation);
      if (allowed) {
        newAlertableNotices.push(n);
      }
    }
  }

  if (newAlertableNotices.length > 0) {
    const hasViolationNotice = newAlertableNotices.some((n) => n.category === 'violation');
    const header = hasViolationNotice
      ? `🚨 THÔNG BÁO QUAN TRỌNG TỪ TIKTOK (${newAlertableNotices.length} tin)`
      : `🔔 THÔNG BÁO MỚI TỪ TIKTOK (${newAlertableNotices.length} tin)`;

    const bodyLines = [
      header,
      `🗓️ ${vnNow.displayDate}  |  ⏰ ${vnNow.timeStr}`,
      `═══════════════════`,
    ];
    newAlertableNotices.slice(0, 6).forEach((n, idx) => {
      bodyLines.push('');
      bodyLines.push(`${idx + 1}. [${n.categoryLabel}] ${n.title}`);
      if (n.content) {
        bodyLines.push(`   ▸ ${n.content.slice(0, 180)}`);
      }
      if (n.sendTimeText) {
        bodyLines.push(`   🕒 ${n.sendTimeText}`);
      }
    });
    if (newAlertableNotices.length > 6) {
      bodyLines.push('');
      bodyLines.push(`… và ${newAlertableNotices.length - 6} thông báo mới khác.`);
    }
    bodyLines.push('');
    bodyLines.push(`═══════════════════`);
    if (dashboardUrl) {
      bodyLines.push(`🌐 Web KPI: ${dashboardUrl}`);
    }

    alerts.push({
      kind: 'notice',
      summary: `${newAlertableNotices.length} thông báo mới (${newAlertableNotices.map((n) => n.title).slice(0, 2).join(', ')})`,
      message: bodyLines.join('\n'),
    });
  }

  const nextState: BackstageWatchdogState = {
    ...prevState,
    initialized: true,
    lastScanAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    lastScanTs: nowMs,
    lastStatus: 'ok',
    lastMessage: isBaselineInit
      ? `Đã khởi tạo mốc theo dõi ban đầu (${snapshot.notices.length} thông báo cũ, ${snapshot.violations.length} vi phạm, Điểm tuân thủ ${snapshot.healthScore ?? 'N/A'}/100). Từ giờ chỉ báo khi có tin MỚI!`
      : alerts.length > 0
      ? `Phát hiện ${alerts.length} cảnh báo mới và đã gửi Zalo.`
      : `Đã quét lúc ${vnNow.timeStr}: Không có thông báo hoặc vi phạm mới (${snapshot.unreadTotal} chưa đọc, Điểm tuân thủ ${snapshot.healthScore ?? 'N/A'}/100).`,
    healthScore: snapshot.healthScore ?? prevState.healthScore,
    unreadTotal: snapshot.unreadTotal,
    unreadByCategory: snapshot.unreadByCategory,
    seenNoticeIds: Array.from(seenNotices).slice(-500),
    seenViolationStates: seenViolations,
    deadlineWarnedIds: Array.from(deadlineWarned).slice(-200),
    latestNotices: snapshot.notices.slice(0, 30),
    latestViolations: snapshot.violations.slice(0, 30),
    alertHistory: prevState.alertHistory,
  };

  return { nextState, alerts, isBaselineInit };
}
