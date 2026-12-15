import { parseIdolWebPayload } from '../src/engine/realtimeOverlay';
import { getVnTimeParts } from '../src/engine/reportBuilder';
import type { IdolRealtimeFeedSnapshot, IdolWebRealtimeConfig } from '../src/types/kpi';

interface SessionCache {
  key: string; // baseUrl|username
  token: string;
  userDisplayName: string;
  etag: string;
  lastSnapshot: IdolRealtimeFeedSnapshot | null;
  lastLoginFailTs: number;
  lastLoginFailMsg: string;
}

const sessionCache: SessionCache = {
  key: '',
  token: '',
  userDisplayName: '',
  etag: '',
  lastSnapshot: null,
  lastLoginFailTs: 0,
  lastLoginFailMsg: '',
};

const LOGIN_FAIL_COOLDOWN_MS = 10 * 60_000; // Matches app.py 10-min rate-limit protection

function cleanBaseUrl(url: string): string {
  return String(url || 'http://127.0.0.1:8080').trim().replace(/\/+$/, '');
}

export function resetIdolWebSessionCache() {
  sessionCache.key = '';
  sessionCache.token = '';
  sessionCache.userDisplayName = '';
  sessionCache.etag = '';
  sessionCache.lastLoginFailTs = 0;
  sessionCache.lastLoginFailMsg = '';
}

export function getCachedIdolWebSnapshot(): IdolRealtimeFeedSnapshot | null {
  return sessionCache.lastSnapshot;
}

export function getIdolWebConnectionInfo(): {
  connected: boolean;
  userDisplayName: string;
} {
  return {
    connected: Boolean(sessionCache.token && sessionCache.lastSnapshot),
    userDisplayName: sessionCache.userDisplayName,
  };
}

