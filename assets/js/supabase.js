import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_KEY = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

const hasValidUrl = SUPABASE_URL.startsWith('https://');
const hasValidKey =
  SUPABASE_KEY.startsWith('sb_publishable_') || SUPABASE_KEY.startsWith('eyJ');

export const configured = Boolean(hasValidUrl && hasValidKey);

export const configHint = configured
  ? ''
  : !SUPABASE_URL && !SUPABASE_KEY
    ? 'Konfigurasi Supabase belum terbaca (VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY kosong). Jika lokal, jalankan lewat `npm run dev` dan periksa file .env. Jika sudah deploy (Vercel/GitHub Pages), tambahkan kedua variabel tersebut di Environment Variables lalu redeploy.'
    : !hasValidUrl
      ? 'VITE_SUPABASE_URL belum valid (harus diawali https://).'
      : 'VITE_SUPABASE_PUBLISHABLE_KEY belum valid (gunakan Publishable key `sb_publishable_...` atau Anon key `eyJ...`).';

export const supabase = configured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
      }
    })
  : null;
