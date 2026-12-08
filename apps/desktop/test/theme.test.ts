import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextThemeMode, readThemeMode, resolveDark } from '../src/renderer/src/theme';

function storage(values: Record<string, string>): Pick<Storage, 'getItem'> {
  return { getItem: (key) => values[key] ?? null };
}

test('主题读取：新配置优先并迁移旧深色偏好', () => {
  assert.equal(readThemeMode(storage({ 'zc-theme': 'light' })), 'light');
  assert.equal(readThemeMode(storage({ 'zc-theme': 'dark' })), 'dark');
  assert.equal(readThemeMode(storage({ 'zc-theme': 'system', 'zc-dark': '1' })), 'system');
  assert.equal(readThemeMode(storage({ 'zc-theme': 'invalid', 'zc-dark': '1' })), 'dark');
  assert.equal(readThemeMode(storage({ 'zc-theme': 'invalid', 'zc-dark': 'invalid' })), 'system');
  assert.equal(readThemeMode(storage({ 'zc-dark': '0' })), 'light');
  assert.equal(readThemeMode(storage({})), 'system');
});

test('主题解析：显式模式优先，系统模式跟随系统偏好', () => {
  assert.equal(resolveDark('light', true), false);
  assert.equal(resolveDark('dark', false), true);
  assert.equal(resolveDark('system', false), false);
  assert.equal(resolveDark('system', true), true);
});

test('主题切换：切换为当前有效主题的显式相反模式', () => {
  assert.equal(nextThemeMode(false), 'dark');
  assert.equal(nextThemeMode(true), 'light');
});
