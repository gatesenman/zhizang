import React, { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Input, Button, Segmented, Space, Dropdown, Tooltip, Tag, App as AntApp } from 'antd';
import {
  PlusOutlined,
  SettingOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  ImportOutlined,
  ExportOutlined,
  SearchOutlined,
  BulbOutlined,
  RobotOutlined,
  SyncOutlined,
  BarChartOutlined,
  ToolOutlined,
  ThunderboltOutlined,
  LinkOutlined,
  CopyOutlined,
  DeploymentUnitOutlined,
  GlobalOutlined,
} from '@ant-design/icons';
import Sidebar from './components/Sidebar';
import BookmarkPanel from './components/BookmarkPanel';
import ListToolbar from './components/ListToolbar';
import WebPreview from './components/WebPreview';
import { useStore } from './store';
import { libraryPreviewState } from './library-presentation';
import { createDebounced } from './workflow';
import { cleanIpcError } from './util';
import { useI18n } from './i18n';

// 弹窗/面板按需懒加载：仅在打开时才加载对应代码块，缩小启动主包、加快冷启动。
// 其中 GraphModal 依赖较重的 react-force-graph-2d（含 d3），收益最明显。
const SettingsModal = lazy(() => import('./components/SettingsModal'));
const AddBookmarkModal = lazy(() => import('./components/AddBookmarkModal'));
const CommandPalette = lazy(() => import('./components/CommandPalette'));
const StatsModal = lazy(() => import('./components/StatsModal'));
const SmartFolderModal = lazy(() => import('./components/SmartFolderModal'));
const AIPanel = lazy(() => import('./components/AIPanel'));
const GraphModal = lazy(() => import('./components/GraphModal'));
const PasteImportModal = lazy(() => import('./components/PasteImportModal'));
const OnboardingModal = lazy(() => import('./components/OnboardingModal'));

