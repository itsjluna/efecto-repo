-- ============================================================================
-- Efecto Agency — Supabase Database & Storage Schema
-- Run once in your Supabase SQL Editor (https://supabase.com/dashboard)
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. WORKS (Portfolio, Photography, Marketing, Dev & Tech, Weddings media & case studies)
create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  sections text[] not null default '{archive}', -- e.g. {'archive','photography','marketing','development','weddings'}
  category text not null default 'photography', -- 'photography' | 'marketing' | 'development' | 'weddings'
  title jsonb not null default '{"en":"","es":"","fr":""}',
  summary jsonb not null default '{"en":"","es":"","fr":""}',
  narrative jsonb not null default '{"en":"","es":"","fr":""}',
  tag jsonb not null default '{"en":"","es":"","fr":""}',
  meta jsonb not null default '{"en":"","es":"","fr":""}',
  deliverables jsonb not null default '{"en":[],"es":[],"fr":[]}',
  year text not null default '2026',
  region text not null default 'US · Canada · Mexico',
  image_url text not null default '',
  bento_size text not null default 'medium', -- 'small' | 'medium' | 'large' | 'wide'
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. PARTNERS (Trusted By plaques on Our Archive)
create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text default '',
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. SECTION SETTINGS (Dynamic overrides for Landing, Hero titles/copy, contact info, etc.)
create table if not exists public.section_settings (
  key text primary key, -- 'global' | 'landing' | 'portfolio' | 'photography' | 'marketing' | 'development' | 'weddings'
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- 4. INQUIRIES (Optional lead log synced from /api/contact)
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'Contact Form',
  name text default '',
  contact text not null,
  message text default '',
  status text not null default 'new', -- 'new' | 'contacted' | 'archived'
  created_at timestamptz not null default now()
);

-- Auto-update updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_works_updated_at on public.works;
create trigger trg_works_updated_at
  before update on public.works
  for each row execute function public.set_updated_at();

drop trigger if exists trg_section_settings_updated_at on public.section_settings;
create trigger trg_section_settings_updated_at
  before update on public.section_settings
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS)
-- Public visitors can READ published content & submit inquiries.
-- Authenticated Supabase Admin users can CREATE / UPDATE / DELETE everything.
-- ============================================================================

alter table public.works enable row level security;
alter table public.partners enable row level security;
alter table public.section_settings enable row level security;
alter table public.inquiries enable row level security;

-- WORKS policies
drop policy if exists "Public read published works" on public.works;
create policy "Public read published works"
  on public.works for select
  using (published = true or auth.role() = 'authenticated');

drop policy if exists "Admin write works" on public.works;
create policy "Admin write works"
  on public.works for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- PARTNERS policies
drop policy if exists "Public read published partners" on public.partners;
create policy "Public read published partners"
  on public.partners for select
  using (published = true or auth.role() = 'authenticated');

drop policy if exists "Admin write partners" on public.partners;
create policy "Admin write partners"
  on public.partners for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- SECTION SETTINGS policies
drop policy if exists "Public read section settings" on public.section_settings;
create policy "Public read section settings"
  on public.section_settings for select
  using (true);

drop policy if exists "Admin write section settings" on public.section_settings;
create policy "Admin write section settings"
  on public.section_settings for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- INQUIRIES policies
drop policy if exists "Public insert inquiries" on public.inquiries;
create policy "Public insert inquiries"
  on public.inquiries for insert
  with check (true);

drop policy if exists "Admin manage inquiries" on public.inquiries;
create policy "Admin manage inquiries"
  on public.inquiries for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- ============================================================================
-- Storage Bucket for Uploaded Media (efecto-media)
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('efecto-media', 'efecto-media', true)
on conflict (id) do nothing;

drop policy if exists "Public view efecto-media" on storage.objects;
create policy "Public view efecto-media"
  on storage.objects for select
  using (bucket_id = 'efecto-media');

drop policy if exists "Admin upload efecto-media" on storage.objects;
create policy "Admin upload efecto-media"
  on storage.objects for insert
  with check (bucket_id = 'efecto-media' and auth.role() = 'authenticated');

drop policy if exists "Admin update efecto-media" on storage.objects;
create policy "Admin update efecto-media"
  on storage.objects for update
  using (bucket_id = 'efecto-media' and auth.role() = 'authenticated');

drop policy if exists "Admin delete efecto-media" on storage.objects;
create policy "Admin delete efecto-media"
  on storage.objects for delete
  using (bucket_id = 'efecto-media' and auth.role() = 'authenticated');
