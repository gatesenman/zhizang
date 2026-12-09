import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Input,
  Space,
  Button,
  Switch,
  Slider,
  Tag,
  Tooltip,
  Progress,
  Typography,
  App as AntApp,
  Segmented,
} from 'antd';
import {
  SearchOutlined,
  CloudDownloadOutlined,
  DeleteOutlined,
  AimOutlined,
} from '@ant-design/icons';
import ForceGraph2D from 'react-force-graph-2d';
import type { Bookmark, GraphData, GraphNode, GraphOptions, EmbeddingConfig, SemanticHit } from '@zhicang/shared';
import { useStore } from '../store';
import { ensureModel, embedTexts, embedOne } from '../embedder';
import { useI18n } from '../i18n';
import {
  buildLegend,
  neighbours,
  nodeColor,
  nodeGroup,
  shouldShowLabel,
  truncateLabel,
  type GraphColorBy,
} from '../graph-display';
import { Favicon } from './BookmarkItemParts';
import ViewHeader from './ViewHeader';

const DEFAULT_OPTIONS: GraphOptions = {
  category: true,
  tag: true,
  semantic: true,
  semanticK: 3,
  semanticThreshold: 0.55,
  hubs: true,
};

function graphEndpointId(endpoint: unknown): string {
  if (typeof endpoint === 'string') return endpoint;
  if (endpoint && typeof endpoint === 'object' && 'id' in endpoint) {
    const id = (endpoint as { id?: unknown }).id;
    if (typeof id === 'string') return id;
  }
  return '';
}

function withOpacity(color: string, opacity: number): string {
  const match = color.match(/^rgba?\(([^)]+)\)$/i);
  if (!match) return color;
  const [red, green, blue, alpha = 1] = match[1].split(',').map(Number);
  if (![red, green, blue, alpha].every(Number.isFinite)) return color;
  return `rgba(${red}, ${green}, ${blue}, ${alpha * opacity})`;
}

function nodeRadius(node: GraphNode): number {
  return node.kind === 'bookmark' ? 4 + (node.favorite ? 2 : 0) : 6 + (node.val ?? 0);
}

