export type ListKeyAction =
  | 'prev'
  | 'next'
  | 'extendPrev'
  | 'extendNext'
  | 'open'
  | 'togglePreview'
  | 'delete'
  | 'star'
  | 'undo'
  | 'rename'
  | 'selectAll'
  | 'escape'
  | 'contextMenu'
  | 'shortcuts';

export const SHORTCUTS: { keys: string; zh: string; en: string; group: 'global' | 'list' }[] = [
  { keys: 'Mod+N', zh: '新增收藏', en: 'New bookmark', group: 'global' },
  { keys: 'Mod+Shift+V', zh: '批量粘贴链接', en: 'Paste links', group: 'global' },
  { keys: 'Mod+Shift+E', zh: '导出 JSON', en: 'Export JSON', group: 'global' },
  { keys: 'Mod+,', zh: '设置', en: 'Settings', group: 'global' },
  { keys: 'Mod+F', zh: '搜索收藏', en: 'Search bookmarks', group: 'global' },
  { keys: 'Mod+Z', zh: '撤销上一步操作', en: 'Undo last action', group: 'global' },
  { keys: 'Mod+K', zh: '命令面板', en: 'Command palette', group: 'global' },
  { keys: 'Mod+1', zh: '卡片视图', en: 'Card view', group: 'global' },
  { keys: 'Mod+2', zh: '列表视图', en: 'List view', group: 'global' },
  { keys: 'Mod+B', zh: '显示 / 隐藏侧栏', en: 'Toggle sidebar', group: 'global' },
  { keys: 'Mod+Shift+D', zh: '切换深色模式', en: 'Toggle dark mode', group: 'global' },
  { keys: 'Mod+G', zh: '知识图谱', en: 'Knowledge graph', group: 'global' },
  { keys: 'Mod+Shift+S', zh: '统计', en: 'Statistics', group: 'global' },
  { keys: 'Mod+J', zh: '收藏助手', en: 'Assistant', group: 'global' },
  { keys: 'Mod+Shift+Y', zh: '立即同步', en: 'Sync now', group: 'global' },
  { keys: 'Mod+/', zh: '打开快捷键列表', en: 'Open shortcuts', group: 'global' },
  { keys: '↑', zh: '选择上一条', en: 'Select previous', group: 'list' },
  { keys: '↓', zh: '选择下一条', en: 'Select next', group: 'list' },
  { keys: 'Shift+↑ / Shift+↓', zh: '扩展范围选择', en: 'Extend selection range', group: 'list' },
  { keys: 'Enter', zh: '在浏览器打开', en: 'Open in browser', group: 'list' },
  { keys: 'Space', zh: '切换预览', en: 'Toggle preview', group: 'list' },
  { keys: 'Delete', zh: '移到回收站 / 永久删除', en: 'Move to Trash / Delete permanently', group: 'list' },
  { keys: 'Backspace', zh: '删除当前项（macOS）', en: 'Delete current item (macOS)', group: 'list' },
  { keys: 'S', zh: '切换星标', en: 'Toggle star', group: 'list' },
  { keys: 'F2', zh: '重命名收藏或分类', en: 'Rename bookmark or category', group: 'list' },
  { keys: 'Mod+A', zh: '全选已加载收藏', en: 'Select all loaded bookmarks', group: 'list' },
  { keys: 'Esc', zh: '清除选择 / 收起预览', en: 'Clear selection / Close preview', group: 'list' },
  { keys: 'Shift+F10 / ContextMenu', zh: '打开当前项右键菜单', en: 'Open current item context menu', group: 'list' },
];

export function formatKeys(keys: string, platform: string): string {
  const darwin = platform === 'darwin';
  const formatChord = (chord: string): string => chord.split('+').map((key) => {
    if (key === 'Mod') return darwin ? '⌘' : 'Ctrl';
    if (key === 'Shift') return darwin ? '⇧' : 'Shift';
    if (key === 'Alt') return darwin ? '⌥' : 'Alt';
    return key;
  }).join(darwin ? '' : '+');
  return keys.split(/\s+\/\s+/).map(formatChord).join(' / ');
}

