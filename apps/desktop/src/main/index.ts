import { metadataPatch, mayReplaceDescription } from './enrichment-policy';
import { captureBookmark } from './capture';
import { saveFullBackup, restoreFullBackup } from './backup';
import { validateLlmConfig, normalizeApiBase } from './service-url';
import { netFetch } from './net-fetch';
import { askBookmarks } from './assistant';
import { app, BrowserWindow, ipcMain, shell, dialog, screen, Menu, nativeTheme, clipboard, globalShortcut, Notification, Tray, net, powerMonitor, type MenuItemConstructorOptions } from 'electron';
import { buildMenu, type MenuLang, type MenuNode } from './menu';
import { buildTrayMenu } from './tray';
import {
  configureQuickCapture,
  DEFAULT_QUICK_CAPTURE,
  extractUrl,
  getQuickCaptureStatus,
  registerQuickCapture,
  type QuickCaptureStatus,
} from './quick-capture';
import { MIN_WINDOW, parseWindowState, resolveWindowState } from './window-state';
import { join } from 'path';
import { pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { randomBytes } from 'crypto';
import type { BookmarkQuery, LlmConfig } from '@zhicang/shared';
import {
  initDb,
  listCategories,
  createCategory,
  renameCategory,
  deleteCategory,
  moveCategory,
  reorderCategories,
  seedRolePreset,
  categoryCounts,
  ensureCategoryByName,
  listTags,
  renameTag,
  deleteTag,
  tagCounts,
  queryBookmarks,
  queryBookmarkIds,
  createBookmark,
  updateBookmark,
  saveBookmarkNotes,
  getDb,
  trashBookmarks,
  purgeTrashedBookmarks,
  restoreBookmarks,
  captureUndoState,
  restoreUndoState,
  emptyTrash,
  trashCount,
  moveBookmarks,
  addTagToBookmarks,
  applyAutoClassification,
  acceptAutoClassification,
  revertAutoClassification,
  listLocalClassificationTargets,
  needsLocalClassification,
  setFavoriteMany,
  setReadStateMany,
  recordVisit,
  findDuplicates,
  mergeDuplicates,
  setSnapshot,
  getSnapshot,
  listSmartFolders,
  createSmartFolder,
  deleteSmartFolder,
  statsOverview,
  getBookmark,
  getBookmarkByUrl,
  nextPendingBookmarks,
  recordFetchFailure,
  recordFetchSuccess,
  recordLinkCheck,
  dueFetchRetries,
  waitingForNetwork,
  attentionCount,
  resetFetchRetry,
  replaceBookmarkUrl,
  countByAiState,
  getSetting,
  setSetting,
  listBookmarksForGraph,
  upsertEmbeddings,
  listLinkTargets,
  clearEmbeddings,
  embeddingStats,
} from './db';
import type { UndoField } from './db';
import { UndoStack, type UndoDetail, type UndoKind } from './undo';
import { ActivityLog, type ActivitySnapshot } from './activity';
import type {
  ReadState,
  SmartFolderRule,
  Bookmark,
  EmbeddingConfig,
  GraphOptions,
} from '@zhicang/shared';
import {
  BUILTIN_RULES,
  classify as classifyBookmark,
  type ClassifyInput,
  type ClassifyRule,
} from './auto-classify';
import {
  buildGraph,
  lexicalSearch,
  denseSearch,
  apiEmbed,
  docText,
  categoryVotes,
} from './graph';
import {
  fetchSiteMeta,
  aiEnrich,
  aiChat,
  checkLink,
  fetchReadable,
  fetchArchive,
  findArchiveSnapshot,
  HttpStatusError,
  TaskQueue,
} from './enrich';
import { classifyFetchError, httpFetchError } from './fetch-status';
import { startBridge, stopBridge, extractUrls } from './bridge';
import {
  importBookmarksHtml,
  exportBookmarksHtml,
  exportJson,
  importJson,
  importCategoriesYaml,
  importCsv,
} from './import-export';
import {
  getLicenseStatus,
  activate,
  deactivate,
  getDeviceId,
  getBackendUrl,
  setBackendUrl,
} from './license';
import {
  runSync,
  runSyncForIpc,
  getLastSyncAt,
  getSyncState,
  onSyncStateChange,
  getSyncConfig,
  setSyncConfig,
  initAutoSync,
  isSyncPaused,
  setSyncPaused,
} from './sync';
import { initAutoUpdate, checkForUpdates, getUpdateStatus, downloadUpdate } from './updater';

// Portable builds keep data next to the executable; installers use Electron's AppData location.
const dataOverride = process.env.ZHICANG_USER_DATA_DIR || (process.env.PORTABLE_EXECUTABLE_DIR ? join(process.env.PORTABLE_EXECUTABLE_DIR, 'ZhiCang-data') : '');
if (dataOverride) {
  try {
    mkdirSync(join(dataOverride, 'session'), { recursive: true });
    app.setPath('userData', dataOverride);
    app.setPath('sessionData', join(dataOverride, 'session'));
  } catch (error) {
    dialog.showErrorBox('数据目录无法使用', '请把便携版移动到有写入权限的文件夹后重试，或检查 ZHICANG_USER_DATA_DIR。\n' + String(error));
    app.exit(1);
  }
}
const primaryInstance = app.requestSingleInstanceLock();
if (!primaryInstance) app.quit();

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;
let trayMenuLang: MenuLang = 'zh';
const queue = new TaskQueue(3);
const undoStack = new UndoStack();
const activityLog = new ActivityLog();
let enrichmentBatchTotal = 0;
let linkActivity = { running: false, checked: 0, total: 0, dead: 0 };
let checkAllLinksPromise: Promise<{ checked: number; dead: number }> | null = null;
let activityBroadcastTimer: ReturnType<typeof setTimeout> | null = null;
let lastActivityBroadcastAt = 0;

const DEFAULT_LLM: LlmConfig = {
  provider: 'deepseek',
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  model: 'deepseek-chat',
  temperature: 0.3,
  concurrency: 3,
  enabled: false,
};

function getLlmConfig(): LlmConfig {
  const raw = getSetting('llm');
  if (!raw) return DEFAULT_LLM;
  try {
    return { ...DEFAULT_LLM, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_LLM;
  }
}

const DEFAULT_EMBEDDING: EmbeddingConfig = {
  mode: 'local',
  localModel: 'Xenova/bge-small-zh-v1.5',
  apiModel: 'text-embedding-3-small',
};

function getEmbeddingConfig(): EmbeddingConfig {
  const raw = getSetting('embedding');
  if (!raw) return DEFAULT_EMBEDDING;
  try {
    return { ...DEFAULT_EMBEDDING, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_EMBEDDING;
  }
}

function broadcast(channel: string, payload: unknown): void {
  mainWindow?.webContents.send(channel, payload);
}

function activitySnapshot(): ActivitySnapshot {
  const pending = queue.pending;
  return {
    enrich: {
      pending,
      total: pending ? enrichmentBatchTotal : 0,
      paused: queue.paused,
    },
    links: { ...linkActivity },
    sync: getSyncState(),
    recent: activityLog.list(),
  };
}

function sendActivitySnapshot(): void {
  activityBroadcastTimer = null;
  lastActivityBroadcastAt = Date.now();
  broadcast('activity:status', activitySnapshot());
}

function emitActivity(): void {
  const remaining = 250 - (Date.now() - lastActivityBroadcastAt);
  if (remaining <= 0) {
    if (activityBroadcastTimer) clearTimeout(activityBroadcastTimer);
    sendActivitySnapshot();
  } else if (!activityBroadcastTimer) {
    activityBroadcastTimer = setTimeout(sendActivitySnapshot, remaining);
  }
}

function pushActivity(entry: Parameters<ActivityLog['push']>[0]): void {
  activityLog.push(entry);
  emitActivity();
}

function resolveActivity(key: string): void {
  if (activityLog.resolve(key)) emitActivity();
}

function runUndoable(
  ids: number[],
  kind: UndoKind,
  fields: UndoField[],
  operation: (uniqueIds: number[]) => void | { createdTagId: number | null },
  detail?: UndoDetail,
): { undo: { id: number; kind: UndoKind; count: number; detail?: UndoDetail } | null } {
  const uniqueIds = [...new Set(ids)];
  if (!uniqueIds.length) return { undo: null };
  const states = captureUndoState(uniqueIds, fields);
  const result = operation(uniqueIds);
  const createdTagId = result && typeof result === 'object' ? result.createdTagId : null;
  const createdTagIds = createdTagId == null ? [] : [createdTagId];
  const count = uniqueIds.length;
  const id = undoStack.push({
    kind,
    count,
    states,
    createdTagIds,
    at: Date.now(),
    ...(detail ? { detail } : {}),
  });
  return { undo: { id, kind, count, ...(detail ? { detail } : {}) } };
}

function emitAiStatus(): void {
  broadcast('ai:status', { counts: countByAiState(), pending: queue.pending });
  emitActivity();
}

onSyncStateChange(() => {
  const state = getSyncState();
  if (state.running) {
    emitActivity();
    return;
  }
  if (state.lastError) {
    pushActivity({
      key: 'sync',
      kind: 'sync',
      level: 'error',
      message: state.lastError,
      retryable: true,
    });
  } else {
    resolveActivity('sync');
  }
  emitActivity();
});

function normalizeClassifyRules(value: unknown): ClassifyRule[] {
  if (!Array.isArray(value)) throw new Error('规则格式无效');
  return value.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('规则格式无效');
    const rule = item as Record<string, unknown>;
    const fields = ['domains', 'keywords', 'categories', 'tags'] as const;
    if (Object.keys(rule).some((key) => !fields.includes(key as (typeof fields)[number]))) {
      throw new Error('规则字段无效');
    }
    const clean: ClassifyRule = {};
    for (const field of fields) {
      const raw = rule[field];
      if (raw === undefined) continue;
      if (!Array.isArray(raw) || raw.some((part) => typeof part !== 'string')) {
        throw new Error('规则字段格式无效');
      }
      const values = [...new Set(
        raw.map((part: string) => part.trim()).filter(Boolean),
      )];
      if (values.length) clean[field] = values;
    }
    return clean;
  }).filter((rule) => !!(rule.domains?.length || rule.keywords?.length || rule.categories?.length || rule.tags?.length));
}

function localClassifyRules(): ClassifyRule[] {
  const raw = getSetting('local_rules');
  if (!raw) return [];
  try {
    return normalizeClassifyRules(JSON.parse(raw));
  } catch {
    return [];
  }
}

function classifyInput(bookmark: Bookmark): ClassifyInput {
  return {
    url: bookmark.url,
    title: bookmark.title,
    description: bookmark.description,
    contentExcerpt: bookmark.contentExcerpt,
  };
}

function runLocalClassificationFor(bookmark: Bookmark, categories = listCategories(), rules = [...localClassifyRules(), ...BUILTIN_RULES]) {
  const input = classifyInput(bookmark);
  const result = classifyBookmark(
    input,
    categories.map(({ id, name, parentId }) => ({ id, name, parentId })),
    rules,
    categoryVotes(input, bookmark.id),
  );
  return applyAutoClassification(bookmark.id, result);
}

function maybeAutoClassifyBookmark(id: number): void {
  if (getSetting('local_classify_enabled') === '0' || !needsLocalClassification(id)) return;
  const bookmark = getBookmark(id);
  if (!bookmark || bookmark.deletedAt) return;
  try {
    runLocalClassificationFor(bookmark);
  } catch (error) {
    console.error('Local classification failed:', error);
  }
}

function runLocalClassification(ids?: number[]): { processed: number; categorized: number; tagged: number } {
  const targets = listLocalClassificationTargets(ids);
  const categories = listCategories();
  const rules = [...localClassifyRules(), ...BUILTIN_RULES];
  return getDb().transaction(() => {
    let processed = 0;
    let categorized = 0;
    let tagged = 0;
    for (const bookmark of targets) {
      processed++;
      try {
        const result = runLocalClassificationFor(bookmark, categories, rules);
        if (result.categoryApplied) categorized++;
        tagged += result.tagsAdded;
      } catch (error) {
        console.error(`Local classification failed for bookmark ${bookmark.id}:`, error);
      }
    }
    return { processed, categorized, tagged };
  })();
}

function classificationIds(value: unknown): number[] {
  if (!Array.isArray(value)) throw new Error('收藏列表格式无效');
  return [...new Set(value.filter((id): id is number => Number.isSafeInteger(id)))];
}

// 富化单条收藏：网络抓取失败与 AI 富化失败分别记录，避免自动重试产生重复错误提示。
async function enrichBookmark(id: number): Promise<void> {
  const bm = getBookmark(id);
  if (!bm || bm.deletedAt) return;
  updateBookmark(id, { aiState: 'processing' });
  emitAiStatus();
  try {
    let meta: Awaited<ReturnType<typeof fetchSiteMeta>>;
    try {
      meta = await fetchSiteMeta(bm.url);
    } catch (error) {
      if (getBookmark(id)?.deletedAt) return;
      const failure = error instanceof HttpStatusError
        ? httpFetchError(error.status)
        : classifyFetchError(error, net.isOnline());
      recordFetchFailure(id, {
        ...failure,
        httpStatus: error instanceof HttpStatusError ? error.status : undefined,
        countAttempt: failure.code !== 'offline',
      });
      pushActivity({
        key: `fetch:${id}`,
        kind: 'fetch',
        level: 'error',
        bookmarkId: id,
        code: failure.code,
        retryable: true,
        message: uiLang() === 'en' ? `Fetch failed (${failure.code})` : `抓取失败（${failure.code}）`,
      });
      const cfg = getLlmConfig();
      const aiConfigured = cfg.enabled && !!cfg.apiKey;
      if (getBookmark(id)) updateBookmark(id, { aiState: aiConfigured ? 'failed' : 'skipped' });
      if (!aiConfigured) maybeAutoClassifyBookmark(id);
      return;
    }
    const current = getBookmark(id);
    if (!current || current.deletedAt) return;
    recordFetchSuccess(id, { finalUrl: meta.finalUrl, httpStatus: meta.status });
    resolveActivity(`fetch:${id}`);
    const patch = metadataPatch(current, meta);
    updateBookmark(id, patch);

    const cfg = getLlmConfig();
    if (cfg.enabled && cfg.apiKey) {
      const cats = listCategories().map((c) => c.name);
      const beforeAi = getBookmark(id)!;
      try {
        const ai = await aiEnrich(beforeAi, meta, cfg, cats);
        const latest = getBookmark(id);
        if (!latest || latest.deletedAt) return;
        const categoryId = ai.suggestedCategory ? ensureCategoryByName(ai.suggestedCategory) : bm.categoryId;
        updateBookmark(id, {
          ...(mayReplaceDescription(bm, beforeAi, latest, meta) ? { description: ai.description || latest.description } : {}),
          tags: [...new Set([...latest.tags, ...ai.tags])],
          categoryId: latest.categoryId ?? categoryId,
          aiState: 'done',
        });
        resolveActivity(`enrich:${id}`);
      } catch (error: any) {
        if (getBookmark(id)) updateBookmark(id, { aiState: 'failed' });
        const errorMessage = String(error?.message ?? error);
        const message = `富化失败：${errorMessage}`;
        pushActivity({
          key: `enrich:${id}`,
          kind: 'enrich',
          level: 'error',
          bookmarkId: id,
          retryable: true,
          message: uiLang() === 'en' ? `Enrichment failed: ${errorMessage}` : message,
        });
        broadcast('toast', { type: 'error', message });
      }
    } else {
      updateBookmark(id, { aiState: 'skipped' });
      maybeAutoClassifyBookmark(id);
      resolveActivity(`enrich:${id}`);
    }
  } finally {
    const updated = getBookmark(id);
    if (updated) broadcast('bookmark:updated', updated);
    emitAiStatus();
  }
}

const queuedIds = new Set<number>();
function enqueue(id: number): void {
  if (queuedIds.has(id)) return;
  queuedIds.add(id);
  enrichmentBatchTotal++;
  queue.push(async () => {
    try {
      await enrichBookmark(id);
    } finally {
      queuedIds.delete(id);
      setTimeout(() => {
        if (queue.pending === 0) {
          enrichmentBatchTotal = 0;
          emitAiStatus();
        }
      }, 0);
    }
  });
  emitAiStatus();
}

function resumePending(): void {
  const pending = nextPendingBookmarks(1000);
  for (const b of pending) enqueue(b.id);
}

let fetchRetryTimer: ReturnType<typeof setInterval> | null = null;
let networkPollTimer: ReturnType<typeof setInterval> | null = null;
let lastKnownOnline = true;

function enqueueNetworkRetries(): void {
  if (!net.isOnline()) return;
  for (const id of waitingForNetwork(200)) enqueue(id);
  enqueueDueFetchRetries();
}

function enqueueDueFetchRetries(): void {
  if (!net.isOnline()) return;
  for (const id of dueFetchRetries(Date.now(), 50)) enqueue(id);
}

function onPowerResume(): void {
  lastKnownOnline = net.isOnline();
  enqueueNetworkRetries();
}

function startFetchRetryScheduler(): void {
  if (fetchRetryTimer) return;
  lastKnownOnline = net.isOnline();
  fetchRetryTimer = setInterval(() => {
    if (net.isOnline()) {
      for (const id of dueFetchRetries(Date.now(), 50)) enqueue(id);
    }
  }, 60_000);
  networkPollTimer = setInterval(() => {
    const online = net.isOnline();
    if (online && !lastKnownOnline) enqueueNetworkRetries();
    else if (online) enqueueDueFetchRetries();
    lastKnownOnline = online;
  }, 15_000);
  fetchRetryTimer.unref?.();
  networkPollTimer.unref?.();
  powerMonitor.on('resume', onPowerResume);
  enqueueNetworkRetries();
}

function stopFetchRetryScheduler(): void {
  if (fetchRetryTimer) clearInterval(fetchRetryTimer);
  if (networkPollTimer) clearInterval(networkPollTimer);
  fetchRetryTimer = null;
  networkPollTimer = null;
  powerMonitor.removeListener('resume', onPowerResume);
}

async function refreshDeadLinkStatus(ids: number[]): Promise<void> {
  const targets = ids
    .map((id) => getBookmark(id))
    .filter((bookmark): bookmark is Bookmark => !!bookmark && bookmark.status === 'dead' && !bookmark.deletedAt);
  let cursor = 0;
  const worker = async (): Promise<void> => {
    while (cursor < targets.length) {
      const bookmark = targets[cursor++];
      const result = await checkLink(bookmark.url);
      const updated = recordLinkCheck(bookmark.id, { httpStatus: result.status, finalUrl: result.finalUrl });
      if (updated) broadcast('bookmark:updated', updated);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, targets.length) }, () => worker()));
}

