import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { canonicalCaptureUrl, extractUrls } from '@zhicang/shared';
import { createDebounced, normalizeCaptureUrl } from '../src/renderer/src/workflow';
import { captureBookmark } from '../src/main/capture';
import { initDb, getDb, createBookmark, getBookmarkByUrl, listCategories, queryBookmarks } from '../src/main/db';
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
