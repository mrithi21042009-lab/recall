import { GoogleGenAI } from "@google/genai";
import type {
  ChatCitation,
  ChatTurn,
  EventType,
  ForgottenKnowledgeDiscovery,
} from "@/types/echo";
import { getServerConfig } from "./env";

export interface ExtractedEventCandidate {
  title: string;
  description: string;
  event_type: EventType;
}

const VALID_EVENT_TYPES = new Set<EventType>([
  "decision",
  "meeting_summary",
  "project_update",
  "technical_issue",
  "historical_solution",
]);

function extractFirstSentences(text: string, maxSentences = 3): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  return sentences.slice(0, maxSentences).join(" ").slice(0, 360);
}

function deterministicEventsFromText(
  filename: string,
  projectName: string,
  fullText: string
): ExtractedEventCandidate[] {
  const events: ExtractedEventCandidate[] = [];
  const lines = fullText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 18);

  const matchers: Array<{ pattern: RegExp; type: EventType; prefix: string }> = [
    {
      pattern: /\b(decided|decision|approved|confirmed|agreed)\b/i,
      type: "decision",
      prefix: "Decision",
    },
    {
      pattern: /\b(solution|resolved|remediation|fixed|implemented|pgbouncer|index)\b/i,
      type: "historical_solution",
      prefix: "Solution",
    },
    {
      pattern: /\b(incident|outage|failure|error|issue|challenge|risk|saturation)\b/i,
      type: "technical_issue",
      prefix: "Technical Issue",
    },
    {
      pattern: /\b(meeting|sync|attendees|participants|kickoff|summary)\b/i,
      type: "meeting_summary",
      prefix: "Meeting Summary",
    },
  ];

  for (const line of lines) {
    if (events.length >= 3) break;
    for (const m of matchers) {
      if (m.pattern.test(line)) {
        const cleanLine = line.replace(/^[-*]\s*/, "");
        if (!events.some((e) => e.description === cleanLine)) {
          events.push({
            title: `${projectName}: ${m.prefix}`,
            description: cleanLine.slice(0, 260),
            event_type: m.type,
          });
        }
        break;
      }
    }
  }

  if (events.length === 0) {
    events.push({
      title: `${projectName}: Document Indexed (${filename})`,
      description: extractFirstSentences(fullText, 2) || `Ingested ${filename}.`,
      event_type: "project_update",
    });
  }

  return events;
}

export async function summarizeAndExtractEvents(
  filename: string,
  projectName: string,
  fullText: string
): Promise<{
  summary: string;
  events: ExtractedEventCandidate[];
}> {
  const cfg = getServerConfig();
  const excerpt = fullText.slice(0, 14000);

  if (!cfg.isGeminiConfigured) {
    return {
      summary: `${extractFirstSentences(fullText, 2)} (Deterministic fallback summary; configure GEMINI_API_KEY for Gemini summarization.)`,
      events: deterministicEventsFromText(filename, projectName, fullText),
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey });
    const prompt = `Analyze this organizational document and return JSON only with keys "summary" and "events".
Rules:
- "summary": concise 2-3 sentence factual summary based only on the document.
- "events": up to 4 key organizational events extracted strictly from the text, each with:
  - "title": short title (max 80 chars)
  - "description": concise factual description (max 220 chars)
  - "event_type": one of "decision", "meeting_summary", "project_update", "technical_issue", "historical_solution"
Never invent dates, figures, or facts not present in the document.

Filename: ${filename}
Project: ${projectName}
Document text:
${excerpt}`;

    const response = await ai.models.generateContent({
      model: cfg.geminiChatModel,
      contents: prompt,
      config: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    const summary =
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : extractFirstSentences(fullText, 2);

    const events: ExtractedEventCandidate[] = Array.isArray(parsed.events)
      ? parsed.events
          .filter(
            (e: unknown): e is Record<string, string> =>
              Boolean(e && typeof e === "object")
          )
          .slice(0, 4)
          .map((e: Record<string, string>) => ({
            title: String(e.title || `${projectName} Event`).slice(0, 100),
            description: String(e.description || "").slice(0, 260),
            event_type: VALID_EVENT_TYPES.has(e.event_type as EventType)
              ? (e.event_type as EventType)
              : "project_update",
          }))
          .filter((e: ExtractedEventCandidate) => e.description.length > 0)
      : deterministicEventsFromText(filename, projectName, fullText);

    return {
      summary,
      events:
        events.length > 0
          ? events
          : deterministicEventsFromText(filename, projectName, fullText),
    };
  } catch (err) {
    console.warn("Gemini summarization fallback triggered:", err);
    return {
      summary: extractFirstSentences(fullText, 2),
      events: deterministicEventsFromText(filename, projectName, fullText),
    };
  }
}

export async function generateGroundedChatAnswer(
  question: string,
  citations: ChatCitation[],
  priorTurns: ChatTurn[]
): Promise<{
  answer: string;
  insufficientEvidence: boolean;
  aiMode: "gemini" | "demo";
}> {
  if (citations.length === 0) {
    return {
      answer:
        "I could not find sufficient evidence in the stored organizational documents to answer this question.\n\n**Documented Facts:** No matching passages met the retrieval threshold.\n\nTry uploading relevant project documents or rephrasing your question with project or topic names.",
      insufficientEvidence: true,
      aiMode: getServerConfig().isGeminiConfigured ? "gemini" : "demo",
    };
  }

  const cfg = getServerConfig();
  if (!cfg.isGeminiConfigured) {
    const bulletLines = citations.slice(0, 4).map((c) => {
      const pageLabel = c.page_number ? `Page ${c.page_number}` : "Page N/A";
      const snippet = extractFirstSentences(c.excerpt, 2);
      return `- **${c.filename}** (${c.project_name}, ${pageLabel}): ${snippet}`;
    });

    return {
      answer: `### Documented Facts Retrieved\n${bulletLines.join("\n")}\n\n### Grounded Synthesis (Demo Mode)\nBased strictly on the retrieved passages above, these records address your query *"${question}"*. Configure \`GEMINI_API_KEY\` on the server for full conversational Gemini synthesis.`,
      insufficientEvidence: false,
      aiMode: "demo",
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey });
    const historyContext = priorTurns
      .slice(-4)
      .map((t) => `User: ${t.question}\nAssistant: ${t.answer}`)
      .join("\n---\n");

    const sourceContext = citations
      .map(
        (c, idx) =>
          `[Source ${idx + 1}] Document: ${c.filename} | Project: ${c.project_name} | Page: ${c.page_number ?? "N/A"} | Similarity: ${(c.similarity * 100).toFixed(1)}%\nExcerpt:\n${c.excerpt}`
      )
      .join("\n\n");

    const systemInstruction = `You are ECHO AI, an organizational memory assistant.
Strict Rules:
1. Answer ONLY using the provided organizational source excerpts. Never invent decisions, dates, names, or technical solutions.
2. Clearly separate **Documented Facts** from **AI Interpretation / Synthesis**.
3. Cite source document names and page numbers inline (e.g., [filename, Page 1]).
4. If the retrieved excerpts do not contain enough evidence to answer the question, explicitly state that the answer could not be found in the available organizational records.`;

    const prompt = `${historyContext ? `Previous conversation:\n${historyContext}\n\n` : ""}Retrieved Organizational Context:\n${sourceContext}\n\nCurrent Question: ${question}`;

    const response = await ai.models.generateContent({
      model: cfg.geminiChatModel,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.2,
      },
    });

    const text = (response.text || "").trim();
    if (!text) {
      throw new Error("Empty response from Gemini");
    }

    const admitsMissing =
      /could not be found|insufficient evidence|do not contain|not mentioned in the/i.test(
        text
      );

    return {
      answer: text,
      insufficientEvidence: admitsMissing,
      aiMode: "gemini",
    };
  } catch (err) {
    console.warn("Gemini chat fallback triggered:", err);
    const bulletLines = citations.slice(0, 4).map((c) => {
      const pageLabel = c.page_number ? `Page ${c.page_number}` : "Page N/A";
      return `- **${c.filename}** (${c.project_name}, ${pageLabel}): ${extractFirstSentences(c.excerpt, 2)}`;
    });
    return {
      answer: `### Documented Facts Retrieved\n${bulletLines.join("\n")}\n\n*Gemini generation was temporarily unavailable; showing directly retrieved passages.*`,
      insufficientEvidence: false,
      aiMode: "demo",
    };
  }
}

