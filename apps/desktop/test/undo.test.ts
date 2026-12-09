import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UndoStack, type UndoEntryInput } from '../src/main/undo';

function entry(count = 1): UndoEntryInput {
  return { kind: 'favorite', count, states: [], createdTagIds: [], at: 1 };
}

test('撤销栈只保留最近 20 步并持续递增 ID', () => {
  const stack = new UndoStack();
  const ids = Array.from({ length: 21 }, (_, index) => stack.push(entry(index + 1)));

  assert.deepEqual(ids, Array.from({ length: 21 }, (_, index) => index + 1));
  assert.deepEqual(stack.peek(), { id: 21, kind: 'favorite', count: 21 });
  assert.equal(stack.pop(21)?.count, 21);
  assert.deepEqual(stack.peek(), { id: 20, kind: 'favorite', count: 20 });
  assert.equal(stack.push(entry(22)), 22);
});

test('撤销栈不会因过期 expected ID 弹出最新操作', () => {
  const stack = new UndoStack();
  stack.push(entry(1));
  const latestId = stack.push(entry(2));

  assert.equal(stack.pop(latestId - 1), null);
  assert.deepEqual(stack.peek(), { id: latestId, kind: 'favorite', count: 2 });
  assert.equal(stack.pop(latestId)?.count, 2);
  assert.equal(stack.pop()?.count, 1);
  assert.equal(stack.pop(), null);
});
