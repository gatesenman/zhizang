import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractUrl, getQuickCaptureStatus, registerQuickCapture } from '../src/main/quick-capture';

test('快速收藏 URL 提取：支持纯链接、句子、Markdown 与 www 域名', () => {
  assert.equal(extractUrl('https://a.b/c'), 'https://a.b/c');
  assert.equal(extractUrl('请收藏这个链接：https://a.b/c。'), 'https://a.b/c');
  assert.equal(extractUrl('[x](https://a.b/c)'), 'https://a.b/c');
  assert.equal(extractUrl('www.example.com'), 'https://www.example.com');
});

test('快速收藏 URL 提取：无效协议返回空，多个链接取第一个', () => {
  assert.equal(extractUrl('这段文字没有链接'), null);
  assert.equal(extractUrl('javascript:alert(1)'), null);
  assert.equal(extractUrl('先 https://first.example/a, 后 https://second.example/b'), 'https://first.example/a');
});

test('全局快捷键：冲突或无效时恢复此前快捷键并保留失败状态', () => {
  const registered = new Map<string, () => void>();
  const registry = {
    register(accelerator: string, callback: () => void): boolean {
      if (accelerator === 'Conflict+S') return false;
      if (accelerator === 'Invalid') throw new Error('invalid accelerator');
      registered.set(accelerator, callback);
      return true;
    },
    unregister(accelerator: string): void { registered.delete(accelerator); },
  };
  const original = (): void => undefined;
  const replacement = (): void => undefined;

  assert.deepEqual(registerQuickCapture('Ctrl+Alt+S', original, registry), { ok: true, accelerator: 'Ctrl+Alt+S' });
  assert.deepEqual(registerQuickCapture('Conflict+S', replacement, registry), {
    ok: false,
    accelerator: 'Conflict+S',
    error: 'conflict',
  });
  assert.equal(registered.get('Ctrl+Alt+S'), original);
  assert.deepEqual(getQuickCaptureStatus(), { ok: false, accelerator: 'Conflict+S', error: 'conflict' });

  assert.deepEqual(registerQuickCapture('Invalid', replacement, registry), {
    ok: false,
    accelerator: 'Invalid',
    error: 'invalid',
  });
  assert.equal(registered.get('Ctrl+Alt+S'), original);
  assert.deepEqual(registerQuickCapture('', replacement, registry), { ok: true, accelerator: '' });
  assert.equal(registered.has('Ctrl+Alt+S'), false);
});
