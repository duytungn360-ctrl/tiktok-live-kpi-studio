// server/loginBackstageCli.ts
import fs2 from "node:fs";
import path2 from "node:path";
import { fileURLToPath } from "node:url";

// src/engine/backstageSync.ts
function getDefaultBackstageConfig() {
  return {
    autoSyncEnabled: true,
    syncTime: "07:45",
    backstageUrl: "https://live-backstage.tiktok.com/portal/revenue/task",
    alertZaloOnAuthRequired: true,
    headless: false,
    chromeProfileDir: "data/chrome_backstage_profile"
  };
}

// server/backstageSyncWorker.ts
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
function resolveProfilePath(rootDir, config2) {
  const dir = path.isAbsolute(config2.chromeProfileDir) ? config2.chromeProfileDir : path.resolve(rootDir, config2.chromeProfileDir || "data/chrome_backstage_profile");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
async function launchInstalledChromeContext(userDataDir, headless) {
  const modes = headless ? [true] : [false, true];
  const channels = ["chrome", "msedge"];
  let lastErr = null;
  for (const useHeadless of modes) {
    const commonOpts = {
      headless: useHeadless,
      viewport: { width: 1440, height: 900 },
      args: ["--disable-blink-features=AutomationControlled", "--no-first-run"]
    };
    for (const channel of channels) {
      try {
        return await chromium.launchPersistentContext(userDataDir, {
          ...commonOpts,
          channel
        });
      } catch (err) {
        lastErr = err;
      }
    }
  }
  throw new Error(
    `Kh\xF4ng t\xECm th\u1EA5y Google Chrome ho\u1EB7c Microsoft Edge tr\xEAn VPS. H\xE3y c\xE0i Chrome tr\u01B0\u1EDBc (${lastErr instanceof Error ? lastErr.message : String(lastErr)}).`
  );
}
async function openBackstageLoginSession(rootDir, config2) {
  const profileDir = resolveProfilePath(rootDir, config2);
  const url = config2.backstageUrl || "https://live-backstage.tiktok.com/portal/revenue/task";
  const context = await launchInstalledChromeContext(profileDir, false);
  const page = context.pages()[0] ?? await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45e3 }).catch(() => {
  });
  await new Promise((resolve) => {
    context.on("close", () => resolve());
  });
  return {
    ok: true,
    msg: "\u0110\xE3 l\u01B0u phi\xEAn \u0111\u0103ng nh\u1EADp Chrome Profile Backstage th\xE0nh c\xF4ng!"
  };
}

// server/loginBackstageCli.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var ROOT_DIR = path2.resolve(__dirname, "..");
var DATA_DIR = path2.resolve(process.env.KPI_DATA_DIR || path2.join(ROOT_DIR, "data"));
var CFG_FILE = path2.join(DATA_DIR, "backstage_sync_config.json");
var config = getDefaultBackstageConfig();
try {
  if (fs2.existsSync(CFG_FILE)) {
    config = { ...config, ...JSON.parse(fs2.readFileSync(CFG_FILE, "utf8")) };
  }
} catch {
}
console.log("=====================================================================");
console.log("  \u{1F510} DANG NHAP TIKTOK LIVE BACKSTAGE (1 LAN DUY NHAT TREN VPS)");
console.log("=====================================================================");
console.log("1. Trinh duyet Chrome se mo thang vao trang Thuong khich le Backstage.");
console.log("2. Anh dang nhap tai khoan dai ly nhu binh thuong (tu xu ly 2FA/CAPTCHA neu co).");
console.log("3. Sau khi thay bang KPI hien len day du, DONG CUA SO CHROME de luu phien!");
console.log("=====================================================================\n");
openBackstageLoginSession(ROOT_DIR, config).then((res) => {
  console.log("\n\u2705", res.msg);
  process.exit(0);
}).catch((err) => {
  console.error("\n\u274C Loi mo Chrome:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
