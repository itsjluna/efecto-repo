-- ============================================================================
-- Efecto Agency & Photography — Complete Supabase Database & Storage Schema
-- Run once (idempotent / safe to re-run) in Supabase SQL Editor.
--
-- Architecture:
--   DOMAIN A: Site Dynamic Content CMS
--     - public.works              (Archive, Marketing, Dev & Tech case studies)
--     - public.partners           (Trusted By plaques)
--     - public.section_settings   (Landing, Hero copy, Global contact settings)
--     - public.inquiries          (Contact form submissions)
--     - storage bucket: efecto-media
--
--   DOMAIN B: Photography Galleries & Private Invitation Albums (Fully Isolated)
--     - public.photo_galleries    (Public + Private invitation-only albums)
--     - public.gallery_photos     (Ordered photos inside each album)
--     - public.gallery_selections (Client proofing favorites & notes)
--     - public.get_gallery_by_invite(p_token, p_passcode)  (Secure RPC)
--     - storage bucket: efecto-galleries
-- ============================================================================

create extension if not exists pgcrypto;

-- Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- DOMAIN A: SITE DYNAMIC CONTENT CMS
-- ============================================================================

-- 1. WORKS (Archive, Marketing, Dev & Tech case studies — separate from Photo Galleries)
create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  sections text[] not null default '{archive}',
  category text not null default 'marketing',
  title jsonb not null default '{"en":"","es":"","fr":""}',
  summary jsonb not null default '{"en":"","es":"","fr":""}',
  narrative jsonb not null default '{"en":"","es":"","fr":""}',
  tag jsonb not null default '{"en":"","es":"","fr":""}',
  meta jsonb not null default '{"en":"","es":"","fr":""}',
  deliverables jsonb not null default '{"en":[],"es":[],"fr":[]}',
  year text not null default '2026',
  region text not null default 'US · Canada · Mexico',
  image_url text not null default '',
  bento_size text not null default 'medium',
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_works_published_order
  on public.works (published, sort_order);

-- 2. PARTNERS (Trusted By plaques on Our Archive)
create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text default '',
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_partners_published_order
  on public.partners (published, sort_order);