export default function GraphView(): React.ReactElement {
  const { message } = AntApp.useApp();
  const { t } = useI18n();
  const dark = useStore((s) => s.dark);
  const setAppView = useStore((s) => s.setAppView);
  const categories = useStore((s) => s.categories);
  const fgRef = useRef<any>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const hoverCardRef = useRef<HTMLDivElement | null>(null);

  const [data, setData] = useState<GraphData>({ nodes: [], links: [] });
  const [opts, setOpts] = useState<GraphOptions>(DEFAULT_OPTIONS);
  const [cfg, setCfg] = useState<EmbeddingConfig | null>(null);
  const [status, setStatus] = useState<{ total: number; embedded: number; dim: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [building, setBuilding] = useState(false);
  const [buildPct, setBuildPct] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState<Set<string>>(new Set());
  const [colorBySetting, setColorBySetting] = useState<GraphColorBy | null>(() => {
    const saved = localStorage.getItem('zc-graph-color');
    return saved === 'category' || saved === 'domain' ? saved : null;
  });
  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [legendKey, setLegendKey] = useState<string | null>(null);
  const [pointer, setPointer] = useState({ x: 12, y: 12 });
  const [hoverCardPosition, setHoverCardPosition] = useState({ x: 12, y: 12 });
  const [dims, setDims] = useState({ w: 800, h: 560 });
  const [canvasBg, setCanvasBg] = useState(dark ? '#151820' : '#f6f7fa');
  const [lineColor, setLineColor] = useState(dark ? '#303543' : '#e5e8ef');
  const colorBy = colorBySetting ?? (data.nodes.some((node) => node.kind === 'bookmark' && node.categoryId != null) ? 'category' : 'domain');
  const categoryNames = useMemo(() => new Map(categories.map((category) => [category.id, category.name] as const)), [categories]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [d, st, c] = await Promise.all([
        window.api.graph.data(opts),
        window.api.graph.status(),
        window.api.graph.getConfig(),
      ]);
      setData(d);
      setStatus(st);
      setCfg(c);
    } finally {
      setLoading(false);
    }
  }, [opts]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = (): void => {
      setDims({ w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  // API 构建进度
  useEffect(() => {
    const off = window.api.on('graph:progress', (p: { done: number; total: number }) => {
      setBuildPct(p.total ? Math.round((p.done / p.total) * 100) : null);
    });
    return () => {
      off();
    };
  }, []);

  const doSearch = async (): Promise<void> => {
    const q = query.trim();
    if (!q) {
      setHighlight(new Set());
      return;
    }
    setLoading(true);
    try {
      let hits: SemanticHit[] = [];
      // local 模式且模型已就绪：本地算查询向量后在已存向量内检索
      if (cfg?.mode === 'local' && status && status.embedded > 0) {
        try {
          await ensureModel(cfg.localModel);
          const vec = await embedOne(q);
          hits = await window.api.graph.searchByVector(vec, 30);
        } catch {
          hits = await window.api.graph.search(q, 30);
        }
      } else {
        hits = await window.api.graph.search(q, 30);
      }
      const ids = new Set(hits.filter((h) => h.score > 0.05).map((h) => `b:${h.id}`));
      setHighlight(ids);
      if (ids.size && fgRef.current) {
        setTimeout(() => fgRef.current?.zoomToFit(600, 80, (n: any) => ids.has(n.id)), 100);
      }
      if (!ids.size) message.info(t('graph.noResults'));
    } finally {
      setLoading(false);
    }
  };

  // 构建/重建向量
  const rebuild = async (): Promise<void> => {
    if (!cfg) return;
    setBuilding(true);
    setBuildPct(0);
    try {
      if (cfg.mode === 'api') {
        await window.api.graph.buildApi();
        message.success(t('graph.apiBuilt'));
      } else if (cfg.mode === 'local') {
        const docs = await window.api.graph.docsForEmbedding();
        if (!docs.length) {
          message.info(t('graph.noBookmarksForVec'));
          return;
        }
        message.info(t('graph.loadingLocalModel'));
        await ensureModel(cfg.localModel, (p) => {
          if (p.ratio != null) setBuildPct(Math.round(p.ratio));
        });
        setBuildPct(0);
        const vecs = await embedTexts(
          docs.map((d) => d.text),
          (done, total) => setBuildPct(Math.round((done / total) * 100)),
        );
        await window.api.graph.storeVectors(
          docs.map((d, i) => ({ id: d.id, vec: vecs[i] })),
          `local:${cfg.localModel}`,
        );
        message.success(t('graph.localBuilt'));
      } else {
        message.success(t('graph.tfidfInstant'));
      }
      await loadData();
    } catch (e: any) {
      message.error(t('graph.buildVecFailed', { msg: String(e?.message ?? e) }));
    } finally {
      setBuilding(false);
      setBuildPct(null);
    }
  };

  const stats = useMemo(() => {
    const bm = data.nodes.filter((n) => n.kind === 'bookmark').length;
    return { bm, edges: data.links.length };
  }, [data]);
  const uncategorized = t('graph.uncategorized');
  const otherLabel = t('graph.other');
  const legend = useMemo(
    () => buildLegend(data.nodes, colorBy, categoryNames, uncategorized, otherLabel),
    [data.nodes, colorBy, categoryNames, uncategorized, otherLabel],
  );
  const legendEmphasis = useMemo(() => {
    if (legendKey == null) return null;
    const visibleKeys = new Set(legend.filter((item) => item.key !== 'other').map((item) => item.key));
    const ids = new Set(data.nodes
      .filter((node) => {
        if (node.kind !== 'bookmark') return false;
        const key = nodeGroup(node, colorBy, categoryNames, uncategorized).key;
        return legendKey === 'other' ? !visibleKeys.has(key) : key === legendKey;
      })
      .map((node) => node.id));
    return ids.size ? ids : null;
  }, [data.nodes, legend, legendKey, colorBy, categoryNames, uncategorized]);
  const hoverEmphasis = useMemo(
    () => hoveredNodeId ? new Set([hoveredNodeId, ...neighbours(data.links, hoveredNodeId)]) : null,
    [data.links, hoveredNodeId],
  );
  const emphasisedNodes = hoverEmphasis ?? (highlight.size ? highlight : legendEmphasis);
  const hasHighlight = highlight.size > 0;
  const labelBackground = dark ? 'rgba(21,24,32,0.85)' : 'rgba(255,255,255,0.85)';
  const labelColor = dark ? '#e3e7ef' : '#242c3d';

  useEffect(() => {
    if (legendKey != null && !legend.some((item) => item.key === legendKey)) setLegendKey(null);
  }, [legend, legendKey]);

  useEffect(() => {
    const computed = getComputedStyle(document.body);
    setCanvasBg(computed.getPropertyValue('--zc-canvas').trim() || (dark ? '#151820' : '#f6f7fa'));
    setLineColor(computed.getPropertyValue('--zc-line').trim() || (dark ? '#303543' : '#e5e8ef'));
  }, [dark]);

  useLayoutEffect(() => {
    const canvas = wrapRef.current;
    const card = hoverCardRef.current;
    if (!hoveredNode || !canvas || !card) return;
    const canvasRect = canvas.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const maxX = Math.max(12, canvasRect.width - cardRect.width - 12);
    const maxY = Math.max(12, canvasRect.height - cardRect.height - 12);
    const x = Math.min(Math.max(12, pointer.x + 16), maxX);
    const y = Math.min(Math.max(12, pointer.y + 16), maxY);
    setHoverCardPosition((current) => current.x === x && current.y === y ? current : { x, y });
  }, [hoveredNode, pointer, dims]);

  const changeColorBy = (value: string | number): void => {
    if (value !== 'category' && value !== 'domain') return;
    localStorage.setItem('zc-graph-color', value);
    setColorBySetting(value);
  };

  const onNodeClick = useCallback(async (node: GraphNode): Promise<void> => {
    if (node.kind === 'bookmark' && node.refId != null) {
      try {
        await useStore.getState().revealBookmark(node.refId);
        setAppView('library');
        requestAnimationFrame(() => {
          const element = document.querySelector<HTMLElement>(`[data-bookmark-id="${node.refId}"]`);
          element?.scrollIntoView({ block: 'nearest' });
          element?.focus({ preventScroll: true });
        });
      } catch (error) {
        message.error(String((error as Error)?.message ?? error));
      }
      return;
    }
    if (node.kind === 'category' && node.refId != null) {
      await useStore.getState().setNav({ type: 'category', id: node.refId });
      setAppView('library');
      return;
    }
    if (node.kind === 'tag') {
      const tag = node.id.startsWith('t:') ? node.id.slice(2) : node.label.replace(/^#/, '');
      await useStore.getState().setNav({ type: 'all' });
      if (!(useStore.getState().query.tags ?? []).includes(tag)) {
        await useStore.getState().toggleTagFilter(tag);
      }
      setAppView('library');
    }
  }, [message, setAppView]);

  const onNodeHover = useCallback((node: GraphNode | null) => {
    setHoveredNode(node);
    setHoveredNodeId(node?.id ?? null);
    if (wrapRef.current) wrapRef.current.style.cursor = node ? 'pointer' : '';
  }, []);

  const onCanvasMouseMove = (event: React.MouseEvent<HTMLDivElement>): void => {
    if (!hoveredNode || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    setPointer({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  };

  const paintNode = useCallback(
    (node: any, ctx: CanvasRenderingContext2D, scale: number) => {
      const radius = nodeRadius(node as GraphNode);
      const emphasised = emphasisedNodes?.has(node.id) ?? false;
      ctx.globalAlpha = emphasisedNodes && !emphasised ? 0.15 : 1;
      ctx.beginPath();
      ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
      ctx.fillStyle = nodeColor(node as GraphNode, colorBy);
      ctx.fill();
      if (node.favorite) {
        ctx.lineWidth = 1.2 / scale;
        ctx.strokeStyle = '#faad14';
        ctx.stroke();
      }
      if (node.label && shouldShowLabel({
        kind: node.kind,
        scale,
        bookmarkCount: stats.bm,
        emphasised,
      })) {
        const fontSize = 11 / scale;
        ctx.font = `${node.kind === 'bookmark' ? '400' : '600'} ${fontSize}px -apple-system, "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const text = truncateLabel(node.label);
        const pillWidth = ctx.measureText(text).width + 12;
        const pillHeight = fontSize + 6;
        const pillY = node.y + radius + 3;
        ctx.beginPath();
        ctx.roundRect(node.x - pillWidth / 2, pillY, pillWidth, pillHeight, 4);
        ctx.fillStyle = labelBackground;
        ctx.fill();
        ctx.fillStyle = labelColor;
        ctx.fillText(text, node.x, pillY + pillHeight / 2);
      }
      ctx.globalAlpha = 1;
    },
    [emphasisedNodes, colorBy, stats.bm, labelBackground, labelColor],
  );

  const linkColor = useCallback((link: any): string => {
    let base: string;
    if (link.kind === 'semantic') base = dark ? 'rgba(99,102,241,0.35)' : 'rgba(99,102,241,0.4)';
    else if (link.kind === 'tag') base = dark ? 'rgba(245,158,11,0.25)' : 'rgba(245,158,11,0.35)';
    else base = lineColor;
    if (!emphasisedNodes?.size) return base;
    const source = graphEndpointId(link.source);
    const target = graphEndpointId(link.target);
    const visible = hoveredNodeId
      ? source === hoveredNodeId || target === hoveredNodeId
      : emphasisedNodes.has(source) || emphasisedNodes.has(target);
    return visible ? base : withOpacity(base, 0.15);
  }, [dark, lineColor, emphasisedNodes, hoveredNodeId]);

  const linkWidth = useCallback((link: any): number => {
    const base = link.kind === 'semantic' ? Math.max(0.5, (link.weight || 0.5) * 1.5) : 0.6;
    if (!hoveredNodeId) return base;
    const source = graphEndpointId(link.source);
    const target = graphEndpointId(link.target);
    return source === hoveredNodeId || target === hoveredNodeId ? base * 2 : base;
  }, [hoveredNodeId]);

  const modeLabel = cfg
    ? { lexical: t('graph.modeLexical'), local: t('graph.modeLocal'), api: t('graph.modeApi') }[cfg.mode]
    : '';

  return (
    <>
      <ViewHeader
        title={t('graph.title')}
        onBack={() => setAppView('library')}
        extra={(
          <Space wrap size={8}>
            <Tag color="blue">{t('graph.nBookmarks', { n: stats.bm })}</Tag>
            <Tag>{t('graph.nRelations', { n: stats.edges })}</Tag>
            <Tag color={cfg?.mode === 'lexical' ? 'default' : 'green'}>{modeLabel}</Tag>
            {status && cfg?.mode !== 'lexical' && (
              <Tag color={status.embedded >= status.total && status.total > 0 ? 'green' : 'orange'}>
                {t('graph.vectorNM', { embedded: status.embedded, total: status.total })}
              </Tag>
            )}
          </Space>
        )}
      />
      <div className="zc-graph-toolbar">
        <Space wrap size={10} style={{ width: '100%' }}>
          <Input
            allowClear
            style={{ width: 320 }}
            prefix={<SearchOutlined />}
            placeholder={t('graph.searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onPressEnter={doSearch}
            onClear={() => setHighlight(new Set())}
          />
          <Button type="primary" icon={<SearchOutlined />} loading={loading} onClick={doSearch}>
            {t('graph.searchBtn')}
          </Button>
          {hasHighlight && (
            <Tag color="purple">{t('graph.hitN', { n: highlight.size })}</Tag>
          )}
          <span style={{ flex: 1 }} />
          <Tooltip title={t('graph.relayoutTip')}>
            <Button
              icon={<AimOutlined />}
              onClick={() => fgRef.current?.zoomToFit(600, 60)}
            />
          </Tooltip>
          <Tooltip
            title={
              cfg?.mode === 'lexical'
                ? t('graph.buildTipLexical')
                : t('graph.buildTipOther')
            }
          >
            <Button icon={<CloudDownloadOutlined />} loading={building} onClick={rebuild}>
              {cfg?.mode === 'local' ? t('graph.buildLocal') : cfg?.mode === 'api' ? t('graph.buildApi') : t('graph.rebuild')}
            </Button>
          </Tooltip>
          {cfg?.mode !== 'lexical' && status && status.embedded > 0 && (
            <Tooltip title={t('graph.clearVecTip')}>
              <Button
                icon={<DeleteOutlined />}
                onClick={async () => {
                  await window.api.graph.clearVectors();
                  await loadData();
                }}
              />
            </Tooltip>
          )}
        </Space>
        {buildPct != null && (
          <Progress percent={buildPct} size="small" style={{ marginTop: 8 }} status="active" />
        )}
        <Space wrap size={16} style={{ marginTop: 10 }}>
          <Space size={6}>
            <Typography.Text type="secondary">{t('graph.colorBy')}</Typography.Text>
            <Segmented
              value={colorBy}
              options={[
                { label: t('graph.colorByCategory'), value: 'category' },
                { label: t('graph.colorByDomain'), value: 'domain' },
              ]}
              onChange={changeColorBy}
            />
          </Space>
          <Space size={6}>
            <Switch
              size="small"
              checked={opts.semantic}
              onChange={(v) => setOpts({ ...opts, semantic: v })}
            />
            <Typography.Text type="secondary">{t('graph.semanticEdges')}</Typography.Text>
          </Space>
          <Space size={6}>
            <Switch size="small" checked={opts.category} onChange={(v) => setOpts({ ...opts, category: v })} />
            <Typography.Text type="secondary">{t('graph.category')}</Typography.Text>
          </Space>
          <Space size={6}>
            <Switch size="small" checked={opts.tag} onChange={(v) => setOpts({ ...opts, tag: v })} />
            <Typography.Text type="secondary">{t('graph.tag')}</Typography.Text>
          </Space>
          <Space size={6}>
            <Switch size="small" checked={opts.hubs} onChange={(v) => setOpts({ ...opts, hubs: v })} />
            <Typography.Text type="secondary">{t('graph.hubs')}</Typography.Text>
          </Space>
          <Space size={6} style={{ minWidth: 200 }}>
            <Typography.Text type="secondary">{t('graph.semanticK')}</Typography.Text>
            <Slider
              style={{ width: 110 }}
              min={1}
              max={8}
              value={opts.semanticK}
              onChange={(v) => setOpts({ ...opts, semanticK: v as number })}
            />
            <Tag>{opts.semanticK}</Tag>
          </Space>
        </Space>
      </div>

      <div
        ref={wrapRef}
        className="zc-graph-canvas"
        style={{ background: 'var(--zc-canvas)' }}
        onMouseMove={onCanvasMouseMove}
        onMouseLeave={() => onNodeHover(null)}
      >
        {data.nodes.length === 0 ? (
          <div className="zc-graph-empty">
            {loading ? t('graph.loadingGraph') : t('graph.emptyGraph')}
          </div>
        ) : (
          <ForceGraph2D
            ref={fgRef}
            width={dims.w}
            height={dims.h}
            graphData={data}
            backgroundColor={canvasBg}
            nodeId="id"
            nodeLabel={() => ''}
            nodeRelSize={4}
            nodeCanvasObject={paintNode}
            nodePointerAreaPaint={(node: any, color: string, ctx: CanvasRenderingContext2D) => {
              const r = nodeRadius(node as GraphNode) + 2;
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
              ctx.fill();
            }}
            linkColor={linkColor}
            linkWidth={linkWidth}
            linkDirectionalParticles={0}
            cooldownTicks={120}
            onNodeClick={onNodeClick}
            onNodeHover={onNodeHover}
            onEngineStop={() => {
              if (!hasHighlight) fgRef.current?.zoomToFit(400, 40);
            }}
          />
        )}
        {legend.length > 0 && (
          <div className="zc-graph-legend" onMouseEnter={() => onNodeHover(null)}>
            {legend.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`zc-graph-legend-row${legendKey === item.key ? ' active' : ''}`}
                aria-pressed={legendKey === item.key}
                onClick={() => setLegendKey((current) => current === item.key ? null : item.key)}
              >
                <span className="zc-graph-legend-dot" style={{ backgroundColor: item.color }} />
                <span className="zc-graph-legend-label">{item.label}</span>
                <span className="zc-graph-legend-count">{item.count}</span>
              </button>
            ))}
          </div>
        )}
        {hoveredNode && (
          <div
            ref={hoverCardRef}
            className="zc-graph-card"
            style={{ left: hoverCardPosition.x, top: hoverCardPosition.y }}
          >
            {hoveredNode.kind === 'bookmark' ? (
              <>
                <div className="zc-graph-card-main">
                  <Favicon
                    b={{
                      url: hoveredNode.domain ? `https://${hoveredNode.domain}` : '',
                      favicon: null,
                    } as Bookmark}
                    size={28}
                  />
                  <div className="zc-graph-card-copy">
                    <div className="zc-graph-card-title">{hoveredNode.label}</div>
                    <div className="zc-graph-card-domain">{hoveredNode.domain || '—'}</div>
                    <div className="zc-graph-card-group">{hoveredNode.categoryId != null ? categoryNames.get(hoveredNode.categoryId) ?? uncategorized : uncategorized}</div>
                  </div>
                </div>
                {!!hoveredNode.tags?.length && (
                  <div className="zc-graph-card-tags">
                    {hoveredNode.tags.slice(0, 4).map((tag, index) => (
                      <span key={`${tag}-${index}`} className="zc-graph-card-tag">{tag}</span>
                    ))}
                  </div>
                )}
                <div className="zc-graph-card-hint">{t('graph.openHint')}</div>
              </>
            ) : (
              <>
                <div className="zc-graph-card-title">{hoveredNode.label}</div>
                <div className="zc-graph-card-domain">
                  {t('graph.bookmarkCount', { n: neighbours(data.links, hoveredNode.id).size })}
                </div>
                <div className="zc-graph-card-hint">{t('graph.filterHint')}</div>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
