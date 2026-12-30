-- ============================================================================
-- Efecto Agency & Photography — Isolated Multi-Tenant Supabase Schema
-- Safe to run on shared Supabase projects (e.g. supabase-orange-garden):
-- ALL tables, indexes, triggers, functions, policies, and storage buckets
-- are strictly namespaced with `efecto_` / `efecto-` to prevent any conflict
-- with other sites sharing the same database.
--
-- Architecture:
--   DOMAIN A: Site Dynamic Content CMS
--     - public.efecto_works              (Archive, Marketing, Dev & Tech)
--     - public.efecto_partners           (Trusted By plaques)
--     - public.efecto_section_settings   (Landing, Hero copy, Global contact)
--     - public.efecto_inquiries          (Contact form submissions)
--     - storage bucket: efecto-media
--
--   DOMAIN B: Photography Galleries & Private Invitation Albums (Isolated)
--     - public.efecto_photo_galleries    (Public + Private invite-only albums)
--     - public.efecto_gallery_photos     (Ordered photos inside each album)
--     - public.efecto_gallery_selections (Client proofing favorites & notes)
--     - public.efecto_get_gallery_by_invite(p_token, p_passcode) (Secure RPC)
--     - storage bucket: efecto-galleries
-- ============================================================================

create extension if not exists pgcrypto;

-- Namespaced updated_at trigger helper (never collides with other apps)
create or replace function public.efecto_set_updated_at()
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

