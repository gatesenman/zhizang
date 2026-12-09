import type { SyncPushItem, SyncResponse } from '@zhicang/shared';
import { changedSince, applyRemote, getSetting, setSetting } from './db';
import { getBackendUrl, getLicenseToken, getLicenseStatus } from './license';
import { netFetch } from './net-fetch';

const LAST_SYNC_KEY = 'last_sync_at';

export function getLastSyncAt(): number {
  return Number(getSetting(LAST_SYNC_KEY) || 0);
}

// 推送游标用本机时钟（与 bookmarks.updated_at 同源），拉取游标用服务端时钟：
// 两者分开保存，本机与服务器时钟不一致时不会漏推本地修改。
const PUSH_CURSOR_KEY = 'sync_push_cursor';
// 单批推送上限：条数与服务端 SYNC_MAX_PUSH 对齐留余量，字节数远低于服务端请求体上限。
const PUSH_BATCH_ITEMS = 500;
const PUSH_BATCH_BYTES = 1_000_000;
// 拉取时回看一小段，覆盖「其它设备的写入在本次读取之后才提交」的并发窗口；重复下发由 LWW 去重。
const PULL_OVERLAP_MS = 10_000;
const MAX_PULL_PAGES = 1000;

function pushCursor(): number {
  const own = getSetting(PUSH_CURSOR_KEY);
  // 升级前只有一个游标：沿用它，行为与旧版一致。
  return Number(own ?? getSetting(LAST_SYNC_KEY) ?? 0) || 0;
}

export function batchForPush(items: SyncPushItem[]): SyncPushItem[][] {
  const batches: SyncPushItem[][] = [];
  let current: SyncPushItem[] = [];
  let bytes = 0;
  for (const it of items) {
    const size = Buffer.byteLength(JSON.stringify(it));
    if (current.length && (current.length >= PUSH_BATCH_ITEMS || bytes + size > PUSH_BATCH_BYTES)) {
      batches.push(current);
      current = [];
      bytes = 0;
    }
    current.push(it);
    bytes += size;
  }
  if (current.length) batches.push(current);
  return batches;
}

export interface SyncResult {
  pushed: number;
  pulled: number;
  serverTime: number;
}

export type SyncRunResponse =
  | { ok: true; pushed: number; pulled: number; serverTime: number }
  | { ok: false; error: string };

export function toSyncRunResponse(result: SyncResult | null | undefined, fallbackError: string): SyncRunResponse {
  if (
    !result
    || !Number.isFinite(result.pushed)
    || !Number.isFinite(result.pulled)
    || !Number.isFinite(result.serverTime)
  ) {
    return { ok: false, error: fallbackError || 'Sync failed' };
  }
  return { ok: true, ...result };
}

// 双向同步：把本地自上次同步以来的变更推送到云端，并拉取云端变更（last-write-wins）
let running: Promise<SyncResult> | null = null;
const syncStateListeners = new Set<() => void>();

export function getSyncState(): { running: boolean; lastAt: number | null; lastError: string } {
  const lastAt = getLastSyncAt();
  return {
    running: running !== null,
    lastAt: lastAt > 0 ? lastAt : null,
    lastError: getSetting('sync_last_error') || '',
  };
}

export function onSyncStateChange(callback: () => void): () => void {
  syncStateListeners.add(callback);
  return () => syncStateListeners.delete(callback);
}

function emitSyncStateChange(): void {
  for (const callback of syncStateListeners) {
    try {
      callback();
    } catch {
      // State observers must not interfere with synchronization.
    }
  }
}

// 手动同步与定时同步可能同时触发：复用进行中的那一次，避免并发推拉互相覆盖游标。
export function runSync(transport: typeof fetch = netFetch): Promise<SyncResult> {
  if (!running) {
    running = doSync(transport).finally(() => {
      running = null;
      emitSyncStateChange();
    });
    emitSyncStateChange();
  }
  return running;
}

export async function runSyncForIpc(): Promise<SyncRunResponse> {
  try {
    const result = await runSync() as SyncResult | null;
    return toSyncRunResponse(result, getSetting('sync_last_error') || '');
  } catch (error) {
    return { ok: false, error: String((error as Error)?.message ?? error) };
  }
}

