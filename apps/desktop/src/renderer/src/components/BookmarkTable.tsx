import React from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Checkbox, Tooltip, Typography } from 'antd';
import {
  StarFilled,
  PushpinFilled,
  WarningFilled,
} from '@ant-design/icons';
import type { Bookmark, BookmarkSort } from '@zhicang/shared';
import { CHUNK, useStore } from '../store';
import { domainOf, relativeTime } from '../util';
import { useI18n } from '../i18n';
import { useStableCallback } from '../useStableCallback';
import {
  TABLE_ADDED_COL,
  TABLE_CATEGORY_COL,
  TABLE_DOMAIN_COL,
  TABLE_TAGS_COL,
  clampPane,
  loadPane,
  savePane,
  type PaneSpec,
} from '../layout';
import { AutoCategoryBadge, BookmarkContextMenu, Favicon, HoverActions, TagChips, useItemActions } from './BookmarkItemParts';

interface BookmarkTableProps {
  scrollRef: React.RefObject<HTMLDivElement>;
  bookmarks: Bookmark[];
  selectedId: number | null;
  selectedIds: number[];
  isTrash: boolean;
  onItemClick: (event: React.MouseEvent, bookmark: Bookmark) => void;
  onItemMouseDown: (event: React.MouseEvent) => void;
  onPreview: (bookmark: Bookmark) => void;
}

const TABLE_ROW_HEIGHT = 28;

const RESIZABLE_COLUMNS = [
  { key: 'domain', labelZh: '域名', labelEn: 'Domain', spec: TABLE_DOMAIN_COL },
  { key: 'category', labelZh: '分类', labelEn: 'Category', spec: TABLE_CATEGORY_COL },
  { key: 'tags', labelZh: '标签', labelEn: 'Tags', spec: TABLE_TAGS_COL },
  { key: 'added', labelZh: '添加时间', labelEn: 'Added', spec: TABLE_ADDED_COL },
] as const;

type Widths = Record<(typeof RESIZABLE_COLUMNS)[number]['key'], number>;

function readWidth(spec: PaneSpec): number {
  try {
    return loadPane(spec, localStorage);
  } catch {
    return spec.fallback;
  }
}

interface RowProps {
  bookmark: Bookmark;
  category: string;
  selected: boolean;
  picked: boolean;
  isTrash: boolean;
  categories: { id: number; name: string }[];
  onItemClick: BookmarkTableProps['onItemClick'];
  onItemMouseDown: BookmarkTableProps['onItemMouseDown'];
  onPreview: BookmarkTableProps['onPreview'];
  onToggleSelect: (id: number) => void;
  offset: number;
}

const BookmarkTableRow = React.memo(function BookmarkTableRow({
  bookmark: b,
  category,
  selected,
  picked,
  isTrash,
  categories,
  onItemClick,
  onItemMouseDown,
  onPreview,
  onToggleSelect,
  offset,
}: RowProps): React.ReactElement {
  const run = useItemActions();
  const { t, lang } = useI18n();
  const fullDate = b.createdAt ? new Date(b.createdAt).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US') : '';
  return (
    <BookmarkContextMenu b={b} categories={categories} isTrash={isTrash} run={run} onPreview={() => onPreview(b)}>
      <div
        className={`zc-table-row ${selected ? 'selected' : ''} ${picked ? 'picked' : ''}`}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          transform: `translateY(${offset}px)`,
        }}
        data-bookmark-id={b.id}
        aria-label={b.title || b.url}
        aria-selected={selected || picked}
        draggable
        role="row"
        tabIndex={0}
        onDragStart={(e) => {
          const selectedIds = useStore.getState().selectedIds;
          const ids = selectedIds.includes(b.id) ? selectedIds : [b.id];
          e.dataTransfer.setData('application/zhicang-ids', JSON.stringify(ids));
          e.dataTransfer.effectAllowed = 'move';
        }}
        onMouseDown={onItemMouseDown}
        onClick={(e) => onItemClick(e, b)}
      >
        <div className="zc-table-cell zc-table-check-cell" role="cell">
          <Checkbox
            aria-label={`${lang === 'zh' ? '选择收藏' : 'Select bookmark'}：${b.title || b.url}`}
            checked={picked}
            onClick={(e) => e.stopPropagation()}
            onChange={() => onToggleSelect(b.id)}
          />
        </div>
        <div className="zc-table-cell zc-table-title-cell" role="cell">
          <Favicon b={b} size={14} />
          {b.pinned && <PushpinFilled className="zc-table-pin" />}
          {b.favorite && <StarFilled className="zc-table-star" />}
          <Typography.Text title={b.title || b.url} strong={b.readState === 'unread'} className="zc-table-ellipsis">
            {b.title || b.url}
          </Typography.Text>
          {b.readState === 'unread' && <span className="zc-unread-dot" />}
          {b.status === 'dead' && (
            <Tooltip title={t('bookmark.linkDead', { status: b.httpStatus ?? '' })}>
              <WarningFilled className="zc-table-dead" />
            </Tooltip>
          )}
          <HoverActions b={b} />
        </div>
        <div className="zc-table-cell zc-table-domain zc-table-ellipsis" role="cell" title={domainOf(b.url)}>
          {domainOf(b.url)}
        </div>
        <div className="zc-table-cell zc-table-category zc-table-ellipsis" role="cell" title={category}>
          <span className="zc-table-category-name">{category}</span>
          <AutoCategoryBadge auto={b.autoCategory} />
        </div>
        <div className="zc-table-cell zc-table-tags" role="cell" aria-label={b.tags.join(', ')}>
          <TagChips tags={b.tags} autoTags={b.autoTags} max={2} />
        </div>
        <div className="zc-table-cell zc-table-added zc-table-ellipsis" role="cell" title={fullDate}>
          {relativeTime(b.createdAt, lang)}
        </div>
      </div>
    </BookmarkContextMenu>
  );
});

