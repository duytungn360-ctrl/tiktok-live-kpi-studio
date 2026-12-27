import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getInitialDatasets } from '../src/data/seedData';
import {
  applyBackstageSnapshotToDatasets,
  ensureCurrentMonthDataset,
  getDefaultBackstageConfig,
} from '../src/engine/backstageSync';
import {
  DEFAULT_CONTACT_ZALO_PHONE,
  DEFAULT_OUTREACH_MESSAGE,
  buildDailyRecruiterWrapMessage,
  buildNewIdolOnboardingAlertMessage,
  buildNewIdolOnboardingTracker,
  buildRecruiterZaloMessage,
  buildReferralAnnouncementMessage,
  diffRelationOutcomes,
  diffUnreadImReplies,
  getDefaultRecruiterConfig,
  getInitialRecruiterState,
} from '../src/engine/recruiterEngine';
import {
  buildFinalSprintCountdownMessage,
  buildTierKeepVsBounceAnalysis,
  detectPillarAbsentAlerts,
  evaluateDirectIdolCoaching,
  getDefaultManagementCoachConfig,
  getInitialManagementCoachState,
  resolveMappedIdolPrivateGroups,
} from '../src/engine/managementCoach';
import {
  buildAgencyXRayReport,
  buildDailyKcLeaderboardMessage,
  buildPrimeTimeStageAndPkMessage,
  detectLiveStruggleAlerts,
} from '../src/engine/revenueAccelerator';
import {
  buildEcosystemSyncAudit,
  buildPersonalViolationForwardMessages,
  detectContractRenewalAlerts,
} from '../src/engine/ecosystemSync';
import {
  buildPrimeTimeRealtimeCheckMessage,
  evaluateRealtimeEventAlerts,
  getDefaultIdolWebRealtimeConfig,
  getInitialIdolWebRealtimeState,
  indexRealtimeRecords,
  normalizeIdolHandle,
  reconcileDatasetWithRealtime,
  updateDailyRealtimeLedger,
} from '../src/engine/realtimeOverlay';
import {
  buildZaloGatewayAuthHeaders,
  buildZaloReportMessage,
  getDefaultZaloConfig,
  getVnTimeParts,
  maskSecretToken,
  splitMessageForZalo,
} from '../src/engine/reportBuilder';
import {
  diffAndBuildWatchdogAlerts,
  getDefaultWatchdogConfig,
  getInitialWatchdogState,
  isWithinQuietHours,
} from '../src/engine/watchdogEngine';
import type {
  AutoRecruiterConfig,
  AutoRecruiterState,
  BackstageSyncConfig,
  BackstageSyncLog,
  BackstageSyncPayload,
  BackstageSyncState,
  BackstageWatchdogConfig,
  BackstageWatchdogState,
  IdolRealtimeFeedSnapshot,
  IdolWebRealtimeAuthMeta,
  IdolWebRealtimeConfig,
  IdolWebRealtimeState,
  ManagementCoachConfig,
  ManagementCoachState,
  MonthDataset,
  RecruiterRunLog,
  ZaloDeliveryLog,
  ZaloGatewayAuthMeta,
  ZaloGatewayHealth,
  ZaloGroupInfo,
  ZaloReportConfig,
  ZaloReportState,
} from '../src/types/kpi';
import {
  hasSavedChromeProfile,
  openBackstageLoginSession,
  runBackstageAutoSync,
  runBackstageWatchdogScan,
} from './backstageSyncWorker';
import {
  fetchIdolWebRealtimeSnapshot,
  getCachedIdolWebSnapshot,
  getIdolWebConnectionInfo,
  resetIdolWebSessionCache,
} from './idolWebClient';
import { runAutoRecruiterWorker, scanBackstageImUnreadReplies } from './recruiterWorker';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(process.env.KPI_DATA_DIR || path.join(ROOT_DIR, 'data'));
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

const PORT = Number(process.env.PORT || 5178);
const HOST = process.env.HOST || '0.0.0.0';
const DEFAULT_ZALO_GW = process.env.ZALO_GATEWAY_URL || 'http://127.0.0.1:5055';
const DEFAULT_ZALO_GW_TOKEN = (
  process.env.ZALO_GATEWAY_TOKEN ||
  process.env.INTERNAL_API_TOKEN ||
  ''
).trim();
const DEFAULT_ZALO_GW_AUTH_HEADER = (
  process.env.ZALO_GATEWAY_AUTH_HEADER || 'X-Internal-Token'
).trim();

