import { filterChips } from '../workflow';
import { libraryEmptyState } from '../library-presentation';
import React from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Typography, Tooltip, Checkbox, Skeleton, Alert, Button } from 'antd';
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
import type { Bookmark, Category } from '@zhicang/shared';
import { CHUNK, useStore } from '../store';
import { domainOf } from '../util';
import { useI18n } from '../i18n';
import { applyClickSelection } from '../selection';
import { useStableCallback } from '../useStableCallback';
import { gridColumns, gridRowCount, indexToRow, rowSlice } from '../virtual-list';
import BookmarkTable from './BookmarkTable';
import CardCover from './CardCover';
import { AutoCategoryBadge, BookmarkContextMenu, Favicon, HoverActions, TagChips, useItemActions } from './BookmarkItemParts';

interface BookmarkPanelProps {
  scrollRef: React.RefObject<HTMLDivElement>;
  onAdd?: () => void;
  onOpenPreview?: () => void;
}

const CARD_BODY_ESTIMATE = 140;

interface BookmarkGridCardProps {
  bookmark: Bookmark;
  categoryName?: string;
  selected: boolean;
  picked: boolean;
  isTrash: boolean;
  categories: Category[];
  onItemClick: (event: React.MouseEvent, bookmark: Bookmark) => void;
  onItemMouseDown: (event: React.MouseEvent) => void;
  onPreview: (bookmark: Bookmark) => void;
  onToggleSelect: (id: number) => void;
}

const BookmarkGridCard = React.memo(function BookmarkGridCard({
  bookmark: b,
  categoryName,
  selected,
  picked,
  isTrash,
  categories,
  onItemClick,
  onItemMouseDown,
  onPreview,
  onToggleSelect,
}: BookmarkGridCardProps): React.ReactElement {
  const run = useItemActions();
  const { t, lang } = useI18n();
  return (
    <BookmarkContextMenu
      b={b}
      categories={categories}
      isTrash={isTrash}
      run={run}
      onPreview={() => onPreview(b)}
    >
      <div
        className={`zc-card zc-card-grid ${selected ? 'selected' : ''} ${picked ? 'picked' : ''}`}
        data-bookmark-id={b.id}
        aria-label={b.title || b.url}
        draggable
        onDragStart={(event) => {
          const selectedIds = useStore.getState().selectedIds;
          const ids = selectedIds.includes(b.id) ? selectedIds : [b.id];
          event.dataTransfer.setData('application/zhicang-ids', JSON.stringify(ids));
          event.dataTransfer.effectAllowed = 'move';
        }}
        role="button"
        tabIndex={0}
        onMouseDown={onItemMouseDown}
        onClick={(event) => onItemClick(event, b)}
      >
        <div className="zc-card-cover">
          <CardCover b={b} />
          <Checkbox
            aria-label={`${lang === 'zh' ? '选择收藏' : 'Select bookmark'}：${b.title || b.url}`}
            className="zc-card-check"
            checked={picked}
            onClick={(event) => event.stopPropagation()}
            onChange={() => onToggleSelect(b.id)}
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
          {(categoryName || b.autoCategory) && (
            <div className="zc-card-category">
              {categoryName && <span className="zc-card-category-name">{categoryName}</span>}
              <AutoCategoryBadge auto={b.autoCategory} />
            </div>
          )}
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
            <TagChips tags={b.tags} autoTags={b.autoTags} />
          </div>
        </div>
      </div>
    </BookmarkContextMenu>
  );
});

interface BookmarkGridRowProps {
  bookmarks: Bookmark[];
  start: number;
  end: number;
  rowIndex: number;
  columns: number;
  offset: number;
  categoryNames: ReadonlyMap<number, string>;
  selectedId: number | null;
  pickedSet: ReadonlySet<number>;
  isTrash: boolean;
  categories: Category[];
  onItemClick: (event: React.MouseEvent, bookmark: Bookmark) => void;
  onItemMouseDown: (event: React.MouseEvent) => void;
  onPreview: (bookmark: Bookmark) => void;
  onToggleSelect: (id: number) => void;
  measureElement: (element: HTMLDivElement | null) => void;
}

const BookmarkGridRow = React.memo(function BookmarkGridRow({
  bookmarks,
  start,
  end,
  rowIndex,
  columns,
  offset,
  categoryNames,
  selectedId,
  pickedSet,
  isTrash,
  categories,
  onItemClick,
  onItemMouseDown,
  onPreview,
  onToggleSelect,
  measureElement,
}: BookmarkGridRowProps): React.ReactElement {
  const cards: React.ReactNode[] = [];
  for (let index = start; index < end; index += 1) {
    const bookmark = bookmarks[index];
    if (!bookmark) continue;
    cards.push(
      <BookmarkGridCard
        key={bookmark.id}
        bookmark={bookmark}
        categoryName={categoryNames.get(bookmark.categoryId ?? -1)}
        selected={selectedId === bookmark.id}
        picked={pickedSet.has(bookmark.id)}
        isTrash={isTrash}
        categories={categories}
        onItemClick={onItemClick}
        onItemMouseDown={onItemMouseDown}
        onPreview={onPreview}
        onToggleSelect={onToggleSelect}
      />,
    );
  }
  return (
    <div
      ref={measureElement}
      data-index={rowIndex}
      className="zc-grid zc-virtual-grid-row"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        transform: `translateY(${offset}px)`,
      }}
    >
      {cards}
    </div>
  );
});

