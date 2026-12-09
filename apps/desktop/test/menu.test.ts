import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MENU_COMMANDS, buildMenu, type MenuNode } from '../src/main/menu';

function flatten(nodes: MenuNode[]): MenuNode[] {
  return nodes.flatMap((n) => [n, ...(n.submenu ? flatten(n.submenu) : [])]);
}

test('应用菜单：中英文结构一致，覆盖文件 / 编辑 / 视图 / 工具 / 帮助', () => {
  const zh = buildMenu('zh', false);
  const en = buildMenu('en', false);
  assert.deepEqual(zh.map((m) => m.label), ['文件', '编辑', '视图', '工具', '帮助']);
  assert.deepEqual(en.map((m) => m.label), ['File', 'Edit', 'View', 'Tools', 'Help']);
  assert.deepEqual(flatten(zh).map((n) => n.command ?? n.role ?? n.type), flatten(en).map((n) => n.command ?? n.role ?? n.type));
  assert.equal(buildMenu('zh', true)[0].label, 'ZhiCang');
});

test('应用菜单：每个命令都出现在菜单里，且渲染层都有对应处理', () => {
  const used = new Set(flatten(buildMenu('zh', false)).map((n) => n.command).filter(Boolean));
  assert.deepEqual([...used].sort(), [...MENU_COMMANDS].sort());
  const app = readFileSync(join(__dirname, '../src/renderer/src/App.tsx'), 'utf8');
  for (const cmd of MENU_COMMANDS) {
    if (cmd === 'help.docs') continue; // 主进程直接打开文档链接
    assert.ok(app.includes(`'${cmd}':`), `App.tsx 缺少菜单命令 ${cmd} 的处理`);
  }
});

test('应用菜单：注册的快捷键互不冲突', () => {
  const accels = flatten(buildMenu('zh', false)).map((n) => n.accelerator).filter(Boolean);
  assert.equal(new Set(accels).size, accels.length);
});
