"use client";

import React from "react";
import { FileText, Layers, X } from "lucide-react";
import type { EchoDocument, KnowledgeChunk, KnowledgeEvent } from "@/types/echo";
import { EventTypeBadge, SampleDataBadge } from "./StatusBadge";

interface DocumentDetailModalProps {
  document: EchoDocument;
  chunks: KnowledgeChunk[];
  events: KnowledgeEvent[];
  loading: boolean;
  onClose: () => void;
}

export function DocumentDetailModal({
  document,
  chunks,
  events,
  loading,
  onClose,
}: DocumentDetailModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl echo-glass border border-sky-400/25 overflow-hidden">
        <div className="px-6 py-4 border-b border-sky-400/15 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <FileText className="h-4 w-4 text-sky-400 shrink-0" />
              <h2 className="text-base font-semibold text-white truncate">
                {document.filename}
              </h2>
              <SampleDataBadge isDemo={document.is_demo} />
            </div>
            <div className="text-xs text-slate-400 mt-1 flex flex-wrap gap-x-4 gap-y-1">
              <span>Project: {document.project_name}</span>
              <span>Type: {document.file_type}</span>
              <span>Storage: {document.storage_path}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close document preview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-400/20">
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-300 mb-1.5">
              AI Document Summary
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              {document.summary || "No summary recorded."}
            </p>
          </div>

          {events.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Extracted Knowledge Events ({events.length})
              </h3>
              <div className="space-y-2">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-white">
                        {evt.title}
                      </span>
                      <EventTypeBadge type={evt.event_type} />
                    </div>
                    <p className="text-xs text-slate-300">{evt.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-sky-400" />
              Indexed Knowledge Chunks ({loading ? "..." : chunks.length})
            </h3>
            {loading ? (
              <div className="text-xs text-slate-400 py-4">
                Loading document chunks...
              </div>
            ) : chunks.length === 0 ? (
              <div className="text-xs text-slate-400 py-4">
                No chunks available for this document.
              </div>
            ) : (
              <div className="space-y-3">
                {chunks.map((chunk, idx) => (
                  <div
                    key={chunk.id}
                    className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-mono text-sky-300">
                        Chunk #{idx + 1}
                      </span>
                      <span>
                        {chunk.page_number
                          ? `Page ${chunk.page_number}`
                          : "Page N/A"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {chunk.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
