import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrayMenu } from '../src/main/tray';

test('托盘菜单：中英文项一致，快捷键只作为显示提示', () => {
  const options = { syncPaused: false, autoSyncEnabled: true, shortcut: 'CommandOrControl+Alt+S' };
  const zh = buildTrayMenu('zh', options);
  const en = buildTrayMenu('en', options);
  assert.deepEqual(zh.map((item) => item.id ?? item.type), en.map((item) => item.id ?? item.type));
  assert.equal(zh[0].label, '显示主窗口');
  assert.equal(zh[1].acceleratorDisplay, 'Ctrl/Cmd+Alt+S');
  assert.equal('accelerator' in zh[1], false);
  assert.equal(zh[3].type, 'checkbox');
  assert.equal(zh[3].enabled, true);
  assert.equal(zh[5].label, '退出');
});

test('托盘菜单：同步暂停状态和自动同步开关正确映射', () => {
  const [,, separator, pause] = buildTrayMenu('en', {
    syncPaused: true,
    autoSyncEnabled: false,
    shortcut: '',
  });
  assert.equal(separator.type, 'separator');
  assert.equal(pause.checked, true);
  assert.equal(pause.enabled, false);
  assert.equal('acceleratorDisplay' in buildTrayMenu('en', {
    syncPaused: false,
    autoSyncEnabled: true,
    shortcut: '',
  })[1], false);
});
