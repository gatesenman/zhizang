export const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3600_000, 12 * 3600_000] as const;
export const MAX_FETCH_ATTEMPTS = RETRY_DELAYS_MS.length + 1;

export interface FetchErrorClassification {
  code: string;
  retriable: boolean;
}

function errorText(err: unknown, seen = new Set<unknown>()): string {
  if (err == null || seen.has(err)) return '';
  if (typeof err === 'string') return err;
  seen.add(err);
  if (typeof err !== 'object') return String(err);
  const value = err as { name?: unknown; message?: unknown; code?: unknown; cause?: unknown };
  return [value.name, value.message, value.code, errorText(value.cause, seen)]
    .filter((part) => part != null)
    .join(' ');
}

export function classifyFetchError(err: unknown, online: boolean): FetchErrorClassification {
  if (!online) return { code: 'offline', retriable: true };
  const text = errorText(err);
  if (/\b(?:ENOTFOUND|EAI_AGAIN|ERR_NAME_NOT_RESOLVED)\b/i.test(text)) {
    return { code: 'dns', retriable: true };
  }
  if (/\b(?:AbortError|ABORT_ERR|ETIMEDOUT|ERR_TIMED_OUT|ERR_CONNECTION_TIMED_OUT)\b/i.test(text)) {
    return { code: 'timeout', retriable: true };
  }
  if (/\b(?:ECONNREFUSED|ERR_CONNECTION_REFUSED)\b/i.test(text)) {
    return { code: 'refused', retriable: true };
  }
  if (/\b(?:ERR_CERT_[A-Z0-9_]+|CERT_[A-Z0-9_]+|TLS|SSL|UNABLE_TO_VERIFY_LEAF_SIGNATURE|DEPTH_ZERO_SELF_SIGNED_CERT)\b/i.test(text)) {
    return { code: 'tls', retriable: false };
  }
  return { code: 'network', retriable: true };
}

export function httpFetchError(status: number): FetchErrorClassification {
  return {
    code: `http_${status}`,
    retriable: status === 408 || status === 425 || status === 429 || (status >= 500 && status <= 599),
  };
}

export function nextRetryAt(attempts: number, now: number): number | null {
  if (attempts >= MAX_FETCH_ATTEMPTS) return null;
  const index = Math.max(0, Math.floor(attempts) - 1);
  return now + RETRY_DELAYS_MS[index];
}

function normalizedRedirectPart(url: URL): { host: string; path: string; search: string } {
  const host = url.hostname.toLowerCase().replace(/^www\./, '') + (url.port ? `:${url.port}` : '');
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  return { host, path, search: url.search };
}

export function isMeaningfulRedirect(url: string, finalUrl: string): boolean {
  if (!finalUrl) return false;
  try {
    const original = normalizedRedirectPart(new URL(url));
    const final = normalizedRedirectPart(new URL(finalUrl));
    return original.host !== final.host || original.path !== final.path || original.search !== final.search;
  } catch {
    return url !== finalUrl;
  }
}
