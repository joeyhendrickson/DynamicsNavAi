-- Workspace support — run once in Supabase SQL editor after schema.sql
-- https://supabase.com/dashboard/project/onzvbofjdhdfsghgzmve/sql/new

create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Untitled workspace',
  pinecone_namespace text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Default workspace for existing global data (Pinecone default namespace is "").
insert into workspaces (name, pinecone_namespace)
select 'Default', ''
where not exists (select 1 from workspaces);

alter table chat_sessions
  add column if not exists workspace_id uuid references workspaces(id) on delete cascade;

alter table uploaded_files
  add column if not exists workspace_id uuid references workspaces(id) on delete cascade;

alter table flow_charts
  add column if not exists workspace_id uuid references workspaces(id) on delete cascade;

update chat_sessions
set workspace_id = (select id from workspaces order by created_at asc limit 1)
where workspace_id is null;

update uploaded_files
set workspace_id = (select id from workspaces order by created_at asc limit 1)
where workspace_id is null;

update flow_charts
set workspace_id = (select id from workspaces order by created_at asc limit 1)
where workspace_id is null;

alter table chat_sessions alter column workspace_id set not null;
alter table uploaded_files alter column workspace_id set not null;

create index if not exists chat_sessions_workspace_id_idx on chat_sessions(workspace_id);
create index if not exists uploaded_files_workspace_id_idx on uploaded_files(workspace_id);

alter table workspaces enable row level security;
