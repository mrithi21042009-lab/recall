import React from "react";
import type { EventType } from "@/types/echo";

const EVENT_TYPE_STYLES: Record<EventType, { label: string; classes: string }> = {
  decision: {
    label: "Decision",
    classes: "bg-sky-500/15 text-sky-300 border-sky-400/30",
  },
  meeting_summary: {
    label: "Meeting Summary",
    classes: "bg-indigo-500/15 text-indigo-300 border-indigo-400/30",
  },
  project_update: {
    label: "Project Update",
    classes: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  },
  technical_issue: {
    label: "Technical Issue",
    classes: "bg-rose-500/15 text-rose-300 border-rose-400/30",
  },
  historical_solution: {
    label: "Historical Solution",
    classes: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  },
};

export function EventTypeBadge({ type }: { type: EventType }) {
  const style = EVENT_TYPE_STYLES[type] ?? EVENT_TYPE_STYLES.project_update;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${style.classes}`}
    >
      {style.label}
    </span>
  );
}

export function SampleDataBadge({ isDemo }: { isDemo?: boolean }) {
  if (!isDemo) return null;
  return (
    <span
      title="Demonstration dataset entry — not an actual organizational record"
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-400/30"
    >
      Sample Data
    </span>
  );
}
