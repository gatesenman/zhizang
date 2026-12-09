import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LIST_PANE, SIDER_PANE, TABLE_ADDED_COL, TABLE_CATEGORY_COL, TABLE_DOMAIN_COL, TABLE_TAGS_COL,
  clampPane, loadPane, savePane,
} from '../src/renderer/src/layout';
import { DEFAULT_WINDOW, MIN_WINDOW, parseWindowState, resolveWindowState } from '../src/main/window-state';

function memoryStore(): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

test('栏宽：缺失或非法值回退默认，越界值收敛到上下限', () => {
  assert.equal(clampPane(SIDER_PANE, null), SIDER_PANE.fallback);
  assert.equal(clampPane(SIDER_PANE, ''), SIDER_PANE.fallback);
  assert.equal(clampPane(SIDER_PANE, 'abc'), SIDER_PANE.fallback);
  assert.equal(clampPane(SIDER_PANE, 10), SIDER_PANE.min);
  assert.equal(clampPane(SIDER_PANE, 5000), SIDER_PANE.max);
  assert.equal(clampPane(LIST_PANE, 512.6), 513);
});

test('栏宽：保存后重新读取保持一致', () => {
  const store = memoryStore();
  assert.equal(loadPane(LIST_PANE, store), LIST_PANE.fallback);
  savePane(LIST_PANE, 560, store);
  savePane(SIDER_PANE, 9999, store);
  assert.equal(loadPane(LIST_PANE, store), 560);
  assert.equal(loadPane(SIDER_PANE, store), SIDER_PANE.max);
});

test('表格列宽：按列规格回退并收敛到上下限', () => {
  for (const spec of [TABLE_DOMAIN_COL, TABLE_CATEGORY_COL, TABLE_TAGS_COL, TABLE_ADDED_COL]) {
    assert.equal(clampPane(spec, null), spec.fallback);
    assert.equal(clampPane(spec, 'invalid'), spec.fallback);
    assert.equal(loadPane(spec, memoryStore()), spec.fallback);
    assert.equal(clampPane(spec, spec.min - 1), spec.min);
    assert.equal(clampPane(spec, spec.max + 1), spec.max);
  }
});

const primary = { x: 0, y: 0, width: 1920, height: 1040 };
const secondary = { x: 1920, y: 0, width: 2560, height: 1400 };

test('窗口状态：无记录或记录损坏时用默认尺寸并交给系统定位', () => {
  assert.deepEqual(resolveWindowState(parseWindowState(null), [primary]), DEFAULT_WINDOW);
  assert.equal(parseWindowState('{bad json'), null);
  assert.equal(parseWindowState('{"width":"x","height":800}'), null);
});

test('窗口状态：位置仍在某块屏幕内时原样恢复，含最大化标记', () => {
  const saved = parseWindowState(JSON.stringify({ x: 2100, y: 80, width: 1500, height: 900, maximized: true }));
  assert.deepEqual(resolveWindowState(saved, [primary, secondary]), { x: 2100, y: 80, width: 1500, height: 900, maximized: true });
});

test('窗口状态：所在屏幕被拔掉后丢弃位置，不出现在屏幕外', () => {
  const saved = parseWindowState(JSON.stringify({ x: 2100, y: 80, width: 1500, height: 900, maximized: false }));
  const r = resolveWindowState(saved, [primary]);
  assert.equal(r.x, undefined);
  assert.equal(r.y, undefined);
  assert.equal(r.width, 1500);
});

test('窗口状态：标题栏在屏幕上方之外或只露出一条边时视为不可见', () => {
  const above = resolveWindowState({ x: 100, y: -300, width: 1200, height: 800, maximized: false }, [primary]);
  assert.equal(above.x, undefined);
  const sliver = resolveWindowState({ x: 1900, y: 100, width: 1200, height: 800, maximized: false }, [primary]);
  assert.equal(sliver.x, undefined);
});

test('窗口状态：尺寸不小于最小值，也不超过所在屏幕', () => {
  const small = resolveWindowState({ x: 10, y: 10, width: 200, height: 100, maximized: false }, [primary]);
  assert.equal(small.width, MIN_WINDOW.width);
  assert.equal(small.height, MIN_WINDOW.height);
  const big = resolveWindowState({ x: 10, y: 10, width: 4000, height: 3000, maximized: false }, [primary]);
  assert.equal(big.width, primary.width);
  assert.equal(big.height, primary.height);
});
