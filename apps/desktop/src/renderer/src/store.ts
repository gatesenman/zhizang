import { create } from 'zustand';
import { mergeSmartQuery } from './workflow';
import { mergeChunk } from './virtual-list';
import type {
  Bookmark,
  BookmarkQuery,
  Category,
  LicenseStatus,
  ReadState,
  SmartFolder,
  Tag,
} from '@zhicang/shared';
import type { ActivitySnapshot } from './activity-types';
import { nextThemeMode, readThemeMode, resolveDark, type ThemeMode } from './theme';

export const CHUNK = 200;
let listRequest = 0;
let selectionRequest = 0;
let selectAllRequest = 0;
let scrollRequestSequence = 0;
let undoNoticeSequence = 0;
interface ListScrollMemory {
  anchorIndex: number;
  offset: number;
  count: number;
}
const listScrollMemory = new Map<string, ListScrollMemory>();
const initialThemeMode = readThemeMode(localStorage);
const initialSystemDark = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-color-scheme: dark)').matches
  : false;

interface AiStatus {
  counts: Record<string, number>;
  pending: number;
}

type UndoKind = 'trash' | 'move' | 'tag' | 'favorite' | 'readState';
type UndoDetail = { favorite: boolean } | { readState: ReadState };
type UndoInfo = { id: number; kind: UndoKind; count: number; detail?: UndoDetail };
interface UndoNotice extends UndoInfo {
  seq: number;
}

// 侧栏导航：全部 / 星标 / 未读 / 回收站 / 分类 / 智能文件夹
export type NavKey =
  | { type: 'all' }
  | { type: 'inbox' }
  | { type: 'favorite' }
  | { type: 'unread' }
  | { type: 'attention' }
  | { type: 'trash' }
  | { type: 'category'; id: number }
  | { type: 'smart'; id: number };

export type AppView = 'library' | 'graph' | 'stats' | 'settings';

interface State {
  categories: Category[];
  categoryCounts: Record<number, number>;
  tags: Tag[];
  tagCounts: Record<string, number>;
  smartFolders: SmartFolder[];
  bookmarks: Bookmark[];
  total: number;
  trashCnt: number;
  attentionCnt: number;
  query: BookmarkQuery;
  nav: NavKey;
  view: 'list' | 'card';
  appView: AppView;
  settingsTab: string;
  themeMode: ThemeMode;
  systemDark: boolean;
  dark: boolean;
  selectedId: number | null;
  selected: Bookmark | null;
  selectedIds: number[];
  selectionAnchor: number | null;
  aiStatus: AiStatus;
  activity: ActivitySnapshot;
  license: LicenseStatus;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  restoreToken: number;
  scrollRequest: { id: number; seq: number } | null;
  undoNotice: UndoNotice | null;
  lastSyncAt: number;
  syncing: boolean;

  init: () => Promise<void>;
  loadCategories: () => Promise<void>;
  loadTags: () => Promise<void>;
  loadSmartFolders: () => Promise<void>;
  loadTrashCount: () => Promise<void>;
  loadAttentionCount: () => Promise<void>;
  loadBookmarks: (minCount?: number) => Promise<void>;
  loadMore: () => Promise<void>;
  rememberListScroll: (position: Pick<ListScrollMemory, 'anchorIndex' | 'offset'>) => void;
  getListScrollAnchor: () => ListScrollMemory;
  requestScrollToBookmark: (id: number) => void;
  clearScrollRequest: (seq: number) => void;
  setQuery: (patch: Partial<BookmarkQuery>) => Promise<void>;
  clearFilters: () => Promise<void>;
  searchAll: () => Promise<void>;
  revealBookmark: (id: number) => Promise<void>;
  setNav: (nav: NavKey) => Promise<void>;
  toggleTagFilter: (tag: string) => Promise<void>;
  setView: (v: 'list' | 'card') => Promise<void>;
  setAppView: (view: AppView, settingsTab?: string) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setSystemDark: (dark: boolean) => void;
  toggleDark: () => void;
  select: (id: number | null) => Promise<void>;
  visit: (id: number) => Promise<void>;
  addBookmark: (input: { url: string; title?: string; categoryId?: number | null; tags?: string[]; restoreTrashed?: boolean }) => Promise<{ duplicate: boolean; trashed?: boolean; restored?: boolean; id?: number }>;
  removeBookmark: (id: number) => Promise<void>;
  setUndoNotice: (notice: UndoInfo | null) => void;
  undo: (expectedId?: number) => Promise<{ kind: UndoKind; count: number } | null>;
  refreshLicense: () => Promise<void>;
  applyUpdatedBookmark: (b: Bookmark) => void;
  setAiStatus: (s: AiStatus) => void;
  setActivity: (activity: ActivitySnapshot) => void;

