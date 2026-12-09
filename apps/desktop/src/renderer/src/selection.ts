export function applyClickSelection(
  orderedIds: number[],
  current: number[],
  anchor: number | null,
  target: number,
  mods: { shift: boolean; toggle: boolean },
): { selected: number[]; anchor: number | null } {
  if (mods.shift) {
    const targetIndex = orderedIds.indexOf(target);
    if (targetIndex < 0) return { selected: current, anchor };
    const anchorIndex = anchor == null ? -1 : orderedIds.indexOf(anchor);
    const start = anchorIndex < 0 ? targetIndex : Math.min(anchorIndex, targetIndex);
    const end = anchorIndex < 0 ? targetIndex : Math.max(anchorIndex, targetIndex);
    const range = orderedIds.slice(start, end + 1);
    return {
      selected: mods.toggle ? [...new Set([...current, ...range])] : range,
      anchor,
    };
  }
  if (mods.toggle) {
    return {
      selected: current.includes(target) ? current.filter((id) => id !== target) : [...current, target],
      anchor: target,
    };
  }
  return { selected: current, anchor: target };
}
