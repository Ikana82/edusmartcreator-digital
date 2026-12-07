import { supabase, configured, configHint } from './supabase.js';

const form = document.querySelector('#register');
const msg = document.querySelector('#message');
const button = document.querySelector('#registerButton');

function showMessage(text, type = 'error') {
  msg.textContent = text;
  msg.dataset.type = type;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (!configured || !supabase) {
    showMessage(configHint || 'Konfigurasi Supabase belum lengkap. Periksa file .env, lalu jalankan ulang server.');
    return;
  }

  const name = document.querySelector('#name').value.trim();
  const email = document.querySelector('#email').value.trim();
  const password = document.querySelector('#password').value;

  if (!name || !email || password.length < 8) {
    showMessage('Isi semua kolom. Password minimal 8 karakter.');
    return;
  }

  button.disabled = true;
  button.textContent = 'Memproses...';
  showMessage('', '');

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: `${window.location.origin}/index.html?confirmed=1`,
      }
    });

    if (error) throw error;

    if (data.session) {
      showMessage('Pendaftaran berhasil. Mengarahkan ke dashboard...', 'success');
      window.location.assign('/dashboard/index.html');
      return;
    }

    showMessage('Pendaftaran berhasil. Periksa email untuk konfirmasi, kemudian masuk.', 'success');
    form.reset();
  } catch (error) {
    console.error('Registration error:', error);
    showMessage(error instanceof TypeError
      ? 'Tidak dapat terhubung ke Supabase. Periksa internet, URL, dan Publishable Key di .env.'
      : (error.message || 'Pendaftaran gagal. Silakan coba lagi.'));
  } finally {
    button.disabled = false;
    button.textContent = 'Daftar Sekarang';
  }
});