function retryFetchBookmarks(ids: number[]): { queued: number } {
  const retryIds = resetFetchRetry(classificationIds(ids));
  for (const id of retryIds) {
    const updated = getBookmark(id);
    if (updated) broadcast('bookmark:updated', updated);
    enqueue(id);
  }
  void refreshDeadLinkStatus(retryIds).catch((error) => console.error('Link retry check failed:', error));
  if (retryIds.length) broadcast('bookmarks:changed', { reason: 'fetch-retry' });
  return { queued: retryIds.length };
}

// 批量探活：并发受限，逐条更新并广播进度
function checkAllLinks(): Promise<{ checked: number; dead: number }> {
  if (checkAllLinksPromise) return checkAllLinksPromise;
  const items = listLinkTargets();
  let checked = 0;
  let lastProgressAt = 0;
  let dead = 0;
  const concurrency = 6;
  let cursor = 0;
  linkActivity = { running: true, checked: 0, total: items.length, dead: 0 };
  emitActivity();
  const worker = async (): Promise<void> => {
    while (cursor < items.length) {
      const b = items[cursor++];
      const result = await checkLink(b.url);
      const status = result.status == null || result.status >= 400 ? 'dead' : 'active';
      if (status === 'dead') dead++;
      const updated = recordLinkCheck(b.id, { httpStatus: result.status, finalUrl: result.finalUrl });
      checked++;
      linkActivity = { running: true, checked, total: items.length, dead };
      emitActivity();
      // 进度事件节流：大库探活时不必每条都推一次，结束时必发最后一条。
      const now = Date.now();
      if (checked === items.length || now - lastProgressAt >= 200) {
        lastProgressAt = now;
        broadcast('links:progress', { checked, total: items.length, dead });
      }
      if (updated) broadcast('bookmark:updated', updated);
    }
  };
  const operation = Promise.all(Array.from({ length: concurrency }, () => worker()))
    .then(() => ({ checked, dead }));
  checkAllLinksPromise = operation.then((result) => {
    linkActivity = { running: false, checked, total: items.length, dead };
    const message = uiLang() === 'en'
      ? `Link check complete: checked ${checked}, dead ${dead}`
      : `探活完成：检查 ${checked} 条，失效 ${dead} 条`;
    pushActivity({
      key: 'links',
      kind: 'links',
      level: 'info',
      message,
      retryable: false,
    });
    return result;
  }, (error) => {
    linkActivity = { running: false, checked, total: items.length, dead };
    pushActivity({
      key: 'links',
      kind: 'links',
      level: 'error',
      message: String((error as Error)?.message ?? error),
      retryable: true,
    });
    throw error;
  }).finally(() => {
    linkActivity = { ...linkActivity, running: false };
    checkAllLinksPromise = null;
    emitActivity();
  });
  return checkAllLinksPromise;
}

