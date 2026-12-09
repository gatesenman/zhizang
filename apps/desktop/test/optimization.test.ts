// 性能优化路径的行为回归：批量取标签、按需重建全文索引、事务导入、词法索引缓存、分批同步。
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SyncPushItem, SyncResponse } from '@zhicang/shared';
import {
  initDb, getDb, createBookmark, updateBookmark, queryBookmarks, getBookmark, changedSince,
  listBookmarksForGraph, setSetting, getSetting, hashUrl, listLinkTargets, trashBookmarks,
  upsertEmbeddings, getAllEmbeddings, dataVersion,
} from '../src/main/db';
import { importBookmarksHtml, importCsv, exportJson } from '../src/main/import-export';
import { lexicalSearch, buildGraph } from '../src/main/graph';
import { readTextCapped } from '../src/main/enrich';
import { batchForPush, runSync, runSyncForIpc, toSyncRunResponse, getLastSyncAt, getSyncState, onSyncStateChange } from '../src/main/sync';
import * as license from '../src/main/license';

const folder = mkdtempSync(join(tmpdir(), 'zhicang-opt-'));
before(() => { initDb(join(folder, 'opt.db')); });
after(() => { getDb().close(); rmSync(folder, { recursive: true, force: true }); });

test('批量取标签：列表 / 导出 / 同步 / 图谱与逐条读取一致（跨 500 条分块）', () => {
  getDb().transaction(() => {
    for (let i = 0; i < 1203; i++) {
      createBookmark({ url: `https://tags.example.test/${i}`, title: `条目 ${i}`, tags: i % 3 === 0 ? [] : [`组${i % 7}`, 'common', `Z${i % 2}`] });
    }
  })();
  const { items, total } = queryBookmarks({ limit: 100000, offset: 0 });
  assert.equal(total, 1203);
  for (const b of items) assert.deepEqual(b.tags, getBookmark(b.id)!.tags);
  const byUrl = new Map(items.map((b) => [b.url, b.tags]));
  for (const it of changedSince(0)) assert.deepEqual(it.tags, byUrl.get(it.url));
  for (const d of listBookmarksForGraph()) assert.deepEqual(d.tags, byUrl.get(d.url));
  assert.equal(JSON.parse(exportJson()).bookmarks.length, 1203);
  assert.equal(queryBookmarks({ tag: '组3' }).total, items.filter((b) => b.tags.includes('组3')).length);
  assert.equal(listLinkTargets().length, 1203);
});

test('全文索引：内容字段变更即时可搜，非内容字段变更不破坏索引', () => {
  const b = createBookmark({ url: 'https://fts.example.test/a', title: 'quokka handbook' });
  updateBookmark(b.id, { favorite: true, httpStatus: 200, lastCheckAt: Date.now(), aiState: 'done' });
  assert.ok(queryBookmarks({ keyword: 'quokka' }).items.some((x) => x.id === b.id));
  updateBookmark(b.id, { title: 'wombat manual', tags: ['marsupial'] });
  assert.equal(queryBookmarks({ keyword: 'quokka' }).total, 0);
  assert.ok(queryBookmarks({ keyword: 'wombat' }).items.some((x) => x.id === b.id));
  assert.ok(queryBookmarks({ keyword: 'marsupial' }).items.some((x) => x.id === b.id));
  updateBookmark(b.id, { contentExcerpt: 'eucalyptus forest' });
  assert.ok(queryBookmarks({ keyword: 'eucalyptus' }).items.some((x) => x.id === b.id));
});

test('事务导入：目录归类、重复与非法链接计数保持不变', () => {
  const html = `<DL><p>
    <DT><H3>阅读</H3><DL><p>
      <DT><A HREF="https://import.example.test/1">一</A>
      <DT><A HREF="https://import.example.test/2">二</A>
      <DT><A HREF="javascript:void(0)">坏</A>
      <DT><H3>深层</H3><DL><p><DT><A HREF="https://import.example.test/3">三</A></DL><p>
    </DL><p>
    <DT><A HREF="https://import.example.test/1">重复</A>
    <DT><A HREF="https://import.example.test/4">根</A>
  </DL><p>`;
  assert.deepEqual(importBookmarksHtml(html), { imported: 4, skipped: 2 });
  const cat = (url: string): number | null => queryBookmarks({ keyword: url }).items.find((x) => x.url === url)!.categoryId;
  assert.equal(cat('https://import.example.test/1'), cat('https://import.example.test/2'));
  assert.notEqual(cat('https://import.example.test/3'), cat('https://import.example.test/1'));
  assert.ok(cat('https://import.example.test/3') != null);
  assert.equal(cat('https://import.example.test/4'), null);
  assert.deepEqual(importCsv('url,title,folder,tags\nhttps://csv.example.test/1,甲,阅读,x;y\nhttps://csv.example.test/1,乙,阅读,\nnot-a-url,丙,,\n'), { imported: 1, skipped: 2 });
  assert.equal(cat('https://csv.example.test/1'), cat('https://import.example.test/1'));
});

