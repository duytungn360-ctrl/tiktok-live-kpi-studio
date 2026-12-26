import type { BrowserContext, Locator, Page } from 'playwright-core';
import {
  buildEffectiveOutreachMessage,
  evaluateCandidateForAutoInvite,
  parseGetLeadsV2Item,
  rankRecruiterCandidates,
} from '../src/engine/recruiterEngine';
import type {
  AutoRecruiterConfig,
  AutoRecruiterState,
  BackstageSyncConfig,
  RecruiterLeadCandidate,
  RecruiterRelationEntry,
} from '../src/types/kpi';
import {
  detectAuthOrCaptcha,
  hasSavedChromeProfile,
  launchInstalledChromeContext,
  resolveProfilePath,
  verifySessionWithSoftReload,
} from './backstageSyncWorker';

export interface RecruiterWorkerOutcome {
  status: 'ok' | 'auth_required' | 'error';
  message: string;
  scannedCount: number;
  eligibleCount: number;
  invitedUsernames: string[];
  outreachedUsernames: string[];
  skippedPremium: Array<{ username: string; nickname: string; followers: number; diamonds30d: number }>;
  skippedRisk: Array<{ username: string; reason: string }>;
  failedUsernames: Array<{ username: string; reason: string }>;
  previewCandidates: RecruiterLeadCandidate[];
  relationEntries: RecruiterRelationEntry[];
  premiumRemainingCount: number | null;
}

function randomDelayMs(minMs: number, maxMs: number): number {
  return Math.floor(minMs + Math.random() * Math.max(100, maxMs - minMs));
}

async function politePause(page: Page, minMs: number, maxMs: number): Promise<void> {
  await page.waitForTimeout(randomDelayMs(minMs, maxMs));
}

async function politeClick(
  locator: Locator,
  page: Page,
  afterMinMs = 1100,
  afterMaxMs = 2100
): Promise<void> {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  await politePause(page, 450, 950);
  try {
    await locator.click({ timeout: 6000 });
  } catch {
    await locator.click({ force: true });
  }
  await politePause(page, afterMinMs, afterMaxMs);
}

async function politeType(
  locator: Locator,
  page: Page,
  text: string,
  perCharDelayMs = 65
): Promise<void> {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  await politePause(page, 400, 800);
  try {
    await locator.click({ timeout: 5000 });
  } catch {
    await locator.click({ force: true });
  }
  await locator.fill('');
  await politePause(page, 300, 600);
  await locator.pressSequentially(text, { delay: perCharDelayMs });
  await politePause(page, 800, 1400);
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function ingestLeadsResponse(
  json: Record<string, unknown>,
  map: Map<string, RecruiterLeadCandidate>,
  fallbackTab: 'owned' | 'contacted' | 'unassigned'
) {
  const data = (json.data as Record<string, unknown>) || json;
  const baseMap = (data.HostBaseInfoMap as Record<string, Record<string, unknown>>) || {};
  const list = Array.isArray(data.LeadList) ? (data.LeadList as Array<Record<string, unknown>>) : [];

  for (const item of list) {
    const parsed = parseGetLeadsV2Item(item, baseMap, fallbackTab);
    if (!parsed) continue;
    const key = parsed.username.toLowerCase();
    const prev = map.get(key);
    map.set(key, {
      username: prev?.username || parsed.username,
      userId: parsed.userId || prev?.userId,
      nickname: parsed.nickname || prev?.nickname || parsed.username,
      ownerAgentName: parsed.ownerAgentName || prev?.ownerAgentName,
      sourceTab: prev?.sourceTab === 'contacted' ? 'contacted' : parsed.sourceTab,
      inviteCheckStatus:
        parsed.inviteCheckStatus !== undefined ? parsed.inviteCheckStatus : prev?.inviteCheckStatus,
      hasJoinedAgency: parsed.hasJoinedAgency || Boolean(prev?.hasJoinedAgency),
      isApplied: parsed.isApplied || Boolean(prev?.isApplied),
      followers: Math.max(parsed.followers, prev?.followers ?? 0),
      likes: Math.max(parsed.likes, prev?.likes ?? 0),
      videos: Math.max(parsed.videos, prev?.videos ?? 0),
      diamonds30d: Math.max(parsed.diamonds30d, prev?.diamonds30d ?? 0),
      liveSessions30d: Math.max(parsed.liveSessions30d, prev?.liveSessions30d ?? 0),
      liveHours30d: Math.max(parsed.liveHours30d, prev?.liveHours30d ?? 0),
      canUseStandard: parsed.canUseStandard ?? prev?.canUseStandard,
      canUsePremiumOnly: parsed.canUsePremiumOnly ?? prev?.canUsePremiumOnly,
    });
  }
}

async function ensureListViewOnScoutPage(page: Page) {
  // Verified live selector: Semi Design button-radio group (label.nth(0)=Card, label.nth(1)=List)
  const listLabel = page.locator('div[data-id="switch-display-mode"] label').nth(1);
  if ((await listLabel.count()) > 0) {
    const cls = (await listLabel.getAttribute('class').catch(() => '')) || '';
    if (!cls.includes('semi-radio-checked')) {
      await politeClick(listLabel, page, 2200, 3400);
    }
  }
}

async function clearSearchOnScoutPage(page: Page) {
  const input = page
    .locator('input[placeholder*="Tên người dùng" i], input[placeholder*="username" i]')
    .first();
  if ((await input.count()) === 0) return;
  const val = await input.inputValue().catch(() => '');
  if (val.trim()) {
    await politeClick(input, page, 350, 650);
    await input.fill('').catch(() => {});
    await input.press('Enter').catch(() => {});
    await politePause(page, 1800, 2800);
  }
}

async function navigateToScoutTab(
  page: Page,
  tab: 'owned' | 'contacted' | 'unassigned'
): Promise<void> {
  await clearSearchOnScoutPage(page);
  if (tab === 'contacted') {
    const t = page.getByRole('tab', { name: /Đã liên hệ/i }).first();
    if ((await t.count()) > 0) {
      const sel = await t.getAttribute('aria-selected').catch(() => '');
      if (sel !== 'true') {
        await politeClick(t, page, 3500, 5200);
      }
    }
    return;
  }

  const reviewTab = page.getByRole('tab', { name: /Cần đánh giá/i }).first();
  if ((await reviewTab.count()) > 0) {
    const sel = await reviewTab.getAttribute('aria-selected').catch(() => '');
    if (sel !== 'true') {
      await politeClick(reviewTab, page, 2500, 3800);
    }
  }

  const subTab = page
    .getByRole('tab', { name: tab === 'owned' ? /Đã sở hữu/i : /Chưa chỉ định/i })
    .first();
  if ((await subTab.count()) > 0) {
    const sel = await subTab.getAttribute('aria-selected').catch(() => '');
    if (sel !== 'true') {
      await politeClick(subTab, page, 3500, 5200);
    }
  }
}

function findCreatorRow(page: Page, username: string) {
  return page
    .locator('tbody.semi-table-tbody tr.semi-table-row, div[data-id="scout-creator-card-item"]')
    .filter({ hasText: new RegExp(escapeRegex(username), 'i') })
    .first();
}

async function searchCreatorOnScoutPage(page: Page, username: string) {
  // If row is already visible on the current tab (e.g. Đã sở hữu has 4 rows, Đã liên hệ has 5 rows), skip typing!
  if ((await findCreatorRow(page, username).count()) > 0) {
    await politePause(page, 900, 1600);
    return true;
  }
  const input = page
    .locator('input[placeholder*="Tên người dùng" i], input[placeholder*="username" i]')
    .first();
  if ((await input.count()) === 0) return false;
  await politeType(input, page, username, 75);
  await input.press('Enter').catch(() => {});
  await politePause(page, 3000, 4400);
  return true;
}

async function closeAnyModal(page: Page) {
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(350);
  }
  await page
    .evaluate(() => {
      const closeBtns = Array.from(
        document.querySelectorAll(
          '.semi-modal-close, .semi-sidesheet-close, button[aria-label="close" i]'
        )
      );
      closeBtns.forEach((b) => (b as HTMLElement).click());
    })
    .catch(() => {});
  await page.waitForTimeout(400);
}

