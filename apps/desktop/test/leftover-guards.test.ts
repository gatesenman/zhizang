import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { canonicalEmail } from '../../backend/src/auth/canonical-email';
import { extractTokenFromHeader } from '../../backend/src/auth/extract-token';
import { stripIpcErrorPrefix } from '../src/renderer/src/ipc-error';
import { tokenize, cosineDense } from '../src/main/graph-math';

test('canonicalEmail trims and lowercases so register/login share one key', () => {
  assert.equal(canonicalEmail('  Admin@Example.COM '), 'admin@example.com');
  assert.equal(canonicalEmail('user@x.com'), 'user@x.com');
});

test('extractTokenFromHeader accepts case-insensitive Bearer and extra whitespace', () => {
  assert.equal(extractTokenFromHeader('Bearer abc.def'), 'abc.def');
  assert.equal(extractTokenFromHeader('bearer abc.def'), 'abc.def');
  assert.equal(extractTokenFromHeader('BEARER    abc.def'), 'abc.def');
  assert.equal(extractTokenFromHeader('Basic abc'), null);
});

test('stripIpcErrorPrefix peels the Error invoking remote method prefix', () => {
  const ipc = "Error invoking remote method 'bookmarks:create': 该网址已收藏";
  assert.equal(stripIpcErrorPrefix(ipc), '该网址已收藏');
});

test('tokenize only builds CJK bigrams from adjacent characters', () => {
  const toks = tokenize('中foo文');
  assert.ok(toks.includes('中'));
  assert.ok(toks.includes('文'));
  assert.ok(toks.includes('foo'));
  assert.equal(toks.includes('中文'), false);
  assert.ok(tokenize('中文').includes('中文'));
});

test('cosineDense returns 0 when vector lengths differ', () => {
  const a = new Float32Array([1, 0]);
  const b = new Float32Array([1, 0, 100]);
  assert.equal(cosineDense(a, b), 0);
  const same = cosineDense(new Float32Array([1, 0]), new Float32Array([1, 0]));
  assert.ok(Math.abs(same - 1) < 1e-6);
});
