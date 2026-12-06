import crypto from "node:crypto";
import type {
  ChatCitation,
  ChatTurn,
  ConnectionsPayload,
  DashboardPayload,
  EchoDocument,
  ForgottenKnowledgeDiscovery,
  GraphEdge,
  GraphNode,
  KnowledgeChunk,
  KnowledgeEvent,
} from "@/types/echo";
import { chunkPages, type PageText } from "./chunker";
import { buildDemoDataset, SAMPLE_DOCUMENTS } from "./demo-data";
import {
  buildDeterministicEmbedding,
  cosineSimilarity,
  generateEmbedding,
  generateEmbeddingsBatch,
  lexicalOverlapScore,
} from "./embeddings";
import { getServerConfig, getSystemStatus } from "./env";
import {
  explainForgottenKnowledge,
  generateGroundedChatAnswer,
  summarizeAndExtractEvents,
} from "./gemini";
import {
  deleteFileFromSupabaseStorage,
  getSupabaseAdmin,
  uploadFileToSupabaseStorage,
} from "./supabase";

interface DemoStoreState {
  documents: EchoDocument[];
  chunks: Array<
    KnowledgeChunk & {
      filename: string;
      project_name: string;
      is_demo: boolean;
      embedding: number[];
    }
  >;
  events: KnowledgeEvent[];
  chatHistory: ChatTurn[];
}

declare global {
  var __echoDemoStore: DemoStoreState | undefined;
}

function getDemoStore(): DemoStoreState {
  if (!globalThis.__echoDemoStore) {
    const seed = buildDemoDataset();
    globalThis.__echoDemoStore = {
      documents: seed.documents,
      chunks: seed.chunks.map((c) => ({
        ...c,
        embedding: buildDeterministicEmbedding(
          `${c.project_name} ${c.filename} ${c.content}`
        ),
      })),
      events: seed.events,
      chatHistory: [],
    };
  }
  return globalThis.__echoDemoStore;
}

let supabaseSeedChecked = false;

async function ensureSupabaseSeeded(): Promise<void> {
  if (supabaseSeedChecked) return;
  const supabase = getSupabaseAdmin();
  if (!supabase) return;

  try {
    const { count, error } = await supabase
      .from("documents")
      .select("id", { count: "exact", head: true });

    if (error) {
      console.warn("Supabase schema check warning:", error.message);
      return;
    }

    supabaseSeedChecked = true;
    if ((count ?? 0) > 0) return;

    for (const seed of SAMPLE_DOCUMENTS) {
      const { error: docErr } = await supabase.from("documents").insert({
        id: seed.id,
        filename: seed.filename,
        file_type: seed.file_type,
        storage_path: seed.storage_path,
        summary: seed.summary,
        project_name: seed.project_name,
        is_demo: true,
        created_at: seed.created_at,
      });
      if (docErr) continue;

      const chunks = chunkPages(seed.pages);
      const embeddings = await generateEmbeddingsBatch(
        chunks.map((c) => `${seed.project_name} ${seed.filename} ${c.content}`)
      );

      if (chunks.length > 0) {
        await supabase.from("knowledge_chunks").insert(
          chunks.map((chunk, idx) => ({
            document_id: seed.id,
            content: chunk.content,
            page_number: chunk.pageNumber,
            embedding: embeddings[idx],
            created_at: seed.created_at,
          }))
        );
      }

      if (seed.events.length > 0) {
        await supabase.from("knowledge_events").insert(
          seed.events.map((evt) => ({
            id: evt.id,
            title: evt.title,
            description: evt.description,
            project_name: seed.project_name,
            event_type: evt.event_type,
            source_document_id: seed.id,
            is_demo: true,
            created_at: evt.created_at,
          }))
        );
      }
    }
  } catch (err) {
    console.warn("Supabase seed check failed:", err);
  }
}

