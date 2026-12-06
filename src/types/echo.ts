export type EventType =
  | "decision"
  | "meeting_summary"
  | "project_update"
  | "technical_issue"
  | "historical_solution";

export interface EchoDocument {
  id: string;
  filename: string;
  file_type: string;
  storage_path: string;
  summary: string;
  project_name: string;
  is_demo: boolean;
  chunk_count?: number;
  created_at: string;
}

export interface KnowledgeChunk {
  id: string;
  document_id: string;
  content: string;
  page_number: number | null;
  embedding?: number[];
  created_at: string;
}

export interface KnowledgeEvent {
  id: string;
  title: string;
  description: string;
  project_name: string;
  event_type: EventType;
  source_document_id: string;
  source_filename?: string;
  is_demo?: boolean;
  created_at: string;
}

export interface ChatCitation {
  chunk_id: string;
  document_id: string;
  filename: string;
  project_name: string;
  page_number: number | null;
  excerpt: string;
  similarity: number;
  is_demo: boolean;
}

export interface ChatTurn {
  id: string;
  conversation_id: string;
  question: string;
  answer: string;
  citations: ChatCitation[];
  insufficient_evidence: boolean;
  ai_mode: "gemini" | "demo";
  created_at: string;
}

export interface ForgottenKnowledgeDiscovery {
  chunk_id: string;
  document_id: string;
  filename: string;
  historical_project: string;
  page_number: number | null;
  previous_finding: string;
  why_relevant: string;
  similarity_score: number;
  is_demo: boolean;
  related_events: Array<{
    id: string;
    title: string;
    event_type: EventType;
    description: string;
    created_at: string;
  }>;
}

export interface SystemStatus {
  supabase_configured: boolean;
  gemini_configured: boolean;
  demo_mode: boolean;
  storage_bucket: string;
  chat_model: string;
  embedding_model: string;
  max_upload_size_mb: number;
}

export interface DashboardPayload {
  status: SystemStatus;
  metrics: {
    total_documents: number;
    total_chunks: number;
    total_events: number;
    active_projects: number;
  };
  recent_activities: KnowledgeEvent[];
  recent_documents: EchoDocument[];
  important_decisions: KnowledgeEvent[];
  forgotten_highlights: Array<{
    id: string;
    title: string;
    historical_project: string;
    source_document: string;
    source_document_id: string;
    insight: string;
    suggested_query: string;
    is_demo: boolean;
  }>;
}

export interface GraphNode {
  id: string;
  label: string;
  kind: "project" | "document" | "decision" | "technical_issue" | "historical_solution";
  subtitle: string;
  project_name?: string;
  document_id?: string;
  is_demo?: boolean;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
}

export interface ConnectionsPayload {
  nodes: GraphNode[];
  edges: GraphEdge[];
  projects: string[];
}
