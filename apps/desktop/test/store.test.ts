import { test } from 'node:test';
import assert from 'node:assert/strict';
const memory = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => memory.set(k, v),
  removeItem: (k: string) => memory.delete(k),
};
(globalThis as any).window = { api: {} };
// Store unit tests use a controlled IPC boundary; database integration is in library.test.ts.
// eslint-disable-next-line @typescript-eslint/no-var-requires -- Install the localStorage fixture before importing the store.
const { useStore } = require('../src/renderer/src/store');
function deferred(): any {
  let resolve: any;
  let reject: any;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
test('快速检索只采用最后请求；过期响应不能覆盖新结果', async () => {
  const a = deferred(); const b = deferred();
  let count = 0;
  window.api = { bookmarks: { query: () => (++count === 1 ? a.promise : b.promise) } } as any;
  useStore.setState({ nav: { type: 'all' }, query: {}, bookmarks: [] });
  const first = useStore.getState().setQuery({ keyword: '旧' });
  const second = useStore.getState().setQuery({ keyword: '新' });
  b.resolve({ items: [{ id: 2, title: '新' }], total: 1 }); await second;
  a.resolve({ items: [{ id: 1, title: '旧' }], total: 1 }); await first;
  assert.equal(useStore.getState().bookmarks[0].id, 2);
  assert.equal(useStore.getState().loading, false);
});
test('查询错误退出 loading 并可重试，不伪装为空列表成功', async () => {
  window.api = { bookmarks: { query: async () => { throw new Error('真实错误'); } } } as any;
  await useStore.getState().loadBookmarks();
  assert.equal(useStore.getState().loading, false);
  assert.match(useStore.getState().error, /真实错误/);
  window.api.bookmarks.query = async () => ({ items: [], total: 0 });
  await useStore.getState().loadBookmarks();
  assert.equal(useStore.getState().error, null);
});
test('同步失败结果向调用方抛出主进程原因并清除 loading 状态', async () => {
  const reason = '未激活或许可证失效，无法同步';
  window.api = {
    sync: {
      run: async () => ({ ok: false, error: reason }),
    },
  } as any;
  useStore.setState({ syncing: false });

  await assert.rejects(useStore.getState().runSync(), { message: reason });
  assert.equal(useStore.getState().syncing, false);
});
test('同步 IPC 返回 null 时从持久化状态恢复错误原因', async () => {
  const reason = '未激活或许可证失效，无法同步';
  window.api = {
    sync: {
      run: async () => null,
      status: async () => ({ lastError: reason }),
    },
  } as any;
  useStore.setState({ syncing: false });

  await assert.rejects(useStore.getState().runSync(), { message: reason });
  assert.equal(useStore.getState().syncing, false);
});
test('同步 IPC 返回不完整成功结果时不会当作成功或读取未定义字段', async () => {
  const reason = '未激活或许可证失效，无法同步';
  window.api = {
    sync: {
      run: async () => ({ ok: true }),
      status: async () => ({ lastError: reason }),
    },
  } as any;
  useStore.setState({ syncing: false });

  await assert.rejects(useStore.getState().runSync(), { message: reason });
  assert.equal(useStore.getState().syncing, false);
});
test('撤销成功后刷新收藏与侧栏、清除选择，并关闭当前撤销提示', async () => {
  let expectedId: number | undefined;
  let queryCount = 0;
  window.api = {
    undo: {
      run: async (id?: number) => {
        expectedId = id;
        return { kind: 'move', count: 2, ids: [1, 2] };
      },
    },
    bookmarks: {
      query: async () => {
        queryCount += 1;
        return { items: [{ id: 1 }, { id: 2 }], total: 2 };
      },
      trashCount: async () => 0,
      attentionCount: async () => 0,
    },
    categories: { list: async () => [], counts: async () => ({}) },
    tags: { list: async () => [], counts: async () => ({}) },
  } as any;
  useStore.setState({
    selectedIds: [1, 2],
    selectedId: 1,
    selected: { id: 1 } as any,
    selectionAnchor: 1,
    undoNotice: { id: 42, kind: 'move', count: 2, seq: 7 },
  });

  assert.deepEqual(await useStore.getState().undo(42), { kind: 'move', count: 2 });
  assert.equal(expectedId, 42);
  assert.equal(queryCount, 1);
  assert.deepEqual(useStore.getState().bookmarks.map((bookmark) => bookmark.id), [1, 2]);
  assert.deepEqual(useStore.getState().selectedIds, []);
  assert.equal(useStore.getState().selectedId, null);
  assert.equal(useStore.getState().selected, null);
  assert.equal(useStore.getState().undoNotice, null);
});
test('选择竞态：慢返回的旧详情不能覆盖最新选择', async () => {
  const a = deferred(); const b = deferred();
  window.api = { bookmarks: { get: (id: number) => id === 1 ? a.promise : b.promise } } as any;
  const first = useStore.getState().select(1);
  const second = useStore.getState().select(2);
  b.resolve({ id: 2 }); await second;
  a.resolve({ id: 1 }); await first;
  assert.equal(useStore.getState().selectedId, 2);
});
test('智能目录关键词规则不被空白搜索覆盖', async () => {
  let actual: any;
  window.api = { bookmarks: { query: async (q: any) => { actual = q; return { items: [], total: 0 }; } } } as any;
  useStore.setState({ nav: { type: 'smart', id: 1 }, smartFolders: [{ id: 1, rule: { keyword: '设计' } }], query: { keyword: '' } });
  await useStore.getState().loadBookmarks();
  assert.equal(actual.keyword, '设计');
});
test('需要处理导航始终附带 needsAttention 查询条件', async () => {
  let actual: any;
  window.api = {
    bookmarks: {
      query: async (query: any) => {
        actual = query;
        return { items: [], total: 0 };
      },
    },
  } as any;
  useStore.setState({ nav: { type: 'all' }, query: { sort: 'created_desc' } });
  await useStore.getState().setNav({ type: 'attention' });
  assert.equal(actual.needsAttention, true);
  assert.equal(actual.trashed, undefined);
});
test('界面偏好持久化到本地，切换不修改业务数据', async () => {
  window.api = { bookmarks: { query: async () => ({ items: [], total: 0 }) } } as any;
  await useStore.getState().setView('list');
  assert.equal(memory.get('zc-view'), 'list');
  memory.set('zc-dark', '0');
  useStore.getState().toggleDark();
  assert.equal(memory.get('zc-theme'), 'dark');
  assert.equal(memory.has('zc-dark'), false);
});

test('列表刷新按当前锚点限制查询范围，增量加载追加并按 ID 去重', async () => {
  let fullQuery: any;
  window.api = {
    bookmarks: {
      query: async (query: any) => {
        fullQuery = query;
        return { items: [], total: 1000 };
      },
    },
  } as any;
  useStore.setState({
    nav: { type: 'all' },
    query: { sort: 'created_desc' },
    view: 'card',
    bookmarks: Array.from({ length: 20000 }, (_, index) => ({ id: index + 1 })) as any,
    total: 20000,
  });
  useStore.getState().rememberListScroll({ anchorIndex: 50, offset: 6 });
  await useStore.getState().loadBookmarks();
  assert.equal(fullQuery.limit, 400);
  assert.equal(fullQuery.offset, 0);
  assert.equal(fullQuery.slim, true);

  let moreQuery: any;
  window.api.bookmarks.query = async (query: any) => {
    moreQuery = query;
    return { items: [{ id: 3 }, { id: 4 }], total: 4 };
  };
  useStore.setState({ bookmarks: [{ id: 1 }, { id: 2 }, { id: 3 }] as any, total: 4 });
  await useStore.getState().loadMore();
  assert.equal(moreQuery.offset, 3);
  assert.equal(moreQuery.limit, 200);
  assert.equal(moreQuery.slim, true);
  assert.deepEqual(useStore.getState().bookmarks.map((bookmark) => bookmark.id), [1, 2, 3, 4]);
});

test('完整刷新会使正在进行的增量加载失效', async () => {
  const pending = deferred();
  let calls = 0;
  window.api = {
    bookmarks: {
      query: () => (++calls === 1 ? pending.promise : Promise.resolve({ items: [{ id: 1 }, { id: 2 }], total: 10 })),
    },
  } as any;
  useStore.setState({
    nav: { type: 'all' },
    query: { sort: 'created_desc' },
    bookmarks: [{ id: 1 }, { id: 2 }] as any,
    total: 10,
    loadingMore: false,
  });
  const more = useStore.getState().loadMore();
  await useStore.getState().loadBookmarks();
  pending.resolve({ items: [{ id: 3 }], total: 10 });
  await more;
  assert.deepEqual(useStore.getState().bookmarks.map((bookmark) => bookmark.id), [1, 2]);
  assert.equal(useStore.getState().loadingMore, false);
});

test('全选通过有效筛选查询所有结果 ID', async () => {
  let actual: any;
  window.api = {
    bookmarks: {
      queryIds: async (query: any) => {
        actual = query;
        return [1, 2, 3];
      },
    },
  } as any;
  useStore.setState({
    nav: { type: 'smart', id: 1 },
    smartFolders: [{ id: 1, rule: { keyword: 'smart-folder' } }] as any,
    query: { keyword: 'current-query' },
    bookmarks: [{ id: 1 }] as any,
  });
  await useStore.getState().selectAll();
  assert.equal(actual.keyword, 'smart-folder current-query');
  assert.deepEqual(useStore.getState().selectedIds, [1, 2, 3]);
});

test('独立视图切换保留列表选择，侧栏导航返回收藏列表', async () => {
  const selected = { id: 7, title: 'selected' } as any;
  useStore.setState({
    appView: 'library',
    settingsTab: 'general',
    nav: { type: 'all' },
    query: {},
    selectedId: 7,
    selected,
    selectedIds: [7],
    selectionAnchor: 7,
  });
  useStore.getState().setAppView('settings', 'shortcuts');
  assert.equal(useStore.getState().appView, 'settings');
  assert.equal(useStore.getState().settingsTab, 'shortcuts');
  assert.equal(useStore.getState().selectedId, 7);
  assert.deepEqual(useStore.getState().selectedIds, [7]);
  useStore.getState().setAppView('library');
  assert.equal(useStore.getState().selectedId, 7);
  assert.deepEqual(useStore.getState().selectedIds, [7]);

  window.api = { bookmarks: { query: async () => ({ items: [], total: 0 }) } } as any;
  await useStore.getState().setNav({ type: 'favorite' });
  assert.equal(useStore.getState().appView, 'library');
});


test('筛选变化清空旧多选；清除全部条件保留收件箱范围；全库搜索明确退出范围', async () => {
  const queries: any[] = [];
  window.api = { bookmarks: { query: async (q: any) => { queries.push(q); return { items: [], total: 0 }; } } } as any;
  useStore.setState({ nav: { type: 'inbox' }, query: { uncategorized: true, keyword: '设计', domain: 'a.test', tags: ['交互'] }, selectedIds: [99] });
  await useStore.getState().setQuery({ keyword: '新' }); assert.deepEqual(useStore.getState().selectedIds, []);
  await useStore.getState().clearFilters(); assert.equal(queries.at(-1).uncategorized, true); assert.equal(queries.at(-1).keyword, undefined); assert.equal(queries.at(-1).domain, undefined);
  await useStore.getState().setQuery({ keyword: '设计' }); await useStore.getState().searchAll();
  assert.equal(useStore.getState().nav.type, 'all'); assert.equal(queries.at(-1).keyword, '设计'); assert.equal(queries.at(-1).uncategorized, undefined);
});
test('引用定位清除旧筛选并展示真实记录，回收站条目不冒充活跃收藏', async () => {
  let query: any;
  window.api = { bookmarks: { get: async (id: number) => ({ id, title: '原引用', deletedAt: id === 2 ? 123 : null }), query: async (q: any) => { query = q; return { items: [], total: 0 }; } } } as any;
  useStore.setState({ nav: { type: 'category', id: 4 }, query: { keyword: '不相关', tags: ['不相关'] } });
  await useStore.getState().revealBookmark(1); assert.deepEqual(query.ids, [1]); assert.equal(query.keyword, undefined); assert.equal(useStore.getState().selectedId, 1);
  await useStore.getState().revealBookmark(2); assert.equal(useStore.getState().nav.type, 'trash'); assert.equal(query.trashed, true);
});


test('连续快速收藏回到可批量整理的收件箱，而不是把列表锁在单条定位', async () => {
  let query: any;
  window.api = { categories: { list: async () => [], counts: async () => ({}) }, tags: { list: async () => [], counts: async () => ({}) }, bookmarks: { create: async () => ({ bookmark: { id: 5 }, created: true }), get: async () => ({ id: 5 }), query: async (q: any) => { query = q; return { items: [{ id: 5 }], total: 1 }; }, trashCount: async () => 0, attentionCount: async () => 0 } } as any;
  await useStore.getState().addBookmark({ url: 'https://example.test/new-capture' });
  assert.equal(useStore.getState().nav.type, 'inbox'); assert.equal(query.uncategorized, true); assert.equal(query.ids, undefined);
});

test('视图切换恢复各自的加载范围和锚点，筛选变化清除记忆', async () => {
  const queries: any[] = [];
  window.api = {
    bookmarks: {
      query: async (query: any) => {
        queries.push(query);
        return {
          items: Array.from({ length: Math.min(query.limit, 400) }, (_, index) => ({ id: index + 1 })),
          total: 400,
        };
      },
    },
  } as any;
  useStore.setState({
    appView: 'library',
    nav: { type: 'category', id: 987654 },
    query: { categoryId: 987654, sort: 'created_desc' },
    view: 'card',
    bookmarks: Array.from({ length: 400 }, (_, index) => ({ id: index + 1 })) as any,
    total: 400,
    restoreToken: 0,
  });
  useStore.getState().rememberListScroll({ anchorIndex: 42, offset: 13 });
  await useStore.getState().setView('list');
  assert.equal(queries.at(-1).limit, 200);
  useStore.getState().rememberListScroll({ anchorIndex: 10, offset: 4 });
  await useStore.getState().setView('card');
  assert.equal(queries.at(-1).limit, 400);
  assert.deepEqual(useStore.getState().getListScrollAnchor(), {
    anchorIndex: 42,
    offset: 13,
    count: 400,
  });
  await useStore.getState().setQuery({ sort: 'title_asc' });
  assert.equal(queries.at(-1).limit, 200);
  assert.deepEqual(useStore.getState().getListScrollAnchor(), {
    anchorIndex: 0,
    offset: 0,
    count: 200,
  });
});