export async function listDocuments(): Promise<EchoDocument[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const store = getDemoStore();
    return [...store.documents].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  await ensureSupabaseSeeded();
  const [{ data: docs, error }, { data: chunkRows }] = await Promise.all([
    supabase
      .from("documents")
      .select("id, filename, file_type, storage_path, summary, project_name, is_demo, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("knowledge_chunks").select("document_id"),
  ]);

  if (error) throw new Error(error.message);

  const countMap = new Map<string, number>();
  for (const row of chunkRows || []) {
    countMap.set(row.document_id, (countMap.get(row.document_id) || 0) + 1);
  }

  return (docs || []).map((d) => ({
    ...d,
    project_name: d.project_name || "General",
    is_demo: Boolean(d.is_demo),
    chunk_count: countMap.get(d.id) || 0,
  }));
}

export async function getDocumentDetails(documentId: string): Promise<{
  document: EchoDocument;
  chunks: KnowledgeChunk[];
  events: KnowledgeEvent[];
} | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const store = getDemoStore();
    const doc = store.documents.find((d) => d.id === documentId);
    if (!doc) return null;
    return {
      document: doc,
      chunks: store.chunks
        .filter((c) => c.document_id === documentId)
        .map(({ embedding: _e, filename: _f, project_name: _p, is_demo: _d, ...rest }) => rest),
      events: store.events.filter((e) => e.source_document_id === documentId),
    };
  }

  await ensureSupabaseSeeded();
  const { data: doc, error } = await supabase
    .from("documents")
    .select("id, filename, file_type, storage_path, summary, project_name, is_demo, created_at")
    .eq("id", documentId)
    .single();

  if (error || !doc) return null;

  const [{ data: chunks }, { data: events }] = await Promise.all([
    supabase
      .from("knowledge_chunks")
      .select("id, document_id, content, page_number, created_at")
      .eq("document_id", documentId)
      .order("page_number", { ascending: true }),
    supabase
      .from("knowledge_events")
      .select("id, title, description, project_name, event_type, source_document_id, is_demo, created_at")
      .eq("source_document_id", documentId)
      .order("created_at", { ascending: false }),
  ]);

  return {
    document: {
      ...doc,
      chunk_count: (chunks || []).length,
    },
    chunks: chunks || [],
    events: (events || []).map((e) => ({
      ...e,
      source_filename: doc.filename,
    })),
  };
}

export async function ingestDocument(params: {
  filename: string;
  fileType: string;
  projectName: string;
  pages: PageText[];
  fullText: string;
  rawBuffer?: Buffer;
}): Promise<{
  document: EchoDocument;
  chunksCreated: number;
  eventsCreated: number;
}> {
  const documentId = crypto.randomUUID();
  const now = new Date().toISOString();
  const cleanProject = params.projectName.trim() || "General";

  const chunks = chunkPages(params.pages);
  if (chunks.length === 0) {
    throw new Error("Document produced zero indexable text chunks.");
  }

  const [{ summary, events }, embeddings] = await Promise.all([
    summarizeAndExtractEvents(params.filename, cleanProject, params.fullText),
    generateEmbeddingsBatch(
      chunks.map((c) => `${cleanProject} ${params.filename} ${c.content}`)
    ),
  ]);

  const storagePath = `uploads/${documentId}/${params.filename}`;
  const supabase = getSupabaseAdmin();

  if (!supabase) {
    const store = getDemoStore();
    const docRecord: EchoDocument = {
      id: documentId,
      filename: params.filename,
      file_type: params.fileType,
      storage_path: `demo/${storagePath}`,
      summary,
      project_name: cleanProject,
      is_demo: false,
      chunk_count: chunks.length,
      created_at: now,
    };

    store.documents.unshift(docRecord);
    chunks.forEach((chunk, idx) => {
      store.chunks.push({
        id: crypto.randomUUID(),
        document_id: documentId,
        content: chunk.content,
        page_number: chunk.pageNumber,
        embedding: embeddings[idx],
        created_at: now,
        filename: params.filename,
        project_name: cleanProject,
        is_demo: false,
      });
    });

    events.forEach((evt) => {
      store.events.unshift({
        id: crypto.randomUUID(),
        title: evt.title,
        description: evt.description,
        project_name: cleanProject,
        event_type: evt.event_type,
        source_document_id: documentId,
        source_filename: params.filename,
        is_demo: false,
        created_at: now,
      });
    });

    return {
      document: docRecord,
      chunksCreated: chunks.length,
      eventsCreated: events.length,
    };
  }

  let savedStoragePath = storagePath;
  if (params.rawBuffer) {
    savedStoragePath = await uploadFileToSupabaseStorage(
      storagePath,
      params.rawBuffer,
      params.fileType
    );
  } else {
    savedStoragePath = await uploadFileToSupabaseStorage(
      storagePath,
      Buffer.from(params.fullText, "utf-8"),
      "text/plain"
    );
  }

  const { data: insertedDoc, error: docError } = await supabase
    .from("documents")
    .insert({
      id: documentId,
      filename: params.filename,
      file_type: params.fileType,
      storage_path: savedStoragePath,
      summary,
      project_name: cleanProject,
      is_demo: false,
      created_at: now,
    })
    .select("id, filename, file_type, storage_path, summary, project_name, is_demo, created_at")
    .single();

  if (docError || !insertedDoc) {
    throw new Error(docError?.message || "Failed to save document metadata");
  }

  const { error: chunkError } = await supabase.from("knowledge_chunks").insert(
    chunks.map((chunk, idx) => ({
      document_id: documentId,
      content: chunk.content,
      page_number: chunk.pageNumber,
      embedding: embeddings[idx],
      created_at: now,
    }))
  );

  if (chunkError) {
    throw new Error(`Failed to save knowledge chunks: ${chunkError.message}`);
  }

  if (events.length > 0) {
    const { error: evtError } = await supabase.from("knowledge_events").insert(
      events.map((evt) => ({
        title: evt.title,
        description: evt.description,
        project_name: cleanProject,
        event_type: evt.event_type,
        source_document_id: documentId,
        is_demo: false,
        created_at: now,
      }))
    );
    if (evtError) {
      console.warn("Failed to insert extracted events:", evtError.message);
    }
  }

  return {
    document: { ...insertedDoc, chunk_count: chunks.length },
    chunksCreated: chunks.length,
    eventsCreated: events.length,
  };
}

