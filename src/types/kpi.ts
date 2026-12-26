export interface DailyLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  creatorId: string;
  diamonds: number;
  battleDiamonds: number;
  liveHours: number;
  isValidDay: boolean;
  isStarDay: boolean;
  isActiveInteractionDay: boolean;
  isConsistentPresenceDay: boolean;
  isEstimated?: boolean; // true for reconstructed seed backfill; false/undefined for real synced/manual logs
  notes?: string;
}

export interface CreatorSyncSnapshotRecord {
  diamonds: number;
  battleDiamonds: number;
  liveHours: number;
  validLiveDays: number;
  starDays: number;
  activeInteractionDays: number;
  consistentPresenceDays: number;
}

export interface SyncVerificationResult {
  reportedTotalBonus?: number;
  computedTotalBonus: number;
  deltaUsd: number;
  reportedCard1?: number;
  reportedCard2?: number;
  reportedCard3?: number;
  reportedCard4?: number;
  verified: boolean;
}

export interface CreatorMonthRecord {
  id: string; // TikTok ID
  manager: string;
  eligibleDays: number; // default 30 (or prorated e.g. 18, 11, 10)
  prevMonthTier: number; // 1..10
  prevMonthDiamonds: number;
  diamonds: number;
  battleDiamonds: number;
  validLiveDays: number;
  liveHours: number;
  starMaintainEligible: boolean;
  starBreakthroughEligible: boolean;
  starDays: number;
  activeInteractionDays: number;
  consistentPresenceDays: number;
  longSessionRatePct?: number;
  excludedFromRevenueCard?: boolean;
  syncFromDaily?: boolean;
  notes?: string;
}

export interface MonthDataset {
  month: string; // YYYY-MM
  label: string;
  agencyName: string;
  region: string;
  daysInMonth: number;
  currentDay: number; // 1..daysInMonth
  lastUpdated: string;
  diamondBenchmark: number;
  validLiveRatePct: number;
  totalEligibleCount: number; // e.g., 56 even if 0-diamond creators are summarized
  activeCreatorsCountOverride?: number;
  creators: CreatorMonthRecord[];
  dailyLogs: DailyLogEntry[];
  syncSnapshots?: Record<string, Record<string, CreatorSyncSnapshotRecord>>;
  lastSyncVerification?: SyncVerificationResult;
  isBaselineEstimate?: boolean;
  dataSourceNote?: string;
}

export interface CreatorKpiEvaluation {
  creator: CreatorMonthRecord;
  // Card 1: Tier Up / Maintain
  currentTier: number;
  tierStatus: 'upgraded' | 'maintained' | 'dropped' | 'ineligible_activity' | 'tier1_base';
  tierRate: number;
  tierBonusExact: number;
  tierBonus: number;
  nextTierTargetDiamonds: number | null;
  diamondsToNextTier: number;
  diamondsToMaintainTier: number;
  requiredTierDays: number;
  requiredTierHours: number;
  meetsActivityGate: boolean;
  // Card 2: Activity
  activityLevel: number; // 0..5
  activityRate: number;
  activityBonusExact: number;
  activityBonus: number;
  proratedActivityThresholds: Array<{
    level: number;
    days: number;
    hours: number;
    rate: number;
  }>;
  nextActivityLevel: number | null;
  daysToNextActivity: number;
  hoursToNextActivity: number;
  // Card 3: Revenue Growth (uses agency-wide rate)
  revenueRate: number;
  revenueBonusExact: number;
  revenueBonus: number;
  // Cards 4-7: Regional Star Creator
  starMaintainRate: number;
  starMaintainBonusExact: number;
  starMaintainBonus: number;
  activeInteractionRate: number;
  activeInteractionBonusExact: number;
  activeInteractionBonus: number;
  consistentPresenceRate: number;
  consistentPresenceBonusExact: number;
  consistentPresenceBonus: number;
  starBreakthroughRate: number;
  starBreakthroughBonusExact: number;
  starBreakthroughBonus: number;
  // Totals
  totalEffectiveRate: number;
  totalBonusExact: number;
  totalBonus: number;
  momDiamondsPct: number | null;
}

