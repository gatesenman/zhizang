import { contextBridge, ipcRenderer } from 'electron';
import type {
  BookmarkQuery,
  Bookmark,
  EmbeddingConfig,
  GraphOptions,
  LlmConfig,
  ReadState,
  SmartFolderRule,
} from '@zhicang/shared';
type ThemeMode = 'light' | 'dark' | 'system';
type QuickCaptureStatus = {
  ok: boolean;
  accelerator: string;
  error?: 'conflict' | 'invalid';
};
type QuickCaptureConfig = {
  shortcut: string;
  defaultShortcut: string;
  status: QuickCaptureStatus;
  closeToTray: boolean;
};
type ClassifyRule = {
  domains?: string[];
  keywords?: string[];
  categories?: string[];
  tags?: string[];
};
type ClassifyRulesConfig = {
  enabled: boolean;
  rules: ClassifyRule[];
  builtinCount: number;
};
type UndoKind = 'trash' | 'move' | 'tag' | 'favorite' | 'readState';
type UndoDetail = { favorite: boolean } | { readState: ReadState };
type UndoInfo = { id: number; kind: UndoKind; count: number; detail?: UndoDetail };
type UndoableOperationResult = { undo: UndoInfo | null };
type UndoRunResult = { kind: UndoKind; count: number; ids: number[] };
type FetchReplacementResult = { replaced: number; missing: number[]; failed: { id: number; error: string }[] };
type SyncRunResponse =
  | { ok: true; pushed: number; pulled: number; serverTime: number }
  | { ok: false; error: string };
export type ActivityKind = 'enrich' | 'fetch' | 'links' | 'sync' | 'import';
export type ActivityEntry = {
  id: number;
  key: string;
  kind: ActivityKind;
  level: 'info' | 'error';
  message: string;
  at: number;
  bookmarkId?: number;
  code?: string;
  retryable: boolean;
};
export type ActivitySnapshot = {
  enrich: { pending: number; total: number; paused: boolean };
  links: { running: boolean; checked: number; total: number; dead: number };
  sync: { running: boolean; lastAt: number | null; lastError: string };
  recent: ActivityEntry[];
};

function on(channel: 'capture:status', cb: (payload: QuickCaptureStatus) => void): () => void;
function on(channel: 'capture:reveal', cb: (payload: number) => void): () => void;
function on(channel: 'activity:status', cb: (payload: ActivitySnapshot) => void): () => void;
function on(channel: string, cb: (payload: any) => void): () => void;
function on(channel: string, cb: (payload: any) => void): () => void {
  const listener = (_e: unknown, payload: any): void => cb(payload);
  ipcRenderer.on(channel, listener);
  return (): void => { ipcRenderer.removeListener(channel, listener); };
}

