"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import type { EchoDocument, KnowledgeChunk, KnowledgeEvent } from "@/types/echo";
import { SampleDataBadge } from "@/components/StatusBadge";
import { DocumentDetailModal } from "@/components/DocumentDetailModal";

interface UploadJobStatus {
  id: string;
  name: string;
  stage: "uploading" | "done" | "error";
  detail: string;
}

const SUGGESTED_PROJECTS = [
  "Project Nova",
  "Project Alpha",
  "Project Orion",
  "Project Helios",
  "Platform Engineering",
];

export default function UploadPage() {
  const [documents, setDocuments] = useState<EchoDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [activeTab, setActiveTab] = useState<"files" | "manual">("files");
  const [projectName, setProjectName] = useState("Project Nova");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);

  const [manualTitle, setManualTitle] = useState("");
  const [manualText, setManualText] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [jobs, setJobs] = useState<UploadJobStatus[]>([]);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [inspectDoc, setInspectDoc] = useState<EchoDocument | null>(null);
  const [inspectChunks, setInspectChunks] = useState<KnowledgeChunk[]>([]);
  const [inspectEvents, setInspectEvents] = useState<KnowledgeEvent[]>([]);
  const [inspectLoading, setInspectLoading] = useState(false);

  const loadDocuments = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const res = await fetch("/api/documents");
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.documents || []);
      }
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const appendFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    const list = Array.from(incoming);
    setSelectedFiles((prev) => [...prev, ...list]);
    setBannerError(null);
  };

  const removeQueuedFile = (idx: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setBannerError("Please choose at least one PDF, DOCX, or TXT file.");
      return;
    }

    setSubmitting(true);
    setBannerError(null);

    const initialJobs: UploadJobStatus[] = selectedFiles.map((f, idx) => ({
      id: `${Date.now()}-${idx}`,
      name: f.name,
      stage: "uploading",
      detail:
        "Extracting text, chunking, generating embeddings & saving summary...",
    }));
    setJobs(initialJobs);

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      const jobId = initialJobs[i].id;
      const formData = new FormData();
      formData.append("file", file);
      formData.append("project_name", projectName.trim() || "General");

      try {
        const res = await fetch("/api/documents", {
          method: "POST",
          body: formData,
        });
        const body = await res.json();
        if (!res.ok) {
          throw new Error(body.error || "Upload failed");
        }
        setJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  stage: "done",
                  detail: `Indexed ${body.chunks_created} chunks${
                    body.events_created
                      ? ` and ${body.events_created} events`
                      : ""
                  }.`,
                }
              : j
          )
        );
      } catch (err) {
        setJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  stage: "error",
                  detail:
                    err instanceof Error ? err.message : "Processing failed",
                }
              : j
          )
        );
      }
    }

    setSelectedFiles([]);
    setSubmitting(false);
    await loadDocuments();
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim() || !manualText.trim()) {
      setBannerError("Provide both a document title and text content.");
      return;
    }

    setSubmitting(true);
    setBannerError(null);
    const jobId = `manual-${Date.now()}`;
    setJobs([
      {
        id: jobId,
        name: manualTitle.trim(),
        stage: "uploading",
        detail: "Chunking text, generating embeddings & AI summary...",
      },
    ]);

    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: manualTitle.trim(),
          project_name: projectName.trim() || "General",
          content: manualText.trim(),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to save note");

      setJobs([
        {
          id: jobId,
          name: body.document.filename,
          stage: "done",
          detail: `Saved and indexed ${body.chunks_created} chunks.`,
        },
      ]);
      setManualTitle("");
      setManualText("");
      await loadDocuments();
    } catch (err) {
      setJobs([
        {
          id: jobId,
          name: manualTitle.trim(),
          stage: "error",
          detail: err instanceof Error ? err.message : "Failed to save note",
        },
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  const handleInspect = async (doc: EchoDocument) => {
    setInspectDoc(doc);
    setInspectChunks([]);
    setInspectEvents([]);
    setInspectLoading(true);
    try {
      const res = await fetch(`/api/documents/${doc.id}`);
      if (res.ok) {
        const payload = await res.json();
        setInspectChunks(payload.chunks || []);
        setInspectEvents(payload.events || []);
      }
    } finally {
      setInspectLoading(false);
    }
  };

  const handleDelete = async (doc: EchoDocument) => {
    const res = await fetch(`/api/documents/${doc.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Knowledge Upload & Document Management
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Ingest PDF, DOCX, TXT files or manual meeting notes. ECHO extracts page-aware text, chunks content, builds vector embeddings, and generates AI summaries.
        </p>
      </div>

      {/* Upload Panel */}
      <section className="echo-glass rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex p-1 rounded-xl bg-slate-900/90 border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab("files")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === "files"
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Upload Documents (PDF / DOCX / TXT)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("manual")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === "manual"
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Manual Text Input
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="project-name-input"
              className="text-xs font-medium text-slate-300"
            >
              Project:
            </label>
            <input
              id="project-name-input"
              list="suggested-projects"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Project name"
              className="h-9 px-3 rounded-xl bg-slate-900 border border-sky-400/25 text-xs text-white focus:outline-none focus:border-sky-400"
            />
            <datalist id="suggested-projects">
              {SUGGESTED_PROJECTS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
        </div>

        {bannerError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">
            {bannerError}
          </div>
        )}

        {activeTab === "files" ? (
          <form onSubmit={handleFileUpload} className="space-y-4">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                appendFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed cursor-pointer transition-all ${
                dragActive
                  ? "border-sky-400 bg-sky-500/10"
                  : "border-sky-400/25 bg-slate-950/50 hover:border-sky-400/50"
              }`}
            >
              <UploadCloud className="h-9 w-9 text-sky-400 mb-3" />
              <div className="text-sm font-medium text-white text-center">
                Drag and drop multiple files here, or click to browse
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Supports PDF, DOCX, TXT (and Markdown) up to 20 MB per file
              </div>
              <input
                type="file"
                multiple
                accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={(e) => appendFiles(e.target.files)}
                className="hidden"
              />
            </label>

            {selectedFiles.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-300">
                  Queued for ingestion ({selectedFiles.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedFiles.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate text-slate-200">
                        {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
                      </span>
                      <button
                        type="button"
                        onClick={() => removeQueuedFile(idx)}
                        className="text-slate-400 hover:text-rose-300"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || selectedFiles.length === 0}
              className="h-10 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-2 transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing Documents...
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4" />
                  Extract, Embed & Save Documents
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Record Title / Filename
              </label>
              <input
                type="text"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="e.g. Architecture Decision Record - Database Pool Limits"
                className="w-full h-10 px-3.5 rounded-xl bg-slate-950/75 border border-sky-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Knowledge Content
              </label>
              <textarea
                rows={6}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="Paste meeting notes, post-mortems, technical decisions, or incident resolutions..."
                className="w-full p-3.5 rounded-xl bg-slate-950/75 border border-sky-400/20 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing Note...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Save Manual Record
                </>
              )}
            </button>
          </form>
        )}

        {/* Processing Status List */}
        {jobs.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-sky-400/10">
            <div className="text-xs font-semibold text-slate-300">
              Ingestion Pipeline Status
            </div>
            {jobs.map((job) => (
              <div
                key={job.id}
                className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {job.stage === "uploading" && (
                    <Loader2 className="h-4 w-4 text-sky-400 animate-spin shrink-0" />
                  )}
                  {job.stage === "done" && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  )}
                  {job.stage === "error" && (
                    <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                  )}
                  <span className="font-medium text-white truncate">
                    {job.name}
                  </span>
                </div>
                <span className="text-slate-300 shrink-0">{job.detail}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Document Management Table */}
      <section className="echo-glass rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <FileText className="h-4 w-4 text-sky-400" />
            Document Management ({documents.length})
          </h2>
        </div>

        {loadingDocs ? (
          <div className="text-xs text-slate-400 py-8 text-center">
            Loading organizational documents...
          </div>
        ) : documents.length === 0 ? (
          <div className="text-xs text-slate-400 py-8 text-center">
            No documents stored yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-400/15 text-slate-400 uppercase tracking-wider text-[11px]">
                  <th className="py-3 pr-4 font-semibold">Document</th>
                  <th className="py-3 pr-4 font-semibold">Project</th>
                  <th className="py-3 pr-4 font-semibold">Type</th>
                  <th className="py-3 pr-4 font-semibold">Summary</th>
                  <th className="py-3 pr-4 font-semibold">Chunks</th>
                  <th className="py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-900/40">
                    <td className="py-3.5 pr-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-white">
                          {doc.filename}
                        </span>
                        <SampleDataBadge isDemo={doc.is_demo} />
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {new Date(doc.created_at).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-sky-300 font-medium whitespace-nowrap">
                      {doc.project_name}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-400 whitespace-nowrap font-mono">
                      {doc.file_type}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-300 max-w-md">
                      <p className="line-clamp-2">{doc.summary}</p>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-slate-200">
                      {doc.chunk_count ?? "—"}
                    </td>
                    <td className="py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleInspect(doc)}
                          className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sky-300 hover:text-white hover:border-sky-400/50"
                          title="Inspect chunks and summary"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(doc)}
                          className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-rose-300 hover:text-rose-200 hover:border-rose-400/50"
                          title="Delete document"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {inspectDoc && (
        <DocumentDetailModal
          document={inspectDoc}
          chunks={inspectChunks}
          events={inspectEvents}
          loading={inspectLoading}
          onClose={() => setInspectDoc(null)}
        />
      )}
    </div>
  );
}
