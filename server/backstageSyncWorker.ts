import fs from 'node:fs';
import path from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright-core';
import {
  parseBackstageHours,
  parseBackstageNumber,
} from '../src/engine/backstageSync';
import type { WatchdogScanSnapshot } from '../src/engine/watchdogEngine';
import type {
  BackstageNoticeItem,
  BackstageSyncConfig,
  BackstageSyncCreatorInput,
  BackstageSyncPayload,
  BackstageViolationItem,
} from '../src/types/kpi';

export interface BackstageWorkerResult {
  status: 'ok' | 'auth_required' | 'error';
  message: string;
  payload?: BackstageSyncPayload;
}

export function resolveProfilePath(rootDir: string, config: BackstageSyncConfig): string {
  const dir = path.isAbsolute(config.chromeProfileDir)
    ? config.chromeProfileDir
    : path.resolve(rootDir, config.chromeProfileDir || 'data/chrome_backstage_profile');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function hasSavedChromeProfile(rootDir: string, config: BackstageSyncConfig): boolean {
  const dir = path.isAbsolute(config.chromeProfileDir)
    ? config.chromeProfileDir
    : path.resolve(rootDir, config.chromeProfileDir || 'data/chrome_backstage_profile');
  return (
    fs.existsSync(path.join(dir, 'Default', 'Network', 'Cookies')) ||
    fs.existsSync(path.join(dir, 'Default', 'Cookies')) ||
    fs.existsSync(path.join(dir, 'Local State'))
  );
}

export async function launchInstalledChromeContext(
  userDataDir: string,
  headless: boolean
): Promise<BrowserContext> {
  // Try requested headless mode first; if running in non-interactive background Session 0
  // where GUI launch fails, gracefully fall back to modern headless mode (--headless=new).
  const modes = headless ? [true] : [false, true];
  const channels: Array<'chrome' | 'msedge'> = ['chrome', 'msedge'];
  let lastErr: unknown = null;
  for (const useHeadless of modes) {
    const commonOpts = {
      headless: useHeadless,
      viewport: { width: 1440, height: 900 },
      args: ['--disable-blink-features=AutomationControlled', '--no-first-run'],
    };
    for (const channel of channels) {
      try {
        return await chromium.launchPersistentContext(userDataDir, {
          ...commonOpts,
          channel,
        });
      } catch (err) {
        lastErr = err;
      }
    }
  }
  throw new Error(
    `Không tìm thấy Google Chrome hoặc Microsoft Edge trên VPS. Hãy cài Chrome trước (${lastErr instanceof Error ? lastErr.message : String(lastErr)}).`
  );
}

export async function openBackstageLoginSession(
  rootDir: string,
  config: BackstageSyncConfig
): Promise<{ ok: boolean; msg: string }> {
  const profileDir = resolveProfilePath(rootDir, config);
  const url = config.backstageUrl || 'https://live-backstage.tiktok.com/portal/revenue/task';

  const context = await launchInstalledChromeContext(profileDir, false);
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 }).catch(() => {});

  // Keep open until the user closes the Chrome window after logging in
  await new Promise<void>((resolve) => {
    context.on('close', () => resolve());
  });

  return {
    ok: true,
    msg: 'Đã lưu phiên đăng nhập Chrome Profile Backstage thành công!',
  };
}

export async function detectAuthOrCaptcha(page: Page): Promise<string | null> {
  const url = page.url().toLowerCase();
  if (url.includes('callback_url=') || url.includes('/login') || url.includes('passport')) {
    return 'Phiên đăng nhập TikTok LIVE Backstage đã hết hạn (bị chuyển về trang Đăng nhập).';
  }
  const check = await page.evaluate(() => {
    const txt = (document.body?.innerText || '').slice(0, 6000);

    // 1. Check if authenticated KPI dashboard or Violation Center is already visibly rendered!
    const dashboardLoaded =
      Boolean(
        document.querySelector(
          '#task-description, [data-id="task-description"], #diamond, #task-card-18, button[data-id="index-header-notice"]'
        )
      ) ||
      txt.includes('Tổng thưởng tạm tính') ||
      txt.includes('Thưởng khích lệ tăng bậc') ||
      txt.includes('Trung tâm vi phạm') ||
      txt.includes('Điểm tuân thủ');

    // 2. Only treat a CAPTCHA element as active if it is ACTUALLY VISIBLE (non-zero box & visible CSS)
    //    TikTok always mounts hidden 0x0 captcha SDK containers even when logged in!
    const isVisibleEl = (el: Element): boolean => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity || '1') === 0) {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width >= 80 && rect.height >= 80;
    };

    const captchaEls = Array.from(
      document.querySelectorAll(
        'iframe[src*="captcha" i], .secsdk-captcha-drag-wrapper, .captcha_verify_container, [class*="captcha-modal" i], [id*="secsdk-captcha" i], [id*="captcha_container" i]'
      )
    );
    const hasVisibleCaptcha = captchaEls.some(isVisibleEl);

    // ALWAYS check visible CAPTCHA text even when the dashboard header is already rendered behind the modal!
    const hasVerifyText =
      /(?:kéo thanh trượt để (?:ghép|khớp) hình|verify to continue|complete the puzzle|xác minh để tiếp tục|chọn 2 hình giống nhau|verify your identity)/i.test(
        txt
      );

    if (dashboardLoaded && !hasVisibleCaptcha && !hasVerifyText) {
      return { dashboardLoaded: true, hasVisibleCaptcha: false, hasLoginBtn: false, hasVerifyText: false };
    }

    const hasLoginBtn =
      !dashboardLoaded &&
      /(?:^|\n)\s*(?:Đăng nhập|Log in)\s*(?:\n|$)/i.test(txt);

    return { dashboardLoaded, hasVisibleCaptcha, hasLoginBtn, hasVerifyText };
  });

  if (check.hasVisibleCaptcha || check.hasVerifyText) {
    return 'TikTok LIVE Backstage đang hiển thị hộp thoại xác minh / CAPTCHA. Vui lòng mở DANG_NHAP_BACKSTAGE_1_LAN.bat trên VPS để xác minh trực tiếp.';
  }
  if (check.hasLoginBtn) {
    return 'Tài khoản TikTok LIVE Backstage chưa đăng nhập hoặc phiên đã hết hạn.';
  }
  return null;
}

