import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Input, App as AntApp } from 'antd';
import {
  SearchOutlined,
  PlusOutlined,
  AppstoreOutlined,
  StarOutlined,
  ReadOutlined,
  DeleteOutlined,
  UnorderedListOutlined,
  BulbOutlined,
  SettingOutlined,
  SyncOutlined,
  BarChartOutlined,
  BookOutlined,
} from '@ant-design/icons';
import { useStore } from '../store';
import { cleanIpcError, domainOf } from '../util';
import { useI18n } from '../i18n';

interface Cmd {
  key: string;
  icon: React.ReactNode;
  label: string;
  hint?: string;
  run: () => unknown;
}

export default function CommandPalette({
  open,
  onClose,
  onAdd,
  onSettings,
  onStats,
  onOpenPreview,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: () => void;
  onSettings: () => void;
  onStats: () => void;
  onOpenPreview: () => void;
}): React.ReactElement {
  const { t, lang } = useI18n();
  const { message } = AntApp.useApp();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<React.ComponentRef<typeof Input>>(null);
  const setNav = useStore((s) => s.setNav);
  const setView = useStore((s) => s.setView);
  const toggleDark = useStore((s) => s.toggleDark);
  const runSync = useStore((s) => s.runSync);
  const setQuery = useStore((s) => s.setQuery);
  const bookmarks = useStore((s) => s.bookmarks);
  const select = useStore((s) => s.select);
  const visit = useStore((s) => s.visit);

  const actions: Cmd[] = useMemo(
    () => [
      { key: 'add', icon: <PlusOutlined />, label: t('cmd.add'), hint: 'Ctrl+N', run: onAdd },
      { key: 'all', icon: <AppstoreOutlined />, label: t('cmd.goAll'), run: () => setNav({ type: 'all' }) },
      { key: 'fav', icon: <StarOutlined />, label: t('cmd.goFav'), run: () => setNav({ type: 'favorite' }) },
      { key: 'unread', icon: <ReadOutlined />, label: t('cmd.goUnread'), run: () => setNav({ type: 'unread' }) },
      { key: 'trash', icon: <DeleteOutlined />, label: t('cmd.goTrash'), run: () => setNav({ type: 'trash' }) },
      { key: 'card', icon: <AppstoreOutlined />, label: t('cmd.toCard'), run: () => setView('card') },
      { key: 'list', icon: <UnorderedListOutlined />, label: t('cmd.toList'), run: () => setView('list') },
      { key: 'dark', icon: <BulbOutlined />, label: t('cmd.toggleTheme'), run: toggleDark },
      { key: 'sync', icon: <SyncOutlined />, label: t('cmd.syncNow'), run: runSync },
      { key: 'stats', icon: <BarChartOutlined />, label: t('cmd.openStats'), run: onStats },
      { key: 'settings', icon: <SettingOutlined />, label: t('cmd.openSettings'), run: onSettings },
    ],
    [onAdd, onSettings, onStats, setNav, setView, toggleDark, runSync, t],
  );

  const isSearch = q.trim().length > 0;
  const lower = q.trim().toLowerCase();
  const filteredActions = isSearch
    ? actions.filter((a) => a.label.toLowerCase().includes(lower))
    : actions;
  const matchedBookmarks = isSearch
    ? bookmarks
        .filter(
          (b) =>
            (b.title || '').toLowerCase().includes(lower) ||
            b.url.toLowerCase().includes(lower) ||
            b.tags.some((tag) => tag.toLowerCase().includes(lower)),
        )
        .slice(0, 6)
    : [];

  type Row = { type: 'action'; cmd: Cmd } | { type: 'bm'; id: number; title: string; url: string };
  const rows: Row[] = [
    ...filteredActions.map((cmd) => ({ type: 'action' as const, cmd })),
    ...matchedBookmarks.map((b) => ({ type: 'bm' as const, id: b.id, title: b.title || b.url, url: b.url })),
  ];

  useEffect(() => {
    document.getElementById(`zc-cmd-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const exec = async (row: Row): Promise<void> => {
    try {
      if (row.type === 'action') {
        onClose();
        await row.cmd.run();
      } else {
        await select(row.id);
        onOpenPreview();
        onClose();
        if (useStore.getState().nav.type !== 'trash') await visit(row.id);
      }
    } catch (error) {
      message.error(cleanIpcError(error));
    }
  };

  const onSearchEnter = (): void => {
    // 没有匹配项时，把输入作为全局搜索关键词
    if (rows.length === 0) {
      void setQuery({ keyword: q }).catch((error) => message.error(cleanIpcError(error)));
      onClose();
      return;
    }
    const row = rows[active] ?? rows[0];
    if (row) void exec(row);
  };

  return (
    <Modal
      open={open}
      title={<span className="zc-visually-hidden">{lang === 'zh' ? '命令面板' : 'Command palette'}</span>}
      onCancel={onClose}
      afterOpenChange={(visible) => { if (visible) inputRef.current?.focus(); }}
      footer={null}
      closable={false}
      className="zc-cmd"
      width={560}
      styles={{ body: { padding: 0 } }}
      destroyOnClose
    >
      <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
        <Input
          ref={inputRef}
          role="combobox"
          aria-label={lang === 'zh' ? '搜索命令与收藏' : 'Search commands and bookmarks'}
          aria-expanded={true}
          aria-controls="zc-command-options"
          aria-activedescendant={rows[active] ? `zc-cmd-option-${active}` : undefined}
          className="zc-cmd-input"
          variant="borderless"
          prefix={<SearchOutlined style={{ color: '#999' }} />}
          placeholder={t('cmd.placeholder')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, Math.max(rows.length - 1, 0)));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              onSearchEnter();
            }
          }}
        />
      </div>
      <div id="zc-command-options" role="listbox" aria-label={lang === 'zh' ? '命令与收藏' : 'Commands and bookmarks'} style={{ maxHeight: 380, overflowY: 'auto', padding: '6px 0' }}>
        {rows.length === 0 && (
          <div style={{ padding: 16, color: '#999' }}>{t('cmd.searchFor', { q })}</div>
        )}
        {rows.map((row, i) => (
          <div
            key={row.type === 'action' ? `a-${row.cmd.key}` : `b-${row.id}`}
            className={`zc-cmd-item ${i === active ? 'active' : ''}`}
            onMouseEnter={() => setActive(i)}
            id={`zc-cmd-option-${i}`}
            role="option"
            aria-selected={i === active}
            onClick={() => void exec(row)}
          >
            {row.type === 'action' ? (
              <>
                <span style={{ color: '#4f46e5' }}>{row.cmd.icon}</span>
                <span style={{ flex: 1 }}>{row.cmd.label}</span>
                {row.cmd.hint && <kbd style={{ fontSize: 11, color: '#999' }}>{row.cmd.hint}</kbd>}
              </>
            ) : (
              <>
                <BookOutlined style={{ color: '#52c41a' }} />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {row.title}
                </span>
                <span style={{ fontSize: 11, color: '#999' }}>{domainOf(row.url)}</span>
              </>
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
}
