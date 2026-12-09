export interface PaneSpec { key: string; min: number; max: number; fallback: number }

export const SIDER_PANE: PaneSpec = { key: 'zc-sider-w', min: 168, max: 380, fallback: 218 };
export const LIST_PANE: PaneSpec = { key: 'zc-list-w', min: 300, max: 900, fallback: 400 };
export const TABLE_DOMAIN_COL: PaneSpec = { key: 'zc-col-domain', min: 90, max: 320, fallback: 150 };
export const TABLE_CATEGORY_COL: PaneSpec = { key: 'zc-col-category', min: 70, max: 260, fallback: 110 };
export const TABLE_TAGS_COL: PaneSpec = { key: 'zc-col-tags', min: 80, max: 360, fallback: 150 };
export const TABLE_ADDED_COL: PaneSpec = { key: 'zc-col-added', min: 70, max: 200, fallback: 96 };
export const SIDER_COLLAPSED_KEY = 'zc-sider-collapsed';

export function clampPane(spec: PaneSpec, value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (value === null || value === '' || !Number.isFinite(n)) return spec.fallback;
  return Math.round(Math.min(spec.max, Math.max(spec.min, n)));
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadPane(spec: PaneSpec, store: Store): number {
  return clampPane(spec, store.getItem(spec.key));
}

export function savePane(spec: PaneSpec, value: number, store: Store): void {
  store.setItem(spec.key, String(clampPane(spec, value)));
}
