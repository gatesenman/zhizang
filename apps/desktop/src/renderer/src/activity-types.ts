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
