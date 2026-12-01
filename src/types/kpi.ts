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
  scheduleTime: string; // HH:MM in Asia/Ho_Chi_Minh (default "08:00")
  timezone: string; // "Asia/Ho_Chi_Minh"
  zaloGatewayUrl: string; // Default "http://127.0.0.1:5055"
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
  dashboardUrl: string;
}

export interface ZaloDeliveryLog {
  id: string;
  sentAt: string; // ISO string
  sentAtVn: string; // DD/MM/YYYY HH:mm:ss
  trigger: 'auto_schedule' | 'manual_test';
  reportType: 'daily' | 'monthly_wrap';
  targetGroupId: string;
  targetGroupName: string;
  companyId: string;
  ok: boolean;
  statusMessage: string;
  messagePreview: string;
}

export interface ZaloReportState {
  lastAutoSentDate: string | null; // YYYY-MM-DD in Asia/Ho_Chi_Minh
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



