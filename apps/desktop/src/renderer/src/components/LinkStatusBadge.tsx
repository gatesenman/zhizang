import React from 'react';
import { Tag, Tooltip } from 'antd';
import type { Bookmark } from '@zhicang/shared';
import { useI18n, type Translate } from '../i18n';

const REASON_KEYS: Record<string, string> = {
  offline: 'linkStatus.reasons.offline',
  dns: 'linkStatus.reasons.dns',
  timeout: 'linkStatus.reasons.timeout',
  refused: 'linkStatus.reasons.refused',
  tls: 'linkStatus.reasons.tls',
  network: 'linkStatus.reasons.network',
};

export function linkStatusReasonText(code: string | null | undefined, t: Translate): string {
  if (!code) return t('linkStatus.reasons.unknown');
  const httpStatus = /^http_(\d{3})$/.exec(code);
  if (httpStatus) return t('linkStatus.reasons.http', { status: httpStatus[1] });
  const key = REASON_KEYS[code];
  return key ? t(key) : t('linkStatus.reasons.unknown');
}

export function linkStatusDetail(bookmark: Bookmark, t: Translate): string | null {
  if (bookmark.status === 'dead') {
    return bookmark.httpStatus != null
      ? t('linkStatus.reasons.http', { status: bookmark.httpStatus })
      : linkStatusReasonText(bookmark.fetchError, t);
  }
  if (bookmark.fetchState === 'failed') {
    const retryState = bookmark.fetchError === 'offline'
      ? t('linkStatus.waitingNetwork')
      : bookmark.nextFetchAt != null
        ? t('linkStatus.retryIn', { n: Math.max(1, Math.ceil((bookmark.nextFetchAt - Date.now()) / 60_000)) })
        : t('linkStatus.retryStopped');
    return `${linkStatusReasonText(bookmark.fetchError, t)} · ${retryState}`;
  }
  return bookmark.finalUrl ?? null;
}

function badgeStyle(): React.CSSProperties {
  return { margin: 0, fontSize: 10, lineHeight: '16px', height: 18, padding: '0 4px', whiteSpace: 'nowrap' };
}

export function LinkStatusBadge({ bookmark }: { bookmark: Bookmark }): React.ReactElement | null {
  const { t } = useI18n();
  const detail = linkStatusDetail(bookmark, t);
  if (bookmark.status === 'dead') {
    return (
      <Tooltip title={detail}>
        <Tag color="red" style={badgeStyle()}>{t('linkStatus.dead')}</Tag>
      </Tooltip>
    );
  }
  if (bookmark.fetchState === 'failed') {
    return (
      <Tooltip title={detail}>
        <Tag color="orange" style={badgeStyle()}>{t('linkStatus.failed')}</Tag>
      </Tooltip>
    );
  }
  if (bookmark.finalUrl) {
    return (
      <Tooltip title={detail}>
        <Tag color="blue" style={badgeStyle()}>{t('linkStatus.redirected')}</Tag>
      </Tooltip>
    );
  }
  return null;
}
