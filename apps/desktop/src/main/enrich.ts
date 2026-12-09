import * as cheerio from 'cheerio/slim';
import { net } from 'electron';
import type { AiEnrichResult, Bookmark, LlmConfig } from '@zhicang/shared';
import { validateLlmConfig } from './service-url';
import { netFetch } from './net-fetch';

export interface SiteMeta {
  title: string;
  description: string;
  favicon: string;
  image: string;
  excerpt: string;
  finalUrl: string;
  status: number;
}

export class HttpStatusError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
    this.name = 'HttpStatusError';
  }
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

// 抓取页面只为解析元信息/正文：限制读取量，避免超大页面或误指向的大文件把主进程内存撑爆。
const MAX_PAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_BYTES = 1_500_000;

async function requestFollowingRedirects(
  initialUrl: string,
  init: RequestInit,
  maxBodyBytes = MAX_PAGE_BYTES,
): Promise<{ response: Response; finalUrl: string }> {
  return new Promise((resolve, reject) => {
    const request = net.request({ url: initialUrl, method: init.method ?? 'GET' });
    const signal = init.signal;
    const headers = new Headers(init.headers);
    let finalUrl = initialUrl;
    let redirects = 0;
    let settled = false;
    const cleanup = (): void => signal?.removeEventListener('abort', onAbort);
    const fail = (error: unknown): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const onAbort = (): void => {
      const reason = signal?.reason ?? new DOMException('The operation was aborted', 'AbortError');
      fail(reason);
      request.abort();
    };
    const finish = (status: number, statusText: string, responseHeaders: Headers, body: Buffer | null): void => {
      if (settled) return;
      try {
        const response = new Response(body, { status, statusText, headers: responseHeaders });
        settled = true;
        cleanup();
        resolve({ response, finalUrl });
      } catch (error) {
        fail(error);
      }
    };

    if (signal?.aborted) {
      fail(signal.reason ?? new DOMException('The operation was aborted', 'AbortError'));
      request.abort();
      return;
    }
    signal?.addEventListener('abort', onAbort, { once: true });
    headers.forEach((value, name) => request.setHeader(name, value));
    request.on('redirect', (_statusCode, _method, redirectUrl) => {
      try {
        if (++redirects > 10) {
          fail(new Error(`Too many redirects while fetching ${initialUrl}`));
          request.abort();
          return;
        }
        finalUrl = new URL(redirectUrl, finalUrl).toString();
        request.followRedirect();
      } catch (error) {
        fail(error);
        request.abort();
      }
    });
    request.on('response', (incoming) => {
      const status = incoming.statusCode ?? 200;
      const bodyless = status === 204 || status === 205 || status === 304;
      incoming.on('error', fail);
      incoming.on('aborted', () => fail(new Error('Response aborted')));
      if (bodyless || maxBodyBytes <= 0 || status < 200 || status >= 300) {
        finish(status, incoming.statusMessage, new Headers(), null);
        if (!bodyless) request.abort();
        return;
      }
      const chunks: Buffer[] = [];
      let bodyBytes = 0;
      incoming.on('data', (chunk: Buffer) => {
        if (settled) return;
        const remaining = maxBodyBytes - bodyBytes;
        if (chunk.byteLength >= remaining) {
          chunks.push(chunk.subarray(0, remaining));
          bodyBytes += remaining;
          finish(status, incoming.statusMessage, new Headers(), Buffer.concat(chunks, bodyBytes));
          request.abort();
          return;
        }
        chunks.push(chunk);
        bodyBytes += chunk.byteLength;
      });
      incoming.once('end', () => finish(status, incoming.statusMessage, new Headers(), Buffer.concat(chunks, bodyBytes)));
    });
    request.on('error', fail);
    request.end();
  });
}

export async function readTextCapped(res: Response, maxBytes = MAX_PAGE_BYTES): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return (await res.text()).slice(0, maxBytes);
  const decoder = new TextDecoder();
  let out = '';
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const room = maxBytes - received;
    if (value.byteLength >= room) {
      out += decoder.decode(value.subarray(0, room), { stream: true });
      await reader.cancel().catch(() => undefined);
      break;
    }
    received += value.byteLength;
    out += decoder.decode(value, { stream: true });
  }
  return out + decoder.decode();
}