export function acceleratorFromKeyEvent(
  e: { key: string; code: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean },
  platform: string,
): string | null {
  const functionKey = /^F(?:[1-9]|1\d|2[0-4])$/.test(e.key)
    ? e.key
    : /^F(?:[1-9]|1\d|2[0-4])$/.test(e.code) ? e.code : null;
  const arrows: Record<string, string> = {
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
  };
  let key: string | null = null;
  if (/^Key[A-Z]$/i.test(e.code)) key = e.code.slice(3).toUpperCase();
  else if (/^Digit[0-9]$/.test(e.code)) key = e.code.slice(5);
  else if (functionKey) key = functionKey;
  else if (e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar') key = 'Space';
  else key = arrows[e.code] ?? arrows[e.key] ?? null;
  if (!key) return null;
  if (!functionKey && !e.ctrlKey && !e.metaKey && !e.altKey) return null;

  const modifiers: string[] = [];
  if (platform === 'darwin') {
    if (e.metaKey) modifiers.push('Command');
    if (e.ctrlKey) modifiers.push('Control');
  } else {
    if (e.ctrlKey) modifiers.push('CommandOrControl');
    if (e.metaKey) modifiers.push('Super');
  }
  if (e.altKey) modifiers.push('Alt');
  if (e.shiftKey) modifiers.push('Shift');
  return [...modifiers, key].join('+');
}

export function formatAccelerator(accelerator: string, platform: string): string {
  const normalized = accelerator
    .replace(/CommandOrControl/g, 'Mod')
    .replace(/\bCommand\b/g, 'Mod')
    .replace(/\bControl\b/g, 'Ctrl')
    .replace(/\bUp\b/g, '↑')
    .replace(/\bDown\b/g, '↓')
    .replace(/\bLeft\b/g, '←')
    .replace(/\bRight\b/g, '→');
  return formatKeys(normalized, platform);
}

export function isEditableTarget(el: EventTarget | null): boolean {
  if (typeof Element === 'undefined' || !(el instanceof Element)) return false;
  return el.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), .ant-select, .zc-note-editor, [role="combobox"], webview') != null;
}

export function isInteractiveTarget(el: EventTarget | null): boolean {
  if (typeof Element === 'undefined' || !(el instanceof Element)) return false;
  return el.closest('button, a[href], [role="button"], [role="menuitem"], [role="tab"], [role="checkbox"], [role="switch"], [role="slider"], [role="separator"], [role="option"], .ant-checkbox-wrapper, .zc-sider') != null;
}

export function listKeyAction(
  e: { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean },
  platform: string,
): ListKeyAction | null {
  const mod = platform === 'darwin' ? e.metaKey : e.ctrlKey;
  if (e.altKey) return null;

  if (mod && !e.shiftKey && e.key.toLowerCase() === 'z') return 'undo';
  if (mod && !e.shiftKey && e.key.toLowerCase() === 'a') return 'selectAll';
  if (mod && !e.shiftKey && e.key === '/') return 'shortcuts';
  if (e.shiftKey && !mod && e.key === 'F10') return 'contextMenu';
  if (!mod && !e.shiftKey) {
    if (e.key === 'ArrowUp') return 'prev';
    if (e.key === 'ArrowDown') return 'next';
    if (e.key === 'Enter') return 'open';
    if (e.key === ' ' || e.key === 'Spacebar') return 'togglePreview';
    if (e.key === 'Delete' || (platform === 'darwin' && e.key === 'Backspace')) return 'delete';
    if (e.key.toLowerCase() === 's') return 'star';
    if (e.key === 'F2') return 'rename';
    if (e.key === 'Escape') return 'escape';
    if (e.key === 'ContextMenu') return 'contextMenu';
  }
  if (e.shiftKey && !mod) {
    if (e.key === 'ArrowUp') return 'extendPrev';
    if (e.key === 'ArrowDown') return 'extendNext';
  }
  return null;
}