async function loginToIdolWeb(
  config: IdolWebRealtimeConfig,
  options?: { bypassCooldown?: boolean }
): Promise<{ ok: boolean; token?: string; displayName?: string; msg: string }> {
  const base = cleanBaseUrl(config.baseUrl);
  const username = String(config.username || '').trim();
  const pin = String(config.pin || '').trim();
  const cacheKey = `${base}|${username.toLowerCase()}`;

  if (!username || !pin) {
    return {
      ok: false,
      msg: 'Chưa nhập Tên đăng nhập & Mã PIN tài khoản TikTok Idol Web (Port 8080).',
    };
  }

  if (
    !options?.bypassCooldown &&
    sessionCache.key === cacheKey &&
    sessionCache.lastLoginFailTs > 0 &&
    Date.now() - sessionCache.lastLoginFailTs < LOGIN_FAIL_COOLDOWN_MS
  ) {
    return {
      ok: false,
      msg: sessionCache.lastLoginFailMsg || 'Đang tạm nghỉ sau lỗi đăng nhập (chống giới hạn tần suất 429).',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const resp = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, pin }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    let data: { ok?: boolean; token?: string; msg?: string; user?: { display_name?: string; username?: string } } = {};
    try {
      data = (await resp.json()) as typeof data;
    } catch {
      // non-json
    }

    if (!resp.ok || !data.ok || !data.token) {
      const msg = data.msg || `TikTok Idol Web từ chối đăng nhập (HTTP ${resp.status})`;
      sessionCache.key = cacheKey;
      sessionCache.token = '';
      sessionCache.lastLoginFailTs = Date.now();
      sessionCache.lastLoginFailMsg = msg;
      return { ok: false, msg };
    }

    const displayName = String(data.user?.display_name || data.user?.username || username).trim();
    sessionCache.key = cacheKey;
    sessionCache.token = String(data.token).trim();
    sessionCache.userDisplayName = displayName;
    sessionCache.etag = '';
    sessionCache.lastLoginFailTs = 0;
    sessionCache.lastLoginFailMsg = '';
    return {
      ok: true,
      token: sessionCache.token,
      displayName,
      msg: `Đã đăng nhập TikTok Idol Web (${displayName})`,
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      msg: `Không kết nối được TikTok Idol Web (${base}): ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * Strictly read-only fetch against TikTok Idol Web GET /api/tiktok/idols (uses RAM cache + ETag 304).
 * Never mutates anything on Port 8080!
 */
export async function fetchIdolWebRealtimeSnapshot(
  config: IdolWebRealtimeConfig,
  options?: { forceFresh?: boolean; bypassLoginCooldown?: boolean }
): Promise<{
  ok: boolean;
  authRequired?: boolean;
  notModified?: boolean;
  snapshot: IdolRealtimeFeedSnapshot | null;
  msg: string;
}> {
  const base = cleanBaseUrl(config.baseUrl);
  const username = String(config.username || '').trim();
  const cacheKey = `${base}|${username.toLowerCase()}`;

  if (sessionCache.key !== cacheKey) {
    sessionCache.token = '';
    sessionCache.etag = '';
    sessionCache.userDisplayName = '';
  }

  if (!sessionCache.token) {
    const loginRes = await loginToIdolWeb(config, {
      bypassCooldown: options?.bypassLoginCooldown,
    });
    if (!loginRes.ok) {
      return {
        ok: false,
        authRequired: true,
        snapshot: sessionCache.lastSnapshot,
        msg: loginRes.msg,
      };
    }
  }

  const doGet = async (token: string, allowEtag: boolean) => {
    const qs = new URLSearchParams();
    if (config.companyId && config.companyId.trim()) {
      qs.set('company_id', config.companyId.trim());
    }
    const qStr = qs.toString() ? `?${qs.toString()}` : '';
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    };
    if (allowEtag && sessionCache.etag && sessionCache.lastSnapshot) {
      headers['If-None-Match'] = sessionCache.etag;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(`${base}/api/tiktok/idols${qStr}`, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      clearTimeout(timer);
      return resp;
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  };

  try {
    let resp = await doGet(sessionCache.token, !options?.forceFresh);

    // If token expired (HTTP 401), re-authenticate ONCE via official /api/auth/login
    if (resp.status === 401) {
      sessionCache.token = '';
      sessionCache.etag = '';
      const relogin = await loginToIdolWeb(config, {
        bypassCooldown: options?.bypassLoginCooldown,
      });
      if (!relogin.ok || !relogin.token) {
        return {
          ok: false,
          authRequired: true,
          snapshot: sessionCache.lastSnapshot,
          msg: relogin.msg,
        };
      }
      resp = await doGet(relogin.token, false);
    }

    const vnNow = getVnTimeParts();
    const nowMs = Date.now();
    const vnLabel = `${vnNow.timeStr} ${vnNow.displayDate}`;

    if (resp.status === 304 && sessionCache.lastSnapshot) {
      const refreshed: IdolRealtimeFeedSnapshot = {
        ...sessionCache.lastSnapshot,
        fetchedAtIso: new Date(nowMs).toISOString(),
        fetchedAtVn: vnLabel,
        fetchedAtTs: nowMs,
      };
      sessionCache.lastSnapshot = refreshed;
      return {
        ok: true,
        notModified: true,
        snapshot: refreshed,
        msg: `Realtime 304 Not Modified (${refreshed.records.length} Idol, cập nhật ${vnLabel})`,
      };
    }

    if (!resp.ok) {
      return {
        ok: false,
        snapshot: sessionCache.lastSnapshot,
        msg: `TikTok Idol Web trả lỗi HTTP ${resp.status}`,
      };
    }

    const newEtag = resp.headers.get('etag') || '';
    const json = (await resp.json()) as unknown;
    const records = parseIdolWebPayload(json);
    const snapshot: IdolRealtimeFeedSnapshot = {
      fetchedAtIso: new Date(nowMs).toISOString(),
      fetchedAtVn: vnLabel,
      fetchedAtTs: nowMs,
      sourceUrl: base,
      totalFromSource: records.length,
      records,
    };

    sessionCache.etag = newEtag;
    sessionCache.lastSnapshot = snapshot;

    return {
      ok: true,
      snapshot,
      msg: `Đã đồng bộ realtime ${records.length} Idol từ TikTok Idol Web (${vnLabel})`,
    };
  } catch (err) {
    return {
      ok: false,
      snapshot: sessionCache.lastSnapshot,
      msg: `Lỗi đọc dữ liệu realtime từ ${base}: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
