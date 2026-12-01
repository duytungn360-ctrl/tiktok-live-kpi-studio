import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDefaultBackstageConfig } from '../src/engine/backstageSync';
import { openBackstageLoginSession } from './backstageSyncWorker';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(process.env.KPI_DATA_DIR || path.join(ROOT_DIR, 'data'));
const CFG_FILE = path.join(DATA_DIR, 'backstage_sync_config.json');

let config = getDefaultBackstageConfig();
try {
  if (fs.existsSync(CFG_FILE)) {
    config = { ...config, ...JSON.parse(fs.readFileSync(CFG_FILE, 'utf8')) };
  }
} catch {
  // use defaults
}

console.log('=====================================================================');
console.log('  🔐 DANG NHAP TIKTOK LIVE BACKSTAGE (1 LAN DUY NHAT TREN VPS)');
console.log('=====================================================================');
console.log('1. Trinh duyet Chrome se mo thang vao trang Thuong khich le Backstage.');
console.log('2. Anh dang nhap tai khoan dai ly nhu binh thuong (tu xu ly 2FA/CAPTCHA neu co).');
console.log('3. Sau khi thay bang KPI hien len day du, DONG CUA SO CHROME de luu phien!');
console.log('=====================================================================\n');

openBackstageLoginSession(ROOT_DIR, config)
  .then((res) => {
    console.log('\n✅', res.msg);
    process.exit(0);
  })
  .catch((err) => {
    console.error('\n❌ Loi mo Chrome:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
