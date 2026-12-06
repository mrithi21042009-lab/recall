-- =============================================================================
-- ECHO AI – Supabase PostgreSQL + pgvector + Storage Schema
-- Run this script in the Supabase SQL Editor before deploying or connecting.
-- =============================================================================

-- 1. Enable extensions
create extension if not exists pgcrypto;
create extension if not exists vector;

-- 2. Documents table
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  file_type text not null,
  storage_path text not null,
  summary text not null default '',
  project_name text not null default 'General',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. Knowledge chunks table (768-dim vector for Gemini text-embedding-004)
create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  content text not null,
  page_number integer,
  embedding vector(768) not null,
  created_at timestamptz not null default now()
);

-- 4. Knowledge events table (decisions, meeting summaries, updates, issues, solutions)
create table if not exists public.knowledge_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  project_name text not null default 'General',
  event_type text not null check (
    event_type in (
      'decision',
      'meeting_summary',
      'project_update',
      'technical_issue',
      'historical_solution'
    )
  ),
  source_document_id uuid not null references public.documents(id) on delete cascade,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. Chat history table
create table if not exists public.chat_history (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  question text not null,
  answer text not null,
  citations jsonb not null default '[]'::jsonb,
  insufficient_evidence boolean not null default false,
  created_at timestamptz not null default now()
);

-- 6. Indexes
create index if not exists idx_documents_created_at
  on public.documents (created_at desc);

create index if not exists idx_documents_project_name
  on public.documents (project_name);

create index if not exists idx_knowledge_chunks_document_id
  on public.knowledge_chunks (document_id);

create index if not exists idx_knowledge_chunks_embedding_hnsw
  on public.knowledge_chunks
  using hnsw (embedding vector_cosine_ops);

create index if not exists idx_knowledge_events_project_name
  on public.knowledge_events (project_name);

create index if not exists idx_knowledge_events_event_type
  on public.knowledge_events (event_type);

create index if not exists idx_knowledge_events_source_document_id
  on public.knowledge_events (source_document_id);

create index if not exists idx_knowledge_events_created_at
  on public.knowledge_events (created_at desc);

create index if not exists idx_chat_history_conversation_id
  on public.chat_history (conversation_id, created_at asc);

-- 7. Semantic similarity search RPC function
create or replace function public.match_knowledge_chunks(
  query_embedding vector(768),
  match_threshold float default 0.35,
  match_count int default 6
)
returns table (
  chunk_id uuid,
  document_id uuid,
  filename text,
  project_name text,
  is_demo boolean,
  content text,
  page_number integer,
  similarity float
)
language sql
stable
as $$
  select
    kc.id as chunk_id,
    kc.document_id,
    d.filename,
    d.project_name,
    d.is_demo,
    kc.content,
    kc.page_number,
    1 - (kc.embedding <=> query_embedding) as similarity
  from public.knowledge_chunks kc
  inner join public.documents d on d.id = kc.document_id
  where 1 - (kc.embedding <=> query_embedding) >= match_threshold
  order by kc.embedding <=> query_embedding asc
  limit match_count;
$$;

-- 8. Supabase Storage private bucket for uploaded documents
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'echo-documents',
  'echo-documents',
  false,
  20971520,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown'
  ]
)
on conflict (id) do nothing;

-- 9. Row Level Security (RLS)
-- Server API routes use SUPABASE_SERVICE_ROLE_KEY (bypasses RLS safely on server).
-- Direct anonymous/public client access is locked down by default.
alter table public.documents enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.knowledge_events enable row level security;
alter table public.chat_history enable row level security;

-- Authenticated read policies (if you enable Supabase Auth later)
drop policy if exists "Authenticated users can read documents" on public.documents;
create policy "Authenticated users can read documents"
  on public.documents for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can read knowledge_chunks" on public.knowledge_chunks;
create policy "Authenticated users can read knowledge_chunks"
  on public.knowledge_chunks for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can read knowledge_events" on public.knowledge_events;
create policy "Authenticated users can read knowledge_events"
  on public.knowledge_events for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can read chat_history" on public.chat_history;
create policy "Authenticated users can read chat_history"
  on public.chat_history for select
  to authenticated
  using (true);
