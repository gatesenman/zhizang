import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { App as AntApp } from 'antd';

// Deliberately controlled renderer state, not an end-to-end database fixture.
const memory = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v) };
const storeModule = require('../src/renderer/src/store');
const original = storeModule.useStore;
const initial = original.getState();
let state = { ...initial };
storeModule.useStore = Object.assign((selector: any) => selector(state), { getState: () => state });
const { I18nProvider, translate } = require('../src/renderer/src/i18n');
const ListToolbar = require('../src/renderer/src/components/ListToolbar').default;
const BookmarkPanel = require('../src/renderer/src/components/BookmarkPanel').default;
const StatusBar = require('../src/renderer/src/components/StatusBar').default;
const { ActivityPanelContent } = require('../src/renderer/src/components/ActivityPanel');
const { LinkStatusBadge, linkStatusDetail } = require('../src/renderer/src/components/LinkStatusBadge');
function render(component: any, props: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(React.createElement(I18nProvider, null, React.createElement(AntApp, null, React.createElement(component, props))));
}

test('需要处理列表显示批量处置操作', () => {
  state = { ...initial, nav: { type: 'attention' }, total: 2, selectedIds: [1, 2] };
  const html = render(ListToolbar);
  assert.match(html, /需要处理/);
  assert.match(html, /重试抓取/);
  assert.match(html, /使用存档链接/);
  assert.match(html, /删除/);
});
test('链接状态徽标区分失败、失效与重定向', () => {
  const renderBadge = (bookmark: any): string => renderToStaticMarkup(
    React.createElement(I18nProvider, null, React.createElement(AntApp, null, React.createElement(LinkStatusBadge, { bookmark }))),
  );
  assert.match(renderBadge({ status: 'active', fetchState: 'failed', fetchError: 'dns' }), /抓取失败/);
  assert.match(renderBadge({ status: 'dead', httpStatus: 404, fetchState: 'ok' }), /链接失效/);
  assert.match(renderBadge({ status: 'active', fetchState: 'ok', finalUrl: 'https://example.test/new' }), /已重定向/);
});
test('预览详情文字展示失败原因、重试状态和跳转地址', () => {
  const t = (key: string, vars?: Record<string, string | number>): string => translate('zh', key, vars);
  const failure = linkStatusDetail({
    status: 'active',
    fetchState: 'failed',
    fetchError: 'dns',
    nextFetchAt: Date.now() + 120_000,
  }, t);
  assert.match(failure ?? '', /无法解析域名 · 将在 2 分钟后自动重试/);
  assert.equal(linkStatusDetail({ status: 'dead', httpStatus: 404 }, t), 'HTTP 404');
  assert.equal(linkStatusDetail({ status: 'active', fetchState: 'ok', finalUrl: 'https://example.test/new' }, t), 'https://example.test/new');
});
test('状态栏显示富化进度、暂停状态、探活进度、同步原因和问题数', () => {
  const empty = {
    enrich: { pending: 2, total: 5, paused: false },
    links: { running: true, checked: 3, total: 12, dead: 1 },
    sync: { running: false, lastAt: null, lastError: 'trial license is required' },
    recent: [{ id: 1, key: 'sync', kind: 'sync', level: 'error', message: 'trial license is required', at: Date.now(), retryable: true }],
  };
  state = { ...initial, activity: empty };
  let html = render(StatusBar);
  assert.match(html, /富化 3\/5/);
  assert.match(html, /探活 3\/12/);
  assert.match(html, /同步失败 · trial license is required/);
  assert.match(html, /1 个问题/);

  state = {
    ...initial,
    activity: {
      ...empty,
      enrich: { pending: 7, total: 10, paused: true },
      links: { running: false, checked: 0, total: 0, dead: 0 },
      sync: { running: false, lastAt: null, lastError: '' },
      recent: [],
    },
  };
  html = render(StatusBar);
  assert.match(html, /富化已暂停 · 剩余 7/);
  assert.match(html, /继续/);
  assert.doesNotMatch(html, /探活 0\/0/);
});
test('后台活动面板显示抓取原因并在队列空闲时隐藏进度与暂停操作', () => {
  const activity = {
    enrich: { pending: 0, total: 0, paused: false },
    links: { running: false, checked: 0, total: 0, dead: 0 },
    sync: { running: false, lastAt: null, lastError: '' },
    recent: [{
      id: 1,
      key: 'fetch:1',
      kind: 'fetch',
      level: 'error',
      message: 'Fetch failed (refused)',
      code: 'refused',
      at: Date.now(),
      bookmarkId: 1,
      retryable: true,
    }],
  };
  state = { ...initial, activity };
  const html = render(ActivityPanelContent, {
    activity,
    syncing: false,
    onSetPaused: () => undefined,
    onStartLinks: () => undefined,
    onSync: () => undefined,
    onRetry: () => undefined,
    onReveal: () => undefined,
  });
  assert.match(html, /队列空闲/);
  assert.match(html, /连接被拒绝/);
  assert.doesNotMatch(html, /富化 0\/0|Fetch failed \(refused\)|抓取失败（refused）|>暂停</);
  assert.doesNotMatch(html, /ant-progress/);
});
test('内容头只有一个标题，计数合并，无条件不显示重复扩大范围或新增', () => {
  state = { ...initial, nav: { type: 'favorite' } };
  const html = render(ListToolbar);
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.match(html, /星标收藏/);
  assert.match(html, /zc-library-count/);
  assert.doesNotMatch(html, /在全部收藏中搜索|搜索全部收藏|新增收藏/);
  assert.doesNotMatch(html, /zc-filter-summary/);
  assert.match(html, /disabled=""[^>]*><span>全选筛选结果/);
});
test('批量模式保留范围标题和条件，只替换操作行且取消有可访问名称', () => {
  state = { ...initial, nav: { type: 'favorite' }, total: 2, selectedIds: [1, 2], query: { tags: ['设计'] } };
  const html = render(ListToolbar);
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.match(html, /星标收藏/);
  assert.match(html, /zc-batchbar/);
  assert.match(html, /退出批量选择/);
  assert.match(html, /标签：设计/);
  assert.doesNotMatch(html, /zc-library-actions/);
});
test('星标空态只给一次全库入口，不冒充空库新增', () => {
  state = { ...initial, nav: { type: 'favorite' } };
  const html = render(BookmarkPanel);
  assert.match(html, /还没有星标收藏/);
  assert.equal((html.match(/查看全部收藏/g) || []).length, 1);
  assert.doesNotMatch(html, /添加第一条|新增收藏/);
});
test('加载失败保留错误与重试，不能呈现空库完成态', () => {
  state = { ...initial, error: '测试边界错误' };
  const html = render(BookmarkPanel);
  assert.match(html, /收藏加载失败/);
  assert.match(html, /测试边界错误/);
  assert.match(html, /重\s*试/);
  assert.doesNotMatch(html, /zc-library-empty/);
});
test('收藏行和复选框有标题名称，长标签保留全文title', () => {
  const b = { id: 1, title: '长标题收藏', url: 'https://example.test/a', tags: ['非常长的中文标签'], createdAt: Date.now(), readState: 'unread', description: '' };
  state = { ...initial, view: 'list', total: 1, bookmarks: [b] };
  const html = render(BookmarkPanel);
  assert.match(html, /data-bookmark-id="1"/);
  assert.match(html, /aria-label="选择收藏：长标题收藏"/);
  assert.match(html, /title="非常长的中文标签"/);
});
