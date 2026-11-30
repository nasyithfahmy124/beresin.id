import { supabase } from '../db/js/supabase.js';
import {
  SEMARANG_DEFAULT_COORDS,
  escapeHtml,
  formatDateTime,
  formatRupiah,
  getEscrowBadge,
  getRevisiBadge,
  getStatusBadge,
  requireAuth,
  showToast,
  uploadToStorage,
} from './utils.js';

const user = requireAuth(['mitra']);
const mitraNamaEl = document.getElementById('mitra-nama');
const loadingEl = document.getElementById('mitra-loading');
const onboardingSection = document.getElementById('mitra-onboarding-section');
const workspaceSection = document.getElementById('mitra-workspace-section');
const refreshBtn = document.getElementById('btn-refresh-mitra');

const profileForm = document.getElementById('mitra-profile-form');
const keahlianChecklist = document.getElementById('keahlian-checklist');
const btnSaveProfile = document.getElementById('btn-save-profile');

const saldoEl = document.getElementById('mitra-saldo');
const ratingEl = document.getElementById('mitra-rating');
const verifBadgeEl = document.getElementById('mitra-verif-badge');
const toggleAktif = document.getElementById('toggle-aktif');
const toggleAktifLabel = document.getElementById('toggle-aktif-label');

const orderMasukList = document.getElementById('order-masuk-list');
const orderSayaList = document.getElementById('order-saya-list');
const countMasukEl = document.getElementById('count-order-masuk');
const countSayaEl = document.getElementById('count-order-saya');

let currentProfil = null;

if (user && mitraNamaEl) {
  mitraNamaEl.textContent = user.nama_lengkap;
}

async function loadKeahlianOptions() {
  const { data, error } = await supabase
    .from('layanan')
    .select('id, nama_layanan, biaya_pemeriksaan_awal')
    .order('id', { ascending: true });

  if (error) {
    keahlianChecklist.innerHTML = `<div class="col-12 text-danger small">Gagal memuat layanan: ${escapeHtml(error.message)}</div>`;
    return;
  }

  if (!data || data.length === 0) {
    keahlianChecklist.innerHTML = `<div class="col-12 text-secondary small">Belum ada layanan tersedia di database.</div>`;
    return;
  }

  keahlianChecklist.innerHTML = data
    .map(
      (srv) => `
        <div class="col-md-6">
          <div class="form-check p-2 border rounded-3 bg-light">
            <input class="form-check-input ms-1 me-2 keahlian-checkbox" type="checkbox" value="${escapeHtml(srv.id)}" id="srv-${escapeHtml(srv.id)}" />
            <label class="form-check-label small fw-medium br-tabular" for="srv-${escapeHtml(srv.id)}">
              ${escapeHtml(srv.nama_layanan)} (${formatRupiah(srv.biaya_pemeriksaan_awal)})
            </label>
          </div>
        </div>
      `
    )
    .join('');
}

function renderProfilHeader() {
  if (!currentProfil) return;
  saldoEl.textContent = formatRupiah(currentProfil.saldo_dompet);
  ratingEl.textContent = Number(currentProfil.rata_rata_rating || 0).toFixed(1);

  if (currentProfil.apakah_diverifikasi) {
    verifBadgeEl.innerHTML =
      '<span class="br-badge br-badge-success"><i class="bi bi-patch-check"></i>Terverifikasi KTP</span>';
  } else {
    verifBadgeEl.innerHTML =
      '<span class="br-badge br-badge-warning"><i class="bi bi-hourglass-split"></i>Menunggu Verifikasi Admin</span>';
  }

  toggleAktif.checked = Boolean(currentProfil.apakah_aktif);
  toggleAktifLabel.textContent = currentProfil.apakah_aktif ? 'Status Online (Siap Terima Order)' : 'Status Offline';
}

