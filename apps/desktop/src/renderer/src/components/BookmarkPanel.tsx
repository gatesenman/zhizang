import { filterChips } from '../workflow';
import { libraryEmptyState } from '../library-presentation';
import React from 'react';
import { Typography, Pagination, Tooltip, Checkbox, Skeleton, Alert, Button } from 'antd';
import {
  DeleteOutlined,
  StarFilled,
  StarOutlined,
  PushpinFilled,
  FolderOpenOutlined,
  WarningFilled,
  PlusOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import type { Bookmark } from '@zhicang/shared';
import { useStore, PAGE_SIZE } from '../store';
import { tagColor, domainOf } from '../util';
import { useI18n } from '../i18n';
import { applyClickSelection } from '../selection';
import BookmarkTable from './BookmarkTable';
import { BookmarkContextMenu, Favicon, HoverActions, TagChips, useItemActions } from './BookmarkItemParts';

interface BookmarkPanelProps {
  onAdd?: () => void;
  onOpenPreview?: () => void;
}

export default function BookmarkPanel({ onAdd, onOpenPreview }: BookmarkPanelProps = {}): React.ReactElement {
  const view = useStore((s) => s.view);
  const bookmarks = useStore((s) => s.bookmarks);
  const total = useStore((s) => s.total);
  const loading = useStore((s) => s.loading);
  const error = useStore((s) => s.error);
  const reload = useStore((s) => s.loadBookmarks);
  const selectedId = useStore((s) => s.selectedId);
  const selectedIds = useStore((s) => s.selectedIds);
  const select = useStore((s) => s.select);
  const visit = useStore((s) => s.visit);
  const setSelected = useStore((s) => s.setSelected);
  const toggleSelect = useStore((s) => s.toggleSelect);
  const selectionAnchor = React.useRef<number | null>(null);
  const query = useStore((s) => s.query);
  const setQuery = useStore((s) => s.setQuery);
  const run = useItemActions();
  const { t, lang } = useI18n();
  const categories = useStore((s) => s.categories);
  const nav = useStore((s) => s.nav);
  const isTrash = nav.type === 'trash';

  const onItemClick = (e: React.MouseEvent, b: Bookmark): void => {
    const result = applyClickSelection(
      bookmarks.map((item) => item.id),
      selectedIds,
      selectionAnchor.current,
      b.id,
      { shift: e.shiftKey, toggle: e.ctrlKey || e.metaKey },
    );
    selectionAnchor.current = result.anchor;
    setSelected(result.selected);
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      return;
    }
    onOpenPreview?.();
    select(b.id);
    void visit(b.id);
  };

  const onItemMouseDown = (e: React.MouseEvent): void => {
    if (e.shiftKey) e.preventDefault();
  };

  const onKeyboardOpen = (b: Bookmark): void => {
    onOpenPreview?.();
    void select(b.id);
    void visit(b.id);
  };

  const onDragStart = (e: React.DragEvent, b: Bookmark): void => {
    const ids = selectedIds.includes(b.id) ? selectedIds : [b.id];
    e.dataTransfer.setData('application/zhicang-ids', JSON.stringify(ids));
    e.dataTransfer.effectAllowed = 'move';
  };

  if (error) return <Alert type="error" showIcon message={lang === 'zh' ? '收藏加载失败' : 'Unable to load bookmarks'} description={error} action={<Button onClick={() => void reload()}>{lang === 'zh' ? '重试' : 'Retry'}</Button>} />;

  if (loading && bookmarks.length === 0) {
    return (
      <div style={{ padding: 4 }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="zc-card" style={{ padding: 12, marginBottom: 10 }}>
            <Skeleton active avatar paragraph={{ rows: 2 }} title={{ width: '60%' }} />
          </div>
        ))}
      </div>
    );
  }

  if (bookmarks.length === 0) {
    const empty = libraryEmptyState(nav.type, filterChips(query).length > 0, lang);
    return (
      <section className="zc-library-empty" aria-label={empty.title}>
        <div className="zc-empty-symbol" aria-hidden="true">{isTrash ? <DeleteOutlined /> : nav.type === 'favorite' ? <StarOutlined /> : <FolderOpenOutlined />}</div>
        <h2>{empty.title}</h2>
        <p>{empty.description}</p>
        {empty.action && <Button type="primary" icon={empty.action === 'add' ? <PlusOutlined /> : empty.action === 'all' ? <ArrowRightOutlined /> : undefined} onClick={() => {
          if (empty.action === 'add') onAdd?.();
          if (empty.action === 'clear') void useStore.getState().clearFilters();
          if (empty.action === 'all') void useStore.getState().searchAll();
        }}>{empty.actionLabel}</Button>}
      </section>
    );
  }

  const pager =
    total > PAGE_SIZE ? (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0' }}>
        <Pagination
          size="small"
          current={Math.floor((query.offset ?? 0) / PAGE_SIZE) + 1}
          pageSize={PAGE_SIZE}
          total={total}
          showSizeChanger={false}
          onChange={(p) => setQuery({ offset: (p - 1) * PAGE_SIZE })}
        />
      </div>
    ) : null;

  // 卡片视图
  if (view === 'card') {
    return (
      <div>
        <div className="zc-grid">
          {bookmarks.map((b) => {
            const picked = selectedIds.includes(b.id);
            return (
              <BookmarkContextMenu key={b.id} b={b} categories={categories} isTrash={isTrash} run={run}>
                <div
                  className={`zc-card zc-card-grid ${selectedId === b.id ? 'selected' : ''} ${picked ? 'picked' : ''}`}
                  data-bookmark-id={b.id}
                  aria-label={b.title || b.url}
                  draggable
                  onDragStart={(e) => onDragStart(e, b)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onKeyboardOpen(b); } }}
              onMouseDown={onItemMouseDown}
              onClick={(e) => onItemClick(e, b)}
                >
                  <div className="zc-card-cover">
                    {b.image ? (
                      <img src={b.image} alt="" onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />
                    ) : (
                      <div className="zc-card-cover-ph" style={{ background: `linear-gradient(135deg, ${tagColor(domainOf(b.url))}33, ${tagColor(domainOf(b.url))}11)` }}>
                        <Favicon b={b} size={32} />
                      </div>
                    )}
                    <Checkbox
                      aria-label={`${lang === 'zh' ? '选择收藏' : 'Select bookmark'}：${b.title || b.url}`}
                      className="zc-card-check"
                      checked={picked}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleSelect(b.id)}
                    />
                    {b.pinned && <PushpinFilled className="zc-card-pin" />}
                    {b.favorite && <StarFilled className="zc-card-star" />}
                    <HoverActions b={b} />
                  </div>
                  <div style={{ padding: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Favicon b={b} size={14} />
                      <span className="zc-domain-chip">{domainOf(b.url)}</span>
                      {b.status === 'dead' && (
                        <Tooltip title={t('bookmark.linkDead', { status: b.httpStatus ?? '' })}>
                          <WarningFilled style={{ color: '#ff4d4f', fontSize: 12 }} />
                        </Tooltip>
                      )}
                      {b.readState === 'unread' && <span className="zc-unread-dot" />}
                    </div>
                    <Typography.Text strong title={b.title || b.url} className="zc-truncate" style={{ display: 'block', marginTop: 6 }}>
                      {b.title || b.url}
                    </Typography.Text>
                    <Typography.Paragraph
                      type="secondary"
                      ellipsis={{ rows: 2 }}
                      style={{ fontSize: 12, margin: '4px 0 8px', minHeight: 32 }}
                    >
                      {b.description || ' '}
                    </Typography.Paragraph>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                      <TagChips tags={b.tags} />
                    </div>
                  </div>
                </div>
              </BookmarkContextMenu>
            );
          })}
        </div>
        {pager}
      </div>
    );
  }

  return (
    <div>
      <BookmarkTable
        bookmarks={bookmarks}
        selectedId={selectedId}
        selectedIds={selectedIds}
        isTrash={isTrash}
        onItemClick={onItemClick}
        onItemMouseDown={onItemMouseDown}
        onKeyboardOpen={onKeyboardOpen}
      />
      {pager}
    </div>
  );
}