-- 3. SECTION SETTINGS (Global studio info + per-page hero overrides)
create table if not exists public.section_settings (
  key text primary key,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- 4. INQUIRIES (Lead log synced from api/contact.js)
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'Contact Form',
  name text default '',
  contact text not null,
  message text default '',
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create index if not exists idx_inquiries_created_at
  on public.inquiries (created_at desc);

drop trigger if exists trg_works_updated_at on public.works;
create trigger trg_works_updated_at
  before update on public.works
  for each row execute function public.set_updated_at();

drop trigger if exists trg_section_settings_updated_at on public.section_settings;
create trigger trg_section_settings_updated_at
  before update on public.section_settings
  for each row execute function public.set_updated_at();

-- ============================================================================
-- DOMAIN B: PHOTOGRAPHY GALLERIES & PRIVATE INVITATION ALBUMS (ISOLATED)
-- ============================================================================

-- 5. PHOTO GALLERIES (Public + Private Invitation-Only Albums)
create table if not exists public.photo_galleries (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null default 'weddings',
  title jsonb not null default '{"en":"","es":"","fr":""}',
  subtitle jsonb not null default '{"en":"","es":"","fr":""}',
  event_date date,
  location text not null default '',
  cover_url text not null default '',
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),
  invite_token text unique default encode(gen_random_bytes(16), 'hex'),
  invite_passcode text not null default '',
  invite_expires_at timestamptz,
  allow_downloads boolean not null default true,
  featured_on_home boolean not null default true,
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_photo_galleries_public_order
  on public.photo_galleries (visibility, published, sort_order);

create index if not exists idx_photo_galleries_invite_token
  on public.photo_galleries (invite_token)
  where invite_token is not null;

drop trigger if exists trg_photo_galleries_updated_at on public.photo_galleries;
create trigger trg_photo_galleries_updated_at
  before update on public.photo_galleries
  for each row execute function public.set_updated_at();

-- 6. GALLERY PHOTOS (Ordered images belonging strictly to a photo_gallery)
create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.photo_galleries(id) on delete cascade,
  storage_path text not null default '',
  image_url text not null,
  aspect text not null default 'landscape'
    check (aspect in ('lead', 'landscape', 'portrait', 'wide', 'third')),
  caption jsonb not null default '{"en":"","es":"","fr":""}',
  is_hero_plate boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_gallery_photos_gallery_order
  on public.gallery_photos (gallery_id, sort_order);

-- 7. GALLERY SELECTIONS (Client proofing favorites & per-photo notes)
create table if not exists public.gallery_selections (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid references public.photo_galleries(id) on delete set null,
  gallery_slug text not null default '',
  client_name text not null default '',
  client_contact text not null,
  photo_ids text[] not null default '{}',
  notes jsonb not null default '{}',
  status text not null default 'new'
    check (status in ('new', 'reviewed', 'archived')),
  created_at timestamptz not null default now()
);

create index if not exists idx_gallery_selections_created
  on public.gallery_selections (created_at desc);

-- ============================================================================
-- SECURE RPC: UNLOCK PRIVATE INVITATION-ONLY ALBUM
-- Anonymous visitors CANNOT query private rows via PostgREST SELECT.
-- They can only retrieve a private album by presenting its exact invite_token
-- (and matching invite_passcode if one was configured by the Admin).
-- ============================================================================

create or replace function public.get_gallery_by_invite(
  p_token text,
  p_passcode text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text := coalesce(trim(p_token), '');
  v_passcode text := coalesce(trim(p_passcode), '');
  v_gal public.photo_galleries%rowtype;
  v_photos jsonb;
begin
  if v_token = '' then
    return jsonb_build_object('status', 'not_found');
  end if;

  select *
    into v_gal
    from public.photo_galleries
   where invite_token = v_token
     and published = true
   limit 1;

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  if v_gal.invite_expires_at is not null and v_gal.invite_expires_at < now() then
    return jsonb_build_object(
      'status', 'expired',
      'title', v_gal.title
    );
  end if;

  if coalesce(trim(v_gal.invite_passcode), '') <> ''
     and v_passcode <> trim(v_gal.invite_passcode) then
    return jsonb_build_object(
      'status', 'passcode_required',
      'slug', v_gal.slug,
      'title', v_gal.title,
      'subtitle', v_gal.subtitle,
      'invalid_passcode', (v_passcode <> '')
    );
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', gp.id,
        'gallery_id', gp.gallery_id,
        'src', gp.image_url,
        'image_url', gp.image_url,
        'aspect', gp.aspect,
        'caption', gp.caption,
        'is_hero_plate', gp.is_hero_plate,
        'sort_order', gp.sort_order
      )
      order by gp.sort_order asc, gp.created_at asc
    ),
    '[]'::jsonb
  )
    into v_photos
    from public.gallery_photos gp
   where gp.gallery_id = v_gal.id;

  return jsonb_build_object(
    'status', 'ok',
    'gallery', jsonb_build_object(
      'id', v_gal.id,
      'slug', v_gal.slug,
      'category', v_gal.category,
      'title', v_gal.title,
      'subtitle', v_gal.subtitle,
      'event_date', v_gal.event_date,
      'location', v_gal.location,
      'cover', v_gal.cover_url,
      'cover_url', v_gal.cover_url,
      'visibility', v_gal.visibility,
      'allow_downloads', v_gal.allow_downloads,
      'photos', v_photos
    )
  );
end;
$$;

revoke all on function public.get_gallery_by_invite(text, text) from public;
grant execute on function public.get_gallery_by_invite(text, text) to anon, authenticated;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Public visitors: read ONLY published public content; submit inquiries/selects.
-- Private albums: ZERO direct anonymous SELECT access (invite RPC only).
-- Authenticated Supabase Admin: full CRUD across both workspaces.
-- ============================================================================