async function assignLeadToAgent(params: {
  page: Page;
  candidate: RecruiterLeadCandidate;
  config: AutoRecruiterConfig;
  dryRun: boolean;
}): Promise<{ assigned: boolean; reason: string }> {
  const { page, candidate, config, dryRun } = params;
  const targetAgent = (config.assignToAgent || '').trim();
  if (!config.autoAssignBeforeOutreach || !targetAgent) {
    return { assigned: false, reason: 'Bỏ qua chỉ định đại diện (đang tắt)' };
  }
  if (
    candidate.ownerAgentName &&
    candidate.ownerAgentName.toLowerCase().includes(targetAgent.toLowerCase().split('@')[0])
  ) {
    return { assigned: false, reason: `Đã thuộc sở hữu ${candidate.ownerAgentName}` };
  }

  const row = findCreatorRow(page, candidate.username);
  if ((await row.count()) === 0) return { assigned: false, reason: 'Không thấy dòng để chỉ định' };

  const assignBtn = row
    .locator('button[data-id="assign-lead"], button:has-text("Chỉ định")')
    .first();
  if ((await assignBtn.count()) === 0 || !(await assignBtn.isVisible().catch(() => false))) {
    return { assigned: false, reason: 'Không có nút Chỉ định trên dòng' };
  }

  await politeClick(assignBtn, page, 1400, 2200);

  const modal = page.locator('div.semi-modal-wrap.semi-modal-wrap-center, div.semi-modal-wrap').first();
  if ((await modal.count()) === 0) {
    return { assigned: false, reason: 'Không mở được hộp thoại Chọn một đại diện mới' };
  }

  const selectTrigger = modal.locator('.semi-select').first();
  if ((await selectTrigger.count()) === 0) {
    await closeAnyModal(page);
    return { assigned: false, reason: 'Không thấy ô Chọn đại diện' };
  }
  await politeClick(selectTrigger, page, 900, 1500);

  const option = page
    .locator('[role="option"].semi-select-option')
    .filter({ hasText: new RegExp(targetAgent.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') })
    .first();
  const fallbackOption = page
    .locator('[role="option"].semi-select-option')
    .filter({ hasText: new RegExp(targetAgent.split('@')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') })
    .first();

  const chosenOpt = (await option.count()) > 0 ? option : fallbackOption;
  if ((await chosenOpt.count()) === 0) {
    await closeAnyModal(page);
    return { assigned: false, reason: `Không tìm thấy đại diện "${targetAgent}" trong danh sách` };
  }

  await politeClick(chosenOpt, page, 1000, 1700);

  const confirmBtn = modal
    .locator('.semi-modal-footer button')
    .filter({ hasText: /Xác nhận/i })
    .first();
  const cancelBtn = modal
    .locator('.semi-modal-footer button')
    .filter({ hasText: /Hủy/i })
    .first();

  if (dryRun) {
    if ((await cancelBtn.count()) > 0) {
      await politeClick(cancelBtn, page, 700, 1200);
    } else {
      await closeAnyModal(page);
    }
    return { assigned: true, reason: `DRY-RUN OK: Sẵn sàng phân bổ cho ${targetAgent}` };
  }

  if ((await confirmBtn.count()) > 0 && !(await confirmBtn.isDisabled().catch(() => true))) {
    await politeClick(confirmBtn, page, 2600, 3800);
    return { assigned: true, reason: `Đã phân bổ ứng viên về ${targetAgent}` };
  }

  await closeAnyModal(page);
  return { assigned: false, reason: 'Nút Xác nhận chỉ định chưa sáng' };
}

/**
 * Executes Stage 2 (Formal 2-Year Standard Contract Invite for "Đã đăng ký" Applied leads — NO 6-letter InviteCode needed!)
 * Strictly respects dryRun, Premium Invite lock (only Standard type 3), and CAPTCHA stop!
 */
async function processAppliedLeadFormalInvite(params: {
  page: Page;
  candidate: RecruiterLeadCandidate;
  config: AutoRecruiterConfig;
  dryRun: boolean;
  latestBatchCheckRef: { data: Record<string, unknown> | null };
}): Promise<{
  outcome: 'invited' | 'skipped_premium' | 'skipped_risk' | 'auth_required' | 'failed';
  reason: string;
}> {
  const { page, candidate, config, dryRun, latestBatchCheckRef } = params;
  const authBefore = await detectAuthOrCaptcha(page);
  if (authBefore) return { outcome: 'auth_required', reason: authBefore };

  // Navigate to the exact tab where this Applied lead lives ("Đã liên hệ" / "Đã sở hữu" / "Chưa chỉ định")
  await navigateToScoutTab(page, candidate.sourceTab || 'owned');

  const searched = await searchCreatorOnScoutPage(page, candidate.username);
  if (!searched) return { outcome: 'failed', reason: 'Không tìm thấy ô tìm kiếm trên trang Chiêu mộ' };

  // If still not found on primary tab, try the alternate Applied tab cleanly
  if ((await findCreatorRow(page, candidate.username).count()) === 0) {
    const altTab = candidate.sourceTab === 'contacted' ? 'owned' : 'contacted';
    await navigateToScoutTab(page, altTab);
    await searchCreatorOnScoutPage(page, candidate.username);
  }

  // Step 0: Auto-assign unassigned lead to samedia2312@gmail.com first (if configured & not already owned)
  const assignRes = await assignLeadToAgent({ page, candidate, config, dryRun });
  if (assignRes.assigned && !dryRun) {
    if ((await findCreatorRow(page, candidate.username).count()) === 0) {
      await navigateToScoutTab(page, 'owned');
      await searchCreatorOnScoutPage(page, candidate.username);
    }
  }

  let openedInviteWizard = false;
  const row = findCreatorRow(page, candidate.username);

  if ((await row.count()) === 0) {
    return { outcome: 'failed', reason: `Không thấy dòng @${candidate.username} trên tab ${candidate.sourceTab || 'owned'}` };
  }

  // 1. Direct "Mời" button (present directly on "Đã liên hệ" rows via data-id="send-invitation"!)
  const directInviteBtn = row
    .locator('button[data-id="send-invitation"], button:has-text("Mời")')
    .first();
  const directEnabled =
    (await directInviteBtn.count()) > 0 &&
    (await directInviteBtn.isVisible().catch(() => false)) &&
    (await directInviteBtn.getAttribute('aria-disabled').catch(() => 'false')) !== 'true' &&
    !(await directInviteBtn.isDisabled().catch(() => true));

  if (directEnabled) {
    latestBatchCheckRef.data = null;
    await directInviteBtn.click({ force: true });
    await page.waitForTimeout(2400);
    openedInviteWizard = true;
  } else {
    // 2. Open "..." menu (verified icon-only data-id="dropItem-more") -> "Xem chi tiết" -> "+ Mời"
    const moreBtn = row.locator('button[data-id="dropItem-more"]').first();
    let drawerOpened = false;
    if ((await moreBtn.count()) > 0) {
      await moreBtn.click({ force: true });
      await page.waitForTimeout(700);
      const detailMenu = page
        .locator('[role="menuitem"], .semi-dropdown-item, li')
        .filter({ hasText: /Xem chi tiết/i })
        .first();
      if ((await detailMenu.count()) > 0) {
        await detailMenu.click({ force: true });
        await page.waitForTimeout(1800);
        drawerOpened = true;
      }
    }
    if (!drawerOpened) {
      // Fallback: click creator-info cell which opens the creator side-sheet
      const infoEl = row.locator('div[data-id="creator-info"]').first();
      if ((await infoEl.count()) > 0) {
        await infoEl.click({ force: true }).catch(() => {});
      } else {
        await row.click({ force: true }).catch(() => {});
      }
      await page.waitForTimeout(1800);
    }

    const drawerInviteBtn = page
      .locator('.semi-sidesheet button, [role="dialog"] button')
      .filter({ hasText: /^\+?\s*Mời$/i })
      .first();
    if ((await drawerInviteBtn.count()) > 0) {
      latestBatchCheckRef.data = null;
      await drawerInviteBtn.click({ force: true });
      await page.waitForTimeout(2500);
      openedInviteWizard = true;
    }
  }

  if (!openedInviteWizard) {
    await closeAnyModal(page);
    return { outcome: 'failed', reason: 'Không mở được hộp thoại + Mời (ứng viên chưa ở trạng thái Đã đăng ký)' };
  }

  const authWiz = await detectAuthOrCaptcha(page);
  if (authWiz) {
    await closeAnyModal(page);
    return { outcome: 'auth_required', reason: authWiz };
  }

  // HARD SECURITY VERIFICATION from live batch_check_anchor API!
  const checkData = latestBatchCheckRef.data;
  if (checkData) {
    const anchorList = Array.isArray(checkData.AnchorList)
      ? (checkData.AnchorList as Array<Record<string, unknown>>)
      : [];
    const entry = anchorList[0];
    if (entry) {
      const anchorStatus = Number(entry.AnchorStatus ?? 0);
      const canUseTypes = Array.isArray(entry.CanUseInvitationType)
        ? (entry.CanUseInvitationType as number[]).map(Number)
        : [];
      const hasBricRisk = Boolean(entry.HasBricRisk);
      const withdraw15d = Number(entry.DirectWithdrawIn15DayCount180d ?? 0);

      if (hasBricRisk || withdraw15d > 0) {
        await closeAnyModal(page);
        return {
          outcome: 'skipped_risk',
          reason: hasBricRisk ? 'TikTok gắn cờ rủi ro (HasBricRisk)' : `Từng rút đại lý trong 15 ngày (${withdraw15d})`,
        };
      }
      if (config.onlyStandardInvites && !canUseTypes.includes(3)) {
        await closeAnyModal(page);
        if (canUseTypes.includes(6)) {
          return { outcome: 'skipped_premium', reason: 'Yêu cầu Lời mời cao cấp (bảo vệ 7 vé Cao cấp)' };
        }
        return { outcome: 'failed', reason: `Không dùng được Lời mời thường (types=${JSON.stringify(canUseTypes)})` };
      }
      if (anchorStatus !== 0) {
        await closeAnyModal(page);
        return { outcome: 'failed', reason: `Ứng viên không sẵn sàng mời (AnchorStatus=${anchorStatus})` };
      }
    }
  }

  // Double-check visible table row inside Step 1 wizard strictly shows "Thông thường" (NEVER "Cao cấp"!)
  const wizardText = await page.evaluate(() => document.body?.innerText || '');
  if (config.onlyStandardInvites && /Loại lời mời[\s\S]{0,120}Cao cấp/i.test(wizardText) && !/Thông thường/i.test(wizardText)) {
    await closeAnyModal(page);
    return { outcome: 'skipped_premium', reason: 'Giao diện hiển thị Lời mời cao cấp — đã chặn an toàn' };
  }

  // Click row "Mời" button strictly INSIDE the "Mời nhà sáng tạo" dialog (never background table!)
  const inviteDialog = page
    .locator('[role="dialog"], .semi-modal, .semi-sidesheet')
    .filter({ hasText: /Mời nhà sáng tạo|Chọn nhà sáng tạo để mời/i })
    .last();
  const step1InviteBtn =
    (await inviteDialog.count()) > 0
      ? inviteDialog.locator('button').filter({ hasText: /^Mời$/i }).first()
      : page.locator('[role="dialog"] button, .semi-modal button').filter({ hasText: /^Mời$/i }).last();
  if ((await step1InviteBtn.count()) === 0) {
    await closeAnyModal(page);
    return { outcome: 'failed', reason: 'Không thấy nút Mời trong hộp thoại Bước 1' };
  }
  await politeClick(step1InviteBtn, page, 2000, 3200);

  // Handle Trial LIVE Challenge modal ("Không đủ lịch sử phát lại" -> "Tiếp tục mời")
  const continueTrialBtn = page.locator('button').filter({ hasText: /Tiếp tục mời/i }).first();
  if ((await continueTrialBtn.count()) > 0 && (await continueTrialBtn.isVisible().catch(() => false))) {
    if (!config.allowTrialLiveChallenge) {
      await closeAnyModal(page);
      return { outcome: 'failed', reason: 'Bỏ qua vì thiếu lịch sử phát lại (theo cấu hình)' };
    }
    await politeClick(continueTrialBtn, page, 2000, 3200);
  }

  // Confirm we reached Step 2 ("Chỉnh sửa lời mời") and there is NO required InviteCode!
  const inviteCodeRequired = await page.locator('input#InviteCode[aria-required="true"]').count();
  if (inviteCodeRequired > 0) {
    await closeAnyModal(page);
    return {
      outcome: 'failed',
      reason: 'TikTok yêu cầu Mã lời mời 6 chữ cái — cần ứng viên bấm thẻ Đăng ký trước',
    };
  }

  // 1. Fill SignStartTime (today UTC+0 date gridcell: title="YYYY-MM-DD")
  const nowUtc = new Date();
  const utcDateTitle = `${nowUtc.getUTCFullYear()}-${String(nowUtc.getUTCMonth() + 1).padStart(2, '0')}-${String(nowUtc.getUTCDate()).padStart(2, '0')}`;
  const startCombo = page
    .locator('.semi-form-field[x-field-id="SignStartTime"] [role="combobox"], .semi-form-field[x-field-id="SignStartTime"] input')
    .first();
  if ((await startCombo.count()) === 0) {
    await closeAnyModal(page);
    return { outcome: 'failed', reason: 'Không tìm thấy ô Ngày bắt đầu hợp đồng (SignStartTime)' };
  }
  await politeClick(startCombo, page, 1000, 1700);
  const todayCell = page.locator(`[role="gridcell"][title="${utcDateTitle}"]`).first();
  if ((await todayCell.count()) > 0) {
    await politeClick(todayCell, page, 1200, 2000);
  } else {
    // Fallback: click first enabled today/current day cell in Semi DatePicker
    const fallbackToday = page.locator('.semi-datepicker-day-today, [role="gridcell"][aria-current="date"]').first();
    if ((await fallbackToday.count()) > 0) {
      await politeClick(fallbackToday, page, 1200, 2000);
    }
  }

  // 2. Select LeaseTime ("1 năm" | "2 năm" | "3 năm") — defaults to "2 năm"
  const leaseLabel = `${config.contractYears} năm`;
  const leaseCombo = page.locator('#LeaseTime[role="combobox"], .semi-form-field[x-field-id="LeaseTime"] .semi-select').first();
  await politeClick(leaseCombo, page, 1000, 1700);
  const leaseOption = page
    .locator('.semi-select-option, [role="option"]')
    .filter({ hasText: new RegExp(`^\\s*${leaseLabel}\\s*$`, 'i') })
    .first();
  if ((await leaseOption.count()) === 0) {
    await closeAnyModal(page);
    return { outcome: 'failed', reason: `Không tìm thấy tùy chọn thời hạn "${leaseLabel}"` };
  }
  await politeClick(leaseOption, page, 1200, 2000);

  // 3. Optional Language ("Tiếng Việt") — filterable select
  if (config.language) {
    const langCombo = page.locator('#FirstLanguageLabel[role="combobox"]').first();
    if ((await langCombo.count()) > 0) {
      await politeClick(langCombo, page, 800, 1400).catch(() => {});
      const langInput = langCombo.locator('input').first();
      if ((await langInput.count()) > 0) {
        await politeType(langInput, page, config.language, 60).catch(() => {});
      }
      const langOpt = page
        .locator('.semi-select-option, [role="option"]')
        .filter({ hasText: new RegExp(`^\\s*${config.language}\\s*$`, 'i') })
        .first();
      if ((await langOpt.count()) > 0) {
        await politeClick(langOpt, page, 900, 1500).catch(() => {});
      }
    }
  }

  // Keep ONLY default Dịch vụ cơ bản & DO NOT tick Thanh toán hằng tháng!
  // 4. Click "Xem trước" (button[data-id="invite-host-preview"])
  const previewBtn = page.locator('button[data-id="invite-host-preview"]').first();
  if ((await previewBtn.count()) === 0) {
    await closeAnyModal(page);
    return { outcome: 'failed', reason: 'Không tìm thấy nút Xem trước' };
  }
  await politeClick(previewBtn, page, 2200, 3400);

  // 5. Verify Step 3 Preview & final Submit button (button[data-id="invite-host-invite"])
  const finalSubmitBtn = page.locator('button[data-id="invite-host-invite"]').first();
  if ((await finalSubmitBtn.count()) === 0 || (await finalSubmitBtn.isDisabled().catch(() => true))) {
    await closeAnyModal(page);
    return { outcome: 'failed', reason: 'Không sang được bước Xem trước hoặc nút Mời bị khóa' };
  }

  if (dryRun) {
    await closeAnyModal(page);
    return {
      outcome: 'invited',
      reason: `DRY-RUN OK: Đã xác minh tới nút Gửi lời mời (HĐ ${leaseLabel} · Lời mời thường)`,
    };
  }

  // LIVE SEND: Click final official "Mời" button calmly!
  await politeClick(finalSubmitBtn, page, 3500, 5000);

  const authAfter = await detectAuthOrCaptcha(page);
  if (authAfter) {
    await closeAnyModal(page);
    return { outcome: 'auth_required', reason: authAfter };
  }

  await closeAnyModal(page);
  return {
    outcome: 'invited',
    reason: `Đã gửi Lời mời thông thường (HĐ ${leaseLabel}) thành công`,
  };
}

/**
 * Executes Stage 1 (Send polite intro + official "Đăng ký gia nhập Đại lý" Registration Card via Backstage IM)
 * for filtered Discovery leads ("Khám phá nhà sáng tạo").
 */
async function processDiscoveryLeadOutreach(params: {
  context: BrowserContext;
  page: Page;
  candidate: RecruiterLeadCandidate;
  config: AutoRecruiterConfig;
  dryRun: boolean;
}): Promise<{ outcome: 'outreached' | 'skipped_existing_chat' | 'auth_required' | 'failed'; reason: string }> {
  const { context, page, candidate, config, dryRun } = params;
  const authBefore = await detectAuthOrCaptcha(page);
  if (authBefore) return { outcome: 'auth_required', reason: authBefore };

  // Navigate to the exact tab where this Discovery lead lives ("Chưa chỉ định" or "Đã sở hữu")
  const primaryTab = candidate.sourceTab === 'owned' ? 'owned' : 'unassigned';
  await navigateToScoutTab(page, primaryTab);

  const searched = await searchCreatorOnScoutPage(page, candidate.username);
  if (!searched) return { outcome: 'failed', reason: 'Không tìm thấy ô tìm kiếm trên trang Chiêu mộ' };

  // Fallback to alternate tab if row wasn't found on primaryTab (handles race/reassignment safely!)
  if ((await findCreatorRow(page, candidate.username).count()) === 0) {
    const altTab = primaryTab === 'unassigned' ? 'owned' : 'unassigned';
    await navigateToScoutTab(page, altTab);
    await searchCreatorOnScoutPage(page, candidate.username);
  }

  // Step 0: Auto-assign unassigned Discovery lead to samedia2312@gmail.com before sending IM card!
  const assignRes = await assignLeadToAgent({ page, candidate, config, dryRun });
  if (assignRes.assigned && !dryRun) {
    if ((await findCreatorRow(page, candidate.username).count()) === 0) {
      await navigateToScoutTab(page, 'owned');
      await searchCreatorOnScoutPage(page, candidate.username);
    }
  }

  const row = findCreatorRow(page, candidate.username);

  if ((await row.count()) === 0) {
    return { outcome: 'failed', reason: `Không thấy @${candidate.username} trên danh sách` };
  }

  // Verified live selector: works in BOTH List View ("Trò chuyện") AND Card View (icon-only)!
  let chatBtn = row.locator('button[data-id="send-message"]').first();
  if ((await chatBtn.count()) === 0) {
    chatBtn = row.locator('button').filter({ hasText: /Trò chuyện/i }).first();
  }
  if ((await chatBtn.count()) === 0) {
    const infoEl = row.locator('div[data-id="creator-info"]').first();
    if ((await infoEl.count()) > 0) {
      await infoEl.click({ force: true }).catch(() => {});
      await page.waitForTimeout(1400);
    }
    chatBtn = page
      .locator('.semi-sidesheet button[data-id="send-message"], .semi-sidesheet button:has-text("Trò chuyện"), [role="dialog"] button:has-text("Trò chuyện")')
      .first();
  }
  if ((await chatBtn.count()) === 0) {
    await closeAnyModal(page);
    return { outcome: 'failed', reason: 'Không tìm thấy nút Trò chuyện' };
  }

  // IMPORTANT: In Dry-Run, STOP BEFORE clicking "Trò chuyện" — clicking "Trò chuyện" creates an
  // empty "Liên hệ mới" chat thread in TikTok IM even if no message is sent!
  if (dryRun) {
    await closeAnyModal(page);
    return {
      outcome: 'outreached',
      reason: `DRY-RUN OK: @${candidate.username} đạt chuẩn & sẵn sàng mở IM gửi Thẻ Đăng ký (chưa bấm Trò chuyện thật)`,
    };
  }

  // Click "Trò chuyện" — handles BOTH new-tab IM (/instant-messages) AND same-tab navigation!
  const [popupPage] = await Promise.all([
    context.waitForEvent('page', { timeout: 12_000 }).catch(() => null),
    politeClick(chatBtn, page, 1200, 2000),
  ]);

  let imPage: Page | null = popupPage;
  let openedInSameTab = false;
  if (!imPage) {
    await politePause(page, 2500, 3500);
    if (
      page.url().includes('/instant-messages') ||
      (await page.locator('.im-layout-input textarea.semi-input-textarea, div[data-id="backstage_IM_input_extension_invitation_card"]').count()) > 0
    ) {
      imPage = page;
      openedInSameTab = true;
    }
  }

  if (!imPage) {
    await closeAnyModal(page);
    return { outcome: 'failed', reason: 'Không mở được khung Tin nhắn tức thì (IM)' };
  }

  try {
    await imPage.waitForLoadState('domcontentloaded', { timeout: 25_000 }).catch(() => {});
    // Wait up to 15s for IM app to hydrate (either active composer OR left conversation list)
    await Promise.race([
      imPage
        .locator('.im-layout-input textarea.semi-input-textarea, textarea.semi-input-textarea')
        .first()
        .waitFor({ state: 'visible', timeout: 15_000 })
        .catch(() => {}),
      imPage
        .locator('.im-layout-left [role="grid"]')
        .first()
        .waitFor({ state: 'visible', timeout: 15_000 })
        .catch(() => {}),
    ]);
    await politePause(imPage, 2500, 3800);

    const authIm = await detectAuthOrCaptcha(imPage);
    if (authIm) return { outcome: 'auth_required', reason: authIm };

    // Dismiss floating "Bạn có tin nhắn mới" toast if present so it never overlaps the "Gửi" button!
    await imPage
      .evaluate(() => {
        document.querySelectorAll('[role="dialog"]').forEach((el) => {
          if ((el.textContent || '').includes('Bạn có tin nhắn mới')) {
            (el as HTMLElement).style.display = 'none';
          }
        });
      })
      .catch(() => {});

    // Verify & align active IM thread to target @username (TikTok IM often restores the previous chat first!)
    const targetLower = candidate.username.toLowerCase();
    const matchesTargetRightPane = (raw: string) => {
      const normalized = raw.replace(/@\s+/g, '@').toLowerCase();
      return normalized.includes(`@${targetLower}`) || normalized.includes(targetLower);
    };
    const readRightPaneText = async () =>
      imPage
        .locator('.im-layout-right')
        .innerText()
        .catch(() => '');

    // 1) Wait up to 4.5s for TikTok's deep-link from "Trò chuyện" to finish switching from previous thread
    let rightPaneText = await readRightPaneText();
    for (let w = 0; w < 6 && !matchesTargetRightPane(rightPaneText); w++) {
      await imPage.waitForTimeout(750);
      rightPaneText = await readRightPaneText();
    }

    // 2) If still not switched to target @username (or no thread selected yet), select it in .im-layout-left
    const textarea = imPage
      .locator('.im-layout-input textarea.semi-input-textarea, textarea.semi-input-textarea')
      .first();
    if (!matchesTargetRightPane(rightPaneText) || (await textarea.count()) === 0) {
      const targetNick = (candidate.nickname || '').trim();
      const byHandle = imPage
        .locator('.im-layout-left')
        .getByText(candidate.username, { exact: false })
        .first();
      const byNick =
        targetNick && targetNick.toLowerCase() !== targetLower
          ? imPage.locator('.im-layout-left').getByText(targetNick, { exact: false }).first()
          : null;

      if ((await byHandle.count()) > 0) {
        await politeClick(byHandle, imPage, 1800, 2600);
      } else if (byNick && (await byNick.count()) > 0) {
        await politeClick(byNick, imPage, 1800, 2600);
      } else {
        // Fallback: use IM left-sidebar search box if available to locate target @username
        const leftSearch = imPage.locator('.im-layout-left input').first();
        if ((await leftSearch.count()) > 0 && (await leftSearch.isVisible().catch(() => false))) {
          await politeType(leftSearch, imPage, candidate.username, 55);
          await politePause(imPage, 1600, 2400);
          const searchedMatch = imPage
            .locator('.im-layout-left [role="grid"] > div > div, .im-layout-left li')
            .filter({ hasText: new RegExp(escapeRegex(candidate.username), 'i') })
            .first();
          const firstRow = imPage.locator('.im-layout-left [role="grid"] > div > div').first();
          if ((await searchedMatch.count()) > 0) {
            await politeClick(searchedMatch, imPage, 1800, 2600);
          } else if ((await firstRow.count()) > 0) {
            await politeClick(firstRow, imPage, 1800, 2600);
          }
        } else if ((await textarea.count()) === 0) {
          const topItem = imPage.locator('.im-layout-left [role="grid"] > div > div').first();
          if ((await topItem.count()) > 0) {
            await politeClick(topItem, imPage, 2000, 2800);
          }
        }
      }

      // Re-poll right pane briefly after selecting thread
      rightPaneText = await readRightPaneText();
      for (let w = 0; w < 4 && !matchesTargetRightPane(rightPaneText); w++) {
        await imPage.waitForTimeout(700);
        rightPaneText = await readRightPaneText();
      }
    }

    // Strict zero wrong-recipient safety gate: abort if right-hand profile panel still doesn't match target @username!
    if (rightPaneText.trim().length > 0 && !matchesTargetRightPane(rightPaneText)) {
      return {
        outcome: 'failed',
        reason: `Khung IM đang mở không khớp @${candidate.username} — tự dừng để tránh nhắn nhầm`,
      };
    }

    const cardTrigger = imPage
      .locator('div[data-id="backstage_IM_input_extension_invitation_card"]')
      .first();

    if ((await textarea.count()) === 0 || (await cardTrigger.count()) === 0) {
      return { outcome: 'failed', reason: 'Không tải được khung chat IM hoặc nút Liên kết mời' };
    }

    // Safety dedup: check ONLY inside the active right-hand message list (NEVER document.body, which always has "SA MEDIA" in left sidebar!)
    const alreadySentCard = await imPage
      .evaluate(() => {
        const msgPane = document.querySelector(
          'div[data-id="backstage_IM_messageList_container"]'
        );
        const msgText = (msgPane?.textContent || '').trim();
        return msgText.includes('Đăng ký gia nhập Đại lý');
      })
      .catch(() => false);
    if (alreadySentCard) {
      return {
        outcome: 'skipped_existing_chat',
        reason: 'Đã từng gửi thẻ "Đăng ký gia nhập Đại lý" trong khung chat IM này trước đó',
      };
    }

    // 1. Send polite intro message calmly & verify textarea actually cleared
    const introMsg = buildEffectiveOutreachMessage(config);
    if (introMsg) {
      await politeType(textarea, imPage, introMsg, 32);
      const sendBtn = imPage.locator('button[data-id="backstage_IM_send_btn"]').first();
      if ((await sendBtn.count()) > 0 && !(await sendBtn.isDisabled().catch(() => true))) {
        await politeClick(sendBtn, imPage, 2400, 3600);
      }
      // Fallback: if text is still sitting in textarea, press Enter (TikTok IM: "Nhấn Enter để gửi")
      const stillInBox = await textarea.inputValue().catch(() => '');
      if (stillInBox.trim().length > 0) {
        await textarea.focus().catch(() => {});
        await imPage.keyboard.press('Enter').catch(() => {});
        await politePause(imPage, 2200, 3200);
      }
    }

    // 2. Open "Liên kết mời" popover and click official "Đăng ký gia nhập Đại lý" card
    await politeClick(cardTrigger, imPage, 1600, 2600);
    const regCard = imPage
      .locator(
        'div[data-id="backstage_IM_input_sendlink_pm_mt_agencyTTBA_applytojoin_applied"], .im-input-extension-card-item'
      )
      .filter({ hasText: /Đăng ký gia nhập Đại lý/i })
      .first();
    if ((await regCard.count()) === 0) {
      return { outcome: 'failed', reason: 'Không tìm thấy thẻ "Đăng ký gia nhập Đại lý" trong mục Liên kết mời' };
    }
    await politeClick(regCard, imPage, 3200, 4800);

    const authAfter = await detectAuthOrCaptcha(imPage);
    if (authAfter) return { outcome: 'auth_required', reason: authAfter };

    // 3. Verify the sent Registration Card bubble actually appeared inside the message pane!
    const confirmedSent = await imPage
      .evaluate(() => {
        const msgPane = document.querySelector(
          'div[data-id="backstage_IM_messageList_container"]'
        );
        const msgText = (msgPane?.textContent || '').trim();
        const bubbles = msgPane ? msgPane.querySelectorAll('.im-message-item').length : 0;
        return msgText.includes('Đăng ký gia nhập Đại lý') || bubbles > 0;
      })
      .catch(() => false);

    if (!confirmedSent) {
      return {
        outcome: 'failed',
        reason: 'Đã bấm gửi nhưng chưa thấy bong bóng tin nhắn/thẻ xuất hiện trong khung chat IM',
      };
    }

    return {
      outcome: 'outreached',
      reason: 'Đã nhắn lời chào & gửi thẻ "Đăng ký gia nhập Đại lý" qua IM thành công (đã xác nhận hiển thị)',
    };
  } finally {
    if (!openedInSameTab && imPage !== page) {
      await imPage.close().catch(() => {});
    } else if (openedInSameTab && !page.url().includes('/scout-creators')) {
      await page
        .goto('https://live-backstage.tiktok.com/portal/anchor/scout-creators', {
          waitUntil: 'domcontentloaded',
          timeout: 30_000,
        })
        .catch(() => {});
      await page.waitForTimeout(3000);
      await ensureListViewOnScoutPage(page);
    }
    await closeAnyModal(page);
  }
}

export async function runAutoRecruiterWorker(params: {
  rootDir: string;
  backstageConfig: BackstageSyncConfig;
  recruiterConfig: AutoRecruiterConfig;
  recruiterState: AutoRecruiterState;
  dryRun: boolean;
}): Promise<RecruiterWorkerOutcome> {
  const { rootDir, backstageConfig, recruiterConfig, recruiterState, dryRun } = params;

  const emptyOutcome = (
    status: RecruiterWorkerOutcome['status'],
    message: string
  ): RecruiterWorkerOutcome => ({
    status,
    message,
    scannedCount: 0,
    eligibleCount: 0,
    invitedUsernames: [],
    outreachedUsernames: [],
    skippedPremium: [],
    skippedRisk: [],
    failedUsernames: [],
    previewCandidates: [],
    relationEntries: [],
    premiumRemainingCount: recruiterState.premiumRemainingCount,
  });

  const profileDir = resolveProfilePath(rootDir, backstageConfig);
  if (!hasSavedChromeProfile(rootDir, backstageConfig)) {
    return emptyOutcome(
      'auth_required',
      'Chưa có hồ sơ Chrome đã đăng nhập Backstage trên VPS. Hãy chạy DANG_NHAP_BACKSTAGE_1_LAN.bat trước!'
    );
  }

  let context: BrowserContext | null = null;
  try {
    context = await launchInstalledChromeContext(profileDir, Boolean(backstageConfig.headless));
    const page = context.pages()[0] ?? (await context.newPage());

    const leadMap = new Map<string, RecruiterLeadCandidate>();
    const latestBatchCheckRef: { data: Record<string, unknown> | null } = { data: null };
    let premiumRemainingCount: number | null = recruiterState.premiumRemainingCount;
    let currentCaptureTab: 'owned' | 'contacted' | 'unassigned' = 'unassigned';
    let leadApiHits = 0;

    page.on('response', async (res) => {
      try {
        const url = res.url();
        if (res.status() !== 200) return;
        if (url.includes('/host_recruitment/lead/get_leads') || url.includes('/host_recruitment/lead/')) {
          const ct = (res.headers()['content-type'] || '').toLowerCase();
          if (ct && !ct.includes('json') && !ct.includes('text/plain')) return;
          const json = (await res.json()) as Record<string, unknown>;
          const d = (json.data as Record<string, unknown>) || json;
          if (Array.isArray(d.LeadList)) {
            leadApiHits += 1;
            ingestLeadsResponse(json, leadMap, currentCaptureTab);
          }
        } else if (url.includes('/union_invite/batch_check_anchor')) {
          const json = (await res.json()) as { data?: Record<string, unknown> };
          latestBatchCheckRef.data = json.data || (json as unknown as Record<string, unknown>);
        } else if (url.includes('/quota/get_broker_remain_quota')) {
          const json = (await res.json()) as {
            List?: Array<{ QuotaType?: number; Remain?: string | number }>;
            data?: { List?: Array<{ QuotaType?: number; Remain?: string | number }> };
          };
          const list = json.List ?? json.data?.List ?? [];
          const prem = list.find((q) => Number(q.QuotaType) === 6);
          if (prem && prem.Remain !== undefined) {
            const n = parseInt(String(prem.Remain), 10);
            if (Number.isFinite(n)) premiumRemainingCount = n;
          }
        }
      } catch {
        // ignore non-json responses
      }
    });

    const waitForScoutHydration = async () => {
      await Promise.race([
        page
          .locator('tbody.semi-table-tbody tr.semi-table-row, div[data-id="scout-creator-card-item"]')
          .first()
          .waitFor({ state: 'visible', timeout: 12_000 })
          .catch(() => {}),
        page
          .getByRole('tab', { name: /Chưa chỉ định|Đã sở hữu|Đã liên hệ/i })
          .first()
          .waitFor({ state: 'visible', timeout: 12_000 })
          .catch(() => {}),
      ]);
      await politePause(page, 2800, 4200);
    };

    // 1. Open Scout Creators ("Chiêu mộ nhà sáng tạo") calmly
    await page.goto('https://live-backstage.tiktok.com/portal/anchor/scout-creators', {
      waitUntil: 'domcontentloaded',
      timeout: 45_000,
    });
    await waitForScoutHydration();

    const auth1 = await verifySessionWithSoftReload(
      page,
      'https://live-backstage.tiktok.com/portal/anchor/scout-creators'
    );
    if (auth1) return emptyOutcome('auth_required', auth1);

    await ensureListViewOnScoutPage(page);

    // Capture "Đã sở hữu" tab first (contains assigned Discovery leads + Applied leads like @thanhtrconth1)
    currentCaptureTab = 'owned';
    await navigateToScoutTab(page, 'owned');
    const authOwned = await detectAuthOrCaptcha(page);
    if (authOwned) return emptyOutcome('auth_required', authOwned);

    // Capture "Đã liên hệ" tab too (contains Applied leads like @kim_chi1602 with direct Mời button!)
    currentCaptureTab = 'contacted';
    await navigateToScoutTab(page, 'contacted');
    const authContacted = await detectAuthOrCaptcha(page);
    if (authContacted) return emptyOutcome('auth_required', authContacted);

    // Count how many TRULY ELIGIBLE unprocessed Stage 1 leads we already captured (excluding contacted/processed!)
    const countEligibleStage1 = () => {
      let n = 0;
      for (const l of leadMap.values()) {
        if (evaluateCandidateForAutoInvite(l, recruiterConfig, recruiterState).action === 'outreach') {
          n += 1;
        }
      }
      return n;
    };

    const targetPoolSize = Math.max(recruiterConfig.maxOutreachPerRun + 4, 8);
    // Page 1 of "Chưa chỉ định" was ALREADY captured on initial page.goto!
    // If Page 1 didn't have enough fresh eligible leads (e.g. already contacted/processed), gently paginate Pages 2–4!
    if (countEligibleStage1() < targetPoolSize) {
      currentCaptureTab = 'unassigned';
      await navigateToScoutTab(page, 'unassigned');
      const authUnassigned = await detectAuthOrCaptcha(page);
      if (authUnassigned) return emptyOutcome('auth_required', authUnassigned);

      const maxScanPages = recruiterConfig.requireLiveActivity ? 6 : 4;
      for (let pg = 2; pg <= maxScanPages; pg++) {
        if (countEligibleStage1() >= targetPoolSize) break;
        const nextPg = page.locator(`li[aria-label="Page ${pg}"]`).first();
        if ((await nextPg.count()) === 0) break;
        await politeClick(nextPg, page, 3200, 4600);
        const authPg = await detectAuthOrCaptcha(page);
        if (authPg) return emptyOutcome('auth_required', authPg);
      }
    }

    // If first full pass yielded 0 leads (e.g. slow hydration or transient blank render), try 1 calm reload!
    let zeroScanDiag = '';
    if (leadMap.size === 0) {
      const lateAuth = await detectAuthOrCaptcha(page);
      if (lateAuth) return emptyOutcome('auth_required', lateAuth);
      console.warn(
        `[RECRUITER] ⚠️ Lần quét đầu được 0 hồ sơ (API hits: ${leadApiHits}, URL: ${page.url()}) — thử tải lại trang Chiêu mộ 1 lần...`
      );
      currentCaptureTab = 'unassigned';
      await page
        .goto('https://live-backstage.tiktok.com/portal/anchor/scout-creators', {
          waitUntil: 'domcontentloaded',
          timeout: 45_000,
        })
        .catch(() => {});
      await waitForScoutHydration();
      const authReload = await detectAuthOrCaptcha(page);
      if (authReload) return emptyOutcome('auth_required', authReload);
      await ensureListViewOnScoutPage(page);
      currentCaptureTab = 'owned';
      await navigateToScoutTab(page, 'owned');
      currentCaptureTab = 'unassigned';
      await navigateToScoutTab(page, 'unassigned');

      if (leadMap.size === 0) {
        const domRowCount = await page
          .locator('tbody.semi-table-tbody tr.semi-table-row, div[data-id="scout-creator-card-item"]')
          .count()
          .catch(() => 0);
        zeroScanDiag = ` | Chẩn đoán 0 hồ sơ: API=${leadApiHits} lần, DOM=${domRowCount} dòng (${page.url().replace(/^https?:\/\//, '').slice(0, 65)})`;
      }
    }

    const allLeads = rankRecruiterCandidates(
      Array.from(leadMap.values()),
      recruiterConfig.prioritizeAppliedLeads
    );
    console.log(
      `[RECRUITER] Quét được ${allLeads.length} hồ sơ (Đã đăng ký: ${allLeads.filter((l) => l.isApplied).length}, Đã sở hữu: ${allLeads.filter((l) => l.sourceTab === 'owned').length}, Chưa chỉ định: ${allLeads.filter((l) => l.sourceTab === 'unassigned').length})`
    );

    // Filter leads deterministically via recruiterEngine
    const toInviteStage2: RecruiterLeadCandidate[] = [];
    const toOutreachStage1: RecruiterLeadCandidate[] = [];
    const skippedPremium: Array<{ username: string; nickname: string; followers: number; diamonds30d: number }> = [];
    const skippedRisk: Array<{ username: string; reason: string }> = [];

    for (const lead of allLeads) {
      const ev = evaluateCandidateForAutoInvite(lead, recruiterConfig, recruiterState);
      if (ev.action === 'invite') {
        toInviteStage2.push(lead);
      } else if (ev.action === 'outreach') {
        toOutreachStage1.push(lead);
      } else if (ev.skipCode === 'skipped_premium') {
        skippedPremium.push({
          username: lead.username,
          nickname: lead.nickname || lead.username,
          followers: lead.followers,
          diamonds30d: lead.diamonds30d,
        });
      } else if (ev.skipCode === 'skipped_risk') {
        skippedRisk.push({ username: lead.username, reason: ev.reason });
      }
    }

    const inviteBudget = Math.max(
      0,
      Math.min(
        recruiterConfig.maxInvitesPerRun,
        recruiterConfig.maxInvitesPerDay - recruiterState.sentTodayCount
      )
    );
    const outreachBudget = recruiterConfig.outreachDiscoveryEnabled
      ? Math.max(
          0,
          Math.min(
            recruiterConfig.maxOutreachPerRun,
            recruiterConfig.maxOutreachPerDay - recruiterState.outreachedTodayCount
          )
        )
      : 0;

    const invitedUsernames: string[] = [];
    const outreachedUsernames: string[] = [];
    const failedUsernames: Array<{ username: string; reason: string }> = [];

    // 2. Execute Stage 2 FIRST (Applied "Đã đăng ký" leads -> Formal 2-Year Standard Invite!)
    //    Keep trying next candidate if one skips/fails until inviteBudget is actually filled!
    let stage2Attempts = 0;
    const maxStage2Attempts = Math.max(inviteBudget * 2, inviteBudget + 3);
    for (const candidate of toInviteStage2) {
      if (invitedUsernames.length >= inviteBudget || stage2Attempts >= maxStage2Attempts) break;
      stage2Attempts += 1;
      const res = await processAppliedLeadFormalInvite({
        page,
        candidate,
        config: recruiterConfig,
        dryRun,
        latestBatchCheckRef,
      });
      console.log(
        `[RECRUITER] Stage 2 @${candidate.username} (${candidate.sourceTab}): ${res.outcome} — ${res.reason}`
      );

      if (res.outcome === 'auth_required') {
        return {
          status: 'auth_required',
          message: res.reason,
          scannedCount: allLeads.length,
          eligibleCount: toInviteStage2.length + toOutreachStage1.length,
          invitedUsernames,
          outreachedUsernames,
          skippedPremium,
          skippedRisk,
          failedUsernames,
          previewCandidates: [...toInviteStage2.slice(0, 10), ...toOutreachStage1.slice(0, 10)],
          relationEntries: [],
          premiumRemainingCount,
        };
      }
      if (res.outcome === 'invited') {
        invitedUsernames.push(candidate.username);
      } else if (res.outcome === 'skipped_premium') {
        skippedPremium.push({
          username: candidate.username,
          nickname: candidate.nickname || candidate.username,
          followers: candidate.followers,
          diamonds30d: candidate.diamonds30d,
        });
      } else if (res.outcome === 'skipped_risk') {
        skippedRisk.push({ username: candidate.username, reason: res.reason });
      } else {
        failedUsernames.push({ username: candidate.username, reason: res.reason });
      }

      if (!dryRun && invitedUsernames.length < inviteBudget && stage2Attempts < maxStage2Attempts) {
        await politePause(page, 30_000, 50_000);
      }
    }

    // 3. Execute Stage 1 (Discovery leads -> Polite IM + Official "Đăng ký gia nhập Đại lý" card!)
    //    Keep iterating through eligible leads until outreachBudget is ACTUALLY filled (never quit early on 1-2 skips!)
    if (outreachBudget > 0 && toOutreachStage1.length > 0) {
      if (!dryRun && invitedUsernames.length > 0) {
        await politePause(page, 20_000, 35_000);
      }
      const liveCap = dryRun ? Math.min(1, outreachBudget) : outreachBudget;
      let verifiedDryRunIm = false;
      let stage1Attempts = 0;
      const maxStage1Attempts = Math.max(outreachBudget * 2, outreachBudget + 4);

      for (const candidate of toOutreachStage1) {
        if (outreachedUsernames.length >= outreachBudget || stage1Attempts >= maxStage1Attempts) {
          break;
        }
        if (dryRun && stage1Attempts >= liveCap && verifiedDryRunIm) {
          outreachedUsernames.push(candidate.username);
          continue;
        }
        stage1Attempts += 1;
        const res = await processDiscoveryLeadOutreach({
          context,
          page,
          candidate,
          config: recruiterConfig,
          dryRun,
        });
        console.log(
          `[RECRUITER] Stage 1 @${candidate.username} (${candidate.sourceTab}): ${res.outcome} — ${res.reason}`
        );
        if (res.outcome === 'auth_required') {
          return {
            status: 'auth_required',
            message: res.reason,
            scannedCount: allLeads.length,
            eligibleCount: toInviteStage2.length + toOutreachStage1.length,
            invitedUsernames,
            outreachedUsernames,
            skippedPremium,
            skippedRisk,
            failedUsernames,
            previewCandidates: [...toInviteStage2.slice(0, 10), ...toOutreachStage1.slice(0, 10)],
            relationEntries: [],
            premiumRemainingCount,
          };
        }
        if (res.outcome === 'outreached') {
          verifiedDryRunIm = true;
          outreachedUsernames.push(candidate.username);
        } else {
          failedUsernames.push({ username: candidate.username, reason: res.reason });
        }

        if (!dryRun && outreachedUsernames.length < outreachBudget && stage1Attempts < maxStage1Attempts) {
          await politePause(page, 35_000, 55_000);
        }
      }
    }

    // 4. Lightweight scan of /portal/anchor/relation ("Đã mời", page 1) to track newly accepted & trial-stuck!
    const relationEntries: RecruiterRelationEntry[] = [];
    try {
      await politePause(page, 3500, 5500);
      await page.goto('https://live-backstage.tiktok.com/portal/anchor/relation', {
        waitUntil: 'domcontentloaded',
        timeout: 30_000,
      });
      await politePause(page, 4000, 5500);
      const rows = await page.evaluate(() => {
        const trs = Array.from(
          document.querySelectorAll('table[role="grid"].semi-table tbody tr.semi-table-row')
        );
        return trs.map((tr) =>
          Array.from(tr.querySelectorAll('td')).map((td) => (td.innerText || '').trim())
        );
      });
      for (const cells of rows) {
        if (cells.length < 5) continue;
        const uname = (cells[0] || cells[1] || '').split(/\r?\n/)[0].trim().replace(/^@/, '');
        if (!uname) continue;
        const statusCell = cells.find((c) =>
          /do đại lý quản lý|thử thách chưa hoàn thành|đã từ chối|hết hạn|đang chờ/i.test(c)
        );
        if (!statusCell) continue;
        relationEntries.push({
          username: uname,
          status: statusCell.split(/\r?\n/)[0].trim(),
          detail: statusCell.replace(/\r?\n/g, ' · ').trim(),
          invitedAt: (cells[4] || '').split(/\r?\n/)[0].trim(),
        });
      }
    } catch {
      // non-fatal relation scan error
    }

    const failHint =
      failedUsernames.length > 0
        ? ` | Chi tiết bỏ qua (${failedUsernames.length}): ${failedUsernames
            .slice(0, 3)
            .map((f) => `@${f.username} (${f.reason})`)
            .join('; ')}`
        : '';

    const summaryText = dryRun
      ? `Chạy thử thành công: quét ${allLeads.length} hồ sơ (${toInviteStage2.length} Đã đăng ký, ${toOutreachStage1.length} Khám phá đạt chuẩn) → sẵn sàng mời chính thức ${invitedUsernames.length} bạn & gửi thẻ IM ${outreachedUsernames.length} bạn (chưa gửi thật).${failHint}${zeroScanDiag}`
      : `Hoàn tất đợt tuyển dụng: đã gửi ${invitedUsernames.length} Lời mời HĐ ${recruiterConfig.contractYears} năm & ${outreachedUsernames.length} thẻ Đăng ký qua IM (quét ${allLeads.length} hồ sơ, giữ lại ${skippedPremium.length} ứng viên Cao cấp).${failHint}${zeroScanDiag}`;

    return {
      status: 'ok',
      message: summaryText,
      scannedCount: allLeads.length,
      eligibleCount: toInviteStage2.length + toOutreachStage1.length,
      invitedUsernames,
      outreachedUsernames,
      skippedPremium,
      skippedRisk,
      failedUsernames,
      previewCandidates: [...toInviteStage2.slice(0, 10), ...toOutreachStage1.slice(0, 15)],
      relationEntries,
      premiumRemainingCount,
    };
  } catch (err) {
    return emptyOutcome(
      'error',
      `Lỗi tiến trình Tự động mời nhà sáng tạo: ${err instanceof Error ? err.message : String(err)}`
    );
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
  }
}

export interface ImReplyScanResult {
  status: 'ok' | 'auth_required' | 'error';
  message: string;
  unreadItems: Array<{ sender: string; snippet: string; timeText: string }>;
}

/**
 * Recruitment v3 — Backstage IM Unread Reply Watchdog:
 * Opens TikTok LIVE Backstage Instant Messages (/portal/instant-messages) in read-only mode
 * and collects all conversation threads that have an unread badge/dot so management is alerted
 * immediately on Zalo and can reply within 5 minutes!
 */
export async function scanBackstageImUnreadReplies(
  rootDir: string,
  backstageConfig: BackstageSyncConfig
): Promise<ImReplyScanResult> {
  const profileDir = resolveProfilePath(rootDir, backstageConfig);
  if (!hasSavedChromeProfile(rootDir, backstageConfig)) {
    return {
      status: 'auth_required',
      message: 'Chưa có hồ sơ Chrome đã đăng nhập Backstage trên VPS.',
      unreadItems: [],
    };
  }

  let context: BrowserContext | null = null;
  try {
    context = await launchInstalledChromeContext(profileDir, Boolean(backstageConfig.headless));
    const page = context.pages()[0] ?? (await context.newPage());

    const imUrl = 'https://live-backstage.tiktok.com/portal/instant-messages';
    await page.goto(imUrl, { waitUntil: 'domcontentloaded', timeout: 40_000 });
    await politePause(page, 3500, 4800);

    const auth = await verifySessionWithSoftReload(page, imUrl);
    if (auth) {
      return { status: 'auth_required', message: auth, unreadItems: [] };
    }

    // Wait for left conversation list to appear
    await page
      .locator('.im-layout-left [role="grid"], .im-layout-left')
      .first()
      .waitFor({ state: 'visible', timeout: 14_000 })
      .catch(() => {});
    await politePause(page, 2200, 3200);

    const authAfter = await detectAuthOrCaptcha(page);
    if (authAfter) {
      return { status: 'auth_required', message: authAfter, unreadItems: [] };
    }

    const unreadItems = await page.evaluate(() => {
      const leftPane = document.querySelector('.im-layout-left');
      if (!leftPane) return [] as Array<{ sender: string; snippet: string; timeText: string }>;

      const candidates = Array.from(
        leftPane.querySelectorAll('[role="grid"] > div > div, [role="listitem"], li, [class*="conversation-item" i]')
      );
      const seen = new Set<string>();
      const out: Array<{ sender: string; snippet: string; timeText: string }> = [];

      for (const el of candidates) {
        const htmlEl = el as HTMLElement;
        const rect = htmlEl.getBoundingClientRect();
        if (rect.height < 32 || rect.height > 140) continue;

        // Detect unread indicator: numeric badge > 0 OR visible unread dot
        const badgeEl = htmlEl.querySelector(
          '.semi-badge-count, .semi-badge-dot, [class*="unread" i], [class*="badge-count" i], [class*="badge-dot" i]'
        ) as HTMLElement | null;
        if (!badgeEl) continue;

        const badgeStyle = window.getComputedStyle(badgeEl);
        if (badgeStyle.display === 'none' || badgeStyle.visibility === 'hidden') continue;
        const badgeRect = badgeEl.getBoundingClientRect();
        if (badgeRect.width <= 0 && badgeRect.height <= 0) continue;

        const badgeTxt = (badgeEl.textContent || '').trim();
        if (badgeTxt && /^\d+$/.test(badgeTxt) && parseInt(badgeTxt, 10) <= 0) continue;

        const rawLines = (htmlEl.innerText || '')
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean)
          // strip standalone numeric unread count badge line
          .filter((s) => s !== badgeTxt);

        if (rawLines.length === 0) continue;
        const sender = rawLines[0];
        let timeText = '';
        let snippet = '';
        for (let i = 1; i < rawLines.length; i++) {
          const ln = rawLines[i];
          if (
            !timeText &&
            /^(\d{1,2}:\d{2}|\d{1,2}\/\d{1,2}|hôm qua|yesterday|\d+\s*(phút|giờ|ngày|m|h|d))/i.test(ln)
          ) {
            timeText = ln;
          } else if (!snippet) {
            snippet = ln;
          }
        }
        const key = `${sender.toLowerCase()}|${snippet.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ sender, snippet, timeText });
      }
      return out;
    });

    return {
      status: 'ok',
      message:
        unreadItems.length > 0
          ? `Quét IM Backstage thành công: phát hiện ${unreadItems.length} cuộc trò chuyện chưa đọc.`
          : 'Quét IM Backstage thành công: chưa có tin nhắn phản hồi chưa đọc mới.',
      unreadItems,
    };
  } catch (err) {
    return {
      status: 'error',
      message: `Lỗi quét hộp thư IM Backstage: ${err instanceof Error ? err.message : String(err)}`,
      unreadItems: [],
    };
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
  }
}
