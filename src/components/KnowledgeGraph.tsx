"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import type { GraphEdge, GraphNode } from "@/types/echo";
import { SampleDataBadge } from "./StatusBadge";

interface KnowledgeGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
}

const KIND_META: Record<
  GraphNode["kind"],
  { label: string; fill: string; stroke: string; badge: string }
> = {
  project: {
    label: "Project",
    fill: "#1e3a8a",
    stroke: "#60a5fa",
    badge: "bg-blue-500/20 text-blue-300 border-blue-400/30",
  },
  document: {
    label: "Document",
    fill: "#0c4a6e",
    stroke: "#38bdf8",
    badge: "bg-sky-500/20 text-sky-300 border-sky-400/30",
  },
  decision: {
    label: "Decision",
    fill: "#312e81",
    stroke: "#818cf8",
    badge: "bg-indigo-500/20 text-indigo-300 border-indigo-400/30",
  },
  technical_issue: {
    label: "Technical Problem",
    fill: "#7f1d1d",
    stroke: "#fb7185",
    badge: "bg-rose-500/20 text-rose-300 border-rose-400/30",
  },
  historical_solution: {
    label: "Historical Solution",
    fill: "#78350f",
    stroke: "#fbbf24",
    badge: "bg-amber-500/20 text-amber-300 border-amber-400/30",
  },
};

const WIDTH = 920;
const HEIGHT = 560;

