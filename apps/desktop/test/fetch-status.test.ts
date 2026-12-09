import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyFetchError,
  httpFetchError,
  isMeaningfulRedirect,
  MAX_FETCH_ATTEMPTS,
  nextRetryAt,
  RETRY_DELAYS_MS,
} from '../src/main/fetch-status';

test('抓取错误按网络原因分类并区分 TLS 永久错误', () => {
  assert.deepEqual(classifyFetchError(new Error('offline'), false), { code: 'offline', retriable: true });
  assert.equal(classifyFetchError(Object.assign(new Error('getaddrinfo ENOTFOUND host'), { code: 'ENOTFOUND' }), true).code, 'dns');
  assert.equal(classifyFetchError(new Error('Failed to fetch: net::ERR_NAME_NOT_RESOLVED'), true).code, 'dns');
  assert.equal(classifyFetchError(Object.assign(new Error('request timed out'), { code: 'ETIMEDOUT' }), true).code, 'timeout');
  assert.equal(classifyFetchError(new Error('net::ERR_CONNECTION_REFUSED'), true).code, 'refused');
  assert.deepEqual(classifyFetchError(new Error('net::ERR_CERT_DATE_INVALID'), true), { code: 'tls', retriable: false });
  assert.deepEqual(classifyFetchError(new Error('unexpected fetch failure'), true), { code: 'network', retriable: true });
});

test('HTTP 错误只对超时、限流与服务端错误重试', () => {
  for (const status of [408, 425, 429, 500, 599]) {
    assert.deepEqual(httpFetchError(status), { code: `http_${status}`, retriable: true });
  }
  for (const status of [400, 401, 403, 404, 410]) {
    assert.deepEqual(httpFetchError(status), { code: `http_${status}`, retriable: false });
  }
});

test('抓取重试间隔递增并在上限后停止', () => {
  const now = 1_000;
  assert.deepEqual(RETRY_DELAYS_MS, [60_000, 300_000, 1_800_000, 7_200_000, 43_200_000]);
  assert.equal(MAX_FETCH_ATTEMPTS, RETRY_DELAYS_MS.length + 1);
  RETRY_DELAYS_MS.forEach((delay, index) => {
    assert.equal(nextRetryAt(index + 1, now), now + delay);
  });
  assert.equal(nextRetryAt(MAX_FETCH_ATTEMPTS, now), null);
});

test('重定向忽略 scheme、www、尾斜杠和 hash，但保留主机或路径变化', () => {
  assert.equal(isMeaningfulRedirect('http://example.com/a/#old', 'https://www.example.com/a#new'), false);
  assert.equal(isMeaningfulRedirect('https://example.com/a', 'https://example.com/a/'), false);
  assert.equal(isMeaningfulRedirect('https://example.com/a', 'https://other.example.com/a'), true);
  assert.equal(isMeaningfulRedirect('https://example.com/a', 'https://example.com/b'), true);
  assert.equal(isMeaningfulRedirect('https://example.com/a?q=1', 'https://example.com/a?q=2'), true);
});