export interface AgencyKpiSummary {
  month: string;
  totalDiamonds: number;
  totalBattleDiamonds: number;
  diamondBenchmark: number;
  benchmarkProgressPct: number;
  revenueLevel: number;
  revenueRate: number;
  nextRevenueLevel: number | null;
  nextRevenueThresholdDiamonds: number | null;
  diamondsToNextRevenueLevel: number;
  nextRevenueRate: number | null;
  // Card totals
  card1TierBonus: number;
  card2ActivityBonus: number;
  card3RevenueBonus: number;
  card4StarMaintainBonus: number;
  card5ActiveInteractionBonus: number;
  card6ConsistentPresenceBonus: number;
  card7StarBreakthroughBonus: number;
  card1Exact: number;
  card2Exact: number;
  card3Exact: number;
  card4Exact: number;
  totalBonusExact: number;
  totalBonus: number;
  // Potential / Forecast
  projectedMonthEndDiamonds: number;
  projectedMonthEndBonus: number;
  effectiveAgencyRatePct: number;
  // Health metrics
  totalEligibleCreators: number;
  activeCreatorsCount: number;
  diamondGeneratingCount: number;
  zeroDiamondCount: number;
  validLiveRatePct: number;
  top4DiamondSharePct: number;
  top4BonusSharePct: number;
  tierCounts: {
    upgraded: number;
    maintained: number;
    droppedOrBase: number;
  };
  creatorEvaluations: CreatorKpiEvaluation[];
}

export interface ActionRecommendation {
  id: string;
  priority: 'critical' | 'high' | 'medium' | 'risk' | 'next_month';
  category: 'tier_up' | 'tier_maintain' | 'activity' | 'revenue_domino' | 'star_rescue' | 'churn_risk';
  creatorId?: string;
  title: string;
  subtitle: string;
  diamondsNeeded: number;
  daysNeeded: number;
  hoursNeeded: number;
  directBonusGain: number;
  dominoBonusGain: number; // Card 3 agency-wide impact if unlocked
  totalBonusGain: number;
  roiPer1kDiamonds: number | null;
  feasibility: 'easy' | 'moderate' | 'stretch' | 'impossible_this_month';
  actionSteps: string[];
  copyableMessage?: string;
}

export interface DailySeriesPoint {
  date: string;
  dayNum: number;
  dayLabel: string;
  dailyDiamonds: number;
  dailyBattleDiamonds: number;
  dailyHours: number;
  activeCreators: number;
  validDayCreators: number;
  cumDiamonds: number;
  targetPace80: number;
  targetPace90: number;
  targetPace100: number;
  cumCard1: number;
  cumCard2: number;
  cumCard3: number;
  cumCard4: number;
  cumTotalBonus: number;
}

export interface ZaloReportConfig {
  enabled: boolean;
  explicitlyDisabled?: boolean;
  scheduleTime: string; // HH:MM in Asia/Ho_Chi_Minh (default "08:00")
  timezone: string; // "Asia/Ho_Chi_Minh"
  zaloGatewayUrl: string; // Default "http://127.0.0.1:5055"
  zaloGatewayAuthHeader?: string; // e.g. "X-Internal-Token", "Authorization: Bearer", "X-API-Key", or custom header
  zaloGatewayToken?: string; // Stored only on server disk (never echoed in plaintext over HTTP)
  companyId: string; // Default "comp_default"
  targetGroupId: string; // Numeric group ID or exact group name
  targetGroupName: string;
  reportMonth: 'auto' | string;
  includeHealth: boolean;
  includeAlerts: boolean;
  includeOpportunities: boolean;
  includeTopYesterday: boolean;
  includeActionChecklist: boolean;
  autoMonthlyWrapOnDay1: boolean;
  eveningLiveReminderEnabled?: boolean; // default true: send 19:00 VN "Idol cần lên LIVE tối nay"
  eveningLiveReminderTime?: string; // default "19:00"
  dashboardUrl: string;
}

export interface ZaloGatewayAuthMeta {
  hasToken: boolean;
  tokenHint: string;
  source: 'config' | 'env' | 'none';
  authHeader: string;
}

export interface ZaloDeliveryLog {
  id: string;
  sentAt: string; // ISO string
  sentAtVn: string; // DD/MM/YYYY HH:mm:ss
  trigger: 'auto_schedule' | 'manual_test';
  reportType: 'daily' | 'monthly_wrap' | 'evening_live';
  targetGroupId: string;
  targetGroupName: string;
  companyId: string;
  ok: boolean;
  statusMessage: string;
  messagePreview: string;
}