/**
 * Checks session auth cleanly:
 * - If CAPTCHA is detected: STOP IMMEDIATELY (never wait out or bypass CAPTCHA!).
 * - If a transient login redirect occurs on cold Chrome open (before TikTok SSO cookie settles),
 *   perform 1 polite soft navigation to targetUrl to let existing browser cookies complete SSO.
 */
export async function verifySessionWithSoftReload(
  page: Page,
  targetUrl: string
): Promise<string | null> {
  const firstCheck = await detectAuthOrCaptcha(page);
  if (!firstCheck) return null;
  if (/captcha|xác minh/i.test(firstCheck)) {
    return firstCheck;
  }
  // 1 gentle reload to let saved persistent cookies finish TikTok SSO redirect
  await page.waitForTimeout(3000);
  await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 }).catch(() => {});
  await page.waitForTimeout(4500);
  return detectAuthOrCaptcha(page);
}

async function dismissBackstageOverlays(page: Page) {
  await page
    .evaluate(() => {
      // Gently hide floating chat toast if it overlaps pagination buttons (DOM view only)
      document.querySelectorAll('[role="dialog"]').forEach((el) => {
        if ((el.textContent || '').includes('Bạn có tin nhắn mới')) {
          (el as HTMLElement).style.display = 'none';
        }
      });
    })
    .catch(() => {});
}

async function readVisibleSemiTableWithHeaders(page: Page): Promise<{
  headers: string[];
  rows: string[][];
}> {
  return page.evaluate(() => {
    const table = document.querySelector('table[role="grid"].semi-table');
    if (!table) return { headers: [], rows: [] };
    const headers = Array.from(table.querySelectorAll('thead th')).map((th) =>
      ((th as HTMLElement).innerText || th.textContent || '').trim().toLowerCase()
    );
    const rows = Array.from(table.querySelectorAll('tbody tr.semi-table-row')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) =>
        ((td as HTMLElement).innerText || td.textContent || '').trim()
      )
    );
    return { headers, rows };
  });
}

async function readVisibleSemiTableRows(page: Page): Promise<string[][]> {
  const { rows } = await readVisibleSemiTableWithHeaders(page);
  return rows;
}

function findHeaderCol(headers: string[], patterns: RegExp[], fallback: number): number {
  for (const re of patterns) {
    const idx = headers.findIndex((h) => re.test(h));
    if (idx !== -1) return idx;
  }
  return fallback;
}

async function ensureEligibleTab(page: Page) {
  const clicked = await page
    .evaluate(() => {
      const tabs = Array.from(
        document.querySelectorAll('[role="tab"], .semi-tabs-tab, button')
      );
      const target = tabs.find((el) => {
        const txt = (el.textContent || '').trim().toLowerCase();
        return txt.startsWith('đủ điều kiện') || txt.startsWith('eligible');
      });
      if (target) {
        const isActive =
          target.getAttribute('aria-selected') === 'true' ||
          target.className.includes('active');
        if (!isActive) {
          (target as HTMLElement).click();
          return true;
        }
      }
      return false;
    })
    .catch(() => false);
  if (clicked) {
    await page.waitForTimeout(1600);
  }
}

async function switchToCreatorView(page: Page) {
  const clicked = await page
    .evaluate(() => {
      const radios = Array.from(
        document.querySelectorAll('[data-id="task-detail-view-tab"] .semi-radio, label.semi-radio')
      );
      const target = radios.find((el) =>
        (el.textContent || '').toLowerCase().includes('theo nhà sáng tạo')
      );
      if (target) {
        (target as HTMLElement).click();
        return true;
      }
      return false;
    })
    .catch(() => false);
  if (clicked) {
    await page.waitForTimeout(1600);
  }
}

async function collectTableAcrossPages(
  page: Page,
  maxPages: number,
  onRow: (cells: string[], headers: string[]) => void,
  stopOnZeroDiamonds = false
) {
  for (let p = 1; p <= maxPages; p++) {
    await dismissBackstageOverlays(page);
    const { headers, rows } = await readVisibleSemiTableWithHeaders(page);
    if (rows.length === 0) break;

    let allZeroOnPage = true;
    for (const cells of rows) {
      onRow(cells, headers);
      if (stopOnZeroDiamonds) {
        // Check if any non-currency numeric cell > 0
        const hasPositive = cells.slice(2).some((c) => {
          if (c.includes('$') || c.includes('%')) return false;
          const n = parseBackstageNumber(c.split(/\r?\n/)[0]);
          return n > 0;
        });
        if (hasPositive) allZeroOnPage = false;
      } else {
        allZeroOnPage = false;
      }
    }

    if (stopOnZeroDiamonds && allZeroOnPage) break;

    // Click Page (p + 1) if available and enabled
    const nextPageItem = page.locator(`li[aria-label="Page ${p + 1}"]`).first();
    if ((await nextPageItem.count()) === 0) break;
    await nextPageItem.click({ force: true }).catch(() => {});
    await page.waitForTimeout(1400);
  }
}