// 完整静态化存档：抓正文 + 内联图片，存入 snapshots 表
async function archiveBookmark(id: number, readableHtml?: string): Promise<{ content: string; images: number } | null> {
  const b = getBookmark(id);
  if (!b) return null;
  const { html, images } = await fetchArchive(b.url, readableHtml);
  setSnapshot(id, html);
  const updated = getBookmark(id);
  if (updated) broadcast('bookmark:updated', updated);
  return { content: html, images };
}

// 从浏览器插件 / 批量粘贴新增收藏（带去重、可选正文存档、自动富化）
async function addBookmarkFromExternal(input: {
  url: string;
  title?: string;
  description?: string;
  html?: string;
  tags?: string[];
  source?: 'browser' | 'quick';
}): Promise<{ id: number; created: boolean; title: string }> {
  let b: Bookmark;
  try {
    b = createBookmark({
      url: input.url,
      title: input.title,
      description: input.description,
      tags: input.tags,
    });
  } catch {
    // 已存在：返回现有记录
    const existing = getBookmarkByUrl(input.url, true);
    if (existing?.deletedAt) throw new Error('该网址在回收站，请到桌面端明确恢复后再收藏');
    if (existing) return { id: existing.id, created: false, title: existing.title };
    throw new Error('收藏失败');
  }
  enqueue(b.id);
  // 插件带来了正文 HTML：直接存档，无需再抓取
  if (input.html && input.html.length > 200) {
    archiveBookmark(b.id, input.html).catch(() => undefined);
  }
  broadcast('bookmark:updated', b);
  broadcast('bookmarks:changed', { reason: 'external' });
  const message = input.source === 'quick'
    ? (getSetting('ui_lang') === 'en' ? `Quickly saved: ${b.title}` : `已快速收藏：${b.title}`)
    : `已从浏览器收藏：${b.title}`;
  broadcast('toast', { type: 'success', message });
  return { id: b.id, created: true, title: b.title };
}