  // 选择
  toggleSelect: (id: number) => void;
  setSelected: (ids: number[]) => void;
  setSelectionAnchor: (id: number | null) => void;
  selectAll: () => Promise<void>;
  clearSelection: () => void;

  // 单条操作
  toggleFavorite: (b: Bookmark) => Promise<void>;
  togglePin: (b: Bookmark) => Promise<void>;
  toggleRead: (b: Bookmark) => Promise<void>;

  // 批量操作
  trashSelected: () => Promise<void>;
  purgeSelected: () => Promise<void>;
  restoreSelected: () => Promise<void>;
  moveSelected: (categoryId: number | null) => Promise<void>;
  tagSelected: (tag: string) => Promise<void>;
  favoriteSelected: (fav: boolean) => Promise<void>;
  readSelected: (rs: ReadState) => Promise<void>;
  reenrichSelected: () => Promise<void>;

  refreshSidebarCounts: () => Promise<void>;
  runSync: () => Promise<{ pushed: number; pulled: number } | null>;
}

function listKey(nav: NavKey, view: 'list' | 'card'): string {
  return `${nav.type}:${'id' in nav ? nav.id : ''}|${view}`;
}

function effectiveQuery(state: Pick<State, 'nav' | 'query' | 'smartFolders'>): BookmarkQuery {
  const nav = state.nav;
  if (nav.type === 'smart') {
    const folder = state.smartFolders.find((item) => item.id === nav.id);
    if (folder) return mergeSmartQuery(folder.rule, state.query);
  }
  return state.query;
}

function chunkLimit(count: number): number {
  return Math.max(CHUNK, Math.ceil(count / CHUNK) * CHUNK);
}

function navToQuery(nav: NavKey, base: BookmarkQuery): BookmarkQuery {
  const q: BookmarkQuery = {
    sort: base.sort,
    keyword: base.keyword,
    tags: base.tags,
    domain: base.domain,
    status: base.status,
    createdFrom: base.createdFrom,
    createdTo: base.createdTo,
  };
  switch (nav.type) {
    case 'inbox':
      q.uncategorized = true;
      break;
    case 'favorite':
      q.favorite = true;
      break;
    case 'unread':
      q.readState = 'unread';
      break;
    case 'attention':
      q.needsAttention = true;
      break;
    case 'trash':
      q.trashed = true;
      break;
    case 'category':
      q.categoryId = nav.id;
      break;
  }
  return q;
}

