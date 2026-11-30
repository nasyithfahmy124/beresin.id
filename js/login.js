import { supabase } from '../db/js/supabase.js';
import {
  getCurrentUser,
  redirectByRole,
  setCurrentUser,
  showToast,
} from './utils.js';

const authAlert = document.getElementById('auth-alert');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const loginSubmitBtn = document.getElementById('login-submit-btn');
const registerSubmitBtn = document.getElementById('register-submit-btn');

function showAlert(message, type = 'danger') {
  authAlert.className = `alert alert-${type}`;
  authAlert.textContent = message;
  authAlert.classList.remove('d-none');
}

function hideAlert() {
  authAlert.classList.add('d-none');
}

function handlePostLoginRedirect(user) {
  const params = new URLSearchParams(window.location.search);
  const redirectTarget = params.get('redirect');
  if (redirectTarget && user.peran === 'pelanggan') {
    window.location.href = redirectTarget;
    return;
  }
  redirectByRole(user);
}

// Cek parameter tab=register atau user sudah login
function initAuthPage() {
  const existingUser = getCurrentUser();
  if (existingUser) {
    redirectByRole(existingUser);
    return;
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get('tab') === 'register') {
    const regTabBtn = document.getElementById('tab-register-btn');
    if (regTabBtn && window.bootstrap?.Tab) {
      new window.bootstrap.Tab(regTabBtn).show();
    }
  }
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    showAlert('Email dan kata sandi wajib diisi.', 'warning');
    return;
  }

  loginSubmitBtn.disabled = true;
  loginSubmitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Memeriksa akun...';

  try {
    const { data, error } = await supabase
      .from('pengguna')
      .select('id, nama_lengkap, email, nomor_telepon, kata_sandi_hash, peran, dibuat_pada')
      .eq('email', email)
      .eq('kata_sandi_hash', password)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      showAlert('Email atau kata sandi tidak cocok. Silakan periksa kembali.', 'danger');
      return;
    }

    const userSession = {
      id: data.id,
      nama_lengkap: data.nama_lengkap,
      email: data.email,
      nomor_telepon: data.nomor_telepon,
      peran: data.peran,
      dibuat_pada: data.dibuat_pada,
    };

    setCurrentUser(userSession);
    showToast(`Selamat datang, ${userSession.nama_lengkap}!`, 'success');
    setTimeout(() => handlePostLoginRedirect(userSession), 400);
  } catch (err) {
    console.error('Login error:', err);
    showAlert(`Gagal masuk: ${err.message || 'Terjadi kesalahan koneksi.'}`, 'danger');
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.innerHTML = '<i class="bi bi-box-arrow-in-right me-2"></i>Masuk Sekarang';
  }
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const nama_lengkap = document.getElementById('reg-nama').value.trim();
  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  const nomor_telepon = document.getElementById('reg-telepon').value.trim();
  const kata_sandi_hash = document.getElementById('reg-password').value;
  const peranInput = document.querySelector('input[name="reg-peran"]:checked');
  const peran = peranInput ? peranInput.value : 'pelanggan';

  if (!nama_lengkap || !email || !nomor_telepon || !kata_sandi_hash) {
    showAlert('Semua kolom pendaftaran wajib diisi.', 'warning');
    return;
  }

  registerSubmitBtn.disabled = true;
  registerSubmitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Mendaftarkan akun...';

  try {
    // Cek apakah email sudah terdaftar
    const { data: existing, error: checkErr } = await supabase
      .from('pengguna')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (checkErr) throw checkErr;
    if (existing) {
      showAlert('Email sudah terdaftar. Silakan masuk melalui tab Login.', 'warning');
      return;
    }

    const { data: inserted, error: insertErr } = await supabase
      .from('pengguna')
      .insert({
        nama_lengkap,
        email,
        nomor_telepon,
        kata_sandi_hash,
        peran,
      })
      .select('id, nama_lengkap, email, nomor_telepon, peran, dibuat_pada')
      .single();

    if (insertErr) throw insertErr;

    setCurrentUser(inserted);
    showToast('Pendaftaran berhasil! Mengalihkan ke dashboard...', 'success');
    setTimeout(() => handlePostLoginRedirect(inserted), 500);
  } catch (err) {
    console.error('Register error:', err);
    showAlert(`Gagal mendaftar: ${err.message || 'Terjadi kesalahan.'}`, 'danger');
  } finally {
    registerSubmitBtn.disabled = false;
    registerSubmitBtn.innerHTML = '<i class="bi bi-person-plus-fill me-2"></i>Daftar Akun Baru';
  }
});

initAuthPage();
