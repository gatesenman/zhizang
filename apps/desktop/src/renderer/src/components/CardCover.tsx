import React from 'react';
import type { Bookmark } from '@zhicang/shared';
import { coverFit, type CoverFit } from '../cover';
import { domainOf, tagColor } from '../util';
import { Favicon } from './BookmarkItemParts';

const fitCache = new Map<string, CoverFit>();

function CardCoverVisual({ b, image }: { b: Bookmark; image: string }): React.ReactElement {
  const [fit, setFit] = React.useState<CoverFit | null>(() => image ? fitCache.get(image) ?? null : null);
  const [failed, setFailed] = React.useState(false);
  const domain = domainOf(b.url);
  const letter = domain.replace(/^www\./i, '').slice(0, 1).toUpperCase();
  const tint = tagColor(domain);

  const handleLoad = (event: React.SyntheticEvent<HTMLImageElement>): void => {
    const nextFit = coverFit(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight);
    fitCache.set(image, nextFit);
    setFit(nextFit);
  };

  const handleError = (): void => {
    fitCache.set(image, 'placeholder');
    setFit('placeholder');
    setFailed(true);
  };

  return (
    <div className={`zc-cover-visual ${fit === 'cover' || fit === 'contain' ? 'has-image' : ''}`}>
      <div
        className="zc-cover-ph"
        style={{ background: `linear-gradient(135deg, ${tint}33, ${tint}0d), var(--zc-canvas)` }}
      >
        {letter && <span className="zc-cover-ph-letter" aria-hidden="true" style={{ color: tint }}>{letter}</span>}
        <div className="zc-cover-ph-content">
          <Favicon b={b} size={28} />
          <span className="zc-cover-ph-domain" title={domain}>{domain}</span>
        </div>
      </div>
      {image && !failed && fit !== 'placeholder' && (
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          className={`zc-cover-img ${fit === null ? 'loading' : fit === 'cover' ? 'fit-cover' : 'fit-contain'}`}
          onLoad={handleLoad}
          onError={handleError}
        />
      )}
    </div>
  );
}

const CardCover = React.memo(function CardCover({ b }: { b: Bookmark }): React.ReactElement {
  const image = b.image || '';
  return <CardCoverVisual key={image} b={b} image={image} />;
});

export default CardCover;