export async function deleteDocument(documentId: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const store = getDemoStore();
    const before = store.documents.length;
    store.documents = store.documents.filter((d) => d.id !== documentId);
    store.chunks = store.chunks.filter((c) => c.document_id !== documentId);
    store.events = store.events.filter(
      (e) => e.source_document_id !== documentId
    );
    return store.documents.length < before;
  }

  const { data: doc } = await supabase
    .from("documents")
    .select("storage_path")
    .eq("id", documentId)
    .single();

  if (doc?.storage_path) {
    await deleteFileFromSupabaseStorage(doc.storage_path);
  }

  const { error } = await supabase
    .from("documents")
    .delete()
    .eq("id", documentId);

  if (error) throw new Error(error.message);
  return true;
}

export async function semanticSearch(
  query: string,
  topK = 5,
  threshold = 0.24
): Promise<ChatCitation[]> {
  const queryEmbedding = await generateEmbedding(query);
  const supabase = getSupabaseAdmin();

  if (!supabase) {
    const store = getDemoStore();
    const ranked = store.chunks
      .map((chunk) => {
        const vecScore = cosineSimilarity(queryEmbedding, chunk.embedding);
        const lexScore = lexicalOverlapScore(
          query,
          `${chunk.project_name} ${chunk.filename} ${chunk.content}`
        );
        const combined = Math.min(0.98, vecScore * 0.62 + lexScore * 0.55);
        return { chunk, score: combined };
      })
      .filter((item) => item.score >= threshold)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    return ranked.map(({ chunk, score }) => ({
      chunk_id: chunk.id,
      document_id: chunk.document_id,
      filename: chunk.filename,
      project_name: chunk.project_name,
      page_number: chunk.page_number,
      excerpt: chunk.content,
      similarity: Number(score.toFixed(4)),
      is_demo: chunk.is_demo,
    }));
  }

  await ensureSupabaseSeeded();
  const { data, error } = await supabase.rpc("match_knowledge_chunks", {
    query_embedding: queryEmbedding,
    match_threshold: getServerConfig().isGeminiConfigured ? 0.35 : 0.18,
    match_count: topK,
  });

  if (error) {
    throw new Error(`Vector search failed: ${error.message}`);
  }

  return (data || []).map(
    (row: {
      chunk_id: string;
      document_id: string;
      filename: string;
      project_name: string;
      is_demo: boolean;
      content: string;
      page_number: number | null;
      similarity: number;
    }) => ({
      chunk_id: row.chunk_id,
      document_id: row.document_id,
      filename: row.filename,
      project_name: row.project_name || "General",
      page_number: row.page_number,
      excerpt: row.content,
      similarity: Number(row.similarity),
      is_demo: Boolean(row.is_demo),
    })
  );
}

