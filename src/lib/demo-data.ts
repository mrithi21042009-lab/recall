import type { EchoDocument, KnowledgeChunk, KnowledgeEvent } from "@/types/echo";
import { chunkPages } from "./chunker";

export interface SampleDocumentSeed {
  id: string;
  filename: string;
  file_type: string;
  storage_path: string;
  project_name: string;
  summary: string;
  created_at: string;
  pages: Array<{ pageNumber: number; text: string }>;
  events: Array<{
    id: string;
    title: string;
    description: string;
    event_type: KnowledgeEvent["event_type"];
    created_at: string;
  }>;
}

export const SAMPLE_DOCUMENTS: SampleDocumentSeed[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    filename: "01_project_orion_db_connection_postmortem.txt",
    file_type: "text/plain",
    storage_path: "demo/01_project_orion_db_connection_postmortem.txt",
    project_name: "Project Orion",
    summary:
      "[SAMPLE DATA] 2025 post-mortem for Project Orion detailing repeated PostgreSQL database connection pool exhaustion under microservice traffic bursts and the permanent PgBouncer + TCP keepalive solution.",
    created_at: "2025-08-19T14:30:00.000Z",
    pages: [
      {
        pageNumber: 1,
        text: `[SAMPLE ORGANIZATIONAL RECORD - PROJECT ORION]
Title: Project Orion Incident Post-Mortem — Database Connection Exhaustion
Date: August 19, 2025
Author: Platform SRE Team (Marcus Chen, Linnea Berg)

Incident Summary:
Between August 12 and August 18, 2025, Project Orion experienced repeated database connection failures across API workers during peak ingestion windows. Applications logged "FATAL: remaining connection slots are reserved for non-replication superuser connections" and intermittent ECONNRESET socket drops.

Root Cause Analysis:
1. Each containerized API replica opened up to 25 persistent PostgreSQL connections, quickly exceeding the managed PostgreSQL max_connections limit of 200 during autoscaling bursts.
2. Idle connections behind the cloud NAT gateway were silently dropped after 300 seconds without TCP keepalive probes, causing stale pool sockets and repeated connection failures on the next query.`,
      },
      {
        pageNumber: 2,
        text: `Historical Solution & Remediation (Implemented August 19, 2025):
1. Deployed PgBouncer in transaction-pooling mode in front of PostgreSQL, multiplexing 1,200 application connections safely onto 45 backend database connections.
2. Reduced per-service pool size cap from 25 to 6 connections and enforced idle_in_transaction_session_timeout = 15000ms.
3. Enabled OS and client TCP keepalives (keepalives_idle=60, keepalives_interval=10, keepalives_count=5) and added exponential backoff with jitter for transient handshake retries.

Outcome:
Database connection failures dropped from 420 errors/day to 0 over the following 90 days, and P99 query latency improved by 38%.`,
      },
    ],
    events: [
      {
        id: "22222222-1111-4111-8111-222222222101",
        title: "PostgreSQL Connection Pool Exhaustion Outage",
        description:
          "Project Orion API workers suffered repeated database connection failures caused by unpooled autoscaling connections and silent NAT idle timeouts.",
        event_type: "technical_issue",
        created_at: "2025-08-14T10:00:00.000Z",
      },
      {
        id: "22222222-1111-4111-8111-222222222102",
        title: "PgBouncer Transaction Pooling & Keepalive Fix",
        description:
          "Resolved repeated database connection failures in Project Orion by introducing PgBouncer transaction pooling, capping per-pod pools to 6, and configuring 60s TCP keepalives.",
        event_type: "historical_solution",
        created_at: "2025-08-19T16:00:00.000Z",
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    filename: "02_project_alpha_decisions_and_budget.txt",
    file_type: "text/plain",
    storage_path: "demo/02_project_alpha_decisions_and_budget.txt",
    project_name: "Project Alpha",
    summary:
      "[SAMPLE DATA] Consolidated Project Alpha kickoff, February SOC2 & multi-region scope expansion, and March steering committee decision increasing budget from $420,000 to $680,000.",
    created_at: "2026-03-11T11:15:00.000Z",
    pages: [
      {
        pageNumber: 1,
        text: `[SAMPLE ORGANIZATIONAL RECORD - PROJECT ALPHA]
Title: Project Alpha — Kickoff & Requirements Evolution (Jan–Mar 2026)
Participants: Elena Vance, Marcus Chen, Priya Nair, David Sterling

January 14, 2026 Kickoff Decisions:
- Decided to build Project Alpha's enterprise telemetry platform with a modular API and TypeScript analytics dashboard.
- Approved initial Phase 1 budget of $420,000 with an April 15, 2026 beta target.
- Assigned Marcus Chen to lead backend architecture and schema design, Priya Nair to frontend analytics, and David Sterling to cloud procurement.

February 18, 2026 Major Challenges & Scope Expansion:
- Enterprise pilot feedback introduced three mandatory requirements: SOC2 audit logging, US/EU multi-region failover, and role-based masking for regulated financial telemetry streams.
- Challenge: Adding compliance tooling and multi-region failover required an extra $260,000 and two contract SRE engineers, threatening a 6-week delay.`,
      },
      {
        pageNumber: 2,
        text: `March 11, 2026 Steering Committee Approval:
- Decision: Approved revised Project Alpha budget increase from $420,000 to $680,000 (+$260,000) to fund SOC2 compliance, multi-region failover, and real-time anomaly detection.
- Decision: Confirmed approval of two contract SRE hires to protect delivery velocity.
- Milestone Update: Adjusted Phase 1 beta release date from April 15, 2026 to May 5, 2026 to accommodate SOC2 penetration testing.`,
      },
    ],
    events: [
      {
        id: "22222222-1111-4111-8111-222222222103",
        title: "Project Alpha Kickoff & $420K Baseline Budget",
        description:
          "Steering committee approved Project Alpha architecture baseline and initial $420,000 budget targeting April 15, 2026.",
        event_type: "meeting_summary",
        created_at: "2026-01-14T09:30:00.000Z",
      },
      {
        id: "22222222-1111-4111-8111-222222222104",
        title: "Project Alpha Budget Expanded to $680K for SOC2 & Failover",
        description:
          "Approved +$260,000 budget increase, two contract SRE hires, and May 5, 2026 beta milestone to deliver SOC2 audit logging and multi-region failover.",
        event_type: "decision",
        created_at: "2026-03-11T11:15:00.000Z",
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    filename: "03_project_helios_database_optimization.txt",
    file_type: "text/plain",
    storage_path: "demo/03_project_helios_database_optimization.txt",
    project_name: "Project Helios",
    summary:
      "[SAMPLE DATA] Project Helios engineering report covering database optimization via partial composite indexes, keyset pagination, and Redis stampede protection.",
    created_at: "2026-05-22T15:45:00.000Z",
    pages: [
      {
        pageNumber: 1,
        text: `[SAMPLE ORGANIZATIONAL RECORD - PROJECT HELIOS]
Title: Project Helios — Server Spike & Database Optimization Report
Date: May 22, 2026
Prepared by: Backend Performance Guild

Previous Server & Database Issue:
During Q2 load testing, Project Helios API servers experienced CPU saturation at 98% and slow database queries (>4.2s) on the analytics events table (48 million rows).

Database Optimization Actions Implemented:
1. Added composite partial index ON events (organization_id, created_at DESC) WHERE archived = false, shrinking index memory footprint by 71%.
2. Replaced OFFSET-based SQL pagination with cursor/keyset pagination, cutting sequential table scans.
3. Solved the server cache-stampede issue by adding single-flight request coalescing and randomized TTL jitter (300s +/- 45s) in Redis.
4. Upgraded pgvector similarity search index from IVFFlat to HNSW (m=16, ef_construction=64), reducing 95th percentile vector query time from 410ms to 19ms.`,
      },
    ],
    events: [
      {
        id: "22222222-1111-4111-8111-222222222105",
        title: "API Server CPU Saturation & Cache Stampede",
        description:
          "Project Helios servers hit 98% CPU during Q2 load tests due to unindexed event scans and synchronized Redis cache expiration.",
        event_type: "technical_issue",
        created_at: "2026-05-18T13:00:00.000Z",
      },
      {
        id: "22222222-1111-4111-8111-222222222106",
        title: "Composite Partial Indexes & HNSW Vector Optimization",
        description:
          "Implemented partial composite indexes, keyset pagination, single-flight Redis caching, and pgvector HNSW indexing to cut vector latency from 410ms to 19ms.",
        event_type: "historical_solution",
        created_at: "2026-05-22T15:45:00.000Z",
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    filename: "04_project_nova_weekly_engineering_sync.txt",
    file_type: "text/plain",
    storage_path: "demo/04_project_nova_weekly_engineering_sync.txt",
    project_name: "Project Nova",
    summary:
      "[SAMPLE DATA] Project Nova weekly sync reporting new intermittent database connection drops in staging and initiating an architectural search for past connection pooling fixes.",
    created_at: "2026-11-18T09:00:00.000Z",
    pages: [
      {
        pageNumber: 1,
        text: `[SAMPLE ORGANIZATIONAL RECORD - PROJECT NOVA]
Title: Project Nova — Weekly Engineering Sync
Date: November 18, 2026
Attendees: Sarah Kim, Devon Patel, Elena Vance

Project Update & Current Challenge:
- Project Nova's new event-ingestion microservice passed functional QA, but staging stress tests show repeated database connection failures whenever workers scale past 12 replicas.
- Devon noted that idle worker connections also reset unexpectedly after ~5 minutes behind the VPC gateway.
- Action Item: Research whether any previous organization team solved PostgreSQL connection exhaustion or idle socket drops before building a custom retry daemon.`,
      },
    ],
    events: [
      {
        id: "22222222-1111-4111-8111-222222222107",
        title: "Project Nova Staging DB Connection Failures Reported",
        description:
          "Weekly sync flagged repeated database connection failures above 12 worker replicas and idle socket resets after 5 minutes; team requested historical review.",
        event_type: "project_update",
        created_at: "2026-11-18T09:00:00.000Z",
      },
    ],
  },
];

export interface DemoDataset {
  documents: EchoDocument[];
  chunks: Array<KnowledgeChunk & { filename: string; project_name: string; is_demo: boolean }>;
  events: KnowledgeEvent[];
}

export function buildDemoDataset(): DemoDataset {
  const documents: EchoDocument[] = [];
  const chunks: Array<
    KnowledgeChunk & { filename: string; project_name: string; is_demo: boolean }
  > = [];
  const events: KnowledgeEvent[] = [];

  for (const seed of SAMPLE_DOCUMENTS) {
    const docChunks = chunkPages(seed.pages);
    documents.push({
      id: seed.id,
      filename: seed.filename,
      file_type: seed.file_type,
      storage_path: seed.storage_path,
      summary: seed.summary,
      project_name: seed.project_name,
      is_demo: true,
      chunk_count: docChunks.length,
      created_at: seed.created_at,
    });

    docChunks.forEach((chunk, idx) => {
      chunks.push({
        id: `${seed.id.slice(0, 32)}${String(idx + 1).padStart(4, "0")}`,
        document_id: seed.id,
        content: chunk.content,
        page_number: chunk.pageNumber,
        created_at: seed.created_at,
        filename: seed.filename,
        project_name: seed.project_name,
        is_demo: true,
      });
    });

    for (const evt of seed.events) {
      events.push({
        id: evt.id,
        title: evt.title,
        description: evt.description,
        project_name: seed.project_name,
        event_type: evt.event_type,
        source_document_id: seed.id,
        source_filename: seed.filename,
        is_demo: true,
        created_at: evt.created_at,
      });
    }
  }

  return { documents, chunks, events };
}
