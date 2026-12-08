export type CoverFit = 'cover' | 'contain' | 'placeholder';

export function coverFit(width: number, height: number): CoverFit {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return 'placeholder';
  if (Math.max(width, height) < 160) return 'contain';
  const ratio = width / height;
  return ratio >= 1.5 && ratio <= 2.4 ? 'cover' : 'contain';
}
