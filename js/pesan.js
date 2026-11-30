import { supabase } from '../db/js/supabase.js';
import {
  PLATFORM_FEE,
  SEMARANG_DEFAULT_COORDS,
  escapeHtml,
  formatRupiah,
  generateOrderCode,
  getCurrentUser,
  resolveAppPath,
  showToast,
  uploadToStorage,
} from './utils.js';

const layananSelect = document.getElementById('layanan-select');
const layananDescHelp = document.getElementById('layanan-desc-help');
const summaryNama = document.getElementById('summary-layanan-nama');
const summaryKategori = document.getElementById('summary-kategori');
const summaryBiayaAwal = document.getElementById('summary-biaya-awal');
const summaryBiayaPlatform = document.getElementById('summary-biaya-platform');
const summaryTotal = document.getElementById('summary-total');

const bookingForm = document.getElementById('booking-form');
const btnGps = document.getElementById('btn-gps');
const latInput = document.getElementById('latitudo');
const lngInput = document.getElementById('longitudo');
const jadwalInput = document.getElementById('waktu-dijadwalkan');
const fotoInput = document.getElementById('foto-kerusakan');

const authBanner = document.getElementById('auth-warning-banner');
const authWarningText = document.getElementById('auth-warning-text');
const authWarningLink = document.getElementById('auth-warning-link');

const paymentModalEl = document.getElementById('paymentModal');
const modalKodePesanan = document.getElementById('modal-kode-pesanan');
const modalTotalBayar = document.getElementById('modal-total-bayar');
const btnConfirmPayment = document.getElementById('btn-confirm-payment');

let servicesList = [];
let pendingOrderCode = '';

function setDefaultSchedule() {
  const now = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const offsetMs = now.getTimezoneOffset() * 60000;
  const localIso = new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
  jadwalInput.value = localIso;
}

function checkUserSession() {
  const user = getCurrentUser();
  if (!user) {
    authBanner.classList.remove('d-none');
    authBanner.classList.add('d-flex');
    authWarningLink.href = `${resolveAppPath('login.html')}?redirect=${encodeURIComponent(window.location.href)}`;
    return null;
  }
  if (user.peran !== 'pelanggan') {
    authBanner.classList.remove('d-none');
    authBanner.classList.add('d-flex');
    authWarningText.textContent = `Anda sedang masuk sebagai "${user.peran}". Pemesanan jasa hanya dapat dilakukan oleh akun Pelanggan.`;
    authWarningLink.textContent = 'Ke Dashboard';
    authWarningLink.href = user.peran === 'mitra' ? resolveAppPath('mitra/dashboard.html') : resolveAppPath('admin/dashboard.html');
    return null;
  }
  return user;
}

function getSelectedService() {
  const id = layananSelect.value;
  return servicesList.find((s) => String(s.id) === String(id)) || null;
}

function updateSummary() {
  const srv = getSelectedService();
  if (!srv) {
    summaryNama.textContent = 'Belum dipilih';
    summaryKategori.textContent = '-';
    summaryBiayaAwal.textContent = formatRupiah(0);
    summaryBiayaPlatform.textContent = formatRupiah(PLATFORM_FEE);
    summaryTotal.textContent = formatRupiah(PLATFORM_FEE);
    layananDescHelp.textContent = '';
    return;
  }

  const biayaAwal = Number(srv.biaya_pemeriksaan_awal) || 0;
  const total = biayaAwal + PLATFORM_FEE;

  summaryNama.textContent = srv.nama_layanan;
  summaryKategori.textContent = srv.kategori_layanan?.nama_kategori || 'Jasa Harian';
  summaryBiayaAwal.textContent = formatRupiah(biayaAwal);
  summaryBiayaPlatform.textContent = formatRupiah(PLATFORM_FEE);
  summaryTotal.textContent = formatRupiah(total);
  layananDescHelp.textContent = srv.deskripsi || '';
}

async function loadServices() {
  try {
    const { data, error } = await supabase
      .from('layanan')
      .select('id, kategori_id, nama_layanan, biaya_pemeriksaan_awal, deskripsi, kategori_layanan(id, nama_kategori)')
      .order('id', { ascending: true });

    if (error) throw error;
    servicesList = data || [];

    if (servicesList.length === 0) {
      layananSelect.innerHTML = '<option value="">Belum ada layanan tersedia</option>';
      updateSummary();
      return;
    }

    layananSelect.innerHTML = servicesList
      .map(
        (s) =>
          `<option value="${escapeHtml(s.id)}">${escapeHtml(s.nama_layanan)} (${formatRupiah(s.biaya_pemeriksaan_awal)})</option>`
      )
      .join('');

    const params = new URLSearchParams(window.location.search);
    const paramId = params.get('layanan_id');
    if (paramId && servicesList.some((s) => String(s.id) === String(paramId))) {
      layananSelect.value = paramId;
    }

    updateSummary();
  } catch (err) {
    console.error('Gagal memuat daftar layanan:', err);
    layananSelect.innerHTML = '<option value="">Gagal memuat layanan</option>';
    showToast('Gagal memuat daftar layanan dari Supabase.', 'danger');
  }
}

