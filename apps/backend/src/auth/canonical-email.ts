/** Normalize an email so register and login share one lookup key. */
export function canonicalEmail(email: string): string {
  return email.trim().toLowerCase();
}