const api = {
  categories: {
    list: () => ipcRenderer.invoke('categories:list'),
    counts: () => ipcRenderer.invoke('categories:counts'),
    create: (name: string, parentId: number | null, color?: string) =>
      ipcRenderer.invoke('categories:create', name, parentId, color),
    rename: (id: number, name: string) => ipcRenderer.invoke('categories:rename', id, name),
    remove: (id: number) => ipcRenderer.invoke('categories:delete', id),
    move: (id: number, parentId: number | null, sort: number) =>
      ipcRenderer.invoke('categories:move', id, parentId, sort),
    reorder: (ids: number[]) => ipcRenderer.invoke('categories:reorder', ids),
    seedPreset: (roleId: string) => ipcRenderer.invoke('categories:seedPreset', roleId),
  },
  tags: {
    list: () => ipcRenderer.invoke('tags:list'),
    counts: () => ipcRenderer.invoke('tags:counts'),
    rename: (oldName: string, newName: string) => ipcRenderer.invoke('tags:rename', oldName, newName),
    remove: (name: string) => ipcRenderer.invoke('tags:delete', name),
  },
  bookmarks: {
    saveNotes: (id: number, notes: string, expectedNotes: string): Promise<{ bookmark: Bookmark; conflict: boolean }> => ipcRenderer.invoke('bookmarks:saveNotes', id, notes, expectedNotes),
    query: (q: BookmarkQuery) => ipcRenderer.invoke('bookmarks:query', q),
    queryIds: (q: BookmarkQuery): Promise<number[]> => ipcRenderer.invoke('bookmarks:queryIds', q),
    get: (id: number) => ipcRenderer.invoke('bookmarks:get', id),
    create: (input: { url: string; title?: string; categoryId?: number | null; tags?: string[]; restoreTrashed?: boolean }) =>
      ipcRenderer.invoke('bookmarks:create', input),
    update: (id: number, patch: any) => ipcRenderer.invoke('bookmarks:update', id, patch),
    visit: (id: number) => ipcRenderer.invoke('bookmarks:visit', id),
    remove: (id: number): Promise<UndoableOperationResult> => ipcRenderer.invoke('bookmarks:delete', id),
    removeMany: (ids: number[]): Promise<UndoableOperationResult> => ipcRenderer.invoke('bookmarks:deleteMany', ids),
    purge: (ids: number[]) => ipcRenderer.invoke('bookmarks:purge', ids),
    restore: (ids: number[]) => ipcRenderer.invoke('bookmarks:restore', ids),
    emptyTrash: () => ipcRenderer.invoke('bookmarks:emptyTrash'),
    trashCount: () => ipcRenderer.invoke('bookmarks:trashCount'),
    attentionCount: (): Promise<number> => ipcRenderer.invoke('bookmarks:attentionCount'),
    retryFetch: (ids: number[]): Promise<{ queued: number }> => ipcRenderer.invoke('bookmarks:retryFetch', ids),
    useArchive: (ids: number[]): Promise<FetchReplacementResult> => ipcRenderer.invoke('bookmarks:useArchive', ids),
    useFinalUrl: (ids: number[]): Promise<FetchReplacementResult> => ipcRenderer.invoke('bookmarks:useFinalUrl', ids),
    move: (ids: number[], categoryId: number | null): Promise<UndoableOperationResult> =>
      ipcRenderer.invoke('bookmarks:move', ids, categoryId),
    addTag: (ids: number[], tag: string): Promise<UndoableOperationResult> =>
      ipcRenderer.invoke('bookmarks:addTag', ids, tag),
    favoriteMany: (ids: number[], fav: boolean): Promise<UndoableOperationResult> =>
      ipcRenderer.invoke('bookmarks:favoriteMany', ids, fav),
    readStateMany: (ids: number[], rs: ReadState): Promise<UndoableOperationResult> =>
      ipcRenderer.invoke('bookmarks:readStateMany', ids, rs),
    reenrich: (id: number) => ipcRenderer.invoke('bookmarks:reenrich', id),
    reenrichMany: (ids: number[]) => ipcRenderer.invoke('bookmarks:reenrichMany', ids),
    importPaste: (text: string) => ipcRenderer.invoke('bookmarks:importPaste', text),
  },
  undo: {
    run: (id?: number): Promise<UndoRunResult | null> => ipcRenderer.invoke('undo:run', id),
    peek: (): Promise<Pick<UndoInfo, 'id' | 'kind' | 'count'> | null> => ipcRenderer.invoke('undo:peek'),
  },
  classify: {
    run: (ids?: number[]): Promise<{ processed: number; categorized: number; tagged: number }> =>
      ipcRenderer.invoke('classify:run', ids),
    accept: (ids: number[]): Promise<boolean> => ipcRenderer.invoke('classify:accept', ids),
    revert: (ids: number[]): Promise<boolean> => ipcRenderer.invoke('classify:revert', ids),
    getRules: (): Promise<ClassifyRulesConfig> => ipcRenderer.invoke('classify:getRules'),
    setRules: (rules: ClassifyRule[]): Promise<ClassifyRule[]> => ipcRenderer.invoke('classify:setRules', rules),
    setEnabled: (enabled: boolean): Promise<boolean> => ipcRenderer.invoke('classify:setEnabled', enabled),
  },
  dup: {
    find: () => ipcRenderer.invoke('dup:find'),
    merge: () => ipcRenderer.invoke('dup:merge'),
  },
  links: {
    checkAll: () => ipcRenderer.invoke('links:checkAll'),
    check: (id: number): Promise<{
      id: number;
      url: string;
      httpStatus: number | null;
      finalUrl: string | null;
      status: Bookmark['status'];
      error?: string;
    } | null> => ipcRenderer.invoke('links:check', id),
  },
  snapshot: {
    save: (id: number) => ipcRenderer.invoke('snapshot:save', id),
    get: (id: number) => ipcRenderer.invoke('snapshot:get', id),
    archive: (id: number) => ipcRenderer.invoke('snapshot:archive', id),
  },
  smart: {
    list: () => ipcRenderer.invoke('smart:list'),
    create: (name: string, rule: SmartFolderRule, color?: string) =>
      ipcRenderer.invoke('smart:create', name, rule, color),
    remove: (id: number) => ipcRenderer.invoke('smart:delete', id),
  },
  stats: {
    overview: () => ipcRenderer.invoke('stats:overview'),
  },
  sync: {
    run: (): Promise<SyncRunResponse> => ipcRenderer.invoke('sync:run'),
    status: () => ipcRenderer.invoke('sync:status'),
    lastAt: () => ipcRenderer.invoke('sync:lastAt'),
    getConfig: () => ipcRenderer.invoke('sync:getConfig'),
    setConfig: (cfg: { enabled?: boolean; intervalMin?: number }) =>
      ipcRenderer.invoke('sync:setConfig', cfg),
  },
  activity: {
    get: (): Promise<ActivitySnapshot> => ipcRenderer.invoke('activity:get'),
    setEnrichPaused: (paused: boolean): Promise<ActivitySnapshot> =>
      ipcRenderer.invoke('activity:setEnrichPaused', paused),
    retry: (entryId: number): Promise<{ ok: boolean }> => ipcRenderer.invoke('activity:retry', entryId),
    clear: (): Promise<ActivitySnapshot> => ipcRenderer.invoke('activity:clear'),
  },
  capture: {
    getConfig: (): Promise<QuickCaptureConfig> => ipcRenderer.invoke('capture:getConfig'),
    setShortcut: (accelerator: string): Promise<QuickCaptureStatus> =>
      ipcRenderer.invoke('capture:setShortcut', accelerator),
    setCloseToTray: (enabled: boolean): Promise<boolean> =>
      ipcRenderer.invoke('capture:setCloseToTray', enabled),
  },
  ai: {
    status: () => ipcRenderer.invoke('ai:status'),
    ask: (question: string) => ipcRenderer.invoke('ai:ask', question),
  },
  graph: {
    getConfig: (): Promise<EmbeddingConfig> => ipcRenderer.invoke('graph:getConfig'),
    setConfig: (cfg: EmbeddingConfig) => ipcRenderer.invoke('graph:setConfig', cfg),
    status: () => ipcRenderer.invoke('graph:status'),
    data: (opts: GraphOptions) => ipcRenderer.invoke('graph:data', opts),
    docsForEmbedding: (): Promise<{ id: number; text: string }[]> =>
      ipcRenderer.invoke('graph:docsForEmbedding'),
    storeVectors: (items: { id: number; vec: number[] }[], model: string) =>
      ipcRenderer.invoke('graph:storeVectors', items, model),
    clearVectors: () => ipcRenderer.invoke('graph:clearVectors'),
    buildApi: () => ipcRenderer.invoke('graph:buildApi'),
    search: (query: string, k: number) => ipcRenderer.invoke('graph:search', query, k),
    searchByVector: (vec: number[], k: number) => ipcRenderer.invoke('graph:searchByVector', vec, k),
  },
  bridge: {
    configure: (cfg: { enabled: boolean; port: number }) => ipcRenderer.invoke('bridge:configure', cfg),
    status: () => ipcRenderer.invoke('bridge:status'),
    resetToken: () => ipcRenderer.invoke('bridge:resetToken'),
  },
  settings: {
    testLlm: (cfg: LlmConfig) => ipcRenderer.invoke('settings:testLlm', cfg),
    getLlm: () => ipcRenderer.invoke('settings:getLlm'),
    setLlm: (cfg: LlmConfig) => ipcRenderer.invoke('settings:setLlm', cfg),
    get: (key: string) => ipcRenderer.invoke('settings:get', key),
    set: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),
  },
  license: {
    testServer: (base: string) => ipcRenderer.invoke('license:testServer', base),
    status: () => ipcRenderer.invoke('license:status'),
    activate: (email: string, code: string) => ipcRenderer.invoke('license:activate', email, code),
    deactivate: () => ipcRenderer.invoke('license:deactivate'),
    deviceId: () => ipcRenderer.invoke('license:deviceId'),
    getBackendUrl: () => ipcRenderer.invoke('license:getBackendUrl'),
    setBackendUrl: (url: string) => ipcRenderer.invoke('license:setBackendUrl', url),
  },
  io: {
    backup: () => ipcRenderer.invoke('io:backup'),
    restore: () => ipcRenderer.invoke('io:restore'),
    importHtml: () => ipcRenderer.invoke('io:importHtml'),
    importJson: () => ipcRenderer.invoke('io:importJson'),
    importCsv: () => ipcRenderer.invoke('io:importCsv'),
    importYaml: () => ipcRenderer.invoke('io:importYaml'),
    exportHtml: () => ipcRenderer.invoke('io:exportHtml'),
    exportJson: () => ipcRenderer.invoke('io:exportJson'),
  },
  app: {
    downloadUpdate: () => ipcRenderer.invoke('app:downloadUpdate'),
    dataPath: () => ipcRenderer.invoke('app:dataPath'),
    version: (): Promise<string> => ipcRenderer.invoke('app:version'),
    checkUpdate: () => ipcRenderer.invoke('update:check'),
    updateStatus: () => ipcRenderer.invoke('update:status'),
  },
  platform: process.platform,
  win: {
    minimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: (): Promise<boolean> => ipcRenderer.invoke('window:toggleMaximize'),
    close: (): Promise<void> => ipcRenderer.invoke('window:close'),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke('window:isMaximized'),
    popupMenu: (x: number, y: number): Promise<void> => ipcRenderer.invoke('window:popupMenu', x, y),
    setChrome: (lang: 'zh' | 'en', dark: boolean, mode: ThemeMode): Promise<void> =>
      ipcRenderer.invoke('window:setChrome', lang, dark, mode),
  },
  openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  on,
};

contextBridge.exposeInMainWorld('api', api);

export type Api = typeof api;