export async function runBackstageAutoSync(
  rootDir: string,
  config: BackstageSyncConfig,
  source: 'chrome_auto_0745' | 'chrome_manual'
): Promise<BackstageWorkerResult> {
  const profileDir = resolveProfilePath(rootDir, config);
  if (!hasSavedChromeProfile(rootDir, config)) {
    return {
      status: 'auth_required',
      message:
        'Chưa có hồ sơ Chrome đã đăng nhập Backstage trên VPS. Hãy chạy DANG_NHAP_BACKSTAGE_1_LAN.bat để đăng nhập 1 lần trước!',
    };
  }

  let context: BrowserContext | null = null;
  try {
    context = await launchInstalledChromeContext(profileDir, Boolean(config.headless));
    const page = context.pages()[0] ?? (await context.newPage());

    // Passive read-only JSON interceptor for Backstage's own page API responses
    let interceptedBenchmark = 0;
    let interceptedTotalEligible = 0;
    let interceptedUpdateTimeUnix = 0;
    const apiCreatorDetails = new Map<string, Partial<BackstageSyncCreatorInput>>();

    page.on('response', async (res) => {
      try {
        const url = res.url();
        if (!url.includes('/creators/live/union_platform_api/agency/')) return;
        if (res.status() !== 200) return;

        if (url.includes('get_settle_job_list')) {
          const json = (await res.json()) as {
            SettleJobInfoList?: Array<{ UpdateTime?: number }>;
            data?: { SettleJobInfoList?: Array<{ UpdateTime?: number }> };
          };
          const jobs = json.SettleJobInfoList ?? json.data?.SettleJobInfoList ?? [];
          const upd = Number(jobs[0]?.UpdateTime ?? 0);
          if (upd > interceptedUpdateTimeUnix) interceptedUpdateTimeUnix = upd;
        } else if (url.includes('get_task_settle_detail_list')) {
          const text = await res.text();
          // Specifically look for 100% baseline fields (NOT stage 1 TargetDiamonds which is 70%!)
          const bm = text.match(
            /"(?:BaselineRevenueTargetInDiamond|BenchmarkDiamond|BaseLineDiamond|BaselineDiamond)"\s*:\s*"?(\d{4,})"?/i
          );
          if (bm) interceptedBenchmark = parseInt(bm[1], 10);
        } else if (url.includes('get_anchor_settle_detail_v2')) {
          const json = (await res.json()) as {
            TotalCount?: number;
            DetailList?: Array<Record<string, unknown>>;
            data?: { TotalCount?: number; DetailList?: Array<Record<string, unknown>> };
          };
          const totalCount = Number(json.TotalCount ?? json.data?.TotalCount ?? 0);
          if (totalCount > interceptedTotalEligible) interceptedTotalEligible = totalCount;

          const list = json.DetailList ?? json.data?.DetailList ?? [];
          for (const d of list) {
            const rawUid = String(
              d.AnchorUniqueID || d.DisplayID || d.UniqueID || d.AnchorName || ''
            )
              .trim()
              .replace(/^@/, '');
            if (!rawUid) continue;
            const key = rawUid.toLowerCase();
            const prev = apiCreatorDetails.get(key) ?? { id: rawUid };
            const extra = (d.ExtraDisplayFieldValue as Record<string, unknown>) || {};

            // Exact verified field names & units from live Backstage API:
            // TotalDiamonds / LastMonthTotalDiamonds / PkIncomeDiamondMtd: stringified integer diamonds
            // BroadcastDays: integer days; BroadcastDuration: float hours; SettleDaysInTheSettlePeriod: eligible days
            const totalDia = Number(d.TotalDiamonds ?? 0);
            const prevDia = Number(d.LastMonthTotalDiamonds ?? 0);
            const pkDia = Number(d.PkIncomeDiamondMtd ?? 0);
            const broadcastDays = Number(d.BroadcastDays ?? 0);
            const broadcastDuration = Number(d.BroadcastDuration ?? 0);
            const settleDays = Number(d.SettleDaysInTheSettlePeriod ?? 0);
            const prevTier = Number(d.LastMonthRevenueTierForFullRevenue ?? 0);
            const starDays = Number(extra.PGCDaysAtAgencyMtd ?? 0);
            const actIntDays = Number(extra.ContentPerformanceQualifiedDaysMtd ?? 0);
            const consDays = Number(extra.LiveActivityQualifiedDaysMtd ?? 0);
            const ratio25 = Number(extra.ValidLiveSession25MinRatioL30D ?? 0);

            apiCreatorDetails.set(key, {
              ...prev,
              id: rawUid,
              manager: typeof d.AgentName === 'string' && d.AgentName ? d.AgentName : prev.manager,
              diamonds: totalDia > 0 ? Math.round(totalDia) : prev.diamonds,
              prevMonthDiamonds: prevDia > 0 ? Math.round(prevDia) : prev.prevMonthDiamonds,
              battleDiamonds: pkDia > 0 ? Math.round(pkDia) : prev.battleDiamonds,
              eligibleDays:
                settleDays > 0 && settleDays <= 31 ? Math.round(settleDays) : prev.eligibleDays,
              validLiveDays:
                d.BroadcastDays !== undefined ? Math.round(broadcastDays) : prev.validLiveDays,
              liveHours:
                d.BroadcastDuration !== undefined
                  ? Math.round(broadcastDuration * 10000) / 10000
                  : prev.liveHours,
              prevMonthTier: prevTier >= 1 ? Math.round(prevTier) : prev.prevMonthTier,
              starDays: starDays > 0 ? Math.round(starDays) : prev.starDays,
              activeInteractionDays:
                actIntDays > 0 ? Math.round(actIntDays) : prev.activeInteractionDays,
              consistentPresenceDays:
                consDays > 0 ? Math.round(consDays) : prev.consistentPresenceDays,
              longSessionRatePct:
                ratio25 > 0 ? Math.round(ratio25 * 10000) / 100 : prev.longSessionRatePct,
            });
          }
        }
      } catch {
        // ignore non-json or closed page responses
      }
    });

    // Always navigate to the clean base /portal/revenue/task URL (stripping stale Month/SettleJobID params)
    // so TikTok Backstage automatically redirects straight to the newest active month!
    const rawTargetUrl =
      config.backstageUrl || 'https://live-backstage.tiktok.com/portal/revenue/task';
    let targetUrl = 'https://live-backstage.tiktok.com/portal/revenue/task';
    try {
      const parsed = new URL(rawTargetUrl);
      targetUrl = `${parsed.origin}${parsed.pathname}`;
    } catch {
      targetUrl = 'https://live-backstage.tiktok.com/portal/revenue/task';
    }
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    await page.waitForTimeout(5000);

    // 1. Strict Auth / CAPTCHA check — NEVER bypass! (1 soft cookie reload only on cold SSO bounce)
    const authIssue = await verifySessionWithSoftReload(page, targetUrl);
    if (authIssue) {
      return { status: 'auth_required', message: authIssue };
    }

    // Wait for main KPI summary to appear
    await page
      .waitForSelector('#task-description, [data-id="task-description"], #diamond', {
        timeout: 20_000,
      })
      .catch(() => {});
    await page.waitForTimeout(2000);

    const authIssue2 = await detectAuthOrCaptcha(page);
    if (authIssue2) {
      return { status: 'auth_required', message: authIssue2 };
    }

    // 2. Extract URL Month & Overview Summary Metrics
    const currentUrl = page.url();
    const urlObj = new URL(currentUrl);
    const rawMonth = urlObj.searchParams.get('Month') || '';
    const now = new Date();
    const month = /^\d{6}$/.test(rawMonth)
      ? `${rawMonth.slice(0, 4)}-${rawMonth.slice(4, 6)}`
      : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const overviewDom = await page.evaluate(() => {
      const diamondText = document.querySelector('#diamond, [data-id="diamond"]')?.textContent || '';
      const rateText =
        document.querySelector('#valid-go-live-rate, [data-id="valid-go-live-rate"]')
          ?.textContent || '';
      const activeText =
        document.querySelector('#active-creators, [data-id="active-creators"]')?.textContent || '';
      const totalCardText =
        document.querySelector('#task-description, [data-id="task-description"]')?.textContent || '';
      const fullText = document.body?.innerText || '';
      const updMatch = fullText.match(/Cập nhật gần nhất:\s*([^\n]+)/i);
      const eligMatch = fullText.match(/Đủ điều kiện\s*\((\d+)\)/i);
      return {
        diamondText,
        rateText,
        activeText,
        totalCardText,
        lastUpdatedText: updMatch ? updMatch[1].trim() : '',
        eligibleCount: eligMatch ? parseInt(eligMatch[1], 10) : 0,
      };
    });

    const totalDiamondsReported = parseBackstageNumber(
      (overviewDom.diamondText.match(/[\d.,]+\s*[KkMm]?/) || ['0'])[0]
    );
    const validLiveRatePct = parseBackstageNumber(
      (overviewDom.rateText.match(/[\d.,]+\s*%/) || ['0'])[0]
    );
    const activeCreatorsCount = Math.round(
      parseBackstageNumber((overviewDom.activeText.match(/\b\d+\b/) || ['0'])[0])
    );
    const totalBonusReported = parseBackstageNumber(
      (overviewDom.totalCardText.match(/\$\s*[\d.,]+/) || ['0'])[0]
    );

    const creatorMap = new Map<string, BackstageSyncCreatorInput>();
    const upsertCreator = (idRaw: string, patch: Partial<BackstageSyncCreatorInput>) => {
      const id = String(idRaw || '').split(/\r?\n/)[0].trim().replace(/^@/, '');
      if (!id || id === 'Tổng') return;
      const key = id.toLowerCase();
      const prev = creatorMap.get(key) ?? { id, diamonds: 0 };
      const cleaned: Partial<BackstageSyncCreatorInput> = {};
      for (const [k, v] of Object.entries(patch)) {
        if (v !== undefined && v !== null) {
          (cleaned as Record<string, unknown>)[k] = v;
        }
      }
      creatorMap.set(key, { ...prev, ...cleaned, id: prev.id || id });
    };

    // 3. Overview Creator Table ("Đóng góp -> Theo nhà sáng tạo", ALL pages up to 10)
    await switchToCreatorView(page);
    await collectTableAcrossPages(
      page,
      10,
      (cells, headers) => {
        if (cells.length < 4) return;
        const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
        const dmCol = findHeaderCol(headers, [/kim cương|diamond/i], 3);
        const tagCol = findHeaderCol(headers, [/thưởng khích lệ|incentive/i], 4);
        const name = cells[nameCol];
        const diamonds = Math.round(parseBackstageNumber((cells[dmCol] || '').split(/\r?\n/)[0]));
        const tagsText = (cells[tagCol] || '').toLowerCase();
        upsertCreator(name, {
          diamonds,
          starMaintainEligible: tagsText.includes('duy trì nhãn') ? true : undefined,
          starBreakthroughEligible:
            tagsText.includes('đột phá') || tagsText.includes('tương tác tích cực')
              ? true
              : undefined,
        });
      },
      false
    );

    // 4. Card 1 (#task-card-18): Prev Month Tier & Eligible Days (always switch to "Đủ điều kiện" + header-mapped cols!)
    let card1ActualBonusUsd: number | undefined = undefined;
    const card1 = page.locator('#task-card-18').first();
    if ((await card1.count()) > 0) {
      const card1Text = (await card1.textContent().catch(() => '')) || '';
      const c1Match = card1Text.match(/\$\s*([\d.,]+)/);
      if (c1Match) card1ActualBonusUsd = parseBackstageNumber(c1Match[1]);

      await card1.click({ force: true }).catch(() => {});
      await page.waitForTimeout(2000);
      await switchToCreatorView(page);
      await ensureEligibleTab(page);
      await collectTableAcrossPages(
        page,
        10,
        (cells, headers) => {
          if (cells.length < 6) return;
          const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
          const progCol = findHeaderCol(headers, [/tiến độ|progress/i], 4);
          const prevTierCol = findHeaderCol(headers, [/bậc trong tháng trước|last month/i], 6);
          const eligCol = findHeaderCol(headers, [/số ngày đủ điều kiện|eligible days/i], 7);
          const name = cells[nameCol];
          const prevTierMatch = (cells[prevTierCol] || '').match(/Bậc\s*(\d+)/i);
          const eligMatch = (cells[eligCol] || '').match(/(\d+)\s*d/i);
          const progMatch = (cells[progCol] || '').match(/([\d.,]+)\s*\/\s*[\d.,]+/);
          upsertCreator(name, {
            prevMonthTier: prevTierMatch ? parseInt(prevTierMatch[1], 10) : undefined,
            eligibleDays: eligMatch ? parseInt(eligMatch[1], 10) : undefined,
            diamonds: progMatch ? Math.round(parseBackstageNumber(progMatch[1])) : undefined,
          });
        },
        false
      );
    }

    // 5. Card 2 (#task-card-7): Valid LIVE Days, LIVE Hours (including "27m"!) & Prorated Eligible Days
    let card2ActualBonusUsd: number | undefined = undefined;
    const card2 = page.locator('#task-card-7').first();
    if ((await card2.count()) > 0) {
      const card2Text = (await card2.textContent().catch(() => '')) || '';
      const c2Match = card2Text.match(/\$\s*([\d.,]+)/);
      if (c2Match) card2ActualBonusUsd = parseBackstageNumber(c2Match[1]);

      await card2.click({ force: true }).catch(() => {});
      await page.waitForTimeout(2000);
      await switchToCreatorView(page);
      await ensureEligibleTab(page);
      await collectTableAcrossPages(
        page,
        10,
        (cells, headers) => {
          if (cells.length < 6) return;
          const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
          const dmCol = findHeaderCol(headers, [/kim cương|diamond/i], 4);
          const dayCol = findHeaderCol(headers, [/số ngày phát live|valid live/i], 5);
          const hrsCol = findHeaderCol(headers, [/thời lượng|duration/i], 6);
          const eligCol = findHeaderCol(headers, [/số ngày đủ điều kiện|eligible days/i], 7);

          const name = cells[nameCol];
          const dm = Math.round(parseBackstageNumber((cells[dmCol] || '').split(/\r?\n/)[0]));
          const dayRaw = (cells[dayCol] || '').split(/\r?\n/)[0];
          const dayMatch = dayRaw.match(/(\d+)\s*d/i);
          const hrsRaw = (cells[hrsCol] || '').split(/\r?\n/)[0];
          const hrsMatch = hrsRaw.match(/(\d+\s*h\s*\d*\s*m?|\b\d+\s*m\b)/i);
          const eligMatch = (cells[eligCol] || '').match(/(\d+)\s*d/i);
          upsertCreator(name, {
            diamonds: dm > 0 ? dm : undefined,
            validLiveDays: dayMatch ? parseInt(dayMatch[1], 10) : undefined,
            liveHours: hrsMatch ? parseBackstageHours(hrsMatch[1]) : undefined,
            eligibleDays: eligMatch ? parseInt(eligMatch[1], 10) : undefined,
          });
        },
        false
      );
    }

    // 6. Card 3 (#task-card-13): Battle Diamonds + Actual Card 3 USD + Gap to Next + 100% Benchmark
    let domBenchmark = 0;
    let card3ActualBonusUsd: number | undefined = undefined;
    let card3GapToNextDiamonds: number | undefined = undefined;
    const card3 = page.locator('#task-card-13').first();
    if ((await card3.count()) > 0) {
      const card3Text = (await card3.textContent().catch(() => '')) || '';
      const bonusMatch = card3Text.match(/\$\s*([\d.,]+)/);
      if (bonusMatch) card3ActualBonusUsd = parseBackstageNumber(bonusMatch[1]);
      const gapMatch = card3Text.match(/Nhận\s*([\d.,]+\s*[KkMm]?)\s*Kim cương/i);
      if (gapMatch) card3GapToNextDiamonds = Math.round(parseBackstageNumber(gapMatch[1]));

      await card3.click({ force: true }).catch(() => {});
      await page.waitForTimeout(2000);
      await switchToCreatorView(page);
      await ensureEligibleTab(page);
      await collectTableAcrossPages(
        page,
        10,
        (cells, headers) => {
          if (cells.length < 4) return;
          const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
          const pkCol = findHeaderCol(headers, [/thi đấu|match|battle/i], 4);
          const name = cells[nameCol];
          const pk = Math.round(parseBackstageNumber((cells[pkCol] || '').split(/\r?\n/)[0]));
          if (pk >= 0) upsertCreator(name, { battleDiamonds: pk });
        },
        true
      );

      if (!interceptedBenchmark) {
        const rulesBtn = card3.locator('button[data-id="task-rules"]').first();
        if ((await rulesBtn.count()) > 0) {
          await rulesBtn.click({ force: true }).catch(() => {});
          await page.waitForTimeout(1200);
          const modalText = await page.evaluate(() => document.body?.innerText || '');
          // Prefer exact 100% row value (e.g., "≥ 100% (933.41K)" or "100% ... 933,41K")!
          const m100 = modalText.match(/100%\s*[(\s]*([\d.,]+\s*[KkMm]?)/i);
          if (m100) {
            domBenchmark = Math.round(parseBackstageNumber(m100[1]));
          } else {
            const m = modalText.match(/Bảng quy chuẩn Kim cương[^\d]*([\d.,]+\s*[KkMm]?)/i);
            if (m) domBenchmark = Math.round(parseBackstageNumber(m[1]));
          }
          await page.keyboard.press('Escape').catch(() => {});
        }
      }
    }

    // 7. Card 4 (Star Creator Maintenance): Star Days + Actual Card 4 USD
    let card4ActualBonusUsd: number | undefined = undefined;
    const card4 = page
      .locator('#combination-task-group [id="task-card-policy-3"]')
      .filter({ hasText: /duy trì nhãn/i })
      .first();
    if ((await card4.count()) > 0) {
      const card4Text = (await card4.textContent().catch(() => '')) || '';
      const c4Match = card4Text.match(/\$\s*([\d.,]+)/);
      if (c4Match) card4ActualBonusUsd = parseBackstageNumber(c4Match[1]);

      await card4.click({ force: true }).catch(() => {});
      await page.waitForTimeout(1800);
      await ensureEligibleTab(page);
      await collectTableAcrossPages(
        page,
        3,
        (cells, headers) => {
          if (cells.length < 4) return;
          const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
          const starCol = findHeaderCol(headers, [/nhà sáng tạo ngôi sao|star creator/i], 3);
          const name = cells[nameCol];
          const starMatch = (cells[starCol] || '').match(/(\d+)\s*d/i);
          upsertCreator(name, {
            starMaintainEligible: true,
            starDays: starMatch ? parseInt(starMatch[1], 10) : 0,
          });
        },
        false
      );
    }

    // 8. Ecosystem Sync v4 — Cards 5, 6, 7 (Star Breakthrough: Active Interaction +1%, Consistent Presence +0.5%, Breakthrough +1%)
    // Clicking each card also triggers Backstage's own get_anchor_settle_detail_v2 JSON (exact ContentPerformanceQualifiedDaysMtd / LiveActivityQualifiedDaysMtd / ValidLiveSession25MinRatioL30D)!
    const breakthroughCards: Array<{
      pattern: RegExp;
      field: 'activeInteractionDays' | 'consistentPresenceDays' | 'starDays';
    }> = [
      { pattern: /tương tác tích cực|active interaction/i, field: 'activeInteractionDays' },
      { pattern: /hiện diện nhất quán|consistent presence/i, field: 'consistentPresenceDays' },
      { pattern: /đột phá|breakthrough/i, field: 'starDays' },
    ];
    for (const bc of breakthroughCards) {
      const cardLoc = page
        .locator('#combination-task-group [id^="task-card-"], [data-id^="task-card-"]')
        .filter({ hasText: bc.pattern })
        .first();
      if ((await cardLoc.count()) === 0) continue;
      await cardLoc.click({ force: true }).catch(() => {});
      await page.waitForTimeout(1600);
      await switchToCreatorView(page);
      await ensureEligibleTab(page);
      await collectTableAcrossPages(
        page,
        3,
        (cells, headers) => {
          if (cells.length < 4) return;
          const nameCol = findHeaderCol(headers, [/nhà sáng tạo|creator/i], 1);
          const daysCol = findHeaderCol(
            headers,
            [/số ngày|đủ điều kiện|ngày đạt|qualified|tiến độ/i],
            3
          );
          const ratioCol = findHeaderCol(headers, [/25\s*phút|25\s*min|tỷ lệ phiên|ratio/i], -1);
          const name = cells[nameCol];
          const dayMatch = (cells[daysCol] || '').match(/(\d+)\s*d\b/i);
          const ratioMatch =
            ratioCol >= 0 ? (cells[ratioCol] || '').match(/([\d.,]+)\s*%/) : null;
          const patch: Partial<BackstageSyncCreatorInput> = {
            starBreakthroughEligible: true,
          };
          if (dayMatch) patch[bc.field] = parseInt(dayMatch[1], 10);
          if (ratioMatch) patch.longSessionRatePct = parseBackstageNumber(ratioMatch[1]);
          upsertCreator(name, patch);
        },
        false
      );
    }

    // Merge intercepted JSON enrichment (prefer exact API float hours/prevMonthDiamonds when available!)
    for (const [key, apiData] of apiCreatorDetails.entries()) {
      const existing = creatorMap.get(key);
      if (existing) {
        creatorMap.set(key, {
          ...existing,
          manager: existing.manager || apiData.manager,
          diamonds: existing.diamonds > 0 ? existing.diamonds : apiData.diamonds ?? existing.diamonds,
          prevMonthDiamonds: apiData.prevMonthDiamonds ?? existing.prevMonthDiamonds,
          battleDiamonds: existing.battleDiamonds ?? apiData.battleDiamonds,
          eligibleDays: apiData.eligibleDays ?? existing.eligibleDays,
          validLiveDays: existing.validLiveDays ?? apiData.validLiveDays,
          liveHours: apiData.liveHours ?? existing.liveHours,
          prevMonthTier: existing.prevMonthTier ?? apiData.prevMonthTier,
          starDays: existing.starDays ?? apiData.starDays,
          activeInteractionDays: existing.activeInteractionDays ?? apiData.activeInteractionDays,
          consistentPresenceDays: existing.consistentPresenceDays ?? apiData.consistentPresenceDays,
          longSessionRatePct: existing.longSessionRatePct ?? apiData.longSessionRatePct,
        });
      }
    }

    const creators = Array.from(creatorMap.values());
    if (creators.length === 0) {
      return {
        status: 'error',
        message:
          'Đã mở được Backstage nhưng không đọc được dòng Idol nào (trang có thể tải chậm hoặc giao diện thay đổi).',
      };
    }

    const payload: BackstageSyncPayload = {
      source,
      capturedAt: new Date().toISOString(),
      month,
      totalBonusReported: totalBonusReported || undefined,
      totalDiamondsReported: totalDiamondsReported || undefined,
      diamondBenchmark: interceptedBenchmark || domBenchmark || undefined,
      card1ActualBonusUsd,
      card2ActualBonusUsd,
      card3ActualBonusUsd,
      card4ActualBonusUsd,
      card3GapToNextDiamonds,
      validLiveRatePct: validLiveRatePct || undefined,
      activeCreatorsCount: activeCreatorsCount || undefined,
      totalEligibleCount: Math.max(interceptedTotalEligible, overviewDom.eligibleCount) || undefined,
      lastUpdatedText: overviewDom.lastUpdatedText || undefined,
      updateTimeUnix: interceptedUpdateTimeUnix || undefined,
      creators,
    };

    return {
      status: 'ok',
      message: `Đã trích xuất thành công ${creators.length} Idol từ TikTok LIVE Backstage (${month}).`,
      payload,
    };
  } catch (err) {
    return {
      status: 'error',
      message: `Lỗi đồng bộ Chrome Backstage: ${err instanceof Error ? err.message : String(err)}`,
    };
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
  }
}

export interface WatchdogWorkerResult {
  status: 'ok' | 'auth_required' | 'error';
  message: string;
  snapshot?: WatchdogScanSnapshot;
}

function mapNoticeTypeToCategory(
  noticeType: number
): { category: BackstageNoticeItem['category']; label: string } {
  if (noticeType === 15) return { category: 'violation', label: 'Vi phạm' };
  if (noticeType === 1) return { category: 'creator', label: 'Nhà sáng tạo' };
  if (noticeType === 6 || noticeType === 16) return { category: 'operation', label: 'Vận hành' };
  return { category: 'other', label: 'Hệ thống' };
}

function formatUnixVn(sec: number): string {
  if (!sec || !Number.isFinite(sec)) return '';
  const ms = sec > 1e12 ? sec : sec * 1000;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export async function runBackstageWatchdogScan(
  rootDir: string,
  config: BackstageSyncConfig,
  monthKey: string // YYYY-MM
): Promise<WatchdogWorkerResult> {
  const profileDir = resolveProfilePath(rootDir, config);
  if (!hasSavedChromeProfile(rootDir, config)) {
    return {
      status: 'auth_required',
      message:
        'Chưa có hồ sơ Chrome đã đăng nhập Backstage trên VPS. Hãy chạy DANG_NHAP_BACKSTAGE_1_LAN.bat trước!',
    };
  }

  let context: BrowserContext | null = null;
  try {
    context = await launchInstalledChromeContext(profileDir, Boolean(config.headless));
    const page = context.pages()[0] ?? (await context.newPage());

    let unreadTotal = 0;
    const unreadByCategory = { creator: 0, violation: 0, operation: 0 };
    const noticeMap = new Map<string, BackstageNoticeItem>();
    const violationMap = new Map<string, BackstageViolationItem>();
    let interceptedHealthScore: number | null = null;

    const ingestNoticeJson = (json: Record<string, unknown>) => {
      const dataObj = (json.data as Record<string, unknown>) || json;
      // Preview counts
      const previewList = dataObj.list;
      if (Array.isArray(previewList)) {
        let sumUnread = 0;
        for (const item of previewList as Array<Record<string, unknown>>) {
          const total = Number(item.Total ?? 0);
          const readTotal = Number(item.ReadTotal ?? 0);
          const unread = Math.max(0, total - readTotal);
          sumUnread += unread;
          const typeInfo = (item.typeInfo as Record<string, unknown>) || {};
          const typeName = String(typeInfo.typeName || '').toLowerCase();
          if (typeName.includes('nhà sáng tạo')) unreadByCategory.creator = unread;
          else if (typeName.includes('vi phạm')) unreadByCategory.violation = unread;
          else if (typeName.includes('vận hành')) unreadByCategory.operation = unread;

          const preview = item.previewNotice as Record<string, unknown> | undefined;
          if (preview && preview.id) {
            const nid = String(preview.id);
            const nType = Number(preview.noticeType ?? 0);
            const mapped = mapNoticeTypeToCategory(nType);
            const sendTime = Number(preview.sendTime ?? 0);
            if (!noticeMap.has(nid)) {
              noticeMap.set(nid, {
                id: nid,
                category: mapped.category,
                categoryLabel: mapped.label,
                title: String(preview.title || 'Thông báo TikTok').trim(),
                content: String(preview.content || '').trim(),
                sendTime,
                sendTimeText: formatUnixVn(sendTime),
                readStatus: Number(preview.readStatus) === 1 ? 'unread' : 'read',
                detailPage: typeof preview.detailPage === 'string' ? preview.detailPage : undefined,
              });
            }
          }
        }
        if (sumUnread > 0) unreadTotal = sumUnread;
      }

      // Full notice feed list
      const feed = dataObj.NoticeList;
      if (Array.isArray(feed)) {
        for (const group of feed as Array<Record<string, unknown>>) {
          const aggr = Array.isArray(group.AggrNoticeList)
            ? (group.AggrNoticeList as Array<Record<string, unknown>>)
            : [group];
          for (const n of aggr) {
            const nid = String(n.id || n.NoticeID || '').trim();
            if (!nid) continue;
            const nType = Number(n.noticeType ?? n.NoticeType ?? 0);
            const mapped = mapNoticeTypeToCategory(nType);
            const sendTime = Number(n.sendTime ?? n.SendTime ?? 0);
            noticeMap.set(nid, {
              id: nid,
              category: mapped.category,
              categoryLabel: mapped.label,
              title: String(n.title || n.Title || 'Thông báo TikTok').trim(),
              content: String(n.content || n.Content || '').trim(),
              sendTime,
              sendTimeText: formatUnixVn(sendTime),
              readStatus: Number(n.readStatus ?? n.ReadStatus) === 1 ? 'unread' : 'read',
              detailPage: typeof n.detailPage === 'string' ? n.detailPage : undefined,
            });
          }
        }
      }
    };

    page.on('response', async (res) => {
      try {
        const url = res.url();
        if (res.status() !== 200) return;
        if (
          url.includes('/notice/get_agency_notice_preview') ||
          url.includes('/notice/get_agency_notice_list')
        ) {
          const json = (await res.json()) as Record<string, unknown>;
          ingestNoticeJson(json);
        } else if (url.includes('GetHealthScoreRecord')) {
          const json = (await res.json()) as {
            Score?: number;
            data?: { Score?: number };
          };
          const s = Number(json.Score ?? json.data?.Score ?? NaN);
          if (Number.isFinite(s) && s >= 0 && s <= 100) {
            interceptedHealthScore = Math.round(s);
          }
        }
      } catch {
        // ignore
      }
    });

    const ym = monthKey.replace('-', '');
    const violationUrl = `https://live-backstage.tiktok.com/portal/punishment/violation-center?activeCard=201&month=${ym}`;
    await page.goto(violationUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    await page.waitForTimeout(4500);

    const authIssue = await verifySessionWithSoftReload(page, violationUrl);
    if (authIssue) {
      return { status: 'auth_required', message: authIssue };
    }

    // 1. Fetch full notification feed in-page (read-only, NEVER marks notifications as read!)
    try {
      const feedJson = await page.evaluate(async () => {
        const ts = Math.floor(Date.now() / 1000);
        const r = await fetch(
          `/creators/live/union_platform_api/notice/get_agency_notice_list/?UserID=0&FactionID=0&Language=11&Limit=20&Offset=0&Version=${ts}`,
          { credentials: 'include' }
        );
        if (!r.ok) return null;
        return r.json();
      });
      if (feedJson && typeof feedJson === 'object') {
        ingestNoticeJson(feedJson as Record<string, unknown>);
      }
    } catch {
      // fallback to intercepted preview notices
    }

    // Also read unread bell badge count from DOM if preview API didn't fire
    if (unreadTotal === 0) {
      const badgeNum = await page
        .evaluate(() => {
          const btn = document.querySelector('button[data-id="index-header-notice"]');
          const parentTxt = btn?.parentElement?.textContent || btn?.textContent || '';
          const m = parentTxt.match(/\d+/);
          return m ? parseInt(m[0], 10) : 0;
        })
        .catch(() => 0);
      if (badgeNum > 0) unreadTotal = badgeNum;
    }

    // 2. Read Violation Center DOM table rows using HEADER-AWARE column mapping!
    // Production Bug Fix #3: Never read count column ("1") as creatorId ("@1") — dynamically map by table header!
    const { headers: violHeaders, rows: violationRows } = await readVisibleSemiTableWithHeaders(page);
    const reasonCol = findHeaderCol(violHeaders, [/lý do|vi phạm|reason|violation/i], 0);
    const accountCol = findHeaderCol(
      violHeaders,
      [/nhà sáng tạo|tài khoản|creator|account|anchor|người dùng/i],
      -1
    );
    const timeCol = findHeaderCol(violHeaders, [/thời gian|ngày|time|date/i], 2);
    const penaltyCol = findHeaderCol(violHeaders, [/hình phạt|xử phạt|penalty|hậu quả/i], 3);
    const statusCol = findHeaderCol(violHeaders, [/trạng thái|kháng cáo|status|appeal/i], 4);
    const deadlineCol = findHeaderCol(violHeaders, [/hạn|deadline|thời hạn/i], 5);
    const managerCol = findHeaderCol(violHeaders, [/quản lý|đại diện|manager|agent/i], 6);

    for (const cells of violationRows) {
      if (cells.length < 4) continue;
      const reason = (cells[reasonCol] || cells[0] || '').trim();
      if (!reason || reason.toLowerCase().includes('chưa có dữ liệu')) continue;

      let rawAccount =
        accountCol >= 0 && accountCol < cells.length
          ? (cells[accountCol] || '').split(/\r?\n/)[0].trim().replace(/^@/, '')
          : '';
      // Reject purely numeric count cells like "1", "2" (grouped violation summary table!)
      if (!rawAccount || /^\d+$/.test(rawAccount)) {
        const handleCell = cells.find(
          (c, idx) =>
            idx !== reasonCol &&
            /@[a-z0-9._]{2,}/i.test(c)
        );
        if (handleCell) {
          const m = handleCell.match(/@([a-z0-9._]{2,})/i);
          rawAccount = m ? m[1] : '';
        } else {
          rawAccount = '';
        }
      }
      const violationTime = (cells[timeCol] || '').replace(/\r?\n/g, ' ').trim();
      const penalty = (cells[penaltyCol] || '').replace(/\r?\n/g, ' / ').trim();
      const appealStatus = (cells[statusCol] || '').replace(/\r?\n/g, ' ').trim();
      const appealDeadline = (cells[deadlineCol] || '').replace(/\r?\n/g, ' ').trim();
      const manager = (cells[managerCol] || '').trim();
      const creatorLabel = rawAccount || 'Xem chi tiết trên Backstage';
      const vid = `${ym}_${rawAccount || 'summary'}_${violationTime}_${reason.slice(0, 32)}`;
      violationMap.set(vid, {
        id: vid,
        creatorId: creatorLabel,
        reason,
        violationTime,
        penalty,
        appealStatus,
        appealDeadline,
        manager,
        month: monthKey,
      });
    }

    // 3. Check Compliance Health Score (/portal/punishment/health-score)
    // Prefer exact GetHealthScoreRecord API JSON field `Score`; DOM fallback strictly scoped to <main>
    // (NEVER match top-bar notification bell badge like "33" / "34" outside <main>!)
    let healthScore: number | null = interceptedHealthScore;
    try {
      await page.goto('https://live-backstage.tiktok.com/portal/punishment/health-score', {
        waitUntil: 'domcontentloaded',
        timeout: 30_000,
      });
      await page.waitForTimeout(3000);
      if (interceptedHealthScore !== null) {
        healthScore = interceptedHealthScore;
      } else {
        healthScore = await page.evaluate(() => {
          const scope = document.querySelector('main') || document.querySelector('[class*="healthScore" i]');
          if (!scope) return null;
          // 1. Exact Backstage score value element inside <main>
          const scoreEl = scope.querySelector('div[class*="scoreValue-"], [class*="scoreValue"]');
          if (scoreEl) {
            const raw = parseInt((scoreEl.textContent || '').trim(), 10);
            if (Number.isFinite(raw) && raw >= 0 && raw <= 100) return raw;
          }
          // 2. Scoped text match inside <main> ONLY ("Điểm tuân thủ hiện tại\n100\ntrên 100 điểm")
          const txt = (scope as HTMLElement).innerText || '';
          const m1 = txt.match(/Điểm tuân thủ hiện tại[\s\r\n]*(\d{1,3})[\s\r\n]*(?:trên\s*100|\/\s*100)/i);
          if (m1) {
            const v = parseInt(m1[1], 10);
            if (v >= 0 && v <= 100) return v;
          }
          const m2 = txt.match(/(\d{1,3})[\s\r\n]*(?:trên\s*100\s*điểm|\/\s*100)/i);
          if (m2) {
            const v = parseInt(m2[1], 10);
            if (v >= 0 && v <= 100) return v;
          }
          return null;
        });
      }
    } catch {
      // keep interceptedHealthScore or null if page failed
    }

    const notices = Array.from(noticeMap.values()).sort((a, b) => b.sendTime - a.sendTime);
    const violations = Array.from(violationMap.values());

    return {
      status: 'ok',
      message: `Đã quét ${notices.length} thông báo (${unreadTotal} chưa đọc), ${violations.length} vi phạm (${monthKey}), Điểm tuân thủ: ${healthScore ?? 'N/A'}/100.`,
      snapshot: {
        month: monthKey,
        healthScore,
        unreadTotal,
        unreadByCategory,
        notices,
        violations,
      },
    };
  } catch (err) {
    return {
      status: 'error',
      message: `Lỗi quét Thông báo & Vi phạm Backstage: ${err instanceof Error ? err.message : String(err)}`,
    };
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
  }
}
