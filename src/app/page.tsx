"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  FileText,
  FolderKanban,
  Layers,
  MessageSquareText,
  Search,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import type { DashboardPayload, EchoDocument, KnowledgeChunk, KnowledgeEvent } from "@/types/echo";
import { EventTypeBadge, SampleDataBadge } from "@/components/StatusBadge";
import { DocumentDetailModal } from "@/components/DocumentDetailModal";

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [memoryQuery, setMemoryQuery] = useState("");

  const [selectedDoc, setSelectedDoc] = useState<EchoDocument | null>(null);
  const [docChunks, setDocChunks] = useState<KnowledgeChunk[]>([]);
  const [docEvents, setDocEvents] = useState<KnowledgeEvent[]>([]);
  const [docLoading, setDocLoading] = useState(false);

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load dashboard data");
        return res.json();
      })
      .then((payload: DashboardPayload) => setData(payload))
      .catch((err) => setError(err.message || "Unable to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = memoryQuery.trim();
    if (!trimmed) return;
    router.push(`/chat?q=${encodeURIComponent(trimmed)}`);
  };

  const openDocumentModal = async (doc: EchoDocument) => {
    setSelectedDoc(doc);
    setDocChunks([]);
    setDocEvents([]);
    setDocLoading(true);
    try {
      const res = await fetch(`/api/documents/${doc.id}`);
      if (res.ok) {
        const detail = await res.json();
        setDocChunks(detail.chunks || []);
        setDocEvents(detail.events || []);
      }
    } finally {
      setDocLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-36 rounded-2xl echo-glass animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl echo-glass animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-200 text-sm">
        {error || "Unable to load dashboard."}
      </div>
    );
  }

  const metricCards = [
    {
      label: "Total Uploaded Documents",
      value: data.metrics.total_documents,
      icon: FileText,
      tone: "from-blue-500/20 to-sky-500/10 text-sky-300 border-sky-400/20",
    },
    {
      label: "Total Knowledge Chunks",
      value: data.metrics.total_chunks,
      icon: Layers,
      tone: "from-indigo-500/20 to-blue-500/10 text-indigo-300 border-indigo-400/20",
    },
    {
      label: "Tracked Memory Events",
      value: data.metrics.total_events,
      icon: Activity,
      tone: "from-emerald-500/20 to-teal-500/10 text-emerald-300 border-emerald-400/20",
    },
    {
      label: "Active Projects",
      value: data.metrics.active_projects,
      icon: FolderKanban,
      tone: "from-amber-500/20 to-orange-500/10 text-amber-300 border-amber-400/20",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero & Search */}
      <section className="echo-glass rounded-2xl p-6 sm:p-8 relative overflow-hidden">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-400/25 text-xs font-medium text-sky-300">
            <Database className="h-3.5 w-3.5" />
            {data.status.demo_mode
              ? "Demonstration Memory Store Active (Sample Data Clearly Labelled)"
              : "Connected to Supabase PostgreSQL + pgvector & Google Gemini"}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight echo-gradient-text">
            ECHO AI – Your Organization&apos;s Intelligent Memory
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Retrieve historical project decisions, connect solutions across teams, and surface forgotten organizational lessons with grounded citations.
          </p>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col sm:flex-row gap-2.5 pt-1"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sky-400" />
              <input
                type="text"
                value={memoryQuery}
                onChange={(e) => setMemoryQuery(e.target.value)}
                placeholder="Ask your organization's memory"
                aria-label="Ask your organization's memory"
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-950/80 border border-sky-400/25 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 inline-flex items-center justify-center gap-2 transition-all"
            >
              <MessageSquareText className="h-4 w-4" />
              Ask ECHO
            </button>
            <Link
              href="/upload"
              className="h-11 px-4 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-sky-400/20 text-sm font-medium text-slate-200 inline-flex items-center justify-center gap-2 transition-colors"
            >
              <UploadCloud className="h-4 w-4 text-sky-400" />
              Upload Docs
            </Link>
          </form>
        </div>
      </section>

      {/* Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="echo-glass echo-glass-hover rounded-2xl p-5 flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-xs font-medium text-slate-400">
                  {card.label}
                </div>
                <div className="text-3xl font-bold text-white font-mono mt-1.5">
                  {card.value}
                </div>
              </div>
              <div
                className={`h-11 w-11 rounded-xl bg-gradient-to-br border flex items-center justify-center shrink-0 ${card.tone}`}
              >
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Main 2-column grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AI-Discovered Forgotten Knowledge */}
        <div className="echo-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-300" />
                AI-Discovered Forgotten Knowledge
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Proactive links between current challenges and historical solutions.
              </p>
            </div>
            <Link
              href="/forgotten-knowledge"
              className="text-xs text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 font-medium shrink-0"
            >
              Explore <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {data.forgotten_highlights.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-amber-500/5 border border-amber-400/20 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-200">
                    {item.historical_project}
                  </span>
                  <SampleDataBadge isDemo={item.is_demo} />
                </div>
                <div className="text-sm font-semibold text-white">
                  {item.title}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {item.insight}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-mono text-slate-400">
                    Source: {item.source_document}
                  </span>
                  <Link
                    href={`/forgotten-knowledge?problem=${encodeURIComponent(item.suggested_query)}`}
                    className="text-xs font-medium text-sky-300 hover:underline inline-flex items-center gap-1"
                  >
                    Investigate match <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Important Historical Decisions */}
        <div className="echo-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky-400" />
                Important Historical Decisions
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Key architectural, budget, and operational rulings extracted from records.
              </p>
            </div>
            <Link
              href="/timeline"
              className="text-xs text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 font-medium shrink-0"
            >
              Timeline <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {data.important_decisions.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No historical decisions recorded yet. Upload documents to extract decisions.
              </p>
            ) : (
              data.important_decisions.map((decision) => (
                <div
                  key={decision.id}
                  className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-sky-300">
                        {decision.project_name}
                      </span>
                      <EventTypeBadge type={decision.event_type} />
                    </div>
                    <SampleDataBadge isDemo={decision.is_demo} />
                  </div>
                  <div className="text-sm font-medium text-white">
                    {decision.title}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {decision.description}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recently Uploaded Documents */}
        <div className="echo-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-300" />
                Recently Uploaded Documents
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Click any document to inspect its extracted chunks and summary.
              </p>
            </div>
            <Link
              href="/upload"
              className="text-xs text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 font-medium shrink-0"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {data.recent_documents.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => openDocumentModal(doc)}
                className="w-full text-left p-3.5 rounded-xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 hover:border-sky-400/30 transition-all space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-white truncate max-w-[75%]">
                    {doc.filename}
                  </span>
                  <SampleDataBadge isDemo={doc.is_demo} />
                </div>
                <p className="text-xs text-slate-300 line-clamp-2">
                  {doc.summary}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                  <span className="text-sky-300">{doc.project_name}</span>
                  <span>{doc.chunk_count ?? 0} chunks</span>
                  <span>{new Date(doc.created_at).toLocaleDateString()}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Recent Organizational Activities */}
        <div className="echo-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-300" />
                Recent Organizational Activities
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Latest meetings, updates, incidents, and resolutions indexed.
              </p>
            </div>
            <Link
              href="/connections"
              className="text-xs text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 font-medium shrink-0"
            >
              Graph <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {data.recent_activities.map((evt) => (
              <div
                key={evt.id}
                className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <EventTypeBadge type={evt.event_type} />
                    <span className="text-xs text-sky-300 font-medium">
                      {evt.project_name}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(evt.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-sm font-medium text-white flex items-center gap-2">
                  <span>{evt.title}</span>
                  <SampleDataBadge isDemo={evt.is_demo} />
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {evt.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {selectedDoc && (
        <DocumentDetailModal
          document={selectedDoc}
          chunks={docChunks}
          events={docEvents}
          loading={docLoading}
          onClose={() => setSelectedDoc(null)}
        />
      )}
    </div>
  );
}
