import { describe, expect, it } from 'vitest';
import type { MonthDataset } from '../types/kpi';
import {
  buildDailyRecruiterWrapMessage,
  buildEffectiveOutreachMessage,
  buildNewIdolOnboardingAlertMessage,
  buildNewIdolOnboardingTracker,
  buildRecruiterZaloMessage,
  buildReferralAnnouncementMessage,
  diffRelationOutcomes,
  diffUnreadImReplies,
  evaluateCandidateForAutoInvite,
  getDefaultRecruiterConfig,
  getInitialRecruiterState,
  parseGetLeadsV2Item,
  rankRecruiterCandidates,
} from './recruiterEngine';
import { getVnTimeParts } from './reportBuilder';

describe('Auto-Recruiter Engine & Safety Guardrails', () => {
  it('enforces hard protection of Premium invites, blocks risky accounts, and prioritizes Applied leads', () => {
    const cfg = getDefaultRecruiterConfig();
    const state = getInitialRecruiterState();

    // 1. Standard eligible discovery creator with videos & LIVE activity -> Stage 1 OUTREACH (Registration Card via IM)
    const good = evaluateCandidateForAutoInvite(
      {
        username: 'caue20917',
        isApplied: false,
        followers: 1500,
        likes: 5000,
        videos: 12,
        diamonds30d: 0,
        liveSessions30d: 3,
        liveHours30d: 2.5,
        anchorStatus: 0,
        canUseStandard: true,
        canUsePremiumOnly: false,
        hasBricRisk: false,
        directWithdraw15d: 0,
        needsTrialLive: true,
      },
      cfg,
      state
    );
    expect(good.action).toBe('outreach');

    // 1b. Once that same outreached creator clicks Registration Card (isApplied = true) -> Stage 2 INVITE!
    const stateAfterOutreach = {
      ...state,
      processedUsernames: {
        caue20917: { status: 'outreached' as const, atVn: '01/12/2026 10:00', reason: 'sent card' },
      },
    };
    const noDupDm = evaluateCandidateForAutoInvite(
      { username: 'caue20917', isApplied: false, followers: 1500, likes: 5000, videos: 12, diamonds30d: 0, liveSessions30d: 0, liveHours30d: 0 },
      cfg,
      stateAfterOutreach
    );
    expect(noDupDm.action).toBe('skip');
    const convertedToApplied = evaluateCandidateForAutoInvite(
      { username: 'caue20917', isApplied: true, followers: 1500, likes: 5000, videos: 12, diamonds30d: 0, liveSessions30d: 0, liveHours30d: 0, anchorStatus: 0, canUseStandard: true },
      cfg,
      stateAfterOutreach
    );
    expect(convertedToApplied.action).toBe('invite');

    // 2. Premium-only creator -> MUST BE SKIPPED to protect 7 Premium tickets!
    const prem = evaluateCandidateForAutoInvite(
      {
        username: 'bigstar_vip',
        isApplied: false,
        followers: 350_000,
        likes: 1_000_000,
        videos: 80,
        diamonds30d: 120_000,
        liveSessions30d: 15,
        liveHours30d: 40,
        anchorStatus: 0,
        canUseStandard: false,
        canUsePremiumOnly: true,
        hasBricRisk: false,
      },
      cfg,
      state
    );
    expect(prem.action).toBe('skip');
    expect(prem.skipCode).toBe('skipped_premium');

    // 3. Account with HasBricRisk or recent withdrawal -> BLOCKED
    const risky = evaluateCandidateForAutoInvite(
      {
        username: 'risky_acc',
        isApplied: true,
        followers: 2000,
        likes: 1000,
        videos: 5,
        diamonds30d: 0,
        liveSessions30d: 0,
        liveHours30d: 0,
        anchorStatus: 0,
        canUseStandard: true,
        hasBricRisk: true,
      },
      cfg,
      state
    );
    expect(risky.action).toBe('skip');
    expect(risky.skipCode).toBe('skipped_risk');

    // 4. Empty discovery account (0 videos, 0 likes & 0 live sessions) -> FILTERED when requireVideos = true
    const emptyAcc = evaluateCandidateForAutoInvite(
      {
        username: 'empty_user',
        isApplied: false,
        followers: 300,
        likes: 0,
        videos: 0,
        diamonds30d: 0,
        liveSessions30d: 0,
        liveHours30d: 0,
        anchorStatus: 0,
        canUseStandard: true,
      },
      cfg,
      state
    );
    expect(emptyAcc.action).toBe('skip');
    expect(emptyAcc.skipCode).toBe('skipped_filter');

    // 4b. Real TikTok List-View Discovery lead where API returns Videos=0 but Likes>0 -> passes when requireLiveActivity=false, skipped when requireLiveActivity=true!
    const realListViewLead = evaluateCandidateForAutoInvite(
      {
        username: 'laivo072',
        sourceTab: 'owned',
        isApplied: false,
        inviteCheckStatus: 0,
        followers: 1427,
        likes: 5578,
        videos: 0,
        diamonds30d: 0,
        liveSessions30d: 0,
        liveHours30d: 0,
      },
      { ...cfg, requireLiveActivity: false },
      state
    );
    expect(realListViewLead.action).toBe('outreach');

    // 4c. Lead already on "Đã liên hệ" tab who has NOT applied yet -> DO NOT double-DM!
    const alreadyContacted = evaluateCandidateForAutoInvite(
      {
        username: 'damme_123',
        sourceTab: 'contacted',
        isApplied: false,
        inviteCheckStatus: 0,
        followers: 5720,
        likes: 185,
        videos: 0,
        diamonds30d: 0,
        liveSessions30d: 0,
        liveHours30d: 0,
      },
      cfg,
      state
    );
    expect(alreadyContacted.action).toBe('skip');
    expect(alreadyContacted.skipCode).toBe('already_processed');

    // 4d. Lead on "Đã liên hệ" tab who HAS applied ("Đã đăng ký", e.g. @kim_chi1602) -> MUST INVITE!
    const contactedApplied = evaluateCandidateForAutoInvite(
      {
        username: 'kim_chi1602',
        sourceTab: 'contacted',
        isApplied: true,
        inviteCheckStatus: 0,
        followers: 853,
        likes: 6280,
        videos: 0,
        diamonds30d: 1000,
        liveSessions30d: 25,
        liveHours30d: 14.5,
      },
      cfg,
      state
    );
    expect(contactedApplied.action).toBe('invite');

    // 5. Applied lead with 0 videos -> STILL INVITED because creator actively applied!
    const applied = evaluateCandidateForAutoInvite(
      {
        username: 'thanhtrconth1',
        isApplied: true,
        followers: 120,
        likes: 20,
        videos: 0,
        diamonds30d: 0,
        liveSessions30d: 0,
        liveHours30d: 0,
        anchorStatus: 0,
        canUseStandard: true,
      },
      cfg,
      state
    );
    expect(applied.action).toBe('invite');

    // 6. Ranking puts Applied leads first, then highest diamonds/videos
    const ranked = rankRecruiterCandidates([
      { username: 'disc_low', isApplied: false, followers: 500, likes: 0, videos: 2, diamonds30d: 0, liveSessions30d: 0, liveHours30d: 0 },
      { username: 'applied_one', isApplied: true, followers: 100, likes: 0, videos: 0, diamonds30d: 0, liveSessions30d: 0, liveHours30d: 0 },
      { username: 'disc_high', isApplied: false, followers: 5000, likes: 0, videos: 20, diamonds30d: 5000, liveSessions30d: 5, liveHours30d: 10 },
    ]);
    expect(ranked[0].username).toBe('applied_one');
    expect(ranked[1].username).toBe('disc_high');
  });

  it('diffs newly accepted & trial-stuck relations without spamming baseline and builds safe Zalo msg (no #)', () => {
    const baseState = getInitialRecruiterState();
    const first = diffRelationOutcomes(
      [
        { username: 'old_member', status: 'Do đại lý quản lý', detail: '', invitedAt: '2026-11-10' },
        { username: 'old_trial', status: 'Thử thách chưa hoàn thành', detail: '<30p', invitedAt: '2026-11-20' },
      ],
      baseState
    );
    // Baseline init never spams old entries
    expect(first.newlyAccepted.length).toBe(0);
    expect(first.newlyTrialStuck.length).toBe(0);

    const nextState = {
      ...baseState,
      lastStatus: 'ok' as const,
      seenAcceptedUsernames: first.nextSeenAccepted,
      seenTrialStuckUsernames: first.nextSeenTrialStuck,
      sentTodayCount: 5,
      premiumRemainingCount: 7,
    };
    const second = diffRelationOutcomes(
      [
        { username: 'old_member', status: 'Do đại lý quản lý', detail: '', invitedAt: '2026-11-10' },
        { username: 'new_star', status: 'Do đại lý quản lý', detail: '', invitedAt: '2026-12-01' },
        { username: 'stuck_girl', status: 'Thử thách chưa hoàn thành', detail: '<30p', invitedAt: '2026-12-01' },
      ],
      nextState
    );
    expect(second.newlyAccepted.map((x) => x.username)).toEqual(['new_star']);
    expect(second.newlyTrialStuck.map((x) => x.username)).toEqual(['stuck_girl']);

    const msg = buildRecruiterZaloMessage({
      runLog: {
        id: 'r1',
        ranAtVn: '02/12/2026 10:00:00',
        trigger: 'auto_schedule',
        dryRun: false,
        status: 'ok',
        scannedCount: 30,
        eligibleCount: 5,
        invitedCount: 2,
        invitedUsernames: ['thanhtrconth1', 'caue20917'],
        outreachedCount: 3,
        outreachedUsernames: ['new_girl_1', 'new_girl_2', 'new_girl_3'],
        skippedPremiumCount: 1,
        newlyAccepted: ['new_star'],
        trialStuck: ['stuck_girl'],
        message: 'ok',
      },
      config: getDefaultRecruiterConfig(),
      state: nextState,
      vnNow: getVnTimeParts(new Date('2026-12-02T03:00:00Z')),
      newPremiumCandidates: [{ username: 'vip_creator', followers: 250_000, diamonds30d: 90_000 }],
    });
    expect(msg).not.toBeNull();
    expect(msg!.startsWith('#')).toBe(false);
    expect(msg!).toContain('@thanhtrconth1');
    expect(msg!).toContain('@new_star');
    expect(msg!).toContain('@stuck_girl');
    expect(msg!).toContain('@vip_creator');
    expect(msg!).toContain('samedia2312@gmail.com');
    expect(msg!).toContain('IDOL MỚI CẦN MỞ LIVE NGAY');
    expect(msg!).toContain('HĐ 2 năm');
  });

  it('builds 20:00 daily recruitment wrap-up only when today had activity and never starts with #', () => {
    const cfg = getDefaultRecruiterConfig();
    const vnNow = getVnTimeParts(new Date('2026-12-02T13:00:00Z')); // 20:00 VN
    const idleState = getInitialRecruiterState();
    expect(buildDailyRecruiterWrapMessage(cfg, idleState, vnNow)).toBeNull();

    const activeState = {
      ...idleState,
      sentTodayCount: 4,
      outreachedTodayCount: 9,
      premiumRemainingCount: 7,
      todayInvitedUsernames: ['thanhtrconth1', 'caue20917'],
      todayOutreachedUsernames: ['new_girl_1', 'new_girl_2'],
      todayAcceptedUsernames: ['new_star'],
      todayTrialStuckUsernames: ['stuck_girl'],
      premiumCandidates: [
        {
          username: 'vip_creator',
          nickname: 'VIP',
          followers: 250_000,
          diamonds30d: 90_000,
          discoveredAtVn: '02/12/2026 10:05:00',
        },
      ],
    };
    const wrap = buildDailyRecruiterWrapMessage(cfg, activeState, vnNow);
    expect(wrap).not.toBeNull();
    expect(wrap!.startsWith('#')).toBe(false);
    expect(wrap!).toContain('TỔNG KẾT TUYỂN DỤNG IDOL HÔM NAY');
    expect(wrap!).toContain('samedia2312@gmail.com');
    expect(wrap!).toContain('@thanhtrconth1');
    expect(wrap!).toContain('@new_star');
    expect(wrap!).toContain('@stuck_girl');
    expect(wrap!).toContain('@vip_creator');
  });

  it('correctly classifies unassigned get_leads_v2 leads where Owner.AgentName is "-" as sourceTab="unassigned"', () => {
    const rawLead = {
      HasJoinedAgency: 0,
      InviteCheckStatus: 0,
      IsApplied: false,
      IsPublicLead: true,
      LeadStage: 1,
      LeadAuthData: {
        InvitationType: 3,
        LeadDailyData: {
          Diamonds30d: { Value: '-' },
          LiveTimes30d: { Value: '-' },
          LiveDuration30d: { Value: '-' },
        },
      },
      LeadBaseInfo: {
        LeadHostID: '7672668002257503252',
        LeadCollectionData: {
          Followers: { DataValue: { Value: '2248' } },
          Likes: { DataValue: { Value: '5551' } },
          Videos: { DataValue: { Value: '95' } },
        },
      },
      Owner: {
        AgentID: '0',
        AgentName: '-',
        GroupID: '',
        GroupName: '',
      },
    };
    const hostMap = {
      '7672668002257503252': {
        display_id: 'hongloan_1231',
        nickname: 'út hồng Loan',
      },
    };

    const parsed = parseGetLeadsV2Item(rawLead, hostMap, 'unassigned');
    expect(parsed).not.toBeNull();
    expect(parsed!.username).toBe('hongloan_1231');
    expect(parsed!.sourceTab).toBe('unassigned');
    expect(parsed!.ownerAgentName).toBeUndefined();
    expect(parsed!.followers).toBe(2248);
    expect(parsed!.likes).toBe(5551);
    expect(parsed!.videos).toBe(95);
    expect(parsed!.canUseStandard).toBe(true);

    const decisionV3Strict = evaluateCandidateForAutoInvite(
      parsed!,
      getDefaultRecruiterConfig(),
      getInitialRecruiterState()
    );
    // V3 default requires LIVE activity in 30d -> 0-LIVE lead is cleanly skipped!
    expect(decisionV3Strict.action).toBe('skip');
    expect(decisionV3Strict.skipCode).toBe('skipped_filter');

    // When requireLiveActivity is disabled, legacy behavior still allows outreach
    const decisionRelaxed = evaluateCandidateForAutoInvite(
      parsed!,
      { ...getDefaultRecruiterConfig(), requireLiveActivity: false },
      getInitialRecruiterState()
    );
    expect(decisionRelaxed.action).toBe('outreach');
  });

  it('Recruitment v3: appends Zalo 0965 973 222 cleanly, detects unread IM replies, tracks Bootcamp 7-day risks, and builds Referral text', () => {
    const cfg = getDefaultRecruiterConfig();
    const effMsg = buildEffectiveOutreachMessage(cfg);
    expect(effMsg).toContain('MIỄN PHÍ 100%');
    expect(effMsg).toContain('0965.973.222');

    // IM Reply Watchdog ignores own echoes, alerts new candidate replies, and deduplicates
    const vnNow = getVnTimeParts(new Date('2026-12-26T05:00:00Z'));
    const baseState = getInitialRecruiterState();
    const diff1 = diffUnreadImReplies(
      [
        { sender: '@yody.qu.v', snippet: 'Chào bạn! Mình bên SA MEDIA...', timeText: '09:00' },
        { sender: '@lan_idol99', snippet: 'Anh ơi vào đại lý có mất phí hay bị trừ % không ạ?', timeText: '11:45' },
      ],
      baseState,
      vnNow
    );
    expect(diff1.newReplies).toHaveLength(1);
    expect(diff1.newReplies[0].sender).toBe('@lan_idol99');
    expect(diff1.zaloMessage).toContain('ỨNG VIÊN VỪA NHẮN LẠI');
    expect(diff1.zaloMessage).toContain('@lan_idol99');
    expect(diff1.zaloMessage!.startsWith('#')).toBe(false);

    const diff2 = diffUnreadImReplies(
      [{ sender: '@lan_idol99', snippet: 'Anh ơi vào đại lý có mất phí hay bị trừ % không ạ?', timeText: '11:45' }],
      { ...baseState, seenImReplyKeys: diff1.nextSeenKeys },
      vnNow
    );
    expect(diff2.newReplies).toHaveLength(0);
    expect(diff2.zaloMessage).toBeNull();

    // Bootcamp 7-Day Onboarding Tracker flags new idol >= 2d with 0 LIVE hours
    const nov: MonthDataset = {
      month: '2026-11',
      label: 'Tháng 11/2026',
      agencyName: 'samedia2312',
      region: 'VN',
      daysInMonth: 30,
      currentDay: 30,
      lastUpdated: '',
      diamondBenchmark: 933_414,
      validLiveRatePct: 20,
      totalEligibleCount: 1,
      dailyLogs: [],
      creators: [
        {
          id: 'old_idol',
          manager: 'samedia2312',
          eligibleDays: 30,
          prevMonthTier: 2,
          prevMonthDiamonds: 80_000,
          diamonds: 90_000,
          battleDiamonds: 50_000,
          validLiveDays: 20,
          liveHours: 80,
          starMaintainEligible: false,
          starBreakthroughEligible: false,
          starDays: 0,
          activeInteractionDays: 0,
          consistentPresenceDays: 0,
        },
      ],
    };
    const dec: MonthDataset = {
      ...nov,
      month: '2026-12',
      label: 'Tháng 12/2026',
      daysInMonth: 31,
      currentDay: 26,
      creators: [
        ...nov.creators,
        {
          id: 'emtam0000',
          manager: 'samedia2312',
          eligibleDays: 28,
          prevMonthTier: 1,
          prevMonthDiamonds: 0,
          diamonds: 102_400,
          battleDiamonds: 65_000,
          validLiveDays: 21,
          liveHours: 108,
          starMaintainEligible: false,
          starBreakthroughEligible: false,
          starDays: 0,
          activeInteractionDays: 0,
          consistentPresenceDays: 0,
        },
        {
          id: 'linhlevuonglinh69',
          manager: 'samedia2312',
          eligibleDays: 19, // joined around day 13 -> 13 days ago!
          prevMonthTier: 1,
          prevMonthDiamonds: 0,
          diamonds: 0,
          battleDiamonds: 0,
          validLiveDays: 0,
          liveHours: 0.2,
          starMaintainEligible: false,
          starBreakthroughEligible: false,
          starDays: 0,
          activeInteractionDays: 0,
          consistentPresenceDays: 0,
        },
      ],
    };

    const tracker = buildNewIdolOnboardingTracker([nov, dec], '2026-12', []);
    expect(tracker.items.find((x) => x.creatorId === 'emtam0000')?.status).toBe('thriving');
    expect(tracker.items.find((x) => x.creatorId === 'linhlevuonglinh69')?.status).toBe('at_risk_zero');
    expect(tracker.atRiskUnalerted.map((x) => x.creatorId)).toEqual(['linhlevuonglinh69']);

    const bootAlert = buildNewIdolOnboardingAlertMessage(tracker.atRiskUnalerted, vnNow);
    expect(bootAlert).toContain('BOOTCAMP 7 NGÀY');
    expect(bootAlert).toContain('@linhlevuonglinh69');

    const refMsg = buildReferralAnnouncementMessage('0965 973 222');
    expect(refMsg).toContain('0965 973 222');
    expect(refMsg).toContain('300.000 VNĐ');
    expect(refMsg).toContain('1.000.000 VNĐ');
    expect(refMsg).not.toContain('$');
  });
});
