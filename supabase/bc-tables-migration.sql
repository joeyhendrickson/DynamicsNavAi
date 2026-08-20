-- BC structured data layer for the Sudden Impact Labs Advisor
-- Run once in Supabase SQL editor after reviewing:
-- https://supabase.com/dashboard/project/onzvbofjdhdfsghgzmve/sql/new
--
-- Stores parsed Business Central table exports and the BC table catalog
-- so the advisor can answer setup questions with SQL instead of vector search alone.

-- Catalog of BC tables in the RSI environment (from BC Table Information export)
create table if not exists bc_table_catalog (
  id uuid primary key default gen_random_uuid(),
  source_file_id uuid references uploaded_files(id) on delete cascade,
  company_name text not null,
  table_no integer not null,
  table_name text not null,
  record_count integer not null default 0,
  record_size_bytes numeric,
  size_kb numeric,
  ingested_at timestamptz not null default now(),
  unique (source_file_id, table_no)
);

create index if not exists bc_table_catalog_table_name_idx on bc_table_catalog(table_name);
create index if not exists bc_table_catalog_table_no_idx on bc_table_catalog(table_no);

-- Each sheet ingested from a BC table export Excel file
create table if not exists bc_tables (
  id uuid primary key default gen_random_uuid(),
  source_file_id uuid not null references uploaded_files(id) on delete cascade,
  filename text not null,
  sheet_name text not null,
  bc_table_no integer,
  bc_table_name text,
  columns jsonb not null default '[]'::jsonb,
  row_count integer not null default 0,
  ingested_at timestamptz not null default now(),
  unique (source_file_id, sheet_name)
);

create index if not exists bc_tables_filename_idx on bc_tables(filename);
create index if not exists bc_tables_bc_table_name_idx on bc_tables(bc_table_name);

-- One row per record in a BC export sheet
create table if not exists bc_rows (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references bc_tables(id) on delete cascade,
  row_index integer not null,
  data jsonb not null,
  search_text text not null,
  unique (table_id, row_index)
);

create index if not exists bc_rows_table_id_idx on bc_rows(table_id);
create index if not exists bc_rows_search_text_idx on bc_rows using gin(to_tsvector('english', search_text));
create index if not exists bc_rows_data_idx on bc_rows using gin(data);

-- Inferred foreign-key-style links between export columns and BC tables
create table if not exists bc_column_links (
  id uuid primary key default gen_random_uuid(),
  source_table_id uuid not null references bc_tables(id) on delete cascade,
  column_name text not null,
  links_to_table_name text not null,
  links_to_field text not null default 'No.',
  unique (source_table_id, column_name)
);

create index if not exists bc_column_links_source_idx on bc_column_links(source_table_id);

alter table bc_table_catalog enable row level security;
alter table bc_tables enable row level security;
alter table bc_rows enable row level security;
alter table bc_column_links enable row level security;
