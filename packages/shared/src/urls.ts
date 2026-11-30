/** Shared capture/import URL rules. This is not a sync identity: stored url_hash stays byte-stable for already saved rows. */

const TRAILING_PUNCT = /[.,;:!?)\]}>"'`。，、；：！？）》】』」〉…]+$/u;

export function extractUrls(text: string): string[] {
  if (!text) return [];
  const found = text.match(/https?:\/\/[^\s"'<>()，。、；：！？）》】』」〉…]+/gi) ?? [];
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const raw of found) {
    const cleaned = raw.replace(TRAILING_PUNCT, '');
    if (!cleaned) continue;
    let key = cleaned;
    try { key = canonicalCaptureUrl(cleaned); } catch { /* Keep the raw token; create/import will reject it later. */ }
    if (seen.has(key)) continue;
    seen.add(key);
    urls.push(key === cleaned ? cleaned : key);
  }
  return urls;
}

export function canonicalCaptureUrl(value: string): string {
  const input = value.trim();
  if (!input) throw new Error('请粘贴一个网页链接');
  if (/\s/.test(input)) throw new Error('请一次输入一个完整链接。若有多个链接，请使用工具栏“批量粘贴”。');
  if (/^[a-z][a-z\d+.-]*:/i.test(input) && !/^https?:\/\//i.test(input)) throw new Error('仅支持 HTTP / HTTPS 网页链接');
  let parsed: URL;
  try { parsed = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input); } catch { throw new Error('链接格式无效，请粘贴完整网页地址'); }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) throw new Error('请输入有效的网页链接');
  if (parsed.username || parsed.password) throw new Error('链接中请勿包含用户名或密码');
  const protocol = parsed.protocol.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();
  const port = (protocol === 'http:' && parsed.port === '80') || (protocol === 'https:' && parsed.port === '443') ? '' : parsed.port;
  const path = parsed.pathname.replace(/\/+$/, '');
  return `${protocol}//${hostname}${port ? ':' + port : ''}${path}${parsed.search}${parsed.hash}`;
}