async function loadAvailableOrders() {
  const { data, error } = await supabase
    .from('pemesanan')
    .select(`
      id, kode_pemesanan, deskripsi_masalah, foto_kerusakan_url, alamat_lengkap,
      latitudo, longitudo, waktu_dijadwalkan, biaya_awal, total_biaya,
      status_pemesanan, status_escrow, dibuat_pada,
      layanan ( nama_layanan ),
      pengguna ( nama_lengkap, nomor_telepon )
    `)
    .eq('status_pemesanan', 'menunggu')
    .order('dibuat_pada', { ascending: false });

  if (error) {
    orderMasukList.innerHTML = `<div class="alert alert-danger mb-0">${escapeHtml(error.message)}</div>`;
    return;
  }

  const orders = data || [];
  countMasukEl.textContent = orders.length;

  if (orders.length === 0) {
    orderMasukList.innerHTML = `
      <div class="br-surface-subtle p-4 text-secondary small">
        Belum ada pesanan baru berstatus <strong>Menunggu</strong> saat ini.
      </div>
    `;
    return;
  }

  orderMasukList.innerHTML = orders
    .map((o) => `
      <div class="br-surface-subtle p-3">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="br-badge br-badge-neutral font-monospace br-tabular">${escapeHtml(o.kode_pemesanan)}</span>
          <span class="fw-bold text-dark br-tabular">${formatRupiah(o.total_biaya)}</span>
        </div>
        <h3 class="h6 fw-bold mb-1">${escapeHtml(o.layanan?.nama_layanan || 'Layanan Jasa')}</h3>
        <p class="small text-secondary mb-2">${escapeHtml(o.deskripsi_masalah)}</p>
        <div class="small text-secondary mb-1">
          <i class="bi bi-person me-1"></i>Pelanggan: <strong class="text-dark">${escapeHtml(o.pengguna?.nama_lengkap || '-')}</strong>
        </div>
        <div class="small text-secondary mb-1">
          <i class="bi bi-geo-alt me-1"></i>${escapeHtml(o.alamat_lengkap)}
        </div>
        <div class="small text-secondary mb-3 br-tabular">
          <i class="bi bi-clock me-1"></i>Jadwal: ${formatDateTime(o.waktu_dijadwalkan)}
        </div>
        <button type="button" class="btn btn-sm btn-br-primary w-100 btn-accept-order" data-order-id="${escapeHtml(o.id)}">
          <i class="bi bi-check2-circle me-1"></i>Terima Order &amp; OTW
        </button>
      </div>
    `)
    .join('');

  document.querySelectorAll('.btn-accept-order').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      await acceptOrder(btn.dataset.orderId);
    });
  });
}

