/** 应用菜单的结构定义。不依赖 electron，方便单测；index.ts 负责把 command 接到渲染层。 */
export const MENU_COMMANDS = [
  'bookmark.new', 'import.paste', 'import.html', 'import.json', 'import.csv', 'import.yaml',
  'export.html', 'export.json', 'backup.create', 'settings.open',
  'search.focus', 'palette.open',
  'view.card', 'view.list', 'sidebar.toggle', 'theme.toggle', 'lang.toggle', 'graph.open', 'stats.open',
  'tools.checkLinks', 'tools.dedupe', 'tools.smartFolders', 'assistant.open', 'sync.run',
  'help.docs', 'help.shortcuts', 'help.checkUpdate', 'help.about',
] as const;
export type MenuCommand = (typeof MENU_COMMANDS)[number];
export type MenuLang = 'zh' | 'en';

export interface MenuNode {
  label?: string;
  command?: MenuCommand;
  role?: string;
  type?: 'separator';
  accelerator?: string;
  /** 只显示快捷键，不向系统注册：这些按键由渲染层自己处理（笔记编辑区内需要放行）。 */
  displayOnly?: boolean;
  submenu?: MenuNode[];
}

const sep: MenuNode = { type: 'separator' };

export function buildMenu(lang: MenuLang, isMac: boolean): MenuNode[] {
  const t = (zh: string, en: string): string => (lang === 'zh' ? zh : en);
  const item = (zh: string, en: string, command: MenuCommand, accelerator?: string, displayOnly = false): MenuNode =>
    ({ label: t(zh, en), command, ...(accelerator ? { accelerator } : {}), ...(displayOnly ? { displayOnly } : {}) });
  const role = (zh: string, en: string, r: string): MenuNode => ({ label: t(zh, en), role: r });

  const file: MenuNode = {
    label: t('文件', 'File'),
    submenu: [
      item('新增收藏…', 'New Bookmark…', 'bookmark.new', 'CmdOrCtrl+N', true),
      item('批量粘贴链接…', 'Paste Links…', 'import.paste', 'CmdOrCtrl+Shift+V'),
      sep,
      {
        label: t('导入', 'Import'),
        submenu: [
          item('浏览器书签 HTML…', 'Browser Bookmarks HTML…', 'import.html'),
          item('智藏 JSON…', 'ZhiCang JSON…', 'import.json'),
          item('CSV…', 'CSV…', 'import.csv'),
          item('分类目录 YAML…', 'Category YAML…', 'import.yaml'),
        ],
      },
      {
        label: t('导出', 'Export'),
        submenu: [
          item('书签 HTML…', 'Bookmarks HTML…', 'export.html'),
          item('智藏 JSON…', 'ZhiCang JSON…', 'export.json', 'CmdOrCtrl+Shift+E'),
        ],
      },
      item('创建完整备份…', 'Create Full Backup…', 'backup.create'),
      sep,
      item('设置…', 'Settings…', 'settings.open', 'CmdOrCtrl+,'),
      sep,
      isMac ? role('关闭窗口', 'Close Window', 'close') : role('退出', 'Quit', 'quit'),
    ],
  };
  const edit: MenuNode = {
    label: t('编辑', 'Edit'),
    submenu: [
      role('撤销', 'Undo', 'undo'), role('重做', 'Redo', 'redo'), sep,
      role('剪切', 'Cut', 'cut'), role('复制', 'Copy', 'copy'), role('粘贴', 'Paste', 'paste'), role('全选', 'Select All', 'selectAll'),
      sep,
      item('搜索收藏', 'Search Bookmarks', 'search.focus', 'CmdOrCtrl+F'),
      item('命令面板', 'Command Palette', 'palette.open', 'CmdOrCtrl+K', true),
    ],
  };
  const view: MenuNode = {
    label: t('视图', 'View'),
    submenu: [
      item('卡片视图', 'Card View', 'view.card', 'CmdOrCtrl+1'),
      item('列表视图', 'List View', 'view.list', 'CmdOrCtrl+2'),
      sep,
      item('显示 / 隐藏侧栏', 'Toggle Sidebar', 'sidebar.toggle', 'CmdOrCtrl+B', true),
      item('切换深色模式', 'Toggle Dark Mode', 'theme.toggle', 'CmdOrCtrl+Shift+D'),
      item('切换语言（中 / EN）', 'Switch Language (中 / EN)', 'lang.toggle'),
      sep,
      item('知识图谱', 'Knowledge Graph', 'graph.open', 'CmdOrCtrl+G'),
      item('统计', 'Statistics', 'stats.open', 'CmdOrCtrl+Shift+S'),
      sep,
      role('实际大小', 'Actual Size', 'resetZoom'), role('放大', 'Zoom In', 'zoomIn'), role('缩小', 'Zoom Out', 'zoomOut'),
      sep,
      role('全屏', 'Toggle Full Screen', 'togglefullscreen'),
      role('重新加载', 'Reload', 'reload'),
      role('开发者工具', 'Developer Tools', 'toggleDevTools'),
    ],
  };
  const tools: MenuNode = {
    label: t('工具', 'Tools'),
    submenu: [
      item('收藏助手', 'Assistant', 'assistant.open', 'CmdOrCtrl+J'),
      item('立即同步', 'Sync Now', 'sync.run', 'CmdOrCtrl+Shift+Y'),
      sep,
      item('检查失效链接', 'Check Dead Links', 'tools.checkLinks'),
      item('合并重复收藏', 'Merge Duplicates', 'tools.dedupe'),
      item('智能目录…', 'Smart Folders…', 'tools.smartFolders'),
    ],
  };
  const help: MenuNode = {
    label: t('帮助', 'Help'),
    submenu: [
      item('使用文档', 'Documentation', 'help.docs'),
      item('键盘快捷键', 'Keyboard Shortcuts', 'help.shortcuts', 'CmdOrCtrl+/'),
      item('检查更新', 'Check for Updates', 'help.checkUpdate'),
      sep,
      item('关于智藏', 'About ZhiCang', 'help.about'),
    ],
  };
  const menus = [file, edit, view, tools, help];
  if (isMac) {
    menus.unshift({
      label: 'ZhiCang',
      submenu: [
        item('关于智藏', 'About ZhiCang', 'help.about'), sep,
        item('设置…', 'Settings…', 'settings.open'), sep,
        role('隐藏', 'Hide', 'hide'), role('隐藏其他', 'Hide Others', 'hideOthers'), sep, role('退出', 'Quit', 'quit'),
      ],
    });
  }
  return menus;
}
