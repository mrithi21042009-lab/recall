"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Network } from "lucide-react";
import type { ConnectionsPayload, GraphNode } from "@/types/echo";
import { KnowledgeGraph } from "@/components/KnowledgeGraph";

export default function ConnectionsPage() {
  const [payload, setPayload] = useState<ConnectionsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [projectFilter, setProjectFilter] = useState("all");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [enabledKinds, setEnabledKinds] = useState<Record<GraphNode["kind"], boolean>>({
    project: true,
    document: true,
    decision: true,
    technical_issue: true,
    historical_solution: true,
  });

  useEffect(() => {
    fetch("/api/connections")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ConnectionsPayload | null) => setPayload(data))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!payload) return { nodes: [], edges: [] };
    const nodes = payload.nodes.filter((node) => {
      if (!enabledKinds[node.kind]) return false;
      if (projectFilter !== "all" && node.project_name !== projectFilter) {
        return false;
      }
      return true;
    });
    const visibleIds = new Set(nodes.map((n) => n.id));
    const edges = payload.edges.filter(
      (e) => visibleIds.has(e.source) && visibleIds.has(e.target)
    );
    return { nodes, edges };
  }, [payload, enabledKinds, projectFilter]);

  const toggleKind = (kind: GraphNode["kind"]) => {
    setEnabledKinds((prev) => ({ ...prev, [kind]: !prev[kind] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <Network className="h-6 w-6 text-sky-400" />
            Knowledge Connections
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Interactive relationship explorer mapping projects, documents, decisions, technical problems, and historical solutions.
          </p>
        </div>

        <select
          value={projectFilter}
          onChange={(e) => {
            setProjectFilter(e.target.value);
            setSelectedNodeId(null);
          }}
          aria-label="Filter graph by project"
          className="h-9 px-3 rounded-xl bg-slate-900 border border-sky-400/25 text-xs text-white focus:outline-none focus:border-sky-400"
        >
          <option value="all">All Projects</option>
          {(payload?.projects || []).map((project) => (
            <option key={project} value={project}>
              {project}
            </option>
          ))}
        </select>
      </div>

      {/* Node Kind Filters */}
      <div className="echo-glass rounded-2xl p-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-400 mr-2">
          Show Entity Types:
        </span>
        {(
          [
            ["project", "Projects"],
            ["document", "Documents"],
            ["decision", "Decisions"],
            ["technical_issue", "Technical Problems"],
            ["historical_solution", "Historical Solutions"],
          ] as Array<[GraphNode["kind"], string]>
        ).map(([kind, label]) => (
          <button
            key={kind}
            type="button"
            onClick={() => toggleKind(kind)}
            className={`px-3 py-1 rounded-xl text-xs font-medium border transition-colors ${
              enabledKinds[kind]
                ? "bg-sky-500/20 text-sky-200 border-sky-400/40"
                : "bg-slate-900/60 text-slate-500 border-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="echo-glass rounded-2xl h-96 animate-pulse" />
      ) : (
        <KnowledgeGraph
          nodes={filtered.nodes}
          edges={filtered.edges}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
        />
      )}
    </div>
  );
}
