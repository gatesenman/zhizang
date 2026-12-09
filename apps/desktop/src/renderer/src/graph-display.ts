import type { GraphNode } from '@zhicang/shared';
import { tagColor } from './util';

export type GraphColorBy = 'category' | 'domain';

export interface GraphLegendItem {
  key: string;
  label: string;
  color: string;
  count: number;
}

export function nodeGroup(
  node: GraphNode,
  colorBy: GraphColorBy,
  categoryNames: Map<number, string>,
  uncategorized: string,
): { key: string; label: string } {
  if (node.kind === 'tag') return { key: 'tag', label: node.label };
  if (node.kind === 'category') {
    const id = node.refId;
    return id == null
      ? { key: 'none', label: uncategorized }
      : { key: `c:${id}`, label: categoryNames.get(id) ?? node.label };
  }
  if (colorBy === 'domain') {
    return node.domain
      ? { key: `d:${node.domain}`, label: node.domain }
      : { key: 'none', label: uncategorized };
  }
  return node.categoryId == null
    ? { key: 'none', label: uncategorized }
    : { key: `c:${node.categoryId}`, label: categoryNames.get(node.categoryId) ?? uncategorized };
}

export function nodeColor(node: GraphNode, colorBy: GraphColorBy): string {
  if (node.kind !== 'bookmark' || colorBy === 'category') return node.color ?? '#94a3b8';
  return tagColor(node.domain ?? '');
}

export function buildLegend(
  nodes: GraphNode[],
  colorBy: GraphColorBy,
  categoryNames: Map<number, string>,
  uncategorized: string,
  other: string,
): GraphLegendItem[] {
  const groups = new Map<string, GraphLegendItem>();
  for (const node of nodes) {
    if (node.kind !== 'bookmark') continue;
    const group = nodeGroup(node, colorBy, categoryNames, uncategorized);
    const current = groups.get(group.key);
    if (current) current.count += 1;
    else groups.set(group.key, { ...group, color: nodeColor(node, colorBy), count: 1 });
  }

  const sorted = [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  if (sorted.length <= 8) return sorted;
  const remainder = sorted.slice(8);
  return [
    ...sorted.slice(0, 8),
    { key: 'other', label: other, color: '#94a3b8', count: remainder.reduce((sum, group) => sum + group.count, 0) },
  ];
}

export function shouldShowLabel({
  kind,
  scale,
  bookmarkCount,
  emphasised,
}: {
  kind: GraphNode['kind'];
  scale: number;
  bookmarkCount: number;
  emphasised: boolean;
}): boolean {
  return kind !== 'bookmark' || emphasised || bookmarkCount <= 150 || scale >= 1.4;
}

export function truncateLabel(label: string, max = 16): string {
  const chars = Array.from(label);
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : label;
}

type LinkEndpoint = string | { id: string };

export function neighbours(
  links: readonly { source: LinkEndpoint; target: LinkEndpoint }[],
  id: string,
): Set<string> {
  const result = new Set<string>();
  const endpointId = (endpoint: LinkEndpoint): string => typeof endpoint === 'string' ? endpoint : endpoint.id;
  for (const link of links) {
    const source = endpointId(link.source);
    const target = endpointId(link.target);
    if (source === id && target !== id) result.add(target);
    if (target === id && source !== id) result.add(source);
  }
  return result;
}
