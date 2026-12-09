import assert from 'node:assert/strict';
import test from 'node:test';
import {
  gridColumns,
  gridRowCount,
  indexToRow,
  mergeChunk,
  rowSlice,
} from '../src/renderer/src/virtual-list';

test('虚拟网格：宽度为零时至少保留一列', () => {
  assert.equal(gridColumns(0, 220, 12), 1);
  assert.equal(gridColumns(-10, 220, 12), 1);
});

test('虚拟网格：精确宽度和完整行数', () => {
  assert.equal(gridColumns(452, 220, 12), 2);
  assert.equal(gridRowCount(6, 3), 2);
  assert.equal(indexToRow(5, 3), 1);
});

test('虚拟网格：最后一行仅返回剩余项目', () => {
  assert.equal(gridRowCount(7, 3), 3);
  assert.deepEqual(rowSlice(2, 3, 7), { start: 6, end: 7 });
  assert.deepEqual(rowSlice(3, 3, 7), { start: 7, end: 7 });
});

test('列表分块：追加结果去重并保留 offset 前缀', () => {
  const existing = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepEqual(
    mergeChunk(existing, [{ id: 3 }, { id: 4 }], 3),
    [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }],
  );
  assert.deepEqual(mergeChunk(existing, [{ id: 4 }], 2), [{ id: 1 }, { id: 2 }, { id: 4 }]);
});
