import { supabase, configured } from './supabase.js';

const form = document.querySelector('#login');
const msg = document.querySelector('#message');
const button = document.querySelector('#loginButton');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!configured || !supabase) {
    msg.textContent = 'Konfigurasi Supabase belum lengkap. Periksa file .env.';
    return;
  }

  button.disabled = true;
  button.textContent = 'Memeriksa...';
  msg.textContent = '';

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: document.querySelector('#email').value.trim(),
      password: document.querySelector('#password').value
    });
    if (error) throw error;
    window.location.assign('/dashboard/index.html');
  } catch (error) {
    console.error('Login error:', error);
    msg.textContent = error instanceof TypeError
      ? 'Tidak dapat terhubung ke Supabase. Periksa koneksi dan konfigurasi .env.'
      : (error.message || 'Login gagal. Periksa email dan password.');
  } finally {
    button.disabled = false;
    button.textContent = 'Masuk';
  }
});