export interface ZaloReportState {
  lastAutoSentDate: string | null; // YYYY-MM-DD in Asia/Ho_Chi_Minh
  lastEveningReminderDate?: string | null; // YYYY-MM-DD VN for 19:00 LIVE reminder
  lastAttemptDate: string | null;
  failedAttemptsToday: number;
  history: ZaloDeliveryLog[];
}

export interface ZaloGroupInfo {
  id: string;
  name: string;
  member_count?: number;
}

export interface ZaloGatewayHealth {
  reachable: boolean;
  ok: boolean;
  has_active_bot: boolean;
  default_bot_name: string;
  uptime_seconds?: number;
  sessions?: Array<{
    company_id: string;
    state: string;
    user_name: string;
    listener_connected: boolean;
  }>;
  error?: string;
}

export interface BackstageSyncCreatorInput {
  id: string;
  manager?: string;
  diamonds: number;
  battleDiamonds?: number;
  validLiveDays?: number;
  liveHours?: number;
  eligibleDays?: number;
  prevMonthTier?: number;
  prevMonthDiamonds?: number;
  starDays?: number;
  starMaintainEligible?: boolean;
  starBreakthroughEligible?: boolean;
  activeInteractionDays?: number;
  consistentPresenceDays?: number;
  longSessionRatePct?: number;
}

export interface BackstageSyncPayload {
  source: 'chrome_auto_0745' | 'chrome_manual' | 'bookmarklet';
  capturedAt: string; // ISO
  month: string; // YYYY-MM
  agencyName?: string;
  totalBonusReported?: number;
  totalDiamondsReported?: number;
  diamondBenchmark?: number;
  card1ActualBonusUsd?: number;
  card2ActualBonusUsd?: number;
  card3ActualBonusUsd?: number;
  card4ActualBonusUsd?: number;
  card3GapToNextDiamonds?: number;
  validLiveRatePct?: number;
  activeCreatorsCount?: number;
  totalEligibleCount?: number;
  lastUpdatedText?: string;
  updateTimeUnix?: number;
  targetDateOverride?: string; // optional YYYY-MM-DD
  creators: BackstageSyncCreatorInput[];
}

export interface BackstageSyncConfig {
  autoSyncEnabled: boolean;
  explicitlyDisabled?: boolean;
  syncTime: string; // Default "07:45" (HH:MM Asia/Ho_Chi_Minh)
  backstageUrl: string; // Default "https://live-backstage.tiktok.com/portal/revenue/task"
  alertZaloOnAuthRequired: boolean;
  headless: boolean; // false recommended on Windows VPS for maximum Chrome trust
  chromeProfileDir: string; // relative or absolute, default "data/chrome_backstage_profile"
}

export interface BackstageSyncLog {
  id: string;
  syncedAt: string;
  syncedAtVn: string;
  source: BackstageSyncPayload['source'];
  status: 'ok' | 'auth_required' | 'error';
  month: string;
  targetDate: string;
  creatorsSynced: number;
  totalDiamonds: number;
  deltaDiamonds: number;
  totalBonus: number;
  message: string;
}

export interface BackstageSyncState {
  lastAutoSyncDate: string | null; // YYYY-MM-DD VN
  lastSuccessAtVn: string | null;
  lastStatus: 'never' | 'ok' | 'auth_required' | 'error';
  lastMessage: string;
  profileExists: boolean;
  isRunning: boolean;
  history: BackstageSyncLog[];
}

export interface BackstageNoticeItem {
  id: string;
  category: 'creator' | 'violation' | 'operation' | 'other';
  categoryLabel: string;
  title: string;
  content: string;
  sendTime: number; // unix seconds
  sendTimeText: string;
  readStatus: 'unread' | 'read';
  detailPage?: string;
}

export interface BackstageViolationItem {
  id: string;
  creatorId: string;
  reason: string;
  violationTime: string;
  penalty: string;
  appealStatus: string;
  appealDeadline: string;
  manager?: string;
  month: string;
}

