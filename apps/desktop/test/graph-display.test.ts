import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { GraphNode } from '@zhicang/shared';
import { tagColor } from '../src/renderer/src/util';
import {
  buildLegend,
  neighbours,
  nodeColor,
  nodeGroup,
  shouldShowLabel,
  truncateLabel,
} from '../src/renderer/src/graph-display';

const categories = new Map([[7, 'Design']]);

test('图谱分组：收藏按分类或域名分组，枢纽按自身类型分组', () => {
  const bookmark: GraphNode = { id: 'b:1', kind: 'bookmark', label: 'one', categoryId: 7, domain: 'example.com' };
  assert.deepEqual(nodeGroup(bookmark, 'category', categories, 'Uncategorized'), { key: 'c:7', label: 'Design' });
  assert.deepEqual(nodeGroup({ ...bookmark, categoryId: null }, 'category', categories, 'Uncategorized'), { key: 'none', label: 'Uncategorized' });
  assert.deepEqual(nodeGroup(bookmark, 'domain', categories, 'Uncategorized'), { key: 'd:example.com', label: 'example.com' });
  assert.deepEqual(nodeGroup({ ...bookmark, domain: '' }, 'domain', categories, 'Uncategorized'), { key: 'none', label: 'Uncategorized' });
  assert.deepEqual(nodeGroup({ id: 'c:7', kind: 'category', label: 'Design', refId: 7 }, 'domain', categories, 'Uncategorized'), { key: 'c:7', label: 'Design' });
  assert.deepEqual(nodeGroup({ id: 't:tag', kind: 'tag', label: '#tag' }, 'category', categories, 'Uncategorized'), { key: 'tag', label: '#tag' });
});

test('图谱颜色：分类使用服务端颜色，域名使用稳定域名色，枢纽保留自身颜色', () => {
  const bookmark: GraphNode = { id: 'b:1', kind: 'bookmark', label: 'one', color: '#123456', domain: 'example.com' };
  assert.equal(nodeColor(bookmark, 'category'), '#123456');
  assert.equal(nodeColor(bookmark, 'domain'), tagColor('example.com'));
  assert.equal(nodeColor({ id: 't:tag', kind: 'tag', label: '#tag', color: '#abcdef' }, 'domain'), '#abcdef');
});

test('图例：只统计收藏、按数量排序并把第九组起合并为 other', () => {
  const nodes: GraphNode[] = Array.from({ length: 10 }, (_, i) => ({
    id: `b:${i}`,
    kind: 'bookmark',
    label: `item${i}`,
    domain: `domain${i}.test`,
  }));
  nodes.push({ id: 'b:extra', kind: 'bookmark', label: 'extra', domain: 'domain0.test' });
  nodes.push({ id: 't:tag', kind: 'tag', label: '#tag', domain: 'ignored.test' });
  const legend = buildLegend(nodes, 'domain', categories, 'Uncategorized', 'Other');
  assert.equal(legend.length, 9);
  assert.equal(legend[0].count, 2);
  assert.deepEqual(legend.slice(0, 8).map((item) => item.label), [
    'domain0.test', 'domain1.test', 'domain2.test', 'domain3.test',
    'domain4.test', 'domain5.test', 'domain6.test', 'domain7.test',
  ]);
  assert.deepEqual(legend[8], { key: 'other', label: 'Other', color: '#94a3b8', count: 2 });
});

test('图谱标签：枢纽和强调节点始终显示，书签数量阈值及缩放阈值生效', () => {
  assert.equal(shouldShowLabel({ kind: 'category', scale: 0.1, bookmarkCount: 500, emphasised: false }), true);
  assert.equal(shouldShowLabel({ kind: 'bookmark', scale: 0.1, bookmarkCount: 500, emphasised: true }), true);
  assert.equal(shouldShowLabel({ kind: 'bookmark', scale: 0.1, bookmarkCount: 150, emphasised: false }), true);
  assert.equal(shouldShowLabel({ kind: 'bookmark', scale: 1.39, bookmarkCount: 151, emphasised: false }), false);
  assert.equal(shouldShowLabel({ kind: 'bookmark', scale: 1.4, bookmarkCount: 151, emphasised: false }), true);
});

test('图谱标签截断按 Unicode 码点计数', () => {
  assert.equal(truncateLabel('中😀文字符', 3), '中😀文…');
  assert.equal(truncateLabel('short', 16), 'short');
});

test('图谱邻居：支持字符串端点与 force-graph 对象端点', () => {
  const result = neighbours([
    { source: 'a', target: 'b' },
    { source: { id: 'c' }, target: { id: 'a' } },
    { source: { id: 'a' }, target: 'd' },
    { source: 'a', target: 'a' },
  ], 'a');
  assert.deepEqual([...result].sort(), ['b', 'c', 'd']);
});