export const useStore = create<State>((set, get) => ({
  categories: [],
  categoryCounts: {},
  tags: [],
  tagCounts: {},
  smartFolders: [],
  bookmarks: [],
  total: 0,
  trashCnt: 0,
  attentionCnt: 0,
  query: { sort: 'created_desc' },
  nav: { type: 'all' },
  view: localStorage.getItem('zc-view') === 'list' ? 'list' : 'card',
  appView: 'library',
  settingsTab: 'general',
  themeMode: initialThemeMode,
  systemDark: initialSystemDark,
  dark: resolveDark(initialThemeMode, initialSystemDark),
  selectedId: null,
  selected: null,
  selectedIds: [],
  selectionAnchor: null,
  aiStatus: { counts: {}, pending: 0 },
  activity: {
    enrich: { pending: 0, total: 0, paused: false },
    links: { running: false, checked: 0, total: 0, dead: 0 },
    sync: { running: false, lastAt: null, lastError: '' },
    recent: [],
  },
  license: { activated: false },
  loading: false,
  loadingMore: false,
  error: null,
  restoreToken: 0,
  scrollRequest: null,
  undoNotice: null,
  lastSyncAt: 0,
  syncing: false,

  init: async () => {
    await Promise.all([
      get().refreshSidebarCounts(),
      get().loadSmartFolders(),
      get().refreshLicense(),
    ]);
    await get().loadBookmarks();
    const [s, lastSyncAt, activity] = await Promise.all([
      window.api.ai.status(),
      window.api.sync.lastAt(),
      window.api.activity.get(),
    ]);
    set({ aiStatus: s, lastSyncAt, activity });
  },

  loadCategories: async () => {
    const [categories, counts] = await Promise.all([
      window.api.categories.list(),
      window.api.categories.counts(),
    ]);
    set({ categories, categoryCounts: counts });
  },
  loadTags: async () => {
    const [tags, counts] = await Promise.all([window.api.tags.list(), window.api.tags.counts()]);
    set({ tags, tagCounts: counts });
  },
  loadSmartFolders: async () => set({ smartFolders: await window.api.smart.list() }),
  loadTrashCount: async () => set({ trashCnt: await window.api.bookmarks.trashCount() }),
  loadAttentionCount: async () => set({ attentionCnt: await window.api.bookmarks.attentionCount() }),

  loadBookmarks: async (minCount) => {
    const request = ++listRequest;
    const state = get();
    const key = listKey(state.nav, state.view);
    const saved = listScrollMemory.get(key);
    const limit = minCount === undefined
      ? state.bookmarks.length === 0
        ? CHUNK
        : Math.min(
          state.bookmarks.length,
          Math.max(CHUNK, Math.ceil(((saved?.anchorIndex ?? 0) + 1) / CHUNK) * CHUNK + CHUNK),
        )
      : chunkLimit(Math.max(state.bookmarks.length, minCount));
    set({ loading: true, loadingMore: false, error: null });
    try {
      const { items, total } = await window.api.bookmarks.query({
        ...effectiveQuery(state),
        slim: true,
        limit,
        offset: 0,
      });
      if (request !== listRequest) return;
      set({ bookmarks: items, total, loading: false, loadingMore: false });
      listScrollMemory.set(key, {
        anchorIndex: saved?.anchorIndex ?? 0,
        offset: saved?.offset ?? 0,
        count: items.length,
      });
    } catch (e) {
      if (request === listRequest) {
        set({ loading: false, loadingMore: false, error: String((e as Error).message ?? e) });
      }
    }
  },

  loadMore: async () => {
    const state = get();
    if (state.loadingMore || state.bookmarks.length >= state.total) return;
    const request = listRequest;
    const offset = state.bookmarks.length;
    set({ loadingMore: true });
    try {
      const { items, total } = await window.api.bookmarks.query({
        ...effectiveQuery(get()),
        slim: true,
        limit: CHUNK,
        offset,
      });
      if (request !== listRequest) return;
      const current = get();
      const bookmarks = mergeChunk(current.bookmarks, items, offset);
      set({ bookmarks, total, loadingMore: false });
      const key = listKey(get().nav, get().view);
      const saved = listScrollMemory.get(key);
      listScrollMemory.set(key, {
        anchorIndex: saved?.anchorIndex ?? 0,
        offset: saved?.offset ?? 0,
        count: bookmarks.length,
      });
    } catch (e) {
      if (request === listRequest) {
        set({ loadingMore: false, error: String((e as Error).message ?? e) });
      }
    }
  },

  rememberListScroll: ({ anchorIndex, offset }) => {
    const state = get();
    listScrollMemory.set(listKey(state.nav, state.view), {
      anchorIndex: Math.max(0, Math.floor(anchorIndex)),
      offset: Math.max(0, offset),
      count: state.bookmarks.length,
    });
  },
  getListScrollAnchor: () => {
    const state = get();
    return listScrollMemory.get(listKey(state.nav, state.view)) ?? {
      anchorIndex: 0,
      offset: 0,
      count: 0,
    };
  },
  requestScrollToBookmark: (id) => set({
    scrollRequest: { id, seq: ++scrollRequestSequence },
  }),
  clearScrollRequest: (seq) => set((state) => (
    state.scrollRequest?.seq === seq ? { scrollRequest: null } : {}
  )),

  setQuery: async (patch) => {
    const state = get();
    const query = { ...state.query, ...patch };
    delete query.limit;
    delete query.offset;
    listScrollMemory.delete(listKey(state.nav, state.view));
    ++selectionRequest;
    ++selectAllRequest;
    set({
      query,
      bookmarks: [],
      total: 0,
      selectedIds: [],
      selectionAnchor: null,
      scrollRequest: null,
      restoreToken: state.restoreToken + 1,
    });
    await get().loadBookmarks(CHUNK);
  },

  setNav: async (nav) => {
    const state = get();
    const query = navToQuery(nav, state.query);
    const savedCount = listScrollMemory.get(listKey(nav, state.view))?.count ?? CHUNK;
    ++selectionRequest;
    ++selectAllRequest;
    set({
      appView: 'library',
      nav,
      query,
      bookmarks: [],
      total: 0,
      selectedIds: [],
      selectionAnchor: null,
      selectedId: null,
      selected: null,
      scrollRequest: null,
      restoreToken: state.restoreToken + 1,
    });
    await get().loadBookmarks(Math.max(CHUNK, savedCount));
  },

  clearFilters: async () => {
    const state = get();
    listScrollMemory.delete(listKey(state.nav, state.view));
    ++selectionRequest;
    ++selectAllRequest;
    set({
      query: navToQuery(state.nav, { sort: state.query.sort }),
      bookmarks: [],
      total: 0,
      selectedIds: [],
      selectionAnchor: null,
      scrollRequest: null,
      restoreToken: state.restoreToken + 1,
    });
    await get().loadBookmarks(CHUNK);
  },
  searchAll: async () => {
    const state = get();
    const nav: NavKey = { type: 'all' };
    listScrollMemory.delete(listKey(nav, state.view));
    ++selectionRequest;
    ++selectAllRequest;
    set({
      nav,
      query: { keyword: state.query.keyword, sort: state.query.sort },
      bookmarks: [],
      total: 0,
      selectedIds: [],
      selectionAnchor: null,
      scrollRequest: null,
      restoreToken: state.restoreToken + 1,
    });
    await get().loadBookmarks(CHUNK);
  },
  revealBookmark: async (id) => {
    const request = ++selectionRequest;
    const b = await window.api.bookmarks.get(id);
    if (request !== selectionRequest) return;
    if (!b) throw new Error('该收藏已不存在，请刷新检索结果');
    const nav: NavKey = { type: b.deletedAt ? 'trash' : 'all' };
    listScrollMemory.delete(listKey(nav, get().view));
    ++selectAllRequest;
    const state = get();
    set({
      nav,
      query: { ids: [id], trashed: !!b.deletedAt, sort: 'created_desc' },
      bookmarks: [],
      total: 0,
      selected: b,
      selectedId: id,
      selectedIds: [],
      selectionAnchor: null,
      scrollRequest: null,
      restoreToken: state.restoreToken + 1,
    });
    await get().loadBookmarks(CHUNK);
    if (request === selectionRequest) get().requestScrollToBookmark(id);
  },

  toggleTagFilter: async (tag) => {
    const cur = get().query.tags ?? [];
    const tags = cur.includes(tag) ? cur.filter((t) => t !== tag) : [...cur, tag];
    await get().setQuery({ tags: tags.length ? tags : undefined });
  },

  setView: async (v) => {
    const state = get();
    if (state.view === v) return;
    localStorage.setItem('zc-view', v);
    const savedCount = listScrollMemory.get(listKey(state.nav, v))?.count ?? CHUNK;
    ++selectAllRequest;
    set({
      view: v,
      bookmarks: [],
      total: 0,
      scrollRequest: null,
      restoreToken: state.restoreToken + 1,
    });
    await get().loadBookmarks(Math.max(CHUNK, savedCount));
  },
  setAppView: (appView, settingsTab) => set((state) => ({
    appView,
    ...(appView === 'library' && state.appView !== 'library'
      ? { restoreToken: state.restoreToken + 1 }
      : {}),
    ...(settingsTab === undefined ? {} : { settingsTab }),
  })),
  setThemeMode: (themeMode) => {
    localStorage.setItem('zc-theme', themeMode);
    localStorage.removeItem('zc-dark');
    set({ themeMode, dark: resolveDark(themeMode, get().systemDark) });
  },
  setSystemDark: (systemDark) => set((state) => ({
    systemDark,
    dark: resolveDark(state.themeMode, systemDark),
  })),
  toggleDark: () => get().setThemeMode(nextThemeMode(get().dark)),

  select: async (id) => {
    const request = ++selectionRequest;
    if (id == null) return set({ selectedId: null, selected: null });
    const b = await window.api.bookmarks.get(id);
    if (request === selectionRequest) set({ selectedId: b ? id : null, selected: b });
  },

  visit: async (id) => {
    await window.api.bookmarks.visit(id);
    const b = await window.api.bookmarks.get(id);
    if (b) get().applyUpdatedBookmark(b);
  },

  addBookmark: async (input) => {
    const r: any = await window.api.bookmarks.create(input);
    const id = r?.bookmark?.id;
    if (r.trashed) return { duplicate: true, trashed: true, id };
    await get().refreshSidebarCounts();
    if (id) {
      if (r.duplicate || r.restored) await get().revealBookmark(id);
      else {
        const nav: NavKey = input.categoryId != null ? { type: 'category', id: input.categoryId } : { type: 'inbox' };
        const state = get();
        listScrollMemory.delete(listKey(nav, state.view));
        set({
          nav,
          query: navToQuery(nav, { sort: 'created_desc' }),
          bookmarks: [],
          total: 0,
          selectedIds: [],
          selectionAnchor: null,
          scrollRequest: null,
          restoreToken: state.restoreToken + 1,
        });
        await get().loadBookmarks(CHUNK);
        await get().select(id);
        get().requestScrollToBookmark(id);
      }
    }
    return { duplicate: !!r?.duplicate, restored: !!r?.restored, id };
  },

  removeBookmark: async (id) => {
    const result = await window.api.bookmarks.remove(id);
    get().setUndoNotice(result.undo);
    if (get().selectedId === id) set({ selectedId: null, selected: null });
    await Promise.all([get().loadBookmarks(), get().refreshSidebarCounts()]);
  },

  setUndoNotice: (notice) => {
    if (!notice) return;
    undoNoticeSequence += 1;
    set({ undoNotice: { ...notice, seq: undoNoticeSequence } });
  },

  undo: async (expectedId) => {
    const result = await window.api.undo.run(expectedId);
    if (!result) return null;
    get().clearSelection();
    set({ undoNotice: null, selectedId: null, selected: null });
    await Promise.all([get().loadBookmarks(), get().refreshSidebarCounts()]);
    return { kind: result.kind, count: result.count };
  },

  refreshLicense: async () => set({ license: await window.api.license.status() }),

  applyUpdatedBookmark: (b) => {
    set((state) => ({
      bookmarks: state.bookmarks.map((x) => (x.id === b.id ? b : x)),
      selected: state.selectedId === b.id ? b : state.selected,
    }));
  },

  setAiStatus: (s) => set({ aiStatus: s }),
  setActivity: (activity) => set({ activity }),

  toggleSelect: (id) => {
    ++selectAllRequest;
    set((s) => ({
      selectedIds: s.selectedIds.includes(id)
        ? s.selectedIds.filter((x) => x !== id)
        : [...s.selectedIds, id],
    }));
  },
  setSelected: (ids) => {
    ++selectAllRequest;
    set({ selectedIds: ids });
  },
  setSelectionAnchor: (id) => set({ selectionAnchor: id }),
  selectAll: async () => {
    const request = ++selectAllRequest;
    const ids = await window.api.bookmarks.queryIds(effectiveQuery(get()));
    if (request === selectAllRequest) set({ selectedIds: ids });
  },
  clearSelection: () => {
    ++selectAllRequest;
    set({ selectedIds: [], selectionAnchor: null });
  },

  toggleFavorite: async (b) => {
    const updated = await window.api.bookmarks.update(b.id, { favorite: !b.favorite });
    get().applyUpdatedBookmark(updated);
    await get().loadBookmarks();
  },
  togglePin: async (b) => {
    await window.api.bookmarks.update(b.id, { pinned: !b.pinned });
    await get().loadBookmarks();
  },
  toggleRead: async (b) => {
    const updated = await window.api.bookmarks.update(b.id, {
      readState: b.readState === 'read' ? 'unread' : 'read',
    });
    get().applyUpdatedBookmark(updated);
    await get().loadBookmarks();
  },

  trashSelected: async () => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    const result = await window.api.bookmarks.removeMany(ids);
    get().setUndoNotice(result.undo);
    set({ selectedIds: [], selectionAnchor: null, selectedId: null, selected: null });
    await Promise.all([get().loadBookmarks(), get().refreshSidebarCounts()]);
  },
  purgeSelected: async () => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    await window.api.bookmarks.purge(ids);
    set({ selectedIds: [], selectionAnchor: null, selectedId: null, selected: null });
    await Promise.all([get().loadBookmarks(), get().refreshSidebarCounts()]);
  },
  restoreSelected: async () => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    await window.api.bookmarks.restore(ids);
    set({ selectedIds: [], selectionAnchor: null, selectedId: null, selected: null });
    await Promise.all([get().loadBookmarks(), get().refreshSidebarCounts()]);
  },
  moveSelected: async (categoryId) => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    const result = await window.api.bookmarks.move(ids, categoryId);
    get().setUndoNotice(result.undo);
    set({ selectedIds: [], selectionAnchor: null });
    await Promise.all([get().loadBookmarks(), get().refreshSidebarCounts()]);
  },
  tagSelected: async (tag) => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    const result = await window.api.bookmarks.addTag(ids, tag);
    get().setUndoNotice(result.undo);
    set({ selectedIds: [], selectionAnchor: null });
    await Promise.all([get().loadBookmarks(), get().loadTags()]);
  },
  favoriteSelected: async (fav) => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    const result = await window.api.bookmarks.favoriteMany(ids, fav);
    get().setUndoNotice(result.undo);
    set({ selectedIds: [], selectionAnchor: null });
    await get().loadBookmarks();
  },
  readSelected: async (rs) => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    const result = await window.api.bookmarks.readStateMany(ids, rs);
    get().setUndoNotice(result.undo);
    set({ selectedIds: [], selectionAnchor: null });
    await get().loadBookmarks();
  },
  reenrichSelected: async () => {
    const ids = get().selectedIds;
    if (!ids.length) return;
    await window.api.bookmarks.reenrichMany(ids);
    set({ selectedIds: [], selectionAnchor: null });
  },

  refreshSidebarCounts: async () => {
    await Promise.all([
      get().loadCategories(),
      get().loadTags(),
      get().loadTrashCount(),
      get().loadAttentionCount(),
    ]);
  },

  runSync: async () => {
    if (get().syncing) return null;
    set({ syncing: true });
    try {
      const result = await window.api.sync.run();
      if (
        !result
        || !result.ok
        || !Number.isFinite(result.pushed)
        || !Number.isFinite(result.pulled)
        || !Number.isFinite(result.serverTime)
      ) {
        const responseError = result && !result.ok ? result.error : '';
        const error = responseError || (await window.api.sync.status()).lastError;
        throw new Error(error || 'Sync failed');
      }
      const lastSyncAt = await window.api.sync.lastAt();
      set({ lastSyncAt });
      await Promise.all([get().loadBookmarks(), get().refreshSidebarCounts()]);
      return { pushed: result.pushed, pulled: result.pulled };
    } finally {
      set({ syncing: false });
    }
  },
}));