export interface BackstageWatchdogConfig {
  enabled: boolean;
  explicitlyDisabled?: boolean;
  intervalMinutes: number; // default 60
  quietHoursStart: string; // default "00:00"
  quietHoursEnd: string; // default "07:00"
  alertViolationsImmediate: boolean;
  alertAppealDeadline24h: boolean;
  alertScoreDrop: boolean;
  alertNoticeViolation: boolean;
  alertNoticeCreator: boolean;
  alertNoticeOperation: boolean;
}

export interface WatchdogAlertLog {
  id: string;
  sentAtVn: string;
  kind: 'violation' | 'appeal_update' | 'appeal_deadline' | 'score_drop' | 'notice' | 'baseline';
  summary: string;
  ok: boolean;
  statusMessage: string;
}

export interface BackstageWatchdogState {
  initialized: boolean;
  lastScanAtVn: string | null;
  lastScanTs: number;
  lastStatus: 'never' | 'ok' | 'auth_required' | 'error';
  lastMessage: string;
  healthScore: number | null;
  unreadTotal: number;
  unreadByCategory: {
    creator: number;
    violation: number;
    operation: number;
  };
  seenNoticeIds: string[];
  seenViolationStates: Record<string, string>;
  deadlineWarnedIds: string[];
  latestNotices: BackstageNoticeItem[];
  latestViolations: BackstageViolationItem[];
  alertHistory: WatchdogAlertLog[];
}

export interface AutoRecruiterConfig {
  enabled: boolean;
  dryRun: boolean; // true = scan, filter & verify only (no real invite/DM sent); false = live
  contractYears: 1 | 2 | 3; // default 2
  language: string; // default "Tiếng Việt"
  includeExtraServices: boolean; // default false (Dịch vụ cơ bản only)
  includeMonthlyPayment: boolean; // default false
  maxInvitesPerDay: number; // default 20 (Stage 2 formal invites for Applied leads)
  maxInvitesPerRun: number; // default 7
  outreachDiscoveryEnabled: boolean; // default true (Stage 1: send official Registration Card via IM to Discovery leads)
  maxOutreachPerDay: number; // default 20
  maxOutreachPerRun: number; // default 7
  outreachMessageTemplate: string; // polite intro sent with the official "Đăng ký gia nhập Đại lý" card
  scheduleTimes: string[]; // default ["10:00", "14:30", "19:30"] VN (outside 07:45 / 08:00)
  requireVideos: boolean; // default true (videos >= 1 for discovery leads)
  minFollowers: number; // default 0
  maxFollowers: number; // default 200_000 (standard invite ceiling)
  allowTrialLiveChallenge: boolean; // default true ("Tiếp tục mời")
  onlyStandardInvites: boolean; // default true (HARD LOCK protecting 7 Premium invites!)
  prioritizeAppliedLeads: boolean; // default true ("Đã đăng ký" first)
  autoAssignBeforeOutreach: boolean; // default true (assign unassigned leads to assignToAgent first)
  assignToAgent: string; // default "samedia2312@gmail.com"
  alertZaloSummary: boolean; // default true
  throughputUpgradedV2?: boolean; // one-time migration marker for 5-slot / 30-per-day upgrade
  // Recruitment v3 Precision & Conversion Upgrades (Dec 26)
  requireLiveActivity?: boolean; // default true: Stage 1 IM requires liveSessions30d >= 1 || diamonds30d > 0
  contactZaloPhone?: string; // default "0965 973 222"
  includeZaloInIm?: boolean; // default true: appends concise 1-1 Zalo contact to IM pitch
  imReplyWatchdogEnabled?: boolean; // default true: scans Backstage IM unread replies -> Zalo alert
  imReplyScanIntervalMinutes?: number; // default 60
  newIdolOnboardingAlertEnabled?: boolean; // default true: alerts if newly joined idol has 0 LIVE after 48h
  recruiterV3Upgraded?: boolean; // one-time migration flag for v3 defaults
}

