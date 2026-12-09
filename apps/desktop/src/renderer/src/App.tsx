import React, { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { InputRef } from 'antd';
import { Input, Button, Segmented, Space, Dropdown, Badge, Tooltip, Tag, Spin, App as AntApp } from 'antd';
import {
  MenuOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PlusOutlined,
  SettingOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  ImportOutlined,
  ExportOutlined,
  SearchOutlined,
  RobotOutlined,
  SafetyCertificateOutlined,
  SyncOutlined,
  BarChartOutlined,
  ToolOutlined,
  ThunderboltOutlined,
  LinkOutlined,
  CopyOutlined,
  DeploymentUnitOutlined,
  CloseOutlined,
} from '@ant-design/icons';
import Sidebar, { CAT_MIME, DND_MIME } from './components/Sidebar';
import BookmarkPanel from './components/BookmarkPanel';
import ListToolbar from './components/ListToolbar';
import WebPreview from './components/WebPreview';
import LicenseGate from './components/LicenseGate';
import { useStore, type AppView } from './store';
import { libraryPreviewState } from './library-presentation';
import { useI18n } from './i18n';
import Splitter from './components/Splitter';
import WindowControls from './components/WindowControls';
import { useItemActions } from './components/BookmarkItemParts';
import UndoToast from './components/UndoToast';
import { LIST_PANE, SIDER_PANE, SIDER_COLLAPSED_KEY, loadPane, savePane } from './layout';
import { applyClickSelection } from './selection';
import { isEditableTarget, isInteractiveTarget, listKeyAction } from './shortcuts';
import { extractUrl } from '@zhicang/shared/quick-capture';

// 弹窗/视图按需懒加载，避免非活动功能进入首屏代码块。
const SettingsView = lazy(() => import('./components/SettingsView'));
const AddBookmarkModal = lazy(() => import('./components/AddBookmarkModal'));
const CommandPalette = lazy(() => import('./components/CommandPalette'));
const StatsView = lazy(() => import('./components/StatsView'));
const SmartFolderModal = lazy(() => import('./components/SmartFolderModal'));
const AIPanel = lazy(() => import('./components/AIPanel'));
const GraphView = lazy(() => import('./components/GraphView'));
const PasteImportModal = lazy(() => import('./components/PasteImportModal'));
const OnboardingModal = lazy(() => import('./components/OnboardingModal'));

function focusBookmark(id: number): void {
  void useStore.getState().select(id).then(() => {
    useStore.getState().requestScrollToBookmark(id);
  });
}

function hasExternalLinkData(dataTransfer: DataTransfer): boolean {
  const types = Array.from(dataTransfer.types);
  if (types.includes(DND_MIME) || types.includes(CAT_MIME)) return false;
  return types.includes('text/uri-list') || types.includes('text/plain');
}

function isWebviewDropTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('webview') != null;
}

