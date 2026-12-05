-- Jalankan SETELAH schema.sql dan theme-settings.sql.
-- Gambar disimpan di Google Drive; database hanya menyimpan URL-nya.
alter table public.workspace_settings
  add column if not exists brand_name text not null default '',
  add column if not exists brand_description text not null default '',
  add column if not exists footer_text text not null default '',
  add column if not exists logo_url text not null default '',
  add column if not exists profile_image_url text not null default '',
  add column if not exists banner_title text not null default '',
  add column if not exists banner_description text not null default '',
  add column if not exists banner_url text not null default '';

alter table public.workspace_settings
  alter column footer_text set default '';

notify pgrst, 'reload schema';
