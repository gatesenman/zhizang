// 分词：拉丁词（>=2）+ CJK 字符 unigram & bigram（仅相邻 CJK 才组 bigram）
export function tokenize(text: string): string[] {
  const lower = (text || '').toLowerCase();
  const tokens: string[] = [];
  const latin = lower.match(/[a-z0-9]{2,}/g);
  if (latin) tokens.push(...latin);
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    if (!/[\u4e00-\u9fff]/.test(ch)) continue;
    tokens.push(ch);
    const next = lower[i + 1];
    if (next && /[\u4e00-\u9fff]/.test(next)) tokens.push(ch + next);
  }
  return tokens;
}

export function cosineDense(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}
