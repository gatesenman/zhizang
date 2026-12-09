export interface GridSlice {
  start: number;
  end: number;
}

export function gridColumns(width: number, minCard: number, gap: number): number {
  const cardWidth = Number.isFinite(minCard) && minCard > 0 ? minCard : 1;
  const cardGap = Number.isFinite(gap) ? Math.max(0, gap) : 0;
  const availableWidth = Number.isFinite(width) ? Math.max(0, width) : 0;
  return Math.max(1, Math.floor((availableWidth + cardGap) / (cardWidth + cardGap)));
}

export function gridRowCount(count: number, columns: number): number {
  const items = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const width = Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : 1;
  return Math.ceil(items / width);
}

export function rowSlice(index: number, columns: number, count: number): GridSlice {
  const row = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  const width = Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : 1;
  const items = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const start = row * width;
  return { start: Math.min(start, items), end: Math.min(start + width, items) };
}

export function indexToRow(itemIndex: number, columns: number): number {
  const index = Number.isFinite(itemIndex) ? Math.max(0, Math.floor(itemIndex)) : 0;
  const width = Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : 1;
  return Math.floor(index / width);
}

export function mergeChunk<T extends { id: number }>(
  existing: T[],
  incoming: T[],
  offset: number,
): T[] {
  const start = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;
  const merged = existing.slice(0, Math.min(start, existing.length));
  const seen = new Set(merged.map((item) => item.id));
  for (const item of incoming) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}