btnGps.addEventListener('click', () => {
  if (!navigator.geolocation) {
    latInput.value = SEMARANG_DEFAULT_COORDS.latitudo;
    lngInput.value = SEMARANG_DEFAULT_COORDS.longitudo;
    showToast('Browser tidak mendukung GPS. Menggunakan koordinat default Semarang.', 'warning');
    return;
  }

  btnGps.disabled = true;
  btnGps.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Mengambil GPS...';

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      latInput.value = pos.coords.latitude.toFixed(6);
      lngInput.value = pos.coords.longitude.toFixed(6);
      btnGps.disabled = false;
      btnGps.innerHTML = '<i class="bi bi-crosshair me-1" aria-hidden="true"></i>Ambil Lokasi GPS Saat Ini';
      showToast('Koordinat GPS berhasil diperbarui.', 'success');
    },
    () => {
      latInput.value = SEMARANG_DEFAULT_COORDS.latitudo;
      lngInput.value = SEMARANG_DEFAULT_COORDS.longitudo;
      btnGps.disabled = false;
      btnGps.innerHTML = '<i class="bi bi-crosshair me-1" aria-hidden="true"></i>Ambil Lokasi GPS Saat Ini';
      showToast('Akses lokasi ditolak. Menggunakan koordinat default Kota Semarang.', 'warning');
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
});

layananSelect.addEventListener('change', updateSummary);

bookingForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const user = checkUserSession();
  if (!user) {
    showToast('Harap login sebagai Pelanggan terlebih dahulu.', 'warning');
    return;
  }

  const srv = getSelectedService();
  const deskripsi = document.getElementById('deskripsi-masalah').value.trim();
  const alamat = document.getElementById('alamat-lengkap').value.trim();
  const jadwal = jadwalInput.value;

  if (!srv || !deskripsi || !alamat || !jadwal) {
    showToast('Mohon lengkapi layanan, deskripsi keluhan, alamat, dan jadwal.', 'warning');
    return;
  }

  const biayaAwal = Number(srv.biaya_pemeriksaan_awal) || 0;
  const total = biayaAwal + PLATFORM_FEE;
  pendingOrderCode = generateOrderCode();

  modalKodePesanan.textContent = pendingOrderCode;
  modalTotalBayar.textContent = formatRupiah(total);

  if (window.bootstrap?.Modal) {
    window.bootstrap.Modal.getOrCreateInstance(paymentModalEl).show();
  }
});

btnConfirmPayment.addEventListener('click', async () => {
  const user = checkUserSession();
  const srv = getSelectedService();
  if (!user || !srv) return;

  btnConfirmPayment.disabled = true;
  btnConfirmPayment.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Menyimpan pesanan...';

  try {
    let fotoUrl = null;
    const selectedFile = fotoInput.files?.[0];
    if (selectedFile) {
      fotoUrl = await uploadToStorage(selectedFile, 'kerusakan', 'Foto Kerusakan');
    }

    const biayaAwal = Number(srv.biaya_pemeriksaan_awal) || 0;
    const totalBiaya = biayaAwal + PLATFORM_FEE;
    const lat = parseFloat(latInput.value) || SEMARANG_DEFAULT_COORDS.latitudo;
    const lng = parseFloat(lngInput.value) || SEMARANG_DEFAULT_COORDS.longitudo;

    const payload = {
      kode_pemesanan: pendingOrderCode || generateOrderCode(),
      pelanggan_id: user.id,
      mitra_id: null,
      layanan_id: srv.id,
      deskripsi_masalah: document.getElementById('deskripsi-masalah').value.trim(),
      foto_kerusakan_url: fotoUrl,
      alamat_lengkap: document.getElementById('alamat-lengkap').value.trim(),
      latitudo: lat,
      longitudo: lng,
      waktu_dijadwalkan: new Date(jadwalInput.value).toISOString(),
      biaya_awal: biayaAwal,
      biaya_tambahan: 0,
      biaya_platform: PLATFORM_FEE,
      total_biaya: totalBiaya,
      status_pemesanan: 'menunggu',
      status_escrow: 'ditampung_escrow',
    };

    const { error } = await supabase.from('pemesanan').insert(payload);
    if (error) throw error;

    if (window.bootstrap?.Modal) {
      window.bootstrap.Modal.getOrCreateInstance(paymentModalEl).hide();
    }
    showToast('Simulasi pembayaran tercatat. Pesanan diteruskan ke mitra Semarang.', 'success');
    setTimeout(() => {
      window.location.href = resolveAppPath('pelanggan/dashboard.html');
    }, 700);
  } catch (err) {
    console.error('Gagal menyimpan pesanan:', err);
    showToast(`Gagal membuat pesanan: ${err.message || 'Periksa tabel pemesanan.'}`, 'danger');
  } finally {
    btnConfirmPayment.disabled = false;
    btnConfirmPayment.innerHTML = '<i class="bi bi-check-circle-fill me-2" aria-hidden="true"></i>Simulasi Konfirmasi Pembayaran';
  }
});

checkUserSession();
setDefaultSchedule();
loadServices();
