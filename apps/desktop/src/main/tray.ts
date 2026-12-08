export type TrayLang = 'zh' | 'en';

export interface TrayMenuItem {
  label?: string;
  id?: 'show' | 'quickCapture' | 'pauseSync' | 'quit';
  type?: 'separator' | 'checkbox';
  checked?: boolean;
  enabled?: boolean;
  acceleratorDisplay?: string;
}

export function buildTrayMenu(
  lang: TrayLang,
  options: { syncPaused: boolean; autoSyncEnabled: boolean; shortcut: string },
): TrayMenuItem[] {
  const t = (zh: string, en: string): string => lang === 'zh' ? zh : en;
  const shortcut = options.shortcut
    ? options.shortcut.replace('CommandOrControl', 'Ctrl/Cmd')
    : undefined;
  return [
    { id: 'show', label: t('显示主窗口', 'Show main window'), enabled: true },
    {
      id: 'quickCapture',
      label: t('快速收藏剪贴板链接', 'Quickly save clipboard link'),
      enabled: true,
      ...(shortcut ? { acceleratorDisplay: shortcut } : {}),
    },
    { type: 'separator' },
    {
      id: 'pauseSync',
      label: t('暂停自动同步', 'Pause automatic sync'),
      type: 'checkbox',
      checked: options.syncPaused,
      enabled: options.autoSyncEnabled,
    },
    { type: 'separator' },
    { id: 'quit', label: t('退出', 'Quit'), enabled: true },
  ];
}
