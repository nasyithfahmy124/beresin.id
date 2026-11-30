import { supabase } from '../db/js/supabase.js';
import { escapeHtml, formatRupiah, getCategoryIcon } from './utils.js';

const searchInput = document.getElementById('search-layanan');
const sortSelect = document.getElementById('sort-layanan');
const filterBar = document.getElementById('kategori-filter-bar');
const catalogGrid = document.getElementById('catalog-grid');
const resultCounter = document.getElementById('result-counter');

let allCategories = [];
let allServices = [];
let selectedKategori = 'all';

function readUrlCategoryParam() {
  const params = new URLSearchParams(window.location.search);
  const katParam = params.get('kategori');
  if (katParam) {
    selectedKategori = katParam;
  }
}

function renderCategoryChips() {
  const chips = [
    `<button type="button" class="br-cat-chip ${selectedKategori === 'all' ? 'active' : ''}" data-kategori="all">Semua Kategori</button>`,
    ...allCategories.map((kat) => {
      const key = kat.slug || String(kat.id);
      const isActive =
        selectedKategori === key ||
        selectedKategori === String(kat.id) ||
        selectedKategori === kat.slug;
      const iconClass = getCategoryIcon(kat.slug || kat.nama_kategori);
      return `
        <button type="button" class="br-cat-chip ${isActive ? 'active' : ''}" data-kategori="${escapeHtml(key)}">
          <i class="bi ${iconClass} me-1" aria-hidden="true"></i>${escapeHtml(kat.nama_kategori)}
        </button>
      `;
    }),
  ];

  filterBar.innerHTML = chips.join('');

  filterBar.querySelectorAll('.br-cat-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedKategori = btn.dataset.kategori || 'all';
      renderCategoryChips();
      renderServices();
    });
  });
}

function renderServices() {
  const keyword = searchInput.value.trim().toLowerCase();
  const sortMode = sortSelect.value;

  let filtered = allServices.filter((item) => {
    const kat = item.kategori_layanan;
    const matchCategory =
      selectedKategori === 'all' ||
      String(item.kategori_id) === selectedKategori ||
      (kat?.slug && kat.slug === selectedKategori);

    const matchKeyword =
      !keyword ||
      item.nama_layanan.toLowerCase().includes(keyword) ||
      (item.deskripsi || '').toLowerCase().includes(keyword) ||
      (kat?.nama_kategori || '').toLowerCase().includes(keyword);

    return matchCategory && matchKeyword;
  });

  if (sortMode === 'termurah') {
    filtered.sort((a, b) => Number(a.biaya_pemeriksaan_awal) - Number(b.biaya_pemeriksaan_awal));
  } else if (sortMode === 'termahal') {
    filtered.sort((a, b) => Number(b.biaya_pemeriksaan_awal) - Number(a.biaya_pemeriksaan_awal));
  }

  resultCounter.textContent = `Menampilkan ${filtered.length} dari ${allServices.length} layanan di Kota Semarang`;

  if (allServices.length === 0) {
    catalogGrid.innerHTML = `
      <div class="col-12">
        <div class="br-surface-subtle p-4 text-secondary small">Katalog belum memiliki layanan yang dipublikasikan.</div>
      </div>
    `;
    return;
  }

  if (filtered.length === 0) {
    catalogGrid.innerHTML = `
      <div class="col-12">
        <div class="br-card p-4">
          <h5 class="h6 fw-bold mb-1">Layanan Tidak Ditemukan</h5>
          <p class="text-secondary small mb-3">Coba ubah kata kunci pencarian atau pilih kategori lain.</p>
          <button type="button" id="reset-filter-btn" class="btn btn-sm btn-br-outline px-3">Reset Filter</button>
        </div>
      </div>
    `;
    document.getElementById('reset-filter-btn')?.addEventListener('click', () => {
      searchInput.value = '';
      selectedKategori = 'all';
      sortSelect.value = 'default';
      renderCategoryChips();
      renderServices();
    });
    return;
  }

  catalogGrid.innerHTML = filtered
    .map((item) => {
      const kat = item.kategori_layanan;
      return `
        <div class="col-md-6 col-lg-4">
          <div class="br-card br-card-hover p-4 h-100 d-flex flex-column justify-content-between">
            <div>
              <div class="br-cat-label mb-1">${escapeHtml(kat?.nama_kategori || 'Jasa Harian')}</div>
              <h2 class="h6 fw-bold mb-2">${escapeHtml(item.nama_layanan)}</h2>
              <p class="text-secondary small br-line-clamp-2 mb-3">
                ${escapeHtml(item.deskripsi || 'Pemeriksaan dan penanganan langsung oleh mitra terverifikasi di Kota Semarang.')}
              </p>
            </div>
            <div class="pt-3 border-top d-flex justify-content-between align-items-center gap-2">
              <div>
                <div class="text-secondary" style="font-size: 0.72rem;">Pemeriksaan awal</div>
                <div class="fw-bold text-dark br-tabular">${formatRupiah(item.biaya_pemeriksaan_awal)}</div>
              </div>
              <a href="../pesan.html?layanan_id=${encodeURIComponent(item.id)}" class="btn btn-sm btn-br-primary px-3">
                Pesan
              </a>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

async function initCatalog() {
  readUrlCategoryParam();
  try {
    const [katRes, layRes] = await Promise.all([
      supabase.from('kategori_layanan').select('id, nama_kategori, slug, icon_url').order('id', { ascending: true }),
      supabase
        .from('layanan')
        .select('id, kategori_id, nama_layanan, biaya_pemeriksaan_awal, deskripsi, kategori_layanan(id, nama_kategori, slug)')
        .order('id', { ascending: true }),
    ]);

    if (katRes.error) throw katRes.error;
    if (layRes.error) throw layRes.error;

    allCategories = katRes.data || [];
    allServices = layRes.data || [];

    renderCategoryChips();
    renderServices();
  } catch (err) {
    console.error('Gagal memuat katalog:', err);
    resultCounter.textContent = 'Gagal memuat data';
    catalogGrid.innerHTML = `
      <div class="col-12">
        <div class="alert alert-danger">
          Gagal memuat katalog layanan: ${escapeHtml(err.message || 'Periksa konfigurasi Supabase.')}
        </div>
      </div>
    `;
  }
}

searchInput.addEventListener('input', renderServices);
sortSelect.addEventListener('change', renderServices);

initCatalog();