export interface RecruiterLeadCandidate {
  username: string;
  userId?: string;
  nickname?: string;
  ownerAgentName?: string;
  sourceTab?: 'owned' | 'contacted' | 'unassigned';
  inviteCheckStatus?: number; // 0 = eligible / applied; non-zero = "Không thể mời"
  hasJoinedAgency?: boolean;
  isApplied: boolean; // true = "Đã đăng ký", false = "Khám phá nhà sáng tạo"
  followers: number;
  likes: number;
  videos: number;
  diamonds30d: number;
  liveSessions30d: number;
  liveHours30d: number;
  leadSource?: string;
  // Populated via batch_check_anchor (official TikTok pre-check)
  anchorStatus?: number; // 0 = Có sẵn
  canUseStandard?: boolean; // CanUseInvitationType includes 3
  canUsePremiumOnly?: boolean; // !includes(3) && includes(6)
  hasBricRisk?: boolean;
  directWithdraw15d?: number;
  needsTrialLive?: boolean;
  displayReason?: number;
}

export interface RecruiterProcessedEntry {
  status:
    | 'invited'
    | 'outreached'
    | 'skipped_premium'
    | 'skipped_risk'
    | 'skipped_ineligible'
    | 'skipped_filter'
    | 'failed';
  atVn: string;
  reason: string;
  followers?: number;
  videos?: number;
}

export interface RecruiterPremiumCandidate {
  username: string;
  nickname: string;
  followers: number;
  diamonds30d: number;
  discoveredAtVn: string;
}

export interface RecruiterRelationEntry {
  username: string;
  status: string; // "Do đại lý quản lý" | "Thử thách chưa hoàn thành" | ...
  detail: string;
  invitedAt: string;
}

export interface RecruiterRunLog {
  id: string;
  ranAtVn: string;
  trigger: 'auto_schedule' | 'manual';
  dryRun: boolean;
  status: 'ok' | 'auth_required' | 'error';
  scannedCount: number;
  eligibleCount: number;
  invitedCount: number;
  invitedUsernames: string[];
  outreachedCount: number;
  outreachedUsernames: string[];
  skippedPremiumCount: number;
  newlyAccepted: string[];
  trialStuck: string[];
  failedDetails?: Array<{ username: string; reason: string }>;
  message: string;
}

export interface ImUnreadReplyItem {
  id: string;
  sender: string;
  snippet: string;
  timeText: string;
  detectedAtVn: string;
}

export interface NewIdolOnboardingItem {
  creatorId: string;
  eligibleDays: number;
  daysSinceJoinedApprox: number;
  diamonds: number;
  validLiveDays: number;
  liveHours: number;
  status: 'thriving' | 'warming_up' | 'at_risk_zero';
  statusLabel: string;
  note: string;
}

export interface AutoRecruiterState {
  lastRunAtVn: string | null;
  lastRunDate: string | null; // YYYY-MM-DD VN
  sentTodayCount: number;
  outreachedTodayCount: number;
  todayInvitedUsernames?: string[];
  todayOutreachedUsernames?: string[];
  todayAcceptedUsernames?: string[];
  todayTrialStuckUsernames?: string[];
  lastDailyWrapDate?: string | null; // YYYY-MM-DD VN for 20:00 daily recruitment wrap
  completedSlotsToday: string[];
  lastStatus: 'never' | 'ok' | 'dry_run' | 'auth_required' | 'error';
  lastMessage: string;
  totalSentAllTime: number;
  totalOutreachedAllTime: number;
  standardRemainingText: string;
  premiumRemainingCount: number | null;
  processedUsernames: Record<string, RecruiterProcessedEntry>;
  premiumCandidates: RecruiterPremiumCandidate[];
  seenAcceptedUsernames: string[];
  seenTrialStuckUsernames: string[];
  latestPreviewCandidates: RecruiterLeadCandidate[];
  // Recruitment v3 IM Reply Watchdog & Onboarding Tracker
  lastImReplyScanAtVn?: string | null;
  lastImReplyScanTs?: number;
  seenImReplyKeys?: string[];
  recentImReplies?: ImUnreadReplyItem[];
  onboardingAlertedIds?: string[];
  history: RecruiterRunLog[];
}

