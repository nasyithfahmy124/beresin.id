import { supabase } from '../db/js/supabase.js';
import {
  escapeHtml,
  formatDateTime,
  formatRupiah,
  getEscrowBadge,
  getRevisiBadge,
  getStatusBadge,
  requireAuth,
  showToast,
} from './utils.js';

const user = requireAuth(['pelanggan']);
const namaEl = document.getElementById('pelanggan-nama');
const ordersContainer = document.getElementById('orders-container');
const statTotalEl = document.getElementById('stat-total-orders');
const statActiveEl = document.getElementById('stat-active-orders');
const statDoneEl = document.getElementById('stat-done-orders');
const refreshBtn = document.getElementById('btn-refresh-orders');

if (user && namaEl) {
  namaEl.textContent = user.nama_lengkap;
}

function renderProgressSteps(status) {
  const steps = [
    { key: 'menunggu', label: '1. Menunggu Mitra' },
    { key: 'terhubung', label: '2. Mitra OTW' },
    { key: 'sedang_dikerjakan', label: '3. Dikerjakan' },
    { key: 'selesai', label: '4. Selesai' },
  ];
  const currentIdx = steps.findIndex((s) => s.key === status);

  return `
    <div class="br-progress-steps my-3">
      ${steps
        .map((step, idx) => {
          let cls = '';
          if (status === 'dibatalkan') {
            cls = '';
          } else if (idx < currentIdx) {
            cls = 'done';
          } else if (idx === currentIdx) {
            cls = 'active';
          }
          return `<div class="br-step-pill br-tabular ${cls}">${step.label}</div>`;
        })
        .join('')}
    </div>
  `;
}

function renderStarsHtml(ratingVal) {
  const r = Math.max(0, Math.min(5, Number(ratingVal) || 0));
  return Array.from({ length: 5 }, (_, i) =>
    i < r
      ? '<i class="bi bi-star-fill text-warning" aria-hidden="true"></i>'
      : '<i class="bi bi-star text-secondary" aria-hidden="true"></i>'
  ).join(' ');
}

