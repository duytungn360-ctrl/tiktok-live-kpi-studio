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
    maxInvitesPerDay: 30,
    maxInvitesPerRun: 5,
    outreachDiscoveryEnabled: true,
    maxOutreachPerDay: 30,
    maxOutreachPerRun: 5,
    outreachMessageTemplate: DEFAULT_OUTREACH_MESSAGE,
    scheduleTimes: ['09:00', '11:30', '14:30', '17:30', '20:30'],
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
    todayInvitedUsernames: [],
    todayOutreachedUsernames: [],
    todayAcceptedUsernames: [],
    todayTrialStuckUsernames: [],
    lastDailyWrapDate: null,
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

function parseNumericIndicatorValue(obj: unknown): number {
  if (!obj || typeof obj !== 'object') return 0;
  const o = obj as Record<string, unknown>;
  const dv = (o.DataValue as Record<string, unknown>) || o;
  const raw = dv.Value ?? dv.value ?? 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Parses a single LeadList item from TikTok Backstage's live `get_leads_v2` response.
 * CRITICAL: For unassigned leads ("Chưa chỉ định"), TikTok returns `Owner: { AgentID: "0", AgentName: "-" }`
 * with `IsPublicLead: true`! We MUST NOT treat `"-"` as a real assigned owner, otherwise every unassigned
 * lead gets misclassified as `sourceTab: 'owned'` ("Đã sở hữu") and can never be found!
 */
export function parseGetLeadsV2Item(
  item: Record<string, unknown>,
  hostBaseInfoMap: Record<string, Record<string, unknown>>,
  fallbackTab: 'owned' | 'contacted' | 'unassigned'
): RecruiterLeadCandidate | null {
  const baseInfo = (item.LeadBaseInfo as Record<string, unknown>) || {};
  const hostId = String(baseInfo.LeadHostID || '');
  const userObj = (hostId && hostBaseInfoMap[hostId]) || {};
  const username = String(userObj.display_id || '')
    .trim()
    .replace(/^@/, '');
  if (!username) return null;

  const coll = (baseInfo.LeadCollectionData as Record<string, unknown>) || {};
  const authData = (item.LeadAuthData as Record<string, unknown>) || {};
  const dailyData = (authData.LeadDailyData as Record<string, unknown>) || {};

  const followers = Math.round(parseNumericIndicatorValue(coll.Followers));
  const likes = Math.round(parseNumericIndicatorValue(coll.Likes));
  const videos = Math.round(parseNumericIndicatorValue(coll.Videos));
  const diamonds30d = Math.round(parseNumericIndicatorValue(dailyData.Diamonds30d));
  const liveSessions30d = Math.round(parseNumericIndicatorValue(dailyData.LiveTimes30d));
  const liveDurationSec = parseNumericIndicatorValue(dailyData.LiveDuration30d);
  const liveHours30d =
    liveDurationSec > 300 ? Math.round((liveDurationSec / 3600) * 100) / 100 : liveDurationSec;
  const isApplied = Boolean(item.IsApplied);
  const invType = Number(authData.InvitationType ?? 0);
  const leadStage = Number(item.LeadStage ?? 0);
  const inviteCheckStatus =
    item.InviteCheckStatus !== undefined ? Number(item.InviteCheckStatus) : undefined;
  const hasJoinedAgency = Number(item.HasJoinedAgency ?? 0) !== 0;

  const ownerObj = (item.Owner as Record<string, unknown>) || {};
  const rawAgentName = String(ownerObj.AgentName || '').trim();
  const ownerAgentId = String(ownerObj.AgentID || '').trim();
  const isPublicLead = Boolean(item.IsPublicLead);
  const hasRealOwner =
    !isPublicLead &&
    rawAgentName !== '' &&
    rawAgentName !== '-' &&
    ownerAgentId !== '' &&
    ownerAgentId !== '0';
  const ownerAgentName = hasRealOwner ? rawAgentName : '';

  let sourceTab: 'owned' | 'contacted' | 'unassigned' = fallbackTab;
  if (leadStage === 2) {
    sourceTab = 'contacted';
  } else if (leadStage === 1) {
    sourceTab = hasRealOwner ? 'owned' : 'unassigned';
  }

  return {
    username,
    userId: hostId || undefined,
    nickname: String(userObj.nickname || username),
    ownerAgentName: ownerAgentName || undefined,
    sourceTab,
    inviteCheckStatus,
    hasJoinedAgency,
    isApplied,
    followers,
    likes,
    videos,
    diamonds30d,
    liveSessions30d,
    liveHours30d,
    canUseStandard: invType === 3 ? true : undefined,
    canUsePremiumOnly: invType === 6 ? true : undefined,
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

  // Skip accounts that already joined another agency or are marked ineligible by TikTok
  if (candidate.hasJoinedAgency) {
    return {
      action: 'skip',
      skipCode: 'skipped_ineligible',
      reason: 'Nhà sáng tạo đã thuộc đại lý khác',
    };
  }
  if (candidate.inviteCheckStatus !== undefined && candidate.inviteCheckStatus !== 0) {
    return {
      action: 'skip',
      skipCode: 'skipped_ineligible',
      reason: `TikTok đánh dấu Không thể mời (InviteCheckStatus=${candidate.inviteCheckStatus})`,
    };
  }

  // Stage 2: Applied lead ("Đã đăng ký") -> Direct formal contract invite!
  if (candidate.isApplied) {
    return {
      action: 'invite',
      reason: 'Đã đăng ký gia nhập · Sẵn sàng gửi Lời mời thường (không cần mã 6 ký tự)',
    };
  }

  // Never double-DM someone who is already in the "Đã liên hệ" tab and hasn't applied yet
  if (candidate.sourceTab === 'contacted') {
    return {
      action: 'skip',
      skipCode: 'already_processed',
      reason: 'Đã liên hệ trước đó — chờ nhà sáng tạo bấm thẻ Đăng ký',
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
  // NOTE: TikTok's List-View get_leads_v2 often returns Videos=0 even when the creator has videos & likes!
  // A creator with likes > 0 definitively has published videos; only 0 videos + 0 likes + 0 LIVE is a blank account.
  if (
    config.requireVideos &&
    candidate.videos <= 0 &&
    candidate.likes <= 0 &&
    candidate.liveSessions30d <= 0
  ) {
    return {
      action: 'skip',
      skipCode: 'skipped_filter',
      reason: 'Tài khoản trắng (0 video, 0 lượt thích & 0 phiên LIVE)',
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
    reason: `Khám phá đạt chuẩn (${candidate.followers.toLocaleString('vi-VN')} FL · ${candidate.likes.toLocaleString('vi-VN')} thích) · Gửi thẻ Đăng ký qua IM`,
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
    if (b.likes !== a.likes) return b.likes - a.likes;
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
      : `🤝 CẬP NHẬT TUYỂN DỤNG IDOL (${vnNow.displayDate} ${vnNow.timeStr})`
  );
  if (config.autoAssignBeforeOutreach && config.assignToAgent) {
    lines.push(`🏢 Phân bổ đại diện: ${config.assignToAgent}`);
  }
  lines.push(`═══════════════════`);

  if (runLog.invitedCount > 0) {
    lines.push(
      runLog.dryRun
        ? `📋 [Đã đăng ký] Sẵn sàng mời HĐ ${config.contractYears} năm: ${runLog.invitedCount} Idol (Chưa gửi thật):`
        : `✅ Vừa gửi ${runLog.invitedCount} Lời mời HĐ ${config.contractYears} năm (${state.sentTodayCount}/${config.maxInvitesPerDay} hôm nay):`
    );
    runLog.invitedUsernames.slice(0, 12).forEach((u, idx) => {
      lines.push(`  ${idx + 1}. @${u}`);
    });
  }

  if (runLog.outreachedCount > 0) {
    if (runLog.invitedCount > 0) lines.push('');
    lines.push(
      runLog.dryRun
        ? `💬 [Khám phá] Sẵn sàng gửi Thẻ đăng ký qua IM: ${runLog.outreachedCount} Idol (Chưa gửi thật):`
        : `💬 Vừa nhắn kèm Thẻ Đăng ký cho ${runLog.outreachedCount} Idol (${state.outreachedTodayCount}/${config.maxOutreachPerDay} hôm nay):`
    );
    runLog.outreachedUsernames.slice(0, 12).forEach((u, idx) => {
      lines.push(`  ${idx + 1}. @${u}`);
    });
  }

  if (runLog.newlyAccepted.length > 0) {
    lines.push('');
    lines.push(`🎉 VỪA GIA NHẬP TEAM THÀNH CÔNG (${runLog.newlyAccepted.length}):`);
    runLog.newlyAccepted.slice(0, 8).forEach((u) => {
      lines.push(`  ▸ @${u} → Kèm ngay 7 ngày đầu & khóa lịch LIVE ≥ 1h/ngày!`);
    });
  }

  if (runLog.trialStuck.length > 0) {
    lines.push('');
    lines.push(`📺 IDOL MỚI CẦN MỞ LIVE NGAY — KẸT THỬ THÁCH 10p/30p (${runLog.trialStuck.length}):`);
    runLog.trialStuck.slice(0, 8).forEach((u) => {
      lines.push(`  ▸ @${u} → Nhắc mở sóng đủ 30 phút để chính thức vào team!`);
    });
  }

  if (newPremiumCandidates.length > 0) {
    lines.push('');
    lines.push(`⭐ Phát hiện ${newPremiumCandidates.length} ứng viên Cao cấp (đã giữ lại cho anh duyệt tay):`);
    newPremiumCandidates.slice(0, 5).forEach((p) => {
      lines.push(
        `  ▸ @${p.username} (${p.followers.toLocaleString('vi-VN')} FL${p.diamonds30d > 0 ? ` · ${p.diamonds30d.toLocaleString('vi-VN')} KC/30d` : ''})`
      );
    });
  }

  lines.push('');
  lines.push(`🛡️ Đã khóa bảo vệ vé Cao cấp${state.premiumRemainingCount !== null ? ` (còn ${state.premiumRemainingCount} vé)` : ''}`);
  lines.push(`🤖 TikTok LIVE KPI Studio`);

  return lines.join('\n').trim();
}

/**
 * Builds the 20:00 VN daily consolidated recruitment wrap-up message (sent once/day if any activity occurred).
 */
export function buildDailyRecruiterWrapMessage(
  config: AutoRecruiterConfig,
  state: AutoRecruiterState,
  vnNow: VnNowParts
): string | null {
  const invited = state.todayInvitedUsernames ?? [];
  const outreached = state.todayOutreachedUsernames ?? [];
  const accepted = state.todayAcceptedUsernames ?? [];
  const trialStuck = state.todayTrialStuckUsernames ?? [];
  const premCount = state.premiumCandidates.length;

  const hasActivity =
    state.sentTodayCount > 0 ||
    state.outreachedTodayCount > 0 ||
    accepted.length > 0 ||
    trialStuck.length > 0;
  if (!hasActivity) return null;

  const lines: string[] = [];
  lines.push(`🤝 TỔNG KẾT TUYỂN DỤNG IDOL HÔM NAY`);
  lines.push(`🗓️ ${vnNow.displayDate}  |  ⏰ 20:00`);
  lines.push(`🏢 Phân bổ đại diện: ${config.assignToAgent || 'samedia2312@gmail.com'}`);
  lines.push(`═══════════════════`);
  lines.push('');
  lines.push(`📊 1. KẾT QUẢ CHẠY TỰ ĐỘNG HÔM NAY`);
  lines.push(`• Gửi Thẻ Đăng ký (IM): ${state.outreachedTodayCount} / ${config.maxOutreachPerDay} bạn`);
  lines.push(`• Gửi Lời mời HĐ ${config.contractYears} năm: ${state.sentTodayCount} / ${config.maxInvitesPerDay} bạn (Lời mời thường)`);
  lines.push(
    `• Vé Cao cấp đang bảo vệ: ${state.premiumRemainingCount !== null ? `Còn ${state.premiumRemainingCount} vé` : 'Đang khóa an toàn'}`
  );

  if (invited.length > 0) {
    lines.push('');
    lines.push(`───────────────────`);
    lines.push(`✅ 2. ĐÃ GỬI LỜI MỜI CHÍNH THỨC (${invited.length})`);
    invited.slice(0, 15).forEach((u, i) => lines.push(`  ${i + 1}. @${u}`));
  }

  if (accepted.length > 0) {
    lines.push('');
    lines.push(`───────────────────`);
    lines.push(`🎉 3. VỪA GIA NHẬP TEAM THÀNH CÔNG (${accepted.length})`);
    accepted.slice(0, 10).forEach((u) => {
      lines.push(`  ▸ @${u} → Kèm 7 ngày đầu & nhắc LIVE ≥ 1h/ngày (phiên ≥ 25p)`);
    });
  }

  if (trialStuck.length > 0) {
    lines.push('');
    lines.push(`───────────────────`);
    lines.push(`⚠️ 4. CẦN NHẮC — KẸT THỬ THÁCH LIVE 10p/30p (${trialStuck.length})`);
    trialStuck.slice(0, 10).forEach((u) => {
      lines.push(`  ▸ @${u} → Nhắc mở sóng đủ 30p để hoàn tất gia nhập`);
    });
  }

  if (premCount > 0) {
    lines.push('');
    lines.push(`───────────────────`);
    lines.push(`⭐ 5. ỨNG VIÊN CAO CẤP CHỜ ANH DUYỆT (${premCount})`);
    state.premiumCandidates.slice(0, 5).forEach((p) => {
      lines.push(
        `  ▸ @${p.username} (${p.followers.toLocaleString('vi-VN')} FL${p.diamonds30d > 0 ? ` · ${p.diamonds30d.toLocaleString('vi-VN')} KC/30d` : ''})`
      );
    });
  }

  if (outreached.length > 0 && invited.length === 0) {
    lines.push('');
    lines.push(`💬 Mới nhắn Thẻ Đăng ký cho: ${outreached.slice(0, 8).map((u) => `@${u}`).join(', ')}${outreached.length > 8 ? ` (+${outreached.length - 8})` : ''}`);
  }

  lines.push('');
  lines.push(`═══════════════════`);
  lines.push(`🛡️ Đã khóa bảo vệ vé Cao cấp · Không mời trùng`);
  lines.push(`🤖 TikTok LIVE KPI Studio`);
  return lines.join('\n').trim();
}