export async function fetchSiteMeta(rawUrl: string): Promise<SiteMeta> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const { response: res, finalUrl } = await requestFollowingRedirects(rawUrl, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
      signal: controller.signal,
    }, MAX_PAGE_BYTES);
    if (!res.ok) throw new HttpStatusError(res.status);
    const html = await readTextCapped(res);
    const $ = cheerio.load(html);
    const origin = new URL(finalUrl).origin;

    const title =
      $('meta[property="og:title"]').attr('content') ||
      $('title').first().text() ||
      '';
    const description =
      $('meta[name="description"]').attr('content') ||
      $('meta[property="og:description"]').attr('content') ||
      '';
    const image = absolutize($('meta[property="og:image"]').attr('content') || '', origin);
    let favicon =
      $('link[rel="icon"]').attr('href') ||
      $('link[rel="shortcut icon"]').attr('href') ||
      '/favicon.ico';
    favicon = absolutize(favicon, origin);

    $('script, style, noscript, svg, nav, footer, header').remove();
    const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
    const excerpt = bodyText.slice(0, 1500);

    return {
      title: title.trim().slice(0, 300),
      description: description.trim().slice(0, 600),
      favicon,
      image,
      excerpt,
      finalUrl,
      status: res.status,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkLink(url: string): Promise<{
  status: number | null;
  finalUrl: string | null;
  error?: unknown;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    let { response: res, finalUrl } = await requestFollowingRedirects(url, {
      method: 'HEAD',
      headers: { 'User-Agent': UA },
      signal: controller.signal,
    }, 0);
    // 部分站点不支持 HEAD，回退 GET
    if (res.status === 405 || res.status === 501) {
      ({ response: res, finalUrl } = await requestFollowingRedirects(finalUrl, {
        method: 'GET',
        headers: { 'User-Agent': UA },
        signal: controller.signal,
      }, 0));
      // 只要状态码：立即放弃响应体，不把整页下载完。
      void res.body?.cancel().catch(() => undefined);
    }
    return { status: res.status, finalUrl };
  } catch (error) {
    return { status: null, finalUrl: null, error };
  } finally {
    clearTimeout(timeout);
  }
}

