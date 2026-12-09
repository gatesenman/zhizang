export type ActivityKind = 'enrich' | 'fetch' | 'links' | 'sync' | 'import';

export interface ActivityEntry {
  id: number;
  key: string;
  kind: ActivityKind;
  level: 'info' | 'error';
  message: string;
  at: number;
  bookmarkId?: number;
  code?: string;
  retryable: boolean;
}

export interface ActivitySnapshot {
  enrich: { pending: number; total: number; paused: boolean };
  links: { running: boolean; checked: number; total: number; dead: number };
  sync: { running: boolean; lastAt: number | null; lastError: string };
  recent: ActivityEntry[];
}

export class ActivityLog {
  private entries: ActivityEntry[] = [];
  private nextId = 1;

  push(entry: Omit<ActivityEntry, 'id' | 'at'> & { at?: number }): ActivityEntry {
    this.entries = this.entries.filter((current) => current.key !== entry.key);
    const created: ActivityEntry = { ...entry, id: this.nextId++, at: entry.at ?? Date.now() };
    this.entries.unshift(created);
    if (this.entries.length > 50) this.entries.length = 50;
    return created;
  }

  resolve(key: string): boolean {
    const index = this.entries.findIndex((entry) => entry.key === key);
    if (index < 0) return false;
    this.entries.splice(index, 1);
    return true;
  }

  get(id: number): ActivityEntry | undefined {
    return this.entries.find((entry) => entry.id === id);
  }

  list(): ActivityEntry[] {
    return [...this.entries];
  }

  clear(): void {
    this.entries = [];
  }
}