export function KnowledgeGraph({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
}: KnowledgeGraphProps) {
  const [zoom, setZoom] = useState(1);

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const layers: Array<{ kinds: GraphNode["kind"][]; y: number }> = [
      { kinds: ["project"], y: 85 },
      { kinds: ["document"], y: 260 },
      {
        kinds: ["decision", "technical_issue", "historical_solution"],
        y: 445,
      },
    ];

    layers.forEach((layer) => {
      const layerNodes = nodes.filter((n) => layer.kinds.includes(n.kind));
      const count = layerNodes.length;
      if (count === 0) return;

      const marginX = 95;
      const usableWidth = WIDTH - marginX * 2;
      layerNodes.forEach((node, idx) => {
        const x =
          count === 1
            ? WIDTH / 2
            : marginX + (usableWidth * idx) / Math.max(1, count - 1);
        const stagger = count > 5 && idx % 2 === 1 ? 26 : 0;
        map.set(node.id, { x, y: layer.y + stagger });
      });
    });

    return map;
  }, [nodes]);

  const connectedNodeIds = useMemo(() => {
    if (!selectedNodeId) return null;
    const set = new Set<string>([selectedNodeId]);
    edges.forEach((edge) => {
      if (edge.source === selectedNodeId) set.add(edge.target);
      if (edge.target === selectedNodeId) set.add(edge.source);
    });
    return set;
  }, [edges, selectedNodeId]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const selectedEdges = useMemo(() => {
    if (!selectedNodeId) return [];
    return edges
      .filter((e) => e.source === selectedNodeId || e.target === selectedNodeId)
      .map((e) => {
        const otherId = e.source === selectedNodeId ? e.target : e.source;
        const other = nodes.find((n) => n.id === otherId);
        return {
          id: e.id,
          relation: e.relation,
          other,
        };
      });
  }, [edges, nodes, selectedNodeId]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <div className="xl:col-span-2 echo-glass rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {(Object.keys(KIND_META) as GraphNode["kind"][]).map((kind) => (
              <span
                key={kind}
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border ${KIND_META[kind].badge}`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: KIND_META[kind].stroke }}
                />
                {KIND_META[kind].label}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg bg-slate-900/80 border border-slate-700/70 text-slate-300 hover:text-white"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg bg-slate-900/80 border border-slate-700/70 text-slate-300 hover:text-white"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                onSelectNode(null);
              }}
              className="p-1.5 rounded-lg bg-slate-900/80 border border-slate-700/70 text-slate-300 hover:text-white"
              aria-label="Reset graph view"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative overflow-auto rounded-xl bg-[#040916] border border-sky-400/15">
          {nodes.length === 0 ? (
            <div className="h-[460px] flex items-center justify-center text-sm text-slate-400">
              No nodes match the current filter.
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              className="w-full min-w-[660px] h-[500px] select-none"
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "center center",
                transition: "transform 150ms ease",
              }}
            >
              <defs>
                <marker
                  id="echo-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" opacity="0.6" />
                </marker>
              </defs>

              {/* Edges */}
              {edges.map((edge) => {
                const from = positions.get(edge.source);
                const to = positions.get(edge.target);
                if (!from || !to) return null;

                const isHighlighted =
                  !selectedNodeId ||
                  edge.source === selectedNodeId ||
                  edge.target === selectedNodeId;

                const midX = (from.x + to.x) / 2;
                const midY = (from.y + to.y) / 2;
                const isCrossProject = edge.relation === "addresses_similar_issue";

                return (
                  <g key={edge.id} opacity={isHighlighted ? 0.95 : 0.16}>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={isCrossProject ? "#fbbf24" : "#38bdf8"}
                      strokeWidth={isCrossProject ? 2.2 : 1.4}
                      strokeDasharray={isCrossProject ? "6 4" : undefined}
                      markerEnd="url(#echo-arrow)"
                    />
                    {selectedNodeId && isHighlighted && (
                      <text
                        x={midX}
                        y={midY - 6}
                        textAnchor="middle"
                        fill={isCrossProject ? "#fde68a" : "#bae6fd"}
                        fontSize="10"
                        fontWeight="600"
                      >
                        {edge.relation.replace(/_/g, " ")}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Nodes */}
              {nodes.map((node) => {
                const pos = positions.get(node.id);
                if (!pos) return null;
                const meta = KIND_META[node.kind];
                const isSelected = node.id === selectedNodeId;
                const isDimmed =
                  connectedNodeIds !== null && !connectedNodeIds.has(node.id);

                const shortLabel =
                  node.label.length > 22
                    ? `${node.label.slice(0, 20)}...`
                    : node.label;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() =>
                      onSelectNode(isSelected ? null : node.id)
                    }
                    className="cursor-pointer"
                    opacity={isDimmed ? 0.25 : 1}
                  >
                    <circle
                      r={isSelected ? 29 : 23}
                      fill={meta.fill}
                      stroke={isSelected ? "#ffffff" : meta.stroke}
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    <text
                      y={4}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {meta.label.slice(0, 3).toUpperCase()}
                    </text>
                    <rect
                      x={-72}
                      y={30}
                      width={144}
                      height={22}
                      rx={6}
                      fill="rgba(7, 13, 31, 0.9)"
                      stroke="rgba(56, 189, 248, 0.2)"
                    />
                    <text
                      y={44}
                      textAnchor="middle"
                      fill="#e2e8f0"
                      fontSize="10.5"
                      fontWeight="500"
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Node Inspector */}
      <div className="echo-glass rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Connection Inspector
          </h2>
          <span className="text-xs text-slate-400">
            {nodes.length} nodes · {edges.length} links
          </span>
        </div>

        {!selectedNode ? (
          <div className="flex-1 flex flex-col justify-center items-center text-center py-8 px-3 text-sm text-slate-400 space-y-2">
            <p className="text-slate-200 font-medium">
              Select any node in the graph
            </p>
            <p className="text-xs text-slate-400">
              Click a project, document, decision, technical problem, or
              historical solution to inspect its cross-project links.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-900/75 border border-sky-400/20 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                    KIND_META[selectedNode.kind].badge
                  }`}
                >
                  {KIND_META[selectedNode.kind].label}
                </span>
                <SampleDataBadge isDemo={selectedNode.is_demo} />
              </div>
              <h3 className="text-base font-semibold text-white">
                {selectedNode.label}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {selectedNode.subtitle}
              </p>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Connected Records ({selectedEdges.length})
              </h4>
              {selectedEdges.length === 0 ? (
                <p className="text-xs text-slate-400">No direct connections.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {selectedEdges.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        item.other && onSelectNode(item.other.id)
                      }
                      className="w-full text-left p-3 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800 hover:border-sky-400/30 transition-colors"
                    >
                      <div className="text-[10px] font-mono uppercase text-sky-300">
                        {item.relation.replace(/_/g, " ")}
                      </div>
                      <div className="text-xs font-medium text-white mt-0.5">
                        {item.other?.label || "Linked Entity"}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
