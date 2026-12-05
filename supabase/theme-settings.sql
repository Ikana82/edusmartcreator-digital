-- Jalankan SETELAH schema.sql. Menambahkan preferensi tema per workspace.
alter table public.workspace_settings
  add column if not exists theme_name text not null default 'Ocean Blue',
  add column if not exists accent_color text not null default '#1D4ED8',
  add column if not exists background_color text not null default '#F8FAFF',
  add column if not exists appearance text not null default 'light' check (appearance in ('light','dark','system')),
  add column if not exists layout_density text not null default 'comfortable' check (layout_density in ('compact','comfortable','spacious')),
  add column if not exists sidebar_style text not null default 'expanded' check (sidebar_style in ('expanded','compact','icons')),
  add column if not exists card_style text not null default 'rounded' check (card_style in ('rounded','soft','sharp')),
  add column if not exists button_style text not null default 'solid' check (button_style in ('solid','outline','gradient')),
  add column if not exists banner_style text not null default 'gradient' check (banner_style in ('gradient','image','solid'));

alter table public.workspace_settings
  alter column theme_name set default 'Ocean Blue',
  alter column primary_color set default '#2563EB',
  alter column secondary_color set default '#EFF6FF',
  alter column accent_color set default '#1D4ED8',
  alter column background_color set default '#F8FAFF';