export default function BookmarkPanel({ scrollRef, onAdd, onOpenPreview }: BookmarkPanelProps): React.ReactElement {
  const view = useStore((s) => s.view);
  const restoreToken = useStore((s) => s.restoreToken);
  const bookmarks = useStore((s) => s.bookmarks);
  const total = useStore((s) => s.total);
  const loading = useStore((s) => s.loading);
  const loadingMore = useStore((s) => s.loadingMore);
  const error = useStore((s) => s.error);
  const reload = useStore((s) => s.loadBookmarks);
  const loadMore = useStore((s) => s.loadMore);
  const selectedId = useStore((s) => s.selectedId);
  const selectedIds = useStore((s) => s.selectedIds);
  const pickedSet = React.useMemo(() => new Set(selectedIds), [selectedIds]);
  const select = useStore((s) => s.select);
  const visit = useStore((s) => s.visit);
  const setSelected = useStore((s) => s.setSelected);
  const selectionAnchor = useStore((s) => s.selectionAnchor);
  const setSelectionAnchor = useStore((s) => s.setSelectionAnchor);
  const toggleSelect = useStore((s) => s.toggleSelect);
  const scrollRequest = useStore((s) => s.scrollRequest);
  const clearScrollRequest = useStore((s) => s.clearScrollRequest);
  const query = useStore((s) => s.query);
  const { t, lang } = useI18n();
  const categories = useStore((s) => s.categories);
  const categoryNames = React.useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  );
  const nav = useStore((s) => s.nav);
  const isTrash = nav.type === 'trash';
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [gridMetrics, setGridMetrics] = React.useState({ width: 0, minCard: 220, scrollMargin: 0 });

  React.useLayoutEffect(() => {
    const update = (): void => {
      const panel = panelRef.current;
      const scrollElement = scrollRef.current;
      if (!panel || !scrollElement) return;
      const minCard = panel.closest('.zc-library-workspace.has-preview') ? 190 : 220;
      const scrollMargin = Math.max(
        0,
        panel.getBoundingClientRect().top - scrollElement.getBoundingClientRect().top + scrollElement.scrollTop,
      );
      setGridMetrics((current) => (
        current.width === panel.clientWidth
          && current.minCard === minCard
          && current.scrollMargin === scrollMargin
          ? current
          : { width: panel.clientWidth, minCard, scrollMargin }
      ));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    if (panelRef.current) observer.observe(panelRef.current);
    if (scrollRef.current) observer.observe(scrollRef.current);
    return () => observer.disconnect();
  }, [scrollRef, view]);

  const columns = gridColumns(gridMetrics.width, gridMetrics.minCard, 12);
  const colWidth = Math.max(0, (gridMetrics.width - 12 * (columns - 1)) / columns);
  const estimatedRowHeight = Math.round(colWidth / 1.91) + CARD_BODY_ESTIMATE + 12;
  const virtualCount = view === 'card' ? gridRowCount(bookmarks.length, columns) : 0;
  const virtualizer = useVirtualizer({
    count: virtualCount,
    getScrollElement: () => scrollRef.current,
    getItemKey: (index) => bookmarks[index * columns]?.id ?? index,
    estimateSize: () => estimatedRowHeight,
    initialRect: { width: 0, height: 600 },
    overscan: 6,
    scrollMargin: gridMetrics.scrollMargin,
  });
  const virtualItems = virtualizer.getVirtualItems();
  const virtualizerRef = React.useRef(virtualizer);
  virtualizerRef.current = virtualizer;
  const columnsRef = React.useRef(columns);
  columnsRef.current = columns;
  const pendingRestoreToken = React.useRef<number | null>(null);
  const lastRestoreToken = React.useRef<number | null>(null);
  const scheduledRestoreToken = React.useRef<number | null>(null);
  const lastVirtualIndex = virtualItems.at(-1)?.index ?? -1;
  const hasMore = bookmarks.length < total;

  React.useLayoutEffect(() => {
    if (lastRestoreToken.current !== restoreToken) {
      lastRestoreToken.current = restoreToken;
      pendingRestoreToken.current = restoreToken;
      scheduledRestoreToken.current = null;
    }
    if (view !== 'card' || pendingRestoreToken.current !== restoreToken
      || scheduledRestoreToken.current === restoreToken || bookmarks.length === 0) return;
    const anchor = useStore.getState().getListScrollAnchor();
    const anchorIndex = Math.min(anchor.anchorIndex, bookmarks.length - 1);
    const row = indexToRow(anchorIndex, columns);
    scheduledRestoreToken.current = restoreToken;
    virtualizerRef.current.scrollToIndex(row, { align: 'start' });
    requestAnimationFrame(() => {
      if (pendingRestoreToken.current !== restoreToken) return;
      const offset = virtualizerRef.current.getOffsetForIndex(row, 'start')?.[0];
      if (offset !== undefined) {
        virtualizerRef.current.scrollToOffset(offset + (anchorIndex === anchor.anchorIndex ? anchor.offset : 0));
      }
      requestAnimationFrame(() => {
        if (pendingRestoreToken.current === restoreToken) pendingRestoreToken.current = null;
      });
    });
  }, [restoreToken, view, bookmarks.length, columns, gridMetrics.scrollMargin]);

  React.useEffect(() => {
    const scrollElement = scrollRef.current;
    if (!scrollElement) return;
    const onScroll = (): void => {
      const state = useStore.getState();
      if (pendingRestoreToken.current !== null || state.appView !== 'library'
        || state.view !== 'card' || state.bookmarks.length === 0) return;
      const item = virtualizerRef.current.getVirtualItemForOffset(scrollElement.scrollTop);
      if (!item) return;
      const anchorIndex = Math.min(item.index * columnsRef.current, state.bookmarks.length - 1);
      state.rememberListScroll({
        anchorIndex,
        offset: Math.max(0, scrollElement.scrollTop - item.start),
      });
    };
    scrollElement.addEventListener('scroll', onScroll, { passive: true });
    return () => scrollElement.removeEventListener('scroll', onScroll);
  }, [scrollRef]);

  React.useEffect(() => {
    if (view === 'card' && hasMore && !loadingMore && lastVirtualIndex >= virtualCount - 5) {
      void loadMore();
    }
  }, [view, hasMore, loadingMore, lastVirtualIndex, virtualCount, loadMore]);

  React.useEffect(() => {
    if (view !== 'card' || !scrollRequest) return;
    const index = bookmarks.findIndex((bookmark) => bookmark.id === scrollRequest.id);
    if (index < 0) return;
    virtualizer.scrollToIndex(indexToRow(index, columns), { align: 'auto' });
    requestAnimationFrame(() => {
      scrollRef.current?.querySelector<HTMLElement>(`[data-bookmark-id="${scrollRequest.id}"]`)
        ?.focus({ preventScroll: true });
      clearScrollRequest(scrollRequest.seq);
    });
  }, [view, bookmarks, columns, scrollRequest, virtualizer, scrollRef, clearScrollRequest]);

  const onItemClick = (e: React.MouseEvent, b: Bookmark): void => {
    const result = applyClickSelection(
      bookmarks.map((item) => item.id),
      selectedIds,
      selectionAnchor,
      b.id,
      { shift: e.shiftKey, toggle: e.ctrlKey || e.metaKey },
    );
    setSelectionAnchor(result.anchor);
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

  const onPreview = (bookmark: Bookmark): void => {
    onOpenPreview?.();
    void select(bookmark.id);
  };
  const stableItemClick = useStableCallback(onItemClick);
  const stableItemMouseDown = useStableCallback(onItemMouseDown);
  const stablePreview = useStableCallback(onPreview);
  const stableToggleSelect = useStableCallback(toggleSelect);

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

  // 卡片视图
  if (view === 'card') {
    return (
      <div
        ref={panelRef}
        className="zc-virtual-list zc-virtual-cards"
        style={{
          height: virtualizer.getTotalSize() + (loadingMore || (!hasMore && total > CHUNK) ? 32 : 0),
          position: 'relative',
        }}
      >
        {virtualItems.map((virtualRow) => {
          const slice = rowSlice(virtualRow.index, columns, bookmarks.length);
          return (
            <BookmarkGridRow
              key={virtualRow.key}
              bookmarks={bookmarks}
              start={slice.start}
              end={slice.end}
              rowIndex={virtualRow.index}
              columns={columns}
              offset={virtualRow.start - gridMetrics.scrollMargin}
              categoryNames={categoryNames}
              selectedId={selectedId}
              pickedSet={pickedSet}
              isTrash={isTrash}
              categories={categories}
              onItemClick={stableItemClick}
              onItemMouseDown={stableItemMouseDown}
              onPreview={stablePreview}
              onToggleSelect={stableToggleSelect}
              measureElement={virtualizer.measureElement}
            />
          );
        })}
        {loadingMore && (
          <div className="zc-list-footer" style={{ position: 'absolute', top: virtualizer.getTotalSize(), left: 0, right: 0 }}>
            {t('list.loadingMore')}
          </div>
        )}
        {!hasMore && total > CHUNK && (
          <div className="zc-list-footer" style={{ position: 'absolute', top: virtualizer.getTotalSize(), left: 0, right: 0 }}>
            {t('list.allLoaded', { n: total })}
          </div>
        )}
      </div>
    );
  }

  return (
    <BookmarkTable
      scrollRef={scrollRef}
      bookmarks={bookmarks}
      selectedId={selectedId}
      selectedIds={selectedIds}
      isTrash={isTrash}
      onItemClick={stableItemClick}
      onItemMouseDown={stableItemMouseDown}
      onPreview={stablePreview}
    />
  );
}
