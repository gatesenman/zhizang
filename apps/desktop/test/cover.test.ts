import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverFit } from '../src/renderer/src/cover';

test('封面适配：标准 OG 横幅裁切填满，其他比例保留完整图像', () => {
  assert.equal(coverFit(1200, 630), 'cover');
  assert.equal(coverFit(1200, 1200), 'contain');
  assert.equal(coverFit(400, 1200), 'contain');
  assert.equal(coverFit(3000, 600), 'contain');
  assert.equal(coverFit(120, 60), 'contain');
});

test('封面适配：无效尺寸显示占位', () => {
  assert.equal(coverFit(0, 0), 'placeholder');
  assert.equal(coverFit(Number.NaN, 100), 'placeholder');
  assert.equal(coverFit(100, Number.POSITIVE_INFINITY), 'placeholder');
});

test('封面适配：横幅边界包含在裁切区间', () => {
  assert.equal(coverFit(300, 200), 'cover');
  assert.equal(coverFit(240, 100), 'cover');
});
