import type {
  AutoRecruiterConfig,
  AutoRecruiterState,
  RecruiterLeadCandidate,
  RecruiterRelationEntry,
  RecruiterRunLog,
} from '../types/kpi';
import type { VnNowParts } from './reportBuilder';

export const DEFAULT_OUTREACH_MESSAGE =
  'Chào bạn! Mình là đại diện Công ty SA MEDIA ENTERTAINMENT (đối tác chính thức TikTok LIVE). Bên mình đang tuyển nhà sáng tạo LIVE — hỗ trợ mở quyền LIVE, ghép kèo PK, cấp Thẻ bùng nổ đẩy view và hỗ trợ xử lý vi phạm 1-1. Bạn bấm vào thẻ "Đăng ký gia nhập Đại lý" bên dưới để team mình gửi lời mời chính thức nhé!';

export function getDefaultRecruiterConfig(): AutoRecruiterConfig {
  return {
    enabled: false,
    dryRun: true, // Safe preview first until user verifies filtered candidates & switches to live
    contractYears: 2,
    language: 'Tiếng Việt',
    includeExtraServices: false,
    includeMonthlyPayment: false,
    maxInvitesPerDay: 20,
    maxInvitesPerRun: 7,
    outreachDiscoveryEnabled: true,
    maxOutreachPerDay: 20,
    maxOutreachPerRun: 7,
    outreachMessageTemplate: DEFAULT_OUTREACH_MESSAGE,
    scheduleTimes: ['10:00', '14:30', '19:30'],
    requireVideos: true,
    minFollowers: 0,
    maxFollowers: 200_000,
    allowTrialLiveChallenge: true,
    onlyStandardInvites: true,
    prioritizeAppliedLeads: true,
    autoAssignBeforeOutreach: true,
    assignToAgent: 'samedia2312@gmail.com',
    alertZaloSummary: true,
  };
}

export function getInitialRecruiterState(): AutoRecruiterState {
  return {
    lastRunAtVn: null,
    lastRunDate: null,
    sentTodayCount: 0,
    outreachedTodayCount: 0,
    completedSlotsToday: [],
    lastStatus: 'never',
    lastMessage: 'Chưa chạy quét tuyển dụng lần nào.',
    totalSentAllTime: 0,
    totalOutreachedAllTime: 0,
    standardRemainingText: 'Không giới hạn',
    premiumRemainingCount: null,
    processedUsernames: {},
    premiumCandidates: [],
    seenAcceptedUsernames: [],
    seenTrialStuckUsernames: [],
    latestPreviewCandidates: [],
    history: [],
  };
}

export interface CandidateEvaluationResult {
  action: 'invite' | 'outreach' | 'skip';
  skipCode?:
    | 'already_processed'
    | 'skipped_premium'
    | 'skipped_risk'
    | 'skipped_ineligible'
    | 'skipped_filter';
  reason: string;
}

/**
 * Deterministic safety-first eligibility filter for a single prospective creator across 2 stages:
 *  - Stage 2 ('invite'): Applied leads (IsApplied = true, "Đã đăng ký") -> eligible for direct formal 2-year Standard invite (no 6-letter InviteCode needed!).
 *  - Stage 1 ('outreach'): Discovery leads (IsApplied = false, "Khám phá nhà sáng tạo") -> eligible to receive polite IM intro + official "Đăng ký gia nhập Đại lý" card so they convert to Stage 2 automatically!
 * Guarantees:
 *  1. Zero duplicate invites or duplicate DMs.
 *  2. Hard lock protecting Premium Invites (never consumes 7 Premium tickets when onlyStandardInvites = true).
 *  3. Blocks risky / banned / recent-withdrawal accounts (HasBricRisk / DirectWithdrawIn15DayCount180d > 0).
 */
