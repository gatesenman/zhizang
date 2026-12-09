import type { ThemeConfig } from 'antd';

export type ThemeMode = 'light' | 'dark' | 'system';

const FONT_FAMILY =
  '-apple-system, "PingFang SC", "Microsoft YaHei", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export function readThemeMode(storage: { getItem(key: string): string | null }): ThemeMode {
  const stored = storage.getItem('zc-theme');
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  const legacy = storage.getItem('zc-dark');
  if (legacy === '1') return 'dark';
  if (legacy === '0') return 'light';
  return 'system';
}

export function resolveDark(mode: ThemeMode, systemDark: boolean): boolean {
  return mode === 'dark' || (mode === 'system' && systemDark);
}

export function nextThemeMode(currentDark: boolean): ThemeMode {
  return currentDark ? 'light' : 'dark';
}

export const lightTheme: ThemeConfig = {
  token: {
    colorPrimary: '#4f46e5',
    colorInfo: '#4f46e5',
    borderRadius: 7,
    fontSize: 13,
    colorBgLayout: '#f4f5f8',
    fontFamily: FONT_FAMILY,
  },
  components: {
    Layout: { headerBg: '#ffffff', siderBg: '#ffffff', headerHeight: 56 },
    Menu: { itemBorderRadius: 8 },
    Card: { borderRadiusLG: 8 },
  },
};

export const darkTheme: ThemeConfig = {
  token: {
    colorPrimary: '#818cf8',
    colorInfo: '#818cf8',
    borderRadius: 7,
    fontSize: 13,
    colorBgLayout: '#151820',
    colorBgContainer: '#1b1e28',
    colorBgElevated: '#222634',
    colorBorder: '#3a4050',
    colorBorderSecondary: '#303543',
    fontFamily: FONT_FAMILY,
  },
};