export default function App(): React.ReactElement {
  const { message, modal } = AntApp.useApp();
  const { t, lang, setLang } = useI18n();
  const runItemAction = useItemActions();
  const init = useStore((s) => s.init);
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const appView = useStore((s) => s.appView);
  const settingsTab = useStore((s) => s.settingsTab);
  const setAppView = useStore((s) => s.setAppView);
  const themeMode = useStore((s) => s.themeMode);
  const setSystemDark = useStore((s) => s.setSystemDark);
  const setQuery = useStore((s) => s.setQuery);
  const toggleDark = useStore((s) => s.toggleDark);
  const dark = useStore((s) => s.dark);
  const aiStatus = useStore((s) => s.aiStatus);
  const license = useStore((s) => s.license);
  const applyUpdatedBookmark = useStore((s) => s.applyUpdatedBookmark);
  const setAiStatus = useStore((s) => s.setAiStatus);
  const loadBookmarks = useStore((s) => s.loadBookmarks);
  const loadCategories = useStore((s) => s.loadCategories);
  const loadTags = useStore((s) => s.loadTags);
  const runSync = useStore((s) => s.runSync);
  const syncing = useStore((s) => s.syncing);
  const lastSyncAt = useStore((s) => s.lastSyncAt);
  const loadTrashCount = useStore((s) => s.loadTrashCount);

  const [initError, setInitError] = useState('');
  const [initializing, setInitializing] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [smartOpen, setSmartOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [trial, setTrial] = useState(false);
  const [trialBannerHidden, setTrialBannerHidden] = useState(false);
  const selectedId = useStore((s) => s.selectedId);
  const bookmarks = useStore((s) => s.bookmarks);
  const selectedIds = useStore((s) => s.selectedIds);
  const pickedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const pickedSetRef = useRef(pickedSet);
  pickedSetRef.current = pickedSet;
  const listScrollRef = useRef<HTMLDivElement>(null);
  const restoreToken = useStore((s) => s.restoreToken);
  const listLoading = useStore((s) => s.loading);
  const previousAppView = useRef<AppView>(appView);
  const restoredToken = useRef<number | null>(null);
  const externalDragDepth = useRef(0);
  const [externalLinkDragging, setExternalLinkDragging] = useState(false);
  useLayoutEffect(() => {
    const returnedToLibrary = previousAppView.current !== 'library' && appView === 'library';
    if (appView === 'library' && !listLoading
      && (returnedToLibrary || restoredToken.current !== restoreToken)) {
      const currentSelectedId = useStore.getState().selectedId;
      if (currentSelectedId != null) {
        document.querySelector<HTMLElement>(`[data-bookmark-id="${currentSelectedId}"]`)?.focus({ preventScroll: true });
      }
      restoredToken.current = restoreToken;
    }
    previousAppView.current = appView;
  }, [appView, restoreToken, listLoading, bookmarks.length]);
  const [collapsedPreviewId, setCollapsedPreviewId] = useState<number | null>(null);
  const collapsedPreviewRef = useRef<number | null>(collapsedPreviewId);
  collapsedPreviewRef.current = collapsedPreviewId;
  const { available: previewAvailable, visible: previewVisible } = libraryPreviewState(selectedId, bookmarks.map((b) => b.id), collapsedPreviewId);
  const closePreview = (): void => {
    collapsedPreviewRef.current = selectedId;
    setCollapsedPreviewId(selectedId);
    // Keep the panel mounted: pending note saves and the webview survive collapsing.
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-bookmark-id="${selectedId}"]`)?.focus({ preventScroll: true }));
  };
  useEffect(() => {
    const focusReadingSheet = (): void => {
      if (previewVisible && (document.querySelector('.zc-library-workspace')?.clientWidth ?? Infinity) <= 710
        && !document.querySelector('.zc-preview')?.contains(document.activeElement)) {
        document.querySelector<HTMLButtonElement>('.zc-detail-title button')?.focus({ preventScroll: true });
      }
    };
    focusReadingSheet();
    window.addEventListener('resize', focusReadingSheet);
    return () => window.removeEventListener('resize', focusReadingSheet);
  }, [previewVisible, selectedId]);
  const [keyword, setKeyword] = useState('');
  const [siderW, setSiderW] = useState(() => loadPane(SIDER_PANE, localStorage));
  const [listW, setListW] = useState(() => loadPane(LIST_PANE, localStorage));
  const [siderCollapsed, setSiderCollapsed] = useState(() => localStorage.getItem(SIDER_COLLAPSED_KEY) === '1');
  const toggleSider = (): void => setSiderCollapsed((v) => {
    localStorage.setItem(SIDER_COLLAPSED_KEY, v ? '0' : '1');
    return !v;
  });
  const keyActionsRef = useRef({ t, modal, message, runItemAction, toggleSider, closePreview });
  keyActionsRef.current = { t, modal, message, runItemAction, toggleSider, closePreview };
  const queryKeyword = useStore((s) => s.query.keyword);
  useEffect(() => { setKeyword(queryKeyword ?? ''); }, [queryKeyword]);
  const [linkProgress, setLinkProgress] = useState<{ checked: number; total: number } | null>(null);

  useEffect(() => {
    init().then(async () => { setTrial((await window.api.settings.get('local_mode')) === '1'); }).catch((e) => setInitError(String(e?.message ?? e))).finally(() => setInitializing(false));
    // 批量富化 / 探活 / 导入时主进程会连续推送大量事件；当前行即时更新，
    // 列表与侧栏的整体重查合并为一次（尾沿 250ms），避免每个事件触发 5 次 IPC 查询。
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = (): void => {
      if (refreshTimer) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        void loadBookmarks();
        void loadCategories();
        void loadTags();
      }, 250);
    };
    const offUpd = window.api.on('bookmark:updated', (b) => {
      applyUpdatedBookmark(b);
      scheduleRefresh();
    });
    const offAi = window.api.on('ai:status', (s) => setAiStatus(s));
    const offToast = window.api.on('toast', (toast: { type: string; message: string }) => {
      if (toast.type === 'error') message.error(toast.message);
      else message.info(toast.message);
    });
    const offLinks = window.api.on('links:progress', (p: { checked: number; total: number }) => {
      setLinkProgress(p);
      if (p.checked >= p.total) {
        setTimeout(() => setLinkProgress(null), 1500);
        void loadBookmarks();
      }
    });
    const offChanged = window.api.on('bookmarks:changed', scheduleRefresh);
    const offCapture = window.api.on('capture:reveal', (id) => {
      void useStore.getState().revealBookmark(id)
        .then(() => {
          useStore.getState().setAppView('library');
          useStore.getState().requestScrollToBookmark(id);
        })
        .catch((error) => message.error(String((error as Error)?.message ?? error)));
    });
    return () => {
      offUpd();
      offAi();
      offToast();
      offLinks();
      offChanged();
      offCapture();
      if (refreshTimer) clearTimeout(refreshTimer);
    };
    // 仅挂载时初始化一次（注册 IPC 监听与快捷键），依赖刻意留空。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearExternalDrag = (): void => {
    externalDragDepth.current = 0;
    setExternalLinkDragging(false);
  };
  const onExternalDragEnter = (event: React.DragEvent<HTMLDivElement>): void => {
    if (isWebviewDropTarget(event.target)) {
      clearExternalDrag();
      return;
    }
    if (!hasExternalLinkData(event.dataTransfer)) return;
    event.preventDefault();
    externalDragDepth.current += 1;
    setExternalLinkDragging(true);
  };
  const onExternalDragOver = (event: React.DragEvent<HTMLDivElement>): void => {
    if (isWebviewDropTarget(event.target)) {
      clearExternalDrag();
      return;
    }
    if (!hasExternalLinkData(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setExternalLinkDragging(true);
  };
  const onExternalDragLeave = (event: React.DragEvent<HTMLDivElement>): void => {
    if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget as Node)) {
      clearExternalDrag();
      return;
    }
    if (!hasExternalLinkData(event.dataTransfer)) return;
    externalDragDepth.current = Math.max(0, externalDragDepth.current - 1);
    if (externalDragDepth.current === 0) setExternalLinkDragging(false);
  };
  const onExternalDrop = (event: React.DragEvent<HTMLDivElement>): void => {
    if (isWebviewDropTarget(event.target)) {
      event.preventDefault();
      clearExternalDrag();
      return;
    }
    if (!hasExternalLinkData(event.dataTransfer)) {
      clearExternalDrag();
      return;
    }
    event.preventDefault();
    clearExternalDrag();
    const uri = event.dataTransfer.getData('text/uri-list')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line && !line.startsWith('#'));
    const url = extractUrl(uri || event.dataTransfer.getData('text/plain'));
    if (!url) {
      message.warning(t('capture.noLink'));
      return;
    }
    void useStore.getState().addBookmark({ url }).then((result) => {
      if (result.trashed) message.warning(t('capture.dropTrashed'));
      else if (result.duplicate) message.info(t('capture.dropExists'));
      else message.success(t('capture.dropAdded'));
    }).catch(() => message.error(t('capture.dropFailed')));
  };

  const searchRef = useRef<InputRef>(null);
  const openSettings = (tab = 'general'): void => setAppView('settings', tab);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || isEditableTarget(e.target)) return;
      const runtime = keyActionsRef.current;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen(true);
        return;
      }
      if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setAddOpen(true);
        return;
      }
      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        runtime.toggleSider();
        return;
      }
      const modalOpen = Array.from(document.querySelectorAll<HTMLElement>('.ant-modal-wrap'))
        .some((element) => getComputedStyle(element).display !== 'none');
      if (modalOpen || document.querySelector('.ant-dropdown:not(.ant-dropdown-hidden)')) return;
      const action = listKeyAction(e, window.api.platform);
      if (action === 'undo') {
        e.preventDefault();
        void useStore.getState().undo().then((result) => {
          if (result) runtime.message.success(runtime.t('undo.applied', { count: result.count }));
          else runtime.message.info(runtime.t('undo.none'));
        }).catch((error) => runtime.message.error(String(error instanceof Error ? error.message : error)));
        return;
      }
      if (useStore.getState().appView !== 'library') {
        if (e.key === 'Escape') {
          e.preventDefault();
          useStore.getState().setAppView('library');
        } else if (action === 'shortcuts') {
          e.preventDefault();
          openSettings('shortcuts');
        }
        return;
      }

      if (!action) return;
      const categoryElement = action === 'rename' && document.activeElement instanceof HTMLElement
        ? document.activeElement.closest<HTMLElement>('[data-category-id]')
        : null;
      const categoryId = Number(categoryElement?.dataset.categoryId);
      if (action === 'rename' && categoryId) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('zc:rename-category', { detail: { id: categoryId } }));
        return;
      }
      if (
        action === 'prev' || action === 'next' || action === 'extendPrev' || action === 'extendNext'
        || action === 'open' || action === 'togglePreview' || action === 'delete' || action === 'star'
        || action === 'escape' || action === 'contextMenu' || action === 'rename'
      ) {
        if (isInteractiveTarget(e.target)) return;
      }
      const state = useStore.getState();
      const orderedIds = state.bookmarks.map((bookmark) => bookmark.id);
      const currentId = state.selectedId;
      const current = state.bookmarks.find((bookmark) => bookmark.id === currentId);
      if (action === 'prev' || action === 'next' || action === 'extendPrev' || action === 'extendNext') {
        e.preventDefault();
        if (!orderedIds.length) return;
        const index = currentId == null ? -1 : orderedIds.indexOf(currentId);
        const direction = action === 'prev' || action === 'extendPrev' ? -1 : 1;
        const extend = action === 'extendPrev' || action === 'extendNext';
        if (direction > 0 && currentId != null && index === orderedIds.length - 1
          && state.bookmarks.length < state.total) {
          void (async () => {
            await state.loadMore();
            const latest = useStore.getState();
            const latestIds = latest.bookmarks.map((bookmark) => bookmark.id);
            const latestIndex = latestIds.indexOf(currentId);
            if (latestIndex < 0) return;
            const targetId = latestIds[latestIndex + 1];
            if (targetId == null) return;
            if (extend) {
              const selection = applyClickSelection(
                latestIds,
                latest.selectedIds,
                latest.selectionAnchor,
                targetId,
                { shift: true, toggle: true },
              );
              latest.setSelected(selection.selected);
              latest.setSelectionAnchor(selection.anchor);
            } else if (latest.selectionAnchor == null) {
              latest.setSelectionAnchor(targetId);
            }
            if (collapsedPreviewRef.current === currentId) {
              collapsedPreviewRef.current = targetId;
              setCollapsedPreviewId(targetId);
            }
            focusBookmark(targetId);
          })();
          return;
        }
        const targetIndex = index < 0 ? 0 : Math.max(0, Math.min(orderedIds.length - 1, index + direction));
        const targetId = orderedIds[targetIndex];
        if (extend) {
          const selection = applyClickSelection(orderedIds, state.selectedIds, state.selectionAnchor, targetId, { shift: true, toggle: true });
          state.setSelected(selection.selected);
          state.setSelectionAnchor(selection.anchor);
        } else if (state.selectionAnchor == null) {
          state.setSelectionAnchor(targetId);
        }
        if (currentId != null && collapsedPreviewRef.current === currentId) {
          collapsedPreviewRef.current = targetId;
          setCollapsedPreviewId(targetId);
        }
        focusBookmark(targetId);
        return;
      }
      if (action === 'open') {
        e.preventDefault();
        if (current) {
          void window.api.openExternal(current.url);
          void state.visit(current.id);
        }
      } else if (action === 'togglePreview') {
        e.preventDefault();
        if (currentId != null) {
          const visible = libraryPreviewState(currentId, orderedIds, collapsedPreviewRef.current).visible;
          const nextCollapsed = visible ? currentId : null;
          collapsedPreviewRef.current = nextCollapsed;
          setCollapsedPreviewId(nextCollapsed);
        }
      } else if (action === 'delete') {
        e.preventDefault();
        const removedIds = state.selectedIds.length ? state.selectedIds : currentId == null ? [] : [currentId];
        if (!removedIds.length) return;
        const removed = new Set(removedIds);
        const nextIndex = Math.max(...removedIds.map((id) => orderedIds.indexOf(id)).filter((i) => i >= 0));
        const nextId = orderedIds.slice(nextIndex + 1).find((id) => !removed.has(id)) ?? null;
        const selectNext = async (): Promise<void> => {
          if (nextId == null) {
            await useStore.getState().select(null);
            return;
          }
          focusBookmark(nextId);
        };
        if (state.selectedIds.length) {
          if (state.nav.type === 'trash') {
            runtime.modal.confirm({
              title: runtime.t('bookmark.deleteForever'),
              content: runtime.t('toolbar.selectedN', { n: removedIds.length }),
              okText: runtime.t('bookmark.deleteForever'),
              okButtonProps: { danger: true },
              cancelText: runtime.t('common.cancel'),
              onOk: async () => {
                await useStore.getState().purgeSelected();
                await selectNext();
              },
            });
          } else {
            void state.trashSelected().then(selectNext);
          }
        } else if (current) {
          void runtime.runItemAction('delete', current, selectNext);
        }
      } else if (action === 'star') {
        e.preventDefault();
        if (state.selectedIds.length) {
          const selected = state.bookmarks.filter((bookmark) => pickedSetRef.current.has(bookmark.id));
          const favorite = !selected.every((bookmark) => bookmark.favorite);
          void window.api.bookmarks.favoriteMany(state.selectedIds, favorite).then((result) => {
            const latest = useStore.getState();
            latest.setUndoNotice(result.undo);
            return latest.loadBookmarks();
          }).catch((error) => runtime.message.error(String(error instanceof Error ? error.message : error)));
        } else if (current) {
          void state.toggleFavorite(current);
        }
      } else if (action === 'rename') {
        e.preventDefault();
        if (current && state.nav.type !== 'trash') {
          void runtime.runItemAction('rename', current);
        }
      } else if (action === 'selectAll') {
        e.preventDefault();
        void state.selectAll();
      } else if (action === 'escape') {
        if (state.selectedIds.length) {
          e.preventDefault();
          state.clearSelection();
        } else if (libraryPreviewState(currentId, orderedIds, collapsedPreviewRef.current).visible) {
          e.preventDefault();
          runtime.closePreview();
        }
      } else if (action === 'contextMenu') {
        e.preventDefault();
        if (currentId != null) {
          const element = document.querySelector<HTMLElement>(`[data-bookmark-id="${currentId}"]`);
          if (element) {
            const rect = element.getBoundingClientRect();
            element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: rect.left + 24, clientY: rect.bottom - 4 }));
          }
        }
      } else if (action === 'shortcuts') {
        e.preventDefault();
        openSettings('shortcuts');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // The listener reads current app actions through keyActionsRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 菜单命令在挂载时只订阅一次，处理函数每次渲染更新，保证读到最新状态。
  const menuHandler = useRef<(cmd: string) => void>(() => undefined);
  useEffect(() => window.api.on('menu:command', (cmd: string) => menuHandler.current(cmd)), []);
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return undefined;
    const onChange = (event: MediaQueryListEvent): void => setSystemDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [setSystemDark]);
  useEffect(() => {
    let active = true;
    void window.api.win.setChrome(lang, dark, themeMode).then(() => {
      if (active) setSystemDark(window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
    });
    return () => { active = false; };
  }, [lang, dark, themeMode, setSystemDark]);

  const entered = license.activated || trial;
  useEffect(() => {
    if (!entered) return;
    window.api.settings.get('onboarded').then((v: string | null) => {
      if (v !== '1') setOnboardOpen(true);
    });
  }, [entered]);

  // 深色模式同步到 <body>：Antd 的弹窗/抽屉/下拉/全局提示通过 portal 渲染到 body，
  // 不在 App 根节点内，需把 zc-dark 挂到 body 才能让这些浮层与全局背景一并跟随主题。
  useEffect(() => {
    document.body.classList.toggle('zc-dark', dark);
    return () => document.body.classList.remove('zc-dark');
  }, [dark]);

  const doImport = async (kind: 'html' | 'json' | 'yaml' | 'csv'): Promise<void> => {
    const fnMap = {
      html: window.api.io.importHtml,
      json: window.api.io.importJson,
      yaml: window.api.io.importYaml,
      csv: window.api.io.importCsv,
    };
    const res: any = await fnMap[kind]();
    if (!res) return;
    if (kind === 'yaml') message.success(t('header.importedCategories', { n: res.created }));
    else message.success(t('header.importDone', { imported: res.imported, skipped: res.skipped }));
    await Promise.all([loadBookmarks(), loadCategories()]);
  };

  const doExport = async (kind: 'html' | 'json'): Promise<void> => {
    const path = await (kind === 'html' ? window.api.io.exportHtml() : window.api.io.exportJson());
    if (path) message.success(t('header.exportedTo', { path }));
  };

  const checkLinks = async (): Promise<void> => {
    message.info(t('header.checkLinksStart'));
    const res: any = await window.api.links.checkAll();
    await loadBookmarks();
    message.success(t('header.checkLinksDone', { dead: res?.dead ?? 0, checked: res?.checked ?? 0 }));
  };

  const dedupe = async (): Promise<void> => {
    const groups: any[] = await window.api.dup.find();
    if (!groups.length) {
      message.success(t('header.noDup'));
      return;
    }
    modal.confirm({
      title: t('header.dupTitle', { n: groups.length }),
      content: t('header.dupContent'),
      okText: t('header.merge'),
      cancelText: t('common.cancel'),
      onOk: async () => {
        const removed: number = await window.api.dup.merge();
        await Promise.all([loadBookmarks(), loadTrashCount()]);
        message.success(t('header.dupMerged', { n: removed ?? 0 }));
      },
    });
  };

  const doSync = async (): Promise<void> => {
    if (!license.activated) {
      message.warning(t('header.syncNeedActivate'));
      return;
    }
    const r = await runSync();
    if (r) message.success(t('header.syncDone', { pushed: r.pushed, pulled: r.pulled }));
  };

  const showAbout = async (): Promise<void> => {
    const version = await window.api.app.version();
    modal.info({ title: t('header.appName'), content: `${lang === 'zh' ? '版本' : 'Version'} ${version}`, okText: t('common.ok') });
  };
  const menuActions: Record<string, () => unknown> = {
    'bookmark.new': () => setAddOpen(true),
    'import.paste': () => setPasteOpen(true),
    'import.html': () => doImport('html'),
    'import.json': () => doImport('json'),
    'import.csv': () => doImport('csv'),
    'import.yaml': () => doImport('yaml'),
    'export.html': () => doExport('html'),
    'export.json': () => doExport('json'),
    'backup.create': async () => { const r = await window.api.io.backup(); if (r) message.success(t('header.exportedTo', { path: r.path })); },
    'settings.open': () => openSettings(),
    'help.shortcuts': () => openSettings('shortcuts'),
    'search.focus': () => searchRef.current?.focus({ cursor: 'all' }),
    'palette.open': () => setCmdOpen(true),
    'view.card': () => setView('card'),
    'view.list': () => setView('list'),
    'sidebar.toggle': toggleSider,
    'theme.toggle': toggleDark,
    'lang.toggle': () => setLang(lang === 'zh' ? 'en' : 'zh'),
    'graph.open': () => setAppView('graph'),
    'stats.open': () => setAppView('stats'),
    'tools.checkLinks': checkLinks,
    'tools.dedupe': dedupe,
    'tools.smartFolders': () => setSmartOpen(true),
    'assistant.open': () => setAiOpen(true),
    'sync.run': doSync,
    'help.checkUpdate': async () => { await window.api.app.checkUpdate(); message.info(lang === 'zh' ? '正在检查更新…' : 'Checking for updates…'); },
    'help.about': showAbout,
  };
  menuHandler.current = (cmd) => {
    // 未进入主界面（启动中 / 激活页）时菜单命令没有可操作的对象。
    if (initializing || initError || !entered) return;
    Promise.resolve(menuActions[cmd]?.()).catch((e) => message.error(String(e?.message ?? e)));
  };

  if (initializing || initError) return <div className="zc-startup"><div className="zc-logo-badge">智</div><h2>{initError ? '启动失败' : '正在打开知识库…'}</h2>{initError && <><p>{initError}</p><Button onClick={() => window.location.reload()}>重新加载</Button></>}</div>;

  if (!license.activated && !trial) {
    return <LicenseGate onTrial={() => { window.api.settings.set('local_mode', '1').then(() => setTrial(true)).catch((e) => message.error(String(e))); }} />;
  }

  const processing = (aiStatus.counts.processing ?? 0) + (aiStatus.counts.pending ?? 0);

  return (
    <div
      className={`zc-shell ${dark ? 'zc-dark' : ''}`}
      onDragEnter={onExternalDragEnter}
      onDragOver={onExternalDragOver}
      onDragLeave={onExternalDragLeave}
      onDrop={onExternalDrop}
    >
      <UndoToast />
      <div className={`zc-header ${window.api.platform === 'darwin' ? 'is-mac' : ''}`}>
        {window.api.platform !== 'darwin' && (
          <Tooltip title={lang === 'zh' ? '应用菜单' : 'Application menu'}>
            <Button
              type="text"
              className="zc-menu-button"
              aria-label={lang === 'zh' ? '应用菜单' : 'Application menu'}
              aria-haspopup="menu"
              icon={<MenuOutlined />}
              onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); void window.api.win.popupMenu(r.left, r.bottom + 2); }}
            />
          </Tooltip>
        )}
        <div className="zc-logo">
          <span className="zc-logo-badge">智</span>
          <span>{t('header.appName')}</span>
        </div>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          ref={searchRef}
          placeholder={t('header.searchPlaceholder')}
          style={{ maxWidth: 420 }}
          value={keyword}
          aria-label={lang === 'zh' ? '搜索收藏' : 'Search bookmarks'}
          onChange={(e) => { setKeyword(e.target.value); void setQuery({ keyword: e.target.value }); }}
          onPressEnter={() => setQuery({ keyword })}
          onClear={() => setQuery({ keyword: '' })}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowDown') return;
            const first = useStore.getState().bookmarks[0];
            if (!first) return;
            e.preventDefault();
            searchRef.current?.blur();
            focusBookmark(first.id);
          }}
          suffix={
            <Tooltip title={t('header.cmdTip')}>
              <span
                onClick={() => setCmdOpen(true)}
                style={{
                  cursor: 'pointer',
                  fontSize: 11,
                  color: 'var(--zc-muted)',
                  border: '1px solid var(--zc-line)',
                  borderRadius: 5,
                  padding: '0 5px',
                  lineHeight: '16px',
                }}
              >
                Ctrl K
              </span>
            </Tooltip>
          }
        />
        <div style={{ flex: 1 }} />
        <Space>
          {linkProgress && (
            <Tag icon={<LinkOutlined />} color="blue">
              {t('header.linkProbe', { checked: linkProgress.checked, total: linkProgress.total })}
            </Tag>
          )}
          {processing > 0 && (
            <Tooltip title={t('header.aiProcessing', { n: processing })}>
              <Tag icon={<RobotOutlined spin />} color="processing">
                {processing}
              </Tag>
            </Tooltip>
          )}
          <Segmented
            value={view}
            onChange={(v) => setView(v as 'list' | 'card')}
            options={[
              { value: 'card', icon: <Tooltip title={t('header.cardView')}><AppstoreOutlined /></Tooltip> },
              { value: 'list', icon: <Tooltip title={t('header.listView')}><UnorderedListOutlined /></Tooltip> },
            ]}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddOpen(true)}>
            {t('header.addBookmark')}
          </Button>
          <Dropdown
            menu={{
              items: [
                { type: 'group', label: t('settings.importGroup'), children: [
                  { key: 'imp-paste', icon: <CopyOutlined />, label: t('header.impPaste') },
                  { key: 'imp-html', icon: <ImportOutlined />, label: t('header.impHtml') },
                  { key: 'imp-json', icon: <ImportOutlined />, label: t('header.impJson') },
                  { key: 'imp-csv', icon: <ImportOutlined />, label: t('header.impCsv') },
                  { key: 'imp-yaml', icon: <ImportOutlined />, label: t('header.impYaml') },
                ]},
                { type: 'divider' },
                { type: 'group', label: t('settings.exportGroup'), children: [
                  { key: 'exp-html', icon: <ExportOutlined />, label: t('header.expHtml') },
                  { key: 'exp-json', icon: <ExportOutlined />, label: t('header.expJson') },
                ]},
              ],
              onClick: ({ key }) => {
                if (key === 'imp-paste') setPasteOpen(true);
                if (key === 'imp-html') doImport('html');
                if (key === 'imp-json') doImport('json');
                if (key === 'imp-csv') doImport('csv');
                if (key === 'imp-yaml') doImport('yaml');
                if (key === 'exp-html') doExport('html');
                if (key === 'exp-json') doExport('json');
              },
            }}
          >
            <Button icon={<ImportOutlined />}>{t('header.importExport')}</Button>
          </Dropdown>
        </Space>
        <WindowControls lang={lang} />
      </div>
      <div className="zc-commandbar">
        <Tooltip title={`${lang === 'zh' ? (siderCollapsed ? '显示侧栏' : '隐藏侧栏') : (siderCollapsed ? 'Show sidebar' : 'Hide sidebar')} (Ctrl+B)`}>
          <Button type="text" aria-label={lang === 'zh' ? '切换侧栏' : 'Toggle sidebar'} aria-pressed={!siderCollapsed} icon={siderCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />} onClick={toggleSider} />
        </Tooltip>
        <span className="zc-workspace-label">{lang === 'zh' ? '工作空间 / 本地知识库' : 'Workspace / Local library'}</span>
        <Space size={6}>
          <Dropdown
            menu={{
              items: [
                { key: 'links', icon: <LinkOutlined />, label: t('header.toolLinks') },
                { key: 'dedupe', icon: <CopyOutlined />, label: t('header.toolDedupe') },
                { key: 'smart', icon: <ThunderboltOutlined />, label: t('header.toolSmart') },
              ],
              onClick: ({ key }) => {
                if (key === 'links') checkLinks();
                if (key === 'dedupe') dedupe();
                if (key === 'smart') setSmartOpen(true);
              },
            }}
          >
            <Tooltip title={t('header.toolsTip')}>
              <Button icon={<ToolOutlined />} />
            </Tooltip>
          </Dropdown>
          <Tooltip title={t('header.aiTip')}>
            <Button icon={<RobotOutlined />} onClick={() => setAiOpen(true)}>{lang === 'zh' ? '收藏助手' : 'Assistant'}</Button>
          </Tooltip>
          <Tooltip title={t('header.graphTip')}>
            <Button
              className={appView === 'graph' ? 'zc-header-btn-active' : undefined}
              aria-pressed={appView === 'graph'}
              icon={<DeploymentUnitOutlined />}
              onClick={() => setAppView(appView === 'graph' ? 'library' : 'graph')}
            />
          </Tooltip>
          <Tooltip title={t('header.statsTip')}>
            <Button
              className={appView === 'stats' ? 'zc-header-btn-active' : undefined}
              aria-pressed={appView === 'stats'}
              icon={<BarChartOutlined />}
              onClick={() => setAppView(appView === 'stats' ? 'library' : 'stats')}
            />
          </Tooltip>
          <Tooltip title={lastSyncAt ? t('header.lastSyncTip', { time: new Date(lastSyncAt).toLocaleString() }) : t('header.syncTip')}>
            <Button icon={<SyncOutlined spin={syncing} />} onClick={doSync} />
          </Tooltip>
          <Tooltip title={license.activated ? t('header.licensedTip', { email: license.email ?? '' }) : t('header.trialTip')}>
            <Badge dot={!license.activated} color="orange">
              <Button
                aria-label={t('settings.tabLicense')}
                className={appView === 'settings' && settingsTab === 'license' ? 'zc-header-btn-active' : undefined}
                aria-pressed={appView === 'settings' && settingsTab === 'license'}
                icon={<SafetyCertificateOutlined />}
                onClick={() => appView === 'settings' && settingsTab === 'license' ? setAppView('library') : openSettings('license')}
                type={license.activated ? 'default' : 'dashed'}
              />
            </Badge>
          </Tooltip>
          <Button
            aria-label={t('settings.title')}
            className={appView === 'settings' ? 'zc-header-btn-active' : undefined}
            aria-pressed={appView === 'settings'}
            icon={<SettingOutlined />}
            onClick={() => appView === 'settings' ? setAppView('library') : openSettings()}
          />
        </Space>
      </div>

      {!license.activated && trial && !trialBannerHidden && (
        <div
          style={{
            background: 'var(--zc-warning-bg)',
            borderBottom: '1px solid var(--zc-warning-line)',
            padding: '4px 16px',
            fontSize: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <SafetyCertificateOutlined style={{ color: '#d48806' }} />
          <span>{t('header.trialBanner')}</span>
          <span style={{ flex: 1 }} />
          <CloseOutlined
            onClick={() => setTrialBannerHidden(true)}
            style={{ cursor: 'pointer', color: '#bfa23a' }}
          />
        </div>
      )}

      <div className="zc-body" style={{ '--zc-sider-w': `${siderW}px`, '--zc-list-w': `${listW}px` } as React.CSSProperties}>
        {!siderCollapsed && <Sidebar />}
        {!siderCollapsed && (
          <Splitter spec={SIDER_PANE} value={siderW} label={lang === 'zh' ? '调整侧栏宽度' : 'Resize sidebar'} onChange={setSiderW} onCommit={(v) => savePane(SIDER_PANE, v, localStorage)} />
        )}
        <main hidden={appView !== 'library'} className={`zc-library-workspace ${previewVisible ? 'has-preview' : ''}`} aria-label={lang === 'zh' ? '收藏工作区' : 'Bookmark workspace'}>
          <section className="zc-list-panel" aria-label={lang === 'zh' ? '收藏列表' : 'Bookmarks'}>
            <ListToolbar onPaste={() => setPasteOpen(true)} onShowPreview={previewAvailable && !previewVisible ? () => setCollapsedPreviewId(null) : undefined} />
            <div
              ref={listScrollRef}
              className="zc-list-scroll"
            >
              <BookmarkPanel
                scrollRef={listScrollRef}
                onAdd={() => setAddOpen(true)}
                onOpenPreview={() => setCollapsedPreviewId(null)}
              />
            </div>
          </section>
          {previewVisible && (
            <Splitter spec={LIST_PANE} value={listW} label={lang === 'zh' ? '调整列表宽度' : 'Resize list'} onChange={setListW} onCommit={(v) => savePane(LIST_PANE, v, localStorage)} />
          )}
          <aside className="zc-preview" hidden={!previewVisible} aria-label={lang === 'zh' ? '收藏详情' : 'Bookmark details'}>
            <WebPreview onClose={closePreview} />
          </aside>
        </main>
        {appView !== 'library' && (
          <Suspense fallback={<section className="zc-app-view zc-app-view-loading"><Spin /></section>}>
            <section className="zc-app-view" aria-label={t(
              appView === 'graph' ? 'graph.title' : appView === 'stats' ? 'stats.title' : 'settings.title',
            )}>
              {appView === 'graph' && <GraphView />}
              {appView === 'stats' && <StatsView />}
              {appView === 'settings' && <SettingsView />}
            </section>
          </Suspense>
        )}
      </div>

      <footer className="zc-statusbar"><span><i className="zc-status-dot" />{lang === 'zh' ? 'SQLite · 本地存储' : 'SQLite · Local storage'}</span><span>{processing > 0 ? `AI · ${processing}` : (lang === 'zh' ? '就绪' : 'Ready')}</span><span style={{ marginLeft: 'auto' }}>Ctrl K · {lang === 'zh' ? '命令面板' : 'Commands'}<span style={{ marginLeft: 18 }}>Ctrl N · {lang === 'zh' ? '新增收藏' : 'New bookmark'}</span></span></footer>
      {externalLinkDragging && <div className="zc-drop-overlay"><span>{t('capture.dropHint')}</span></div>}

      {/* 其余按需弹窗：Onboarding 仍为模态层。 */}
      <Suspense fallback={null}>
        {addOpen && <AddBookmarkModal open onClose={() => setAddOpen(false)} />}
        {cmdOpen && (
          <CommandPalette
            open
            onClose={() => setCmdOpen(false)}
            onAdd={() => setAddOpen(true)}
            onSettings={() => openSettings()}
            onStats={() => setAppView('stats')}
            onGraph={() => setAppView('graph')}
          />
        )}
        {smartOpen && <SmartFolderModal open onClose={() => setSmartOpen(false)} />}
        {aiOpen && <AIPanel open onClose={() => setAiOpen(false)} />}
        {pasteOpen && <PasteImportModal open onClose={() => setPasteOpen(false)} />}
        {onboardOpen && <OnboardingModal open onClose={() => setOnboardOpen(false)} onConfigure={() => openSettings()} />}
      </Suspense>
    </div>
  );
}
