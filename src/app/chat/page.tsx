"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  FileText,
  Loader2,
  MessageSquarePlus,
  Send,
  User,
} from "lucide-react";
import type { ChatTurn } from "@/types/echo";
import { MarkdownContent } from "@/components/MarkdownContent";
import { SampleDataBadge } from "@/components/StatusBadge";

const STARTER_QUESTIONS = [
  "What decisions were made in the previous project?",
  "How did we solve the previous server issue?",
  "What were the major challenges in Project Alpha?",
  "Summarize the previous meeting.",
  "Which documents discuss database optimization?",
];

function ChatContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const [conversationId, setConversationId] = useState<string>(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `conv-${Date.now()}`
  );
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoSubmittedRef = useRef(false);

  const submitQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;

    setLoading(true);
    setError(null);
    setInput("");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation_id: conversationId,
          question: q,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Chat request failed");
      setTurns((prev) => [...prev, data.turn]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to ask ECHO");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      submitQuestion(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const startNewConversation = () => {
    setConversationId(
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `conv-${Date.now()}`
    );
    setTurns([]);
    setError(null);
  };

  return (
    <div className="space-y-5 flex flex-col min-h-[calc(100vh-10rem)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Ask ECHO – AI Organizational Chat
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Answers are grounded strictly in retrieved organizational chunks with source references and page numbers.
          </p>
        </div>
        <button
          type="button"
          onClick={startNewConversation}
          className="px-3.5 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-sky-400/20 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5"
        >
          <MessageSquarePlus className="h-4 w-4 text-sky-400" />
          New Conversation
        </button>
      </div>

      {/* Starter Questions */}
      {turns.length === 0 && (
        <div className="echo-glass rounded-2xl p-6 space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-sky-300">
            Try asking ECHO
          </div>
          <div className="flex flex-wrap gap-2">
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => submitQuestion(q)}
                className="px-3.5 py-2 rounded-xl bg-slate-900/80 hover:bg-sky-500/15 border border-sky-400/20 hover:border-sky-400/50 text-xs text-slate-200 text-left transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Conversation History */}
      <div className="flex-1 space-y-5">
        {turns.map((turn) => (
          <div key={turn.id} className="space-y-3">
            {/* User question */}
            <div className="flex items-start gap-3 justify-end">
              <div className="max-w-2xl px-4 py-3 rounded-2xl bg-blue-600/25 border border-blue-400/30 text-sm text-white">
                {turn.question}
              </div>
              <div className="h-8 w-8 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center shrink-0">
                <User className="h-4 w-4 text-blue-200" />
              </div>
            </div>

            {/* AI answer */}
            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-xl bg-sky-500/20 border border-sky-400/35 flex items-center justify-center shrink-0 mt-1">
                <Bot className="h-4 w-4 text-sky-300" />
              </div>
              <div className="flex-1 echo-glass rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                    {turn.ai_mode === "gemini"
                      ? "Gemini Grounded Answer"
                      : "Demo Mode Grounded Answer"}
                  </span>
                  {turn.insufficient_evidence && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-400/30">
                      <AlertTriangle className="h-3 w-3" />
                      Insufficient Evidence
                    </span>
                  )}
                </div>

                <MarkdownContent content={turn.answer} />

                {turn.citations.length > 0 && (
                  <div className="pt-3 border-t border-sky-400/15 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-sky-400" />
                      Supporting Source Citations ({turn.citations.length})
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {turn.citations.map((cite) => (
                        <div
                          key={cite.chunk_id}
                          className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="text-xs font-medium text-white truncate max-w-[70%]">
                              {cite.filename}
                            </span>
                            <SampleDataBadge isDemo={cite.is_demo} />
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-sky-300">
                            <span>{cite.project_name}</span>
                            <span>·</span>
                            <span>
                              {cite.page_number
                                ? `Page ${cite.page_number}`
                                : "Page N/A"}
                            </span>
                            <span>·</span>
                            <span className="font-mono text-slate-400">
                              Retrieval score: {(cite.similarity * 100).toFixed(0)}%
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
                            &ldquo;{cite.excerpt}&rdquo;
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="echo-glass rounded-2xl p-4 inline-flex items-center gap-2.5 text-xs text-sky-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            Searching organizational memory and synthesizing grounded answer...
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Prompt Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion(input);
        }}
        className="sticky bottom-3 echo-glass rounded-2xl p-2.5 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question or follow-up about your organization's documents..."
          className="flex-1 h-10 px-3 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="h-10 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5"
        >
          <Send className="h-3.5 w-3.5" />
          Send
        </button>
      </form>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-slate-400 p-6">Loading Ask ECHO...</div>
      }
    >
      <ChatContent />
    </Suspense>
  );
}