async function loadMyOrders() {
  if (!currentProfil) return;

  const { data, error } = await supabase
    .from('pemesanan')
    .select(`
      id, kode_pemesanan, deskripsi_masalah, foto_kerusakan_url, alamat_lengkap,
      waktu_dijadwalkan, biaya_awal, biaya_tambahan, biaya_platform, total_biaya,
      status_pemesanan, status_escrow, dibuat_pada,
      layanan ( nama_layanan ),
      pengguna ( nama_lengkap, nomor_telepon ),
      revisi_pemesanan ( id, deskripsi_sparepart, jumlah_biaya_tambahan, bukti_foto_url, status_revisi, dibuat_pada )
    `)
    .eq('mitra_id', currentProfil.id)
    .order('dibuat_pada', { ascending: false });

  if (error) {
    orderSayaList.innerHTML = `<div class="alert alert-danger mb-0">${escapeHtml(error.message)}</div>`;
    return;
  }

  const orders = data || [];
  countSayaEl.textContent = orders.length;

  if (orders.length === 0) {
    orderSayaList.innerHTML = `
      <div class="br-surface-subtle p-4 text-secondary small">
        Anda belum menerima pesanan apa pun.
      </div>
    `;
    return;
  }

  orderSayaList.innerHTML = orders
    .map((o) => {
      const revisions = Array.isArray(o.revisi_pemesanan)
        ? o.revisi_pemesanan
        : o.revisi_pemesanan
          ? [o.revisi_pemesanan]
          : [];

      const revisionsHtml =
        revisions.length > 0
          ? `<div class="mt-2 pt-2 border-top">
               <div class="small fw-semibold text-secondary mb-1">Riwayat Revisi Sparepart:</div>
               ${revisions
                 .map(
                   (r) => `
                   <div class="d-flex justify-content-between align-items-center small py-1">
                     <span class="br-tabular">${escapeHtml(r.deskripsi_sparepart)} (${formatRupiah(r.jumlah_biaya_tambahan)})</span>
                     ${getRevisiBadge(r.status_revisi)}
                   </div>
                 `
                 )
                 .join('')}
             </div>`
          : '';

      let actionsHtml = '';
      if (o.status_pemesanan === 'terhubung') {
        actionsHtml = `
          <button type="button" class="btn btn-sm btn-br-primary w-100 mt-3 btn-start-work" data-order-id="${escapeHtml(o.id)}">
            <i class="bi bi-play-circle me-1"></i>Tiba &amp; Mulai Kerjakan
          </button>
        `;
      } else if (o.status_pemesanan === 'sedang_dikerjakan') {
        actionsHtml = `
          <div class="mt-3 pt-3 border-top">
            <button class="btn btn-sm btn-br-outline w-100 mb-2" type="button" data-bs-toggle="collapse" data-bs-target="#rev-form-${escapeHtml(o.id)}">
              <i class="bi bi-plus me-1"></i>Ajukan Revisi / Sparepart Tambahan
            </button>
            <div class="collapse mb-2" id="rev-form-${escapeHtml(o.id)}">
              <form class="revisi-form br-surface-subtle p-3" data-order-id="${escapeHtml(o.id)}">
                <div class="mb-2">
                  <input type="text" name="deskripsi_sparepart" class="form-control form-control-sm" placeholder="Nama sparepart / tambahan pekerjaan" required />
                </div>
                <div class="mb-2">
                  <input type="number" name="jumlah_biaya_tambahan" class="form-control form-control-sm br-tabular" min="1000" step="500" placeholder="Biaya tambahan (Rp)" required />
                </div>
                <div class="mb-2">
                  <label class="form-label small text-secondary mb-1">Bukti Foto Sparepart</label>
                  <input type="file" name="bukti_foto" class="form-control form-control-sm" accept="image/*" />
                </div>
                <button type="submit" class="btn btn-sm btn-br-primary w-100">Kirim Pengajuan ke Pelanggan</button>
              </form>
            </div>

            <button type="button" class="btn btn-sm btn-br-primary w-100 btn-finish-work" data-order-id="${escapeHtml(o.id)}">
              <i class="bi bi-check2-all me-1"></i>Selesaikan Pekerjaan (Done)
            </button>
          </div>
        `;
      }

      return `
        <div class="br-card p-3">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <span class="br-badge br-badge-neutral font-monospace br-tabular">${escapeHtml(o.kode_pemesanan)}</span>
            <div class="d-flex gap-1 flex-wrap">
              ${getStatusBadge(o.status_pemesanan)}
              ${getEscrowBadge(o.status_escrow)}
            </div>
          </div>
          <h3 class="h6 fw-bold mb-1">${escapeHtml(o.layanan?.nama_layanan || 'Layanan Jasa')}</h3>
          <p class="small text-secondary mb-2">${escapeHtml(o.deskripsi_masalah)}</p>
          <div class="small text-secondary mb-1">
            <i class="bi bi-person me-1"></i>${escapeHtml(o.pengguna?.nama_lengkap || '-')}
            ${o.pengguna?.nomor_telepon ? `<span class="br-tabular">(${escapeHtml(o.pengguna.nomor_telepon)})</span>` : ''}
          </div>
          <div class="small text-secondary mb-2">
            <i class="bi bi-geo-alt me-1"></i>${escapeHtml(o.alamat_lengkap)}
          </div>
          <div class="small fw-semibold text-dark br-tabular">
            Total: ${formatRupiah(o.total_biaya)}
            <span class="text-secondary fw-normal">(Hak mitra: ${formatRupiah((Number(o.total_biaya) || 0) - (Number(o.biaya_platform) || 2000))})</span>
          </div>
          ${revisionsHtml}
          ${actionsHtml}
        </div>
      `;
    })
    .join('');

  bindMyOrderEvents();
}

async function acceptOrder(orderId) {
  try {
    const { data, error } = await supabase
      .from('pemesanan')
      .update({
        mitra_id: currentProfil.id,
        status_pemesanan: 'terhubung',
      })
      .eq('id', orderId)
      .eq('status_pemesanan', 'menunggu')
      .select('id');

    if (error) throw error;
    if (!data || data.length === 0) {
      showToast('Order sudah diambil oleh mitra lain.', 'warning');
    } else {
      showToast('Order diterima. Status sekarang: Mitra OTW.', 'success');
    }
    await refreshWorkspace();
  } catch (err) {
    console.error('Gagal terima order:', err);
    showToast(`Gagal menerima order: ${err.message}`, 'danger');
  }
}

