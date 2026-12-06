# ECHO AI – Your Organization's Intelligent Memory

**ECHO AI** is an AI-powered organizational memory platform built with **Next.js (App Router, React, TypeScript)**, **Tailwind CSS**, **Lucide React**, **Google Gemini API**, **Supabase PostgreSQL + pgvector**, and **Supabase Storage**, ready for deployment on **Vercel**.

It helps teams ingest scattered documents and meeting notes, retrieve grounded answers with source citations and page numbers, explore chronological project memory, visualize cross-project relationships, and surface forgotten historical solutions when new technical problems emerge.

## Core Capabilities

- **Dashboard (`/`)**: Live database counts (or clearly labelled Demonstration Data in Demo Mode), recent organizational activities, recently uploaded documents, important historical decisions, AI-discovered forgotten knowledge, and the `"Ask your organization's memory"` search bar.
- **Knowledge Upload (`/upload`)**: Multi-file upload for **PDF**, **DOCX**, and **TXT/MD** plus manual text input. Extracts page-aware text, chunks content, generates 768-dimension embeddings, stores files in Supabase Storage, writes metadata/chunks/events to PostgreSQL, and generates AI summaries.
- **Ask ECHO (`/chat`)**: Grounded conversational RAG chat with semantic search, contextual follow-up questions, explicit separation of documented facts vs. AI synthesis, and clickable citations (document name, excerpt, page number). Refuses to fabricate when evidence is missing.
- **Forgotten Knowledge (`/forgotten-knowledge`)**: Submit a current problem (e.g., *"Our application is experiencing repeated database connection failures."*) to surface semantically related historical projects, original excerpts, Gemini-generated relevance explanations, and retrieval similarity scores (explicitly marked as retrieval proximity, not proof of equivalence).
- **Memory Timeline (`/timeline`)**: Chronological feed of project decisions, meeting summaries, updates, technical issues, and historical solutions with working project, document, event type, date range, and text filters.
- **Knowledge Connections (`/connections`)**: Interactive relationship graph connecting Projects, Documents, Decisions, Technical Problems, and Historical Solutions—including cross-project historical solution links.

## Demonstration Dataset (`sample_docs/`)

Four clearly labelled demonstration documents across distinct projects are included in `sample_docs/` and pre-loaded in Demo Mode (and auto-seeded into an empty Supabase instance):

1. `01_project_orion_db_connection_postmortem.txt` (**Project Orion**) – 2025 incident post-mortem and PgBouncer + TCP keepalive solution for repeated PostgreSQL connection failures.
2. `02_project_alpha_decisions_and_budget.txt` (**Project Alpha**) – Kickoff decisions, February SOC2 & multi-region failover scope challenges, and March budget expansion ($420K to $680K).
3. `03_project_helios_database_optimization.txt` (**Project Helios**) – Database optimization (partial composite indexes, keyset pagination, Redis stampede fix, HNSW pgvector tuning).
4. `04_project_nova_weekly_engineering_sync.txt` (**Project Nova**) – Current staging database connection issue demonstrating how Project Orion's forgotten 2025 fix solves Project Nova's 2026 challenge.

## Local Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Set your server-side credentials in `.env.local`:

- `GEMINI_API_KEY` – Google Gemini API key
- `SUPABASE_URL` – Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` – Your Supabase service role key (server-side only; never exposed to browser)
- `SUPABASE_STORAGE_BUCKET` – Defaults to `echo-documents`

> **Demo Mode:** If `GEMINI_API_KEY` or Supabase credentials are omitted, ECHO AI automatically runs in a clearly labelled **Demo Mode** using an in-memory demonstration store and deterministic grounded fallback so every feature can be tested locally immediately.

### 3. Initialize Supabase Database & Storage

Open your Supabase project's **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql). This configures:
- `pgvector` extension (`vector(768)`)
- Tables: `documents`, `knowledge_chunks`, `knowledge_events`, `chat_history`
- Foreign keys, HNSW vector index, and B-tree indexes
- `match_knowledge_chunks` similarity search RPC function
- Private `echo-documents` Storage bucket
- Row Level Security (RLS) policies

### 4. Run Locally & Verify

```bash
npm run dev
```

Open <http://localhost:3000>.

Run typecheck, tests, and production build checks:

```bash
npm run typecheck
npm test
npm run build
```

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the repository in **Vercel** (`Next.js` framework preset is auto-detected).
3. Add the environment variables from `.env.example` (`GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `MAX_UPLOAD_SIZE_MB`) in Vercel Project Settings.
4. Deploy.
