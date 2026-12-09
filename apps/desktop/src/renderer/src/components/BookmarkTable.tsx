import React from 'react';
import { Checkbox, Tooltip, Typography } from 'antd';
import {
  StarFilled,
  PushpinFilled,
  WarningFilled,
} from '@ant-design/icons';
import type { Bookmark, BookmarkSort } from '@zhicang/shared';
import { useStore } from '../store';
import { domainOf, relativeTime } from '../util';
import { useI18n } from '../i18n';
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
import { BookmarkContextMenu, Favicon, HoverActions, TagChips, useItemActions } from './BookmarkItemParts';

interface BookmarkTableProps {
  bookmarks: Bookmark[];
  selectedId: number | null;
  selectedIds: number[];
  isTrash: boolean;
  onItemClick: (event: React.MouseEvent, bookmark: Bookmark) => void;
  onItemMouseDown: (event: React.MouseEvent) => void;
  onKeyboardOpen: (bookmark: Bookmark) => void;
}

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
  onKeyboardOpen: BookmarkTableProps['onKeyboardOpen'];
  onToggleSelect: (id: number) => void;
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
  onKeyboardOpen,
  onToggleSelect,
}: RowProps): React.ReactElement {
  const run = useItemActions();
  const { t, lang } = useI18n();
  const fullDate = b.createdAt ? new Date(b.createdAt).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US') : '';
  return (
    <BookmarkContextMenu b={b} categories={categories} isTrash={isTrash} run={run}>
      <div
        className={`zc-table-row ${selected ? 'selected' : ''} ${picked ? 'picked' : ''}`}
        data-bookmark-id={b.id}
        aria-label={b.title || b.url}
        aria-selected={selected || picked}
        draggable
        role="row"
        tabIndex={0}
        onDragStart={(e) => {
          const ids = useStore.getState().selectedIds.includes(b.id) ? useStore.getState().selectedIds : [b.id];
          e.dataTransfer.setData('application/zhicang-ids', JSON.stringify(ids));
          e.dataTransfer.effectAllowed = 'move';
        }}
        onMouseDown={onItemMouseDown}
        onClick={(e) => onItemClick(e, b)}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onKeyboardOpen(b);
          }
        }}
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
          {category}
        </div>
        <div className="zc-table-cell zc-table-tags" role="cell" aria-label={b.tags.join(', ')}>
          <TagChips tags={b.tags} max={2} />
        </div>
        <div className="zc-table-cell zc-table-added zc-table-ellipsis" role="cell" title={fullDate}>
          {relativeTime(b.createdAt, lang)}
        </div>
      </div>
    </BookmarkContextMenu>
  );
});

export default function BookmarkTable({
  bookmarks,
  selectedId,
  selectedIds,
  isTrash,
  onItemClick,
  onItemMouseDown,
  onKeyboardOpen,
}: BookmarkTableProps): React.ReactElement {
  const query = useStore((s) => s.query);
  const setQuery = useStore((s) => s.setQuery);
  const categories = useStore((s) => s.categories);
  const selectAll = useStore((s) => s.selectAll);
  const clearSelection = useStore((s) => s.clearSelection);
  const toggleSelect = useStore((s) => s.toggleSelect);
  const { lang } = useI18n();
  const [widths, setWidths] = React.useState<Widths>(() => ({
    domain: readWidth(TABLE_DOMAIN_COL),
    category: readWidth(TABLE_CATEGORY_COL),
    tags: readWidth(TABLE_TAGS_COL),
    added: readWidth(TABLE_ADDED_COL),
  }));
  const drag = React.useRef<{ key: keyof Widths; spec: PaneSpec; startX: number; startValue: number; last: number } | null>(null);
  const pickedCount = bookmarks.reduce((n, b) => n + Number(selectedIds.includes(b.id)), 0);
  const allPicked = bookmarks.length > 0 && pickedCount === bookmarks.length;
  const partlyPicked = pickedCount > 0 && !allPicked;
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
    <div className="zc-bookmark-table" role="table" aria-label={lang === 'zh' ? '收藏列表' : 'Bookmark list'} style={style}>
      <div className="zc-table-header-group" role="rowgroup">
        <div className="zc-table-header" role="row">
          <div className="zc-table-cell zc-table-check-cell" role="columnheader" aria-label={lang === 'zh' ? '选择' : 'Select'}>
            <Checkbox
              aria-label={lang === 'zh' ? '全选当前页' : 'Select all on page'}
              checked={allPicked}
              indeterminate={partlyPicked}
              onChange={(e) => (e.target.checked ? selectAll() : clearSelection())}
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
      <div className="zc-table-row-group" role="rowgroup">
        {bookmarks.map((bookmark) => (
          <BookmarkTableRow
            key={bookmark.id}
            bookmark={bookmark}
            category={categories.find((c) => c.id === bookmark.categoryId)?.name ?? ''}
            selected={selectedId === bookmark.id}
            picked={selectedIds.includes(bookmark.id)}
            isTrash={isTrash}
            categories={categories}
            onItemClick={onItemClick}
            onItemMouseDown={onItemMouseDown}
            onKeyboardOpen={onKeyboardOpen}
            onToggleSelect={toggleSelect}
          />
        ))}
      </div>
    </div>
  );
}