async function startWork(orderId) {
  try {
    const { error } = await supabase
      .from('pemesanan')
      .update({ status_pemesanan: 'sedang_dikerjakan' })
      .eq('id', orderId)
      .eq('mitra_id', currentProfil.id);

    if (error) throw error;
    showToast('Status diperbarui: Sedang Dikerjakan.', 'success');
    await refreshWorkspace();
  } catch (err) {
    console.error('Gagal mulai pekerjaan:', err);
    showToast(`Gagal update status: ${err.message}`, 'danger');
  }
}

async function finishWork(orderId) {
  try {
    const { data: latestOrder, error: fetchErr } = await supabase
      .from('pemesanan')
      .select('id, total_biaya, biaya_platform, status_pemesanan, status_escrow')
      .eq('id', orderId)
      .single();

    if (fetchErr) throw fetchErr;
    if (latestOrder.status_pemesanan === 'selesai') {
      showToast('Order ini sudah selesai.', 'info');
      await refreshWorkspace();
      return;
    }

    const { error: updErr } = await supabase
      .from('pemesanan')
      .update({
        status_pemesanan: 'selesai',
        status_escrow: 'diteruskan_ke_mitra',
      })
      .eq('id', orderId);

    if (updErr) throw updErr;

    if (latestOrder.status_escrow !== 'diteruskan_ke_mitra') {
      const payout = (Number(latestOrder.total_biaya) || 0) - (Number(latestOrder.biaya_platform) || 2000);
      const { data: freshProfil, error: pErr } = await supabase
        .from('profil_mitra')
        .select('saldo_dompet')
        .eq('id', currentProfil.id)
        .single();

      if (pErr) throw pErr;

      const newSaldo = (Number(freshProfil.saldo_dompet) || 0) + Math.max(0, payout);
      const { error: sErr } = await supabase
        .from('profil_mitra')
        .update({ saldo_dompet: newSaldo })
        .eq('id', currentProfil.id);

      if (sErr) throw sErr;
      currentProfil.saldo_dompet = newSaldo;
    }

    showToast('Pekerjaan selesai. Status simulasi dan saldo aplikasi diperbarui.', 'success');
    await refreshWorkspace();
  } catch (err) {
    console.error('Gagal menyelesaikan order:', err);
    showToast(`Gagal menyelesaikan order: ${err.message}`, 'danger');
  }
}

async function submitRevision(form) {
  const orderId = form.dataset.orderId;
  const deskripsi_sparepart = form.querySelector('input[name="deskripsi_sparepart"]').value.trim();
  const jumlah_biaya_tambahan = Number(form.querySelector('input[name="jumlah_biaya_tambahan"]').value) || 0;
  const file = form.querySelector('input[name="bukti_foto"]').files?.[0];

  try {
    const bukti_foto_url = file
      ? await uploadToStorage(file, 'revisi', 'Bukti Sparepart')
      : 'https://placehold.co/600x400/f1f5f9/0f766e?text=Bukti+Sparepart';

    const { error } = await supabase.from('revisi_pemesanan').insert({
      pemesanan_id: orderId,
      deskripsi_sparepart,
      jumlah_biaya_tambahan,
      bukti_foto_url,
      status_revisi: 'menunggu_persetujuan',
    });

    if (error) throw error;
    showToast('Revisi sparepart berhasil diajukan ke pelanggan.', 'success');
    await refreshWorkspace();
  } catch (err) {
    console.error('Gagal ajukan revisi:', err);
    showToast(`Gagal ajukan revisi: ${err.message}`, 'danger');
  }
}

function bindMyOrderEvents() {
  document.querySelectorAll('.btn-start-work').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      await startWork(btn.dataset.orderId);
    });
  });

  document.querySelectorAll('.btn-finish-work').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      await finishWork(btn.dataset.orderId);
    });
  });

  document.querySelectorAll('.revisi-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      await submitRevision(form);
    });
  });
}