-- 1. EFECTO WORKS (Archive, Marketing, Dev & Tech — separate from Photo Galleries)
create table if not exists public.efecto_works (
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

create index if not exists idx_efecto_works_published_order
  on public.efecto_works (published, sort_order);

-- 2. EFECTO PARTNERS (Trusted By plaques on Our Archive)
create table if not exists public.efecto_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text default '',
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_efecto_partners_published_order
  on public.efecto_partners (published, sort_order);

-- 3. EFECTO SECTION SETTINGS (Global studio info + per-page hero overrides)
create table if not exists public.efecto_section_settings (
  key text primary key,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- 4. EFECTO INQUIRIES (Lead log synced from api/contact.js)
create table if not exists public.efecto_inquiries (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'Contact Form',
  name text default '',
  contact text not null,
  message text default '',
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create index if not exists idx_efecto_inquiries_created_at
  on public.efecto_inquiries (created_at desc);

drop trigger if exists trg_efecto_works_updated_at on public.efecto_works;
create trigger trg_efecto_works_updated_at
  before update on public.efecto_works
  for each row execute function public.efecto_set_updated_at();

drop trigger if exists trg_efecto_section_settings_updated_at on public.efecto_section_settings;
create trigger trg_efecto_section_settings_updated_at
  before update on public.efecto_section_settings
  for each row execute function public.efecto_set_updated_at();

-- ============================================================================
-- DOMAIN B: PHOTOGRAPHY GALLERIES & PRIVATE INVITATION ALBUMS (ISOLATED)
-- ============================================================================

-- 5. EFECTO PHOTO GALLERIES (Public + Private Invitation-Only Albums)
create table if not exists public.efecto_photo_galleries (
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
  invite_token text unique default replace(gen_random_uuid()::text, '-', ''),
  invite_passcode text not null default '',
  invite_expires_at timestamptz,
  allow_downloads boolean not null default true,
  featured_on_home boolean not null default true,
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_efecto_photo_galleries_public_order
  on public.efecto_photo_galleries (visibility, published, sort_order);

create index if not exists idx_efecto_photo_galleries_invite_token
  on public.efecto_photo_galleries (invite_token)
  where invite_token is not null;

drop trigger if exists trg_efecto_photo_galleries_updated_at on public.efecto_photo_galleries;
create trigger trg_efecto_photo_galleries_updated_at
  before update on public.efecto_photo_galleries
  for each row execute function public.efecto_set_updated_at();

-- 6. EFECTO GALLERY PHOTOS (Ordered images belonging strictly to an album)
create table if not exists public.efecto_gallery_photos (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.efecto_photo_galleries(id) on delete cascade,
  storage_path text not null default '',
  image_url text not null,
  aspect text not null default 'landscape'
    check (aspect in ('lead', 'landscape', 'portrait', 'wide', 'third')),
  caption jsonb not null default '{"en":"","es":"","fr":""}',
  is_hero_plate boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_efecto_gallery_photos_gallery_order
  on public.efecto_gallery_photos (gallery_id, sort_order);

-- 7. EFECTO GALLERY SELECTIONS (Client proofing favorites & per-photo notes)
create table if not exists public.efecto_gallery_selections (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid references public.efecto_photo_galleries(id) on delete set null,
  gallery_slug text not null default '',
  client_name text not null default '',
  client_contact text not null,
  photo_ids text[] not null default '{}',
  notes jsonb not null default '{}',
  status text not null default 'new'
    check (status in ('new', 'reviewed', 'archived')),
  created_at timestamptz not null default now()
);

create index if not exists idx_efecto_gallery_selections_created
  on public.efecto_gallery_selections (created_at desc);

-- ============================================================================
-- SECURE RPC: UNLOCK PRIVATE INVITATION-ONLY ALBUM
-- Anonymous visitors CANNOT query private rows via PostgREST SELECT.
-- They can only retrieve a private album by presenting its exact invite_token
-- (and matching invite_passcode if one was configured by the Admin).
-- ============================================================================

create or replace function public.efecto_get_gallery_by_invite(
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
  v_gal public.efecto_photo_galleries%rowtype;
  v_photos jsonb;
begin
  if v_token = '' then
    return jsonb_build_object('status', 'not_found');
  end if;

  select *
    into v_gal
    from public.efecto_photo_galleries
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
    from public.efecto_gallery_photos gp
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

revoke all on function public.efecto_get_gallery_by_invite(text, text) from public;
grant execute on function public.efecto_get_gallery_by_invite(text, text) to anon, authenticated;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — ALL POLICIES NAMESPACED WITH `Efecto `
-- ============================================================================

alter table public.efecto_works enable row level security;
alter table public.efecto_partners enable row level security;
alter table public.efecto_section_settings enable row level security;
alter table public.efecto_inquiries enable row level security;
alter table public.efecto_photo_galleries enable row level security;
alter table public.efecto_gallery_photos enable row level security;
alter table public.efecto_gallery_selections enable row level security;

-- EFECTO WORKS
drop policy if exists "Efecto public read published works" on public.efecto_works;
create policy "Efecto public read published works"
  on public.efecto_works for select
  using (published = true or auth.role() = 'authenticated');

drop policy if exists "Efecto admin write works" on public.efecto_works;
create policy "Efecto admin write works"
  on public.efecto_works for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- EFECTO PARTNERS
drop policy if exists "Efecto public read published partners" on public.efecto_partners;
create policy "Efecto public read published partners"
  on public.efecto_partners for select
  using (published = true or auth.role() = 'authenticated');

drop policy if exists "Efecto admin write partners" on public.efecto_partners;
create policy "Efecto admin write partners"
  on public.efecto_partners for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- EFECTO SECTION SETTINGS
drop policy if exists "Efecto public read section settings" on public.efecto_section_settings;
create policy "Efecto public read section settings"
  on public.efecto_section_settings for select
  using (true);

drop policy if exists "Efecto admin write section settings" on public.efecto_section_settings;
create policy "Efecto admin write section settings"
  on public.efecto_section_settings for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- EFECTO INQUIRIES
drop policy if exists "Efecto public insert inquiries" on public.efecto_inquiries;
create policy "Efecto public insert inquiries"
  on public.efecto_inquiries for insert
  with check (true);

drop policy if exists "Efecto admin manage inquiries" on public.efecto_inquiries;
create policy "Efecto admin manage inquiries"
  on public.efecto_inquiries for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- EFECTO PHOTO GALLERIES (Public albums readable by everyone; Private albums Admin-only via table)
drop policy if exists "Efecto public read public galleries" on public.efecto_photo_galleries;
create policy "Efecto public read public galleries"
  on public.efecto_photo_galleries for select
  using (
    (published = true and visibility = 'public')
    or auth.role() = 'authenticated'
  );

drop policy if exists "Efecto admin manage photo galleries" on public.efecto_photo_galleries;
create policy "Efecto admin manage photo galleries"
  on public.efecto_photo_galleries for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- EFECTO GALLERY PHOTOS (Anonymous can only see photos inside published public galleries)
drop policy if exists "Efecto public read public gallery photos" on public.efecto_gallery_photos;
create policy "Efecto public read public gallery photos"
  on public.efecto_gallery_photos for select
  using (
    auth.role() = 'authenticated'
    or exists (
      select 1
        from public.efecto_photo_galleries pg
       where pg.id = efecto_gallery_photos.gallery_id
         and pg.published = true
         and pg.visibility = 'public'
    )
  );

drop policy if exists "Efecto admin manage gallery photos" on public.efecto_gallery_photos;
create policy "Efecto admin manage gallery photos"
  on public.efecto_gallery_photos for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- EFECTO GALLERY SELECTIONS (Clients can submit selections; Admin reviews/manages)
drop policy if exists "Efecto public submit gallery selections" on public.efecto_gallery_selections;
create policy "Efecto public submit gallery selections"
  on public.efecto_gallery_selections for insert
  with check (true);

drop policy if exists "Efecto admin manage gallery selections" on public.efecto_gallery_selections;
create policy "Efecto admin manage gallery selections"
  on public.efecto_gallery_selections for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- ============================================================================
-- STORAGE BUCKETS (SEPARATED & NAMESPACED: efecto-media & efecto-galleries)
-- Never touches existing buckets (e.g. anthology-images, moka-photos).
-- ============================================================================

insert into storage.buckets (id, name, public)
values
  ('efecto-media', 'efecto-media', true),
  ('efecto-galleries', 'efecto-galleries', true)
on conflict (id) do nothing;

-- efecto-media (Site CMS assets)
drop policy if exists "Efecto public view efecto-media" on storage.objects;
create policy "Efecto public view efecto-media"
  on storage.objects for select
  using (bucket_id = 'efecto-media');

drop policy if exists "Efecto admin upload efecto-media" on storage.objects;
create policy "Efecto admin upload efecto-media"
  on storage.objects for insert
  with check (bucket_id = 'efecto-media' and auth.role() = 'authenticated');

drop policy if exists "Efecto admin update efecto-media" on storage.objects;
create policy "Efecto admin update efecto-media"
  on storage.objects for update
  using (bucket_id = 'efecto-media' and auth.role() = 'authenticated');

drop policy if exists "Efecto admin delete efecto-media" on storage.objects;
create policy "Efecto admin delete efecto-media"
  on storage.objects for delete
  using (bucket_id = 'efecto-media' and auth.role() = 'authenticated');

-- efecto-galleries (Photography Gallery Albums — fully separated bucket)
drop policy if exists "Efecto public view efecto-galleries" on storage.objects;
create policy "Efecto public view efecto-galleries"
  on storage.objects for select
  using (bucket_id = 'efecto-galleries');

drop policy if exists "Efecto admin upload efecto-galleries" on storage.objects;
create policy "Efecto admin upload efecto-galleries"
  on storage.objects for insert
  with check (bucket_id = 'efecto-galleries' and auth.role() = 'authenticated');

drop policy if exists "Efecto admin update efecto-galleries" on storage.objects;
create policy "Efecto admin update efecto-galleries"
  on storage.objects for update
  using (bucket_id = 'efecto-galleries' and auth.role() = 'authenticated');

drop policy if exists "Efecto admin delete efecto-galleries" on storage.objects;
create policy "Efecto admin delete efecto-galleries"
  on storage.objects for delete
  using (bucket_id = 'efecto-galleries' and auth.role() = 'authenticated');
