// 桌面端数据层基准：用与应用一致的 Electron 运行时，量化大库（默认 2 万条）下的热点路径。
// 运行：pnpm --filter @zhicang/desktop bench   （可用 ZHICANG_BENCH_N 调整规模）
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  initDb, getDb, createBookmark, queryBookmarks, tagCounts, categoryCounts, statsOverview,
  changedSince, listBookmarksForGraph, addTagToBookmarks, findDuplicates, trashBookmarks, restoreBookmarks,
} from '../src/main/db';
import { importBookmarksHtml, importCsv, exportJson, exportBookmarksHtml } from '../src/main/import-export';
import { lexicalSearch, buildGraph } from '../src/main/graph';

const N = Number(process.env.ZHICANG_BENCH_N || 20000);
const dir = mkdtempSync(join(tmpdir(), 'zhicang-bench-'));
const results: { name: string; ms: number }[] = [];

function bench<T>(name: string, fn: () => T, repeat = 1): T {
  let out!: T;
  let best = Infinity;
  for (let i = 0; i < repeat; i++) {
    const start = performance.now();
    out = fn();
    best = Math.min(best, performance.now() - start);
  }
  results.push({ name, ms: best });
  return out;
}

const TOPICS = ['数据库', '前端框架', '机器学习', '分布式系统', '产品设计', 'security', 'rust', 'kubernetes', 'typescript', 'sqlite'];

function netscapeHtml(n: number): string {
  let body = '';
  const folders = 40;
  const per = Math.ceil(n / folders);
  for (let f = 0; f < folders; f++) {
    body += `<DT><H3>目录${f}</H3>\n<DL><p>\n`;
    for (let i = 0; i < per && f * per + i < n; i++) {
      const k = f * per + i;
      body += `<DT><A HREF="https://site${k % 500}.example.test/doc/${k}">${TOPICS[k % TOPICS.length]} 参考资料 ${k}</A>\n`;
    }
    body += '</DL><p>\n';
  }
  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<DL><p>\n${body}</DL><p>`;
}

function csv(n: number): string {
  const rows = ['url,title,tags,folder'];
  for (let i = 0; i < n; i++) {
    rows.push(`https://csv${i % 300}.example.test/p/${i},"${TOPICS[i % TOPICS.length]} CSV 条目 ${i}","tag${i % 50}|tag${(i * 7) % 50}",CSV目录${i % 20}`);
  }
  return rows.join('\n');
}

try {
  initDb(join(dir, 'bench.db'));
  const half = Math.floor(N / 2);
  const html = netscapeHtml(half);
  const csvText = csv(half);
  bench(`importBookmarksHtml ×${half}`, () => importBookmarksHtml(html));
  bench(`importCsv ×${half}`, () => importCsv(csvText));
  bench('createBookmark ×500（逐条，无外层事务）', () => {
    for (let i = 0; i < 500; i++) createBookmark({ url: `https://single.example.test/${i}`, title: `单条 ${i}` });
  });
  const total = queryBookmarks({ limit: 1 }).total;

  bench('queryBookmarks 首页 50', () => queryBookmarks({ limit: 50, offset: 0 }), 5);
  bench('queryBookmarks 深分页 50', () => queryBookmarks({ limit: 50, offset: total - 50 }), 5);
  bench('queryBookmarks 关键词（拉丁）', () => queryBookmarks({ keyword: 'kubernetes', limit: 50 }), 5);
  bench('queryBookmarks 关键词（中文）', () => queryBookmarks({ keyword: '机器学习', limit: 50 }), 5);
  bench('queryBookmarks 标签筛选', () => queryBookmarks({ tags: ['tag7'], limit: 50 }), 5);
  bench('queryBookmarks 域名筛选', () => queryBookmarks({ domain: 'example.test', limit: 50 }), 5);
  bench('queryBookmarks 待整理收件箱', () => queryBookmarks({ uncategorized: true, limit: 50 }), 5);
  bench('tagCounts', () => tagCounts(), 5);
  bench('categoryCounts', () => categoryCounts(), 5);
  bench('statsOverview', () => statsOverview(), 3);
  bench('findDuplicates', () => findDuplicates(), 3);
  bench('exportJson（全库）', () => exportJson());
  bench('exportBookmarksHtml（全库）', () => exportBookmarksHtml());
  bench('changedSince(0)（同步全量）', () => changedSince(0));
  bench('listBookmarksForGraph', () => listBookmarksForGraph());
  bench('lexicalSearch', () => lexicalSearch('分布式 sqlite', 20), 2);
  bench('buildGraph（语义边，TF-IDF）', () => buildGraph({ category: true, tag: true, hubs: true, semantic: true, semanticK: 3, semanticThreshold: 0.55 } as any));
  const ids = queryBookmarks({ limit: 5000 }).items.map((b) => b.id);
  bench(`addTagToBookmarks ×${ids.length}`, () => addTagToBookmarks(ids, 'bench'));
  bench(`trash + restore ×${ids.length}`, () => { trashBookmarks(ids); restoreBookmarks(ids); });

  console.log(`\n桌面端数据层基准（库规模 ${total} 条）`);
  for (const r of results) console.log(`${r.ms.toFixed(1).padStart(10)} ms  ${r.name}`);
} finally {
  if (getDb().open) getDb().close();
  rmSync(dir, { recursive: true, force: true });
}