function renderRevisionsBlock(order) {
  const revisions = Array.isArray(order.revisi_pemesanan)
    ? order.revisi_pemesanan
    : order.revisi_pemesanan
      ? [order.revisi_pemesanan]
      : [];

  if (revisions.length === 0) return '';

  return `
    <div class="mt-3 pt-3 border-top">
      <div class="fw-semibold small text-dark mb-2">
        <i class="bi bi-wrench-adjustable me-1 text-secondary"></i>Pengajuan Revisi / Sparepart Tambahan
      </div>
      <div class="d-flex flex-column gap-2">
        ${revisions
          .map((rev) => {
            const isPending = rev.status_revisi === 'menunggu_persetujuan';
            return `
              <div class="p-3 rounded-3 border ${isPending ? 'bg-warning-subtle border-warning-subtle' : 'bg-light'}">
                <div class="d-flex flex-column flex-md-row justify-content-between gap-3">
                  <div>
                    <div class="d-flex align-items-center gap-2 mb-1">
                      <strong class="small text-dark">${escapeHtml(rev.deskripsi_sparepart)}</strong>
                      ${getRevisiBadge(rev.status_revisi)}
                    </div>
                    <div class="small text-secondary mb-1">
                      Biaya Tambahan: <strong class="text-dark br-tabular">${formatRupiah(rev.jumlah_biaya_tambahan)}</strong>
                      <span class="mx-1">•</span>
                      <span class="br-tabular">${formatDateTime(rev.dibuat_pada)}</span>
                    </div>
                    ${
                      rev.bukti_foto_url
                        ? `<a href="${escapeHtml(rev.bukti_foto_url)}" target="_blank" rel="noopener noreferrer" class="small text-decoration-none fw-semibold" style="color: var(--br-primary);">
                             <i class="bi bi-image me-1"></i>Lihat Bukti Foto Sparepart
                           </a>`
                        : ''
                    }
                  </div>
                  ${
                    isPending
                      ? `<div class="d-flex align-items-center gap-2 flex-shrink-0">
                           <button type="button" class="btn btn-sm btn-br-primary px-3 btn-approve-revisi"
                             data-revisi-id="${escapeHtml(rev.id)}"
                             data-order-id="${escapeHtml(order.id)}"
                             data-amount="${Number(rev.jumlah_biaya_tambahan) || 0}">
                             <i class="bi bi-check-lg me-1"></i>Setujui Biaya Tambahan
                           </button>
                           <button type="button" class="btn btn-sm btn-outline-danger btn-reject-revisi"
                             data-revisi-id="${escapeHtml(rev.id)}">
                             Tolak
                           </button>
                         </div>`
                      : ''
                  }
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

function renderReviewBlock(order) {
  if (order.status_pemesanan !== 'selesai') return '';

  const reviews = Array.isArray(order.ulasan)
    ? order.ulasan
    : order.ulasan
      ? [order.ulasan]
      : [];

  if (reviews.length > 0) {
    const rev = reviews[0];
    return `
      <div class="mt-3 pt-3 border-top">
        <div class="br-surface-subtle p-3">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span class="fw-semibold small text-dark"><i class="bi bi-chat-square-text me-1 text-secondary"></i>Ulasan Anda</span>
            <span class="small">${renderStarsHtml(rev.rating)}</span>
          </div>
          <p class="mb-0 small text-secondary">${escapeHtml(rev.komentar || 'Tidak ada komentar tambahan.')}</p>
        </div>
      </div>
    `;
  }

  return `
    <div class="mt-3 pt-3 border-top">
      <form class="review-form br-surface-subtle p-3"
        data-order-id="${escapeHtml(order.id)}"
        data-mitra-id="${escapeHtml(order.mitra_id || '')}">
        <div class="fw-semibold small text-dark mb-2">Beri Rating dan Ulasan Pekerjaan</div>
        <div class="mb-2 d-flex align-items-center gap-1" data-star-group>
          ${[1, 2, 3, 4, 5]
            .map(
              (n) =>
                `<button type="button" class="br-star-btn active" data-value="${n}" aria-label="Bintang ${n}"><i class="bi bi-star-fill" aria-hidden="true"></i></button>`
            )
            .join('')}
          <input type="hidden" name="rating" value="5" />
          <span class="ms-2 small fw-semibold text-secondary br-tabular" data-rating-label>5 / 5</span>
        </div>
        <div class="mb-2">
          <textarea name="komentar" class="form-control form-control-sm" rows="2" placeholder="Bagikan pengalaman Anda tentang pelayanan mitra..." required></textarea>
        </div>
        <button type="submit" class="btn btn-sm btn-br-primary px-3">
          <i class="bi bi-send me-1"></i>Kirim Ulasan
        </button>
      </form>
    </div>
  `;
}

async function loadOrders() {
  if (!user) return;
  try {
    const { data, error } = await supabase
      .from('pemesanan')
      .select(`
        id, kode_pemesanan, pelanggan_id, mitra_id, layanan_id,
        deskripsi_masalah, foto_kerusakan_url, alamat_lengkap,
        latitudo, longitudo, waktu_dijadwalkan,
        biaya_awal, biaya_tambahan, biaya_platform, total_biaya,
        status_pemesanan, status_escrow, dibuat_pada,
        layanan ( id, nama_layanan, kategori_layanan ( nama_kategori ) ),
        profil_mitra ( id, rata_rata_rating, pengguna ( nama_lengkap, nomor_telepon ) ),
        revisi_pemesanan ( id, deskripsi_sparepart, jumlah_biaya_tambahan, bukti_foto_url, status_revisi, dibuat_pada ),
        ulasan ( id, rating, komentar, dibuat_pada )
      `)
      .eq('pelanggan_id', user.id)
      .order('dibuat_pada', { ascending: false });

    if (error) throw error;

    const orders = data || [];
    statTotalEl.textContent = orders.length;
    statActiveEl.textContent = orders.filter((o) => ['menunggu', 'terhubung', 'sedang_dikerjakan'].includes(o.status_pemesanan)).length;
    statDoneEl.textContent = orders.filter((o) => o.status_pemesanan === 'selesai').length;

    if (orders.length === 0) {
      ordersContainer.innerHTML = `
        <div class="br-card p-4">
          <h5 class="h6 fw-bold mb-1">Belum Ada Pesanan Jasa</h5>
          <p class="text-secondary small mb-3">Anda belum pernah membuat pesanan layanan di Beresin.id.</p>
          <a href="../layanan/index.html" class="btn btn-sm btn-br-primary px-3">Cari Jasa Sekarang</a>
        </div>
      `;
      return;
    }

    ordersContainer.innerHTML = orders
      .map((order) => {
        const layananNama = order.layanan?.nama_layanan || 'Layanan Jasa';
        const katNama = order.layanan?.kategori_layanan?.nama_kategori || 'Umum';
        const mitraUser = order.profil_mitra?.pengguna;
        const canComplete = order.status_pemesanan === 'sedang_dikerjakan';

        return `
          <div class="br-card p-4">
            <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-2">
              <div class="d-flex flex-wrap align-items-center gap-2">
                <span class="br-badge br-badge-neutral font-monospace br-tabular">${escapeHtml(order.kode_pemesanan)}</span>
                <span class="br-badge br-badge-neutral">${escapeHtml(katNama)}</span>
                ${getStatusBadge(order.status_pemesanan)}
                ${getEscrowBadge(order.status_escrow)}
              </div>
              <small class="text-secondary br-tabular">Dibuat: ${formatDateTime(order.dibuat_pada)}</small>
            </div>

            ${renderProgressSteps(order.status_pemesanan)}

            <div class="row g-3 mt-1">
              <div class="col-md-7">
                <h2 class="h6 fw-bold mb-1">${escapeHtml(layananNama)}</h2>
                <p class="text-secondary small mb-2">${escapeHtml(order.deskripsi_masalah)}</p>
                <div class="small text-secondary mb-1">
                  <i class="bi bi-geo-alt me-1 text-dark"></i>${escapeHtml(order.alamat_lengkap)}
                </div>
                <div class="small text-secondary mb-2 br-tabular">
                  <i class="bi bi-clock me-1 text-dark"></i>Jadwal: <strong class="text-dark">${formatDateTime(order.waktu_dijadwalkan)}</strong>
                </div>
                ${
                  order.foto_kerusakan_url
                    ? `<a href="${escapeHtml(order.foto_kerusakan_url)}" target="_blank" rel="noopener noreferrer" class="small fw-semibold text-decoration-none" style="color: var(--br-primary);">
                         <i class="bi bi-image me-1"></i>Lihat Foto Kerusakan
                       </a>`
                    : ''
                }
              </div>

              <div class="col-md-5">
                <div class="br-receipt-box h-100">
                  <div class="small fw-semibold text-secondary mb-2">Mitra &amp; Rincian Biaya</div>
                  <div class="small mb-2">
                    <span class="text-secondary">Mitra:</span>
                    <strong class="text-dark">${mitraUser ? escapeHtml(mitraUser.nama_lengkap) : 'Menunggu mitra'}</strong>
                    ${mitraUser?.nomor_telepon ? `<div class="text-secondary br-tabular">Telp/WA: ${escapeHtml(mitraUser.nomor_telepon)}</div>` : ''}
                  </div>
                  <div class="border-top pt-2 mt-2 d-flex flex-column gap-1 small">
                    <div class="d-flex justify-content-between">
                      <span class="text-secondary">Biaya Awal</span><span class="br-tabular">${formatRupiah(order.biaya_awal)}</span>
                    </div>
                    <div class="d-flex justify-content-between">
                      <span class="text-secondary">Biaya Tambahan</span><span class="br-tabular">${formatRupiah(order.biaya_tambahan)}</span>
                    </div>
                    <div class="d-flex justify-content-between">
                      <span class="text-secondary">Biaya Platform</span><span class="br-tabular">${formatRupiah(order.biaya_platform)}</span>
                    </div>
                    <div class="d-flex justify-content-between fw-bold text-dark mt-1 pt-2 border-top">
                      <span>Total Biaya</span><span class="br-tabular" style="color: var(--br-primary);">${formatRupiah(order.total_biaya)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            ${renderRevisionsBlock(order)}

            ${
              canComplete
                ? `<div class="mt-3 pt-3 border-top d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
                     <small class="text-secondary">Konfirmasi ini memperbarui status simulasi, bukan memindahkan dana nyata.</small>
                     <button type="button" class="btn btn-sm btn-br-primary px-3 btn-complete-order" data-order-id="${escapeHtml(order.id)}">
                       <i class="bi bi-check2-all me-1"></i>Konfirmasi Pekerjaan Selesai (Done)
                     </button>
                   </div>`
                : ''
            }

            ${renderReviewBlock(order)}
          </div>
        `;
      })
      .join('');

    bindOrderEvents();
  } catch (err) {
    console.error('Gagal memuat pesanan pelanggan:', err);
    ordersContainer.innerHTML = `
      <div class="alert alert-danger">
        Gagal memuat daftar pesanan: ${escapeHtml(err.message || 'Periksa koneksi Supabase.')}
      </div>
    `;
  }
}

async function handleApproveRevisi(revisiId, orderId, additionalAmount) {
  try {
    const { error: revErr } = await supabase
      .from('revisi_pemesanan')
      .update({ status_revisi: 'disetujui' })
      .eq('id', revisiId);

    if (revErr) throw revErr;

    const { data: orderData, error: fetchErr } = await supabase
      .from('pemesanan')
      .select('biaya_awal, biaya_tambahan, biaya_platform')
      .eq('id', orderId)
      .single();

    if (fetchErr) throw fetchErr;

    const newBiayaTambahan = (Number(orderData.biaya_tambahan) || 0) + (Number(additionalAmount) || 0);
    const newTotal =
      (Number(orderData.biaya_awal) || 0) +
      newBiayaTambahan +
      (Number(orderData.biaya_platform) || 2000);

    const { error: ordErr } = await supabase
      .from('pemesanan')
      .update({
        biaya_tambahan: newBiayaTambahan,
        total_biaya: newTotal,
      })
      .eq('id', orderId);

    if (ordErr) throw ordErr;

    showToast('Revisi sparepart disetujui dan total biaya diperbarui.', 'success');
    await loadOrders();
  } catch (err) {
    console.error('Gagal menyetujui revisi:', err);
    showToast(`Gagal menyetujui revisi: ${err.message}`, 'danger');
  }
}

async function handleRejectRevisi(revisiId) {
  try {
    const { error } = await supabase
      .from('revisi_pemesanan')
      .update({ status_revisi: 'ditolak' })
      .eq('id', revisiId);

    if (error) throw error;
    showToast('Pengajuan revisi sparepart ditolak.', 'info');
    await loadOrders();
  } catch (err) {
    console.error('Gagal menolak revisi:', err);
    showToast(`Gagal menolak revisi: ${err.message}`, 'danger');
  }
}

async function handleCompleteOrder(orderId) {
  try {
    const { data: latestOrder, error: fetchErr } = await supabase
      .from('pemesanan')
      .select('id, mitra_id, total_biaya, biaya_platform, status_pemesanan, status_escrow')
      .eq('id', orderId)
      .single();

    if (fetchErr) throw fetchErr;
    if (latestOrder.status_pemesanan === 'selesai') {
      showToast('Pesanan ini sudah berstatus selesai.', 'info');
      await loadOrders();
      return;
    }

    const { error: updateOrderErr } = await supabase
      .from('pemesanan')
      .update({
        status_pemesanan: 'selesai',
        status_escrow: 'diteruskan_ke_mitra',
      })
      .eq('id', orderId);

    if (updateOrderErr) throw updateOrderErr;

    if (latestOrder.mitra_id && latestOrder.status_escrow !== 'diteruskan_ke_mitra') {
      const payout = (Number(latestOrder.total_biaya) || 0) - (Number(latestOrder.biaya_platform) || 2000);
      const { data: mitraData, error: mitraFetchErr } = await supabase
        .from('profil_mitra')
        .select('saldo_dompet')
        .eq('id', latestOrder.mitra_id)
        .single();

      if (mitraFetchErr) throw mitraFetchErr;

      const newSaldo = (Number(mitraData.saldo_dompet) || 0) + Math.max(0, payout);
      const { error: mitraUpdateErr } = await supabase
        .from('profil_mitra')
        .update({ saldo_dompet: newSaldo })
        .eq('id', latestOrder.mitra_id);

      if (mitraUpdateErr) throw mitraUpdateErr;
    }

    showToast('Pekerjaan dikonfirmasi selesai. Status simulasi dan saldo aplikasi diperbarui.', 'success');
    await loadOrders();
  } catch (err) {
    console.error('Gagal menyelesaikan pesanan:', err);
    showToast(`Gagal konfirmasi selesai: ${err.message}`, 'danger');
  }
}

async function handleSubmitReview(form) {
  const orderId = form.dataset.orderId;
  const mitraId = form.dataset.mitraId;
  const rating = Number(form.querySelector('input[name="rating"]').value) || 5;
  const komentar = form.querySelector('textarea[name="komentar"]').value.trim();

  if (!mitraId) {
    showToast('Mitra belum terhubung pada pesanan ini.', 'warning');
    return;
  }

  try {
    const { error: insErr } = await supabase.from('ulasan').insert({
      pemesanan_id: orderId,
      pelanggan_id: user.id,
      mitra_id: mitraId,
      rating,
      komentar,
    });

    if (insErr) throw insErr;

    const { data: allReviews, error: revFetchErr } = await supabase
      .from('ulasan')
      .select('rating')
      .eq('mitra_id', mitraId);

    if (revFetchErr) throw revFetchErr;

    if (allReviews && allReviews.length > 0) {
      const sum = allReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
      const avg = Number((sum / allReviews.length).toFixed(2));
      await supabase.from('profil_mitra').update({ rata_rata_rating: avg }).eq('id', mitraId);
    }

    showToast('Ulasan dan rating Anda telah tersimpan.', 'success');
    await loadOrders();
  } catch (err) {
    console.error('Gagal mengirim ulasan:', err);
    showToast(`Gagal mengirim ulasan: ${err.message}`, 'danger');
  }
}

function bindOrderEvents() {
  document.querySelectorAll('.btn-approve-revisi').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      await handleApproveRevisi(btn.dataset.revisiId, btn.dataset.orderId, btn.dataset.amount);
    });
  });

  document.querySelectorAll('.btn-reject-revisi').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      await handleRejectRevisi(btn.dataset.revisiId);
    });
  });

  document.querySelectorAll('.btn-complete-order').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Memproses...';
      await handleCompleteOrder(btn.dataset.orderId);
    });
  });

  document.querySelectorAll('.review-form').forEach((form) => {
    const starBtns = form.querySelectorAll('.br-star-btn');
    const ratingInput = form.querySelector('input[name="rating"]');
    const ratingLabel = form.querySelector('[data-rating-label]');

    starBtns.forEach((starBtn) => {
      starBtn.addEventListener('click', () => {
        const val = Number(starBtn.dataset.value);
        ratingInput.value = val;
        if (ratingLabel) ratingLabel.textContent = `${val} / 5`;
        starBtns.forEach((s) => {
          s.classList.toggle('active', Number(s.dataset.value) <= val);
        });
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      await handleSubmitReview(form);
    });
  });
}

refreshBtn?.addEventListener('click', loadOrders);
loadOrders();