export async function explainForgottenKnowledge(
  currentProblem: string,
  candidates: Array<Omit<ForgottenKnowledgeDiscovery, "why_relevant">>
): Promise<{
  discoveries: ForgottenKnowledgeDiscovery[];
  aiMode: "gemini" | "demo";
}> {
  if (candidates.length === 0) {
    return { discoveries: [], aiMode: getServerConfig().isGeminiConfigured ? "gemini" : "demo" };
  }

  const cfg = getServerConfig();
  if (!cfg.isGeminiConfigured) {
    return {
      aiMode: "demo",
      discoveries: candidates.map((c) => ({
        ...c,
        why_relevant: `Retrieved from ${c.historical_project} (${c.filename}${c.page_number ? `, Page ${c.page_number}` : ""}) with ${(c.similarity_score * 100).toFixed(1)}% semantic retrieval similarity. This historical record discusses overlapping mechanisms or failure patterns that may inform investigation of "${currentProblem}", though engineers should verify whether root causes match before applying the same fix.`,
      })),
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey });
    const prompt = `You are analyzing historical organizational records to assist with a current problem.
Current Problem: "${currentProblem}"

For each candidate below, return a JSON array of objects with {"chunk_id": "...", "why_relevant": "..."}.
Rules:
- Explain concretely why the historical finding may be relevant to the current problem.
- Distinguish documented historical facts from AI-suggested relevance.
- NEVER claim the two problems are identical simply because they are semantically similar.
- Keep each explanation 2-3 sentences.

Candidates:
${candidates
  .map(
    (c) =>
      `chunk_id: ${c.chunk_id}
historical_project: ${c.historical_project}
filename: ${c.filename} (Page ${c.page_number ?? "N/A"})
similarity_score: ${(c.similarity_score * 100).toFixed(1)}%
excerpt: ${c.previous_finding}`
  )
  .join("\n---\n")}`;

    const response = await ai.models.generateContent({
      model: cfg.geminiChatModel,
      contents: prompt,
      config: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    });

    const parsed = JSON.parse(response.text || "[]");
    const reasonMap = new Map<string, string>();
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item?.chunk_id && typeof item.why_relevant === "string") {
          reasonMap.set(item.chunk_id, item.why_relevant.trim());
        }
      }
    }

    return {
      aiMode: "gemini",
      discoveries: candidates.map((c) => ({
        ...c,
        why_relevant:
          reasonMap.get(c.chunk_id) ||
          `Historical context from ${c.historical_project} shares overlapping technical concepts with your current challenge; review the documented finding to verify applicability.`,
      })),
    };
  } catch (err) {
    console.warn("Gemini forgotten-knowledge fallback triggered:", err);
    return {
      aiMode: "demo",
      discoveries: candidates.map((c) => ({
        ...c,
        why_relevant: `Retrieved from ${c.historical_project} (${c.filename}) with ${(c.similarity_score * 100).toFixed(1)}% retrieval similarity. Review the documented finding and verify whether your runtime symptoms match the historical root cause.`,
      })),
    };
  }
}
