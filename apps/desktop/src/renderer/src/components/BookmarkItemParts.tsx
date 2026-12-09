import React from 'react';
import { Tag, Tooltip, Dropdown, App as AntApp } from 'antd';
import type { MenuProps } from 'antd';
import {
  ReloadOutlined,
  DeleteOutlined,
  ExportOutlined,
  StarFilled,
  StarOutlined,
  PushpinFilled,
  PushpinOutlined,
  ReadOutlined,
  FolderOpenOutlined,
  SaveOutlined,
  WarningFilled,
  UndoOutlined,
  EyeOutlined,
  CopyOutlined,
  TagsOutlined,
  EditOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import type { Bookmark } from '@zhicang/shared';
import { useStore } from '../store';
import { tagColor, domainOf, faviconCandidates } from '../util';
import { useI18n, type Translate } from '../i18n';
import { formatKeys } from '../shortcuts';
import { promptInput } from './promptInput';

export function Favicon({ b, size = 18 }: { b: Bookmark; size?: number }): React.ReactElement {
  const style = { width: size, height: size };
  const candidates = React.useMemo(() => faviconCandidates(b.favicon, b.url), [b.favicon, b.url]);
  const candidatesKey = candidates.join('|');
  const [idx, setIdx] = React.useState(0);
  React.useEffect(() => setIdx(0), [candidatesKey]);
  if (idx >= candidates.length) {
    return (
      <span className="zc-fav zc-fav-ph" style={style}>
        {domainOf(b.url).slice(0, 1).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      className="zc-fav"
      style={style}
      src={candidates[idx]}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setIdx((i) => i + 1)}
    />
  );
}

export function contextMenuItems(
  b: Bookmark,
  categories: { id: number; name: string }[],
  isTrash: boolean,
  t: Translate,
  platform: string,
): MenuProps['items'] {
  if (isTrash) {
    return [
      { key: 'restore', icon: <UndoOutlined />, label: t('bookmark.restore') },
      { key: 'delete', icon: <DeleteOutlined />, label: t('bookmark.deleteForever'), danger: true },
    ];
  }
  const hint = (keys: string): React.ReactElement => <kbd className="zc-shortcut-kbd">{formatKeys(keys, platform)}</kbd>;
  const hasAttention = b.status === 'dead' || b.fetchState === 'failed' || !!b.finalUrl;
  return [
    { key: 'preview', icon: <EyeOutlined />, label: t('bookmark.preview'), extra: hint('Space') },
    { key: 'open', icon: <ExportOutlined />, label: t('bookmark.openInBrowser'), extra: hint('Enter') },
    { key: 'copy', icon: <CopyOutlined />, label: t('bookmark.copyLink') },
    { type: 'divider' },
    {
      key: 'star',
      icon: b.favorite ? <StarFilled style={{ color: '#faad14' }} /> : <StarOutlined />,
      label: b.favorite ? t('bookmark.unstar') : t('bookmark.star'),
      extra: hint('S'),
    },
    {
      key: 'pin',
      icon: b.pinned ? <PushpinFilled style={{ color: '#1677ff' }} /> : <PushpinOutlined />,
      label: b.pinned ? t('bookmark.unpin') : t('bookmark.pin'),
    },
    {
      key: 'read',
      icon: <ReadOutlined />,
      label: b.readState === 'read' ? t('bookmark.markUnread') : t('bookmark.markRead'),
    },
    { type: 'divider' },
    {
      key: 'move',
      icon: <FolderOpenOutlined />,
      label: t('bookmark.moveTo'),
      children: [
        { key: 'move:0', label: t('bookmark.uncategorized') },
        ...categories.map((c) => ({ key: `move:${c.id}`, label: c.name })),
      ],
    },
    { key: 'tag', icon: <TagsOutlined />, label: t('bookmark.addTag') },
    { key: 'rename', icon: <EditOutlined />, label: t('bookmark.rename'), extra: hint('F2') },
    { key: 'snapshot', icon: <SaveOutlined />, label: t('bookmark.saveSnapshot') },
    { key: 'check', icon: <WarningFilled />, label: t('bookmark.checkLink') },
    { key: 'reenrich', icon: <ReloadOutlined />, label: t('bookmark.reenrich') },
    ...(hasAttention ? [
      { type: 'divider' as const },
      { key: 'retryFetch', icon: <ReloadOutlined />, label: t('linkStatus.retry') },
      { key: 'useArchive', icon: <LinkOutlined />, label: t('linkStatus.useArchive') },
      ...(b.finalUrl ? [{ key: 'useFinalUrl', icon: <LinkOutlined />, label: t('linkStatus.useFinalUrl') }] : []),
    ] : []),
    { type: 'divider' },
    { key: 'delete', icon: <DeleteOutlined />, label: t('bookmark.moveToTrash'), danger: true, extra: hint('Delete') },
  ];
}

export function useItemActions(): (key: string, b: Bookmark, onDelete?: () => Promise<void>) => Promise<void> {
  const { message, modal } = AntApp.useApp();
  const { t } = useI18n();
  const store = useStore;
  return async (key, b, onDelete) => {
    const s = store.getState();
    if (key === 'open') await window.api.openExternal(b.url);
    else if (key === 'star') await s.toggleFavorite(b);
    else if (key === 'pin') await s.togglePin(b);
    else if (key === 'read') await s.toggleRead(b);
    else if (key === 'copy') {
      try {
        await navigator.clipboard.writeText(b.url);
        message.success(t('bookmark.linkCopied'));
      } catch {
        message.error(t('bookmark.copyFailed'));
      }
    } else if (key === 'tag') {
      promptInput(modal, {
        title: t('bookmark.addTag'),
        icon: <TagsOutlined />,
        placeholder: t('toolbar.tagNamePlaceholder'),
        okText: t('toolbar.tagAdd'),
        cancelText: t('common.cancel'),
        onSubmit: async (tag) => {
          try {
            const result = await window.api.bookmarks.addTag([b.id], tag);
            s.setUndoNotice(result.undo);
            await Promise.all([s.loadBookmarks(), s.loadTags()]);
          } catch (error) {
            message.error(String(error instanceof Error ? error.message : error));
            throw error;
          }
        },
      });
    } else if (key === 'rename') {
      promptInput(modal, {
        title: t('bookmark.renameTitle'),
        icon: <EditOutlined />,
        defaultValue: b.title,
        okText: t('common.save'),
        cancelText: t('common.cancel'),
        onSubmit: async (title) => {
          try {
            const updated = await window.api.bookmarks.update(b.id, { title });
            s.applyUpdatedBookmark(updated);
            await s.loadBookmarks();
            message.success(t('bookmark.renamed'));
          } catch (error) {
            message.error(String(error instanceof Error ? error.message : error));
            throw error;
          }
        },
      });
    }
    else if (key === 'reenrich') {
      await window.api.bookmarks.reenrich(b.id);
      message.info(t('bookmark.queuedAi'));
    } else if (key === 'retryFetch') {
      const result = await window.api.bookmarks.retryFetch([b.id]);
      await Promise.all([s.loadBookmarks(), s.refreshSidebarCounts()]);
      message.info(t('linkStatus.retryQueued', { n: result.queued }));
    } else if (key === 'useArchive') {
      const result = await window.api.bookmarks.useArchive([b.id]);
      await Promise.all([s.loadBookmarks(), s.refreshSidebarCounts()]);
      message.info(t('linkStatus.archiveResult', {
        replaced: result.replaced,
        missing: result.missing.length,
        failed: result.failed.length,
      }));
    } else if (key === 'useFinalUrl') {
      const result = await window.api.bookmarks.useFinalUrl([b.id]);
      await Promise.all([s.loadBookmarks(), s.refreshSidebarCounts()]);
      message.info(t('linkStatus.finalUrlResult', {
        replaced: result.replaced,
        failed: result.failed.length,
      }));
    } else if (key === 'snapshot') {
      message.loading({ content: t('bookmark.snapshotLoading'), key: 'snap' });
      try {
        await window.api.snapshot.save(b.id);
        message.success({ content: t('bookmark.snapshotSaved'), key: 'snap' });
      } catch {
        message.error({ content: t('bookmark.snapshotFailed'), key: 'snap' });
      }
    } else if (key === 'check') {
      const r = await window.api.links.check(b.id);
      const updated = await window.api.bookmarks.get(b.id);
      if (updated) s.applyUpdatedBookmark(updated);
      message.info(
        r && r.status === 'dead'
          ? t('bookmark.linkDead', { status: r.httpStatus ?? t('bookmark.timeout') })
          : t('bookmark.linkOk'),
      );
    } else if (key === 'restore') {
      await window.api.bookmarks.restore([b.id]);
      await s.select(null);
      await Promise.all([s.loadBookmarks(), s.refreshSidebarCounts()]);
      message.success(t('bookmark.restored'));
    } else if (key === 'delete') {
      if (s.nav.type === 'trash') {
        modal.confirm({
          title: t('bookmark.deleteForever'), content: b.title, okText: t('bookmark.deleteForever'),
          okButtonProps: { danger: true }, cancelText: t('common.cancel'),
          onOk: async () => {
            await window.api.bookmarks.purge([b.id]);
            await s.select(null);
            await Promise.all([s.loadBookmarks(), s.refreshSidebarCounts()]);
            message.success(t('bookmark.deletedForever'));
            await onDelete?.();
          },
        });
        return;
      } else {
        await s.removeBookmark(b.id);
        await onDelete?.();
      }
    } else if (key.startsWith('move:')) {
      const cid = Number(key.slice(5)) || null;
      const result = await window.api.bookmarks.move([b.id], cid);
      s.setUndoNotice(result.undo);
      await Promise.all([s.loadBookmarks(), s.loadCategories()]);
    }
  };
}

export function HoverActions({ b }: { b: Bookmark }): React.ReactElement {
  const run = useItemActions();
  const { t } = useI18n();
  const stop = (e: React.MouseEvent): void => e.stopPropagation();
  return (
    <div className="zc-card-actions" onClick={stop}>
      <Tooltip title={b.favorite ? t('bookmark.unstar') : t('bookmark.starShort')}>
        <button type="button" className="zc-act" aria-label={b.favorite ? t('bookmark.unstar') : t('bookmark.starShort')} onClick={() => void run('star', b)}>
          {b.favorite ? <StarFilled style={{ color: '#faad14' }} /> : <StarOutlined />}
        </button>
      </Tooltip>
      <Tooltip title={b.pinned ? t('bookmark.unpin') : t('bookmark.pin')}>
        <button type="button" className="zc-act" aria-label={b.pinned ? t('bookmark.unpin') : t('bookmark.pin')} onClick={() => void run('pin', b)}>
          {b.pinned ? <PushpinFilled style={{ color: '#1677ff' }} /> : <PushpinOutlined />}
        </button>
      </Tooltip>
      <Tooltip title={t('bookmark.openShort')}>
        <button type="button" className="zc-act" aria-label={t('bookmark.openShort')} onClick={() => void run('open', b)}>
          <ExportOutlined />
        </button>
      </Tooltip>
    </div>
  );
}

export function AutoCategoryBadge({ auto }: { auto: boolean }): React.ReactElement | null {
  const { t } = useI18n();
  if (!auto) return null;
  return <span className="zc-auto-badge">{t('classify.auto')}</span>;
}

export function TagChips({
  tags,
  autoTags = [],
  max = 4,
}: {
  tags: string[];
  autoTags?: string[];
  max?: number;
}): React.ReactElement {
  return (
    <>
      {tags.slice(0, max).map((tag) => (
        <Tag
          key={tag}
          title={tag}
          color={tagColor(tag)}
          className={autoTags.includes(tag) ? 'zc-auto-tag' : undefined}
          style={{ margin: 0, fontSize: 11, lineHeight: '18px', padding: '0 6px' }}
        >
          {tag}
        </Tag>
      ))}
      {tags.length > max && <span style={{ fontSize: 11, color: '#999' }}>+{tags.length - max}</span>}
    </>
  );
}

export function BookmarkContextMenu({
  b, categories, isTrash, run, onPreview, children,
}: {
  b: Bookmark;
  categories: { id: number; name: string }[];
  isTrash: boolean;
  run: (key: string, b: Bookmark) => Promise<void>;
  onPreview?: () => void;
  children: React.ReactElement;
}): React.ReactElement {
  const { t } = useI18n();
  const platform = typeof window !== 'undefined' && window.api ? window.api.platform : 'linux';
  return (
    <Dropdown
      trigger={['contextMenu']}
      menu={{
        items: contextMenuItems(b, categories, isTrash, t, platform),
        onClick: ({ key, domEvent }) => {
          domEvent.stopPropagation();
          if (key === 'preview') onPreview?.();
          else void run(key, b);
        },
      }}
    >
      {children}
    </Dropdown>
  );
}