export async function findArchiveSnapshot(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const endpoint = new URL('https://archive.org/wayback/available');
    endpoint.searchParams.set('url', url);
    const res = await netFetch(endpoint.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': UA },
      signal: controller.signal,
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const data = await res.json() as {
      archived_snapshots?: { closest?: { available?: boolean; url?: string } };
    };
    const snapshotUrl = data.archived_snapshots?.closest;
    if (!snapshotUrl?.available || !snapshotUrl.url) return null;
    const parsed = new URL(snapshotUrl.url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    parsed.protocol = 'https:';
    return parsed.toString();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// 提取正文为可读 HTML（离线快照 / 阅读模式）
export async function fetchReadable(rawUrl: string): Promise<{ title: string; html: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await netFetch(rawUrl, { headers: { 'User-Agent': UA }, signal: controller.signal, redirect: 'follow' });
    const raw = await readTextCapped(res);
    const $ = cheerio.load(raw);
    const title = $('meta[property="og:title"]').attr('content') || $('title').first().text() || rawUrl;
    $('script, style, noscript, iframe, svg, nav, footer, header, form, button, input').remove();
    // 选最可能的正文容器
    const candidates = ['article', 'main', '[role=main]', '#content', '.content', '.article', '.post', 'body'];
    let node: any = $('body');
    for (const sel of candidates) {
      const el = $(sel).first();
      if (el.length && el.text().trim().length > 200) {
        node = el;
        break;
      }
    }
    const origin = new URL(rawUrl).origin;
    node.find('img').each((_: number, el: any) => {
      const src = $(el).attr('src');
      if (src) $(el).attr('src', absolutize(src, origin));
    });
    node.find('a').each((_: number, el: any) => {
      const href = $(el).attr('href');
      if (href) $(el).attr('href', absolutize(href, origin));
    });
    const inner = node.html() ?? '';
    return { title: title.trim(), html: inner };
  } finally {
    clearTimeout(timeout);
  }
}

function absolutize(u: string, origin: string): string {
  if (!u) return '';
  try {
    return new URL(u, origin).href;
  } catch {
    return '';
  }
}

// 完整静态化存档：抓取正文 HTML，并把图片下载内联为 data URI，断网也可读。
// 给定 readableHtml 时复用，避免重复抓取（如插件已带正文）。
export async function fetchArchive(
  rawUrl: string,
  readableHtml?: string,
): Promise<{ title: string; html: string; images: number }> {
  let title = rawUrl;
  let html = readableHtml ?? '';
  if (!html) {
    const r = await fetchReadable(rawUrl);
    title = r.title;
    html = r.html;
  }
  const $ = cheerio.load(`<div id="zc-archive-root">${html}</div>`, null, false);
  const imgEls = $('#zc-archive-root img').toArray();
  let inlined = 0;
  // 最多内联 40 张图，单张上限 1.5MB，整体控制体积
  const limit = imgEls.slice(0, 40);
  await Promise.all(
    limit.map(async (el) => {
      const src = $(el).attr('src');
      if (!src || src.startsWith('data:')) return;
      try {
        const dataUri = await imageToDataUri(src);
        if (dataUri) {
          $(el).attr('src', dataUri);
          $(el).removeAttr('srcset');
          inlined++;
        }
      } catch {
        /* 跳过失败的图片 */
      }
    }),
  );
  return { title, html: $('#zc-archive-root').html() ?? html, images: inlined };
}

async function imageToDataUri(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await netFetch(url, { headers: { 'User-Agent': UA }, signal: controller.signal });
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || 'image/png';
    if (!type.startsWith('image/')) return null;
    // 声明了长度且超限的图片直接跳过，不先整张下载再丢弃。
    if (Number(res.headers.get('content-length') ?? 0) > MAX_IMAGE_BYTES) {
      void res.body?.cancel().catch(() => undefined);
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_IMAGE_BYTES) return null;
    return `data:${type};base64,${buf.toString('base64')}`;
  } finally {
    clearTimeout(timeout);
  }
}

// 通用大模型对话（供右侧 AI 面板做自然语言检索/问答）
export async function aiChat(
  cfg: LlmConfig,
  messages: { role: string; content: string }[],
  transport: typeof fetch = netFetch,
): Promise<string> {
  validateLlmConfig(cfg);
  const res = await transport(`${cfg.baseUrl.trim().replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      temperature: cfg.temperature ?? 0.3,
      messages,
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`大模型调用失败 ${res.status}: ${t.slice(0, 200)}`);
  }
  const data: any = await res.json();
  const answer = data?.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('大模型返回空内容，请检查模型和服务配置');
  return answer;
}

export async function aiEnrich(
  bookmark: Bookmark,
  meta: SiteMeta,
  cfg: LlmConfig,
  categories: string[],
): Promise<AiEnrichResult> {
  const sys =
    '你是一个中文收藏夹智能助理。根据网页信息，输出 JSON：{"description":"一句话中文摘要(50字内)","tags":["中文标签"],"suggestedCategory":"分类"}。' +
    'tags 最多 5 个，必须是中文短词。suggestedCategory 必须从给定分类列表里选一个最贴切的，没有合适的就用"未分类"。只输出 JSON，不要解释。';
  const user = `网页标题：${meta.title || bookmark.title}
网址：${bookmark.url}
原始描述：${meta.description}
正文节选：${meta.excerpt.slice(0, 1200)}
可选分类：${categories.join('、')}`;

  validateLlmConfig(cfg);
  const res = await netFetch(`${cfg.baseUrl.trim().replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      temperature: cfg.temperature ?? 0.3,
      messages: [
        { role: 'system', content: sys },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_object' },
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`大模型调用失败 ${res.status}: ${t.slice(0, 200)}`);
  }
  const data: any = await res.json();
  const content = data?.choices?.[0]?.message?.content ?? '{}';
  const parsed = safeParse(content);
  if (!parsed || typeof parsed.description !== 'string' || !Array.isArray(parsed.tags)) throw new Error('大模型返回格式无效，请重试');
  return {
    description: String(parsed.description ?? meta.description ?? '').slice(0, 200),
    tags: Array.isArray(parsed.tags) ? parsed.tags.map((t: any) => String(t)).slice(0, 5) : [],
    suggestedCategory: String(parsed.suggestedCategory ?? '未分类'),
  };
}

function safeParse(s: string): any {
  try {
    return JSON.parse(s);
  } catch {
    const m = s.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {
        /* ignore */
      }
    }
    throw new Error('大模型返回了无效 JSON');
  }
}

// 并发受限的简单队列
export class TaskQueue {
  private running = 0;
  private queue: (() => Promise<void>)[] = [];
  private isPaused = false;
  constructor(private concurrency: number) {}

  setConcurrency(n: number): void {
    this.concurrency = Math.max(1, n);
    this.drain();
  }

  pause(): void {
    this.isPaused = true;
  }

  resume(): void {
    this.isPaused = false;
    this.drain();
  }

  get paused(): boolean {
    return this.isPaused;
  }

  push(task: () => Promise<void>): void {
    this.queue.push(task);
    this.drain();
  }

  get pending(): number {
    return this.queue.length + this.running;
  }

  private drain(): void {
    if (this.isPaused) return;
    while (this.running < this.concurrency && this.queue.length > 0) {
      const task = this.queue.shift()!;
      this.running++;
      task()
        .catch(() => undefined)
        .finally(() => {
          this.running--;
          this.drain();
        });
    }
  }
}