const QUICK_CAPTURE_KEY = 'quick_capture_shortcut';
const CLOSE_TO_TRAY_KEY = 'close_to_tray';

function uiLang(): MenuLang {
  return getSetting('ui_lang') === 'en' ? 'en' : 'zh';
}

function showNotification(body: string, onClick?: () => void): void {
  if (!Notification.isSupported()) return;
  const notification = new Notification({
    title: uiLang() === 'en' ? 'ZhiCang' : '智藏 ZhiCang',
    body,
  });
  if (onClick) notification.on('click', onClick);
  notification.show();
}

function showMainWindow(): void {
  if (!mainWindow) createWindow();
  if (mainWindow?.isMinimized()) mainWindow.restore();
  mainWindow?.show();
  mainWindow?.focus();
}

function revealBookmarkFromNotification(id: number): void {
  showMainWindow();
  const win = mainWindow;
  if (!win) return;
  const send = (): void => {
    if (!win.isDestroyed()) win.webContents.send('capture:reveal', id);
  };
  if (win.webContents.isLoading()) win.webContents.once('did-finish-load', send);
  else send();
}

async function captureClipboardLink(): Promise<void> {
  const lang = uiLang();
  try {
    const url = extractUrl(clipboard.readText());
    if (!url) {
      showNotification(lang === 'en' ? 'No link on the clipboard.' : '剪贴板中没有链接');
      return;
    }
    const result = await addBookmarkFromExternal({ url, source: 'quick' });
    const body = lang === 'en'
      ? (result.created ? `Saved: ${result.title}` : `Already saved: ${result.title}`)
      : (result.created ? `已收藏：${result.title}` : `已存在：${result.title}`);
    showNotification(body, () => revealBookmarkFromNotification(result.id));
  } catch (error) {
    const detail = String((error as Error)?.message ?? error);
    if (detail.includes('回收站')) {
      showNotification(lang === 'en'
        ? 'This link is in the Trash. Restore it in the app before saving again.'
        : detail);
    } else if (detail.includes('收藏失败')) {
      showNotification(lang === 'en' ? 'Unable to save this link.' : detail);
    } else {
      showNotification(lang === 'en' ? `Unable to save this link: ${detail}` : `快速收藏失败：${detail}`);
    }
  }
}

function broadcastQuickCaptureStatus(status: QuickCaptureStatus): void {
  const win = mainWindow;
  if (!win || win.isDestroyed()) return;
  const send = (): void => {
    if (!win.isDestroyed()) win.webContents.send('capture:status', status);
  };
  if (win.webContents.isLoading()) win.webContents.once('did-finish-load', send);
  else send();
}

async function addBatchUrls(urls: string[]): Promise<{ created: number; skipped: number }> {
  let createdN = 0;
  let skipped = 0;
  for (const url of urls) {
    try {
      const b = createBookmark({ url });
      enqueue(b.id);
      createdN++;
    } catch {
      skipped++;
    }
  }
  if (createdN) {
    broadcast('bookmarks:changed', { reason: 'batch' });
    const message = `批量导入完成：新增 ${createdN}，跳过 ${skipped}`;
    pushActivity({
      key: 'import',
      kind: 'import',
      level: 'info',
      message,
      retryable: false,
    });
    broadcast('toast', { type: 'success', message });
  }
  return { created: createdN, skipped };
}

function searchBookmarks(q: string, limit = 20): Bookmark[] {
  if (!q || !q.trim()) return queryBookmarks({ sort: 'created_desc', limit, offset: 0 }).items;
  return queryBookmarks({ keyword: q.trim(), limit, offset: 0 }).items;
}

function recentBookmarks(limit = 20): Bookmark[] {
  return queryBookmarks({ sort: 'created_desc', limit, offset: 0 }).items;
}

async function getArchiveContent(id: number): Promise<{ title: string; content: string } | null> {
  const b = getBookmark(id);
  if (!b) return null;
  let snap = getSnapshot(id);
  if (!snap || !snap.content) {
    const r = await archiveBookmark(id);
    if (r) snap = { content: r.content, savedAt: Date.now() };
  }
  return { title: b.title, content: snap?.content || '' };
}

// 本地桥接访问令牌：首次生成后持久化，供插件/MCP 鉴权使用
function getBridgeToken(): string {
  let token = getSetting('bridgeToken');
  if (!token) {
    token = randomBytes(24).toString('hex');
    setSetting('bridgeToken', token);
  }
  return token;
}

let bridgeRunning = false;
let bridgeError = '';
function bridgeStatus(): { enabled: boolean; running: boolean; port: number; token: string; error: string } {
  return { enabled: getSetting('bridgeEnabled') !== '0', running: bridgeRunning, port: Number(getSetting('bridgePort') || '38121'), token: getBridgeToken(), error: bridgeError };
}
async function startBridgeServer(): Promise<void> {
  bridgeRunning = false; bridgeError = '';
  if (getSetting('bridgeEnabled') === '0') return;
  const port = Number(getSetting('bridgePort') || '38121');
  try {
    await startBridge({ addBookmark: addBookmarkFromExternal, addBatch: addBatchUrls, search: searchBookmarks, getContent: getArchiveContent, recent: recentBookmarks }, { name: 'ZhiCang', version: app.getVersion() }, port, { token: getBridgeToken() });
    bridgeRunning = true;
  } catch (err) {
    bridgeError = String((err as Error).message ?? err);
    broadcast('toast', { type: 'error', message: '本地桥接启动失败：' + bridgeError });
  }
}
async function restartBridge(): Promise<void> {
  await stopBridge(); await startBridgeServer();
  if (bridgeError) throw new Error(bridgeError);
}

