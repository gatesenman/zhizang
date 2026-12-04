/** Parse an HTTP Authorization header into a bearer token, or null. */
export function extractTokenFromHeader(header: string | string[] | undefined): string | null {
  if (!header || Array.isArray(header)) return null;
  const m = header.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}