toggleAktif?.addEventListener('change', async () => {
  if (!currentProfil) return;
  const nextVal = toggleAktif.checked;

  try {
    const { error } = await supabase
      .from('profil_mitra')
      .update({ apakah_aktif: nextVal })
      .eq('id', currentProfil.id);

    if (error) throw error;
    currentProfil.apakah_aktif = nextVal;
    renderProfilHeader();
    showToast(nextVal ? 'Status Mitra kini Online.' : 'Status Mitra kini Offline.', 'info');
  } catch (err) {
    console.error('Gagal ubah status aktif:', err);
    toggleAktif.checked = !nextVal;
    showToast(`Gagal memperbarui status online: ${err.message}`, 'danger');
  }
});

profileForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const nik_ktp = document.getElementById('nik-ktp').value.trim();
  const ktpFile = document.getElementById('foto-ktp').files?.[0];
  const checkedServices = Array.from(document.querySelectorAll('.keahlian-checkbox:checked')).map((el) => el.value);

  if (!nik_ktp || nik_ktp.length < 16) {
    showToast('NIK KTP harus 16 digit.', 'warning');
    return;
  }

  btnSaveProfile.disabled = true;
  btnSaveProfile.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Menyimpan profil...';

  try {
    const foto_ktp_url = await uploadToStorage(ktpFile, 'ktp', 'Foto KTP Mitra');

    const { data: insertedProfil, error: insErr } = await supabase
      .from('profil_mitra')
      .insert({
        pengguna_id: user.id,
        nik_ktp,
        foto_ktp_url,
        apakah_diverifikasi: false,
        apakah_aktif: false,
        latitudo_saat_ini: SEMARANG_DEFAULT_COORDS.latitudo,
        longitudo_saat_ini: SEMARANG_DEFAULT_COORDS.longitudo,
        saldo_dompet: 0,
        rata_rata_rating: 0,
      })
      .select('*')
      .single();

    if (insErr) throw insErr;

    if (checkedServices.length > 0) {
      const skillRows = checkedServices.map((layananId) => ({
        mitra_id: insertedProfil.id,
        layanan_id: layananId,
        harga_kustom: null,
      }));
      const { error: skillErr } = await supabase.from('mitra_layanan').insert(skillRows);
      if (skillErr) {
        console.warn('Gagal menyimpan keahlian mitra_layanan:', skillErr.message);
      }
    }

    showToast('Profil mitra berhasil disimpan. Menunggu verifikasi KTP Admin.', 'success');
    await initMitraDashboard();
  } catch (err) {
    console.error('Gagal simpan profil mitra:', err);
    showToast(`Gagal menyimpan profil: ${err.message}`, 'danger');
  } finally {
    btnSaveProfile.disabled = false;
    btnSaveProfile.innerHTML = '<i class="bi bi-person-vcard me-2"></i>Simpan Profil Mitra';
  }
});

async function refreshWorkspace() {
  const { data: freshProfil } = await supabase
    .from('profil_mitra')
    .select('*')
    .eq('pengguna_id', user.id)
    .maybeSingle();

  if (freshProfil) currentProfil = freshProfil;
  renderProfilHeader();
  await Promise.all([loadAvailableOrders(), loadMyOrders()]);
}

async function initMitraDashboard() {
  if (!user) return;
  loadingEl.classList.remove('d-none');
  onboardingSection.classList.add('d-none');
  workspaceSection.classList.add('d-none');

  try {
    const { data: profil, error } = await supabase
      .from('profil_mitra')
      .select('*')
      .eq('pengguna_id', user.id)
      .maybeSingle();

    if (error) throw error;

    loadingEl.classList.add('d-none');

    if (!profil) {
      onboardingSection.classList.remove('d-none');
      await loadKeahlianOptions();
      return;
    }

    currentProfil = profil;
    workspaceSection.classList.remove('d-none');
    renderProfilHeader();
    await Promise.all([loadAvailableOrders(), loadMyOrders()]);
  } catch (err) {
    console.error('Error init mitra dashboard:', err);
    loadingEl.innerHTML = `<div class="alert alert-danger mb-0">Gagal memuat dashboard mitra: ${escapeHtml(err.message)}</div>`;
  }
}

refreshBtn?.addEventListener('click', refreshWorkspace);
initMitraDashboard();