export default function App(): React.ReactElement {
  const { message, modal } = AntApp.useApp();
  const { t, lang, setLang } = useI18n();
  const init = useStore((s) => s.init);
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const setQuery = useStore((s) => s.setQuery);
  const toggleDark = useStore((s) => s.toggleDark);
  const dark = useStore((s) => s.dark);
  const aiStatus = useStore((s) => s.aiStatus);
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [smartOpen, setSmartOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [graphOpen, setGraphOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const selectedId = useStore((s) => s.selectedId);
  const bookmarks = useStore((s) => s.bookmarks);
  const [collapsedPreviewId, setCollapsedPreviewId] = useState<number | null>(null);
  const { available: previewAvailable, visible: previewVisible } = libraryPreviewState(selectedId, bookmarks.map((b) => b.id), collapsedPreviewId);
  const closePreview = (): void => {
    setCollapsedPreviewId(selectedId);
    // Keep the panel mounted: pending note saves and the webview survive collapsing.
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-bookmark-id="${selectedId}"] .zc-bookmark-title`)?.focus({ preventScroll: true }));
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
  const queryKeyword = useStore((s) => s.query.keyword);
  useEffect(() => { setKeyword(queryKeyword ?? ''); }, [queryKeyword]);
  const applyKeyword = useMemo(() => createDebounced((value: string) => { void useStore.getState().setQuery({ keyword: value }); }, 300), []);
  useEffect(() => () => applyKeyword.cancel(), [applyKeyword]);
  const [linkProgress, setLinkProgress] = useState<{ checked: number; total: number } | null>(null);

  useEffect(() => {
    init()
      .then(() => window.api.settings.get('onboarded'))
      .then((value) => setOnboardOpen(value !== '1'))
      .catch((e) => setInitError(cleanIpcError(e)))
      .finally(() => setInitializing(false));
    const offUpd = window.api.on('bookmark:updated', (b) => {
      applyUpdatedBookmark(b);
      void loadTags();
      void loadCategories();
      void loadBookmarks();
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
    const offChanged = window.api.on('bookmarks:changed', () => {
      void loadBookmarks();
      void loadCategories();
      void loadTags();
    });
    return () => {
      offUpd();
      offAi();
      offToast();
      offLinks();
      offChanged();
    };
    // 仅挂载时初始化一次（注册 IPC 监听），依赖刻意留空。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dialogOpen = onboardOpen || settingsOpen || addOpen || cmdOpen || statsOpen || smartOpen || aiOpen || graphOpen || pasteOpen;
  const dialogTrigger = useRef<HTMLElement | null>(null);
  const wasDialogOpen = useRef(false);
  useLayoutEffect(() => {
    if (dialogOpen) {
      dialogTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    } else if (wasDialogOpen.current) {
      const trigger = dialogTrigger.current;
      const destination = trigger?.isConnected && trigger.closest('.zc-shell') ? trigger : document.getElementById('zc-search');
      destination?.focus({ preventScroll: true });
      dialogTrigger.current = null;
    }
    wasDialogOpen.current = dialogOpen;
  }, [dialogOpen]);
  useEffect(() => {
    if (initializing || initError || dialogOpen) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.repeat || e.isComposing || !(e.ctrlKey || e.metaKey)) return;
      if (e.target instanceof HTMLElement && e.target.closest('.zc-note-editor, [role="dialog"], [role="alertdialog"]')) return;
      if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen(true);
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setAddOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [initializing, initError, dialogOpen]);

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
    try {
      const res: any = await fnMap[kind]();
      if (!res) return;
      if (kind === 'yaml') message.success(t('header.importedCategories', { n: res.created }));
      else message.success(t('header.importDone', { imported: res.imported, skipped: res.skipped }));
      await Promise.all([loadBookmarks(), loadCategories(), loadTags()]);
    } catch (e) { message.error(cleanIpcError(e)); }
  };

  const doExport = async (kind: 'html' | 'json'): Promise<void> => {
    try {
      const path = await (kind === 'html' ? window.api.io.exportHtml() : window.api.io.exportJson());
      if (path) message.success(t('header.exportedTo', { path }));
    } catch (e) { message.error(cleanIpcError(e)); }
  };

  const checkLinks = async (): Promise<void> => {
    message.info(t('header.checkLinksStart'));
    try {
      const res: any = await window.api.links.checkAll();
      await loadBookmarks();
      message.success(t('header.checkLinksDone', { dead: res?.dead ?? 0, checked: res?.checked ?? 0 }));
    } catch (e) { message.error(cleanIpcError(e)); }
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
        try {
          const result = await window.api.dup.merge() as { merged?: number; trashedIds?: number[] } | number;
          const removed = typeof result === 'number' ? result : (result?.merged ?? 0);
          const trashedIds = typeof result === 'number' ? [] : (result?.trashedIds ?? []);
          if (trashedIds.length) useStore.getState().rememberTrashUndo(trashedIds);
          await Promise.all([loadBookmarks(), loadTrashCount()]);
          if (trashedIds.length) {
            message.success({
              duration: 6,
              content: (
                <span>
                  {t('header.dupMerged', { n: removed })}{' '}
                  <Button type="link" size="small" onClick={() => {
                    void useStore.getState().undoLastTrash().then((ok) => { if (ok) message.success(t('header.dupUndone')); }).catch((e) => message.error(cleanIpcError(e)));
                  }}>{t('common.undo')}</Button>
                </span>
              ),
            });
          } else {
            message.success(t('header.dupMerged', { n: removed }));
          }
        } catch (e) { message.error(cleanIpcError(e)); }
      },
    });
  };

  const doSync = async (): Promise<void> => {
    try {
      const r = await runSync();
      if (r) message.success(t('header.syncDone', { pushed: r.pushed, pulled: r.pulled }));
    } catch (e) { message.error(cleanIpcError(e)); }
  };

  const openBookmark = async (id: number): Promise<void> => {
    await useStore.getState().revealBookmark(id);
    setCollapsedPreviewId(null);
  };

  if (initializing || initError) return <div className="zc-startup"><div className="zc-logo-badge">智</div><h2>{initError ? '启动失败' : '正在打开知识库…'}</h2>{initError && <><p>{initError}</p><Button onClick={() => window.location.reload()}>重新加载</Button></>}</div>;


  const processing = (aiStatus.counts.processing ?? 0) + (aiStatus.counts.pending ?? 0);

  return (
    <div
      className={`zc-shell ${dark ? 'zc-dark' : ''}`}
      ref={(node) => { if (node) node.inert = onboardOpen; }}
    >
      <div className="zc-header">
        <div className="zc-logo">
          <span className="zc-logo-badge">智</span>
          <span>{t('header.appName')}</span>
        </div>
        <Input
          id="zc-search"
          allowClear
          prefix={<SearchOutlined />}
          placeholder={t('header.searchPlaceholder')}
          style={{ maxWidth: 420 }}
          value={keyword}
          aria-label={lang === 'zh' ? '搜索收藏' : 'Search bookmarks'}
          onChange={(e) => { setKeyword(e.target.value); applyKeyword(e.target.value); }}
          onPressEnter={() => { applyKeyword.flush(); }}
          onClear={() => { applyKeyword.cancel(); void setQuery({ keyword: '' }); }}
          suffix={
            <Tooltip title={t('header.cmdTip')} trigger={['hover', 'focus']}>
              <button
                type="button"
                className="zc-command-shortcut"
                aria-label={t('header.cmdTip')}
                aria-keyshortcuts="Control+K Meta+K"
                onClick={() => setCmdOpen(true)}
              >
                {navigator.platform.startsWith('Mac') ? '⌘ K' : 'Ctrl K'}
              </button>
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
            aria-label={lang === 'zh' ? '收藏视图' : 'Bookmark view'}
            value={view}
            onChange={(v) => setView(v as 'list' | 'card')}
            options={[
              { value: 'card', title: t('header.cardView'), icon: <AppstoreOutlined aria-hidden="true" />, label: <span className="zc-visually-hidden">{t('header.cardView')}</span> },
              { value: 'list', title: t('header.listView'), icon: <UnorderedListOutlined aria-hidden="true" />, label: <span className="zc-visually-hidden">{t('header.listView')}</span> },
            ]}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddOpen(true)}>
            {t('header.addBookmark')}
          </Button>
          <Dropdown
            trigger={['click']}
            autoFocus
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
            <Button aria-haspopup="menu" icon={<ImportOutlined />}>{t('header.importExport')}</Button>
          </Dropdown>
        </Space>
      </div>
      <div className="zc-commandbar">
        <span className="zc-workspace-label">{lang === 'zh' ? '工作空间 / 本地知识库' : 'Workspace / Local library'}</span>
        <Space size={6}>
          <Dropdown
            trigger={['click']}
            autoFocus
            menu={{
              items: [
                { key: 'links', icon: <LinkOutlined />, label: t('header.toolLinks') },
                { key: 'dedupe', icon: <CopyOutlined />, label: t('header.toolDedupe') },
                { key: 'smart', icon: <ThunderboltOutlined />, label: t('header.toolSmart') },
              ],
              onClick: ({ key }) => {
                if (key === 'links') checkLinks();
                if (key === 'dedupe') void dedupe().catch((e) => message.error(cleanIpcError(e)));
                if (key === 'smart') setSmartOpen(true);
              },
            }}
          >
            <Button aria-haspopup="menu" aria-label={t('header.toolsTip')} title={t('header.toolsTip')} icon={<ToolOutlined />} />
          </Dropdown>
          <Tooltip title={t('header.aiTip')}>
            <Button icon={<RobotOutlined />} onClick={() => setAiOpen(true)}>{lang === 'zh' ? '收藏助手' : 'Assistant'}</Button>
          </Tooltip>
          <Tooltip title={t('header.graphTip')} trigger={['hover', 'focus']}>
            <Button aria-label={t('header.graphTip')} icon={<DeploymentUnitOutlined />} onClick={() => setGraphOpen(true)} />
          </Tooltip>
          <Tooltip title={t('header.statsTip')} trigger={['hover', 'focus']}>
            <Button aria-label={t('header.statsTip')} icon={<BarChartOutlined />} onClick={() => setStatsOpen(true)} />
          </Tooltip>
          <Tooltip title={lastSyncAt ? t('header.lastSyncTip', { time: new Date(lastSyncAt).toLocaleString() }) : t('header.syncTip')} trigger={['hover', 'focus']}>
            <Button aria-label={t('header.syncTip')} aria-busy={syncing} loading={syncing} icon={<SyncOutlined />} onClick={doSync} />
          </Tooltip>
          <Tooltip title={t('header.darkTip')} trigger={['hover', 'focus']}>
            <Button aria-label={t('header.darkMode')} aria-pressed={dark} icon={<BulbOutlined />} onClick={toggleDark} />
          </Tooltip>
          <Tooltip title={t('header.langTip')}>
            <Button aria-label={lang === 'zh' ? 'Switch to English' : '切换到中文'} icon={<GlobalOutlined />} onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}>
              {lang === 'zh' ? 'EN' : '中'}
            </Button>
          </Tooltip>
          <Button aria-label={t('header.settings')} title={t('header.settings')} icon={<SettingOutlined />} onClick={() => setSettingsOpen(true)} />
        </Space>
      </div>


      <div className="zc-body">
        <Sidebar />
        <main className={`zc-library-workspace ${previewVisible ? 'has-preview' : ''}`} aria-label={lang === 'zh' ? '收藏工作区' : 'Bookmark workspace'}>
          <section className="zc-list-panel" aria-label={lang === 'zh' ? '收藏列表' : 'Bookmarks'}>
            <ListToolbar onPaste={() => setPasteOpen(true)} onShowPreview={previewAvailable && !previewVisible ? () => setCollapsedPreviewId(null) : undefined} />
            <div className="zc-list-scroll">
              <BookmarkPanel onAdd={() => setAddOpen(true)} onOpenPreview={() => setCollapsedPreviewId(null)} />
            </div>
          </section>
          <aside className="zc-preview" hidden={!previewVisible} aria-label={lang === 'zh' ? '收藏详情' : 'Bookmark details'}>
            <WebPreview onClose={closePreview} />
          </aside>
        </main>
      </div>

      <footer className="zc-statusbar"><span><i className="zc-status-dot" />{lang === 'zh' ? 'SQLite · 本地存储' : 'SQLite · Local storage'}</span><span>{processing > 0 ? `AI · ${processing}` : (lang === 'zh' ? '就绪' : 'Ready')}</span><span style={{ marginLeft: 'auto' }}>Ctrl K · {lang === 'zh' ? '命令面板' : 'Commands'}<span style={{ marginLeft: 18 }}>Ctrl N · {lang === 'zh' ? '新增收藏' : 'New bookmark'}</span></span></footer>

      {/* 懒加载弹窗：仅在打开时挂载，关闭即卸载；fallback=null 不打断主界面 */}
      <Suspense fallback={null}>
        {settingsOpen && <SettingsModal open onClose={() => setSettingsOpen(false)} />}
        {addOpen && <AddBookmarkModal open onClose={() => setAddOpen(false)} />}
        {cmdOpen && (
          <CommandPalette
            open
            onClose={() => setCmdOpen(false)}
            onAdd={() => setAddOpen(true)}
            onSettings={() => setSettingsOpen(true)}
            onStats={() => setStatsOpen(true)}
            onOpenPreview={() => setCollapsedPreviewId(null)}
          />
        )}
        {statsOpen && <StatsModal open onClose={() => setStatsOpen(false)} onOpenBookmark={openBookmark} />}
        {smartOpen && <SmartFolderModal open onClose={() => setSmartOpen(false)} />}
        {aiOpen && <AIPanel open onClose={() => setAiOpen(false)} onOpenBookmark={openBookmark} />}
        {graphOpen && <GraphModal open onClose={() => setGraphOpen(false)} onOpenBookmark={openBookmark} />}
        {pasteOpen && <PasteImportModal open onClose={() => setPasteOpen(false)} />}
        {onboardOpen && <OnboardingModal open onClose={() => setOnboardOpen(false)} onConfigure={() => setSettingsOpen(true)} />}
      </Suspense>
    </div>
  );
}