const DATASETS_FILE = path.join(DATA_DIR, 'datasets.json');
const ZALO_CONFIG_FILE = path.join(DATA_DIR, 'zalo_report_config.json');
const ZALO_STATE_FILE = path.join(DATA_DIR, 'zalo_report_state.json');
const BS_CONFIG_FILE = path.join(DATA_DIR, 'backstage_sync_config.json');
const BS_STATE_FILE = path.join(DATA_DIR, 'backstage_sync_state.json');
const WD_CONFIG_FILE = path.join(DATA_DIR, 'watchdog_config.json');
const WD_STATE_FILE = path.join(DATA_DIR, 'watchdog_state.json');
const REC_CONFIG_FILE = path.join(DATA_DIR, 'recruiter_config.json');
const REC_STATE_FILE = path.join(DATA_DIR, 'recruiter_state.json');
const RT_CONFIG_FILE = path.join(DATA_DIR, 'idol_web_realtime_config.json');
const RT_STATE_FILE = path.join(DATA_DIR, 'idol_web_realtime_state.json');
const COACH_CONFIG_FILE = path.join(DATA_DIR, 'management_coach_config.json');
const COACH_STATE_FILE = path.join(DATA_DIR, 'management_coach_state.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

function atomicWriteJson(filePath: string, data: unknown) {
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function loadDatasets(): MonthDataset[] {
  try {
    if (fs.existsSync(DATASETS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATASETS_FILE, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].month) {
        // 1. Safely tag legacy v1.0 synthetic seed backfill logs (no notes, <= 2026-11-28) as estimated
        const migrated = (parsed as MonthDataset[]).map((ds) => ({
          ...ds,
          dailyLogs: Array.isArray(ds.dailyLogs)
            ? ds.dailyLogs.map((l) =>
                l.isEstimated === undefined && !l.notes && l.date <= '2026-11-28'
                  ? { ...l, isEstimated: true }
                  : l
              )
            : [],
        }));
        // 2. Automatically create the new VN calendar month on Mùng 1 & sync starting tiers from finalized prev month!
        const ensured = ensureCurrentMonthDataset(migrated);
        if (ensured.changed) {
          atomicWriteJson(DATASETS_FILE, ensured.datasets);
          if (ensured.createdMonth) {
            console.log(
              `[KPI STUDIO] 🗓️ Đã tự động tạo tháng mới ${ensured.createdMonth} từ kết quả chốt tháng trước!`
            );
          }
        }
        return ensured.datasets;
      }
    }
  } catch (err) {
    console.warn('[KPI STUDIO] Failed reading datasets.json, falling back to seed:', err);
  }
  const seed = ensureCurrentMonthDataset(getInitialDatasets()).datasets;
  atomicWriteJson(DATASETS_FILE, seed);
  return seed;
}

function saveDatasets(datasets: MonthDataset[]) {
  atomicWriteJson(DATASETS_FILE, datasets);
}

function loadZaloConfig(): ZaloReportConfig {
  const defaults: ZaloReportConfig = {
    ...getDefaultZaloConfig(),
    zaloGatewayUrl: DEFAULT_ZALO_GW,
  };
  try {
    if (fs.existsSync(ZALO_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ZALO_CONFIG_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        const merged: ZaloReportConfig = { ...defaults, ...parsed };
        // Auto-migrate legacy default (enabled: false) -> enabled: true unless explicitly turned off by user
        if (!merged.enabled && parsed.explicitlyDisabled !== true) {
          merged.enabled = true;
          atomicWriteJson(ZALO_CONFIG_FILE, merged);
        }
        return merged;
      }
    }
  } catch (err) {
    console.warn('[KPI STUDIO] Failed reading zalo_report_config.json:', err);
  }
  atomicWriteJson(ZALO_CONFIG_FILE, defaults);
  return defaults;
}

function saveZaloConfig(cfg: ZaloReportConfig) {
  atomicWriteJson(ZALO_CONFIG_FILE, cfg);
}

function loadZaloState(): ZaloReportState {
  const empty: ZaloReportState = {
    lastAutoSentDate: null,
    lastEveningReminderDate: null,
    lastAttemptDate: null,
    failedAttemptsToday: 0,
    history: [],
  };
  try {
    if (fs.existsSync(ZALO_STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ZALO_STATE_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return {
          ...empty,
          ...parsed,
          lastEveningReminderDate: parsed.lastEveningReminderDate ?? null,
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
      }
    }
  } catch {
    // ignore
  }
  return empty;
}

function saveZaloState(state: ZaloReportState) {
  state.history = state.history.slice(0, 50);
  atomicWriteJson(ZALO_STATE_FILE, state);
}

function loadBackstageConfig(): BackstageSyncConfig {
  const defaults = getDefaultBackstageConfig();
  try {
    if (fs.existsSync(BS_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BS_CONFIG_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        const merged: BackstageSyncConfig = { ...defaults, ...parsed };
        if (!merged.autoSyncEnabled && parsed.explicitlyDisabled !== true) {
          merged.autoSyncEnabled = true;
          atomicWriteJson(BS_CONFIG_FILE, merged);
        }
        return merged;
      }
    }
  } catch {
    // ignore
  }
  atomicWriteJson(BS_CONFIG_FILE, defaults);
  return defaults;
}

function saveBackstageConfig(cfg: BackstageSyncConfig) {
  atomicWriteJson(BS_CONFIG_FILE, cfg);
}

let backstageSyncInProgress = false;

function loadBackstageState(): BackstageSyncState {
  const cfg = loadBackstageConfig();
  const empty: BackstageSyncState = {
    lastAutoSyncDate: null,
    lastSuccessAtVn: null,
    lastStatus: 'never',
    lastMessage: 'Chưa đồng bộ tự động lần nào.',
    profileExists: hasSavedChromeProfile(ROOT_DIR, cfg),
    isRunning: backstageSyncInProgress,
    history: [],
  };
  try {
    if (fs.existsSync(BS_STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BS_STATE_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return {
          ...empty,
          ...parsed,
          profileExists: hasSavedChromeProfile(ROOT_DIR, cfg),
          isRunning: backstageSyncInProgress,
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
      }
    }
  } catch {
    // ignore
  }
  return empty;
}

function saveBackstageState(state: BackstageSyncState) {
  state.history = state.history.slice(0, 30);
  atomicWriteJson(BS_STATE_FILE, state);
}

function loadWatchdogConfig(): BackstageWatchdogConfig {
  const defaults = getDefaultWatchdogConfig();
  try {
    if (fs.existsSync(WD_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(WD_CONFIG_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        const merged: BackstageWatchdogConfig = { ...defaults, ...parsed };
        if (!merged.enabled && parsed.explicitlyDisabled !== true) {
          merged.enabled = true;
          atomicWriteJson(WD_CONFIG_FILE, merged);
        }
        return merged;
      }
    }
  } catch {
    // ignore
  }
  atomicWriteJson(WD_CONFIG_FILE, defaults);
  return defaults;
}

function saveWatchdogConfig(cfg: BackstageWatchdogConfig) {
  atomicWriteJson(WD_CONFIG_FILE, cfg);
}

function loadWatchdogState(): BackstageWatchdogState {
  const empty = getInitialWatchdogState();
  try {
    if (fs.existsSync(WD_STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(WD_STATE_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return {
          ...empty,
          ...parsed,
          unreadByCategory: { ...empty.unreadByCategory, ...(parsed.unreadByCategory || {}) },
          seenNoticeIds: Array.isArray(parsed.seenNoticeIds) ? parsed.seenNoticeIds : [],
          seenViolationStates:
            parsed.seenViolationStates && typeof parsed.seenViolationStates === 'object'
              ? parsed.seenViolationStates
              : {},
          deadlineWarnedIds: Array.isArray(parsed.deadlineWarnedIds) ? parsed.deadlineWarnedIds : [],
          latestNotices: Array.isArray(parsed.latestNotices) ? parsed.latestNotices : [],
          latestViolations: Array.isArray(parsed.latestViolations) ? parsed.latestViolations : [],
          alertHistory: Array.isArray(parsed.alertHistory) ? parsed.alertHistory : [],
        };
      }
    }
  } catch {
    // ignore
  }
  return empty;
}

function saveWatchdogState(state: BackstageWatchdogState) {
  state.alertHistory = state.alertHistory.slice(0, 40);
  atomicWriteJson(WD_STATE_FILE, state);
}

function loadRecruiterConfig(): AutoRecruiterConfig {
  const defaults = getDefaultRecruiterConfig();
  try {
    if (fs.existsSync(REC_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(REC_CONFIG_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        const merged: AutoRecruiterConfig = {
          ...defaults,
          ...parsed,
          scheduleTimes:
            Array.isArray(parsed.scheduleTimes) && parsed.scheduleTimes.length > 0
              ? parsed.scheduleTimes
              : defaults.scheduleTimes,
        };
        // One-time safe upgrade from old 3-slot / 20-cap config -> 5 calm slots / 5 per run / 30 per day
        if (!parsed.throughputUpgradedV2) {
          merged.maxInvitesPerDay = Math.max(30, merged.maxInvitesPerDay || 30);
          merged.maxOutreachPerDay = Math.max(30, merged.maxOutreachPerDay || 30);
          merged.maxInvitesPerRun = Math.max(5, Math.min(10, merged.maxInvitesPerRun || 5));
          merged.maxOutreachPerRun = Math.max(5, Math.min(10, merged.maxOutreachPerRun || 5));
          if (merged.scheduleTimes.length <= 3) {
            merged.scheduleTimes = defaults.scheduleTimes;
          }
          merged.throughputUpgradedV2 = true;
          atomicWriteJson(REC_CONFIG_FILE, merged);
        }
        // One-time safe v3 upgrade: Precision Live Filter + Concise pitch with Zalo 0965 973 222 + IM Reply Watchdog
        if (!parsed.recruiterV3Upgraded) {
          merged.requireLiveActivity = true;
          merged.minFollowers = Math.max(500, Number(merged.minFollowers || 0));
          merged.contactZaloPhone = merged.contactZaloPhone || DEFAULT_CONTACT_ZALO_PHONE;
          merged.includeZaloInIm = true;
          merged.imReplyWatchdogEnabled = true;
          merged.imReplyScanIntervalMinutes = 60;
          merged.newIdolOnboardingAlertEnabled = true;
          merged.scheduleTimes = ['10:00', '14:30', '19:30'];
          if (
            !merged.outreachMessageTemplate ||
            merged.outreachMessageTemplate.startsWith('Chào bạn! Mình là đại diện Công ty SA MEDIA ENTERTAINMENT')
          ) {
            merged.outreachMessageTemplate = DEFAULT_OUTREACH_MESSAGE;
          }
          merged.recruiterV3Upgraded = true;
          atomicWriteJson(REC_CONFIG_FILE, merged);
        }
        return merged;
      }
    }
  } catch {
    // ignore
  }
  const initCfg = { ...defaults, throughputUpgradedV2: true, recruiterV3Upgraded: true };
  atomicWriteJson(REC_CONFIG_FILE, initCfg);
  return initCfg;
}

function saveRecruiterConfig(cfg: AutoRecruiterConfig) {
  atomicWriteJson(REC_CONFIG_FILE, cfg);
}

function loadRecruiterState(): AutoRecruiterState {
  const empty = getInitialRecruiterState();
  try {
    if (fs.existsSync(REC_STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(REC_STATE_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        const vnToday = getVnTimeParts().dateStr;
        const isNewDay = parsed.lastRunDate && parsed.lastRunDate !== vnToday;
        return {
          ...empty,
          ...parsed,
          sentTodayCount: isNewDay ? 0 : Number(parsed.sentTodayCount || 0),
          outreachedTodayCount: isNewDay ? 0 : Number(parsed.outreachedTodayCount || 0),
          todayInvitedUsernames: isNewDay
            ? []
            : Array.isArray(parsed.todayInvitedUsernames)
            ? parsed.todayInvitedUsernames
            : [],
          todayOutreachedUsernames: isNewDay
            ? []
            : Array.isArray(parsed.todayOutreachedUsernames)
            ? parsed.todayOutreachedUsernames
            : [],
          todayAcceptedUsernames: isNewDay
            ? []
            : Array.isArray(parsed.todayAcceptedUsernames)
            ? parsed.todayAcceptedUsernames
            : [],
          todayTrialStuckUsernames: isNewDay
            ? []
            : Array.isArray(parsed.todayTrialStuckUsernames)
            ? parsed.todayTrialStuckUsernames
            : [],
          lastDailyWrapDate: parsed.lastDailyWrapDate ?? null,
          completedSlotsToday: isNewDay
            ? []
            : Array.isArray(parsed.completedSlotsToday)
            ? parsed.completedSlotsToday
            : [],
          processedUsernames:
            parsed.processedUsernames && typeof parsed.processedUsernames === 'object'
              ? parsed.processedUsernames
              : {},
          premiumCandidates: Array.isArray(parsed.premiumCandidates) ? parsed.premiumCandidates : [],
          seenAcceptedUsernames: Array.isArray(parsed.seenAcceptedUsernames)
            ? parsed.seenAcceptedUsernames
            : [],
          seenTrialStuckUsernames: Array.isArray(parsed.seenTrialStuckUsernames)
            ? parsed.seenTrialStuckUsernames
            : [],
          latestPreviewCandidates: Array.isArray(parsed.latestPreviewCandidates)
            ? parsed.latestPreviewCandidates
            : [],
          lastImReplyScanAtVn: parsed.lastImReplyScanAtVn ?? null,
          lastImReplyScanTs: Number(parsed.lastImReplyScanTs || 0),
          seenImReplyKeys: Array.isArray(parsed.seenImReplyKeys)
            ? parsed.seenImReplyKeys.slice(-400)
            : [],
          recentImReplies: Array.isArray(parsed.recentImReplies)
            ? parsed.recentImReplies.slice(0, 25)
            : [],
          onboardingAlertedIds: Array.isArray(parsed.onboardingAlertedIds)
            ? parsed.onboardingAlertedIds.slice(-200)
            : [],
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
      }
    }
  } catch {
    // ignore
  }
  return empty;
}

function saveRecruiterState(state: AutoRecruiterState) {
  state.history = state.history.slice(0, 30);
  state.premiumCandidates = state.premiumCandidates.slice(0, 50);
  atomicWriteJson(REC_STATE_FILE, state);
}

function loadRealtimeConfig(): IdolWebRealtimeConfig {
  const defaults = getDefaultIdolWebRealtimeConfig();
  try {
    if (fs.existsSync(RT_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(RT_CONFIG_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return { ...defaults, ...parsed };
      }
    }
  } catch {
    // ignore
  }
  return defaults;
}

function saveRealtimeConfig(cfg: IdolWebRealtimeConfig) {
  atomicWriteJson(RT_CONFIG_FILE, cfg);
}

function loadRealtimeState(): IdolWebRealtimeState {
  const empty = getInitialIdolWebRealtimeState();
  try {
    if (fs.existsSync(RT_STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(RT_STATE_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        const vnToday = getVnTimeParts().dateStr;
        const isNewDay = parsed.alertDate && parsed.alertDate !== vnToday;
        return {
          ...empty,
          ...parsed,
          alertDate: isNewDay ? vnToday : parsed.alertDate ?? vnToday,
          alertedShortLiveIds: isNewDay
            ? []
            : Array.isArray(parsed.alertedShortLiveIds)
            ? parsed.alertedShortLiveIds
            : [],
          // Production Bug Fix #2: Retain month-scoped near-tier keys across midnight VN!
          alertedNearTierKeys: Array.isArray(parsed.alertedNearTierKeys)
            ? parsed.alertedNearTierKeys.slice(-200)
            : [],
          dailyLedger:
            parsed.dailyLedger && typeof parsed.dailyLedger === 'object'
              ? parsed.dailyLedger
              : {},
          alertHistory: Array.isArray(parsed.alertHistory) ? parsed.alertHistory : [],
        };
      }
    }
  } catch {
    // ignore
  }
  return empty;
}

function saveRealtimeState(state: IdolWebRealtimeState) {
  state.alertHistory = state.alertHistory.slice(0, 50);
  atomicWriteJson(RT_STATE_FILE, state);
}

function loadCoachConfig(): ManagementCoachConfig {
  const defaults = getDefaultManagementCoachConfig();
  try {
    if (fs.existsSync(COACH_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(COACH_CONFIG_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return {
          ...defaults,
          ...parsed,
          sprintCountdownTimes:
            Array.isArray(parsed.sprintCountdownTimes) && parsed.sprintCountdownTimes.length > 0
              ? parsed.sprintCountdownTimes
              : defaults.sprintCountdownTimes,
          primeStageTimes:
            Array.isArray(parsed.primeStageTimes) && parsed.primeStageTimes.length > 0
              ? parsed.primeStageTimes
              : defaults.primeStageTimes,
          enabledIdolIds: Array.isArray(parsed.enabledIdolIds) ? parsed.enabledIdolIds : [],
          idolGroupOverrides:
            parsed.idolGroupOverrides && typeof parsed.idolGroupOverrides === 'object'
              ? parsed.idolGroupOverrides
              : {},
        };
      }
    }
  } catch {
    // ignore
  }
  return defaults;
}

function saveCoachConfig(cfg: ManagementCoachConfig) {
  atomicWriteJson(COACH_CONFIG_FILE, cfg);
}

function loadCoachState(): ManagementCoachState {
  const empty = getInitialManagementCoachState();
  try {
    if (fs.existsSync(COACH_STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(COACH_STATE_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        const vnToday = getVnTimeParts().dateStr;
        const isNewDay = parsed.lastRunDate && parsed.lastRunDate !== vnToday;
        return {
          ...empty,
          ...parsed,
          lastRunDate: isNewDay ? vnToday : parsed.lastRunDate ?? vnToday,
          lastAbsentAlertDate:
            parsed.lastAbsentAlertDate && typeof parsed.lastAbsentAlertDate === 'object'
              ? parsed.lastAbsentAlertDate
              : {},
          completedSprintSlotsToday: isNewDay
            ? []
            : Array.isArray(parsed.completedSprintSlotsToday)
            ? parsed.completedSprintSlotsToday
            : [],
          personalShortLiveSentToday: isNewDay
            ? []
            : Array.isArray(parsed.personalShortLiveSentToday)
            ? parsed.personalShortLiveSentToday
            : [],
          personalDailyGoalSentToday: isNewDay
            ? []
            : Array.isArray(parsed.personalDailyGoalSentToday)
            ? parsed.personalDailyGoalSentToday
            : [],
          personalMilestoneSentKeys: Array.isArray(parsed.personalMilestoneSentKeys)
            ? parsed.personalMilestoneSentKeys.slice(-300)
            : [],
          knownCreatorMilestones:
            parsed.knownCreatorMilestones && typeof parsed.knownCreatorMilestones === 'object'
              ? parsed.knownCreatorMilestones
              : {},
          liveStruggleSentToday: isNewDay
            ? []
            : Array.isArray(parsed.liveStruggleSentToday)
            ? parsed.liveStruggleSentToday
            : [],
          completedPrimeStageSlotsToday: isNewDay
            ? []
            : Array.isArray(parsed.completedPrimeStageSlotsToday)
            ? parsed.completedPrimeStageSlotsToday
            : [],
          lastLeaderboardSentDate:
            typeof parsed.lastLeaderboardSentDate === 'string'
              ? parsed.lastLeaderboardSentDate
              : null,
          contractAlertedKeys: Array.isArray(parsed.contractAlertedKeys)
            ? parsed.contractAlertedKeys.slice(-300)
            : [],
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
      }
    }
  } catch {
    // ignore
  }
  return empty;
}

function saveCoachState(state: ManagementCoachState) {
  state.history = state.history.slice(0, 60);
  atomicWriteJson(COACH_STATE_FILE, state);
}

function sanitizeRealtimeConfigForClient(cfg: IdolWebRealtimeConfig): {
  config: IdolWebRealtimeConfig;
  authMeta: IdolWebRealtimeAuthMeta;
} {
  const conn = getIdolWebConnectionInfo();
  const hasCreds = Boolean(String(cfg.username || '').trim() && String(cfg.pin || '').trim());
  return {
    config: {
      ...cfg,
      pin: '',
    },
    authMeta: {
      hasCredentials: hasCreds,
      username: String(cfg.username || '').trim(),
      pinHint: maskSecretToken(cfg.pin),
      connected: conn.connected,
      userDisplayName: conn.userDisplayName,
    },
  };
}

function selectCurrentDatasetForRealtime(datasets: MonthDataset[]): MonthDataset {
  const vnNow = getVnTimeParts();
  const sorted = [...datasets].sort((a, b) => a.month.localeCompare(b.month));
  const exact = sorted.find((d) => d.month === vnNow.monthKey);
  return exact ?? sorted[sorted.length - 1];
}

function buildRealtimeUiSummary(
  dataset: MonthDataset,
  snapshot: IdolRealtimeFeedSnapshot | null,
  dailyLedger?: IdolWebRealtimeState['dailyLedger']
) {
  const indexed = indexRealtimeRecords(snapshot, 60 * 60_000);
  const reconciled = reconcileDatasetWithRealtime(dataset, indexed.byId, {
    dailyLedger,
    fetchedAtVn: snapshot?.fetchedAtVn,
  });
  const ledgerDays = Object.keys(dailyLedger || {}).sort();

  if (!snapshot || snapshot.records.length === 0) {
    return {
      fetchedAtVn: null as string | null,
      reconciliation: reconciled.meta,
      ledgerDays,
      liveNow: [] as Array<{ id: string; nickname: string; mins: number; viewers: number; diamondsToday: number }>,
      shortLiveRisk: [] as Array<{ id: string; mins: number; missingMins: number }>,
      doneToday: [] as Array<{ id: string; mins: number; diamondsToday: number }>,
    };
  }
  const agencySet = new Set(dataset.creators.map((c) => normalizeIdolHandle(c.id)));
  const matched = snapshot.records.filter((r) => agencySet.has(r.creatorId));
  const netMinsOf = (r: (typeof matched)[number]) =>
    reconciled.netTodayById.get(r.creatorId)?.netMinutes ?? r.todayLiveMinutes;

  return {
    fetchedAtVn: snapshot.fetchedAtVn,
    reconciliation: reconciled.meta,
    ledgerDays,
    liveNow: matched
      .filter((r) => r.isLive)
      .sort((a, b) => b.diamondsToday - a.diamondsToday)
      .map((r) => ({
        id: r.displayId,
        nickname: r.nickname,
        mins: r.liveDurationMinutes,
        viewers: r.viewers,
        diamondsToday: r.diamondsToday,
      })),
    shortLiveRisk: matched
      .filter((r) => !r.isLive && netMinsOf(r) >= 15 && netMinsOf(r) < 60)
      .sort((a, b) => netMinsOf(b) - netMinsOf(a))
      .map((r) => ({
        id: r.displayId,
        mins: netMinsOf(r),
        missingMins: 60 - netMinsOf(r),
      })),
    doneToday: matched
      .filter((r) => netMinsOf(r) >= 60)
      .sort((a, b) => netMinsOf(b) - netMinsOf(a))
      .map((r) => ({
        id: r.displayId,
        mins: netMinsOf(r),
        diamondsToday: r.diamondsToday,
      })),
  };
}

function buildWatchdogDailySummary() {
  const wd = loadWatchdogState();
  if (!wd.initialized && wd.healthScore === null && wd.unreadTotal === 0) return undefined;
  const openAppealsCount = wd.latestViolations.filter((v) => {
    const s = (v.appealStatus || '').toLowerCase();
    return s.includes('đang mở') || s.includes('open') || s.includes('chưa khiếu nại');
  }).length;
  return {
    healthScore: wd.healthScore,
    unreadTotal: wd.unreadTotal,
    openAppealsCount,
    unreadCreatorCount: wd.unreadByCategory.creator,
    unreadOperationCount: wd.unreadByCategory.operation,
  };
}

function cleanGatewayUrl(url: string): string {
  return String(url || DEFAULT_ZALO_GW).trim().replace(/\/+$/, '');
}

function resolveEffectiveZaloAuth(
  cfg: ZaloReportConfig,
  override?: { authHeader?: string; token?: string }
): { authHeader: string; token: string; source: 'config' | 'env' | 'none' } {
  const authHeader = String(
    override?.authHeader?.trim() ||
      cfg.zaloGatewayAuthHeader?.trim() ||
      DEFAULT_ZALO_GW_AUTH_HEADER ||
      'X-Internal-Token'
  ).trim();
  const overrideToken = typeof override?.token === 'string' ? override.token.trim() : '';
  if (overrideToken) {
    return { authHeader, token: overrideToken, source: 'config' };
  }
  const cfgToken = typeof cfg.zaloGatewayToken === 'string' ? cfg.zaloGatewayToken.trim() : '';
  if (cfgToken) {
    return { authHeader, token: cfgToken, source: 'config' };
  }
  if (DEFAULT_ZALO_GW_TOKEN) {
    return { authHeader, token: DEFAULT_ZALO_GW_TOKEN, source: 'env' };
  }
  return { authHeader, token: '', source: 'none' };
}

function sanitizeZaloConfigForClient(cfg: ZaloReportConfig): {
  config: ZaloReportConfig;
  authMeta: ZaloGatewayAuthMeta;
} {
  const eff = resolveEffectiveZaloAuth(cfg);
  return {
    config: {
      ...cfg,
      zaloGatewayAuthHeader: eff.authHeader,
      zaloGatewayToken: '',
    },
    authMeta: {
      hasToken: eff.token.length > 0,
      tokenHint: maskSecretToken(eff.token),
      source: eff.source,
      authHeader: eff.authHeader,
    },
  };
}

// Read-only health check against shared zalo-gateway (Port 5055) — NEVER mutates sessions/config!
async function checkZaloGatewayHealth(
  gatewayUrl: string,
  authOverride?: { cfg?: ZaloReportConfig; authHeader?: string; token?: string }
): Promise<ZaloGatewayHealth> {
  const base = cleanGatewayUrl(gatewayUrl);
  const cfg = authOverride?.cfg ?? loadZaloConfig();
  const effAuth = resolveEffectiveZaloAuth(cfg, authOverride);
  const headers = buildZaloGatewayAuthHeaders(effAuth.authHeader, effAuth.token);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const resp = await fetch(`${base}/api/zalo/health`, {
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      let detail = '';
      try {
        const body = (await resp.json()) as { msg?: string; error?: string };
        detail = body.msg || body.error || '';
      } catch {
        // ignore non-json error body
      }
      return {
        reachable: true,
        ok: false,
        has_active_bot: false,
        default_bot_name: '',
        error:
          resp.status === 401
            ? `Zalo Gateway HTTP 401 (${detail || 'Unauthorized internal request'}) — hãy chọn đúng kiểu Header và nhập Mã xác thực nội bộ (Internal Token) bên dưới.`
            : `Zalo Gateway HTTP ${resp.status}${detail ? `: ${detail}` : ''}`,
      };
    }
    const data = (await resp.json()) as Record<string, unknown>;
    return {
      reachable: true,
      ok: Boolean(data.ok),
      has_active_bot: Boolean(data.has_active_bot),
      default_bot_name: String(data.default_bot_name || ''),
      uptime_seconds: typeof data.uptime_seconds === 'number' ? data.uptime_seconds : undefined,
      sessions: Array.isArray(data.sessions) ? (data.sessions as ZaloGatewayHealth['sessions']) : [],
    };
  } catch (err) {
    return {
      reachable: false,
      ok: false,
      has_active_bot: false,
      default_bot_name: '',
      error: `Không kết nối được Zalo Gateway (${base}): ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

async function fetchZaloGroups(
  gatewayUrl: string,
  companyId: string,
  refresh = false,
  cfg?: ZaloReportConfig
): Promise<{ ok: boolean; groups: ZaloGroupInfo[]; msg?: string }> {
  const base = cleanGatewayUrl(gatewayUrl);
  const cid = encodeURIComponent(companyId || 'comp_default');
  const effAuth = resolveEffectiveZaloAuth(cfg ?? loadZaloConfig());
  const headers = buildZaloGatewayAuthHeaders(effAuth.authHeader, effAuth.token);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(
      `${base}/api/zalo/groups/${cid}${refresh ? '?refresh=1' : ''}`,
      { headers, signal: controller.signal }
    );
    clearTimeout(timer);
    let data: { ok?: boolean; groups?: ZaloGroupInfo[]; msg?: string; error?: string } = {};
    try {
      data = (await resp.json()) as typeof data;
    } catch {
      // non-json response
    }
    if (!resp.ok) {
      return {
        ok: false,
        groups: [],
        msg:
          resp.status === 401
            ? `Zalo Gateway từ chối (HTTP 401: ${data.msg || data.error || 'Unauthorized internal request'}). Hãy nhập đúng Header & Internal Token của cổng 5055 rồi Lưu.`
            : `Zalo Gateway báo lỗi HTTP ${resp.status}: ${data.msg || data.error || 'Không lấy được danh sách nhóm'}`,
      };
    }
    return {
      ok: Boolean(data.ok),
      groups: Array.isArray(data.groups) ? data.groups : [],
      msg: data.msg,
    };
  } catch (err) {
    return {
      ok: false,
      groups: [],
      msg: `Không thể lấy danh sách nhóm từ ${base}: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

async function sendRawZaloMessage(
  config: ZaloReportConfig,
  rawText: string,
  targetOverride?: { groupId: string; groupName?: string }
): Promise<{ ok: boolean; statusMessage: string }> {
  const chunks = splitMessageForZalo(rawText, 1800);
  const targetGroupId = String(targetOverride?.groupId || config.targetGroupId || '').trim();
  const targetGroupName = String(
    targetOverride?.groupName || (targetOverride ? targetOverride.groupId : config.targetGroupName) || targetGroupId
  ).trim();
  const companyId = String(config.companyId || 'comp_default').trim();
  const base = cleanGatewayUrl(config.zaloGatewayUrl);
  const effAuth = resolveEffectiveZaloAuth(config);
  const authHeaders = buildZaloGatewayAuthHeaders(effAuth.authHeader, effAuth.token);

  if (!targetGroupId) {
    return {
      ok: false,
      statusMessage: 'Chưa cấu hình Nhóm Zalo nhận báo cáo (strict_group=true chặn gửi nhầm).',
    };
  }
  if (chunks.length === 0) {
    return { ok: false, statusMessage: 'Nội dung tin nhắn trống.' };
  }

  let lastOkStatus = 'Đã gửi Zalo thành công';
  for (let i = 0; i < chunks.length; i++) {
    const chunkText = chunks[i];
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const resp = await fetch(`${base}/api/zalo/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          company_id: companyId,
          group_id: targetGroupId,
          group_name: targetGroupName,
          strict_group: true,
          is_user: false,
          message: chunkText,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      let data: { ok?: boolean; msg?: string; error?: string; resolved_target_id?: string } = {};
      try {
        data = (await resp.json()) as typeof data;
      } catch {
        // non-json response
      }

      if (resp.ok && data.ok) {
        lastOkStatus = `${data.msg || 'Đã gửi Zalo thành công'}${data.resolved_target_id ? ` (Group ID: ${data.resolved_target_id})` : ''}`;
      } else {
        return {
          ok: false,
          statusMessage: `Gateway báo lỗi (HTTP ${resp.status}, đoạn ${i + 1}/${chunks.length}): ${data.msg || data.error || 'Không rõ nguyên nhân'}`,
        };
      }
    } catch (err) {
      return {
        ok: false,
        statusMessage: `Không kết nối được Zalo Gateway (${base}): ${err instanceof Error ? err.message : String(err)}`,
      };
    }
    if (i < chunks.length - 1) {
      await new Promise((r) => setTimeout(r, 900));
    }
  }

  return {
    ok: true,
    statusMessage: chunks.length > 1 ? `${lastOkStatus} (${chunks.length} đoạn an toàn)` : lastOkStatus,
  };
}

async function getFreshRealtimeSnapshotIfEnabled(): Promise<IdolRealtimeFeedSnapshot | null> {
  const rtCfg = loadRealtimeConfig();
  if (!rtCfg.enabled || !rtCfg.username.trim() || !String(rtCfg.pin || '').trim()) {
    return null;
  }
  const cached = getCachedIdolWebSnapshot();
  if (cached && Date.now() - cached.fetchedAtTs <= 2 * 60_000) {
    return cached;
  }
  const res = await executeRealtimePoll('auto', { dispatchAlerts: false });
  return res.snapshot;
}

async function dispatchZaloReport(
  config: ZaloReportConfig,
  trigger: 'auto_schedule' | 'manual_test',
  options?: { forceReportType?: 'daily' | 'monthly_wrap' | 'evening_live'; customMessage?: string }
): Promise<ZaloDeliveryLog> {
  const vnNow = getVnTimeParts();
  const datasets = loadDatasets();
  const realtimeSnapshot =
    options?.forceReportType !== 'monthly_wrap'
      ? (await getFreshRealtimeSnapshotIfEnabled()) ?? getCachedIdolWebSnapshot()
      : null;
  const realtimeDailyLedger = realtimeSnapshot ? loadRealtimeState().dailyLedger : undefined;
  const built = buildZaloReportMessage(datasets, config, {
    forceReportType: options?.forceReportType,
    watchdogSummary: buildWatchdogDailySummary(),
    realtimeSnapshot,
    realtimeDailyLedger,
    trialStuckUsernames: loadRecruiterState().seenTrialStuckUsernames,
  });

  const messagesToSend = options?.customMessage?.trim()
    ? [options.customMessage.trim().replace(/^#+/, '📊 ')]
    : built.messages.map((m) => m.replace(/^#+/, '📊 '));

  let sentCount = 0;
  let lastStatusMsg = '';
  for (let i = 0; i < messagesToSend.length; i++) {
    const res = await sendRawZaloMessage(config, messagesToSend[i]);
    lastStatusMsg = res.statusMessage;
    if (res.ok) {
      sentCount += 1;
      if (i < messagesToSend.length - 1) {
        // Pause 1.2s between Message 1 (KPI Analysis) and Message 2 (ROI Opportunities) for clean ordering
        await new Promise((r) => setTimeout(r, 1200));
      }
    } else {
      break;
    }
  }

  const allOk = sentCount === messagesToSend.length && sentCount > 0;
  const summaryMsg =
    messagesToSend.length > 1
      ? allOk
        ? `Đã gửi thành công ${sentCount}/${messagesToSend.length} tin Zalo liên tiếp (1: Phân tích 3 Quỹ · 2: Lộ trình $1.1K · 3: Checklist việc hôm nay)`
        : `Gửi được ${sentCount}/${messagesToSend.length} tin — lỗi: ${lastStatusMsg}`
      : lastStatusMsg;

  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    sentAt: new Date().toISOString(),
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    trigger,
    reportType: built.reportType,
    targetGroupId: String(config.targetGroupId || '').trim(),
    targetGroupName: String(config.targetGroupName || config.targetGroupId || '').trim(),
    companyId: String(config.companyId || 'comp_default').trim(),
    ok: allOk,
    statusMessage: summaryMsg,
    messagePreview: (messagesToSend[0] || '').slice(0, 260),
  };
}

function ingestBackstagePayload(payload: BackstageSyncPayload): {
  log: BackstageSyncLog;
  datasets: MonthDataset[];
} {
  const vnNow = getVnTimeParts();
  const applied = applyBackstageSnapshotToDatasets(loadDatasets(), payload);
  saveDatasets(applied.datasets);

  const log: BackstageSyncLog = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    syncedAt: new Date().toISOString(),
    syncedAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    source: payload.source,
    status: 'ok',
    month: applied.targetMonth,
    targetDate: applied.targetDate,
    creatorsSynced: applied.creatorsSynced,
    totalDiamonds: applied.totalDiamonds,
    deltaDiamonds: applied.deltaDiamonds,
    totalBonus: applied.totalBonus,
    message: `Đồng bộ thành công ${applied.creatorsSynced} Idol (${applied.targetMonth}, ngày ${applied.targetDate}). Biến động: ${applied.deltaDiamonds >= 0 ? '+' : ''}${applied.deltaDiamonds.toLocaleString('vi-VN')} KC | Tổng thưởng: $${applied.totalBonus.toFixed(2)}${applied.verificationNote ? ` | ${applied.verificationNote}` : ''}`,
  };

  const st = loadBackstageState();
  st.lastStatus = 'ok';
  st.lastSuccessAtVn = log.syncedAtVn;
  st.lastMessage = log.message;
  if (payload.source === 'chrome_auto_0745') {
    st.lastAutoSyncDate = vnNow.dateStr;
  }
  st.history.unshift(log);
  saveBackstageState(st);

  return { log, datasets: applied.datasets };
}

async function executeChromeBackstageSync(
  source: 'chrome_auto_0745' | 'chrome_manual'
): Promise<BackstageSyncLog> {
  if (backstageSyncInProgress) {
    const vnNow = getVnTimeParts();
    return {
      id: `${Date.now()}_busy`,
      syncedAt: new Date().toISOString(),
      syncedAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
      source,
      status: 'error',
      month: vnNow.monthKey,
      targetDate: vnNow.dateStr,
      creatorsSynced: 0,
      totalDiamonds: 0,
      deltaDiamonds: 0,
      totalBonus: 0,
      message: 'Đang có tiến trình đồng bộ Backstage khác chạy, vui lòng đợi vài giây.',
    };
  }

  backstageSyncInProgress = true;
  const vnNow = getVnTimeParts();
  const cfg = loadBackstageConfig();

  try {
    const result = await runBackstageAutoSync(ROOT_DIR, cfg, source);
    if (result.status === 'ok' && result.payload) {
      const { log } = ingestBackstagePayload(result.payload);
      return log;
    }

    const log: BackstageSyncLog = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      syncedAt: new Date().toISOString(),
      syncedAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
      source,
      status: result.status,
      month: vnNow.monthKey,
      targetDate: vnNow.dateStr,
      creatorsSynced: 0,
      totalDiamonds: 0,
      deltaDiamonds: 0,
      totalBonus: 0,
      message: result.message,
    };

    const st = loadBackstageState();
    st.lastStatus = result.status;
    st.lastMessage = result.message;
    if (source === 'chrome_auto_0745') {
      // Mark attempted today so we don't spam login window or Zalo alerts every 30s
      st.lastAutoSyncDate = vnNow.dateStr;
    }
    st.history.unshift(log);
    saveBackstageState(st);

    // If session expired or CAPTCHA required, notify user via Zalo (strict_group) so they can re-login in 10s!
    if (result.status === 'auth_required' && cfg.alertZaloOnAuthRequired) {
      const zCfg = loadZaloConfig();
      if (zCfg.targetGroupId.trim()) {
        const alertMsg = [
          `⚠️ CẦN ĐĂNG NHẬP LẠI TIKTOK LIVE BACKSTAGE (${vnNow.displayDate} ${vnNow.timeStr})`,
          `━━━━━━━━━━━━━━━━━━━━`,
          `• Lý do: ${result.message}`,
          `• Cách xử lý (10 giây): Mở VPS Windows → nhấn đúp file DANG_NHAP_BACKSTAGE_1_LAN.bat → đăng nhập lại tài khoản Backstage rồi đóng Chrome.`,
          `• Sau đó mở Web KPI Studio bấm "Đồng bộ Backstage ngay" hoặc đợi lịch 07:45 sáng hôm sau.`,
        ].join('\n');
        await sendRawZaloMessage(zCfg, alertMsg);
      }
    }

    return log;
  } finally {
    backstageSyncInProgress = false;
  }
}

async function executeWatchdogScan(trigger: 'auto' | 'manual'): Promise<{
  ok: boolean;
  msg: string;
  alertsSent: number;
  state: BackstageWatchdogState;
}> {
  if (backstageSyncInProgress) {
    return {
      ok: false,
      msg: 'Đang có tiến trình Chrome đồng bộ Backstage khác chạy, thử lại sau vài giây.',
      alertsSent: 0,
      state: loadWatchdogState(),
    };
  }

  backstageSyncInProgress = true;
  const vnNow = getVnTimeParts();
  const bsCfg = loadBackstageConfig();
  const wdCfg = loadWatchdogConfig();
  const zCfg = loadZaloConfig();
  const prevState = loadWatchdogState();

  try {
    const res = await runBackstageWatchdogScan(ROOT_DIR, bsCfg, vnNow.monthKey);
    if (res.status !== 'ok' || !res.snapshot) {
      prevState.lastScanAtVn = `${vnNow.displayDate} ${vnNow.fullTimeStr}`;
      prevState.lastScanTs = Date.now();
      prevState.lastStatus = res.status;
      prevState.lastMessage = res.message;
      saveWatchdogState(prevState);

      if (res.status === 'auth_required' && bsCfg.alertZaloOnAuthRequired && zCfg.targetGroupId.trim()) {
        const alertMsg = [
          `⚠️ CẦN ĐĂNG NHẬP LẠI TIKTOK LIVE BACKSTAGE (${vnNow.displayDate} ${vnNow.timeStr})`,
          `━━━━━━━━━━━━━━━━━━━━`,
          `• Lý do: ${res.message}`,
          `• Anh mở VPS Windows nhấn đúp DANG_NHAP_BACKSTAGE_1_LAN.bat để đăng nhập lại (10 giây) nhé!`,
        ].join('\n');
        await sendRawZaloMessage(zCfg, alertMsg);
      }

      return { ok: false, msg: res.message, alertsSent: 0, state: prevState };
    }

    const { nextState, alerts, isBaselineInit } = diffAndBuildWatchdogAlerts(
      prevState,
      res.snapshot,
      wdCfg,
      vnNow,
      Date.now(),
      zCfg.dashboardUrl
    );

    if (isBaselineInit) {
      nextState.alertHistory.unshift({
        id: `${Date.now()}_base`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: 'baseline',
        summary: `Khởi tạo mốc theo dõi (${res.snapshot.notices.length} thông báo cũ, ${res.snapshot.violations.length} vi phạm, Điểm tuân thủ ${res.snapshot.healthScore ?? 'N/A'}/100)`,
        ok: true,
        statusMessage: 'Không xả tin cũ vào Zalo — từ giờ chỉ báo tin mới.',
      });
    }

    let alertsSent = 0;
    for (const alert of alerts) {
      const sendRes = await sendRawZaloMessage(zCfg, alert.message);
      if (sendRes.ok) alertsSent += 1;
      nextState.alertHistory.unshift({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: alert.kind,
        summary: alert.summary,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage,
      });
    }

    saveWatchdogState(nextState);

    // Ecosystem Sync v4: Forward newly detected Backstage violations directly to opted-in Idol's verified private 1-1 Zalo group (USD-free!)
    if (!isBaselineInit && res.snapshot.violations.length > 0) {
      const newlyDetectedViolations = res.snapshot.violations.filter(
        (v) => !(v.id in prevState.seenViolationStates)
      );
      if (newlyDetectedViolations.length > 0) {
        const coachCfg = loadCoachConfig();
        if (coachCfg.directIdolCoachingEnabled && coachCfg.forwardViolationToIdolEnabled !== false) {
          const rtState = loadRealtimeState();
          const snapshot = getCachedIdolWebSnapshot();
          const dataset = selectCurrentDatasetForRealtime(loadDatasets());
          const mapped = resolveMappedIdolPrivateGroups({
            dataset,
            snapshot,
            dailyLedger: rtState.dailyLedger,
            coachConfig: coachCfg,
            managementGroupId: zCfg.targetGroupId,
          });
          const forwards = buildPersonalViolationForwardMessages({
            newViolations: newlyDetectedViolations,
            mappedPrivateGroups: mapped,
            coachConfig: coachCfg,
            managementGroupId: zCfg.targetGroupId,
            vnNow,
          });
          if (forwards.length > 0) {
            const coachState = loadCoachState();
            const mgmtGid = String(zCfg.targetGroupId || '').trim();
            for (const fw of forwards) {
              if (!fw.targetGroupId || (mgmtGid && fw.targetGroupId === mgmtGid) || fw.message.includes('$')) {
                continue;
              }
              const sendRes = await sendRawZaloMessage(zCfg, fw.message, {
                groupId: fw.targetGroupId,
                groupName: fw.targetGroupName,
              });
              coachState.history.unshift({
                id: `${Date.now()}_viol_${Math.random().toString(36).slice(2, 5)}`,
                sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
                kind: 'personal_violation_alert',
                creatorId: fw.creatorId,
                targetGroupId: fw.targetGroupId,
                targetGroupName: fw.targetGroupName,
                summary: fw.summary,
                ok: sendRes.ok,
                statusMessage: sendRes.statusMessage,
              });
            }
            saveCoachState(coachState);
          }
        }
      }
    }

    if (trigger === 'auto') {
      console.log(
        `[WATCHDOG] ✅ ${nextState.lastMessage} (đã gửi ${alertsSent} cảnh báo Zalo)`
      );
    }
    return { ok: true, msg: nextState.lastMessage, alertsSent, state: nextState };
  } finally {
    backstageSyncInProgress = false;
  }
}

async function executeAutoRecruiterRun(
  trigger: 'auto_schedule' | 'manual',
  options?: { dryRunOverride?: boolean; slotLabel?: string }
): Promise<{ ok: boolean; log: RecruiterRunLog; state: AutoRecruiterState }> {
  const vnNow = getVnTimeParts();
  const recCfg = loadRecruiterConfig();
  const bsCfg = loadBackstageConfig();
  const zCfg = loadZaloConfig();
  const state = loadRecruiterState();
  const effectiveDryRun =
    options?.dryRunOverride !== undefined ? options.dryRunOverride : recCfg.dryRun;

  if (backstageSyncInProgress) {
    const busyLog: RecruiterRunLog = {
      id: `${Date.now()}_busy`,
      ranAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
      trigger,
      dryRun: effectiveDryRun,
      status: 'error',
      scannedCount: 0,
      eligibleCount: 0,
      invitedCount: 0,
      invitedUsernames: [],
      outreachedCount: 0,
      outreachedUsernames: [],
      skippedPremiumCount: 0,
      newlyAccepted: [],
      trialStuck: [],
      message: 'Đang có tiến trình Chrome Backstage khác chạy (đồng bộ hoặc Watchdog), thử lại sau ít phút.',
    };
    return { ok: false, log: busyLog, state };
  }

  backstageSyncInProgress = true;
  try {
    const res = await runAutoRecruiterWorker({
      rootDir: ROOT_DIR,
      backstageConfig: bsCfg,
      recruiterConfig: recCfg,
      recruiterState: state,
      dryRun: effectiveDryRun,
    });

    const nowVnText = `${vnNow.displayDate} ${vnNow.fullTimeStr}`;
    state.lastRunAtVn = nowVnText;
    state.lastRunDate = vnNow.dateStr;
    if (res.premiumRemainingCount !== null) {
      state.premiumRemainingCount = res.premiumRemainingCount;
    }
    if (res.previewCandidates.length > 0) {
      state.latestPreviewCandidates = res.previewCandidates;
    }

    // Track newly discovered Premium candidates (never auto-invite — held for manual owner approval!)
    const existingPremSet = new Set(state.premiumCandidates.map((p) => p.username.toLowerCase()));
    const newPremList: Array<{ username: string; followers: number; diamonds30d: number }> = [];
    for (const p of res.skippedPremium) {
      const k = p.username.toLowerCase();
      state.processedUsernames[k] = {
        status: 'skipped_premium',
        atVn: nowVnText,
        reason: 'Yêu cầu Lời mời cao cấp — giữ lại để anh duyệt tay',
        followers: p.followers,
      };
      if (!existingPremSet.has(k)) {
        existingPremSet.add(k);
        state.premiumCandidates.unshift({
          username: p.username,
          nickname: p.nickname,
          followers: p.followers,
          diamonds30d: p.diamonds30d,
          discoveredAtVn: nowVnText,
        });
        newPremList.push({
          username: p.username,
          followers: p.followers,
          diamonds30d: p.diamonds30d,
        });
      }
    }

    for (const r of res.skippedRisk) {
      state.processedUsernames[r.username.toLowerCase()] = {
        status: 'skipped_risk',
        atVn: nowVnText,
        reason: r.reason,
      };
    }

    if (!effectiveDryRun) {
      for (const u of res.invitedUsernames) {
        state.processedUsernames[u.toLowerCase()] = {
          status: 'invited',
          atVn: nowVnText,
          reason: `Đã gửi Lời mời thường (HĐ ${recCfg.contractYears} năm)`,
        };
      }
      for (const u of res.outreachedUsernames) {
        const k = u.toLowerCase();
        if (state.processedUsernames[k]?.status !== 'invited') {
          state.processedUsernames[k] = {
            status: 'outreached',
            atVn: nowVnText,
            reason: 'Đã nhắn lời chào & gửi thẻ Đăng ký gia nhập Đại lý qua IM',
          };
        }
      }
      state.sentTodayCount += res.invitedUsernames.length;
      state.totalSentAllTime += res.invitedUsernames.length;
      state.outreachedTodayCount += res.outreachedUsernames.length;
      state.totalOutreachedAllTime += res.outreachedUsernames.length;
    }

    const slotAttemptCount = options?.slotLabel
      ? recruiterSlotAttempts.get(options.slotLabel)?.count || 0
      : 0;
    if (
      options?.slotLabel &&
      res.status === 'ok' &&
      (res.invitedUsernames.length > 0 ||
        res.outreachedUsernames.length > 0 ||
        (res.scannedCount > 0 && res.failedUsernames.length === 0) ||
        slotAttemptCount >= 2)
    ) {
      if (!state.completedSlotsToday.includes(options.slotLabel)) {
        state.completedSlotsToday.push(options.slotLabel);
      }
    }

    // Diff newly accepted & trial-stuck creators on /portal/anchor/relation
    const relDiff = diffRelationOutcomes(res.relationEntries, state);
    state.seenAcceptedUsernames = relDiff.nextSeenAccepted;
    state.seenTrialStuckUsernames = relDiff.nextSeenTrialStuck;

    // Accumulate today's activity for the 20:00 VN daily recruitment wrap-up
    const appendUnique = (arr: string[] | undefined, items: string[]) =>
      Array.from(new Set([...(arr || []), ...items]));
    if (!effectiveDryRun) {
      state.todayInvitedUsernames = appendUnique(state.todayInvitedUsernames, res.invitedUsernames);
      state.todayOutreachedUsernames = appendUnique(
        state.todayOutreachedUsernames,
        res.outreachedUsernames
      );
      state.todayAcceptedUsernames = appendUnique(
        state.todayAcceptedUsernames,
        relDiff.newlyAccepted.map((x) => x.username)
      );
      state.todayTrialStuckUsernames = appendUnique(
        state.todayTrialStuckUsernames,
        relDiff.newlyTrialStuck.map((x) => x.username)
      );
    }

    state.lastStatus =
      res.status === 'ok' ? (effectiveDryRun ? 'dry_run' : 'ok') : res.status;
    state.lastMessage = res.message;

    const runLog: RecruiterRunLog = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ranAtVn: nowVnText,
      trigger,
      dryRun: effectiveDryRun,
      status: res.status,
      scannedCount: res.scannedCount,
      eligibleCount: res.eligibleCount,
      invitedCount: res.invitedUsernames.length,
      invitedUsernames: res.invitedUsernames,
      outreachedCount: res.outreachedUsernames.length,
      outreachedUsernames: res.outreachedUsernames,
      skippedPremiumCount: res.skippedPremium.length,
      newlyAccepted: relDiff.newlyAccepted.map((x) => x.username),
      trialStuck: relDiff.newlyTrialStuck.map((x) => x.username),
      failedDetails: res.failedUsernames.slice(0, 10),
      message: res.message,
    };

    state.history.unshift(runLog);
    saveRecruiterState(state);

    // Notify Zalo on auth/CAPTCHA stop OR meaningful recruitment summary
    if (res.status === 'auth_required' && bsCfg.alertZaloOnAuthRequired && zCfg.targetGroupId.trim()) {
      const alertMsg = [
        `⚠️ TỰ ĐỘNG MỜI IDOL ĐÃ TẠM DỪNG (${vnNow.displayDate} ${vnNow.timeStr})`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `• Lý do: ${res.message}`,
        `• Hệ thống tự dừng an toàn (không vượt CAPTCHA). Anh mở VPS kiểm tra Backstage giúp em nhé!`,
      ].join('\n');
      await sendRawZaloMessage(zCfg, alertMsg);
    } else if (res.status === 'ok' && recCfg.alertZaloSummary && zCfg.targetGroupId.trim() && !effectiveDryRun) {
      const zaloMsg = buildRecruiterZaloMessage({
        runLog,
        config: recCfg,
        state,
        vnNow,
        newPremiumCandidates: newPremList,
      });
      if (zaloMsg) {
        await sendRawZaloMessage(zCfg, zaloMsg);
      }
    }

    return { ok: res.status === 'ok', log: runLog, state };
  } finally {
    backstageSyncInProgress = false;
  }
}

// ── Multi-Schedule VN Engine (Decoupled): 07:45 Backstage Sync + 08:00 KPI + 18:50 Sprint Sync + 19:00 Evening LIVE + 20:00 Recruit Wrap + Hourly Watchdog ──
// IMPORTANT: Zalo dispatch has its OWN independent lock so Chrome/Watchdog can NEVER block Zalo delivery!
let chromeSchedulerBusy = false;
let zaloSchedulerBusy = false;
let autoSyncAttemptDate = '';
let autoSyncFailCountToday = 0;
let lastAutoSyncAttemptTs = 0;
let lastZaloMorningAttemptTs = 0;
let lastAfternoonSyncDate = '';
let afternoonSyncFailCountToday = 0;
let lastAfternoonSyncAttemptTs = 0;
let lastEveningSyncDate = '';
let eveningReminderAttemptDate = '';
let eveningReminderFailCountToday = 0;
let lastEveningReminderAttemptTs = 0;
let recruiterSlotAttemptDate = '';
const recruiterSlotAttempts = new Map<string, { count: number; lastTs: number }>();

function parseTimeToMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '08:00').trim());
  if (!m) return 8 * 60;
  return Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2]));
}

function withHardTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} quá thời gian chờ (${Math.round(ms / 1000)}s)`)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function runZaloSchedulerTick() {
  if (zaloSchedulerBusy) return;
  zaloSchedulerBusy = true;
  try {
    const vnNow = getVnTimeParts();
    const zCfg = loadZaloConfig();
    if (!zCfg.targetGroupId.trim()) return;

    const zState = loadZaloState();

    // A. Morning 08:00 VN — Daily 3-message KPI Briefing (or Mùng 1 Monthly Wrap)
    if (zCfg.enabled && zState.lastAutoSentDate !== vnNow.dateStr) {
      if (zState.lastAttemptDate !== vnNow.dateStr) {
        zState.failedAttemptsToday = 0;
      }
      const targetMin = parseTimeToMinutes(zCfg.scheduleTime);
      // Wide 60-minute catch-up window (e.g. 08:00–09:00) so brief VPS/Chrome delays NEVER skip the day!
      const inZaloWindow =
        vnNow.minutesSinceMidnight >= targetMin && vnNow.minutesSinceMidnight < targetMin + 60;
      const waitForSync = backstageSyncInProgress && vnNow.minutesSinceMidnight < targetMin + 2;
      const retryCooldownReady =
        zState.failedAttemptsToday === 0 || Date.now() - lastZaloMorningAttemptTs >= 3 * 60_000;

      if (inZaloWindow && zState.failedAttemptsToday < 5 && !waitForSync && retryCooldownReady) {
        lastZaloMorningAttemptTs = Date.now();
        console.log(
          `[KPI SCHEDULER] ⏰ Đúng lịch ${zCfg.scheduleTime} VN (${vnNow.displayDate} ${vnNow.fullTimeStr}) — Đang gửi báo cáo KPI vào nhóm Zalo "${zCfg.targetGroupName || zCfg.targetGroupId}"...`
        );

        const log = await dispatchZaloReport(zCfg, 'auto_schedule');
        zState.lastAttemptDate = vnNow.dateStr;
        zState.history.unshift(log);
        if (log.ok) {
          zState.lastAutoSentDate = vnNow.dateStr;
          zState.failedAttemptsToday = 0;
          console.log(`[KPI SCHEDULER] ✅ ${log.statusMessage}`);
        } else {
          zState.failedAttemptsToday += 1;
          console.warn(
            `[KPI SCHEDULER] ⚠️ Lần thử ${zState.failedAttemptsToday}/5 thất bại (sẽ thử lại sau 3 phút): ${log.statusMessage}`
          );
        }
        saveZaloState(zState);
      }
    }

    // B. Evening 19:00 VN — "📺 NHẮC IDOL CẦN LÊN LIVE TỐI NAY" (before 20:00–23:30 prime-time PK, USD-free!)
    if (eveningReminderAttemptDate !== vnNow.dateStr) {
      eveningReminderAttemptDate = vnNow.dateStr;
      eveningReminderFailCountToday = 0;
    }
    if (
      zCfg.enabled &&
      zCfg.eveningLiveReminderEnabled !== false &&
      zState.lastEveningReminderDate !== vnNow.dateStr &&
      eveningReminderFailCountToday < 3
    ) {
      const eveMin = parseTimeToMinutes(zCfg.eveningLiveReminderTime || '19:00');
      const inEveWindow =
        vnNow.minutesSinceMidnight >= eveMin && vnNow.minutesSinceMidnight < eveMin + 60;
      // Wait up to 2 mins if the 18:50 sprint Backstage refresh is finishing right at 19:00
      const waitForSprintSync = backstageSyncInProgress && vnNow.minutesSinceMidnight < eveMin + 2;
      const eveCooldownReady =
        eveningReminderFailCountToday === 0 ||
        Date.now() - lastEveningReminderAttemptTs >= 3 * 60_000;

      if (inEveWindow && !waitForSprintSync && eveCooldownReady) {
        lastEveningReminderAttemptTs = Date.now();
        console.log(
          `[KPI SCHEDULER] 📺 Đúng lịch ${zCfg.eveningLiveReminderTime || '19:00'} VN (${vnNow.displayDate}) — Đang gửi tin Nhắc Idol cần lên LIVE tối nay...`
        );
        const log = await dispatchZaloReport(zCfg, 'auto_schedule', {
          forceReportType: 'evening_live',
        });
        zState.history.unshift(log);
        if (log.ok) {
          zState.lastEveningReminderDate = vnNow.dateStr;
          eveningReminderFailCountToday = 0;
          console.log(`[KPI SCHEDULER] ✅ Nhắc LIVE tối: ${log.statusMessage}`);
        } else {
          eveningReminderFailCountToday += 1;
          console.warn(
            `[KPI SCHEDULER] ⚠️ Nhắc LIVE tối lần ${eveningReminderFailCountToday}/3 thất bại: ${log.statusMessage}`
          );
        }
        saveZaloState(zState);
      }
    }

    // C. Daily 20:00 VN — "🤝 TỔNG KẾT TUYỂN DỤNG IDOL HÔM NAY" (only sent if today had recruitment activity!)
    const recCfg = loadRecruiterConfig();
    const recState = loadRecruiterState();
    if (
      recCfg.enabled &&
      !recCfg.dryRun &&
      recCfg.alertZaloSummary &&
      recState.lastDailyWrapDate !== vnNow.dateStr
    ) {
      const wrapMin = 20 * 60;
      const inWrapWindow =
        vnNow.minutesSinceMidnight >= wrapMin && vnNow.minutesSinceMidnight < wrapMin + 60;
      // Wait up to 5 mins if the 19:30 recruiter batch is still finishing right at 20:00
      const waitForBatch = backstageSyncInProgress && vnNow.minutesSinceMidnight < wrapMin + 5;
      if (inWrapWindow && !waitForBatch) {
        const wrapMsg = buildDailyRecruiterWrapMessage(recCfg, recState, vnNow);
        if (wrapMsg) {
          console.log(
            `[RECRUITER SCHEDULER] 🤝 Đúng 20:00 VN (${vnNow.displayDate}) — Đang gửi Tổng kết tuyển dụng cuối ngày vào Zalo...`
          );
          const sendRes = await sendRawZaloMessage(zCfg, wrapMsg);
          if (sendRes.ok) {
            recState.lastDailyWrapDate = vnNow.dateStr;
            saveRecruiterState(recState);
            console.log(`[RECRUITER SCHEDULER] ✅ Tổng kết 20:00: ${sendRes.statusMessage}`);
          } else {
            console.warn(`[RECRUITER SCHEDULER] ⚠️ Lỗi gửi tổng kết 20:00: ${sendRes.statusMessage}`);
          }
        }
      }
    }
  } catch (err) {
    console.error('[KPI SCHEDULER] Unexpected Zalo error:', err);
  } finally {
    zaloSchedulerBusy = false;
  }
}

async function runChromeSchedulerTick() {
  if (chromeSchedulerBusy) return;
  chromeSchedulerBusy = true;
  try {
    const vnNow = getVnTimeParts();

    // 1. 07:45 AM VN — Backstage Auto-Sync (runs BEFORE 08:00 Zalo report, 30-min window, max 2 retries!)
    const bsCfg = loadBackstageConfig();
    const bsState = loadBackstageState();
    if (autoSyncAttemptDate !== vnNow.dateStr) {
      autoSyncAttemptDate = vnNow.dateStr;
      autoSyncFailCountToday = 0;
    }
    if (bsCfg.autoSyncEnabled && bsState.lastAutoSyncDate !== vnNow.dateStr) {
      const syncMin = parseTimeToMinutes(bsCfg.syncTime);
      const inSyncWindow =
        vnNow.minutesSinceMidnight >= syncMin && vnNow.minutesSinceMidnight < syncMin + 30;
      const cooldownReady = Date.now() - lastAutoSyncAttemptTs >= 3 * 60_000;
      if (inSyncWindow && autoSyncFailCountToday < 2 && cooldownReady) {
        lastAutoSyncAttemptTs = Date.now();
        console.log(
          `[BACKSTAGE SCHEDULER] 🔄 Đúng lịch ${bsCfg.syncTime} VN (${vnNow.displayDate}) — Đang kéo dữ liệu mới từ TikTok LIVE Backstage...`
        );
        try {
          const log = await withHardTimeout(
            executeChromeBackstageSync('chrome_auto_0745'),
            180_000,
            'Đồng bộ Chrome Backstage 07:45'
          );
          if (log.status !== 'ok') autoSyncFailCountToday += 1;
          console.log(`[BACKSTAGE SCHEDULER] [${log.status.toUpperCase()}] ${log.message}`);
        } catch (err) {
          autoSyncFailCountToday += 1;
          backstageSyncInProgress = false;
          console.warn(
            `[BACKSTAGE SCHEDULER] ⚠️ Timeout/lỗi: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }
    }

    // 1a. Daily 15:30 VN Afternoon Backstage Sync — right after TikTok's official 08:00 UTC (15:00 VN) daily settlement!
    if (
      bsCfg.autoSyncEnabled &&
      lastAfternoonSyncDate !== vnNow.dateStr &&
      vnNow.minutesSinceMidnight >= 15 * 60 + 25 &&
      vnNow.minutesSinceMidnight < 15 * 60 + 55 &&
      !backstageSyncInProgress
    ) {
      if (afternoonSyncFailCountToday > 0 && Date.now() - lastAfternoonSyncAttemptTs < 5 * 60_000) {
        // wait 5 min before retry
      } else if (afternoonSyncFailCountToday < 2) {
        lastAfternoonSyncAttemptTs = Date.now();
        console.log(
          `[BACKSTAGE SCHEDULER] 🕒 Sau mốc chốt 15:00 VN của TikTok (${vnNow.displayDate}) — Đồng bộ Backstage 15:30 để chuẩn hóa số liệu trước buổi tối...`
        );
        try {
          const log = await withHardTimeout(
            executeChromeBackstageSync('chrome_manual'),
            180_000,
            'Đồng bộ chốt chiều 15:30'
          );
          if (log.status === 'ok') {
            lastAfternoonSyncDate = vnNow.dateStr;
            afternoonSyncFailCountToday = 0;
          } else {
            afternoonSyncFailCountToday += 1;
          }
          console.log(`[BACKSTAGE SCHEDULER] [15:30 ${log.status.toUpperCase()}] ${log.message}`);
        } catch (err) {
          afternoonSyncFailCountToday += 1;
          backstageSyncInProgress = false;
          console.warn(
            `[BACKSTAGE SCHEDULER] ⚠️ Timeout/lỗi đồng bộ 15:30: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }
    }
    if (lastAfternoonSyncDate && lastAfternoonSyncDate !== vnNow.dateStr && vnNow.minutesSinceMidnight < 15 * 60) {
      afternoonSyncFailCountToday = 0;
    }

    // 1b. Last 5 Days Sprint Refresh — 18:50 VN Backstage sync right before the 19:00 Evening LIVE reminder!
    const [vnY, vnM] = vnNow.monthKey.split('-').map(Number);
    const daysInVnMonth = new Date(Date.UTC(vnY || 2026, vnM || 1, 0)).getUTCDate();
    const isLast5SprintDays = daysInVnMonth - vnNow.dayOfMonth <= 4;
    if (
      bsCfg.autoSyncEnabled &&
      isLast5SprintDays &&
      lastEveningSyncDate !== vnNow.dateStr &&
      vnNow.minutesSinceMidnight >= 18 * 60 + 45 &&
      vnNow.minutesSinceMidnight < 19 * 60 &&
      !backstageSyncInProgress
    ) {
      lastEveningSyncDate = vnNow.dateStr;
      console.log(
        `[BACKSTAGE SCHEDULER] 🚀 5 ngày cuối tháng (${vnNow.displayDate}) — Đồng bộ Backstage 18:50 trước bản tin Nhắc LIVE 19:00...`
      );
      try {
        const log = await withHardTimeout(
          executeChromeBackstageSync('chrome_manual'),
          180_000,
          'Đồng bộ nước rút 18:50'
        );
        console.log(`[BACKSTAGE SCHEDULER] [18:50 ${log.status.toUpperCase()}] ${log.message}`);
      } catch (err) {
        backstageSyncInProgress = false;
        console.warn(
          `[BACKSTAGE SCHEDULER] ⚠️ Timeout/lỗi đồng bộ 18:50: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    // 2. Hourly Watchdog — TikTok Notifications & Violation Center (respects quiet hours 00:00–07:00)
    const wdCfg = loadWatchdogConfig();
    if (
      wdCfg.enabled &&
      !isWithinQuietHours(vnNow, wdCfg.quietHoursStart, wdCfg.quietHoursEnd)
    ) {
      // Avoid 07:40–08:05 window reserved for 07:45 KPI sync + 08:00 Zalo report (and 18:45–19:05 on sprint days)
      const syncMin = parseTimeToMinutes(bsCfg.syncTime);
      const zCfg = loadZaloConfig();
      const zaloMin = parseTimeToMinutes(zCfg.scheduleTime);
      const nearScheduledJob =
        (bsCfg.autoSyncEnabled && Math.abs(vnNow.minutesSinceMidnight - syncMin) <= 10) ||
        (bsCfg.autoSyncEnabled &&
          vnNow.minutesSinceMidnight >= 15 * 60 + 20 &&
          vnNow.minutesSinceMidnight <= 15 * 60 + 40) ||
        (zCfg.enabled && Math.abs(vnNow.minutesSinceMidnight - zaloMin) <= 5) ||
        (bsCfg.autoSyncEnabled &&
          isLast5SprintDays &&
          vnNow.minutesSinceMidnight >= 18 * 60 + 45 &&
          vnNow.minutesSinceMidnight <= 19 * 60 + 2);

      if (!nearScheduledJob) {
        const wdState = loadWatchdogState();
        const intervalMs = Math.max(15, wdCfg.intervalMinutes || 60) * 60_000;
        if (Date.now() - (wdState.lastScanTs || 0) >= intervalMs) {
          try {
            await withHardTimeout(executeWatchdogScan('auto'), 120_000, 'Quét Watchdog Backstage');
          } catch (err) {
            backstageSyncInProgress = false;
            console.warn(
              `[WATCHDOG] ⚠️ Timeout/lỗi: ${err instanceof Error ? err.message : String(err)}`
            );
          }
        }
      }
    }

    // 3. Idle-Slot Auto-Recruiter — runs strictly on configured slots (e.g. 10:00, 14:30, 19:30 VN)
    //    NEVER runs during quiet hours (00:00–07:00) or near 07:45 KPI sync / 08:00 Zalo report!
    //    NOTE: Even if today's invite cap was reached earlier, scheduled slots still inspect /relation
    //    to report newly joined Idols & Trial-LIVE stuck Idols immediately to Zalo (with 0 extra invites).
    const recCfg = loadRecruiterConfig();
    if (recCfg.enabled && !isWithinQuietHours(vnNow, '00:00', '07:00')) {
      const syncMin = parseTimeToMinutes(bsCfg.syncTime);
      const zCfg = loadZaloConfig();
      const zaloMin = parseTimeToMinutes(zCfg.scheduleTime);
      const nearKpiOrZalo =
        (bsCfg.autoSyncEnabled && Math.abs(vnNow.minutesSinceMidnight - syncMin) <= 15) ||
        (zCfg.enabled && Math.abs(vnNow.minutesSinceMidnight - zaloMin) <= 10);

      if (!nearKpiOrZalo && !backstageSyncInProgress) {
        if (recruiterSlotAttemptDate !== vnNow.dateStr) {
          recruiterSlotAttemptDate = vnNow.dateStr;
          recruiterSlotAttempts.clear();
        }
        const recState = loadRecruiterState();
        const dueSlot = recCfg.scheduleTimes.find((slot) => {
          if (recState.completedSlotsToday.includes(slot)) return false;
          const att = recruiterSlotAttempts.get(slot);
          if (att && (att.count >= 2 || Date.now() - att.lastTs < 5 * 60_000)) return false;
          const slotMin = parseTimeToMinutes(slot);
          return (
            vnNow.minutesSinceMidnight >= slotMin && vnNow.minutesSinceMidnight < slotMin + 45
          );
        });
        if (dueSlot) {
          const prevAtt = recruiterSlotAttempts.get(dueSlot) || { count: 0, lastTs: 0 };
          recruiterSlotAttempts.set(dueSlot, { count: prevAtt.count + 1, lastTs: Date.now() });
          console.log(
            `[RECRUITER SCHEDULER] 🤝 Đúng khung giờ rảnh ${dueSlot} VN (${vnNow.displayDate}) — Bắt đầu đợt tuyển dụng & kiểm tra gia nhập (${recCfg.dryRun ? 'DRY-RUN' : 'LIVE'})...`
          );
          try {
            const out = await withHardTimeout(
              executeAutoRecruiterRun('auto_schedule', { slotLabel: dueSlot }),
              900_000,
              'Tự động mời nhà sáng tạo'
            );
            console.log(`[RECRUITER SCHEDULER] [${out.log.status.toUpperCase()}] ${out.log.message}`);
          } catch (err) {
            backstageSyncInProgress = false;
            console.warn(
              `[RECRUITER SCHEDULER] ⚠️ Timeout/lỗi: ${err instanceof Error ? err.message : String(err)}`
            );
          }
        }
      }
    }
    // 4. Recruitment v3 — Backstage IM Unread Reply Watchdog (every 60m during 08:00–23:00 VN)
    if (
      recCfg.imReplyWatchdogEnabled !== false &&
      !isWithinQuietHours(vnNow, '23:00', '08:00') &&
      !backstageSyncInProgress
    ) {
      const syncMin = parseTimeToMinutes(bsCfg.syncTime);
      const zCfg = loadZaloConfig();
      const zaloMin = parseTimeToMinutes(zCfg.scheduleTime);
      const nearBusySlot =
        (bsCfg.autoSyncEnabled && Math.abs(vnNow.minutesSinceMidnight - syncMin) <= 15) ||
        (bsCfg.autoSyncEnabled &&
          vnNow.minutesSinceMidnight >= 15 * 60 + 20 &&
          vnNow.minutesSinceMidnight <= 15 * 60 + 40) ||
        (zCfg.enabled && Math.abs(vnNow.minutesSinceMidnight - zaloMin) <= 10);

      if (!nearBusySlot) {
        const recState = loadRecruiterState();
        const imIntervalMs = Math.max(20, recCfg.imReplyScanIntervalMinutes || 60) * 60_000;
        if (Date.now() - (recState.lastImReplyScanTs || 0) >= imIntervalMs) {
          try {
            await withHardTimeout(
              executeImReplyWatchdogScan('auto'),
              120_000,
              'Quét hộp thư IM Backstage'
            );
          } catch (err) {
            backstageSyncInProgress = false;
            console.warn(
              `[IM WATCHDOG] ⚠️ Timeout/lỗi: ${err instanceof Error ? err.message : String(err)}`
            );
          }
        }
      }
    }
  } catch (err) {
    console.error('[CHROME SCHEDULER] Unexpected error:', err);
  } finally {
    chromeSchedulerBusy = false;
  }
}

async function executeImReplyWatchdogScan(trigger: 'auto' | 'manual'): Promise<{
  ok: boolean;
  msg: string;
  newRepliesCount: number;
  state: AutoRecruiterState;
}> {
  if (backstageSyncInProgress) {
    return {
      ok: false,
      msg: 'Đang có tiến trình Chrome Backstage khác chạy, thử lại sau ít phút.',
      newRepliesCount: 0,
      state: loadRecruiterState(),
    };
  }
  backstageSyncInProgress = true;
  const vnNow = getVnTimeParts();
  const bsCfg = loadBackstageConfig();
  const zCfg = loadZaloConfig();
  const state = loadRecruiterState();
  try {
    const scanRes = await scanBackstageImUnreadReplies(ROOT_DIR, bsCfg);
    state.lastImReplyScanAtVn = `${vnNow.displayDate} ${vnNow.fullTimeStr}`;
    state.lastImReplyScanTs = Date.now();

    if (scanRes.status !== 'ok') {
      saveRecruiterState(state);
      return { ok: false, msg: scanRes.message, newRepliesCount: 0, state };
    }

    const diff = diffUnreadImReplies(scanRes.unreadItems, state, vnNow);
    state.seenImReplyKeys = diff.nextSeenKeys;
    state.recentImReplies = diff.nextRecentReplies;

    if (diff.zaloMessage && zCfg.targetGroupId.trim()) {
      const sendRes = await sendRawZaloMessage(zCfg, diff.zaloMessage);
      console.log(
        `[IM WATCHDOG] 💬 ${trigger === 'auto' ? 'Auto' : 'Manual'}: phát hiện ${diff.newReplies.length} tin nhắn phản hồi mới -> Zalo: ${sendRes.statusMessage}`
      );
    }

    saveRecruiterState(state);
    return {
      ok: true,
      msg:
        diff.newReplies.length > 0
          ? `Phát hiện ${diff.newReplies.length} ứng viên vừa nhắn trả lời trên Backstage IM (đã báo Zalo)!`
          : scanRes.message,
      newRepliesCount: diff.newReplies.length,
      state,
    };
  } finally {
    backstageSyncInProgress = false;
  }
}

let realtimeSchedulerBusy = false;
let lastRealtimeZaloFailTs = 0;
let primeTimeAttemptDate = '';
let primeTimeFailCountToday = 0;
let lastPrimeTimeAttemptTs = 0;
let sprintAttemptDate = '';
const sprintSlotAttempts = new Map<string, { count: number; lastTs: number }>();
let primeStageAttemptDate = '';
const primeStageSlotAttempts = new Map<string, { count: number; lastTs: number }>();
let leaderboardAttemptDate = '';
let leaderboardFailCountToday = 0;
let lastLeaderboardAttemptTs = 0;

async function runManagementCoachCycle(
  snapshot: IdolRealtimeFeedSnapshot | null,
  vnNow: ReturnType<typeof getVnTimeParts>
) {
  const coachCfg = loadCoachConfig();
  const coachState = loadCoachState();
  const zCfg = loadZaloConfig();
  const rtState = loadRealtimeState();
  const mgmtGid = String(zCfg.targetGroupId || '').trim();
  const mgmtGname = String(zCfg.targetGroupName || mgmtGid).trim();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  let stateDirty = false;

  const inCoachQuietHours = isWithinQuietHours(vnNow, '00:00', '07:30');

  // 1. Feature ① — Pillar Absent >= N Days Alert (Management Group, active hours 07:30–23:59 only!)
  if (
    !inCoachQuietHours &&
    snapshot &&
    mgmtGid &&
    coachCfg.alertPillarAbsentEnabled &&
    Date.now() - lastRealtimeZaloFailTs >= 5 * 60_000
  ) {
    const absRes = detectPillarAbsentAlerts({
      dataset,
      snapshot,
      config: coachCfg,
      state: coachState,
      vnNow,
    });
    for (const al of absRes.alertsToSend.slice(0, 3)) {
      const sendRes = await sendRawZaloMessage(zCfg, al.message);
      if (sendRes.ok) {
        coachState.lastAbsentAlertDate[normalizeIdolHandle(al.creatorId)] = vnNow.dateStr;
      } else {
        lastRealtimeZaloFailTs = Date.now();
      }
      coachState.history.unshift({
        id: `${Date.now()}_abs_${Math.random().toString(36).slice(2, 5)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: 'pillar_absent',
        creatorId: al.creatorId,
        targetGroupId: mgmtGid,
        targetGroupName: mgmtGname,
        summary: al.summary,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage,
      });
      stateDirty = true;
      if (!sendRes.ok) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }

  // 2. Feature ③ — Direct Per-Idol Private Zalo Group Coaching (Safety-first: OFF by default + explicit allowlist + hard isolation!)
  if (snapshot) {
    const remMin = parseTimeToMinutes(coachCfg.personalReminderTime || '19:30');
    const inPersonalReminderWindow =
      vnNow.minutesSinceMidnight >= remMin && vnNow.minutesSinceMidnight < remMin + 45;

    const directEval = evaluateDirectIdolCoaching({
      dataset,
      snapshot,
      dailyLedger: rtState.dailyLedger,
      coachConfig: coachCfg,
      coachState,
      managementGroupId: mgmtGid,
      vnNow,
      allowDailyReminderNow: inPersonalReminderWindow,
    });

    // Always keep milestone baseline fresh & persisted (even when OFF) so enabling later NEVER spams past wins!
    const prevMilestonesJson = JSON.stringify(coachState.knownCreatorMilestones || {});
    const nextMilestonesJson = JSON.stringify(directEval.nextKnownMilestones || {});
    if (prevMilestonesJson !== nextMilestonesJson) {
      coachState.knownCreatorMilestones = directEval.nextKnownMilestones;
      stateDirty = true;
    }
    if (!coachState.initializedMilestones) {
      coachState.initializedMilestones = true;
      stateDirty = true;
    }

    if (
      coachCfg.directIdolCoachingEnabled &&
      directEval.messages.length > 0 &&
      Date.now() - lastRealtimeZaloFailTs >= 5 * 60_000
    ) {
      for (const m of directEval.messages.slice(0, 6)) {
        // Double defensive server-side safety guard: NEVER send personal idol message to mgmt group or with '$'!
        if (!m.targetGroupId || (mgmtGid && m.targetGroupId === mgmtGid) || m.message.includes('$')) {
          continue;
        }
        const sendRes = await sendRawZaloMessage(zCfg, m.message, {
          groupId: m.targetGroupId,
          groupName: m.targetGroupName,
        });
        if (sendRes.ok) {
          if (m.kind === 'personal_short_live' && !coachState.personalShortLiveSentToday.includes(m.dedupKey)) {
            coachState.personalShortLiveSentToday.push(m.dedupKey);
          } else if (m.kind === 'personal_daily_goal' && !coachState.personalDailyGoalSentToday.includes(m.dedupKey)) {
            coachState.personalDailyGoalSentToday.push(m.dedupKey);
          } else if (m.kind === 'personal_milestone_win' && !coachState.personalMilestoneSentKeys.includes(m.dedupKey)) {
            coachState.personalMilestoneSentKeys.push(m.dedupKey);
          }
        } else {
          lastRealtimeZaloFailTs = Date.now();
        }
        coachState.history.unshift({
          id: `${Date.now()}_per_${Math.random().toString(36).slice(2, 5)}`,
          sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
          kind: m.kind,
          creatorId: m.creatorId,
          targetGroupId: m.targetGroupId,
          targetGroupName: m.targetGroupName,
          summary: m.summary,
          ok: sendRes.ok,
          statusMessage: sendRes.statusMessage,
        });
        stateDirty = true;
        if (!sendRes.ok) break;
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
  }

  // 3. Feature ④ — Final-7-Days Card 3 Sprint Countdown + Keep-vs-Bounce Brief (Management Group)
  const [vnY, vnM] = vnNow.monthKey.split('-').map(Number);
  const daysInVnMonth = new Date(Date.UTC(vnY || 2026, vnM || 1, 0)).getUTCDate();
  const isFinalSprintDays =
    daysInVnMonth - vnNow.dayOfMonth < Math.max(1, coachCfg.sprintStartDayFromEnd || 7);

  if (coachCfg.sprintCountdownEnabled && isFinalSprintDays && mgmtGid) {
    if (sprintAttemptDate !== vnNow.dateStr) {
      sprintAttemptDate = vnNow.dateStr;
      sprintSlotAttempts.clear();
    }
    const dueSlot = coachCfg.sprintCountdownTimes.find((slot) => {
      if (coachState.completedSprintSlotsToday.includes(slot)) return false;
      const att = sprintSlotAttempts.get(slot);
      if (att && (att.count >= 2 || Date.now() - att.lastTs < 5 * 60_000)) return false;
      const sMin = parseTimeToMinutes(slot);
      return vnNow.minutesSinceMidnight >= sMin && vnNow.minutesSinceMidnight < sMin + 35;
    });

    if (dueSlot) {
      const prev = sprintSlotAttempts.get(dueSlot) || { count: 0, lastTs: 0 };
      sprintSlotAttempts.set(dueSlot, { count: prev.count + 1, lastTs: Date.now() });
      const msg = buildFinalSprintCountdownMessage({
        dataset,
        snapshot,
        dailyLedger: rtState.dailyLedger,
        vnNow,
      });
      const sendRes = await sendRawZaloMessage(zCfg, msg);
      if (sendRes.ok) {
        coachState.completedSprintSlotsToday.push(dueSlot);
        console.log(`[COACH] 🏁 Đã gửi Đếm ngược nước rút Quỹ 3 (${dueSlot}) vào nhóm quản lý!`);
      }
      coachState.history.unshift({
        id: `${Date.now()}_spr_${Math.random().toString(36).slice(2, 5)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: 'sprint_countdown',
        targetGroupId: mgmtGid,
        targetGroupName: mgmtGname,
        summary: `Đếm ngược chốt tháng & Quỹ 3 (${dueSlot})`,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage,
      });
      stateDirty = true;
    }
  }

  // 4. Feature A — Real-Time Live Struggle Rescue (Đang LIVE >= 45p đói KC hoặc < 5 mắt -> Management Group, active hours 07:30–23:59 only!)
  if (
    !inCoachQuietHours &&
    snapshot &&
    mgmtGid &&
    coachCfg.liveStruggleAlertEnabled &&
    Date.now() - lastRealtimeZaloFailTs >= 5 * 60_000
  ) {
    const strRes = detectLiveStruggleAlerts({
      dataset,
      snapshot,
      dailyLedger: rtState.dailyLedger,
      config: coachCfg,
      state: coachState,
      vnNow,
    });
    for (const al of strRes.alertsToSend.slice(0, 3)) {
      const sendRes = await sendRawZaloMessage(zCfg, al.message);
      if (sendRes.ok) {
        const cid = normalizeIdolHandle(al.creatorId);
        if (!coachState.liveStruggleSentToday.includes(cid)) {
          coachState.liveStruggleSentToday.push(cid);
        }
      } else {
        lastRealtimeZaloFailTs = Date.now();
      }
      coachState.history.unshift({
        id: `${Date.now()}_str_${Math.random().toString(36).slice(2, 5)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: 'live_struggle',
        creatorId: al.creatorId,
        targetGroupId: mgmtGid,
        targetGroupName: mgmtGname,
        summary: al.summary,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage,
      });
      stateDirty = true;
      if (!sendRes.ok) break;
      await new Promise((r) => setTimeout(r, 900));
    }
  }

  // 5. Feature B — Prime-Time Empty Stage & Smart PK Pairing (20:30 & 21:30 VN -> Management Group)
  if (coachCfg.primeStageAlertEnabled && mgmtGid) {
    if (primeStageAttemptDate !== vnNow.dateStr) {
      primeStageAttemptDate = vnNow.dateStr;
      primeStageSlotAttempts.clear();
    }
    const duePrimeSlot = (coachCfg.primeStageTimes || ['20:30', '21:30']).find((slot) => {
      if (coachState.completedPrimeStageSlotsToday.includes(slot)) return false;
      const att = primeStageSlotAttempts.get(slot);
      if (att && (att.count >= 2 || Date.now() - att.lastTs < 5 * 60_000)) return false;
      const sMin = parseTimeToMinutes(slot);
      return vnNow.minutesSinceMidnight >= sMin && vnNow.minutesSinceMidnight < sMin + 30;
    });
    if (duePrimeSlot) {
      const prev = primeStageSlotAttempts.get(duePrimeSlot) || { count: 0, lastTs: 0 };
      primeStageSlotAttempts.set(duePrimeSlot, { count: prev.count + 1, lastTs: Date.now() });
      const msg = buildPrimeTimeStageAndPkMessage({
        dataset,
        snapshot,
        dailyLedger: rtState.dailyLedger,
        vnNow,
      });
      const sendRes = await sendRawZaloMessage(zCfg, msg);
      if (sendRes.ok) {
        coachState.completedPrimeStageSlotsToday.push(duePrimeSlot);
        console.log(`[COACH] 🥊 Đã gửi Điểm danh Giờ Vàng & Gợi ý ghép PK (${duePrimeSlot}) vào nhóm quản lý!`);
      }
      coachState.history.unshift({
        id: `${Date.now()}_pk_${Math.random().toString(36).slice(2, 5)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: 'prime_stage_pk',
        targetGroupId: mgmtGid,
        targetGroupName: mgmtGname,
        summary: `Điểm danh Giờ Vàng & Gợi ý ghép PK (${duePrimeSlot})`,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage,
      });
      stateDirty = true;
    }
  }

  // 6. Feature D — Daily USD-Free KC Leaderboard (OPT-IN Community Group, strictly NO '$'!)
  const lbGroupId = String(coachCfg.leaderboardGroupId || '').trim();
  if (
    coachCfg.leaderboardEnabled &&
    lbGroupId &&
    coachState.lastLeaderboardSentDate !== vnNow.dateStr
  ) {
    if (leaderboardAttemptDate !== vnNow.dateStr) {
      leaderboardAttemptDate = vnNow.dateStr;
      leaderboardFailCountToday = 0;
    }
    const lbMin = parseTimeToMinutes(coachCfg.leaderboardTime || '23:30');
    const inLbWindow =
      vnNow.minutesSinceMidnight >= lbMin && vnNow.minutesSinceMidnight < lbMin + 45;
    if (
      inLbWindow &&
      leaderboardFailCountToday < 2 &&
      Date.now() - lastLeaderboardAttemptTs >= 5 * 60_000
    ) {
      lastLeaderboardAttemptTs = Date.now();
      const lbMsg = buildDailyKcLeaderboardMessage({
        dataset,
        snapshot,
        dailyLedger: rtState.dailyLedger,
        vnNow,
      });
      if (!lbMsg.includes('$')) {
        const sendRes = await sendRawZaloMessage(zCfg, lbMsg, {
          groupId: lbGroupId,
          groupName: coachCfg.leaderboardGroupName || lbGroupId,
        });
        if (sendRes.ok) {
          coachState.lastLeaderboardSentDate = vnNow.dateStr;
          console.log(`[COACH] 🏆 Đã gửi Bảng Đua Top KC hàng ngày vào nhóm ${coachCfg.leaderboardGroupName || lbGroupId}!`);
        } else {
          leaderboardFailCountToday += 1;
        }
        coachState.history.unshift({
          id: `${Date.now()}_lb_${Math.random().toString(36).slice(2, 5)}`,
          sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
          kind: 'daily_leaderboard',
          targetGroupId: lbGroupId,
          targetGroupName: coachCfg.leaderboardGroupName || lbGroupId,
          summary: `Bảng Đua Top KC Ngày (${coachCfg.leaderboardTime || '23:30'})`,
          ok: sendRes.ok,
          statusMessage: sendRes.statusMessage,
        });
        stateDirty = true;
      }
    }
  }

  // 7. Recruitment v3 — New Idol 7-Day Bootcamp Tracker (alerts once for new idols with 0 LIVE after 48h!)
  const recCfgForBootcamp = loadRecruiterConfig();
  if (
    recCfgForBootcamp.newIdolOnboardingAlertEnabled !== false &&
    mgmtGid &&
    vnNow.minutesSinceMidnight >= 9 * 60 &&
    vnNow.minutesSinceMidnight < 21 * 60 &&
    Date.now() - lastRealtimeZaloFailTs >= 5 * 60_000
  ) {
    const recStateBoot = loadRecruiterState();
    const allDs = loadDatasets();
    const tracker = buildNewIdolOnboardingTracker(
      allDs,
      dataset.month,
      recStateBoot.onboardingAlertedIds || []
    );
    if (tracker.atRiskUnalerted.length > 0) {
      const bootMsg = buildNewIdolOnboardingAlertMessage(tracker.atRiskUnalerted, vnNow);
      if (bootMsg) {
        const sendRes = await sendRawZaloMessage(zCfg, bootMsg);
        if (sendRes.ok) {
          recStateBoot.onboardingAlertedIds = Array.from(
            new Set([
              ...(recStateBoot.onboardingAlertedIds || []),
              ...tracker.atRiskUnalerted.map((x) => x.creatorId.toLowerCase()),
            ])
          ).slice(-200);
          saveRecruiterState(recStateBoot);
        } else {
          lastRealtimeZaloFailTs = Date.now();
        }
      }
    }
  }

  // 8. Ecosystem Sync v4 — Contract Renewal Guard (from Port 8080 contract_days_left <= 60/30/14d -> Management Group)
  if (
    snapshot &&
    mgmtGid &&
    coachCfg.contractRenewalAlertEnabled !== false &&
    vnNow.minutesSinceMidnight >= 9 * 60 &&
    vnNow.minutesSinceMidnight < 21 * 60 &&
    Date.now() - lastRealtimeZaloFailTs >= 5 * 60_000
  ) {
    const ecoAudit = buildEcosystemSyncAudit({ dataset, snapshot });
    const contractRes = detectContractRenewalAlerts({
      audit: ecoAudit,
      config: coachCfg,
      state: coachState,
      vnNow,
    });
    for (const al of contractRes.alertsToSend.slice(0, 3)) {
      const sendRes = await sendRawZaloMessage(zCfg, al.message);
      if (sendRes.ok) {
        coachState.contractAlertedKeys = Array.from(
          new Set([...(coachState.contractAlertedKeys || []), al.dedupKey])
        ).slice(-300);
      } else {
        lastRealtimeZaloFailTs = Date.now();
      }
      coachState.history.unshift({
        id: `${Date.now()}_ctr_${Math.random().toString(36).slice(2, 5)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: 'contract_renewal',
        creatorId: al.creatorId,
        targetGroupId: mgmtGid,
        targetGroupName: mgmtGname,
        summary: al.summary,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage,
      });
      stateDirty = true;
      if (!sendRes.ok) break;
      await new Promise((r) => setTimeout(r, 900));
    }
  }

  if (stateDirty) {
    coachState.lastRunDate = vnNow.dateStr;
    saveCoachState(coachState);
  }
}

async function executeRealtimePoll(
  trigger: 'auto' | 'manual',
  options?: { bypassLoginCooldown?: boolean; dispatchAlerts?: boolean; forceFresh?: boolean }
): Promise<{
  ok: boolean;
  msg: string;
  alertsSent: number;
  state: IdolWebRealtimeState;
  snapshot: IdolRealtimeFeedSnapshot | null;
}> {
  const rtCfg = loadRealtimeConfig();
  const rtState = loadRealtimeState();
  const zCfg = loadZaloConfig();
  const vnNow = getVnTimeParts();

  if (!rtCfg.username.trim() || !String(rtCfg.pin || '').trim()) {
    return {
      ok: false,
      msg: 'Chưa cấu hình Tên đăng nhập & Mã PIN cho TikTok Idol Web (Port 8080).',
      alertsSent: 0,
      state: rtState,
      snapshot: null,
    };
  }

  const fetched = await fetchIdolWebRealtimeSnapshot(rtCfg, {
    forceFresh: options?.forceFresh,
    bypassLoginCooldown: options?.bypassLoginCooldown,
  });

  if (!fetched.ok || !fetched.snapshot) {
    rtState.lastStatus = fetched.authRequired ? 'auth_required' : 'error';
    rtState.lastMessage = fetched.msg;
    saveRealtimeState(rtState);
    return {
      ok: false,
      msg: fetched.msg,
      alertsSent: 0,
      state: rtState,
      snapshot: fetched.snapshot,
    };
  }

  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  // Update rolling 4-day VN calendar ledger (including pre-07:00 overlap capture) BEFORE evaluating alerts!
  rtState.dailyLedger = updateDailyRealtimeLedger(rtState.dailyLedger, fetched.snapshot, vnNow);
  const evaluated = evaluateRealtimeEventAlerts({
    dataset,
    snapshot: fetched.snapshot,
    config: rtCfg,
    state: rtState,
    vnNow,
  });

  rtState.lastStatus = 'ok';
  rtState.lastFetchAtVn = fetched.snapshot.fetchedAtVn;
  rtState.lastFetchTs = fetched.snapshot.fetchedAtTs;
  rtState.matchedCreatorsCount = evaluated.stats.matchedCreatorsCount;
  rtState.liveNowCount = evaluated.stats.liveNowCount;
  rtState.doneTodayCount = evaluated.stats.doneTodayCount;
  rtState.shortLiveRiskCount = evaluated.stats.shortLiveRiskCount;
  rtState.alertDate = vnNow.dateStr;
  rtState.lastMessage = `Đã kết nối Realtime (${fetched.snapshot.fetchedAtVn}): ${evaluated.stats.liveNowCount} đang LIVE · ${evaluated.stats.doneTodayCount} đã xong ≥ 60p · ${evaluated.stats.matchedCreatorsCount}/${dataset.creators.length} Idol khớp.`;

  let alertsSent = 0;
  const inQuiet = isWithinQuietHours(vnNow, rtCfg.quietHoursStart, rtCfg.quietHoursEnd);
  const zaloBackoffReady = Date.now() - lastRealtimeZaloFailTs >= 5 * 60_000;
  if (
    options?.dispatchAlerts &&
    !inQuiet &&
    zaloBackoffReady &&
    zCfg.targetGroupId.trim() &&
    evaluated.alerts.length > 0
  ) {
    const shortSet = new Set(rtState.alertedShortLiveIds);
    const nearSet = new Set(rtState.alertedNearTierKeys);
    for (const alert of evaluated.alerts.slice(0, 3)) {
      const sendRes = await sendRawZaloMessage(zCfg, alert.message);
      if (sendRes.ok) {
        alertsSent += 1;
        if (alert.kind === 'short_live_drop') shortSet.add(alert.dedupKey);
        if (alert.kind === 'near_tier_live') nearSet.add(alert.dedupKey);
      } else {
        lastRealtimeZaloFailTs = Date.now();
      }
      rtState.alertHistory.unshift({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
        kind: alert.kind,
        creatorId: alert.creatorId,
        summary: alert.summary,
        ok: sendRes.ok,
        statusMessage: sendRes.statusMessage,
      });
      if (!sendRes.ok) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    rtState.alertedShortLiveIds = Array.from(shortSet);
    rtState.alertedNearTierKeys = Array.from(nearSet);
    if (trigger === 'auto' && alertsSent > 0) {
      console.log(`[REALTIME 8080] ⚡ Đã gửi ${alertsSent} cảnh báo nóng Realtime vào Zalo!`);
    }
  }

  saveRealtimeState(rtState);
  return {
    ok: true,
    msg: rtState.lastMessage,
    alertsSent,
    state: rtState,
    snapshot: fetched.snapshot,
  };
}

async function runRealtimeSchedulerTick() {
  if (realtimeSchedulerBusy) return;
  realtimeSchedulerBusy = true;
  try {
    const rtCfg = loadRealtimeConfig();
    const vnNow = getVnTimeParts();
    if (!rtCfg.enabled || !rtCfg.username.trim() || !String(rtCfg.pin || '').trim()) {
      // Still allow end-of-month Card 3 sprint countdown even if Port 8080 realtime is off
      if (!isWithinQuietHours(vnNow, '00:30', '07:00')) {
        await runManagementCoachCycle(null, vnNow);
      }
      return;
    }

    const rtState = loadRealtimeState();
    const zCfg = loadZaloConfig();
    const inQuiet = isWithinQuietHours(vnNow, rtCfg.quietHoursStart, rtCfg.quietHoursEnd);

    // 1. Periodic lightweight ETag-304 poll:
    //    - Active hours: every pollIntervalSeconds (default 2m) with real-time alerts enabled.
    //    - Quiet hours (00:30–07:00 VN): SILENT read-only ledger poll every 10m (and guaranteed at 06:53–06:59 VN)
    //      with dispatchAlerts=false so late-night 00:00–06:59 overlap is ALWAYS captured with ZERO night Zalo spam!
    const elapsedMs = Date.now() - (rtState.lastFetchTs || 0);
    if (!inQuiet) {
      const intervalMs = Math.max(60, rtCfg.pollIntervalSeconds || 120) * 1000;
      if (elapsedMs >= intervalMs) {
        const pollOut = await executeRealtimePoll('auto', { dispatchAlerts: true });
        await runManagementCoachCycle(pollOut.snapshot, vnNow);
      } else {
        // Still evaluate time-bound Coach slots (e.g. final-7-days sprint countdown) using latest snapshot
        await runManagementCoachCycle(getCachedIdolWebSnapshot(), vnNow);
      }
    } else {
      const isPreUtcBoundaryWindow =
        vnNow.minutesSinceMidnight >= 6 * 60 + 53 && vnNow.minutesSinceMidnight < 7 * 60;
      const silentIntervalMs = isPreUtcBoundaryWindow ? 2 * 60_000 : 10 * 60_000;
      if (elapsedMs >= silentIntervalMs) {
        await executeRealtimePoll('auto', { dispatchAlerts: false });
      }
    }

    // 2. Daily Prime-Time Realtime Check (default 21:30 VN — 45-min window, max 3 retries with 3-min backoff!)
    if (primeTimeAttemptDate !== vnNow.dateStr) {
      primeTimeAttemptDate = vnNow.dateStr;
      primeTimeFailCountToday = 0;
    }
    const freshState = loadRealtimeState();
    if (
      rtCfg.primeTimeCheckEnabled &&
      zCfg.targetGroupId.trim() &&
      freshState.lastPrimeTimeCheckDate !== vnNow.dateStr &&
      primeTimeFailCountToday < 3
    ) {
      const targetMin = parseTimeToMinutes(rtCfg.primeTimeCheckTime || '21:30');
      const inPrimeWindow =
        vnNow.minutesSinceMidnight >= targetMin && vnNow.minutesSinceMidnight < targetMin + 45;
      const primeCooldownReady =
        primeTimeFailCountToday === 0 || Date.now() - lastPrimeTimeAttemptTs >= 3 * 60_000;
      if (inPrimeWindow && primeCooldownReady) {
        lastPrimeTimeAttemptTs = Date.now();
        const pollRes = await executeRealtimePoll('auto', {
          forceFresh: true,
          dispatchAlerts: false,
        });
        if (pollRes.ok && pollRes.snapshot) {
          const dataset = selectCurrentDatasetForRealtime(loadDatasets());
          const latestState = loadRealtimeState();
          const msg = buildPrimeTimeRealtimeCheckMessage({
            dataset,
            snapshot: pollRes.snapshot,
            vnNow,
            dailyLedger: latestState.dailyLedger,
          });
          if (msg) {
            const sendRes = await sendRawZaloMessage(zCfg, msg);
            latestState.alertHistory.unshift({
              id: `${Date.now()}_prime`,
              sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
              kind: 'prime_time_check',
              summary: `Điểm danh giờ vàng ${rtCfg.primeTimeCheckTime || '21:30'} (${pollRes.state.liveNowCount} đang LIVE · ${pollRes.state.doneTodayCount} đủ 60p)`,
              ok: sendRes.ok,
              statusMessage: sendRes.statusMessage,
            });
            if (sendRes.ok) {
              latestState.lastPrimeTimeCheckDate = vnNow.dateStr;
              primeTimeFailCountToday = 0;
              console.log(`[REALTIME 8080] ⏰ Đã gửi Điểm danh giờ vàng ${rtCfg.primeTimeCheckTime} vào Zalo!`);
            } else {
              primeTimeFailCountToday += 1;
              console.warn(
                `[REALTIME 8080] ⚠️ Điểm danh giờ vàng lần ${primeTimeFailCountToday}/3 thất bại: ${sendRes.statusMessage}`
              );
            }
            saveRealtimeState(latestState);
          } else {
            latestState.lastPrimeTimeCheckDate = vnNow.dateStr;
            saveRealtimeState(latestState);
          }
        } else {
          primeTimeFailCountToday += 1;
        }
      }
    }
  } catch (err) {
    console.warn('[REALTIME 8080] Poll error:', err instanceof Error ? err.message : String(err));
  } finally {
    realtimeSchedulerBusy = false;
  }
}

async function runSchedulerTick() {
  // Proactively ensure the current VN calendar month exists on Mùng 1 rollover (zero-touch!)
  try {
    loadDatasets();
  } catch {
    // ignore
  }
  // Run Zalo, Chrome & Realtime-8080 schedulers independently in parallel!
  await Promise.allSettled([
    runZaloSchedulerTick(),
    runChromeSchedulerTick(),
    runRealtimeSchedulerTick(),
  ]);
}

// ── Express HTTP Server ──
const app = express();
app.use(express.json({ limit: '15mb' }));

// Safe CORS + Chrome Private Network Access ONLY for Backstage Bookmarklet endpoint
app.use('/api/backstage', (req, res, next) => {
  const origin = req.headers.origin || '';
  if (
    origin === 'https://live-backstage.tiktok.com' ||
    origin.startsWith('http://127.0.0.1') ||
    origin.startsWith('http://localhost')
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  return next();
});

app.get('/api/health', (_req, res) => {
  const vnNow = getVnTimeParts();
  const zCfg = loadZaloConfig();
  const zState = loadZaloState();
  const bsCfg = loadBackstageConfig();
  const bsState = loadBackstageState();
  const wdCfg = loadWatchdogConfig();
  const wdState = loadWatchdogState();
  res.json({
    ok: true,
    service: 'tiktok-live-kpi-studio',
    port: PORT,
    vnTime: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    scheduleEnabled: zCfg.enabled,
    scheduleTime: zCfg.scheduleTime,
    eveningLiveReminderEnabled: zCfg.eveningLiveReminderEnabled !== false,
    eveningLiveReminderTime: zCfg.eveningLiveReminderTime || '19:00',
    targetGroupId: zCfg.targetGroupId,
    targetGroupName: zCfg.targetGroupName,
    lastAutoSentDate: zState.lastAutoSentDate,
    lastEveningReminderDate: zState.lastEveningReminderDate ?? null,
    failedAttemptsToday: zState.failedAttemptsToday,
    backstageAutoSyncEnabled: bsCfg.autoSyncEnabled,
    backstageSyncTime: bsCfg.syncTime,
    lastAutoSyncDate: bsState.lastAutoSyncDate,
    backstageLastStatus: bsState.lastStatus,
    watchdogEnabled: wdCfg.enabled,
    watchdogHealthScore: wdState.healthScore,
    recruiterEnabled: loadRecruiterConfig().enabled,
    recruiterDryRun: loadRecruiterConfig().dryRun,
    realtimeEnabled: loadRealtimeConfig().enabled,
    realtimeLastStatus: loadRealtimeState().lastStatus,
    realtimeLiveNowCount: loadRealtimeState().liveNowCount,
  });
});

app.get('/api/datasets', (_req, res) => {
  res.json({ ok: true, datasets: loadDatasets() });
});

app.put('/api/datasets', (req, res) => {
  const datasets = req.body?.datasets;
  if (!Array.isArray(datasets) || datasets.length === 0) {
    return res.status(400).json({ ok: false, msg: 'Dữ liệu datasets không hợp lệ' });
  }
  saveDatasets(datasets);
  return res.json({ ok: true, count: datasets.length });
});

// ── Backstage Sync Endpoints ──
app.get('/api/backstage/status', (_req, res) => {
  res.json({
    ok: true,
    config: loadBackstageConfig(),
    state: loadBackstageState(),
    vnTime: getVnTimeParts(),
  });
});

app.put('/api/backstage/config', (req, res) => {
  const cur = loadBackstageConfig();
  const p = req.body?.config ?? req.body ?? {};
  const next: BackstageSyncConfig = {
    ...cur,
    autoSyncEnabled:
      p.autoSyncEnabled !== undefined ? Boolean(p.autoSyncEnabled) : cur.autoSyncEnabled,
    explicitlyDisabled:
      p.autoSyncEnabled !== undefined ? !Boolean(p.autoSyncEnabled) : cur.explicitlyDisabled,
    syncTime:
      typeof p.syncTime === 'string' && /^\d{2}:\d{2}$/.test(p.syncTime)
        ? p.syncTime
        : cur.syncTime,
    backstageUrl:
      typeof p.backstageUrl === 'string' && p.backstageUrl.trim()
        ? p.backstageUrl.trim()
        : cur.backstageUrl,
    alertZaloOnAuthRequired:
      p.alertZaloOnAuthRequired !== undefined
        ? Boolean(p.alertZaloOnAuthRequired)
        : cur.alertZaloOnAuthRequired,
    headless: p.headless !== undefined ? Boolean(p.headless) : cur.headless,
    chromeProfileDir:
      typeof p.chromeProfileDir === 'string' && p.chromeProfileDir.trim()
        ? p.chromeProfileDir.trim()
        : cur.chromeProfileDir,
  };
  saveBackstageConfig(next);
  res.json({ ok: true, config: next, state: loadBackstageState() });
});

app.post('/api/backstage/sync', (req, res) => {
  const payload = req.body as BackstageSyncPayload;
  if (!payload || !Array.isArray(payload.creators) || payload.creators.length === 0) {
    return res.status(400).json({ ok: false, msg: 'Payload đồng bộ không có danh sách Idol.' });
  }
  try {
    const { log, datasets } = ingestBackstagePayload({
      ...payload,
      source: payload.source || 'bookmarklet',
      capturedAt: payload.capturedAt || new Date().toISOString(),
    });
    return res.json({
      ok: true,
      creatorsSynced: log.creatorsSynced,
      deltaDiamonds: log.deltaDiamonds,
      totalDiamonds: log.totalDiamonds,
      totalBonus: log.totalBonus,
      log,
      datasets,
      state: loadBackstageState(),
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      msg: `Lỗi xử lý dữ liệu đồng bộ: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
});

app.post('/api/backstage/run-chrome-sync', async (_req, res) => {
  const log = await executeChromeBackstageSync('chrome_manual');
  res.status(log.status === 'ok' ? 200 : 400).json({
    ok: log.status === 'ok',
    log,
    datasets: loadDatasets(),
    state: loadBackstageState(),
  });
});

app.post('/api/backstage/open-login', async (_req, res) => {
  const cfg = loadBackstageConfig();
  // Fire asynchronously so HTTP response returns immediately while Chrome window opens on VPS desktop
  openBackstageLoginSession(ROOT_DIR, cfg).catch((err) => {
    console.error('[BACKSTAGE LOGIN] Error:', err);
  });
  res.json({
    ok: true,
    msg: 'Đang mở cửa sổ Chrome trên màn hình Desktop của VPS. Anh hãy đăng nhập Backstage rồi đóng Chrome để lưu phiên!',
  });
});

// ── Watchdog (Notifications & Violation Center) Endpoints ──
app.get('/api/watchdog/status', (_req, res) => {
  res.json({
    ok: true,
    config: loadWatchdogConfig(),
    state: loadWatchdogState(),
    vnTime: getVnTimeParts(),
  });
});

app.put('/api/watchdog/config', (req, res) => {
  const cur = loadWatchdogConfig();
  const p = req.body?.config ?? req.body ?? {};
  const next: BackstageWatchdogConfig = {
    ...cur,
    enabled: p.enabled !== undefined ? Boolean(p.enabled) : cur.enabled,
    explicitlyDisabled: p.enabled !== undefined ? !Boolean(p.enabled) : cur.explicitlyDisabled,
    intervalMinutes:
      typeof p.intervalMinutes === 'number' && p.intervalMinutes >= 15
        ? Math.min(360, Math.round(p.intervalMinutes))
        : cur.intervalMinutes,
    quietHoursStart:
      typeof p.quietHoursStart === 'string' && /^\d{2}:\d{2}$/.test(p.quietHoursStart)
        ? p.quietHoursStart
        : cur.quietHoursStart,
    quietHoursEnd:
      typeof p.quietHoursEnd === 'string' && /^\d{2}:\d{2}$/.test(p.quietHoursEnd)
        ? p.quietHoursEnd
        : cur.quietHoursEnd,
    alertViolationsImmediate:
      p.alertViolationsImmediate !== undefined
        ? Boolean(p.alertViolationsImmediate)
        : cur.alertViolationsImmediate,
    alertAppealDeadline24h:
      p.alertAppealDeadline24h !== undefined
        ? Boolean(p.alertAppealDeadline24h)
        : cur.alertAppealDeadline24h,
    alertScoreDrop:
      p.alertScoreDrop !== undefined ? Boolean(p.alertScoreDrop) : cur.alertScoreDrop,
    alertNoticeViolation:
      p.alertNoticeViolation !== undefined
        ? Boolean(p.alertNoticeViolation)
        : cur.alertNoticeViolation,
    alertNoticeCreator:
      p.alertNoticeCreator !== undefined ? Boolean(p.alertNoticeCreator) : cur.alertNoticeCreator,
    alertNoticeOperation:
      p.alertNoticeOperation !== undefined
        ? Boolean(p.alertNoticeOperation)
        : cur.alertNoticeOperation,
  };
  saveWatchdogConfig(next);
  res.json({ ok: true, config: next, state: loadWatchdogState() });
});

app.post('/api/watchdog/scan-now', async (_req, res) => {
  const result = await executeWatchdogScan('manual');
  res.status(result.ok ? 200 : 400).json(result);
});

// ── Auto-Recruiter Endpoints (Smart Guardrailed Creator Inviter) ──
app.get('/api/recruiter/status', (_req, res) => {
  const cfg = loadRecruiterConfig();
  const state = loadRecruiterState();
  const datasets = loadDatasets();
  const activeDs = selectCurrentDatasetForRealtime(datasets);
  const onboarding = buildNewIdolOnboardingTracker(
    datasets,
    activeDs.month,
    state.onboardingAlertedIds || []
  );
  res.json({
    ok: true,
    config: cfg,
    state,
    onboardingTracker: onboarding.items,
    referralAnnouncementText: buildReferralAnnouncementMessage(cfg.contactZaloPhone),
    vnTime: getVnTimeParts(),
  });
});

app.put('/api/recruiter/config', (req, res) => {
  const cur = loadRecruiterConfig();
  const p = req.body?.config ?? req.body ?? {};
  const years = Number(p.contractYears);
  const next: AutoRecruiterConfig = {
    ...cur,
    enabled: p.enabled !== undefined ? Boolean(p.enabled) : cur.enabled,
    dryRun: p.dryRun !== undefined ? Boolean(p.dryRun) : cur.dryRun,
    contractYears: years === 1 || years === 2 || years === 3 ? years : cur.contractYears,
    language: typeof p.language === 'string' && p.language.trim() ? p.language.trim() : cur.language,
    includeExtraServices:
      p.includeExtraServices !== undefined ? Boolean(p.includeExtraServices) : cur.includeExtraServices,
    includeMonthlyPayment:
      p.includeMonthlyPayment !== undefined ? Boolean(p.includeMonthlyPayment) : cur.includeMonthlyPayment,
    maxInvitesPerDay:
      Number.isFinite(Number(p.maxInvitesPerDay)) && Number(p.maxInvitesPerDay) >= 1
        ? Math.min(50, Math.round(Number(p.maxInvitesPerDay)))
        : cur.maxInvitesPerDay,
    maxInvitesPerRun:
      Number.isFinite(Number(p.maxInvitesPerRun)) && Number(p.maxInvitesPerRun) >= 1
        ? Math.min(20, Math.round(Number(p.maxInvitesPerRun)))
        : cur.maxInvitesPerRun,
    outreachDiscoveryEnabled:
      p.outreachDiscoveryEnabled !== undefined
        ? Boolean(p.outreachDiscoveryEnabled)
        : cur.outreachDiscoveryEnabled,
    maxOutreachPerDay:
      Number.isFinite(Number(p.maxOutreachPerDay)) && Number(p.maxOutreachPerDay) >= 1
        ? Math.min(50, Math.round(Number(p.maxOutreachPerDay)))
        : cur.maxOutreachPerDay,
    maxOutreachPerRun:
      Number.isFinite(Number(p.maxOutreachPerRun)) && Number(p.maxOutreachPerRun) >= 1
        ? Math.min(20, Math.round(Number(p.maxOutreachPerRun)))
        : cur.maxOutreachPerRun,
    outreachMessageTemplate:
      typeof p.outreachMessageTemplate === 'string' && p.outreachMessageTemplate.trim()
        ? p.outreachMessageTemplate.trim()
        : cur.outreachMessageTemplate,
    scheduleTimes:
      Array.isArray(p.scheduleTimes) && p.scheduleTimes.length > 0
        ? p.scheduleTimes.filter((s: unknown) => typeof s === 'string' && /^\d{2}:\d{2}$/.test(s))
        : cur.scheduleTimes,
    requireVideos: p.requireVideos !== undefined ? Boolean(p.requireVideos) : cur.requireVideos,
    minFollowers:
      Number.isFinite(Number(p.minFollowers)) && Number(p.minFollowers) >= 0
        ? Math.round(Number(p.minFollowers))
        : cur.minFollowers,
    maxFollowers:
      Number.isFinite(Number(p.maxFollowers)) && Number(p.maxFollowers) >= 1000
        ? Math.min(200_000, Math.round(Number(p.maxFollowers)))
        : cur.maxFollowers,
    allowTrialLiveChallenge:
      p.allowTrialLiveChallenge !== undefined
        ? Boolean(p.allowTrialLiveChallenge)
        : cur.allowTrialLiveChallenge,
    // Always default to true unless explicitly toggled
    onlyStandardInvites:
      p.onlyStandardInvites !== undefined ? Boolean(p.onlyStandardInvites) : true,
    prioritizeAppliedLeads:
      p.prioritizeAppliedLeads !== undefined
        ? Boolean(p.prioritizeAppliedLeads)
        : cur.prioritizeAppliedLeads,
    autoAssignBeforeOutreach:
      p.autoAssignBeforeOutreach !== undefined
        ? Boolean(p.autoAssignBeforeOutreach)
        : cur.autoAssignBeforeOutreach,
    assignToAgent:
      typeof p.assignToAgent === 'string' && p.assignToAgent.trim()
        ? p.assignToAgent.trim()
        : cur.assignToAgent,
    alertZaloSummary:
      p.alertZaloSummary !== undefined ? Boolean(p.alertZaloSummary) : cur.alertZaloSummary,
    requireLiveActivity:
      p.requireLiveActivity !== undefined
        ? Boolean(p.requireLiveActivity)
        : cur.requireLiveActivity,
    contactZaloPhone:
      typeof p.contactZaloPhone === 'string'
        ? p.contactZaloPhone.trim()
        : cur.contactZaloPhone,
    includeZaloInIm:
      p.includeZaloInIm !== undefined ? Boolean(p.includeZaloInIm) : cur.includeZaloInIm,
    imReplyWatchdogEnabled:
      p.imReplyWatchdogEnabled !== undefined
        ? Boolean(p.imReplyWatchdogEnabled)
        : cur.imReplyWatchdogEnabled,
    imReplyScanIntervalMinutes:
      Number.isFinite(Number(p.imReplyScanIntervalMinutes)) &&
      Number(p.imReplyScanIntervalMinutes) >= 20
        ? Math.min(240, Math.round(Number(p.imReplyScanIntervalMinutes)))
        : cur.imReplyScanIntervalMinutes,
    newIdolOnboardingAlertEnabled:
      p.newIdolOnboardingAlertEnabled !== undefined
        ? Boolean(p.newIdolOnboardingAlertEnabled)
        : cur.newIdolOnboardingAlertEnabled,
    throughputUpgradedV2: true,
    recruiterV3Upgraded: true,
  };
  saveRecruiterConfig(next);
  res.json({
    ok: true,
    config: next,
    state: loadRecruiterState(),
    referralAnnouncementText: buildReferralAnnouncementMessage(next.contactZaloPhone),
  });
});

app.post('/api/recruiter/scan-im-replies', async (_req, res) => {
  const result = await executeImReplyWatchdogScan('manual');
  res.status(result.ok ? 200 : 400).json(result);
});

app.post('/api/recruiter/run-now', async (req, res) => {
  const dryRunOverride =
    req.body?.dryRun !== undefined ? Boolean(req.body.dryRun) : undefined;
  const result = await executeAutoRecruiterRun('manual', { dryRunOverride });
  res.status(result.ok ? 200 : 400).json(result);
});

app.post('/api/recruiter/clear-processed', (_req, res) => {
  const st = loadRecruiterState();
  st.processedUsernames = {};
  st.completedSlotsToday = [];
  saveRecruiterState(st);
  res.json({ ok: true, state: st });
});

// ── Zalo Report Endpoints ──
app.get('/api/zalo/config', (_req, res) => {
  const sanitized = sanitizeZaloConfigForClient(loadZaloConfig());
  res.json({
    ok: true,
    config: sanitized.config,
    authMeta: sanitized.authMeta,
    state: loadZaloState(),
    vnTime: getVnTimeParts(),
  });
});

app.put('/api/zalo/config', (req, res) => {
  const cur = loadZaloConfig();
  const patch = req.body?.config ?? req.body ?? {};
  const clearToken = Boolean(req.body?.clearGatewayToken || patch.clearGatewayToken);
  const incomingToken =
    typeof patch.zaloGatewayToken === 'string' ? patch.zaloGatewayToken.trim() : '';
  const nextToken = clearToken ? '' : incomingToken || cur.zaloGatewayToken || '';
  const nextAuthHeader =
    typeof patch.zaloGatewayAuthHeader === 'string' && patch.zaloGatewayAuthHeader.trim()
      ? patch.zaloGatewayAuthHeader.trim()
      : cur.zaloGatewayAuthHeader || DEFAULT_ZALO_GW_AUTH_HEADER;

  const authChanged =
    nextToken !== (cur.zaloGatewayToken || '') ||
    nextAuthHeader !== (cur.zaloGatewayAuthHeader || '');

  const next: ZaloReportConfig = {
    ...cur,
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
    explicitlyDisabled:
      patch.enabled !== undefined ? !Boolean(patch.enabled) : cur.explicitlyDisabled,
    scheduleTime:
      typeof patch.scheduleTime === 'string' && /^\d{2}:\d{2}$/.test(patch.scheduleTime)
        ? patch.scheduleTime
        : cur.scheduleTime,
    timezone: 'Asia/Ho_Chi_Minh',
    zaloGatewayUrl:
      typeof patch.zaloGatewayUrl === 'string' && patch.zaloGatewayUrl.trim()
        ? cleanGatewayUrl(patch.zaloGatewayUrl)
        : cur.zaloGatewayUrl,
    zaloGatewayAuthHeader: nextAuthHeader,
    zaloGatewayToken: nextToken,
    companyId:
      typeof patch.companyId === 'string' && patch.companyId.trim()
        ? patch.companyId.trim()
        : cur.companyId,
    targetGroupId:
      typeof patch.targetGroupId === 'string' ? patch.targetGroupId.trim() : cur.targetGroupId,
    targetGroupName:
      typeof patch.targetGroupName === 'string'
        ? patch.targetGroupName.trim()
        : cur.targetGroupName,
    reportMonth:
      typeof patch.reportMonth === 'string' && patch.reportMonth.trim()
        ? patch.reportMonth.trim()
        : cur.reportMonth,
    includeHealth: patch.includeHealth !== undefined ? Boolean(patch.includeHealth) : cur.includeHealth,
    includeAlerts: patch.includeAlerts !== undefined ? Boolean(patch.includeAlerts) : cur.includeAlerts,
    includeOpportunities:
      patch.includeOpportunities !== undefined
        ? Boolean(patch.includeOpportunities)
        : cur.includeOpportunities,
    includeTopYesterday:
      patch.includeTopYesterday !== undefined
        ? Boolean(patch.includeTopYesterday)
        : cur.includeTopYesterday,
    includeActionChecklist:
      patch.includeActionChecklist !== undefined
        ? Boolean(patch.includeActionChecklist)
        : cur.includeActionChecklist,
    autoMonthlyWrapOnDay1:
      patch.autoMonthlyWrapOnDay1 !== undefined
        ? Boolean(patch.autoMonthlyWrapOnDay1)
        : cur.autoMonthlyWrapOnDay1,
    eveningLiveReminderEnabled:
      patch.eveningLiveReminderEnabled !== undefined
        ? Boolean(patch.eveningLiveReminderEnabled)
        : cur.eveningLiveReminderEnabled !== false,
    eveningLiveReminderTime:
      typeof patch.eveningLiveReminderTime === 'string' &&
      /^\d{2}:\d{2}$/.test(patch.eveningLiveReminderTime)
        ? patch.eveningLiveReminderTime
        : cur.eveningLiveReminderTime || '19:00',
    dashboardUrl:
      typeof patch.dashboardUrl === 'string' ? patch.dashboardUrl.trim() : cur.dashboardUrl,
  };
  saveZaloConfig(next);

  // If auth credentials were updated, reset today's failed retry counters so scheduler can recover cleanly!
  if (authChanged) {
    const zState = loadZaloState();
    zState.failedAttemptsToday = 0;
    saveZaloState(zState);
    eveningReminderFailCountToday = 0;
  }

  const sanitized = sanitizeZaloConfigForClient(next);
  res.json({ ok: true, config: sanitized.config, authMeta: sanitized.authMeta });
});

app.get('/api/zalo/gateway-health', async (req, res) => {
  const cfg = loadZaloConfig();
  const url =
    typeof req.query.url === 'string' && req.query.url.trim()
      ? req.query.url.trim()
      : cfg.zaloGatewayUrl;
  const health = await checkZaloGatewayHealth(url, { cfg });
  res.json(health);
});

app.post('/api/zalo/gateway-health', async (req, res) => {
  const cfg = loadZaloConfig();
  const url =
    typeof req.body?.url === 'string' && req.body.url.trim()
      ? req.body.url.trim()
      : cfg.zaloGatewayUrl;
  const authHeader =
    typeof req.body?.authHeader === 'string' && req.body.authHeader.trim()
      ? req.body.authHeader.trim()
      : undefined;
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : undefined;
  const health = await checkZaloGatewayHealth(url, { cfg, authHeader, token });
  res.json(health);
});

app.get('/api/zalo/groups', async (req, res) => {
  const cfg = loadZaloConfig();
  const url =
    typeof req.query.url === 'string' && req.query.url.trim()
      ? req.query.url.trim()
      : cfg.zaloGatewayUrl;
  const companyId =
    typeof req.query.companyId === 'string' && req.query.companyId.trim()
      ? req.query.companyId.trim()
      : cfg.companyId;
  const refresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const result = await fetchZaloGroups(url, companyId, refresh, cfg);
  res.json(result);
});

app.post('/api/zalo/preview', async (req, res) => {
  const saved = loadZaloConfig();
  const incoming = req.body?.config || {};
  const cfg: ZaloReportConfig = {
    ...saved,
    ...incoming,
    zaloGatewayToken: incoming.zaloGatewayToken?.trim() || saved.zaloGatewayToken || '',
  };
  const forceReportType =
    req.body?.reportType === 'monthly_wrap'
      ? 'monthly_wrap'
      : req.body?.reportType === 'evening_live'
      ? 'evening_live'
      : req.body?.reportType === 'daily'
      ? 'daily'
      : undefined;
  const realtimeSnapshot =
    forceReportType !== 'monthly_wrap'
      ? (await getFreshRealtimeSnapshotIfEnabled()) ?? getCachedIdolWebSnapshot()
      : null;
  const realtimeDailyLedger = realtimeSnapshot ? loadRealtimeState().dailyLedger : undefined;
  const built = buildZaloReportMessage(loadDatasets(), cfg, {
    forceReportType,
    watchdogSummary: buildWatchdogDailySummary(),
    realtimeSnapshot,
    realtimeDailyLedger,
    trialStuckUsernames: loadRecruiterState().seenTrialStuckUsernames,
  });
  res.json({ ok: true, ...built });
});

// ── Realtime Idol Overlay Endpoints (Read-Only link to TikTok Idol Web Port 8080) ──
app.get('/api/realtime/status', (_req, res) => {
  const cfg = loadRealtimeConfig();
  const sanitized = sanitizeRealtimeConfigForClient(cfg);
  const state = loadRealtimeState();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const liveSummary = buildRealtimeUiSummary(dataset, getCachedIdolWebSnapshot(), state.dailyLedger);
  res.json({
    ok: true,
    config: sanitized.config,
    authMeta: sanitized.authMeta,
    state: { ...state, dailyLedger: undefined },
    liveSummary,
    vnTime: getVnTimeParts(),
  });
});

app.put('/api/realtime/config', async (req, res) => {
  const cur = loadRealtimeConfig();
  const p = req.body?.config ?? req.body ?? {};
  const clearPin = Boolean(req.body?.clearPin || p.clearPin);
  const incomingPin = typeof p.pin === 'string' ? p.pin.trim() : '';
  const nextPin = clearPin ? '' : incomingPin || cur.pin || '';
  const nextUsername = typeof p.username === 'string' ? p.username.trim() : cur.username;
  const nextBaseUrl =
    typeof p.baseUrl === 'string' && p.baseUrl.trim()
      ? p.baseUrl.trim().replace(/\/+$/, '')
      : cur.baseUrl;

  const credsChanged =
    nextBaseUrl !== cur.baseUrl ||
    nextUsername !== cur.username ||
    nextPin !== (cur.pin || '');

  const next: IdolWebRealtimeConfig = {
    ...cur,
    enabled: p.enabled !== undefined ? Boolean(p.enabled) : cur.enabled,
    baseUrl: nextBaseUrl,
    username: nextUsername,
    pin: nextPin,
    companyId: typeof p.companyId === 'string' ? p.companyId.trim() : cur.companyId,
    pollIntervalSeconds:
      Number.isFinite(Number(p.pollIntervalSeconds)) && Number(p.pollIntervalSeconds) >= 60
        ? Math.min(900, Math.round(Number(p.pollIntervalSeconds)))
        : cur.pollIntervalSeconds,
    alertShortLiveDrop:
      p.alertShortLiveDrop !== undefined ? Boolean(p.alertShortLiveDrop) : cur.alertShortLiveDrop,
    shortLiveMinMinutes:
      Number.isFinite(Number(p.shortLiveMinMinutes)) && Number(p.shortLiveMinMinutes) >= 10
        ? Math.min(55, Math.round(Number(p.shortLiveMinMinutes)))
        : cur.shortLiveMinMinutes,
    shortLiveGraceSeconds:
      Number.isFinite(Number(p.shortLiveGraceSeconds)) && Number(p.shortLiveGraceSeconds) >= 60
        ? Math.min(900, Math.round(Number(p.shortLiveGraceSeconds)))
        : cur.shortLiveGraceSeconds,
    alertNearTierInLive:
      p.alertNearTierInLive !== undefined
        ? Boolean(p.alertNearTierInLive)
        : cur.alertNearTierInLive,
    nearTierGapDiamonds:
      Number.isFinite(Number(p.nearTierGapDiamonds)) && Number(p.nearTierGapDiamonds) >= 500
        ? Math.min(50_000, Math.round(Number(p.nearTierGapDiamonds)))
        : cur.nearTierGapDiamonds,
    primeTimeCheckEnabled:
      p.primeTimeCheckEnabled !== undefined
        ? Boolean(p.primeTimeCheckEnabled)
        : cur.primeTimeCheckEnabled,
    primeTimeCheckTime:
      typeof p.primeTimeCheckTime === 'string' && /^\d{2}:\d{2}$/.test(p.primeTimeCheckTime)
        ? p.primeTimeCheckTime
        : cur.primeTimeCheckTime,
    quietHoursStart:
      typeof p.quietHoursStart === 'string' && /^\d{2}:\d{2}$/.test(p.quietHoursStart)
        ? p.quietHoursStart
        : cur.quietHoursStart,
    quietHoursEnd:
      typeof p.quietHoursEnd === 'string' && /^\d{2}:\d{2}$/.test(p.quietHoursEnd)
        ? p.quietHoursEnd
        : cur.quietHoursEnd,
  };

  if (credsChanged) {
    resetIdolWebSessionCache();
  }
  saveRealtimeConfig(next);

  let pollMsg = '';
  let pollOk = true;
  if (req.body?.connectNow && next.username.trim() && String(next.pin || '').trim()) {
    const pollRes = await executeRealtimePoll('manual', {
      bypassLoginCooldown: true,
      forceFresh: true,
      dispatchAlerts: false,
    });
    pollOk = pollRes.ok;
    pollMsg = pollRes.msg;
  }

  const sanitized = sanitizeRealtimeConfigForClient(next);
  const latestSt = loadRealtimeState();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  res.json({
    ok: pollOk,
    msg: pollMsg || 'Đã lưu cấu hình Realtime TikTok Idol Web.',
    config: sanitized.config,
    authMeta: sanitized.authMeta,
    state: { ...latestSt, dailyLedger: undefined },
    liveSummary: buildRealtimeUiSummary(dataset, getCachedIdolWebSnapshot(), latestSt.dailyLedger),
  });
});

app.post('/api/realtime/poll-now', async (req, res) => {
  const dispatchAlerts = Boolean(req.body?.dispatchAlerts);
  const result = await executeRealtimePoll('manual', {
    bypassLoginCooldown: true,
    forceFresh: true,
    dispatchAlerts,
  });
  const cfg = loadRealtimeConfig();
  const sanitized = sanitizeRealtimeConfigForClient(cfg);
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  res.status(result.ok ? 200 : 400).json({
    ok: result.ok,
    msg: result.msg,
    alertsSent: result.alertsSent,
    authMeta: sanitized.authMeta,
    state: { ...result.state, dailyLedger: undefined },
    liveSummary: buildRealtimeUiSummary(dataset, result.snapshot, result.state.dailyLedger),
  });
});

app.post('/api/realtime/send-prime-check', async (_req, res) => {
  const zCfg = loadZaloConfig();
  if (!zCfg.targetGroupId.trim()) {
    return res.status(400).json({ ok: false, msg: 'Chưa cấu hình Nhóm Zalo nhận báo cáo.' });
  }
  const pollRes = await executeRealtimePoll('manual', {
    bypassLoginCooldown: true,
    forceFresh: true,
    dispatchAlerts: false,
  });
  if (!pollRes.ok || !pollRes.snapshot) {
    return res.status(400).json({ ok: false, msg: pollRes.msg });
  }
  const vnNow = getVnTimeParts();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const stNow = loadRealtimeState();
  const msg = buildPrimeTimeRealtimeCheckMessage({
    dataset,
    snapshot: pollRes.snapshot,
    vnNow,
    dailyLedger: stNow.dailyLedger,
  });
  if (!msg) {
    return res.json({
      ok: true,
      msg: 'Tất cả Idol ưu tiên hiện đang ON LIVE hoặc đã hoàn thành ≥ 60 phút hôm nay — không cần nhắc thêm!',
      state: loadRealtimeState(),
    });
  }
  const sendRes = await sendRawZaloMessage(zCfg, msg);
  const st = loadRealtimeState();
  st.alertHistory.unshift({
    id: `${Date.now()}_prime_manual`,
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    kind: 'prime_time_check',
    summary: `Gửi tay Điểm danh giờ vàng Realtime (${st.liveNowCount} đang LIVE · ${st.doneTodayCount} đủ 60p)`,
    ok: sendRes.ok,
    statusMessage: sendRes.statusMessage,
  });
  saveRealtimeState(st);
  return res.status(sendRes.ok ? 200 : 400).json({
    ok: sendRes.ok,
    msg: sendRes.statusMessage,
    messagePreview: msg,
    state: st,
  });
});

app.post('/api/zalo/send-now', async (req, res) => {
  const saved = loadZaloConfig();
  const incoming = req.body?.config || {};
  const cfg: ZaloReportConfig = {
    ...saved,
    ...incoming,
    zaloGatewayAuthHeader:
      (typeof incoming.zaloGatewayAuthHeader === 'string' && incoming.zaloGatewayAuthHeader.trim()) ||
      saved.zaloGatewayAuthHeader ||
      DEFAULT_ZALO_GW_AUTH_HEADER,
    zaloGatewayToken:
      (typeof incoming.zaloGatewayToken === 'string' && incoming.zaloGatewayToken.trim()) ||
      saved.zaloGatewayToken ||
      '',
  };
  const forceReportType =
    req.body?.reportType === 'monthly_wrap'
      ? 'monthly_wrap'
      : req.body?.reportType === 'evening_live'
      ? 'evening_live'
      : req.body?.reportType === 'daily'
      ? 'daily'
      : undefined;

  const log = await dispatchZaloReport(cfg, 'manual_test', {
    forceReportType,
    customMessage: typeof req.body?.customMessage === 'string' ? req.body.customMessage : undefined,
  });

  const state = loadZaloState();
  state.history.unshift(log);
  saveZaloState(state);

  res.status(log.ok ? 200 : 400).json({ ok: log.ok, log, state });
});

// ── Management Coach & Bonus Optimizer Endpoints (Features ①②③④) ──
app.get('/api/coach/status', (_req, res) => {
  const vnNow = getVnTimeParts();
  const coachCfg = loadCoachConfig();
  const coachState = loadCoachState();
  const zCfg = loadZaloConfig();
  const rtState = loadRealtimeState();
  const snapshot = getCachedIdolWebSnapshot();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const rtIndex = indexRealtimeRecords(snapshot, 60 * 60_000);
  const reconciled = rtIndex.fresh
    ? reconcileDatasetWithRealtime(dataset, rtIndex.byId, {
        dailyLedger: rtState.dailyLedger,
        fetchedAtVn: snapshot?.fetchedAtVn,
      })
    : null;
  const effDataset = reconciled ? reconciled.dataset : dataset;
  const keepVsBounce = buildTierKeepVsBounceAnalysis(effDataset);
  const absentRes = snapshot
    ? detectPillarAbsentAlerts({
        dataset: effDataset,
        snapshot,
        config: coachCfg,
        state: coachState,
        vnNow,
      })
    : { allAbsentPillars: [], alertsToSend: [] };
  const mappedIdols = resolveMappedIdolPrivateGroups({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    coachConfig: coachCfg,
    managementGroupId: zCfg.targetGroupId,
  });
  const sprintPreview = buildFinalSprintCountdownMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow,
  });
  const xray = buildAgencyXRayReport({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    coachConfig: coachCfg,
  });
  const primeStagePreview = buildPrimeTimeStageAndPkMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow,
  });
  const leaderboardPreview = buildDailyKcLeaderboardMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow,
  });
  const ecosystemAudit = buildEcosystemSyncAudit({
    dataset: effDataset,
    snapshot,
    mappedPrivateGroups: mappedIdols,
  });

  res.json({
    ok: true,
    config: coachCfg,
    state: {
      ...coachState,
      knownCreatorMilestones: undefined,
    },
    strategy: {
      keepVsBounce,
      absentPillars: absentRes.allAbsentPillars,
      mappedIdols,
      sprintPreview,
      reconciliationLine: reconciled?.meta.summaryLine || null,
      xray,
      primeStagePreview,
      leaderboardPreview,
      ecosystemAudit,
    },
    vnTime: vnNow,
  });
});

app.put('/api/coach/config', (req, res) => {
  const cur = loadCoachConfig();
  const p = req.body?.config ?? req.body ?? {};
  const next: ManagementCoachConfig = {
    ...cur,
    alertPillarAbsentEnabled:
      p.alertPillarAbsentEnabled !== undefined
        ? Boolean(p.alertPillarAbsentEnabled)
        : cur.alertPillarAbsentEnabled,
    pillarAbsentDaysThreshold:
      Number.isFinite(Number(p.pillarAbsentDaysThreshold)) && Number(p.pillarAbsentDaysThreshold) >= 2
        ? Math.min(7, Math.round(Number(p.pillarAbsentDaysThreshold)))
        : cur.pillarAbsentDaysThreshold,
    includeKeepVsBounceInMorning:
      p.includeKeepVsBounceInMorning !== undefined
        ? Boolean(p.includeKeepVsBounceInMorning)
        : cur.includeKeepVsBounceInMorning,
    sprintCountdownEnabled:
      p.sprintCountdownEnabled !== undefined
        ? Boolean(p.sprintCountdownEnabled)
        : cur.sprintCountdownEnabled,
    sprintCountdownTimes:
      Array.isArray(p.sprintCountdownTimes) && p.sprintCountdownTimes.length > 0
        ? p.sprintCountdownTimes.filter((t: unknown) => typeof t === 'string' && /^\d{2}:\d{2}$/.test(t))
        : cur.sprintCountdownTimes,
    sprintStartDayFromEnd:
      Number.isFinite(Number(p.sprintStartDayFromEnd)) && Number(p.sprintStartDayFromEnd) >= 3
        ? Math.min(15, Math.round(Number(p.sprintStartDayFromEnd)))
        : cur.sprintStartDayFromEnd,
    directIdolCoachingEnabled:
      p.directIdolCoachingEnabled !== undefined
        ? Boolean(p.directIdolCoachingEnabled)
        : cur.directIdolCoachingEnabled,
    enabledIdolIds: Array.isArray(p.enabledIdolIds)
      ? Array.from(new Set(p.enabledIdolIds.map((x: unknown) => normalizeIdolHandle(x)).filter(Boolean)))
      : cur.enabledIdolIds,
    idolGroupOverrides:
      p.idolGroupOverrides && typeof p.idolGroupOverrides === 'object'
        ? (p.idolGroupOverrides as ManagementCoachConfig['idolGroupOverrides'])
        : cur.idolGroupOverrides,
    personalShortLiveRescue:
      p.personalShortLiveRescue !== undefined
        ? Boolean(p.personalShortLiveRescue)
        : cur.personalShortLiveRescue,
    personalDailyGoalReminder:
      p.personalDailyGoalReminder !== undefined
        ? Boolean(p.personalDailyGoalReminder)
        : cur.personalDailyGoalReminder,
    personalReminderTime:
      typeof p.personalReminderTime === 'string' && /^\d{2}:\d{2}$/.test(p.personalReminderTime)
        ? p.personalReminderTime
        : cur.personalReminderTime,
    personalMilestoneCongrats:
      p.personalMilestoneCongrats !== undefined
        ? Boolean(p.personalMilestoneCongrats)
        : cur.personalMilestoneCongrats,
    liveStruggleAlertEnabled:
      p.liveStruggleAlertEnabled !== undefined
        ? Boolean(p.liveStruggleAlertEnabled)
        : cur.liveStruggleAlertEnabled,
    liveStruggleMinMinutes:
      Number.isFinite(Number(p.liveStruggleMinMinutes)) && Number(p.liveStruggleMinMinutes) >= 15
        ? Math.min(180, Math.round(Number(p.liveStruggleMinMinutes)))
        : cur.liveStruggleMinMinutes,
    liveStruggleMaxKc:
      Number.isFinite(Number(p.liveStruggleMaxKc)) && Number(p.liveStruggleMaxKc) >= 10
        ? Math.min(5000, Math.round(Number(p.liveStruggleMaxKc)))
        : cur.liveStruggleMaxKc,
    liveStruggleMinViewers:
      Number.isFinite(Number(p.liveStruggleMinViewers)) && Number(p.liveStruggleMinViewers) >= 1
        ? Math.min(50, Math.round(Number(p.liveStruggleMinViewers)))
        : cur.liveStruggleMinViewers,
    primeStageAlertEnabled:
      p.primeStageAlertEnabled !== undefined
        ? Boolean(p.primeStageAlertEnabled)
        : cur.primeStageAlertEnabled,
    primeStageTimes:
      Array.isArray(p.primeStageTimes) && p.primeStageTimes.length > 0
        ? p.primeStageTimes.filter((t: unknown) => typeof t === 'string' && /^\d{2}:\d{2}$/.test(t))
        : cur.primeStageTimes,
    leaderboardEnabled:
      p.leaderboardEnabled !== undefined
        ? Boolean(p.leaderboardEnabled)
        : cur.leaderboardEnabled,
    leaderboardGroupId:
      typeof p.leaderboardGroupId === 'string'
        ? p.leaderboardGroupId.trim()
        : cur.leaderboardGroupId,
    leaderboardGroupName:
      typeof p.leaderboardGroupName === 'string'
        ? p.leaderboardGroupName.trim()
        : cur.leaderboardGroupName,
    leaderboardTime:
      typeof p.leaderboardTime === 'string' && /^\d{2}:\d{2}$/.test(p.leaderboardTime)
        ? p.leaderboardTime
        : cur.leaderboardTime,
    contractRenewalAlertEnabled:
      p.contractRenewalAlertEnabled !== undefined
        ? Boolean(p.contractRenewalAlertEnabled)
        : cur.contractRenewalAlertEnabled,
    forwardViolationToIdolEnabled:
      p.forwardViolationToIdolEnabled !== undefined
        ? Boolean(p.forwardViolationToIdolEnabled)
        : cur.forwardViolationToIdolEnabled,
  };
  saveCoachConfig(next);
  res.json({ ok: true, config: next });
});

app.post('/api/coach/send-sprint-now', async (_req, res) => {
  const zCfg = loadZaloConfig();
  if (!zCfg.targetGroupId.trim()) {
    return res.status(400).json({ ok: false, msg: 'Chưa cấu hình Nhóm Zalo Quản lý.' });
  }
  const vnNow = getVnTimeParts();
  const snapshot = await getFreshRealtimeSnapshotIfEnabled();
  const rtState = loadRealtimeState();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const msg = buildFinalSprintCountdownMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow,
  });
  const sendRes = await sendRawZaloMessage(zCfg, msg);
  const st = loadCoachState();
  st.history.unshift({
    id: `${Date.now()}_spr_manual`,
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    kind: 'sprint_countdown',
    targetGroupId: zCfg.targetGroupId,
    targetGroupName: zCfg.targetGroupName || zCfg.targetGroupId,
    summary: 'Gửi tay Chiến lược Kéo/Buông & Đếm ngược Quỹ 3',
    ok: sendRes.ok,
    statusMessage: sendRes.statusMessage,
  });
  saveCoachState(st);
  return res.status(sendRes.ok ? 200 : 400).json({
    ok: sendRes.ok,
    msg: sendRes.statusMessage,
    messagePreview: msg,
    state: { ...st, knownCreatorMilestones: undefined },
  });
});

app.post('/api/coach/send-idol-test', async (req, res) => {
  const creatorId = normalizeIdolHandle(req.body?.creatorId);
  if (!creatorId) {
    return res.status(400).json({ ok: false, msg: 'Thiếu creatorId cần gửi thử.' });
  }
  const zCfg = loadZaloConfig();
  const coachCfg = loadCoachConfig();
  const rtState = loadRealtimeState();
  const snapshot = (await getFreshRealtimeSnapshotIfEnabled()) ?? getCachedIdolWebSnapshot();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const mapped = resolveMappedIdolPrivateGroups({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    coachConfig: coachCfg,
    managementGroupId: zCfg.targetGroupId,
  });
  const target = mapped.find((m) => m.creatorId === creatorId);
  if (!target || !target.isSafePrivateGroup || !target.groupId) {
    return res.status(400).json({
      ok: false,
      msg: target?.unsafeReason || 'Idol này chưa có nhóm Zalo riêng an toàn (không gửi vào nhóm chung).',
    });
  }
  const customText =
    typeof req.body?.customMessage === 'string' && req.body.customMessage.trim()
      ? req.body.customMessage.trim().replace(/\$[\d.,]+/g, '').replace(/\$/g, '')
      : target.sampleMessage;
  const sendRes = await sendRawZaloMessage(zCfg, customText, {
    groupId: target.groupId,
    groupName: target.groupName,
  });
  const vnNow = getVnTimeParts();
  const st = loadCoachState();
  st.history.unshift({
    id: `${Date.now()}_per_test`,
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    kind: 'personal_daily_goal',
    creatorId: target.displayId,
    targetGroupId: target.groupId,
    targetGroupName: target.groupName,
    summary: `Gửi thử nhóm riêng @${target.displayId} (${target.groupName})`,
    ok: sendRes.ok,
    statusMessage: sendRes.statusMessage,
  });
  saveCoachState(st);
  return res.status(sendRes.ok ? 200 : 400).json({
    ok: sendRes.ok,
    msg: sendRes.statusMessage,
    state: { ...st, knownCreatorMilestones: undefined },
  });
});

app.post('/api/coach/send-prime-stage-now', async (_req, res) => {
  const zCfg = loadZaloConfig();
  if (!zCfg.targetGroupId.trim()) {
    return res.status(400).json({ ok: false, msg: 'Chưa cấu hình Nhóm Zalo Quản lý.' });
  }
  const vnNow = getVnTimeParts();
  const snapshot = (await getFreshRealtimeSnapshotIfEnabled()) ?? getCachedIdolWebSnapshot();
  const rtState = loadRealtimeState();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const msg = buildPrimeTimeStageAndPkMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow,
  });
  const sendRes = await sendRawZaloMessage(zCfg, msg);
  const st = loadCoachState();
  st.history.unshift({
    id: `${Date.now()}_pk_manual`,
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    kind: 'prime_stage_pk',
    targetGroupId: zCfg.targetGroupId,
    targetGroupName: zCfg.targetGroupName || zCfg.targetGroupId,
    summary: 'Gửi tay Điểm danh Giờ Vàng & Gợi ý ghép PK',
    ok: sendRes.ok,
    statusMessage: sendRes.statusMessage,
  });
  saveCoachState(st);
  return res.status(sendRes.ok ? 200 : 400).json({
    ok: sendRes.ok,
    msg: sendRes.statusMessage,
    messagePreview: msg,
    state: { ...st, knownCreatorMilestones: undefined },
  });
});

app.post('/api/coach/send-leaderboard-now', async (req, res) => {
  const zCfg = loadZaloConfig();
  const coachCfg = loadCoachConfig();
  const targetGroupId = String(req.body?.targetGroupId || coachCfg.leaderboardGroupId || '').trim();
  const targetGroupName = String(
    req.body?.targetGroupName || coachCfg.leaderboardGroupName || targetGroupId
  ).trim();
  if (!targetGroupId) {
    return res.status(400).json({
      ok: false,
      msg: 'Vui lòng nhập Group ID nhóm Zalo cộng đồng Idol (hoặc nhóm muốn gửi Bảng Đua Top) trước khi gửi!',
    });
  }
  const vnNow = getVnTimeParts();
  const snapshot = (await getFreshRealtimeSnapshotIfEnabled()) ?? getCachedIdolWebSnapshot();
  const rtState = loadRealtimeState();
  const dataset = selectCurrentDatasetForRealtime(loadDatasets());
  const msg = buildDailyKcLeaderboardMessage({
    dataset,
    snapshot,
    dailyLedger: rtState.dailyLedger,
    vnNow,
  });
  if (msg.includes('$')) {
    return res.status(500).json({ ok: false, msg: 'Lỗi khóa an toàn: phát hiện ký tự USD trong bảng đua top.' });
  }
  const sendRes = await sendRawZaloMessage(zCfg, msg, {
    groupId: targetGroupId,
    groupName: targetGroupName,
  });
  const st = loadCoachState();
  st.history.unshift({
    id: `${Date.now()}_lb_manual`,
    sentAtVn: `${vnNow.displayDate} ${vnNow.fullTimeStr}`,
    kind: 'daily_leaderboard',
    targetGroupId,
    targetGroupName,
    summary: `Gửi tay Bảng Đua Top KC → ${targetGroupName}`,
    ok: sendRes.ok,
    statusMessage: sendRes.statusMessage,
  });
  saveCoachState(st);
  return res.status(sendRes.ok ? 200 : 400).json({
    ok: sendRes.ok,
    msg: sendRes.statusMessage,
    messagePreview: msg,
    state: { ...st, knownCreatorMilestones: undefined },
  });
});

// Serve built React frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  const vnNow = getVnTimeParts();
  console.log('===============================================================');
  console.log(`🚀 TikTok LIVE KPI Studio Server running on http://${HOST}:${PORT}`);
  console.log(`🕒 Giờ Việt Nam: ${vnNow.displayDate} ${vnNow.fullTimeStr} (Asia/Ho_Chi_Minh)`);
  console.log(`📁 Data Dir: ${DATA_DIR}`);
  console.log(`📱 Shared Zalo Gateway (read/send only): ${loadZaloConfig().zaloGatewayUrl}`);
  console.log(
    `🔄 Backstage Auto-Sync: ${loadBackstageConfig().autoSyncEnabled ? `ON (${loadBackstageConfig().syncTime} VN)` : 'OFF'}`
  );
  console.log('===============================================================');

  setInterval(() => {
    runSchedulerTick().catch(() => {});
  }, 30_000);
  runSchedulerTick().catch(() => {});
});
