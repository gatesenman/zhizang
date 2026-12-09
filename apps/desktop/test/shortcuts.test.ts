import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatKeys, listKeyAction } from '../src/renderer/src/shortcuts';

const event = (key: string, patch: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) => ({
  key,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...patch,
});

test('列表快捷键：方向、打开、预览、删除、星标、重命名与菜单', () => {
  const actions = [
    ['ArrowUp', {}, 'prev'],
    ['ArrowDown', {}, 'next'],
    ['ArrowUp', { shiftKey: true }, 'extendPrev'],
    ['ArrowDown', { shiftKey: true }, 'extendNext'],
    ['Enter', {}, 'open'],
    [' ', {}, 'togglePreview'],
    ['Delete', {}, 'delete'],
    ['Backspace', {}, null],
    ['Backspace', {}, 'delete', 'darwin'],
    ['S', {}, 'star'],
    ['F2', {}, 'rename'],
    ['Escape', {}, 'escape'],
    ['ContextMenu', {}, 'contextMenu'],
    ['F10', { shiftKey: true }, 'contextMenu'],
  ] as const;
  for (const [key, mods, expected, platform = 'linux'] of actions) {
    assert.equal(listKeyAction(event(key, mods), platform), expected, `${key} on ${platform}`);
  }
});

test('列表快捷键：Mod 映射平台修饰键', () => {
  assert.equal(listKeyAction(event('a', { ctrlKey: true }), 'linux'), 'selectAll');
  assert.equal(listKeyAction(event('a', { metaKey: true }), 'darwin'), 'selectAll');
  assert.equal(listKeyAction(event('/', { ctrlKey: true }), 'linux'), 'shortcuts');
  assert.equal(listKeyAction(event('/', { metaKey: true }), 'darwin'), 'shortcuts');
  assert.equal(listKeyAction(event('a', { metaKey: true }), 'linux'), null);
  assert.equal(listKeyAction(event('a', { ctrlKey: true }), 'darwin'), null);
});

test('列表快捷键：拒绝冲突修饰键与未知键', () => {
  assert.equal(listKeyAction(event('ArrowDown', { altKey: true }), 'linux'), null);
  assert.equal(listKeyAction(event('ArrowDown', { ctrlKey: true }), 'linux'), null);
  assert.equal(listKeyAction(event('s', { shiftKey: true }), 'linux'), null);
  assert.equal(listKeyAction(event('x'), 'linux'), null);
});

test('快捷键显示：按平台替换修饰键', () => {
  assert.equal(formatKeys('Mod+Shift+V', 'darwin'), '⌘⇧V');
  assert.equal(formatKeys('Mod+Alt+N', 'darwin'), '⌘⌥N');
  assert.equal(formatKeys('Mod+Shift+V', 'linux'), 'Ctrl+Shift+V');
  assert.equal(formatKeys('Mod+,', 'win32'), 'Ctrl+,');
  assert.equal(formatKeys('Shift+↑ / Shift+↓', 'darwin'), '⇧↑ / ⇧↓');
  assert.equal(formatKeys('Shift+↑ / Shift+↓', 'linux'), 'Shift+↑ / Shift+↓');
  assert.equal(formatKeys('Mod+/', 'darwin'), '⌘/');
  assert.equal(formatKeys('Mod+/', 'linux'), 'Ctrl+/');
});
