import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, Repository } from 'typeorm';
import type { SyncPushItem, SyncResponse } from '@zhicang/shared';
import { SyncItem } from '../db/entities';

// 单次请求最多接收 / 下发的条数；客户端按此分批推送、按 hasMore 续拉。
export const SYNC_MAX_PUSH = 2000;
export const SYNC_PAGE_SIZE = 2000;
const DB_CHUNK = 500;

@Injectable()
export class SyncService implements OnModuleInit {
  constructor(@InjectRepository(SyncItem) private readonly repo: Repository<SyncItem>) {}

  // 升级前写入的记录没有服务端游标：回填为原 updatedAtMs，旧客户端保存的游标继续有效。
  async onModuleInit(): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .update(SyncItem)
      .set({ syncedAtMs: () => '"updatedAtMs"' })
      .where('"syncedAtMs" = 0')
      .execute();
  }

  // 接收客户端推送的本地变更（last-write-wins），返回服务端自 since 以来收到的变更
  async sync(email: string, since: number, items: SyncPushItem[]): Promise<SyncResponse> {
    if (!Array.isArray(items)) throw new BadRequestException('items 必须是数组');
    if (items.length > SYNC_MAX_PUSH) throw new BadRequestException(`单次最多推送 ${SYNC_MAX_PUSH} 条，请分批同步`);
    if (!Number.isFinite(since) || since < 0) since = 0;
    const serverTime = Date.now();

    // 同一批内同一 urlHash 只保留最新一条
    const incoming = new Map<string, SyncPushItem>();
    for (const it of items) {
      if (!it || typeof it.urlHash !== 'string' || !it.urlHash || !Number.isFinite(it.updatedAt)) {
        throw new BadRequestException('同步条目缺少 urlHash 或 updatedAt');
      }
      const prev = incoming.get(it.urlHash);
      if (!prev || prev.updatedAt < it.updatedAt) incoming.set(it.urlHash, it);
    }

    // 批量读取已有版本 + 批量 upsert，替代逐条 findOne / save
    const hashes = [...incoming.keys()];
    for (let i = 0; i < hashes.length; i += DB_CHUNK) {
      const chunk = hashes.slice(i, i + DB_CHUNK);
      const existing = await this.repo.find({
        where: { email, urlHash: In(chunk) },
        select: { urlHash: true, updatedAtMs: true },
      });
      const known = new Map(existing.map((r) => [r.urlHash, Number(r.updatedAtMs)]));
      const rows = chunk
        .map((h) => incoming.get(h)!)
        .filter((it) => !(known.has(it.urlHash) && known.get(it.urlHash)! >= it.updatedAt)) // 服务端更新，忽略
        .map((it) => ({
          email,
          urlHash: it.urlHash,
          payload: JSON.stringify(it),
          updatedAtMs: String(it.updatedAt),
          syncedAtMs: String(serverTime),
          deleted: !!it.deleted,
        }));
      if (rows.length) await this.repo.upsert(rows, ['email', 'urlHash']);
    }

    // 按服务端接收时间分页下发（含对端推送的，客户端用 LWW 自行过滤）。
    // 多取一条判断是否还有下一页；同一毫秒的记录不拆页，保证游标不会跳过任何一条。
    let rows = await this.repo.find({
      where: { email, syncedAtMs: MoreThan(String(since)) },
      order: { syncedAtMs: 'ASC' },
      take: SYNC_PAGE_SIZE + 1,
    });
    const hasMore = rows.length > SYNC_PAGE_SIZE;
    let nextSince = serverTime;
    if (hasMore) {
      const cut = Number(rows[SYNC_PAGE_SIZE].syncedAtMs);
      const kept = rows.filter((r) => Number(r.syncedAtMs) < cut);
      if (kept.length) {
        rows = kept;
        nextSince = Number(kept[kept.length - 1].syncedAtMs);
      } else {
        // 整页都落在同一毫秒：把这一毫秒的记录一次发完
        rows = await this.repo.find({ where: { email, syncedAtMs: String(cut) } });
        nextSince = cut;
      }
    }
    const out: SyncPushItem[] = rows.map((r) => {
      const parsed = JSON.parse(r.payload) as SyncPushItem;
      parsed.updatedAt = Number(r.updatedAtMs);
      parsed.deleted = r.deleted;
      return parsed;
    });
    return { items: out, serverTime, hasMore, nextSince };
  }
}