export default function BookmarkTable({
  scrollRef,
  bookmarks,
  selectedId,
  selectedIds,
  isTrash,
  onItemClick,
  onItemMouseDown,
  onPreview,
}: BookmarkTableProps): React.ReactElement {
  const query = useStore((s) => s.query);
  const setQuery = useStore((s) => s.setQuery);
  const categories = useStore((s) => s.categories);
  const total = useStore((s) => s.total);
  const loadingMore = useStore((s) => s.loadingMore);
  const loadMore = useStore((s) => s.loadMore);
  const restoreToken = useStore((s) => s.restoreToken);
  const scrollRequest = useStore((s) => s.scrollRequest);
  const clearScrollRequest = useStore((s) => s.clearScrollRequest);
  const selectAll = useStore((s) => s.selectAll);
  const clearSelection = useStore((s) => s.clearSelection);
  const toggleSelect = useStore((s) => s.toggleSelect);
  const stableItemClick = useStableCallback(onItemClick);
  const stableItemMouseDown = useStableCallback(onItemMouseDown);
  const stablePreview = useStableCallback(onPreview);
  const stableToggleSelect = useStableCallback(toggleSelect);
  const { lang, t } = useI18n();
  const pickedSet = React.useMemo(() => new Set(selectedIds), [selectedIds]);
  const categoryNames = React.useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  );
  const tableRef = React.useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = React.useState(0);
  const [widths, setWidths] = React.useState<Widths>(() => ({
    domain: readWidth(TABLE_DOMAIN_COL),
    category: readWidth(TABLE_CATEGORY_COL),
    tags: readWidth(TABLE_TAGS_COL),
    added: readWidth(TABLE_ADDED_COL),
  }));
  const drag = React.useRef<{ key: keyof Widths; spec: PaneSpec; startX: number; startValue: number; last: number } | null>(null);
  const allPicked = selectedIds.length >= total && total > 0;
  const partlyPicked = selectedIds.length > 0 && !allPicked;
  const hasMore = bookmarks.length < total;
  const virtualizer = useVirtualizer({
    count: bookmarks.length,
    getScrollElement: () => scrollRef.current,
    getItemKey: (index) => bookmarks[index]?.id ?? index,
    estimateSize: () => TABLE_ROW_HEIGHT,
    initialRect: { width: 0, height: 600 },
    overscan: 6,
    scrollMargin,
  });
  const virtualRows = virtualizer.getVirtualItems();
  const virtualizerRef = React.useRef(virtualizer);
  virtualizerRef.current = virtualizer;
  const scrollMarginRef = React.useRef(scrollMargin);
  scrollMarginRef.current = scrollMargin;
  const pendingRestoreToken = React.useRef<number | null>(null);
  const lastRestoreToken = React.useRef<number | null>(null);
  const scheduledRestoreToken = React.useRef<number | null>(null);
  const lastVirtualIndex = virtualRows.at(-1)?.index ?? -1;

  React.useLayoutEffect(() => {
    const update = (): void => {
      const table = tableRef.current;
      const scrollElement = scrollRef.current;
      if (!table || !scrollElement) return;
      const headerHeight = table.querySelector<HTMLElement>('.zc-table-header-group')?.offsetHeight ?? 0;
      const next = Math.max(
        0,
        table.getBoundingClientRect().top - scrollElement.getBoundingClientRect().top
          + scrollElement.scrollTop + headerHeight,
      );
      setScrollMargin((current) => current === next ? current : next);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    if (tableRef.current) observer.observe(tableRef.current);
    if (scrollRef.current) observer.observe(scrollRef.current);
    return () => observer.disconnect();
  }, [scrollRef, bookmarks.length]);

  React.useLayoutEffect(() => {
    if (lastRestoreToken.current !== restoreToken) {
      lastRestoreToken.current = restoreToken;
      pendingRestoreToken.current = restoreToken;
      scheduledRestoreToken.current = null;
    }
    if (pendingRestoreToken.current !== restoreToken || scheduledRestoreToken.current === restoreToken
      || bookmarks.length === 0) return;
    const anchor = useStore.getState().getListScrollAnchor();
    const anchorIndex = Math.min(anchor.anchorIndex, bookmarks.length - 1);
    scheduledRestoreToken.current = restoreToken;
    requestAnimationFrame(() => {
      if (pendingRestoreToken.current !== restoreToken) return;
      virtualizerRef.current.scrollToOffset(
        anchorIndex * TABLE_ROW_HEIGHT + scrollMarginRef.current
          + (anchorIndex === anchor.anchorIndex ? anchor.offset : 0),
      );
      requestAnimationFrame(() => {
        if (pendingRestoreToken.current === restoreToken) pendingRestoreToken.current = null;
      });
    });
  }, [restoreToken, bookmarks.length, scrollMargin]);

  React.useEffect(() => {
    const scrollElement = scrollRef.current;
    if (!scrollElement) return;
    const onScroll = (): void => {
      const state = useStore.getState();
      if (pendingRestoreToken.current !== null || state.appView !== 'library'
        || state.view !== 'list' || state.bookmarks.length === 0) return;
      const firstRowOffset = Math.max(0, scrollElement.scrollTop - scrollMarginRef.current);
      const anchorIndex = Math.min(
        Math.floor(firstRowOffset / TABLE_ROW_HEIGHT),
        state.bookmarks.length - 1,
      );
      useStore.getState().rememberListScroll({
        anchorIndex,
        offset: Math.max(0, firstRowOffset - anchorIndex * TABLE_ROW_HEIGHT),
      });
    };
    scrollElement.addEventListener('scroll', onScroll, { passive: true });
    return () => scrollElement.removeEventListener('scroll', onScroll);
  }, [scrollRef]);

  React.useEffect(() => {
    if (hasMore && !loadingMore && lastVirtualIndex >= bookmarks.length - 40) {
      void loadMore();
    }
  }, [hasMore, loadingMore, lastVirtualIndex, bookmarks.length, loadMore]);

  React.useEffect(() => {
    if (!scrollRequest) return;
    const index = bookmarks.findIndex((bookmark) => bookmark.id === scrollRequest.id);
    if (index < 0) return;
    virtualizer.scrollToIndex(index, { align: 'auto' });
    requestAnimationFrame(() => {
      scrollRef.current?.querySelector<HTMLElement>(`[data-bookmark-id="${scrollRequest.id}"]`)
        ?.focus({ preventScroll: true });
      clearScrollRequest(scrollRequest.seq);
    });
  }, [bookmarks, scrollRequest, virtualizer, scrollRef, clearScrollRequest]);
  const style = {
    '--zc-table-domain': `${widths.domain}px`,
    '--zc-table-category': `${widths.category}px`,
    '--zc-table-tags': `${widths.tags}px`,
    '--zc-table-added': `${widths.added}px`,
  } as React.CSSProperties;

  const sortColumn = (column: 'title' | 'added'): void => {
    let sort: BookmarkSort;
    if (column === 'title') {
      sort = query.sort === 'title_asc' ? 'title_desc' : query.sort === 'title_desc' ? 'title_asc' : 'title_asc';
    } else {
      sort = query.sort === 'created_desc' ? 'created_asc' : query.sort === 'created_asc' ? 'created_desc' : 'created_desc';
    }
    void setQuery({ sort });
  };

  const resizeEnd = (element: HTMLElement, pointerId: number): void => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
    document.body.classList.remove('zc-resizing');
    savePane(d.spec, d.last, localStorage);
  };

  const resizeHandle = (key: keyof Widths, spec: PaneSpec): React.ReactElement => (
    <span
      className="zc-table-resize"
      role="separator"
      aria-orientation="vertical"
      aria-label={`${lang === 'zh' ? '调整' : 'Resize'} ${lang === 'zh' ? RESIZABLE_COLUMNS.find((c) => c.key === key)?.labelZh : RESIZABLE_COLUMNS.find((c) => c.key === key)?.labelEn}`}
      aria-valuemin={spec.min}
      aria-valuemax={spec.max}
      aria-valuenow={widths[key]}
      tabIndex={0}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { key, spec, startX: e.clientX, startValue: widths[key], last: widths[key] };
        document.body.classList.add('zc-resizing');
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.last = clampPane(spec, d.startValue + e.clientX - d.startX);
        setWidths((current) => ({ ...current, [key]: d.last }));
      }}
      onPointerUp={(e) => resizeEnd(e.currentTarget, e.pointerId)}
      onPointerCancel={(e) => resizeEnd(e.currentTarget, e.pointerId)}
      onDoubleClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setWidths((current) => ({ ...current, [key]: spec.fallback }));
        savePane(spec, spec.fallback, localStorage);
      }}
      onKeyDown={(e) => {
        const delta = e.key === 'ArrowLeft' ? -16 : e.key === 'ArrowRight' ? 16 : 0;
        if (!delta) return;
        e.preventDefault();
        const next = clampPane(spec, widths[key] + delta);
        setWidths((current) => ({ ...current, [key]: next }));
        savePane(spec, next, localStorage);
      }}
    />
  );

  const titleSort = query.sort === 'title_asc' ? 'ascending' : query.sort === 'title_desc' ? 'descending' : 'none';
  const addedSort = query.sort === 'created_asc' ? 'ascending' : query.sort === 'created_desc' ? 'descending' : 'none';

  return (
    <>
    <div ref={tableRef} className="zc-bookmark-table" role="table" aria-label={lang === 'zh' ? '收藏列表' : 'Bookmark list'} style={style}>
      <div className="zc-table-header-group" role="rowgroup">
        <div className="zc-table-header" role="row">
          <div className="zc-table-cell zc-table-check-cell" role="columnheader" aria-label={lang === 'zh' ? '选择' : 'Select'}>
            <Checkbox
              aria-label={lang === 'zh' ? '全选筛选结果' : 'Select all results'}
              checked={allPicked}
              indeterminate={partlyPicked}
              onChange={(e) => (e.target.checked ? void selectAll() : clearSelection())}
            />
          </div>
          <div className="zc-table-cell zc-table-title-head" role="columnheader" aria-sort={titleSort}>
            <button type="button" onClick={() => sortColumn('title')}>
              {lang === 'zh' ? '标题' : 'Title'}
              {titleSort !== 'none' && <span aria-hidden="true">{titleSort === 'ascending' ? ' ▲' : ' ▼'}</span>}
            </button>
          </div>
          {RESIZABLE_COLUMNS.map(({ key, labelZh, labelEn, spec }) => {
            const sortable = key === 'added';
            const ariaSort = sortable ? addedSort : undefined;
            const label = lang === 'zh' ? labelZh : labelEn;
            return (
              <div
                key={key}
                className={`zc-table-cell zc-table-head-cell zc-table-${key}-head`}
                role="columnheader"
                aria-sort={ariaSort}
              >
                {sortable ? (
                  <button type="button" onClick={() => sortColumn('added')}>
                    {label}
                    {addedSort !== 'none' && <span aria-hidden="true">{addedSort === 'ascending' ? ' ▲' : ' ▼'}</span>}
                  </button>
                ) : <span>{label}</span>}
                {resizeHandle(key, spec)}
              </div>
            );
          })}
        </div>
      </div>
      <div
        className="zc-table-row-group"
        role="rowgroup"
        style={{ height: virtualizer.getTotalSize(), position: 'relative' }}
      >
        {virtualRows.map((virtualRow) => {
          const bookmark = bookmarks[virtualRow.index];
          if (!bookmark) return null;
          return (
            <BookmarkTableRow
              key={virtualRow.key}
              bookmark={bookmark}
              category={categoryNames.get(bookmark.categoryId ?? -1) ?? ''}
              selected={selectedId === bookmark.id}
              picked={pickedSet.has(bookmark.id)}
              isTrash={isTrash}
              categories={categories}
              onItemClick={stableItemClick}
              onItemMouseDown={stableItemMouseDown}
              onPreview={stablePreview}
              onToggleSelect={stableToggleSelect}
              offset={virtualRow.start - scrollMargin}
            />
          );
        })}
      </div>
    </div>
    {loadingMore && <div className="zc-list-footer">{t('list.loadingMore')}</div>}
    {!hasMore && total > CHUNK && <div className="zc-list-footer">{t('list.allLoaded', { n: total })}</div>}
    </>
  );
}
