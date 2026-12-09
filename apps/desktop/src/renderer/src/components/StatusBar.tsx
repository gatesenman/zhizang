import React, { useEffect, useState } from 'react';
import { App as AntApp, Button, Spin, Tooltip } from 'antd';
import { WarningOutlined } from '@ant-design/icons';
import { useStore } from '../store';
import { useI18n } from '../i18n';
import ActivityPanel from './ActivityPanel';

function relativeTime(at: number, now: number, t: (key: string, vars?: Record<string, string | number>) => string): string {
  const elapsed = Math.max(0, now - at);
  if (elapsed < 60_000) return t('time.justNow');
  if (elapsed < 3_600_000) return t('time.minutesAgo', { n: Math.floor(elapsed / 60_000) });
  if (elapsed < 86_400_000) return t('time.hoursAgo', { n: Math.floor(elapsed / 3_600_000) });
  return t('time.daysAgo', { n: Math.floor(elapsed / 86_400_000) });
}

export default function StatusBar(): React.ReactElement {
  const { t, lang } = useI18n();
  const { message } = AntApp.useApp();
  const activity = useStore((state) => state.activity);
  const setActivity = useStore((state) => state.setActivity);
  const [panelOpen, setPanelOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const errorCount = activity.recent.filter((entry) => entry.level === 'error').length;
  const { enrich, links, sync } = activity;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const setPaused = async (paused: boolean): Promise<void> => {
    try {
      setActivity(await window.api.activity.setEnrichPaused(paused));
    } catch (error) {
      message.error(String((error as Error)?.message ?? error));
    }
  };

  const shortenedError = sync.lastError.length > 40 ? `${sync.lastError.slice(0, 40)}…` : sync.lastError;
  let syncLabel = t('activity.syncNever');
  if (sync.running) syncLabel = t('activity.syncRunning');
  else if (sync.lastError) syncLabel = `${t('activity.syncFailed')} · ${shortenedError}`;
  else if (sync.lastAt != null) syncLabel = t('activity.syncAt', { time: relativeTime(sync.lastAt, now, t) });

  const segment = (label: React.ReactNode, className = ''): React.ReactElement => (
    <button type="button" className={`zc-statusbar-segment ${className}`} onClick={() => setPanelOpen(true)}>
      {label}
    </button>
  );

  return (
    <>
      <footer className="zc-statusbar">
        <div className="zc-statusbar-left">
          {segment(<><i className="zc-status-dot" />{t('activity.storage')}</>)}
          <div className="zc-statusbar-group">
            {enrich.paused
              ? segment(t('activity.enrichPaused', { pending: enrich.pending }))
              : enrich.pending > 0
                ? segment(<><Spin size="small" />{t('activity.enrichProgress', {
                  done: Math.max(0, enrich.total - enrich.pending),
                  total: enrich.total,
                })}</>)
                : segment(t('activity.ready'))}
            {(enrich.paused || enrich.pending > 0) && (
              <Button
                type="link"
                size="small"
                className="zc-statusbar-action"
                onClick={() => void setPaused(!enrich.paused)}
              >
                {enrich.paused ? t('activity.resume') : t('activity.pause')}
              </Button>
            )}
          </div>
          {links.running && segment(t('activity.linksProgress', { checked: links.checked, total: links.total }))}
          <Tooltip title={sync.lastError || undefined}>
            {segment(syncLabel, sync.lastError && !sync.running ? 'is-error' : '')}
          </Tooltip>
          {errorCount > 0 && segment(
            <><WarningOutlined />{t('activity.issueCount', { n: errorCount })}</>,
            'is-warning',
          )}
        </div>
        <span className="zc-statusbar-hints">
          Ctrl K · {lang === 'zh' ? '命令面板' : 'Commands'}
          <span className="zc-statusbar-hint-secondary">
            Ctrl N · {lang === 'zh' ? '新增收藏' : 'New bookmark'}
          </span>
        </span>
      </footer>
      <ActivityPanel open={panelOpen} onClose={() => setPanelOpen(false)} />
    </>
  );
}