export function evaluateCandidateForAutoInvite(
  candidate: RecruiterLeadCandidate,
  config: AutoRecruiterConfig,
  state: AutoRecruiterState
): CandidateEvaluationResult {
  const key = candidate.username.trim().toLowerCase().replace(/^@/, '');
  if (!key) {
    return { action: 'skip', skipCode: 'skipped_ineligible', reason: 'Thiếu username' };
  }

  const prev = state.processedUsernames[key];
  if (prev && prev.status === 'invited') {
    return {
      action: 'skip',
      skipCode: 'already_processed',
      reason: `Đã gửi lời mời chính thức trước đó (${prev.atVn})`,
    };
  }
  if (prev && (prev.status === 'skipped_premium' || prev.status === 'skipped_risk')) {
    return {
      action: 'skip',
      skipCode: 'already_processed',
      reason: prev.reason,
    };
  }
  // If we already sent Stage 1 Registration Card and they haven't applied yet -> do NOT spam DM again!
  if (prev && prev.status === 'outreached' && !candidate.isApplied) {
    return {
      action: 'skip',
      skipCode: 'already_processed',
      reason: `Đã gửi thẻ đăng ký (${prev.atVn}) — đang chờ ứng viên bấm Đăng ký`,
    };
  }

  // Official batch_check_anchor risk & eligibility checks (when available)
  if (candidate.hasBricRisk) {
    return {
      action: 'skip',
      skipCode: 'skipped_risk',
      reason: 'TikTok gắn cờ rủi ro (HasBricRisk)',
    };
  }
  if ((candidate.directWithdraw15d ?? 0) > 0) {
    return {
      action: 'skip',
      skipCode: 'skipped_risk',
      reason: `Từng tự rút đại lý trong 15 ngày (${candidate.directWithdraw15d} lần)`,
    };
  }
  if (candidate.anchorStatus !== undefined && candidate.anchorStatus !== 0) {
    return {
      action: 'skip',
      skipCode: 'skipped_ineligible',
      reason: `Không sẵn sàng mời (AnchorStatus=${candidate.anchorStatus})`,
    };
  }

  // HARD GUARDRAIL: Protect 7 Premium Invites! (Also detect >200K FL or >=80K 30d KC before check)
  const likelyPremiumByMetrics = candidate.followers > 200_000 || candidate.diamonds30d >= 80_000;
  if (config.onlyStandardInvites) {
    if (candidate.canUsePremiumOnly || (candidate.canUseStandard === undefined && likelyPremiumByMetrics)) {
      return {
        action: 'skip',
        skipCode: 'skipped_premium',
        reason: 'Yêu cầu Lời mời cao cấp — giữ lại để chủ đại lý duyệt tay',
      };
    }
    if (candidate.canUseStandard === false) {
      return {
        action: 'skip',
        skipCode: 'skipped_ineligible',
        reason: 'Không khả dụng với Lời mời thông thường',
      };
    }
  }

  // Trial LIVE challenge preference
  if (candidate.needsTrialLive && !config.allowTrialLiveChallenge) {
    return {
      action: 'skip',
      skipCode: 'skipped_filter',
      reason: 'Thiếu lịch sử phát lại (cần thử thách LIVE 10p/30p)',
    };
  }

  // Stage 2: Applied lead ("Đã đăng ký") -> Direct formal contract invite!
  if (candidate.isApplied) {
    return {
      action: 'invite',
      reason: 'Đã đăng ký gia nhập · Sẵn sàng gửi Lời mời thường (không cần mã 6 ký tự)',
    };
  }

  // Stage 1: Discovery lead ("Khám phá nhà sáng tạo") -> Apply quality filters & send Registration Card via IM
  if (!config.outreachDiscoveryEnabled) {
    return {
      action: 'skip',
      skipCode: 'skipped_filter',
      reason: 'Đang tắt tự động nhắn thẻ đăng ký cho nhóm Khám phá',
    };
  }
  if (config.requireVideos && candidate.videos <= 0 && candidate.liveSessions30d <= 0) {
    return {
      action: 'skip',
      skipCode: 'skipped_filter',
      reason: 'Tài khoản trắng (0 video & 0 phiên LIVE)',
    };
  }
  if (config.minFollowers > 0 && candidate.followers < config.minFollowers) {
    return {
      action: 'skip',
      skipCode: 'skipped_filter',
      reason: `Follower (${candidate.followers}) < tối thiểu (${config.minFollowers})`,
    };
  }
  if (config.maxFollowers > 0 && candidate.followers > config.maxFollowers) {
    return {
      action: 'skip',
      skipCode: 'skipped_filter',
      reason: `Follower (${candidate.followers}) > trần Lời mời thường (${config.maxFollowers})`,
    };
  }

  return {
    action: 'outreach',
    reason: `Khám phá đạt chuẩn (${candidate.videos} video · ${candidate.followers.toLocaleString('vi-VN')} FL) · Gửi thẻ Đăng ký qua IM`,
  };
}

