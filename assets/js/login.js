import { supabase, configured, configHint } from './supabase.js';

const form = document.querySelector('#login');
const emailInput = document.querySelector('#email');
const passwordInput = document.querySelector('#password');
const msg = document.querySelector('#message');
const button = document.querySelector('#loginButton');
const resendButton = document.querySelector('#resendButton');

let unconfirmedEmail = '';

function showMessage(text = '', type = 'error') {
  msg.textContent = text;
  msg.dataset.type = type;
}

function isEmailNotConfirmedError(error) {
  return (
    error?.code === 'email_not_confirmed' ||
    /email not confirmed/i.test(error?.message || '')
  );
}

function formatLoginError(error) {
  if (error instanceof TypeError) {
    return 'Tidak dapat terhubung ke Supabase. Periksa koneksi dan konfigurasi .env.';
  }
  if (isEmailNotConfirmedError(error)) {
    return 'Email belum dikonfirmasi. Cek kotak masuk atau folder Spam pada emailmu, lalu klik link verifikasi — atau kirim ulang email konfirmasi di bawah.';
  }
  if (/invalid login credentials/i.test(error?.message || '')) {
    return 'Email atau password salah. Silakan periksa kembali.';
  }
  return error?.message || 'Login gagal. Periksa email dan password.';
}

async function handleConfirmationRedirect() {
  if (!configured || !supabase) return;

  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const confirmed = params.get('confirmed');
  const hashHasToken = /access_token=|type=signup/i.test(window.location.hash || '');

  try {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
    }

    if (code || confirmed || hashHasToken) {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        showMessage('Email berhasil dikonfirmasi. Mengarahkan ke dashboard...', 'success');
        window.location.assign('/dashboard/index.html');
        return;
      }

      if (confirmed) {
        showMessage('Email berhasil dikonfirmasi. Silakan masuk dengan email dan passwordmu.', 'success');
      }
    }
  } catch (error) {
    console.error('Email confirmation callback error:', error);
    showMessage(
      'Link konfirmasi tidak valid atau sudah kedaluwarsa. Masukkan email lalu kirim ulang konfirmasi.',
      'error',
    );
  }
}

emailInput?.addEventListener('input', () => {
  if (resendButton) resendButton.hidden = true;
  unconfirmedEmail = '';
});

resendButton?.addEventListener('click', async () => {
  if (!configured || !supabase) {
    showMessage(configHint || 'Konfigurasi Supabase belum lengkap. Periksa file .env.', 'error');
    return;
  }

  const email = (unconfirmedEmail || emailInput.value).trim();
  if (!email) {
    showMessage('Masukkan alamat email terlebih dahulu.', 'error');
    emailInput.focus();
    return;
  }

  resendButton.disabled = true;
  resendButton.textContent = 'Mengirim ulang...';

  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/index.html?confirmed=1`,
      },
    });

    if (error) throw error;

    showMessage(
      `Email konfirmasi berhasil dikirim ulang ke ${email}. Periksa kotak masuk atau folder Spam, lalu klik link konfirmasinya.`,
      'success',
    );
  } catch (error) {
    console.error('Resend confirmation error:', error);
    const isRateLimited = /rate limit|too many|after \d+ seconds/i.test(error?.message || '');
    showMessage(
      isRateLimited
        ? 'Terlalu sering mengirim email konfirmasi. Tunggu beberapa saat lalu coba lagi.'
        : (error?.message || 'Gagal mengirim ulang email konfirmasi.'),
      'error',
    );
  } finally {
    resendButton.disabled = false;
    resendButton.textContent = 'Kirim Ulang Email Konfirmasi';
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!configured || !supabase) {
    showMessage(configHint || 'Konfigurasi Supabase belum lengkap. Periksa file .env.', 'error');
    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  button.disabled = true;
  button.textContent = 'Memeriksa...';
  showMessage('', '');
  if (resendButton) resendButton.hidden = true;

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    window.location.assign('/dashboard/index.html');
  } catch (error) {
    console.error('Login error:', error);
    showMessage(formatLoginError(error), 'error');

    if (isEmailNotConfirmedError(error) && resendButton) {
      unconfirmedEmail = email;
      resendButton.hidden = false;
    }
  } finally {
    button.disabled = false;
    button.textContent = 'Masuk';
  }
});

handleConfirmationRedirect();
