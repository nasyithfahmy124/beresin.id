import { supabase } from '../db/js/supabase.js';
import { escapeHtml, formatRupiah } from './utils.js';

const kategoriGrid = document.getElementById('kategori-grid');
const layananGrid = document.getElementById('layanan-unggulan-grid');

function getCatIcon(slug) {
  // Category glyphs identify the service type; the visible category name remains the primary label.
  const map = {
    'servis-ac': 'bi-wind',
    'perbaikan-listrik': 'bi-lightning-charge',
    'kelistrikan': 'bi-lightning-charge',
    'pipa-ledeng': 'bi-droplet',
    'saluran-air': 'bi-droplet',
    'servis-mesin-cuci': 'bi-arrow-repeat',
    'tukang-bangunan': 'bi-hammer',
    'pertukangan': 'bi-hammer',
    'kebersihan': 'bi-stars',
  };
  for (const key of Object.keys(map)) {
    if ((slug || '').toLowerCase().includes(key.replace(/-/g, '').slice(0, 6))) return map[key];
    if ((slug || '').toLowerCase() === key) return map[key];
  }
  return 'bi-tools';
}

function renderKategoriCard(kat, iconClass, sub) {
  return `
    <div class="col-6 col-md-4 col-lg">
      <a href="./layanan/index.html?kategori=${encodeURIComponent(kat.slug || kat.id)}" class="br-cat-card">
        <div class="br-cat-icon"><i class="bi ${iconClass}" aria-hidden="true"></i></div>
        <div>
          <div class="br-cat-name">${escapeHtml(kat.nama_kategori)}</div>
          <div class="br-cat-sub">${escapeHtml(sub || 'Tersedia di Semarang')}</div>
        </div>
      </a>
    </div>
  `;
}

function renderLayananCard(item, katName, area) {
  const href = item.id && !String(item.id).startsWith('fl-')
    ? `./pesan.html?layanan_id=${encodeURIComponent(item.id)}`
    : `./pesan.html`;
  return `
    <div class="col-md-6 col-lg-4">
      <div class="br-service-card">
        <div class="br-service-body">
          <div class="br-service-kat">${escapeHtml(katName)}</div>
          <h3 class="br-service-name">${escapeHtml(item.nama_layanan)}</h3>
          <p class="br-service-desc">${escapeHtml(item.deskripsi || '')}</p>
        </div>
        <div class="br-service-footer">
          <div>
            <div class="br-service-price-label">Pemeriksaan awal mulai</div>
            <div class="br-service-price">${formatRupiah(item.biaya_pemeriksaan_awal)}</div>
            <div class="br-service-area"><i class="bi bi-geo-alt me-1" aria-hidden="true"></i>${escapeHtml(area)}</div>
          </div>
          <a href="${href}" class="btn btn-sm btn-br-primary px-3 flex-shrink-0">Pesan</a>
        </div>
      </div>
    </div>
  `;
}

async function loadKategori() {
  kategoriGrid.setAttribute('aria-busy', 'true');
  try {
    const { data, error } = await supabase
      .from('kategori_layanan')
      .select('id, nama_kategori, slug, icon_url')
      .order('id', { ascending: true });

    if (error) throw error;

    const list = data || [];

    if (list.length === 0) {
      kategoriGrid.innerHTML = `
        <div class="col-12">
          <div class="br-surface-subtle p-4 text-secondary small">Kategori layanan belum tersedia.</div>
        </div>
      `;
      return;
    }

    kategoriGrid.innerHTML = list
      .map((kat) => {
        const iconClass = getCatIcon(kat.slug || kat.nama_kategori);
        const sub = kat.sub || 'Tersedia di Semarang';
        return renderKategoriCard(kat, iconClass, sub);
      })
      .join('');
  } catch (err) {
    console.error('loadKategori:', err);
    kategoriGrid.innerHTML = `
      <div class="col-12">
        <div class="alert alert-danger d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-0">
          <span>Gagal memuat kategori layanan. ${escapeHtml(err.message || 'Periksa koneksi, lalu coba lagi.')}</span>
          <button type="button" class="btn btn-sm btn-outline-danger" id="retry-kategori">Coba lagi</button>
        </div>
      </div>
    `;
    document.getElementById('retry-kategori').addEventListener('click', loadKategori);
  } finally {
    kategoriGrid.setAttribute('aria-busy', 'false');
  }
}

async function loadLayananUnggulan() {
  layananGrid.setAttribute('aria-busy', 'true');
  try {
    const { data, error } = await supabase
      .from('layanan')
      .select(`
        id,
        nama_layanan,
        biaya_pemeriksaan_awal,
        deskripsi,
        kategori_layanan ( id, nama_kategori, slug )
      `)
      .order('id', { ascending: true })
      .limit(6);

    if (error) throw error;

    if (!data || data.length === 0) {
      layananGrid.innerHTML = `
        <div class="col-12">
          <div class="br-surface-subtle p-4 text-secondary small">Belum ada layanan yang dipublikasikan.</div>
        </div>
      `;
      return;
    }

    layananGrid.innerHTML = data
      .map((item) => {
        const kat = item.kategori_layanan;
        const katName = kat?.nama_kategori || 'Jasa Harian';
        return renderLayananCard(item, katName, 'Kota Semarang');
      })
      .join('');
  } catch (err) {
    console.error('loadLayananUnggulan:', err);
    layananGrid.innerHTML = `
      <div class="col-12">
        <div class="alert alert-danger d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-0">
          <span>Gagal memuat layanan. ${escapeHtml(err.message || 'Periksa koneksi, lalu coba lagi.')}</span>
          <button type="button" class="btn btn-sm btn-outline-danger" id="retry-layanan">Coba lagi</button>
        </div>
      </div>
    `;
    document.getElementById('retry-layanan').addEventListener('click', loadLayananUnggulan);
  } finally {
    layananGrid.setAttribute('aria-busy', 'false');
  }
}

loadKategori();
loadLayananUnggulan();
