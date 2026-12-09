export interface Rect { x: number; y: number; width: number; height: number }
export interface WindowState { x?: number; y?: number; width: number; height: number; maximized: boolean }

export const DEFAULT_WINDOW: WindowState = { width: 1320, height: 860, maximized: false };
export const MIN_WINDOW = { width: 960, height: 640 };
/** 标题栏至少要有这么多像素落在某块屏幕内，窗口才算“可见可拖动”。 */
const MIN_VISIBLE = 120;

export function parseWindowState(raw: string | null): WindowState | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<WindowState>;
    const nums = [s.width, s.height].every((n) => typeof n === 'number' && Number.isFinite(n));
    if (!nums) return null;
    const pos = [s.x, s.y].every((n) => typeof n === 'number' && Number.isFinite(n));
    return {
      ...(pos ? { x: Math.round(s.x as number), y: Math.round(s.y as number) } : {}),
      width: Math.round(s.width as number),
      height: Math.round(s.height as number),
      maximized: s.maximized === true,
    };
  } catch {
    return null;
  }
}

/** 把保存的窗口状态收敛到当前屏幕布局：尺寸不超过屏幕，位置不在任何屏幕内则交给系统居中。 */
export function resolveWindowState(saved: WindowState | null, workAreas: Rect[]): WindowState {
  if (!saved) return { ...DEFAULT_WINDOW };
  const width = Math.max(MIN_WINDOW.width, saved.width);
  const height = Math.max(MIN_WINDOW.height, saved.height);
  if (saved.x === undefined || saved.y === undefined) return { width, height, maximized: saved.maximized };
  const { x, y } = saved;
  const area = workAreas.find((a) => {
    const overlapX = Math.min(x + width, a.x + a.width) - Math.max(x, a.x);
    const titleInside = y >= a.y && y < a.y + a.height - 40;
    return overlapX >= MIN_VISIBLE && titleInside;
  });
  if (!area) return { width, height, maximized: saved.maximized };
  return {
    x,
    y,
    width: Math.min(width, Math.max(MIN_WINDOW.width, area.width)),
    height: Math.min(height, Math.max(MIN_WINDOW.height, area.height)),
    maximized: saved.maximized,
  };
}
