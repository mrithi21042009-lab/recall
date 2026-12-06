"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Calendar, Clock, FileText, Filter, Search } from "lucide-react";
import type { EchoDocument, EventType, KnowledgeEvent } from "@/types/echo";
import { EventTypeBadge, SampleDataBadge } from "@/components/StatusBadge";

const EVENT_TYPE_OPTIONS: Array<{ value: "all" | EventType; label: string }> = [
  { value: "all", label: "All Event Types" },
  { value: "decision", label: "Project Decisions" },
  { value: "meeting_summary", label: "Meeting Summaries" },
  { value: "project_update", label: "Project Updates" },
  { value: "technical_issue", label: "Technical Issues" },
  { value: "historical_solution", label: "Historical Solutions" },
];

export default function TimelinePage() {
  const [events, setEvents] = useState<KnowledgeEvent[]>([]);
  const [documents, setDocuments] = useState<EchoDocument[]>([]);
  const [projects, setProjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [projectFilter, setProjectFilter] = useState("all");
  const [documentFilter, setDocumentFilter] = useState("all");
  const [eventTypeFilter, setEventTypeFilter] = useState<"all" | EventType>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [searchText, setSearchText] = useState("");

  useEffect(() => {
    fetch("/api/timeline")
      .then((res) => (res.ok ? res.json() : { events: [], documents: [], projects: [] }))
      .then((data) => {
        setEvents(data.events || []);
        setDocuments(data.documents || []);
        setProjects(data.projects || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredEvents = useMemo(() => {
    return events.filter((evt) => {
      if (projectFilter !== "all" && evt.project_name !== projectFilter) {
        return false;
      }
      if (documentFilter !== "all" && evt.source_document_id !== documentFilter) {
        return false;
      }
      if (eventTypeFilter !== "all" && evt.event_type !== eventTypeFilter) {
        return false;
      }
      const evtTime = new Date(evt.created_at).getTime();
      if (fromDate) {
        const fromTime = new Date(`${fromDate}T00:00:00`).getTime();
        if (evtTime < fromTime) return false;
      }
      if (toDate) {
        const toTime = new Date(`${toDate}T23:59:59`).getTime();
        if (evtTime > toTime) return false;
      }
      if (searchText.trim()) {
        const q = searchText.toLowerCase();
        const matches =
          evt.title.toLowerCase().includes(q) ||
          evt.description.toLowerCase().includes(q) ||
          evt.project_name.toLowerCase().includes(q) ||
          (evt.source_filename || "").toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [
    events,
    projectFilter,
    documentFilter,
    eventTypeFilter,
    fromDate,
    toDate,
    searchText,
  ]);

  const resetFilters = () => {
    setProjectFilter("all");
    setDocumentFilter("all");
    setEventTypeFilter("all");
    setFromDate("");
    setToDate("");
    setSearchText("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
          <Clock className="h-6 w-6 text-sky-400" />
          Memory Timeline
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Chronological record of project decisions, meeting summaries, updates, technical issues, and historical solutions.
        </p>
      </div>

      {/* Filters */}
      <section className="echo-glass rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5" />
            Filter Organizational Memory
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs text-slate-400 hover:text-white"
          >
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search timeline..."
              className="w-full h-9 pl-8 pr-3 rounded-xl bg-slate-900/90 border border-slate-700/80 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter by project"
            className="h-9 px-3 rounded-xl bg-slate-900/90 border border-slate-700/80 text-xs text-white focus:outline-none focus:border-sky-400"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={documentFilter}
            onChange={(e) => setDocumentFilter(e.target.value)}
            aria-label="Filter by document"
            className="h-9 px-3 rounded-xl bg-slate-900/90 border border-slate-700/80 text-xs text-white focus:outline-none focus:border-sky-400"
          >
            <option value="all">All Documents</option>
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.filename}
              </option>
            ))}
          </select>

          <select
            value={eventTypeFilter}
            onChange={(e) =>
              setEventTypeFilter(e.target.value as "all" | EventType)
            }
            aria-label="Filter by event type"
            className="h-9 px-3 rounded-xl bg-slate-900/90 border border-slate-700/80 text-xs text-white focus:outline-none focus:border-sky-400"
          >
            {EVENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="w-full h-9 px-2 rounded-xl bg-slate-900/90 border border-slate-700/80 text-[11px] text-white focus:outline-none focus:border-sky-400"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="w-full h-9 px-2 rounded-xl bg-slate-900/90 border border-slate-700/80 text-[11px] text-white focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>
      </section>

      {/* Timeline List */}
      {loading ? (
        <div className="text-xs text-slate-400 py-8 text-center">
          Loading memory timeline...
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="echo-glass rounded-2xl p-8 text-center text-sm text-slate-400">
          No timeline events match the selected filters.
        </div>
      ) : (
        <div className="relative pl-6 border-l border-sky-400/25 space-y-5 ml-2">
          {filteredEvents.map((evt) => (
            <div key={evt.id} className="relative">
              <span className="absolute -left-[29px] top-5 h-3 w-3 rounded-full bg-sky-400 ring-4 ring-[#050a18]" />
              <div className="echo-glass rounded-2xl p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <EventTypeBadge type={evt.event_type} />
                    <span className="text-xs font-semibold text-sky-300">
                      {evt.project_name}
                    </span>
                    <SampleDataBadge isDemo={evt.is_demo} />
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                    <Calendar className="h-3.5 w-3.5 text-slate-500" />
                    {new Date(evt.created_at).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </div>
                </div>

                <h2 className="text-base font-semibold text-white">
                  {evt.title}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {evt.description}
                </p>

                {evt.source_filename && (
                  <div className="pt-1 flex items-center gap-1.5 text-xs text-slate-400 font-mono">
                    <FileText className="h-3.5 w-3.5 text-sky-400" />
                    Source: {evt.source_filename}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