export interface IdolRealtimeRecord {
  creatorId: string; // normalized lowercase without '@'
  displayId: string; // original unique_id without '@'
  nickname: string;
  isLive: boolean;
  liveDurationMinutes: number;
  viewers: number;
  todayLiveMinutes: number;
  requiredLiveMinutes: number;
  diamondsToday: number;
  diamondsMonth: number;
  monthLiveMinutes: number;
  monthLiveDays: number;
  backstageBaselineDate?: string; // YYYY-MM-DD from port 8080 if set
  lastLiveEndTs: number | null; // Unix epoch seconds
  offlineText: string;
  offlineDays?: number; // parsed days offline (>= 0)
  groupName?: string;
  agent?: string; // assigned manager/agent from Port 8080
  contractStart?: string; // YYYY-MM-DD from Port 8080
  contractEnd?: string; // YYYY-MM-DD from Port 8080
  contractDaysLeft?: number | null; // remaining contract days from Port 8080
  zaloGroupId?: string; // per-idol Zalo group ID from Port 8080 (if mapped)
  zaloGroupName?: string;
}

export interface DailyRealtimeCreatorLedger {
  maxTodayMinutes: number;
  maxTodayDiamonds: number;
  /** Snapshot of today_live_minutes & diamonds_today right before 07:00 VN (TikTok UTC rollover) to avoid double-counting late-night sessions! */
  preUtcCutoffMinutes?: number;
  preUtcCutoffDiamonds?: number;
  completedValidDay: boolean;
  updatedAtIso: string;
}

export interface RealtimeReconciliationMeta {
  backstageCutoffUtcDate: string | null; // YYYY-MM-DD UTC
  backstageCutoffLabel: string;
  nowUtcDate: string; // YYYY-MM-DD UTC
  lagDays: number; // 0 = synced today UTC, 1 = normal yesterday close, >=2 = Backstage delayed extra days!
  reconciledDaysAdded: string[]; // e.g. ["2026-12-14", "2026-12-15"]
  usedMonthCrossCheck: boolean;
  summaryLine: string;
}

export interface IdolRealtimeFeedSnapshot {
  fetchedAtIso: string;
  fetchedAtVn: string;
  fetchedAtTs: number; // ms
  sourceUrl: string;
  totalFromSource: number;
  records: IdolRealtimeRecord[];
}

export interface IdolWebRealtimeConfig {
  enabled: boolean;
  baseUrl: string;
  username: string;
  pin?: string; // stored ONLY on server disk (never echoed in plaintext over HTTP)
  companyId: string;
  pollIntervalSeconds: number;
  alertShortLiveDrop: boolean;
  shortLiveMinMinutes: number;
  shortLiveGraceSeconds: number;
  alertNearTierInLive: boolean;
  nearTierGapDiamonds: number;
  primeTimeCheckEnabled: boolean;
  primeTimeCheckTime: string;
  quietHoursStart: string;
  quietHoursEnd: string;
}

export interface IdolWebRealtimeAuthMeta {
  hasCredentials: boolean;
  username: string;
  pinHint: string;
  connected: boolean;
  userDisplayName: string;
}

export interface RealtimeAlertLog {
  id: string;
  sentAtVn: string;
  kind: 'short_live_drop' | 'near_tier_live' | 'prime_time_check';
  creatorId?: string;
  summary: string;
  ok: boolean;
  statusMessage: string;
}

export interface IdolWebRealtimeState {
  lastStatus: 'never' | 'ok' | 'auth_required' | 'error';
  lastMessage: string;
  lastFetchAtVn: string | null;
  lastFetchTs: number;
  matchedCreatorsCount: number;
  liveNowCount: number;
  doneTodayCount: number;
  shortLiveRiskCount: number;
  alertDate: string | null;
  alertedShortLiveIds: string[];
  alertedNearTierKeys: string[];
  lastPrimeTimeCheckDate: string | null;
  /** Rolling 4-day VN calendar ledger (YYYY-MM-DD -> creatorId -> daily max minutes/diamonds & pre-07:00 overlap) */
  dailyLedger?: Record<string, Record<string, DailyRealtimeCreatorLedger>>;
  alertHistory: RealtimeAlertLog[];
}

