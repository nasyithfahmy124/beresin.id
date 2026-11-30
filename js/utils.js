import { supabase } from '../db/js/supabase.js';

export const USER_STORAGE_KEY = 'beresin_user';
export const PLATFORM_FEE = 2000;
export const STORAGE_BUCKET = 'beresin-uploads';

export const SEMARANG_DEFAULT_COORDS = {
  latitudo: -6.9932,
  longitudo: 110.4203,
};

/**
 * Mengambil root URL aplikasi secara dinamis agar navigasi aman dari subdirektori mana pun.
 */
export function getAppRootUrl() {
  return new URL('../', import.meta.url).href;
}

export function resolveAppPath(relativePath) {
  return new URL(relativePath, getAppRootUrl()).href;
}

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.warn('Gagal membaca beresin_user dari localStorage:', err);
    return null;
  }
}

export function setCurrentUser(user) {
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearCurrentUser() {
  localStorage.removeItem(USER_STORAGE_KEY);
}

export function redirectByRole(user) {
  if (!user) {
    window.location.href = resolveAppPath('login.html');
    return;
  }
  if (user.peran === 'admin') {
    window.location.href = resolveAppPath('admin/dashboard.html');
  } else if (user.peran === 'mitra') {
    window.location.href = resolveAppPath('mitra/dashboard.html');
  } else {
    window.location.href = resolveAppPath('pelanggan/dashboard.html');
  }
}

/**
 * Guard halaman berdasarkan peran user di localStorage.
 */
export function requireAuth(allowedRoles = []) {
  const user = getCurrentUser();
  if (!user) {
    const currentUrl = encodeURIComponent(window.location.href);
    window.location.href = `${resolveAppPath('login.html')}?redirect=${currentUrl}`;
    return null;
  }
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.peran)) {
    alert(`Akses ditolak. Halaman ini khusus untuk peran: ${allowedRoles.join(', ')}.`);
    redirectByRole(user);
    return null;
  }
  return user;
}

export function formatRupiah(value) {
  const num = Number(value) || 0;
  return 'Rp ' + new Intl.NumberFormat('id-ID').format(num);
}

export function formatDateTime(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateOrderCode() {
  const now = new Date();
  const yymmdd = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ORD-${yymmdd}-${rand}`;
}

export function getStatusBadge(status) {
  const map = {
    menunggu: { label: 'Menunggu Mitra', cls: 'br-badge-warning' },
    terhubung: { label: 'Mitra OTW', cls: 'br-badge-info' },
    sedang_dikerjakan: { label: 'Sedang Dikerjakan', cls: 'br-badge-primary' },
    selesai: { label: 'Selesai', cls: 'br-badge-success' },
    dibatalkan: { label: 'Dibatalkan', cls: 'br-badge-danger' },
  };
  const info = map[status] || { label: status || '-', cls: 'br-badge-neutral' };
  return `<span class="br-badge ${info.cls}">${escapeHtml(info.label)}</span>`;
}

export function getEscrowBadge(status) {
  const map = {
    belum_dibayar: { label: 'Belum Dibayar', cls: 'br-badge-neutral' },
    ditampung_escrow: { label: 'Escrow Simulasi', cls: 'br-badge-info' },
    diteruskan_ke_mitra: { label: 'Simulasi Diteruskan', cls: 'br-badge-success' },
    dikembalikan: { label: 'Pengembalian Simulasi', cls: 'br-badge-danger' },
  };
  const info = map[status] || { label: status || '-', cls: 'br-badge-neutral' };
  return `<span class="br-badge ${info.cls}">${escapeHtml(info.label)}</span>`;
}

export function getRevisiBadge(status) {
  const map = {
    menunggu_persetujuan: { label: 'Menunggu Persetujuan', cls: 'br-badge-warning' },
    disetujui: { label: 'Disetujui', cls: 'br-badge-success' },
    ditolak: { label: 'Ditolak', cls: 'br-badge-danger' },
  };
  const info = map[status] || { label: status || '-', cls: 'br-badge-neutral' };
  return `<span class="br-badge ${info.cls}">${escapeHtml(info.label)}</span>`;
}

export function getCategoryIcon(slugOrName = '') {
  const val = String(slugOrName).toLowerCase();
  if (val.includes('ac') || val.includes('pendingin')) return 'bi-snow2';
  if (val.includes('listrik') || val.includes('kelistrikan')) return 'bi-lightning-charge';
  if (val.includes('tukang') || val.includes('pertukangan') || val.includes('bangunan')) return 'bi-hammer';
  if (val.includes('bersih') || val.includes('kebersihan') || val.includes('cleaning')) return 'bi-stars';
  if (val.includes('air') || val.includes('pipa') || val.includes('saluran') || val.includes('plumbing')) return 'bi-droplet';
  return 'bi-tools';
}

export function showToast(message, type = 'success') {
  let container = document.getElementById('br-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'br-toast-container';
    container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
    container.style.zIndex = '1085';
    document.body.appendChild(container);
  }

  const colorMap = {
    success: 'text-bg-success',
    danger: 'text-bg-danger',
    warning: 'text-bg-warning',
    info: 'text-bg-dark',
  };
  const iconMap = {
    success: 'bi-check-circle',
    danger: 'bi-exclamation-triangle',
    warning: 'bi-exclamation-circle',
    info: 'bi-info-circle',
  };

  const toastEl = document.createElement('div');
  toastEl.className = `toast align-items-center ${colorMap[type] || 'text-bg-dark'} border-0`;
  toastEl.setAttribute('role', 'alert');
  toastEl.innerHTML = `
    <div class="d-flex">
      <div class="toast-body d-flex align-items-center gap-2">
        <i class="bi ${iconMap[type] || 'bi-info-circle'}" aria-hidden="true"></i>
        <span>${escapeHtml(message)}</span>
      </div>
      <button type="button" class="btn-close ${type === 'warning' ? '' : 'btn-close-white'} me-2 m-auto" data-bs-dismiss="toast" aria-label="Tutup notifikasi"></button>
    </div>
  `;
  container.appendChild(toastEl);

  if (window.bootstrap?.Toast) {
    const toast = new window.bootstrap.Toast(toastEl, { delay: 3800 });
    toast.show();
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
  } else {
    setTimeout(() => toastEl.remove(), 4000);
  }
}

/**
 * Upload file ke Supabase Storage bucket `beresin-uploads`.
 * Menyediakan URL fallback dummy jika bucket belum diset agar aplikasi tidak macet.
 */
export async function uploadToStorage(file, folder = 'umum', fallbackLabel = 'Beresin.id') {
  if (!file) return null;

  const cleanName = file.name ? file.name.replace(/[^a-zA-Z0-9._-]/g, '_') : 'foto.jpg';
  const filePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${cleanName}`;

  try {
    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, file, { cacheControl: '3600', upsert: true });

    if (uploadError) {
      throw uploadError;
    }

    const { data: publicData } = supabase.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(filePath);

    if (publicData?.publicUrl) {
      return publicData.publicUrl;
    }
  } catch (err) {
    console.warn(`Upload ke bucket "${STORAGE_BUCKET}" gagal, memakai URL fallback:`, err?.message || err);
  }

  const encoded = encodeURIComponent(fallbackLabel);
  return `https://placehold.co/600x400/f1f5f9/0f766e?text=${encoded}`;
}