test('词法索引缓存：写入后失效，检索结果始终反映最新库内容', () => {
  assert.equal(lexicalSearch('axolotl', 5).length, 0);
  const v = dataVersion();
  assert.equal(dataVersion(), v);
  const b = createBookmark({ url: 'https://cache.example.test/a', title: 'axolotl regeneration' });
  assert.notEqual(dataVersion(), v);
  assert.equal(lexicalSearch('axolotl', 5)[0].id, b.id);
  assert.equal(lexicalSearch('axolotl', 5)[0].id, b.id);
  trashBookmarks([b.id]);
  assert.equal(lexicalSearch('axolotl', 5).length, 0);
  const c = createBookmark({ url: 'https://cache.example.test/b', title: 'axolotl habitat lake' });
  const d = createBookmark({ url: 'https://cache.example.test/c', title: 'axolotl habitat lake notes' });
  // 语义建边只取前 1200 篇：先把前面的批量夹具移入回收站，保证这两篇在范围内。
  trashBookmarks(queryBookmarks({ keyword: 'tags.example.test', limit: 100000 }).items.map((x) => x.id));
  const g = buildGraph({ category: false, tag: false, hubs: false, semantic: true, semanticK: 3, semanticThreshold: 0.5 } as any);
  const edge = g.links.filter((l) => l.kind === 'semantic' && [l.source, l.target].includes(`b:${c.id}`) && [l.source, l.target].includes(`b:${d.id}`));
  assert.equal(edge.length, 1, '对称相似度只产生一条去重后的边');
});

test('向量批量写入与抓取大小上限', async () => {
  const ids = queryBookmarks({ limit: 3 }).items.map((b) => b.id);
  upsertEmbeddings(ids.map((id, i) => ({ id, vec: Float32Array.from([i, 1, 2]) })), 'test-model');
  assert.equal(getAllEmbeddings().filter((e) => ids.includes(e.id)).length, 3);
  assert.equal((await readTextCapped(new Response('汉'.repeat(1000)), 300)).replace(/\uFFFD/g, ''), '汉'.repeat(100));
  assert.equal(await readTextCapped(new Response('short'), 300), 'short');
});

test('同步：按条数/字节分批推送，分页拉取，推送游标不跳过同一时间戳的记录', async (t) => {
  const item = (i: number, updatedAt: number, notes = ''): SyncPushItem => ({ urlHash: `h${i}`, url: `https://s.example.test/${i}`, title: `t${i}`, description: '', tags: [], favorite: false, pinned: false, readState: 'unread', notes, status: 'active', deleted: false, updatedAt });
  assert.deepEqual(batchForPush(Array.from({ length: 1201 }, (_, i) => item(i, i))).map((b) => b.length), [500, 500, 201]);
  assert.deepEqual(batchForPush([item(1, 1, 'x'.repeat(600_000)), item(2, 2, 'x'.repeat(600_000)), item(3, 3)]).map((b) => b.length), [1, 2]);
  assert.deepEqual(batchForPush([]), []);

  t.mock.method(license, 'getLicenseToken', () => 'token');
  t.mock.method(license, 'getLicenseStatus', () => ({ activated: true }));
  setSetting('last_sync_at', '0');
  setSetting('sync_push_cursor', '0');
  // 所有本地记录共享同一 updated_at（模拟批量操作），第二批失败后必须能续传剩余部分。
  getDb().prepare('UPDATE bookmarks SET updated_at = 5000').run();
  const localCount = changedSince(0).length;
  assert.ok(localCount > 1000);
  const received = new Set<string>();
  let calls = 0;
  let failAt = 2;
  const remote = (n: number): SyncPushItem => ({ ...item(n, 9000), url: `https://remote.example.test/${n}`, urlHash: hashUrl(`https://remote.example.test/${n}`) });
  const transport = (async (_url: string, init: RequestInit) => {
    calls++;
    if (calls === failAt) return new Response('boom', { status: 500 });
    const body = JSON.parse(String(init.body)) as { since: number; items: SyncPushItem[] };
    for (const it of body.items) received.add(it.url);
    let res: SyncResponse;
    if (body.since === Number.MAX_SAFE_INTEGER) res = { items: [], serverTime: 100_000, hasMore: false, nextSince: 100_000 };
    else if (body.since < 50_000) res = { items: [remote(1)], serverTime: 100_000, hasMore: true, nextSince: 50_000 };
    else if (body.since < 60_000) res = { items: [remote(2)], serverTime: 100_000, hasMore: true, nextSince: 60_000 };
    else res = { items: [remote(3)], serverTime: 100_001, hasMore: false, nextSince: 100_001 };
    return new Response(JSON.stringify(res), { status: 200 });
  }) as unknown as typeof fetch;

  await assert.rejects(runSync(transport), /同步失败 \(500\)/);
  assert.equal(received.size, 500);
  assert.equal(getSetting('sync_push_cursor'), '4999', '同一时间戳未推完时游标不得越过它');
  assert.match(getSetting('sync_last_error') ?? '', /500/);
  failAt = -1;
  const result = await runSync(transport);
  assert.equal(received.size, localCount, '重试后全部本地变更都已送达');
  assert.equal(result.pulled, 3);
  assert.equal(getLastSyncAt(), 100_001);
  assert.equal(getSetting('sync_push_cursor'), '5000');
  for (const n of [1, 2, 3]) assert.equal(queryBookmarks({ keyword: `remote.example.test/${n}` }).total, 1);
  // 并发触发复用同一次同步
  const before = calls;
  const [a, b] = await Promise.all([runSync(transport), runSync(transport)]);
  assert.equal(a, b);
  assert.ok(calls - before <= 8);
});