alter table public.works enable row level security;
alter table public.partners enable row level security;
alter table public.section_settings enable row level security;
alter table public.inquiries enable row level security;
alter table public.photo_galleries enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.gallery_selections enable row level security;

-- WORKS
drop policy if exists "Public read published works" on public.works;
create policy "Public read published works"
  on public.works for select
  using (published = true or auth.role() = 'authenticated');

drop policy if exists "Admin write works" on public.works;
create policy "Admin write works"
  on public.works for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- PARTNERS
drop policy if exists "Public read published partners" on public.partners;
create policy "Public read published partners"
  on public.partners for select
  using (published = true or auth.role() = 'authenticated');

drop policy if exists "Admin write partners" on public.partners;
create policy "Admin write partners"
  on public.partners for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- SECTION SETTINGS
drop policy if exists "Public read section settings" on public.section_settings;
create policy "Public read section settings"
  on public.section_settings for select
  using (true);

drop policy if exists "Admin write section settings" on public.section_settings;
create policy "Admin write section settings"
  on public.section_settings for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- INQUIRIES
drop policy if exists "Public insert inquiries" on public.inquiries;
create policy "Public insert inquiries"
  on public.inquiries for insert
  with check (true);

drop policy if exists "Admin manage inquiries" on public.inquiries;
create policy "Admin manage inquiries"
  on public.inquiries for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- PHOTO GALLERIES (Public albums readable by everyone; Private albums Admin-only via table)
drop policy if exists "Public read public galleries" on public.photo_galleries;
create policy "Public read public galleries"
  on public.photo_galleries for select
  using (
    (published = true and visibility = 'public')
    or auth.role() = 'authenticated'
  );

drop policy if exists "Admin manage photo galleries" on public.photo_galleries;
create policy "Admin manage photo galleries"
  on public.photo_galleries for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- GALLERY PHOTOS (Anonymous can only see photos inside published public galleries)
drop policy if exists "Public read public gallery photos" on public.gallery_photos;
create policy "Public read public gallery photos"
  on public.gallery_photos for select
  using (
    auth.role() = 'authenticated'
    or exists (
      select 1
        from public.photo_galleries pg
       where pg.id = gallery_photos.gallery_id
         and pg.published = true
         and pg.visibility = 'public'
    )
  );

drop policy if exists "Admin manage gallery photos" on public.gallery_photos;
create policy "Admin manage gallery photos"
  on public.gallery_photos for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- GALLERY SELECTIONS (Clients can submit selections; Admin reviews/manages)
drop policy if exists "Public submit gallery selections" on public.gallery_selections;
create policy "Public submit gallery selections"
  on public.gallery_selections for insert
  with check (true);

drop policy if exists "Admin manage gallery selections" on public.gallery_selections;
create policy "Admin manage gallery selections"
  on public.gallery_selections for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- ============================================================================
-- STORAGE BUCKETS (SEPARATED: Site Media vs. Photography Galleries)
-- ============================================================================

insert into storage.buckets (id, name, public)
values
  ('efecto-media', 'efecto-media', true),
  ('efecto-galleries', 'efecto-galleries', true)
on conflict (id) do nothing;

-- efecto-media (Site CMS assets)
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

-- efecto-galleries (Photography Gallery Albums — fully separated bucket)
drop policy if exists "Public view efecto-galleries" on storage.objects;
create policy "Public view efecto-galleries"
  on storage.objects for select
  using (bucket_id = 'efecto-galleries');

drop policy if exists "Admin upload efecto-galleries" on storage.objects;
create policy "Admin upload efecto-galleries"
  on storage.objects for insert
  with check (bucket_id = 'efecto-galleries' and auth.role() = 'authenticated');

drop policy if exists "Admin update efecto-galleries" on storage.objects;
create policy "Admin update efecto-galleries"
  on storage.objects for update
  using (bucket_id = 'efecto-galleries' and auth.role() = 'authenticated');

drop policy if exists "Admin delete efecto-galleries" on storage.objects;
create policy "Admin delete efecto-galleries"
  on storage.objects for delete
  using (bucket_id = 'efecto-galleries' and auth.role() = 'authenticated');