export async function askEchoChat(params: {
  conversationId: string;
  question: string;
}): Promise<ChatTurn> {
  const supabase = getSupabaseAdmin();
  let priorTurns: ChatTurn[] = [];

  if (!supabase) {
    priorTurns = getDemoStore().chatHistory.filter(
      (t) => t.conversation_id === params.conversationId
    );
  } else {
    const { data } = await supabase
      .from("chat_history")
      .select("id, conversation_id, question, answer, citations, insufficient_evidence, created_at")
      .eq("conversation_id", params.conversationId)
      .order("created_at", { ascending: true })
      .limit(10);

    priorTurns = (data || []).map((row) => ({
      ...row,
      citations: Array.isArray(row.citations) ? row.citations : [],
      ai_mode: getServerConfig().isGeminiConfigured ? "gemini" : "demo",
    }));
  }

  // Enrich retrieval query with recent user context for follow-ups
  const lastTurn = priorTurns[priorTurns.length - 1];
  const retrievalQuery =
    lastTurn && params.question.split(/\s+/).length <= 8
      ? `${lastTurn.question} ${params.question}`
      : params.question;

  const citations = await semanticSearch(retrievalQuery, 5, 0.22);
  const generated = await generateGroundedChatAnswer(
    params.question,
    citations,
    priorTurns
  );

  const turn: ChatTurn = {
    id: crypto.randomUUID(),
    conversation_id: params.conversationId,
    question: params.question,
    answer: generated.answer,
    citations: generated.insufficientEvidence ? [] : citations,
    insufficient_evidence: generated.insufficientEvidence,
    ai_mode: generated.aiMode,
    created_at: new Date().toISOString(),
  };

  if (!supabase) {
    getDemoStore().chatHistory.push(turn);
  } else {
    const { error } = await supabase.from("chat_history").insert({
      id: turn.id,
      conversation_id: turn.conversation_id,
      question: turn.question,
      answer: turn.answer,
      citations: turn.citations,
      insufficient_evidence: turn.insufficient_evidence,
      created_at: turn.created_at,
    });
    if (error) {
      console.warn("Failed to persist chat_history:", error.message);
    }
  }

  return turn;
}

export async function discoverForgottenKnowledge(problem: string): Promise<{
  discoveries: ForgottenKnowledgeDiscovery[];
  aiMode: "gemini" | "demo";
}> {
  const matches = await semanticSearch(problem, 6, 0.2);
  if (matches.length === 0) {
    return {
      discoveries: [],
      aiMode: getServerConfig().isGeminiConfigured ? "gemini" : "demo",
    };
  }

  // Group top matching chunks by document so both matching symptoms and
  // documented solutions from the same record are preserved.
  const perDoc = new Map<
    string,
    { best: ChatCitation; chunks: ChatCitation[] }
  >();
  for (const match of matches) {
    const existing = perDoc.get(match.document_id);
    if (!existing) {
      perDoc.set(match.document_id, { best: match, chunks: [match] });
    } else {
      if (match.similarity > existing.best.similarity) {
        existing.best = match;
      }
      if (
        existing.chunks.length < 2 &&
        !existing.chunks.some((c) => c.chunk_id === match.chunk_id)
      ) {
        existing.chunks.push(match);
      }
    }
  }

  const topDocs = Array.from(perDoc.values())
    .sort((a, b) => b.best.similarity - a.best.similarity)
    .slice(0, 4);

  const allEvents = await listTimelineEvents();
  const candidates = topDocs.map(({ best, chunks }) => {
    const orderedChunks = [...chunks].sort(
      (a, b) => (a.page_number ?? 999) - (b.page_number ?? 999)
    );
    const combinedExcerpt =
      orderedChunks.length === 1
        ? orderedChunks[0].excerpt
        : orderedChunks
            .map(
              (c) =>
                `[Page ${c.page_number ?? "N/A"}]\n${c.excerpt}`
            )
            .join("\n\n");

    return {
      chunk_id: best.chunk_id,
      document_id: best.document_id,
      filename: best.filename,
      historical_project: best.project_name,
      page_number: best.page_number,
      previous_finding: combinedExcerpt,
      similarity_score: best.similarity,
      is_demo: best.is_demo,
      related_events: allEvents
        .filter((e) => e.source_document_id === best.document_id)
        .map((e) => ({
          id: e.id,
          title: e.title,
          event_type: e.event_type,
          description: e.description,
          created_at: e.created_at,
        })),
    };
  });

  return explainForgottenKnowledge(problem, candidates);
}

