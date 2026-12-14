import React, { useEffect, useState } from 'react';
import { Alert, Button, Modal, Row, Col, Statistic, Card, List, Typography, Empty, Spin, App as AntApp } from 'antd';
import type { StatsOverview } from '@zhicang/shared';
import { cleanIpcError, domainOf } from '../util';
import { useI18n } from '../i18n';

// 简易热力图：最近 ~17 周
function Heatmap({ data }: { data: { date: string; count: number }[] }): React.ReactElement {
  const { t } = useI18n();
  const map = new Map(data.map((d) => [d.date, d.count]));
  const days: { date: string; count: number }[] = [];
  const today = new Date();
  for (let i = 118; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({ date: key, count: map.get(key) ?? 0 });
  }
  const max = Math.max(1, ...days.map((d) => d.count));
  const color = (c: number): string => {
    if (c === 0) return 'rgba(0,0,0,0.06)';
    const level = Math.ceil((c / max) * 4);
    return ['#d6e4ff', '#85a5ff', '#597ef7', '#2f54eb', '#1d39c4'][Math.min(level, 4) - 1] ?? '#1d39c4';
  };
  return (
    <div style={{ display: 'grid', gridTemplateRows: 'repeat(7, 11px)', gridAutoFlow: 'column', gap: 3 }}>
      {days.map((d) => (
        <div
          key={d.date}
          title={t('stats.visitsOnDate', { date: d.date, count: d.count })}
          style={{ width: 11, height: 11, borderRadius: 2, background: color(d.count) }}
        />
      ))}
    </div>
  );
}

export default function StatsModal({ open, onClose, onOpenBookmark }: {
  open: boolean;
  onClose: () => void;
  onOpenBookmark: (id: number) => Promise<void>;
}): React.ReactElement {
  const { t, lang } = useI18n();
  const { message } = AntApp.useApp();
  const [data, setData] = useState<StatsOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    void window.api.stats.overview()
      .then((d: StatsOverview) => { if (!cancelled) setData(d); })
      .catch((err: unknown) => { if (!cancelled) setError(cleanIpcError(err)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, attempt]);

  return (
    <Modal title={t('stats.title')} open={open} onCancel={onClose} footer={null} width={760}>
      {error ? (
        <Alert type="error" showIcon message={lang === 'zh' ? '统计加载失败' : 'Unable to load statistics'} description={error} action={<Button onClick={() => setAttempt((n) => n + 1)}>{t('preview.retry')}</Button>} />
      ) : loading || !data ? (
        <div role="status" aria-label={t('stats.title')} style={{ textAlign: 'center', padding: 40 }}>
          <Spin />
        </div>
      ) : (
        <>
          <Row gutter={16}>
            <Col span={6}><Statistic title={t('stats.total')} value={data.total} /></Col>
            <Col span={6}><Statistic title={t('stats.activeDead')} value={`${data.active} / ${data.dead}`} /></Col>
            <Col span={6}><Statistic title={t('stats.unread')} value={data.unread} /></Col>
            <Col span={6}><Statistic title={t('stats.favorite')} value={data.favorite} /></Col>
          </Row>
          <Card size="small" title={t('stats.heatmapTitle')} style={{ marginTop: 16 }}>
            {data.heatmap.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('stats.noVisits')} /> : <Heatmap data={data.heatmap} />}
          </Card>
          <Row gutter={16} style={{ marginTop: 16 }}>
            <Col span={12}>
              <Card size="small" title={t('stats.topDomains')}>
                {data.topDomains.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('stats.noData')} />
                ) : (
                  <List
                    size="small"
                    dataSource={data.topDomains}
                    renderItem={(d) => (
                      <List.Item>
                        <Typography.Text className="zc-truncate" style={{ maxWidth: 220 }}>
                          {d.domain}
                        </Typography.Text>
                        <Typography.Text type="secondary">{d.count}</Typography.Text>
                      </List.Item>
                    )}
                  />
                )}
              </Card>
            </Col>
            <Col span={12}>
              <Card size="small" title={t('stats.topVisited')}>
                {data.topVisited.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('stats.noData')} />
                ) : (
                  <List
                    size="small"
                    dataSource={data.topVisited}
                    renderItem={(b) => (
                      <List.Item>
                        <button type="button" className="zc-bookmark-title zc-truncate" title={b.title || domainOf(b.url)} onClick={() => {
                          void onOpenBookmark(b.id).then(onClose).catch((err) => message.error(cleanIpcError(err)));
                        }}>
                          {b.title || domainOf(b.url)}
                        </button>
                        <Typography.Text type="secondary">{t('stats.visitsN', { n: b.visitCount })}</Typography.Text>
                      </List.Item>
                    )}
                  />
                )}
              </Card>
            </Col>
          </Row>
        </>
      )}
    </Modal>
  );
}
