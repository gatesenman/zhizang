import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { canonicalCaptureUrl, extractUrls } from '@zhicang/shared';
import { bookmarkMarkdown, createDebounced, normalizeCaptureUrl } from '../src/renderer/src/workflow';
import { captureBookmark } from '../src/main/capture';
import { initDb, getDb, createBookmark, findDuplicates, getBookmark, getBookmarkByUrl, listCategories, mergeDuplicates, normalizeForDup, queryBookmarks, restoreBookmarks, updateBookmark } from '../src/main/db';
import { NoteDraft, draftNotesFor, registerActiveNoteDraft } from '../src/renderer/src/note-draft';
import { importBookmarksHtml, importCsv } from '../src/main/import-export';
import { extractUrls as bridgeExtract } from '../src/main/bridge';

const folder = mkdtempSync(join(tmpdir(), 'zhicang-usability-'));
initDb(join(folder, 'library.db'));
after(() => { if (getDb().open) getDb().close(); rmSync(folder, { recursive: true, force: true }); });

test('R1 trailing punctuation is stripped and slash/port variants are one capture', () => {
  assert.deepEqual(
    extractUrls('参见 https://docs.example.test/guide/。还有 https://docs.example.test/guide 和 HTTPS://docs.example.test:443/guide/ 之外的 https://docs.example.test/guide/?q=1。'),
    ['https://docs.example.test/guide', 'https://docs.example.test/guide?q=1'],
  );
  assert.deepEqual(bridgeExtract('https://a.test/x。'), ['https://a.test/x']);
  assert.equal(canonicalCaptureUrl('HTTPS://Example.TEST:443/path/'), 'https://example.test/path');
  assert.equal(normalizeCaptureUrl(' example.test/Case?q=A '), 'https://example.test/Case?q=A');
  const first = createBookmark({ url: 'HTTPS://Capture.example.test:443/item/' });
  assert.equal(first.url, 'https://capture.example.test/item');
  assert.throws(() => createBookmark({ url: 'https://capture.example.test/item' }), /已收藏/);
  assert.equal(getBookmarkByUrl('https://Capture.example.test/item/').id, first.id);
  assert.equal(captureBookmark({ url: 'https://capture.example.test/item/' }).duplicate, true);
});

test('R1 failed imports do not leave empty folders, and legacy rows still match the cleaned URL', () => {
  const before = listCategories().length;
  assert.equal(importCsv('url,folder\njavascript:alert(1),孤儿分类').imported, 0);
  assert.equal(listCategories().length, before);
  assert.equal(importBookmarksHtml('<DT><H3>有效分类</H3><DL><p><DT><A HREF="https://html.example.test/ok/">标题</A>').imported, 1);
  assert.equal(getBookmarkByUrl('https://html.example.test/ok').url, 'https://html.example.test/ok');
  const now = Date.now();
  getDb().prepare("INSERT INTO bookmarks (url, url_hash, title, status, ai_state, created_at, updated_at) VALUES ('https://Legacy.example.test/old/', 'abcd000000000000000000000000000000000001', '旧行', 'active', 'pending', ?, ?)").run(now, now);
  getDb().prepare("UPDATE bookmarks SET url_key = NULL WHERE url_hash='abcd000000000000000000000000000000000001'").run();
  getDb().close();
  initDb(join(folder, 'library.db'));
  const legacy = getBookmarkByUrl('https://legacy.example.test/old');
  assert.equal(legacy?.title, '旧行');
  assert.equal(queryBookmarks({ keyword: '旧行' }).total, 1);
});

test('R2 debounce keeps only the last keyword and can flush or cancel', async () => {
  const seen: string[] = [];
  const apply = createDebounced((value: string) => { seen.push(value); }, 30);
  apply('一'); apply('一二'); apply('一二三');
  await new Promise((r) => setTimeout(r, 80));
  assert.deepEqual(seen, ['一二三']);
  apply('暂存'); apply.cancel();
  await new Promise((r) => setTimeout(r, 80));
  assert.deepEqual(seen, ['一二三']);
  apply('立即'); apply.flush();
  assert.deepEqual(seen, ['一二三', '立即']);
});