async function doSync(transport: typeof fetch): Promise<SyncResult> {
  try {
    const token = getLicenseToken();
    if (!token || !getLicenseStatus().activated) throw new Error('未激活或许可证失效，无法同步');
    const url = `${getBackendUrl().replace(/\/$/, '')}/sync`;
    const post = async (since: number, items: SyncPushItem[]): Promise<SyncResponse> => {
      const res = await transport(url, {
        method: 'POST',
        signal: AbortSignal.timeout(30000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ since, items }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        throw new Error(`同步失败 (${res.status}) ${t.slice(0, 120)}`);
      }
      const data = (await res.json()) as SyncResponse;
      if (!data || !Array.isArray(data.items) || !Number.isFinite(data.serverTime)) throw new Error('同步响应格式无效，未更新同步游标');
      return data;
    };

    const pullStart = getLastSyncAt();
    const local: SyncPushItem[] = changedSince(pushCursor());
    let pulled = 0;
    let serverTime = 0;
    let since = Math.max(0, pullStart - PULL_OVERLAP_MS);

    // 1) 分批推送；每批成功即推进推送游标，中途失败下次从断点续传。
    //    第一批（哪怕为空）同时拉回第一页。
    const batches = batchForPush(local);
    if (!batches.length) batches.push([]);
    let data!: SyncResponse;
    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      const last = i === batches.length - 1;
      // 中间批次只推不拉（since 取极大值），最后一批再带真实游标拉回第一页。
      data = await post(last ? since : Number.MAX_SAFE_INTEGER, batch);
      if (!batch.length) continue;
      // 批量操作会让大量记录共享同一 updated_at：下一批若还有相同时间戳，游标停在它之前，
      // 这样中途失败后重试不会跳过尚未推送的那部分。
      const end = batch[batch.length - 1].updatedAt;
      const cursor = !last && batches[i + 1][0].updatedAt === end ? end - 1 : end;
      if (cursor > pushCursor()) setSetting(PUSH_CURSOR_KEY, String(cursor));
    }
    // 2) 按页拉取直到服务端没有更多变更。
    for (let page = 0; ; page++) {
      pulled += applyRemote(data.items).applied;
      serverTime = data.serverTime;
      if (!data.hasMore || !Number.isFinite(data.nextSince) || data.nextSince! <= since || page >= MAX_PULL_PAGES) {
        since = data.hasMore ? since : data.nextSince ?? data.serverTime;
        break;
      }
      since = data.nextSince!;
      // 每页落盘游标：大库首次同步被打断后可续拉。
      setSetting(LAST_SYNC_KEY, String(since));
      data = await post(since, []);
    }
    setSetting(LAST_SYNC_KEY, String(since || serverTime || Date.now()));
    setSetting('sync_last_error', '');
    return { pushed: local.length, pulled, serverTime };
  } catch (e) {
    setSetting('sync_last_error', String((e as Error).message ?? e));
    throw e;
  }
}

// ---------- 定时自动同步 ----------
const AUTO_ENABLED_KEY = 'sync_auto_enabled';
const AUTO_INTERVAL_KEY = 'sync_auto_interval_min';
const DEFAULT_INTERVAL_MIN = 30;
const MIN_INTERVAL_MIN = 5;

export interface SyncConfig {
  enabled: boolean;
  intervalMin: number;
}

export function getSyncConfig(): SyncConfig {
  const intervalMin = Number(getSetting(AUTO_INTERVAL_KEY) || DEFAULT_INTERVAL_MIN);
  return {
    enabled: getSetting(AUTO_ENABLED_KEY) === '1',
    intervalMin: Number.isFinite(intervalMin) && intervalMin >= MIN_INTERVAL_MIN ? intervalMin : DEFAULT_INTERVAL_MIN,
  };
}

let autoTimer: ReturnType<typeof setInterval> | null = null;
let syncPaused = false;

export function setSyncPaused(value: boolean): void {
  syncPaused = value;
}

export function isSyncPaused(): boolean {
  return syncPaused;
}

// 启动 / 重启定时器：仅在开启时生效；每次执行前由 runSync 校验是否已激活。
// 返回当前生效配置，供设置页回显。变更间隔或开关后调用即可热更新。
export function scheduleAutoSync(): SyncConfig {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
  const cfg = getSyncConfig();
  if (!cfg.enabled) return cfg;
  const ms = cfg.intervalMin * 60 * 1000;
  autoTimer = setInterval(() => {
    // 未激活 / 网络异常时静默跳过，不打断用户。
    if (isSyncPaused()) return;
    runSync().catch(() => undefined);
  }, ms);
  if (autoTimer.unref) autoTimer.unref();
  return cfg;
}

export function setSyncConfig(cfg: Partial<SyncConfig>): SyncConfig {
  if (cfg.enabled && !getLicenseStatus().activated) throw new Error('请先激活有效许可证，再开启自动同步');
  if (cfg.intervalMin != null && !Number.isFinite(cfg.intervalMin)) throw new Error('同步间隔无效');
  if (cfg.enabled != null) setSetting(AUTO_ENABLED_KEY, cfg.enabled ? '1' : '0');
  if (cfg.intervalMin != null) {
    const v = Math.max(MIN_INTERVAL_MIN, Math.floor(cfg.intervalMin));
    setSetting(AUTO_INTERVAL_KEY, String(v));
  }
  return scheduleAutoSync();
}

// app 启动时调用：若已开启自动同步则先尝试同步一次，并启动定时器。
export function initAutoSync(): void {
  const cfg = scheduleAutoSync();
  if (cfg.enabled && !isSyncPaused()) runSync().catch(() => undefined);
}