function registerIpc(): void {
  // 分类
  ipcMain.handle('categories:list', () => listCategories());
  ipcMain.handle('categories:counts', () => categoryCounts());
  ipcMain.handle('categories:create', (_e, name: string, parentId: number | null, color?: string) =>
    createCategory(name, parentId, color),
  );
  ipcMain.handle('categories:rename', (_e, id: number, name: string) => renameCategory(id, name));
  ipcMain.handle('categories:delete', (_e, id: number) => deleteCategory(id));

  ipcMain.handle('categories:move', (_e, id: number, parentId: number | null, sort: number) =>
    moveCategory(id, parentId, sort),
  );
  ipcMain.handle('categories:reorder', (_e, ids: number[]) => reorderCategories(ids));
  ipcMain.handle('categories:seedPreset', (_e, roleId: string) => seedRolePreset(roleId));

  // 标签
  ipcMain.handle('tags:list', () => listTags());
  ipcMain.handle('tags:counts', () => tagCounts());
  ipcMain.handle('tags:rename', (_e, oldName: string, newName: string) => renameTag(oldName, newName));
  ipcMain.handle('tags:delete', (_e, name: string) => deleteTag(name));

  // 收藏
  ipcMain.handle('bookmarks:query', (_e, q: BookmarkQuery) => queryBookmarks(q));
  ipcMain.handle('bookmarks:queryIds', (_e, q: BookmarkQuery) => queryBookmarkIds(q));
  ipcMain.handle('bookmarks:get', (_e, id: number) => getBookmark(id));
  ipcMain.handle('bookmarks:create', (_e, input: Parameters<typeof captureBookmark>[0]) => {
    const result = captureBookmark(input);
    if (result.created) enqueue(result.bookmark.id);
    return result;
  });
  ipcMain.handle('bookmarks:saveNotes', (_e, id: number, notes: string, expectedNotes: string) => saveBookmarkNotes(id, notes, expectedNotes));
  ipcMain.handle('bookmarks:update', (_e, id: number, patch: any) => {
    const manualPatch =
      patch && Object.prototype.hasOwnProperty.call(patch, 'categoryId')
        ? { ...patch, autoCategory: false }
        : patch;
    return updateBookmark(id, manualPatch);
  });
  ipcMain.handle('bookmarks:visit', (_e, id: number) => recordVisit(id));
  ipcMain.handle('bookmarks:delete', (_e, id: number) =>
    runUndoable([id], 'trash', ['deleted'], (ids) => trashBookmarks(ids)),
  );
  ipcMain.handle('bookmarks:deleteMany', (_e, ids: number[]) =>
    runUndoable(ids, 'trash', ['deleted'], (uniqueIds) => trashBookmarks(uniqueIds)),
  );
  ipcMain.handle('bookmarks:purge', (_e, ids: number[]) => {
    purgeTrashedBookmarks(ids);
    if (ids.length) broadcast('bookmarks:changed', { reason: 'purge' });
  });
  ipcMain.handle('bookmarks:restore', (_e, ids: number[]) => restoreBookmarks(ids));
  ipcMain.handle('bookmarks:emptyTrash', () => {
    const count = emptyTrash();
    if (count) broadcast('bookmarks:changed', { reason: 'empty-trash' });
    return count;
  });
  ipcMain.handle('bookmarks:trashCount', () => trashCount());
  ipcMain.handle('bookmarks:attentionCount', () => attentionCount());
  ipcMain.handle('bookmarks:retryFetch', (_e, ids: number[]) => retryFetchBookmarks(ids));
  ipcMain.handle('bookmarks:useArchive', async (_e, ids: number[]) => {
    const uniqueIds = classificationIds(ids);
    const missing = new Set<number>();
    const failed = new Map<number, string>();
    let replaced = 0;
    let cursor = 0;
    const worker = async (): Promise<void> => {
      while (cursor < uniqueIds.length) {
        const id = uniqueIds[cursor++];
        const bookmark = getBookmark(id);
        if (!bookmark || bookmark.deletedAt) {
          missing.add(id);
          continue;
        }
        const archiveUrl = await findArchiveSnapshot(bookmark.url);
        if (!archiveUrl) {
          missing.add(id);
          continue;
        }
        try {
          const updated = replaceBookmarkUrl(id, archiveUrl);
          replaced++;
          broadcast('bookmark:updated', updated);
        } catch (error) {
          failed.set(id, String((error as Error)?.message ?? error));
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, uniqueIds.length) }, () => worker()));
    if (replaced) broadcast('bookmarks:changed', { reason: 'archive-replaced' });
    return {
      replaced,
      missing: uniqueIds.filter((id) => missing.has(id)),
      failed: uniqueIds.flatMap((id) => failed.has(id) ? [{ id, error: failed.get(id)! }] : []),
    };
  });
  ipcMain.handle('bookmarks:useFinalUrl', (_e, ids: number[]) => {
    const uniqueIds = classificationIds(ids);
    const missing = new Set<number>();
    const failed = new Map<number, string>();
    let replaced = 0;
    for (const id of uniqueIds) {
      const bookmark = getBookmark(id);
      if (!bookmark || bookmark.deletedAt || !bookmark.finalUrl) {
        missing.add(id);
        continue;
      }
      try {
        const updated = replaceBookmarkUrl(id, bookmark.finalUrl);
        replaced++;
        broadcast('bookmark:updated', updated);
      } catch (error) {
        failed.set(id, String((error as Error)?.message ?? error));
      }
    }
    if (replaced) broadcast('bookmarks:changed', { reason: 'redirect-replaced' });
    return {
      replaced,
      missing: uniqueIds.filter((id) => missing.has(id)),
      failed: uniqueIds.flatMap((id) => failed.has(id) ? [{ id, error: failed.get(id)! }] : []),
    };
  });
  ipcMain.handle('bookmarks:move', (_e, ids: number[], categoryId: number | null) =>
    runUndoable(ids, 'move', ['category'], (uniqueIds) => moveBookmarks(uniqueIds, categoryId)),
  );
  ipcMain.handle('bookmarks:addTag', (_e, ids: number[], tag: string) =>
    runUndoable(ids, 'tag', ['tags'], (uniqueIds) => addTagToBookmarks(uniqueIds, tag)),
  );
  ipcMain.handle('bookmarks:favoriteMany', (_e, ids: number[], fav: boolean) =>
    runUndoable(ids, 'favorite', ['favorite'], (uniqueIds) => setFavoriteMany(uniqueIds, fav), { favorite: fav }),
  );
  ipcMain.handle('bookmarks:readStateMany', (_e, ids: number[], rs: ReadState) =>
    runUndoable(ids, 'readState', ['readState'], (uniqueIds) => setReadStateMany(uniqueIds, rs), { readState: rs }),
  );
  ipcMain.handle('undo:run', (_e, expectedId?: number) => {
    const entry = undoStack.pop(expectedId);
    if (!entry) return null;
    const ids = restoreUndoState(entry.states, entry.createdTagIds);
    broadcast('bookmarks:changed', { reason: 'undo' });
    return { kind: entry.kind, count: ids.length, ids };
  });
  ipcMain.handle('undo:peek', () => undoStack.peek());
  ipcMain.handle('bookmarks:reenrich', (_e, id: number) => {
    updateBookmark(id, { aiState: 'pending' });
    enqueue(id);
    return true;
  });
  ipcMain.handle('bookmarks:reenrichMany', (_e, ids: number[]) => {
    for (const id of ids) {
      updateBookmark(id, { aiState: 'pending' });
      enqueue(id);
    }
    return true;
  });

  ipcMain.handle('classify:run', (_e, ids?: number[]) => {
    const result = runLocalClassification(ids === undefined ? undefined : classificationIds(ids));
    broadcast('bookmarks:changed', { reason: 'batch' });
    return result;
  });
  ipcMain.handle('classify:accept', (_e, ids: number[]) => {
    acceptAutoClassification(classificationIds(ids));
    broadcast('bookmarks:changed', { reason: 'batch' });
    return true;
  });
  ipcMain.handle('classify:revert', (_e, ids: number[]) => {
    revertAutoClassification(classificationIds(ids));
    broadcast('bookmarks:changed', { reason: 'batch' });
    return true;
  });
  ipcMain.handle('classify:getRules', () => ({
    enabled: getSetting('local_classify_enabled') !== '0',
    rules: localClassifyRules(),
    builtinCount: BUILTIN_RULES.length,
  }));
  ipcMain.handle('classify:setRules', (_e, value: unknown) => {
    const rules = normalizeClassifyRules(value);
    setSetting('local_rules', JSON.stringify(rules));
    return rules;
  });
  ipcMain.handle('classify:setEnabled', (_e, enabled: boolean) => {
    const value = !!enabled;
    setSetting('local_classify_enabled', value ? '1' : '0');
    return value;
  });

  ipcMain.handle('ai:status', () => ({ counts: countByAiState(), pending: queue.pending }));

  // 重复检测
  ipcMain.handle('dup:find', () => findDuplicates());
  ipcMain.handle('dup:merge', () => mergeDuplicates());

  // 链接探活
  ipcMain.handle('links:checkAll', () => checkAllLinks());
  ipcMain.handle('links:check', async (_e, id: number) => {
    const b = getBookmark(id);
    if (!b) return null;
    const result = await checkLink(b.url);
    const updated = recordLinkCheck(id, { httpStatus: result.status, finalUrl: result.finalUrl });
    if (updated) broadcast('bookmark:updated', updated);
    return {
      id,
      url: b.url,
      httpStatus: result.status,
      finalUrl: updated?.finalUrl ?? null,
      status: updated?.status ?? 'dead',
      ...(result.error == null ? {} : { error: String((result.error as Error)?.message ?? result.error) }),
    };
  });

  // 离线快照
  ipcMain.handle('snapshot:save', async (_e, id: number) => {
    const b = getBookmark(id);
    if (!b) return null;
    const { html } = await fetchReadable(b.url);
    setSnapshot(id, html);
    return { content: html, savedAt: Date.now() };
  });
  ipcMain.handle('snapshot:get', (_e, id: number) => getSnapshot(id));
  // 完整静态化存档（正文 + 内联图片）
  ipcMain.handle('snapshot:archive', (_e, id: number) => archiveBookmark(id));

  // 批量粘贴导入：提取文本中全部 URL 入库
  ipcMain.handle('bookmarks:importPaste', (_e, text: string) => addBatchUrls(extractUrls(text)));

  ipcMain.handle('activity:get', () => activitySnapshot());
  ipcMain.handle('activity:setEnrichPaused', (_e, paused: boolean) => {
    if (paused) queue.pause();
    else queue.resume();
    emitAiStatus();
    return activitySnapshot();
  });
  ipcMain.handle('activity:retry', (_e, entryId: number) => {
    const entry = activityLog.get(entryId);
    if (!entry?.retryable) return { ok: false };
    if ((entry.kind === 'enrich' || entry.kind === 'fetch') && entry.bookmarkId != null) {
      return { ok: retryFetchBookmarks([entry.bookmarkId]).queued > 0 };
    }
    if (entry.kind === 'sync') {
      void runSync().catch(() => undefined);
      return { ok: true };
    }
    if (entry.kind === 'links') {
      void checkAllLinks().catch(() => undefined);
      return { ok: true };
    }
    return { ok: false };
  });
  ipcMain.handle('activity:clear', () => {
    activityLog.clear();
    emitActivity();
    return activitySnapshot();
  });

  // 右侧 AI 面板：自然语言检索/问答
  ipcMain.handle('ai:ask', (_e, question: string) => askBookmarks(question, getLlmConfig()));

  // 本地桥接服务状态（供设置面板/插件引导显示端口与访问令牌）
  ipcMain.handle('bridge:status', () => bridgeStatus());
  ipcMain.handle('bridge:configure', async (_e, cfg: { enabled: boolean; port: number }) => {
    if (!Number.isInteger(cfg.port) || cfg.port < 1024 || cfg.port > 65535) throw new Error('桥接端口须为 1024–65535 的整数');
    setSetting('bridgePort', String(cfg.port)); setSetting('bridgeEnabled', cfg.enabled ? '1' : '0');
    await restartBridge(); return bridgeStatus();
  });
  ipcMain.handle('bridge:resetToken', async () => {
    const token = randomBytes(24).toString('hex');
    setSetting('bridgeToken', token); await restartBridge(); return token;
  });

  // 智能文件夹
  ipcMain.handle('smart:list', () => listSmartFolders());
  ipcMain.handle('smart:create', (_e, name: string, rule: SmartFolderRule, color?: string) =>
    createSmartFolder(name, rule, color),
  );
  ipcMain.handle('smart:delete', (_e, id: number) => deleteSmartFolder(id));

  // 统计
  ipcMain.handle('stats:overview', () => statsOverview());

  // 云同步
  ipcMain.handle('sync:run', () => runSyncForIpc());
  ipcMain.handle('sync:status', () => ({ lastError: getSetting('sync_last_error') || '', backendUrl: getBackendUrl() }));
  ipcMain.handle('sync:lastAt', () => getLastSyncAt());
  ipcMain.handle('sync:getConfig', () => getSyncConfig());
  ipcMain.handle('sync:setConfig', (_e, cfg: { enabled?: boolean; intervalMin?: number }) => {
    const config = setSyncConfig(cfg);
    rebuildTrayMenu();
    return config;
  });

  ipcMain.handle('capture:getConfig', () => ({
    shortcut: getSetting(QUICK_CAPTURE_KEY) ?? DEFAULT_QUICK_CAPTURE,
    defaultShortcut: DEFAULT_QUICK_CAPTURE,
    status: getQuickCaptureStatus(),
    closeToTray: getSetting(CLOSE_TO_TRAY_KEY) === '1',
  }));
  ipcMain.handle('capture:setShortcut', (_e, accelerator: string) => {
    if (typeof accelerator !== 'string') throw new Error('快捷键格式无效');
    const status = registerQuickCapture(accelerator, captureClipboardLink);
    if (status.ok) setSetting(QUICK_CAPTURE_KEY, accelerator);
    broadcastQuickCaptureStatus(status);
    rebuildTrayMenu();
    return status;
  });
  ipcMain.handle('capture:setCloseToTray', (_e, enabled: boolean) => {
    const value = !!enabled;
    setSetting(CLOSE_TO_TRAY_KEY, value ? '1' : '0');
    return value;
  });

  // 设置 / 大模型
  ipcMain.handle('settings:testLlm', async (_e, cfg: LlmConfig) => {
    validateLlmConfig(cfg);
    const start = Date.now();
    await aiChat(cfg, [{ role: 'user', content: '请只回复 OK，用于连接测试。' }]);
    return { ok: true, elapsedMs: Date.now() - start };
  });
  ipcMain.handle('license:testServer', async (_e, base: string) => {
    const res = await netFetch(normalizeApiBase(base) + '/health', { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error('授权服务连接失败 HTTP ' + res.status);
    const data: any = await res.json();
    if (!data.ok) throw new Error('响应不是智藏健康检查');
    return { ok: true };
  });
  ipcMain.handle('settings:getLlm', () => getLlmConfig());
  ipcMain.handle('settings:setLlm', (_e, cfg: LlmConfig) => {
    if (cfg.enabled) validateLlmConfig(cfg);
    setSetting('llm', JSON.stringify(cfg));
    queue.setConcurrency(cfg.concurrency || 3);
    return getLlmConfig();
  });
  ipcMain.handle('settings:get', (_e, key: string) => getSetting(key));
  ipcMain.handle('settings:set', (_e, key: string, value: string) => setSetting(key, value));

  // 知识图谱 / 语义检索
  ipcMain.handle('graph:getConfig', () => getEmbeddingConfig());
  ipcMain.handle('graph:setConfig', (_e, cfg: EmbeddingConfig) => {
    setSetting('embedding', JSON.stringify(cfg));
    return getEmbeddingConfig();
  });
  ipcMain.handle('graph:status', () => ({ ...embeddingStats(), mode: getEmbeddingConfig().mode }));
  ipcMain.handle('graph:data', (_e, opts: GraphOptions) => buildGraph(opts));
  // 渲染层本地模型需要知道要嵌入哪些文本
  ipcMain.handle('graph:docsForEmbedding', () =>
    listBookmarksForGraph().map((d) => ({ id: d.id, text: docText(d) })),
  );
  // 渲染层（本地模型）算好向量后回传保存
  ipcMain.handle('graph:storeVectors', (_e, items: { id: number; vec: number[] }[], model: string) => {
    upsertEmbeddings(items.map((it) => ({ id: it.id, vec: Float32Array.from(it.vec) })), model);
    return embeddingStats();
  });
  ipcMain.handle('graph:clearVectors', () => {
    clearEmbeddings();
    return embeddingStats();
  });
  // API 模式：主进程直接批量算向量
  ipcMain.handle('graph:buildApi', async () => {
    const cfg = getEmbeddingConfig();
    const llm = getLlmConfig();
    if (!llm.apiKey) throw new Error('未配置大模型 API Key，无法用 API 模式生成向量');
    const docs = listBookmarksForGraph();
    const model = cfg.apiModel || 'text-embedding-3-small';
    const batch = 64;
    let done = 0;
    for (let i = 0; i < docs.length; i += batch) {
      const slice = docs.slice(i, i + batch);
      const vecs = await apiEmbed(slice.map((d) => docText(d)), llm, model);
      upsertEmbeddings(slice.map((d, k) => ({ id: d.id, vec: vecs[k] })), `api:${model}`);
      done += slice.length;
      broadcast('graph:progress', { done, total: docs.length });
    }
    return embeddingStats();
  });
  // 语义检索：lexical / api 在主进程算；local 由渲染层算好查询向量后走 searchByVector
  ipcMain.handle('graph:search', async (_e, query: string, k: number) => {
    const cfg = getEmbeddingConfig();
    if (cfg.mode === 'api') {
      const llm = getLlmConfig();
      if (llm.apiKey) {
        try {
          const [qv] = await apiEmbed([query], llm, cfg.apiModel || 'text-embedding-3-small');
          return denseSearch(qv, k);
        } catch {
          return lexicalSearch(query, k);
        }
      }
    }
    // local 模式若已有向量，仍可用 lexical 作为查询兜底（渲染层会优先用 searchByVector）
    return lexicalSearch(query, k);
  });
  ipcMain.handle('graph:searchByVector', (_e, vec: number[], k: number) =>
    denseSearch(Float32Array.from(vec), k),
  );

  // 授权
  ipcMain.handle('license:status', () => getLicenseStatus());
  ipcMain.handle('license:activate', (_e, email: string, code: string) => activate(email, code));
  ipcMain.handle('license:deactivate', () => deactivate());
  ipcMain.handle('license:deviceId', () => getDeviceId());
  ipcMain.handle('license:getBackendUrl', () => getBackendUrl());
  ipcMain.handle('license:setBackendUrl', (_e, url: string) => setBackendUrl(url));

  // 导入导出
  ipcMain.handle('io:backup', async () => {
    const file = await dialog.showSaveDialog({ title: '完整备份（含设置和凭据，请妥善保存）', defaultPath: `ZhiCang-backup-${new Date().toISOString().slice(0, 10)}.zhicang`, filters: [{ name: '智藏完整备份', extensions: ['zhicang'] }] });
    if (file.canceled || !file.filePath) return null;
    await saveFullBackup(file.filePath);
    return { path: file.filePath };
  });
  ipcMain.handle('io:restore', async () => {
    const file = await dialog.showOpenDialog({ title: '恢复智藏完整备份', properties: ['openFile'], filters: [{ name: '智藏完整备份', extensions: ['zhicang', 'db'] }] });
    if (file.canceled || !file.filePaths[0]) return null;
    const confirmation = await dialog.showMessageBox({ type: 'warning', buttons: ['取消', '恢复并重启'], defaultId: 0, cancelId: 0, message: '恢复会替换当前全部收藏、设置和本地授权信息。', detail: '当前库将自动备份到 userData/backups。请确认只使用信任的智藏备份文件。' });
    if (confirmation.response !== 1) return null;
    try {
      const result = await restoreFullBackup(file.filePaths[0]);
      app.relaunch(); app.exit(0);
      return result;
    } catch (e) {
      if (!getDb().open) initDb();
      throw e;
    }
  });
  ipcMain.handle('app:dataPath', () => app.getPath('userData'));
  ipcMain.handle('io:importHtml', async () => {
    const r = await dialog.showOpenDialog({ filters: [{ name: 'Bookmarks', extensions: ['html', 'htm'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const html = readFileSync(r.filePaths[0], 'utf-8');
    const res = importBookmarksHtml(html);
    resumePending();
    return res;
  });
  ipcMain.handle('io:importJson', async () => {
    const r = await dialog.showOpenDialog({ filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const res = importJson(readFileSync(r.filePaths[0], 'utf-8'));
    resumePending();
    return res;
  });
  ipcMain.handle('io:importCsv', async () => {
    const r = await dialog.showOpenDialog({ filters: [{ name: 'CSV', extensions: ['csv'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const res = importCsv(readFileSync(r.filePaths[0], 'utf-8'));
    resumePending();
    return res;
  });
  ipcMain.handle('io:importYaml', async () => {
    const r = await dialog.showOpenDialog({ filters: [{ name: 'YAML', extensions: ['yaml', 'yml'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    return importCategoriesYaml(readFileSync(r.filePaths[0], 'utf-8'));
  });
  ipcMain.handle('io:exportHtml', async () => {
    const r = await dialog.showSaveDialog({ defaultPath: 'zhicang-bookmarks.html' });
    if (r.canceled || !r.filePath) return null;
    writeFileSync(r.filePath, exportBookmarksHtml(), 'utf-8');
    return r.filePath;
  });
  ipcMain.handle('io:exportJson', async () => {
    const r = await dialog.showSaveDialog({ defaultPath: 'zhicang-export.json' });
    if (r.canceled || !r.filePath) return null;
    writeFileSync(r.filePath, exportJson(), 'utf-8');
    return r.filePath;
  });

  ipcMain.handle('shell:openExternal', (_e, url: string) => {
    if (!['http:', 'https:'].includes(new URL(url).protocol)) throw new Error('仅允许打开网页链接');
    return shell.openExternal(url);
  });

  // 应用版本与自动更新
  ipcMain.handle('app:downloadUpdate', () => downloadUpdate());
  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:toggleMaximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize(); else mainWindow.maximize();
    return mainWindow.isMaximized();
  });
  ipcMain.handle('window:close', () => mainWindow?.close());
  ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized() ?? false);
  ipcMain.handle('window:popupMenu', (_e, x: number, y: number) => {
    if (mainWindow) Menu.getApplicationMenu()?.popup({ window: mainWindow, x: Math.round(x), y: Math.round(y) });
  });
  ipcMain.handle('window:setChrome', (_e, lang: MenuLang, dark: boolean, mode: string) => {
    const themeMode = mode === 'light' || mode === 'dark' || mode === 'system' ? mode : 'system';
    nativeTheme.themeSource = themeMode;
    installMenu(lang === 'en' ? 'en' : 'zh');
    setSetting('ui_lang', lang === 'en' ? 'en' : 'zh');
    setSetting('ui_dark', dark ? '1' : '0');
    setSetting('ui_theme', themeMode);
    mainWindow?.setBackgroundColor(dark ? '#14151a' : '#f5f6f8');
  });
  ipcMain.handle('update:check', () => checkForUpdates(() => mainWindow));
  ipcMain.handle('update:status', () => getUpdateStatus());
}

const WINDOW_STATE_KEY = 'window_state';
const IS_MAC = process.platform === 'darwin';
const DOCS_URL = 'https://github.com/gatesenman/zhizang/tree/main/wiki';

function storedThemeSource(): 'light' | 'dark' | 'system' {
  const stored = getSetting('ui_theme');
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  const legacy = getSetting('ui_dark');
  if (legacy === '1') return 'dark';
  if (legacy === '0') return 'light';
  return 'system';
}

function toMenuOptions(nodes: MenuNode[]): MenuItemConstructorOptions[] {
  return nodes.map((n) => {
    if (n.type === 'separator') return { type: 'separator' };
    const o: MenuItemConstructorOptions = { label: n.label };
    if (n.role) o.role = n.role as MenuItemConstructorOptions['role'];
    if (n.accelerator) o.accelerator = n.accelerator;
    if (n.displayOnly) o.registerAccelerator = false;
    if (n.submenu) o.submenu = toMenuOptions(n.submenu);
    const { command } = n;
    if (command) {
      o.click = () => {
        if (command === 'help.docs') void shell.openExternal(DOCS_URL);
        else mainWindow?.webContents.send('menu:command', command);
      };
    }
    return o;
  });
}

function installMenu(lang: MenuLang): void {
  trayMenuLang = lang;
  Menu.setApplicationMenu(Menu.buildFromTemplate(toMenuOptions(buildMenu(lang, IS_MAC))));
  rebuildTrayMenu();
}

function rebuildTrayMenu(): void {
  if (!tray) return;
  const items = buildTrayMenu(trayMenuLang, {
    syncPaused: isSyncPaused(),
    autoSyncEnabled: getSyncConfig().enabled,
    shortcut: getSetting(QUICK_CAPTURE_KEY) ?? '',
  });
  tray.setContextMenu(Menu.buildFromTemplate(items.map((item) => {
    if (item.type === 'separator') return { type: 'separator' };
    const label = item.acceleratorDisplay ? `${item.label} (${item.acceleratorDisplay})` : item.label;
    const click = (): void => {
      if (item.id === 'show') showMainWindow();
      else if (item.id === 'quickCapture') void captureClipboardLink();
      else if (item.id === 'pauseSync') {
        setSyncPaused(!isSyncPaused());
        rebuildTrayMenu();
      } else if (item.id === 'quit') {
        quitting = true;
        app.quit();
      }
    };
    return item.type === 'checkbox'
      ? { label, type: 'checkbox', checked: item.checked, enabled: item.enabled, click }
      : { label, enabled: item.enabled, click };
  })));
}

function createTray(): void {
  try {
    tray = new Tray(join(app.getAppPath(), 'resources/tray.png'));
    tray.setToolTip('智藏 ZhiCang');
    tray.on('click', showMainWindow);
    tray.on('double-click', showMainWindow);
    rebuildTrayMenu();
  } catch (error) {
    tray = null;
    console.error('System tray is unavailable:', error);
  }
}

function createWindow(): void {
  const state = resolveWindowState(
    parseWindowState(getSetting(WINDOW_STATE_KEY)),
    screen.getAllDisplays().map((d) => d.workArea),
  );
  mainWindow = new BrowserWindow({
    x: state.x,
    y: state.y,
    width: state.width,
    height: state.height,
    minWidth: MIN_WINDOW.width,
    minHeight: MIN_WINDOW.height,
    title: '智藏 ZhiCang',
    // 自绘标题栏：Windows / Linux 无边框并由渲染层画窗口按钮，macOS 保留红绿灯。
    ...(IS_MAC ? { titleBarStyle: 'hiddenInset' as const } : { frame: false }),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#14151a' : '#f5f6f8',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      webviewTag: true,
      contextIsolation: true,
    },
  });

  const applicationUrl = new URL(
    process.env.ELECTRON_RENDERER_URL ?? pathToFileURL(join(__dirname, '../renderer/index.html')).href,
  );
  mainWindow.webContents.on('will-navigate', (event, target) => {
    try {
      const targetUrl = new URL(target);
      if (
        targetUrl.protocol === applicationUrl.protocol
        && targetUrl.host === applicationUrl.host
        && targetUrl.pathname === applicationUrl.pathname
      ) return;
    } catch {
      // Invalid and non-application URLs are blocked below.
    }
    event.preventDefault();
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-attach-webview', (_event, preferences) => {
    delete preferences.preload;
    preferences.nodeIntegration = false;
    preferences.contextIsolation = true;
    preferences.sandbox = true;
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  if (state.maximized) mainWindow.maximize();
  const win = mainWindow;
  let saveTimer: NodeJS.Timeout | null = null;
  const saveState = (): void => {
    if (win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
    // 最大化时保留还原后的尺寸，下次取消最大化仍回到原来的大小。
    const b = win.getNormalBounds();
    setSetting(WINDOW_STATE_KEY, JSON.stringify({ ...b, maximized: win.isMaximized() }));
  };
  const scheduleSave = (): void => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveState, 400);
  };
  win.on('resize', scheduleSave);
  win.on('move', scheduleSave);
  const sendMaximized = (): void => { if (!win.isDestroyed()) win.webContents.send('window:maximized', win.isMaximized()); };
  win.on('maximize', () => { scheduleSave(); sendMaximized(); });
  win.on('unmaximize', () => { scheduleSave(); sendMaximized(); });
  win.on('close', (event) => {
    if (saveTimer) clearTimeout(saveTimer);
    saveState();
    if (!IS_MAC && !quitting && tray && getSetting(CLOSE_TO_TRAY_KEY) === '1') {
      event.preventDefault();
      win.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

if (primaryInstance) app.whenReady().then(() => {
  app.setAppUserModelId('ai.zhicang.desktop');
  initDb();
  const persistedSyncError = getSyncState().lastError;
  if (persistedSyncError) {
    pushActivity({
      key: 'sync',
      kind: 'sync',
      level: 'error',
      message: persistedSyncError,
      retryable: true,
    });
  }
  nativeTheme.themeSource = storedThemeSource();
  configureQuickCapture(globalShortcut);
  registerIpc();
  installMenu(getSetting('ui_lang') === 'en' ? 'en' : 'zh');
  createWindow();
  createTray();
  const storedShortcut = getSetting(QUICK_CAPTURE_KEY);
  const shortcut = storedShortcut == null ? DEFAULT_QUICK_CAPTURE : storedShortcut;
  if (storedShortcut == null) setSetting(QUICK_CAPTURE_KEY, DEFAULT_QUICK_CAPTURE);
  const captureStatus = registerQuickCapture(shortcut, captureClipboardLink);
  rebuildTrayMenu();
  broadcastQuickCaptureStatus(captureStatus);
  if (!captureStatus.ok) {
    const label = shortcut.replace(/CommandOrControl|CmdOrCtrl/g, process.platform === 'darwin' ? 'Cmd' : 'Ctrl');
    const message = uiLang() === 'en'
      ? (captureStatus.error === 'conflict'
        ? `Global shortcut ${label} is already in use. Change it in Settings > Shortcuts.`
        : `Unable to register global shortcut ${label}. Change it in Settings > Shortcuts.`)
      : (captureStatus.error === 'conflict'
        ? `全局快捷键 ${label} 被占用，请到 设置 › 快捷键 修改`
        : `无法注册全局快捷键 ${label}，请到 设置 › 快捷键 修改`);
    showNotification(message);
  }
  startBridgeServer();
  queue.setConcurrency(getLlmConfig().concurrency || 3);
  startFetchRetryScheduler();
  setTimeout(resumePending, 1500);
  // 延迟启动自动同步：避开冷启动高峰，未激活/未开启时内部静默跳过。
  setTimeout(initAutoSync, 4000);
  // 延迟检查更新：仅打包后的正式版生效，dev 模式内部跳过。
  setTimeout(() => initAutoUpdate(() => mainWindow), 6000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('second-instance', () => {
  if (mainWindow?.isMinimized()) mainWindow.restore();
  mainWindow?.show(); mainWindow?.focus();
});

app.on('window-all-closed', () => {
  stopBridge();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  quitting = true;
  stopFetchRetryScheduler();
  stopBridge();
});
app.on('will-quit', () => globalShortcut.unregisterAll());
