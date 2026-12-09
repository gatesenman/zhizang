import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acceleratorFromKeyEvent, formatAccelerator, formatKeys, isEditableTarget, listKeyAction } from '../src/renderer/src/shortcuts';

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
  assert.equal(listKeyAction(event('z', { ctrlKey: true }), 'linux'), 'undo');
  assert.equal(listKeyAction(event('Z', { metaKey: true }), 'darwin'), 'undo');
  assert.equal(listKeyAction(event('z', { metaKey: true }), 'linux'), null);
  assert.equal(listKeyAction(event('a', { ctrlKey: true }), 'linux'), 'selectAll');
  assert.equal(listKeyAction(event('a', { metaKey: true }), 'darwin'), 'selectAll');
  assert.equal(listKeyAction(event('/', { ctrlKey: true }), 'linux'), 'shortcuts');
  assert.equal(listKeyAction(event('/', { metaKey: true }), 'darwin'), 'shortcuts');
  assert.equal(listKeyAction(event('a', { metaKey: true }), 'linux'), null);
  assert.equal(listKeyAction(event('a', { ctrlKey: true }), 'darwin'), null);
});

test('可编辑目标保留原生撤销快捷键', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'Element');
  class FakeElement {
    constructor(private readonly editable: boolean) {}
    closest(): FakeElement | null {
      return this.editable ? this : null;
    }
  }
  Object.defineProperty(globalThis, 'Element', { configurable: true, value: FakeElement });
  try {
    assert.equal(isEditableTarget(new FakeElement(true) as unknown as EventTarget), true);
    assert.equal(isEditableTarget(new FakeElement(false) as unknown as EventTarget), false);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'Element', previous);
    else Reflect.deleteProperty(globalThis, 'Element');
  }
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

test('全局快捷键录制：按物理键码与平台生成 Electron accelerator', () => {
  const key = (patch: Partial<{ key: string; code: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }>) => ({
    key: '',
    code: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...patch,
  });
  assert.equal(acceleratorFromKeyEvent(key({ key: 's', code: 'KeyS', ctrlKey: true, altKey: true }), 'linux'), 'CommandOrControl+Alt+S');
  assert.equal(acceleratorFromKeyEvent(key({ key: 's', code: 'KeyS', metaKey: true }), 'darwin'), 'Command+S');
  assert.equal(acceleratorFromKeyEvent(key({ key: '1', code: 'Digit1', ctrlKey: true }), 'win32'), 'CommandOrControl+1');
  assert.equal(acceleratorFromKeyEvent(key({ key: 'F12', code: 'F12' }), 'linux'), 'F12');
  assert.equal(acceleratorFromKeyEvent(key({ key: 'ArrowLeft', code: 'ArrowLeft', altKey: true }), 'linux'), 'Alt+Left');
  assert.equal(acceleratorFromKeyEvent(key({ key: ' ', code: 'Space', ctrlKey: true }), 'linux'), 'CommandOrControl+Space');
  assert.equal(acceleratorFromKeyEvent(key({ key: 's', code: 'KeyS', shiftKey: true }), 'linux'), null);
  assert.equal(acceleratorFromKeyEvent(key({ key: 'Control', code: 'ControlLeft', ctrlKey: true }), 'linux'), null);
  assert.equal(acceleratorFromKeyEvent(key({ key: 'F25', code: 'F25' }), 'linux'), null);
});

test('全局快捷键显示：转换成当前平台的组合提示', () => {
  assert.equal(formatAccelerator('CommandOrControl+Alt+S', 'darwin'), '⌘⌥S');
  assert.equal(formatAccelerator('CommandOrControl+Alt+S', 'linux'), 'Ctrl+Alt+S');
  assert.equal(formatAccelerator('Alt+Left', 'win32'), 'Alt+←');
});
