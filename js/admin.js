import { supabase } from '../db/js/supabase.js';
import {
  escapeHtml,
  formatRupiah,
  getEscrowBadge,
  getStatusBadge,
  requireAuth,
  showToast,
} from './utils.js';

const user = requireAuth(['admin']);

const statSelesaiEl = document.getElementById('stat-pesanan-selesai');
const statGmvEl = document.getElementById('stat-gmv');
const statPlatformEl = document.getElementById('stat-pendapatan-platform');
const tbodyMitra = document.getElementById('tbody-verifikasi-mitra');
const tbodyPesanan = document.getElementById('tbody-monitoring-pesanan');
const refreshBtn = document.getElementById('btn-refresh-admin');

const ktpModalEl = document.getElementById('ktpModal');
const ktpModalNama = document.getElementById('ktp-modal-nama');
const ktpModalImg = document.getElementById('ktp-modal-img');

async function loadMitraVerification() {
  try {
    const { data, error } = await supabase
      .from('profil_mitra')
      .select(`
        id, nik_ktp, foto_ktp_url, apakah_diverifikasi, apakah_aktif, saldo_dompet, dibuat_pada,
        pengguna ( nama_lengkap, nomor_telepon, email )
      `)
      .order('dibuat_pada', { ascending: false });

    if (error) throw error;

    const list = data || [];
    if (list.length === 0) {
      tbodyMitra.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-secondary">Belum ada mitra terdaftar.</td></tr>';
      return;
    }

    tbodyMitra.innerHTML = list
      .map((m) => {
        const nama = m.pengguna?.nama_lengkap || '-';
        const telp = m.pengguna?.nomor_telepon || '-';
        const ktpUrl = m.foto_ktp_url || 'https://placehold.co/600x400/f1f5f9/0f766e?text=Foto+KTP';
        const verifBadge = m.apakah_diverifikasi
          ? '<span class="br-badge br-badge-success">Terverifikasi</span>'
          : '<span class="br-badge br-badge-warning">Menunggu Verifikasi</span>';

        const actionBtn = m.apakah_diverifikasi
          ? '<span class="text-secondary small fw-medium"><i class="bi bi-check-circle me-1"></i>Disetujui</span>'
          : `<button type="button" class="btn btn-sm btn-br-primary btn-verify-mitra" data-mitra-id="${escapeHtml(m.id)}">
               <i class="bi bi-check-lg me-1"></i>Setujui Verifikasi
             </button>`;

        return `
          <tr>
            <td>
              <div class="fw-semibold">${escapeHtml(nama)}</div>
              <small class="text-secondary">${escapeHtml(m.pengguna?.email || '')}</small>
            </td>
            <td class="br-tabular">${escapeHtml(telp)}</td>
            <td class="font-monospace br-tabular">${escapeHtml(m.nik_ktp || '-')}</td>
            <td>
              <button type="button" class="btn btn-sm btn-br-outline btn-view-ktp"
                data-nama="${escapeHtml(nama)}"
                data-url="${escapeHtml(ktpUrl)}">
                <i class="bi bi-image me-1"></i>Lihat KTP
              </button>
            </td>
            <td>${verifBadge}</td>
            <td class="text-end">${actionBtn}</td>
          </tr>
        `;
      })
      .join('');

    document.querySelectorAll('.btn-view-ktp').forEach((btn) => {
      btn.addEventListener('click', () => {
        ktpModalNama.textContent = btn.dataset.nama;
        ktpModalImg.src = btn.dataset.url;
        if (window.bootstrap?.Modal) {
          window.bootstrap.Modal.getOrCreateInstance(ktpModalEl).show();
        }
      });
    });

    document.querySelectorAll('.btn-verify-mitra').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        await approveMitraVerification(btn.dataset.mitraId);
      });
    });
  } catch (err) {
    console.error('Gagal memuat verifikasi mitra:', err);
    tbodyMitra.innerHTML = `<tr><td colspan="6" class="text-danger py-3">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function approveMitraVerification(mitraId) {
  try {
    const { error } = await supabase
      .from('profil_mitra')
      .update({ apakah_diverifikasi: true })
      .eq('id', mitraId);

    if (error) throw error;
    showToast('Verifikasi KTP mitra berhasil disetujui.', 'success');
    await loadMitraVerification();
  } catch (err) {
    console.error('Gagal verifikasi mitra:', err);
    showToast(`Gagal verifikasi mitra: ${err.message}`, 'danger');
  }
}

async function loadOrdersAndStats() {
  try {
    const { data, error } = await supabase
      .from('pemesanan')
      .select(`
        id, kode_pemesanan, mitra_id, total_biaya, biaya_platform,
        status_pemesanan, status_escrow, dibuat_pada,
        pengguna ( nama_lengkap ),
        layanan ( nama_layanan ),
        profil_mitra ( id, pengguna ( nama_lengkap ) )
      `)
      .order('dibuat_pada', { ascending: false });

    if (error) throw error;

    const orders = data || [];
    const doneOrders = orders.filter((o) => o.status_pemesanan === 'selesai');
    const gmv = doneOrders.reduce((sum, o) => sum + (Number(o.total_biaya) || 0), 0);
    const platformRev = doneOrders.reduce((sum, o) => sum + (Number(o.biaya_platform) || 0), 0);

    statSelesaiEl.textContent = doneOrders.length;
    statGmvEl.textContent = formatRupiah(gmv);
    statPlatformEl.textContent = formatRupiah(platformRev);

    if (orders.length === 0) {
      tbodyPesanan.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-secondary">Belum ada transaksi pesanan.</td></tr>';
      return;
    }

    tbodyPesanan.innerHTML = orders
      .map((o) => {
        const pelangganNama = o.pengguna?.nama_lengkap || '-';
        const mitraNama = o.profil_mitra?.pengguna?.nama_lengkap || 'Belum ada';
        const layananNama = o.layanan?.nama_layanan || '-';
        const isFinal = o.status_pemesanan === 'selesai' || o.status_pemesanan === 'dibatalkan';

        const actionHtml = isFinal
          ? '<span class="text-secondary small">Final</span>'
          : `<button type="button" class="btn btn-sm btn-br-primary btn-release-escrow" data-order-id="${escapeHtml(o.id)}">
               <i class="bi bi-check2-circle me-1" aria-hidden="true"></i>Selesaikan &amp; Catat Simulasi
             </button>`;

        return `
          <tr>
            <td class="font-monospace fw-semibold br-tabular">${escapeHtml(o.kode_pemesanan)}</td>
            <td>${escapeHtml(pelangganNama)}</td>
            <td>${escapeHtml(mitraNama)}</td>
            <td>${escapeHtml(layananNama)}</td>
            <td class="fw-semibold br-tabular">${formatRupiah(o.total_biaya)}</td>
            <td>${getStatusBadge(o.status_pemesanan)}</td>
            <td>${getEscrowBadge(o.status_escrow)}</td>
            <td class="text-end">${actionHtml}</td>
          </tr>
        `;
      })
      .join('');

    document.querySelectorAll('.btn-release-escrow').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        await releaseEscrowByAdmin(btn.dataset.orderId);
      });
    });
  } catch (err) {
    console.error('Gagal memuat monitoring pesanan:', err);
    tbodyPesanan.innerHTML = `<tr><td colspan="8" class="text-danger py-3">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function releaseEscrowByAdmin(orderId) {
  try {
    const { data: latestOrder, error: fetchErr } = await supabase
      .from('pemesanan')
      .select('id, mitra_id, total_biaya, biaya_platform, status_pemesanan, status_escrow')
      .eq('id', orderId)
      .single();

    if (fetchErr) throw fetchErr;
    if (latestOrder.status_pemesanan === 'selesai') {
      showToast('Pesanan ini sudah diselesaikan.', 'info');
      await loadOrdersAndStats();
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

    if (latestOrder.mitra_id && latestOrder.status_escrow !== 'diteruskan_ke_mitra') {
      const payout = (Number(latestOrder.total_biaya) || 0) - (Number(latestOrder.biaya_platform) || 2000);
      const { data: mitraData, error: mErr } = await supabase
        .from('profil_mitra')
        .select('saldo_dompet')
        .eq('id', latestOrder.mitra_id)
        .single();

      if (mErr) throw mErr;

      const newSaldo = (Number(mitraData.saldo_dompet) || 0) + Math.max(0, payout);
      const { error: sErr } = await supabase
        .from('profil_mitra')
        .update({ saldo_dompet: newSaldo })
        .eq('id', latestOrder.mitra_id);

      if (sErr) throw sErr;
    }

    showToast('Pesanan diselesaikan. Status simulasi dan saldo aplikasi diperbarui.', 'success');
    await Promise.all([loadOrdersAndStats(), loadMitraVerification()]);
  } catch (err) {
    console.error('Gagal memperbarui simulasi Escrow:', err);
    showToast(`Gagal memperbarui simulasi: ${err.message}`, 'danger');
  }
}

async function initAdminDashboard() {
  if (!user) return;
  await Promise.all([loadOrdersAndStats(), loadMitraVerification()]);
}

refreshBtn?.addEventListener('click', initAdminDashboard);
initAdminDashboard();