export interface ManagementCoachConfig {
  // Feature 1: Early Absent & Drop-Risk Alerts -> Management Group
  alertPillarAbsentEnabled: boolean; // default true
  pillarAbsentDaysThreshold: number; // default 2 days
  // Feature 2 & 4: Keep-vs-Bounce Strategy & Final-7-Days Card 3 Sprint Countdown -> Management Group
  includeKeepVsBounceInMorning: boolean; // default true (Days 22–31)
  sprintCountdownEnabled: boolean; // default true (Days 25–31)
  sprintCountdownTimes: string[]; // default ["21:00", "23:00"]
  sprintStartDayFromEnd: number; // default 7 (last 7 days of month)
  // Feature 3: Direct Per-Idol Private Zalo Group Coaching (Safety-first: OFF by default!)
  directIdolCoachingEnabled: boolean; // default false until user verifies group mappings & enables
  enabledIdolIds: string[]; // explicit opt-in creator IDs (lowercase)
  idolGroupOverrides: Record<string, { groupId: string; groupName: string }>; // optional manual private group override
  personalShortLiveRescue: boolean; // default true
  personalDailyGoalReminder: boolean; // default true
  personalReminderTime: string; // default "19:30"
  personalMilestoneCongrats: boolean; // default true
  // Revenue Accelerator Features A/B/D (Dec 18 upgrade)
  /** Feature A: Alert management when an Idol is LIVE >= N mins with low KC or low viewers */
  liveStruggleAlertEnabled: boolean; // default true
  liveStruggleMinMinutes: number; // default 45
  liveStruggleMaxKc: number; // default 100
  liveStruggleMinViewers: number; // default 5
  /** Feature B: Prime-Time Empty Stage & Smart PK Pairing alerts -> Management Group */
  primeStageAlertEnabled: boolean; // default true
  primeStageTimes: string[]; // default ["20:30", "21:30"]
  /** Feature D: Daily/Weekly USD-Free KC Leaderboard -> Optional Idol Community Group (OFF by default!) */
  leaderboardEnabled: boolean; // default false until user sets target community group
  leaderboardGroupId: string; // default ""
  leaderboardGroupName: string; // default ""
  leaderboardTime: string; // default "23:30"
  // Ecosystem Sync v4 (Dec 26)
  /** Alert management when earning idol contract has <= 60/30/14 days left (from Port 8080) */
  contractRenewalAlertEnabled?: boolean; // default true
  /** Forward newly detected Backstage violations to opted-in idol's verified private 1-1 Zalo group (USD-free) */
  forwardViolationToIdolEnabled?: boolean; // default true (only active when directIdolCoachingEnabled = true!)
}

export interface CoachDeliveryLog {
  id: string;
  sentAtVn: string;
  kind:
    | 'pillar_absent'
    | 'sprint_countdown'
    | 'personal_short_live'
    | 'personal_daily_goal'
    | 'personal_milestone_win'
    | 'live_struggle'
    | 'prime_stage_pk'
    | 'daily_leaderboard'
    | 'contract_renewal'
    | 'personal_violation_alert';
  creatorId?: string;
  targetGroupId: string;
  targetGroupName: string;
  summary: string;
  ok: boolean;
  statusMessage: string;
}

export interface ManagementCoachState {
  initializedMilestones: boolean;
  lastRunDate: string | null; // YYYY-MM-DD VN
  /** creatorId -> YYYY-MM-DD last alerted absent (cooldown 2 days) */
  lastAbsentAlertDate: Record<string, string>;
  /** completed sprint slots today e.g. ["21:00"] */
  completedSprintSlotsToday: string[];
  /** daily dedup for personal idol messages */
  personalShortLiveSentToday: string[];
  personalDailyGoalSentToday: string[];
  personalMilestoneSentKeys: string[]; // e.g. "2026-12_ubb3008_act2"
  /** baseline tracker for milestone celebration (prevents spamming old achievements!) */
  knownCreatorMilestones: Record<string, { month: string; tier: number; activityLevel: number }>;
  /** daily dedup for Revenue Accelerator Feature A / B / D */
  liveStruggleSentToday: string[];
  completedPrimeStageSlotsToday: string[];
  lastLeaderboardSentDate: string | null;
  /** Ecosystem Sync v4: dedup keys e.g. "emvixinh99_30d" so contract alerts never spam */
  contractAlertedKeys?: string[];
  history: CoachDeliveryLog[];
}