test('同步：进行中复用同一 Promise，并在开始和完成时通知状态', async (t) => {
  t.mock.method(license, 'getLicenseToken', () => 'token');
  t.mock.method(license, 'getLicenseStatus', () => ({ activated: true }));
  setSetting('sync_last_error', '');
  let release!: (response: Response) => void;
  const gate = new Promise<Response>((resolve) => { release = resolve; });
  const transport = (async () => gate) as typeof fetch;
  const states: { running: boolean; lastError: string }[] = [];
  const unsubscribe = onSyncStateChange(() => {
    const state = getSyncState();
    states.push({ running: state.running, lastError: state.lastError });
  });

  try {
    const first = runSync(transport);
    const second = runSync(transport);
    assert.strictEqual(second, first);
    assert.equal(getSyncState().running, true);
    assert.deepEqual(states.map((state) => state.running), [true]);

    release(new Response(JSON.stringify({
      items: [],
      serverTime: 200_000,
      hasMore: false,
      nextSince: 200_000,
    }), { status: 200 }));
    await first;
    assert.equal(getSyncState().running, false);
    assert.deepEqual(states.map((state) => state.running), [true, false]);
  } finally {
    unsubscribe();
  }
});

test('同步：未激活时保留许可错误并通知状态', async (t) => {
  t.mock.method(license, 'getLicenseToken', () => null);
  t.mock.method(license, 'getLicenseStatus', () => ({ activated: false, reason: '未激活' }));
  setSetting('sync_last_error', '');
  const states: { running: boolean; lastError: string }[] = [];
  const unsubscribe = onSyncStateChange(() => {
    const state = getSyncState();
    states.push({ running: state.running, lastError: state.lastError });
  });

  try {
    await assert.rejects(runSync(async () => {
      throw new Error('transport should not run');
    }), /未激活或许可证失效/);
    assert.equal(getSetting('sync_last_error'), '未激活或许可证失效，无法同步');
    assert.deepEqual(states, [
      { running: true, lastError: '未激活或许可证失效，无法同步' },
      { running: false, lastError: '未激活或许可证失效，无法同步' },
    ]);
  } finally {
    unsubscribe();
  }
});

test('同步 IPC：将 main 进程拒绝转换为携带真实原因的结果', async (t) => {
  t.mock.method(license, 'getLicenseToken', () => null);
  t.mock.method(license, 'getLicenseStatus', () => ({ activated: false, reason: '未激活' }));
  setSetting('sync_last_error', '');

  assert.deepEqual(await runSyncForIpc(), {
    ok: false,
    error: '未激活或许可证失效，无法同步',
  });
  assert.equal(getSetting('sync_last_error'), '未激活或许可证失效，无法同步');
});

test('同步 IPC：空结果回退到持久化的许可失败原因', () => {
  assert.deepEqual(toSyncRunResponse(null, '未激活或许可证失效，无法同步'), {
    ok: false,
    error: '未激活或许可证失效，无法同步',
  });
});