/**
 * Ranks prospective creators:
 *  1. Applied leads ("Đã đăng ký") FIRST when prioritizeAppliedLeads = true
 *  2. Higher 30-day Diamonds
 *  3. Higher LIVE sessions / video count
 *  4. Higher follower count
 */
export function rankRecruiterCandidates(
  candidates: RecruiterLeadCandidate[],
  prioritizeApplied = true
): RecruiterLeadCandidate[] {
  return [...candidates].sort((a, b) => {
    if (prioritizeApplied && a.isApplied !== b.isApplied) {
      return a.isApplied ? -1 : 1;
    }
    if (b.diamonds30d !== a.diamonds30d) return b.diamonds30d - a.diamonds30d;
    if (b.liveSessions30d !== a.liveSessions30d) return b.liveSessions30d - a.liveSessions30d;
    if (b.videos !== a.videos) return b.videos - a.videos;
    return b.followers - a.followers;
  });
}

/**
 * Detects newly accepted creators ("Do đại lý quản lý") and newly stuck trial LIVE challenges
 * ("Thử thách chưa hoàn thành") from the /portal/anchor/relation table.
 */
export function diffRelationOutcomes(
  entries: RecruiterRelationEntry[],
  prevState: AutoRecruiterState
): {
  newlyAccepted: RecruiterRelationEntry[];
  newlyTrialStuck: RecruiterRelationEntry[];
  nextSeenAccepted: string[];
  nextSeenTrialStuck: string[];
} {
  const isBaseline =
    prevState.seenAcceptedUsernames.length === 0 &&
    prevState.seenTrialStuckUsernames.length === 0 &&
    prevState.lastStatus === 'never';

  const prevAccepted = new Set(prevState.seenAcceptedUsernames.map((u) => u.toLowerCase()));
  const prevTrial = new Set(prevState.seenTrialStuckUsernames.map((u) => u.toLowerCase()));

  const acceptedEntries = entries.filter((e) =>
    e.status.toLowerCase().includes('do đại lý quản lý')
  );
  const trialEntries = entries.filter((e) =>
    e.status.toLowerCase().includes('thử thách chưa hoàn thành')
  );

  const newlyAccepted = isBaseline
    ? []
    : acceptedEntries.filter((e) => !prevAccepted.has(e.username.toLowerCase()));
  const newlyTrialStuck = isBaseline
    ? []
    : trialEntries.filter((e) => !prevTrial.has(e.username.toLowerCase()));

  const nextSeenAccepted = Array.from(
    new Set([...prevState.seenAcceptedUsernames, ...acceptedEntries.map((e) => e.username)])
  ).slice(-300);
  const nextSeenTrialStuck = Array.from(
    new Set([...prevState.seenTrialStuckUsernames, ...trialEntries.map((e) => e.username)])
  ).slice(-300);

  return {
    newlyAccepted,
    newlyTrialStuck,
    nextSeenAccepted,
    nextSeenTrialStuck,
  };
}

/**
 * Builds a clean, mobile-friendly Zalo notification (NEVER starts with '#') when an auto-recruit
 * batch invites new creators, finds Premium candidates, or detects accepted / trial-stuck creators.
 */
