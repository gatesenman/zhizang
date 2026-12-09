import type { ReadState } from '@zhicang/shared';
import type { BookmarkUndoState } from './db';

export type UndoKind = 'trash' | 'move' | 'tag' | 'favorite' | 'readState';
export type UndoDetail = { favorite: boolean } | { readState: ReadState };

export interface UndoEntry {
  id: number;
  kind: UndoKind;
  count: number;
  states: BookmarkUndoState[];
  createdTagIds: number[];
  at: number;
  detail?: UndoDetail;
}

export type UndoEntryInput = Omit<UndoEntry, 'id'>;
export type UndoSummary = Pick<UndoEntry, 'id' | 'kind' | 'count'>;

export class UndoStack {
  private readonly entries: UndoEntry[] = [];
  private readonly limit = 20;
  private nextId = 1;

  push(entry: UndoEntryInput): number {
    const id = this.nextId++;
    this.entries.push({ ...entry, id });
    if (this.entries.length > this.limit) this.entries.shift();
    return id;
  }

  peek(): UndoSummary | null {
    const entry = this.entries[this.entries.length - 1];
    return entry ? { id: entry.id, kind: entry.kind, count: entry.count } : null;
  }

  pop(expectedId?: number): UndoEntry | null {
    const entry = this.entries[this.entries.length - 1];
    if (!entry || (expectedId !== undefined && entry.id !== expectedId)) return null;
    this.entries.pop();
    return entry;
  }
}
