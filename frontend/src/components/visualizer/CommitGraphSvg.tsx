import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import * as d3 from 'd3';
import { GitCommit as GitCommitIcon, GitBranch, Tag, Eye, EyeOff, ZoomIn, ZoomOut, RotateCcw, ArrowRightLeft } from 'lucide-react';
import { getHeadCommitId, getReachableCommitIds } from '@/engine/repoHelpers';
import type { GitCommit, GitRepoState } from '@/engine/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface PositionedCommit {
  commit: GitCommit;
  x: number;
  y: number;
  lane: number;
  reachable: boolean;
  branches: string[];
  remoteBranches: string[];
  tags: string[];
  isHead: boolean;
}

interface CommitGraphSvgProps {
  state: GitRepoState;
  selectedCommitId?: string | null;
  onSelectCommit?: (commit: GitCommit) => void;
  height?: number;
  compact?: boolean;
  title?: string;
}

const LANE_COLORS = [
  'var(--git-orange)',
  'var(--git-blue)',
  'var(--git-green)',
  'var(--git-purple)',
  'var(--git-yellow)',
];

export function CommitGraphSvg({
  state,
  selectedCommitId,
  onSelectCommit,
  height = 380,
  compact = false,
  title = 'Interactive Git Commit Graph',
}: CommitGraphSvgProps) {
  const [zoom, setZoom] = useState(1);
  const [showDangling, setShowDangling] = useState(true);
  const [vertical, setVertical] = useState(false);

  const layout = useMemo(() => {
    const reachableSet = getReachableCommitIds(state);
    const commits = Object.values(state.objects.commits)
      .filter((c) => showDangling || reachableSet.has(c.id))
      .sort((a, b) => (a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0));

    if (commits.length === 0) {
      return { nodes: [] as PositionedCommit[], edges: [] as { from: PositionedCommit; to: PositionedCommit; isMergeEdge: boolean }[], width: 640, height: 220 };
    }

    const headId = getHeadCommitId(state);

    // Assign lanes: main/first-parent chain gets lane 0, branches diverge to lane 1+
    const laneMap = new Map<string, number>();
    const mainTip = state.branches[state.config.defaultBranch] ?? state.branches['main'] ?? commits[commits.length - 1]?.id;
    let curr: string | undefined = mainTip;
    while (curr && state.objects.commits[curr]) {
      laneMap.set(curr, 0);
      curr = state.objects.commits[curr].parents[0];
    }

    let nextLane = 1;
    const branchLaneCache = new Map<string, number>();
    for (const [bName, tipId] of Object.entries(state.branches)) {
      if (bName === 'main' || bName === state.config.defaultBranch) continue;
      let cursor: string | undefined = tipId;
      let assignedLane: number | null = null;
      while (cursor && !laneMap.has(cursor) && state.objects.commits[cursor]) {
        if (assignedLane === null) {
          assignedLane = branchLaneCache.get(bName) ?? nextLane++;
          branchLaneCache.set(bName, assignedLane);
        }
        laneMap.set(cursor, assignedLane);
        cursor = state.objects.commits[cursor].parents[0];
      }
    }

    for (const c of commits) {
      if (!laneMap.has(c.id)) {
        laneMap.set(c.id, reachableSet.has(c.id) ? nextLane++ : Math.max(1, nextLane));
      }
    }

    const colSpacing = compact ? 110 : 140;
    const rowSpacing = compact ? 64 : 76;
    const padX = 76;
    const padY = 68;

    const nodes: PositionedCommit[] = commits.map((commit, idx) => {
      const lane = laneMap.get(commit.id) ?? 0;
      const branches = Object.entries(state.branches)
        .filter(([, cid]) => cid === commit.id)
        .map(([name]) => name);
      const remoteBranches = Object.entries(state.remoteBranches)
        .filter(([, cid]) => cid === commit.id)
        .map(([name]) => name);
      const tags = Object.values(state.tags)
        .filter((t) => t.targetId === commit.id)
        .map((t) => t.name);

      return {
        commit,
        x: vertical ? 110 + lane * (compact ? 110 : 130) : padX + idx * colSpacing,
        y: vertical ? padY + idx * (compact ? 68 : 78) : padY + lane * rowSpacing,
        lane,
        reachable: reachableSet.has(commit.id),
        branches,
        remoteBranches,
        tags,
        isHead: headId === commit.id,
      };
    });

    const nodeById = new Map(nodes.map((n) => [n.commit.id, n]));
    const edges: { from: PositionedCommit; to: PositionedCommit; isMergeEdge: boolean }[] = [];
    for (const node of nodes) {
      node.commit.parents.forEach((pId, pIdx) => {
        const parentNode = nodeById.get(pId);
        if (parentNode) {
          edges.push({ from: parentNode, to: node, isMergeEdge: pIdx > 0 });
        }
      });
    }

    const maxLane = Math.max(0, ...nodes.map((n) => n.lane));
    const width = vertical
      ? Math.max(520, 180 + maxLane * (compact ? 110 : 130) + 180)
      : Math.max(640, padX * 2 + (commits.length - 1) * colSpacing + 120);
    const totalHeight = vertical
      ? Math.max(height, padY * 2 + (commits.length - 1) * (compact ? 68 : 78) + 80)
      : Math.max(height, padY * 2 + maxLane * rowSpacing + 60);

    return { nodes, edges, width, height: totalHeight };
  }, [state, compact, height, showDangling, vertical]);

  const linkGen = (vertical
    ? d3.linkVertical<{ source: [number, number]; target: [number, number] }, [number, number]>()
    : d3.linkHorizontal<{ source: [number, number]; target: [number, number] }, [number, number]>()
  )
    .x((d) => d[0])
    .y((d) => d[1]);

  if (!state.initialized) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/40 p-8 text-center">
        <GitBranch className="w-8 h-8 mx-auto mb-2 text-[var(--text-muted)]" aria-hidden="true" />
        <p className="text-sm font-medium">Repository not initialized yet</p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Run <code className="text-[var(--git-orange)]">git init</code> and make a commit to render the commit DAG.
        </p>
      </div>
    );
  }

  if (layout.nodes.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/40 p-8 text-center">
        <GitCommitIcon className="w-8 h-8 mx-auto mb-2 text-[var(--git-orange)]" aria-hidden="true" />
        <p className="text-sm font-medium">
          Initialized on unborn branch <code>{state.HEAD.type === 'unborn' ? state.HEAD.ref : 'main'}</code>
        </p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Stage a file with <code>git add</code> and run <code>git commit -m &quot;Initial commit&quot;</code> to create the root commit node.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-default)] bg-[var(--bg-elevated)]/60">
        <div className="flex items-center gap-2">
          <GitCommitIcon className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {title}
          </span>
          <Badge tone="neutral">{layout.nodes.length} commits</Badge>
          {state.HEAD.type === 'detached' && <Badge tone="red">Detached HEAD</Badge>}
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant={vertical ? 'primary' : 'ghost'}
            onClick={() => setVertical((v) => !v)}
            title="Toggle horizontal/vertical DAG layout"
            aria-label="Toggle DAG orientation"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{vertical ? 'Vertical' : 'Horizontal'}</span>
          </Button>
          <Button
            size="sm"
            variant={showDangling ? 'ghost' : 'outline'}
            onClick={() => setShowDangling((s) => !s)}
            title="Show/hide unreachable dangling commits"
            aria-label="Toggle unreachable commits"
          >
            {showDangling ? <Eye className="w-3.5 h-3.5" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}
            aria-label="Zoom out graph"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
          <span className="text-xs font-mono text-[var(--text-secondary)] w-11 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
            aria-label="Zoom in graph"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setZoom(1)} aria-label="Reset zoom">
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="overflow-auto" style={{ maxHeight: `${height}px` }}>
        <svg
          role="img"
          aria-label={`${title} showing ${layout.nodes.length} commits`}
          width={layout.width * zoom}
          height={layout.height * zoom}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="block select-none"
        >
          <title>{title}</title>
          <defs>
            <marker
              id="arrow-parent"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--border-strong)" />
            </marker>
          </defs>

          {/* Subtle lane guidelines */}
          {!vertical &&
            Array.from(new Set(layout.nodes.map((n) => n.lane))).map((lane) => (
              <line
                key={`lane-${lane}`}
                x1={24}
                x2={layout.width - 24}
                y1={68 + lane * (compact ? 64 : 76)}
                y2={68 + lane * (compact ? 64 : 76)}
                stroke="var(--border-default)"
                strokeDasharray="4 6"
                strokeWidth={1}
                opacity={0.65}
              />
            ))}

          {/* Parent -> Child edges */}
          {layout.edges.map((edge) => {
            const d =
              linkGen({
                source: [edge.from.x, edge.from.y],
                target: [edge.to.x, edge.to.y],
              }) ?? '';
            const color = LANE_COLORS[edge.to.lane % LANE_COLORS.length];
            return (
              <motion.path
                key={`${edge.from.commit.id}-${edge.to.commit.id}`}
                d={d}
                fill="none"
                stroke={edge.to.reachable ? color : 'var(--text-muted)'}
                strokeWidth={edge.isMergeEdge ? 2 : 2.5}
                strokeDasharray={edge.isMergeEdge || !edge.to.reachable ? '5 4' : undefined}
                opacity={edge.to.reachable ? 0.85 : 0.45}
                initial={{ pathLength: 0.4, opacity: 0.3 }}
                animate={{ pathLength: 1, opacity: edge.to.reachable ? 0.85 : 0.45 }}
                transition={{ duration: 0.35 }}
              />
            );
          })}

          {/* Commit nodes */}
          {layout.nodes.map((node) => {
            const color = LANE_COLORS[node.lane % LANE_COLORS.length];
            const isSelected = selectedCommitId === node.commit.id;
            const r = node.isHead ? 18 : 15;
            const labelY = node.y + 34;

            const bisect = state.bisectState;
            const isBisectGood = Boolean(bisect?.active && bisect.goodIds.includes(node.commit.id));
            const isBisectBad = Boolean(bisect?.active && bisect.badId === node.commit.id);
            const isBisectCulprit = Boolean(bisect?.active && bisect.culpritId === node.commit.id);
            const isBisectCurrent = Boolean(bisect?.active && bisect.currentId === node.commit.id && !isBisectCulprit);

            return (
              <g
                key={node.commit.id}
                transform={`translate(${node.x}, ${node.y})`}
                onClick={() => onSelectCommit?.(node.commit)}
                className="cursor-pointer"
                tabIndex={0}
                role="button"
                aria-label={`Commit ${node.commit.shortId}: ${node.commit.message}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCommit?.(node.commit);
                  }
                }}
              >
                {/* Bisect state ring */}
                {(isBisectGood || isBisectBad || isBisectCulprit || isBisectCurrent) && (
                  <circle
                    r={28}
                    fill="none"
                    stroke={
                      isBisectGood
                        ? 'var(--git-green)'
                        : isBisectCurrent
                          ? 'var(--git-yellow)'
                          : 'var(--git-red)'
                    }
                    strokeWidth={2.5}
                    strokeDasharray={isBisectCurrent ? '4 3' : undefined}
                  />
                )}

                {/* HEAD pulse halo */}
                {node.isHead && (
                  <circle
                    r={24}
                    fill="none"
                    stroke="var(--git-orange)"
                    strokeWidth={2}
                    strokeDasharray="3 3"
                    opacity={0.8}
                  />
                )}

                {isSelected && (
                  <circle r={26} fill="var(--git-orange-soft)" stroke="var(--git-orange)" strokeWidth={1.5} />
                )}

                <motion.circle
                  r={r}
                  fill={node.reachable ? 'var(--bg-surface)' : 'var(--bg-elevated)'}
                  stroke={node.reachable ? color : 'var(--text-muted)'}
                  strokeWidth={3}
                  strokeDasharray={node.reachable ? undefined : '3 2'}
                  initial={{ scale: 0.7 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 22 }}
                />

                <text
                  textAnchor="middle"
                  dy="0.35em"
                  fontSize="9.5"
                  fontFamily="var(--font-mono)"
                  fontWeight="600"
                  fill="var(--text-primary)"
                >
                  {node.commit.shortId.slice(0, 5)}
                </text>

                {/* Branch & HEAD labels above node */}
                <g transform="translate(0, -30)">
                  {node.isHead && (
                    <g transform={`translate(0, ${node.branches.length > 0 ? -20 : 0})`}>
                      <rect
                        x={-28}
                        y={-11}
                        width={56}
                        height={18}
                        rx={5}
                        fill="var(--git-orange)"
                      />
                      <text
                        textAnchor="middle"
                        dy="0.15em"
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="var(--font-mono)"
                        fill="#ffffff"
                      >
                        HEAD
                      </text>
                    </g>
                  )}

                  {node.branches.slice(0, 2).map((b, bIdx) => (
                    <g key={b} transform={`translate(${bIdx * 4}, ${-bIdx * 20})`}>
                      <rect
                        x={-Math.max(38, b.length * 3.8 + 12)}
                        y={-11}
                        width={Math.max(76, b.length * 7.6 + 24)}
                        height={18}
                        rx={5}
                        fill="var(--git-blue)"
                      />
                      <text
                        textAnchor="middle"
                        dy="0.15em"
                        fontSize="9.5"
                        fontWeight="600"
                        fontFamily="var(--font-mono)"
                        fill="#ffffff"
                      >
                        {b}
                      </text>
                    </g>
                  ))}

                  {node.tags.slice(0, 1).map((t) => (
                    <g key={t} transform="translate(48, -11)">
                      <rect width={Math.max(44, t.length * 7 + 16)} height={18} rx={5} fill="var(--git-yellow)" />
                      <text
                        x={Math.max(44, t.length * 7 + 16) / 2}
                        y={12}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="700"
                        fontFamily="var(--font-mono)"
                        fill="#111827"
                      >
                        {t}
                      </text>
                    </g>
                  ))}

                  {(isBisectGood || isBisectBad || isBisectCulprit || isBisectCurrent) && (
                    <g transform="translate(-32, 16)">
                      <rect
                        width={64}
                        height={15}
                        rx={4}
                        fill={
                          isBisectGood
                            ? 'var(--git-green)'
                            : isBisectCurrent
                              ? 'var(--git-yellow)'
                              : 'var(--git-red)'
                        }
                      />
                      <text
                        x={32}
                        y={11}
                        textAnchor="middle"
                        fontSize="8.5"
                        fontWeight="700"
                        fontFamily="var(--font-mono)"
                        fill={isBisectCurrent ? '#111827' : '#ffffff'}
                      >
                        {isBisectCulprit ? 'CULPRIT' : isBisectBad ? 'BAD' : isBisectGood ? 'GOOD' : 'TEST'}
                      </text>
                    </g>
                  )}
                </g>

                {/* Commit message below node */}
                <text
                  y={labelY - node.y}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill={node.reachable ? 'var(--text-secondary)' : 'var(--text-muted)'}
                >
                  {node.commit.message.length > 20
                    ? node.commit.message.slice(0, 19) + '…'
                    : node.commit.message}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 px-4 py-2 border-t border-[var(--border-default)] text-xs text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--git-orange)]" /> HEAD pointer
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--git-blue)]" /> Branch ref
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Tag className="w-3 h-3 text-[var(--git-yellow)]" aria-hidden="true" /> Tag
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Eye className="w-3 h-3 text-[var(--text-muted)]" aria-hidden="true" /> Click any commit node to inspect snapshot &amp; parents
        </span>
      </div>
    </div>
  );
}
