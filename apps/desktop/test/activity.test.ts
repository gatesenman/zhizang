import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ActivityLog } from '../src/main/activity';
import { TaskQueue } from '../src/main/enrich';

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

function tick(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

test('活动日志按 key 去重并把更新项置顶', () => {
  const log = new ActivityLog();
  const first = log.push({ key: 'sync', kind: 'sync', level: 'error', message: 'first', retryable: true, at: 1 });
  log.push({ key: 'other', kind: 'import', level: 'info', message: 'other', retryable: false, at: 2 });
  const replacement = log.push({ key: 'sync', kind: 'sync', level: 'error', message: 'second', retryable: true, at: 3 });

  assert.ok(replacement.id > first.id);
  assert.deepEqual(log.list().map((entry) => entry.key), ['sync', 'other']);
  assert.equal(log.list()[0].message, 'second');
});

test('活动日志限制 50 条并支持 resolve、get 与 clear', () => {
  const log = new ActivityLog();
  for (let i = 0; i < 51; i++) {
    log.push({ key: `entry:${i}`, kind: 'import', level: 'info', message: String(i), retryable: false });
  }

  assert.equal(log.list().length, 50);
  assert.equal(log.list()[0].key, 'entry:50');
  assert.equal(log.get(log.list()[0].id)?.message, '50');
  assert.equal(log.resolve('entry:25'), true);
  assert.equal(log.resolve('missing'), false);
  log.clear();
  assert.deepEqual(log.list(), []);
});

test('富化队列暂停时不启动新任务，运行任务完成后保留 pending 并在恢复后继续', async () => {
  const first = deferred();
  const second = deferred();
  const started: number[] = [];
  const queue = new TaskQueue(1);
  queue.push(async () => { started.push(1); await first.promise; });
  queue.push(async () => { started.push(2); await second.promise; });

  assert.deepEqual(started, [1]);
  assert.equal(queue.pending, 2);
  queue.pause();
  assert.equal(queue.paused, true);
  first.resolve();
  await tick();
  assert.deepEqual(started, [1]);
  assert.equal(queue.pending, 1);

  queue.resume();
  assert.equal(queue.paused, false);
  await tick();
  assert.deepEqual(started, [1, 2]);
  assert.equal(queue.pending, 1);
  second.resolve();
  await tick();
  assert.equal(queue.pending, 0);
});