export function buildRecruiterZaloMessage(params: {
  runLog: RecruiterRunLog;
  config: AutoRecruiterConfig;
  state: AutoRecruiterState;
  vnNow: VnNowParts;
  newPremiumCandidates: Array<{ username: string; followers: number; diamonds30d: number }>;
}): string | null {
  const { runLog, config, state, vnNow, newPremiumCandidates } = params;

  const hasNews =
    runLog.invitedCount > 0 ||
    runLog.outreachedCount > 0 ||
    runLog.newlyAccepted.length > 0 ||
    runLog.trialStuck.length > 0 ||
    newPremiumCandidates.length > 0;

  if (!hasNews) return null;

  const lines: string[] = [];
  // NEVER start with '#' (safe for shared zalo-gateway selfListen!)
  lines.push(
    runLog.dryRun
      ? `🧪 CHẠY THỬ TUYỂN DỤNG IDOL (${vnNow.displayDate} ${vnNow.timeStr})`
      : `🤝 BÁO CÁO TỰ ĐỘNG MỜI IDOL (${vnNow.displayDate} ${vnNow.timeStr})`
  );
  lines.push(`═══════════════════`);

  if (runLog.invitedCount > 0) {
    lines.push(
      runLog.dryRun
        ? `📋 [Bước 2 - Đã đăng ký] Sẵn sàng mời HĐ ${config.contractYears} năm: ${runLog.invitedCount} Idol (Chưa gửi thật):`
        : `✅ [Bước 2 - Đã đăng ký] Đã gửi ${runLog.invitedCount} Lời mời HĐ ${config.contractYears} năm (${state.sentTodayCount}/${config.maxInvitesPerDay} hôm nay):`
    );
    runLog.invitedUsernames.slice(0, 12).forEach((u, idx) => {
      lines.push(`  ${idx + 1}. @${u}`);
    });
  }

  if (runLog.outreachedCount > 0) {
    if (runLog.invitedCount > 0) lines.push('');
    lines.push(
      runLog.dryRun
        ? `💬 [Bước 1 - Khám phá] Sẵn sàng gửi Thẻ đăng ký qua IM: ${runLog.outreachedCount} Idol (Chưa gửi thật):`
        : `💬 [Bước 1 - Khám phá] Đã nhắn kèm Thẻ Đăng ký cho ${runLog.outreachedCount} Idol (${state.outreachedTodayCount}/${config.maxOutreachPerDay} hôm nay):`
    );
    runLog.outreachedUsernames.slice(0, 12).forEach((u, idx) => {
      lines.push(`  ${idx + 1}. @${u}`);
    });
  }

  if (runLog.newlyAccepted.length > 0) {
    lines.push('');
    lines.push(`🎉 Vừa CHẤP NHẬN gia nhập team (${runLog.newlyAccepted.length}):`);
    runLog.newlyAccepted.slice(0, 8).forEach((u) => {
      lines.push(`  ▸ @${u} → Kèm cặp ngay 7 ngày đầu để ăn mốc thưởng Idol mới!`);
    });
  }

  if (runLog.trialStuck.length > 0) {
    lines.push('');
    lines.push(`⚠️ Đang kẹt Thử thách LIVE 10p/30p (${runLog.trialStuck.length}):`);
    runLog.trialStuck.slice(0, 8).forEach((u) => {
      lines.push(`  ▸ @${u} → Nhắc mở sóng đủ 30 phút để hoàn tất vào team!`);
    });
  }

  if (newPremiumCandidates.length > 0) {
    lines.push('');
    lines.push(`⭐ Phát hiện ${newPremiumCandidates.length} ứng viên Cao cấp (đã giữ lại để anh duyệt tay — bảo vệ vé Cao cấp):`);
    newPremiumCandidates.slice(0, 5).forEach((p) => {
      lines.push(
        `  ▸ @${p.username} (${p.followers.toLocaleString('vi-VN')} FL${p.diamonds30d > 0 ? ` · ${p.diamonds30d.toLocaleString('vi-VN')} KC/30d` : ''})`
      );
    });
  }

  lines.push('');
  lines.push(`🛡️ Đã khóa bảo vệ vé Lời mời cao cấp${state.premiumRemainingCount !== null ? ` (còn ${state.premiumRemainingCount} vé)` : ''}`);
  lines.push(`🤖 TikTok LIVE KPI Studio`);

  return lines.join('\n').trim();
}
