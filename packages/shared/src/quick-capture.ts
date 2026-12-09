const URL_CANDIDATE = /(?:https?:\/\/|www\.)[^\s<>"'`]+/giu;
const TRAILING_PUNCTUATION = /[)\].,;:!?'"。，）】]+$/u;

export function extractUrl(text: string): string | null {
  for (const match of text.matchAll(URL_CANDIDATE)) {
    let candidate = match[0].replace(TRAILING_PUNCTUATION, '');
    if (candidate.toLowerCase().startsWith('www.')) candidate = `https://${candidate}`;
    try {
      const parsed = new URL(candidate);
      if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname) return candidate;
    } catch {
      continue;
    }
  }
  return null;
}