export interface EcosystemSyncAudit {
  port8080Available: boolean;
  port8080FetchedAtVn: string | null;
  backstageTotal: number;
  port8080Total: number;
  matchedCount: number;
  missingIn8080Active: Array<{
    creatorId: string;
    diamonds: number;
    validLiveDays: number;
    liveHours: number;
    prevMonthDiamonds: number;
  }>;
  missingPrivateZaloGroup: Array<{
    creatorId: string;
    diamonds: number;
    agent: string;
  }>;
  onlyIn8080Count: number;
  contractAlerts: Array<{
    creatorId: string;
    diamonds: number;
    contractEnd: string;
    contractDaysLeft: number;
    urgency: 'critical_14d' | 'warning_30d' | 'upcoming_60d';
    agent: string;
  }>;
  agentScorecards: Array<{
    agentName: string;
    idolCount: number;
    activeIdols: number;
    totalDiamonds: number;
    avgKcPerHour: number;
    liveNowCount: number;
    done60mTodayCount: number;
    slumpingCount: number;
  }>;
  starBreakthroughWatch: Array<{
    creatorId: string;
    diamonds: number;
    kind: 'maintain' | 'breakthrough';
    starDays: number;
    activeInteractionDays: number;
    consistentPresenceDays: number;
    longSessionRatePct: number | null;
    potentialExtraRatePct: number;
    potentialExtraUsd: number;
  }>;
}

export type IdolXRayCategory =
  | 'pillar_slump'
  | 'pk_goldmine'
  | 'low_efficiency'
  | 'churned_from_prev'
  | 'star_performer'
  | 'inactive_zero';

export interface IdolXRayRecord {
  creatorId: string;
  category: IdolXRayCategory;
  categoryLabel: string;
  diamonds: number;
  battleDiamonds: number;
  pkSharePct: number;
  liveHours: number;
  validLiveDays: number;
  kcPerHour: number;
  prevMonthTier: number;
  currentTier: number;
  prevMonthDiamonds: number;
  tierRatePct: number;
  nextRetroJumpLabel: string | null;
  nextRetroJumpGapKc: number | null;
  nextRetroJumpUsd: number | null;
  actionAdvice: string;
  isLiveNow: boolean;
  viewersNow: number;
  todayMinutes: number;
  todayDiamonds: number;
}

export interface PkPairingSuggestion {
  type: 'cross_pull' | 'peer_pk' | 'rookie_2v2';
  typeLabel: string;
  idols: string[];
  onlineCount: number;
  reason: string;
  suggestedSlot: string;
}

export interface LiveStruggleItem {
  creatorId: string;
  liveDurationMinutes: number;
  todayLiveMinutes: number;
  diamondsToday: number;
  viewers: number;
  reason: 'low_kc' | 'low_viewers' | 'both';
  kcPerHourHistorical: number;
  pkSharePct: number;
}

export interface AgencyXRayReport {
  month: string;
  totalCreators: number;
  activeCreators: number;
  zeroKcCreators: number;
  agencyPkSharePct: number;
  earlyDailyAvgKc: number | null;
  recentDailyAvgKc: number | null;
  paceChangePct: number | null;
  counts: {
    pillar_slump: number;
    pk_goldmine: number;
    low_efficiency: number;
    churned_from_prev: number;
    star_performer: number;
    inactive_zero: number;
  };
  records: IdolXRayRecord[];
  pkPairings: PkPairingSuggestion[];
  liveStrugglesNow: LiveStruggleItem[];
}

export interface KeepVsBounceRecommendation {
  creatorId: string;
  prevMonthTier: number;
  currentTier: number;
  currentDiamonds: number;
  targetDiamonds: number;
  gapDiamonds: number;
  dailyNeededDiamonds: number;
  directCard1GainUsd: number;
  dominoCard3GainUsd: number;
  totalRescueValueUsd: number;
  nextMonthBounceExtraUsd: number;
  roiPer1kDiamonds: number;
  verdict: 'PULL_HARD' | 'SELECTIVE' | 'BOUNCE_NEXT_MONTH';
  verdictLabel: string;
  rationale: string;
}

export interface MappedIdolPrivateGroup {
  creatorId: string;
  displayId: string;
  groupId: string;
  groupName: string;
  source: 'override' | 'idol_web' | 'none';
  isSafePrivateGroup: boolean;
  unsafeReason?: string;
  optedIn: boolean;
  goalSummary: string;
  sampleMessage: string;
}