test('R1 merge keeps notes, tags and stars, leaves distinct ports alone, and can be undone', () => {
  assert.equal(normalizeForDup('https://dup.example.test/article/'), 'dup.example.test/article');
  assert.equal(normalizeForDup('HTTP://dup.example.test:80/article?utm=1#top'), 'dup.example.test/article');
  assert.equal(normalizeForDup('https://dup.example.test:8443/article'), 'dup.example.test:8443/article');
  const kept = createBookmark({ url: 'https://dup.example.test/article', title: 'https://dup.example.test/article', tags: ['早期'] });
  const richer = createBookmark({ url: 'https://dup.example.test/article?utm=1', title: '完整标题', tags: ['摘录'] });
  updateBookmark(richer.id, { notes: '重要摘录', favorite: true, visitCount: 2 });
  const now = Date.now();
  getDb().prepare("INSERT INTO bookmarks (url, url_hash, url_key, title, status, ai_state, created_at, updated_at) VALUES ('https://dup.example.test/article/', 'ef00000000000000000000000000000000000001', 'https://dup.example.test/article/', '历史斜杠', 'active', 'pending', ?, ?)").run(now, now);
  const historicalId = (getDb().prepare("SELECT id FROM bookmarks WHERE url_hash = 'ef00000000000000000000000000000000000001'").get() as { id: number }).id;
  const port = createBookmark({ url: 'https://dup.example.test:8443/article', title: '不同端口' });
  const groups = findDuplicates().filter((g) => g.ids.includes(kept.id) || g.ids.includes(richer.id));
  assert.equal(groups.length, 1);
  assert.equal(groups[0].ids.includes(port.id), false);
  const result = mergeDuplicates();
  const groupTrashed = result.trashedIds.filter((id) => [kept.id, richer.id, historicalId].includes(id));
  assert.equal(groupTrashed.length, 2);
  assert.ok(groupTrashed.includes(kept.id) && groupTrashed.includes(historicalId));
  const winner = getBookmark(richer.id);
  assert.equal(winner?.deletedAt, null);
  assert.equal(winner?.title, '完整标题');
  assert.equal(winner?.notes, '重要摘录');
  assert.equal(winner?.favorite, true);
  assert.ok(winner?.tags.includes('早期') && winner?.tags.includes('摘录'));
  assert.equal(getBookmark(kept.id)?.deletedAt != null, true);
  assert.equal(getBookmark(port.id)?.deletedAt, null);
  restoreBookmarks(result.trashedIds);
  assert.equal(getBookmark(kept.id)?.deletedAt, null);
  assert.equal(queryBookmarks({ keyword: '不同端口' }).items.some((b) => b.id === port.id), true);
});

test('R3 citation copy uses the unsaved draft and falls back after it unregisters', async () => {
  const storage = new Map<string, string>();
  const bookmark = { id: 42, notes: '已保存笔记', url: 'https://cite.example.test/a', title: '引用页' };
  const draft = new NoteDraft({
    bookmark,
    storage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => { storage.set(k, v); }, removeItem: (k) => { storage.delete(k); } },
    save: async (_id, notes) => { bookmark.notes = notes; return { bookmark: { ...bookmark }, conflict: false }; },
    delay: 60_000,
  });
  assert.equal(draftNotesFor(42, bookmark.notes), '已保存笔记');
  const stop = registerActiveNoteDraft(draft);
  draft.edit('正在写的摘录');
  assert.equal(draftNotesFor(42, bookmark.notes), '正在写的摘录');
  const md = bookmarkMarkdown({ ...bookmark, notes: draftNotesFor(42, bookmark.notes) });
  assert.match(md, /正在写的摘录/);
  assert.doesNotMatch(md, /已保存笔记/);
  await draft.flush();
  stop();
  assert.equal(draftNotesFor(42, '已保存笔记'), '已保存笔记');
  assert.equal(bookmark.notes, '正在写的摘录');
});