export async function listTimelineEvents(): Promise<KnowledgeEvent[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return [...getDemoStore().events].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  await ensureSupabaseSeeded();
  const [{ data: events, error }, { data: docs }] = await Promise.all([
    supabase
      .from("knowledge_events")
      .select("id, title, description, project_name, event_type, source_document_id, is_demo, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("documents").select("id, filename"),
  ]);

  if (error) throw new Error(error.message);

  const filenameMap = new Map<string, string>();
  for (const d of docs || []) {
    filenameMap.set(d.id, d.filename);
  }

  return (events || []).map((e) => ({
    ...e,
    source_filename: filenameMap.get(e.source_document_id) || "Document",
    is_demo: Boolean(e.is_demo),
  }));
}

export async function getDashboardData(): Promise<DashboardPayload> {
  const [documents, events] = await Promise.all([
    listDocuments(),
    listTimelineEvents(),
  ]);

  let totalChunks = 0;
  for (const doc of documents) {
    totalChunks += doc.chunk_count ?? 0;
  }

  const projects = new Set(documents.map((d) => d.project_name));
  const importantDecisions = events
    .filter((e) => e.event_type === "decision" || e.event_type === "historical_solution")
    .slice(0, 4);

  const solutions = events.filter((e) => e.event_type === "historical_solution");
  const forgottenHighlights = (solutions.length > 0 ? solutions : events)
    .slice(0, 2)
    .map((evt) => ({
      id: evt.id,
      title: evt.title,
      historical_project: evt.project_name,
      source_document: evt.source_filename || "Historical Record",
      source_document_id: evt.source_document_id,
      insight: evt.description,
      suggested_query:
        evt.project_name === "Project Orion"
          ? "Our application is experiencing repeated database connection failures."
          : `We are facing issues related to ${evt.title}`,
      is_demo: Boolean(evt.is_demo),
    }));

  return {
    status: getSystemStatus(),
    metrics: {
      total_documents: documents.length,
      total_chunks: totalChunks,
      total_events: events.length,
      active_projects: projects.size,
    },
    recent_activities: events.slice(0, 5),
    recent_documents: documents.slice(0, 5),
    important_decisions: importantDecisions,
    forgotten_highlights: forgottenHighlights,
  };
}

export async function getConnectionsGraph(): Promise<ConnectionsPayload> {
  const [documents, events] = await Promise.all([
    listDocuments(),
    listTimelineEvents(),
  ]);

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const projectSet = new Set<string>();

  for (const doc of documents) {
    projectSet.add(doc.project_name);
  }
  for (const evt of events) {
    projectSet.add(evt.project_name);
  }

  const projects = Array.from(projectSet).sort();

  for (const project of projects) {
    const isDemo = documents
      .filter((d) => d.project_name === project)
      .every((d) => d.is_demo);
    nodes.push({
      id: `project:${project}`,
      label: project,
      kind: "project",
      subtitle: `Organizational project workspace containing ${
        documents.filter((d) => d.project_name === project).length
      } indexed document(s).`,
      project_name: project,
      is_demo: isDemo,
    });
  }

  for (const doc of documents) {
    const docNodeId = `doc:${doc.id}`;
    nodes.push({
      id: docNodeId,
      label: doc.filename,
      kind: "document",
      subtitle: doc.summary,
      project_name: doc.project_name,
      document_id: doc.id,
      is_demo: doc.is_demo,
    });
    edges.push({
      id: `edge:project-${doc.project_name}-doc-${doc.id}`,
      source: `project:${doc.project_name}`,
      target: docNodeId,
      relation: "contains_document",
    });
  }

  const issueNodes: Array<{ nodeId: string; event: KnowledgeEvent }> = [];
  const solutionNodes: Array<{ nodeId: string; event: KnowledgeEvent }> = [];

  for (const evt of events) {
    const kind: GraphNode["kind"] =
      evt.event_type === "technical_issue"
        ? "technical_issue"
        : evt.event_type === "historical_solution"
          ? "historical_solution"
          : "decision";

    const evtNodeId = `event:${evt.id}`;
    nodes.push({
      id: evtNodeId,
      label: evt.title,
      kind,
      subtitle: evt.description,
      project_name: evt.project_name,
      document_id: evt.source_document_id,
      is_demo: evt.is_demo,
    });

    edges.push({
      id: `edge:doc-${evt.source_document_id}-evt-${evt.id}`,
      source: `doc:${evt.source_document_id}`,
      target: evtNodeId,
      relation:
        evt.event_type === "technical_issue"
          ? "reports_issue"
          : evt.event_type === "historical_solution"
            ? "documents_solution"
            : "records_event",
    });

    if (evt.event_type === "technical_issue" || evt.event_type === "project_update") {
      issueNodes.push({ nodeId: evtNodeId, event: evt });
    }
    if (evt.event_type === "historical_solution") {
      solutionNodes.push({ nodeId: evtNodeId, event: evt });
    }
  }

  // Create cross-record solution links when keyword overlap is meaningful
  for (const issue of issueNodes) {
    for (const sol of solutionNodes) {
      if (issue.event.id === sol.event.id) continue;
      const overlap = lexicalOverlapScore(
        `${issue.event.title} ${issue.event.description}`,
        `${sol.event.title} ${sol.event.description}`
      );
      if (overlap >= 0.16) {
        edges.push({
          id: `edge:sol-${sol.event.id}-issue-${issue.event.id}`,
          source: sol.nodeId,
          target: issue.nodeId,
          relation: "addresses_similar_issue",
        });
      }
    }
  }

  return { nodes, edges, projects };
}
