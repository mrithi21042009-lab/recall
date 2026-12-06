"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BookOpenCheck,
  Compass,
  FileText,
  History,
  Loader2,
  Sparkles,
} from "lucide-react";
import type { ForgottenKnowledgeDiscovery } from "@/types/echo";
import { EventTypeBadge, SampleDataBadge } from "@/components/StatusBadge";

const EXAMPLE_PROBLEMS = [
  "Our application is experiencing repeated database connection failures.",
  "API servers hit 98% CPU saturation and slow SQL queries under load.",
  "We need to plan SOC2 audit logging and multi-region failover budget.",
];

function ForgottenKnowledgeContent() {
  const searchParams = useSearchParams();
  const initialProblem = searchParams.get("problem") || "";

  const [problem, setProblem] = useState(initialProblem);
  const [submittedProblem, setSubmittedProblem] = useState<string | null>(null);
  const [discoveries, setDiscoveries] = useState<ForgottenKnowledgeDiscovery[]>(
    []
  );
  const [aiMode, setAiMode] = useState<"gemini" | "demo">("demo");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoTriggered = useRef(false);

  const analyzeProblem = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    setSubmittedProblem(trimmed);

    try {
      const res = await fetch("/api/forgotten-knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problem: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Discovery failed");
      setDiscoveries(data.discoveries || []);
      setAiMode(data.ai_mode || "demo");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Discovery request failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialProblem && !autoTriggered.current) {
      autoTriggered.current = true;
      analyzeProblem(initialProblem);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProblem]);

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-xs font-medium text-indigo-200 mb-2">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          ECHO Core Innovation
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Forgotten Knowledge
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Describe a current engineering, operational, or project challenge to uncover historical precedents, prior post-mortems, and documented solutions across teams.
        </p>
      </div>

      {/* Problem Input Card */}
      <section className="echo-glass rounded-2xl p-6 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            analyzeProblem(problem);
          }}
          className="space-y-3"
        >
          <label
            htmlFor="forgotten-problem-input"
            className="block text-xs font-semibold uppercase tracking-wider text-sky-300"
          >
            Current Problem or Challenge
          </label>
          <textarea
            id="forgotten-problem-input"
            rows={3}
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            placeholder="Describe your current problem or challenge..."
            className="w-full p-4 rounded-xl bg-slate-950/80 border border-sky-400/25 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-slate-400">Examples:</span>
              {EXAMPLE_PROBLEMS.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setProblem(example);
                    analyzeProblem(example);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-sky-500/15 border border-slate-700 hover:border-sky-400/40 text-[11px] text-slate-300 transition-colors text-left"
                >
                  {example}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={loading || !problem.trim()}
              className="h-10 px-5 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 hover:from-indigo-500 hover:to-sky-400 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-2 shadow-lg shadow-blue-600/25"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching Historical Memory...
                </>
              ) : (
                <>
                  <Compass className="h-4 w-4" />
                  Discover Historical Knowledge
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">
          {error}
        </div>
      )}

      {submittedProblem && !loading && (
        <section className="space-y-4">
          <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/25 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                Current Issue Analyzed
              </div>
              <div className="text-sm font-medium text-white mt-0.5">
                &ldquo;{submittedProblem}&rdquo;
              </div>
            </div>
            <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              Similarity scores indicate semantic retrieval proximity, not proof that two issues are identical.
            </div>
          </div>

          {discoveries.length === 0 ? (
            <div className="echo-glass rounded-2xl p-8 text-center text-sm text-slate-300">
              No sufficiently close historical findings were retrieved for this description. Try uploading additional project post-mortems or broadening your problem description.
            </div>
          ) : (
            <div className="space-y-4">
              {discoveries.map((item) => (
                <article
                  key={item.chunk_id}
                  className="echo-glass rounded-2xl p-6 space-y-4 border border-sky-400/20"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-200 border border-amber-400/30">
                          <History className="h-3.5 w-3.5" />
                          Historical Project: {item.historical_project}
                        </span>
                        <SampleDataBadge isDemo={item.is_demo} />
                      </div>
                      <h2 className="text-base font-semibold text-white flex items-center gap-2 pt-1">
                        <FileText className="h-4 w-4 text-sky-400 shrink-0" />
                        {item.filename}
                        <span className="text-xs font-normal text-slate-400">
                          {item.page_number
                            ? `(Page ${item.page_number})`
                            : ""}
                        </span>
                      </h2>
                    </div>

                    <div className="px-3 py-1.5 rounded-xl bg-slate-900/90 border border-sky-400/25 text-right">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        Retrieval Similarity Score
                      </div>
                      <div className="text-sm font-bold font-mono text-sky-300">
                        {(item.similarity_score * 100).toFixed(1)}%
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Retrieval proximity only
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-800 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Previous Documented Finding (Original Excerpt)
                      </div>
                      <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {item.previous_finding}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-400/25 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                        <BookOpenCheck className="h-3.5 w-3.5" />
                        Why This May Be Relevant (
                        {aiMode === "gemini" ? "Gemini Analysis" : "Demo Analysis"}
                        )
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {item.why_relevant}
                      </p>
                    </div>
                  </div>

                  {item.related_events.length > 0 && (
                    <div className="pt-2 border-t border-sky-400/10 space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Related Historical Timeline Records
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {item.related_events.map((evt) => (
                          <div
                            key={evt.id}
                            className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-white">
                                {evt.title}
                              </span>
                              <EventTypeBadge type={evt.event_type} />
                            </div>
                            <p className="text-[11px] text-slate-300">
                              {evt.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function ForgottenKnowledgePage() {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-slate-400 p-6">
          Loading Forgotten Knowledge...
        </div>
      }
    >
      <ForgottenKnowledgeContent />
    </Suspense>
  );
}
