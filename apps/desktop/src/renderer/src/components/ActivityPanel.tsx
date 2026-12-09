import React, { useEffect, useState } from 'react';
import { App as AntApp, Button, Drawer, Empty, Progress, Space, Tag, Typography } from 'antd';
import {
  CloudSyncOutlined,
  FileAddOutlined,
  LinkOutlined,
  RobotOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import type { ActivityEntry, ActivityKind, ActivitySnapshot } from '../activity-types';
import { useStore } from '../store';
import { useI18n } from '../i18n';
import { linkStatusReasonText } from './LinkStatusBadge';

const KIND_ICONS: Record<ActivityKind, React.ReactNode> = {
  enrich: <RobotOutlined />,
  fetch: <LinkOutlined />,
  links: <LinkOutlined />,
  sync: <CloudSyncOutlined />,
  import: <FileAddOutlined />,
};

function ActivityEntryRow({
  entry,
  onRetry,
  onReveal,
}: {
  entry: ActivityEntry;
  onRetry: (entry: ActivityEntry) => void;
  onReveal: (id: number) => void;
}): React.ReactElement {
  const { t } = useI18n();
  const [bookmarkTitle, setBookmarkTitle] = useState('');
  const message = entry.kind === 'fetch' && entry.code
    ? linkStatusReasonText(entry.code, t)
    : entry.message;

  useEffect(() => {
    let active = true;
    if (entry.bookmarkId == null) {
      setBookmarkTitle('');
      return () => { active = false; };
    }
    window.api.bookmarks.get(entry.bookmarkId).then((bookmark) => {
      if (active) setBookmarkTitle(bookmark?.title?.trim() || bookmark?.url || '');
    }).catch(() => {
      if (active) setBookmarkTitle('');
    });
    return () => { active = false; };
  }, [entry.bookmarkId]);

  return (
    <div className="zc-activity-entry">
      <div className="zc-activity-entry-heading">
        <span className="zc-activity-entry-kind">{KIND_ICONS[entry.kind]}{t(`activity.kind.${entry.kind}`)}</span>
        <span className="zc-activity-entry-time">{new Date(entry.at).toLocaleTimeString()}</span>
      </div>
      <Typography.Text className={entry.level === 'error' ? 'zc-activity-error' : ''}>
        {message}
      </Typography.Text>
      {entry.bookmarkId != null && (
        <Button type="link" size="small" className="zc-activity-bookmark" onClick={() => onReveal(entry.bookmarkId!)}>
          {bookmarkTitle || t('activity.bookmarkId', { id: entry.bookmarkId })}
        </Button>
      )}
      {entry.retryable && (
        <Button type="link" size="small" onClick={() => onRetry(entry)}>
          {t('activity.retry')}
        </Button>
      )}
    </div>
  );
}

export function ActivityPanelContent({
  activity,
  syncing,
  onSetPaused,
  onStartLinks,
  onSync,
  onRetry,
  onReveal,
}: {
  activity: ActivitySnapshot;
  syncing: boolean;
  onSetPaused: (paused: boolean) => void;
  onStartLinks: () => void;
  onSync: () => void;
  onRetry: (entry: ActivityEntry) => void;
  onReveal: (id: number) => void;
}): React.ReactElement {
  const { t } = useI18n();
  const { enrich, links, sync } = activity;
  const enrichmentIdle = enrich.pending === 0 && !enrich.paused;
  const completedEnrich = Math.max(0, enrich.total - enrich.pending);
  const progress = enrich.total ? Math.min(100, Math.round((completedEnrich / enrich.total) * 100)) : 0;

  return (
    <>
      <div className="zc-activity-summary">
        <section className="zc-activity-summary-row">
          <div className="zc-activity-summary-heading">
            <Space><RobotOutlined /><strong>{t('activity.enrichment')}</strong></Space>
            {!enrichmentIdle && (
              <Button type="link" size="small" onClick={() => onSetPaused(!enrich.paused)}>
                {enrich.paused ? t('activity.resume') : t('activity.pause')}
              </Button>
            )}
          </div>
          <div className="zc-activity-summary-detail">
            {enrichmentIdle
              ? t('activity.queueIdle')
              : enrich.paused
                ? t('activity.enrichPaused', { pending: enrich.pending })
                : t('activity.enrichProgress', { done: completedEnrich, total: enrich.total })}
          </div>
          {!enrichmentIdle && <Progress percent={progress} size="small" showInfo={false} />}
        </section>

        <section className="zc-activity-summary-row">
          <div className="zc-activity-summary-heading">
            <Space><LinkOutlined /><strong>{t('activity.linkChecks')}</strong></Space>
            {!links.running && <Button type="link" size="small" onClick={onStartLinks}>{t('activity.startLinks')}</Button>}
          </div>
          <div className="zc-activity-summary-detail">
            {links.running
              ? t('activity.linksProgress', { checked: links.checked, total: links.total })
              : t('activity.linkCheckIdle')}
          </div>
          {links.running && <Progress percent={links.total ? Math.round((links.checked / links.total) * 100) : 0} size="small" showInfo={false} />}
        </section>

        <section className="zc-activity-summary-row">
          <div className="zc-activity-summary-heading">
            <Space><SyncOutlined /><strong>{t('activity.cloudSync')}</strong></Space>
            <Button type="link" size="small" loading={syncing || sync.running} onClick={onSync}>
              {t('activity.syncNow')}
            </Button>
          </div>
          <div className="zc-activity-summary-detail">
            {sync.running ? t('activity.syncRunning') : sync.lastError ? (
              <Typography.Text type="danger">{t('activity.syncFailed')}: {sync.lastError}</Typography.Text>
            ) : sync.lastAt != null ? new Date(sync.lastAt).toLocaleString() : t('activity.syncNever')}
          </div>
        </section>
      </div>

      <div className="zc-activity-list-heading">
        <strong>{t('activity.recent')}</strong>
        <Tag>{activity.recent.length}</Tag>
      </div>
      {activity.recent.length ? (
        <div className="zc-activity-list">
          {activity.recent.map((entry) => (
            <ActivityEntryRow
              key={entry.id}
              entry={entry}
              onRetry={onRetry}
              onReveal={onReveal}
            />
          ))}
        </div>
      ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('activity.empty')} />}
    </>
  );
}

export default function ActivityPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.ReactElement {
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const activity = useStore((state) => state.activity);
  const setActivity = useStore((state) => state.setActivity);
  const runSync = useStore((state) => state.runSync);
  const [syncing, setSyncing] = useState(false);

  const setPaused = async (paused: boolean): Promise<void> => {
    try {
      setActivity(await window.api.activity.setEnrichPaused(paused));
    } catch (error) {
      message.error(String((error as Error)?.message ?? error));
    }
  };

  const startLinks = (): void => {
    void window.api.links.checkAll().catch((error) => {
      message.error(String((error as Error)?.message ?? error));
    });
  };

  const syncNow = async (): Promise<void> => {
    setSyncing(true);
    try {
      await runSync();
    } catch (error) {
      message.error(String((error as Error)?.message ?? error));
    } finally {
      setSyncing(false);
    }
  };

  const retryEntry = async (entry: ActivityEntry): Promise<void> => {
    const result = await window.api.activity.retry(entry.id);
    if (result.ok) message.success(t('activity.retryStarted'));
    else message.info(t('activity.retryUnavailable'));
  };

  const revealBookmark = async (id: number): Promise<void> => {
    try {
      await useStore.getState().revealBookmark(id);
      useStore.getState().setAppView('library');
      useStore.getState().requestScrollToBookmark(id);
      onClose();
    } catch (error) {
      message.error(String((error as Error)?.message ?? error));
    }
  };

  const clearActivities = async (): Promise<void> => {
    try {
      setActivity(await window.api.activity.clear());
    } catch (error) {
      message.error(String((error as Error)?.message ?? error));
    }
  };

  return (
    <Drawer
      title={t('activity.title')}
      placement="right"
      width={380}
      open={open}
      onClose={onClose}
      className="zc-activity-drawer"
      extra={<Button size="small" onClick={() => void clearActivities()}>{t('activity.clear')}</Button>}
    >
      <ActivityPanelContent
        activity={activity}
        syncing={syncing}
        onSetPaused={(paused) => void setPaused(paused)}
        onStartLinks={startLinks}
        onSync={() => void syncNow()}
        onRetry={(entry) => void retryEntry(entry)}
        onReveal={(id) => void revealBookmark(id)}
      />
    </Drawer>
  );
}
