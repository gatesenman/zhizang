import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyClickSelection } from '../src/renderer/src/selection';

const ids = [10, 20, 30, 40, 50];

test('Ctrl/Cmd toggles a target on and off and makes it the anchor', () => {
  assert.deepEqual(applyClickSelection(ids, [10], null, 20, { shift: false, toggle: true }), {
    selected: [10, 20], anchor: 20,
  });
  assert.deepEqual(applyClickSelection(ids, [10, 20], 10, 20, { shift: false, toggle: true }), {
    selected: [10], anchor: 20,
  });
});

test('Shift selects an inclusive range forward and backward in list order', () => {
  assert.deepEqual(applyClickSelection(ids, [10], 10, 40, { shift: true, toggle: false }), {
    selected: [10, 20, 30, 40], anchor: 10,
  });
  assert.deepEqual(applyClickSelection(ids, [50], 50, 20, { shift: true, toggle: false }), {
    selected: [20, 30, 40, 50], anchor: 50,
  });
});

test('Shift with a missing anchor starts at the target and leaves anchor unchanged', () => {
  assert.deepEqual(applyClickSelection(ids, [10], null, 30, { shift: true, toggle: false }), {
    selected: [30], anchor: null,
  });
  assert.deepEqual(applyClickSelection(ids, [10], 99, 30, { shift: true, toggle: false }), {
    selected: [30], anchor: 99,
  });
});

test('Shift plus Ctrl/Cmd unions the range with the current selection', () => {
  assert.deepEqual(applyClickSelection(ids, [10, 50], 20, 40, { shift: true, toggle: true }), {
    selected: [10, 50, 20, 30, 40], anchor: 20,
  });
});

test('Plain click keeps selection and moves the anchor', () => {
  assert.deepEqual(applyClickSelection(ids, [10, 30], 10, 40, { shift: false, toggle: false }), {
    selected: [10, 30], anchor: 40,
  });
});

test('Shift target outside the ordered list leaves selection and anchor unchanged', () => {
  assert.deepEqual(applyClickSelection(ids, [10, 20], 10, 99, { shift: true, toggle: false }), {
    selected: [10, 20], anchor: 10,
  });
  assert.deepEqual(applyClickSelection(ids, [10, 20], 10, 99, { shift: false, toggle: false }), {
    selected: [10, 20], anchor: 99,
  });
});
