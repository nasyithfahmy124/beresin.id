import {
  clearCurrentUser,
  escapeHtml,
  getCurrentUser,
  resolveAppPath,
} from '../../js/utils.js';

function isCurrentPage(targetRelativePath) {
  const targetUrl = new URL(resolveAppPath(targetRelativePath));
  const currentPath = window.location.pathname.replace(/\/$/, '') || '/';
  const targetPath = targetUrl.pathname.replace(/\/$/, '') || '/';

  if (targetRelativePath === 'index.html') {
    return currentPath === targetPath || currentPath.endsWith('/beresinid') || currentPath === '';
  }
  if (targetRelativePath === 'layanan/index.html') {
    return currentPath === targetPath || currentPath.endsWith('/layanan');
  }
  return currentPath === targetPath;
}

export function renderNavbar(containerId = 'navbar-container') {
  const container = document.getElementById(containerId);
  if (!container) return;

  const user = getCurrentUser();
  const role = user?.peran || 'tamu';

  const navItems = [
    { label: 'Beranda', path: 'index.html' },
    { label: 'Katalog Jasa', path: 'layanan/index.html' },
  ];

  if (role === 'pelanggan') {
    navItems.push({ label: 'Pesan Jasa', path: 'pesan.html' });
    navItems.push({ label: 'Pesanan Saya', path: 'pelanggan/dashboard.html' });
  } else if (role === 'mitra') {
    navItems.push({ label: 'Dashboard Mitra', path: 'mitra/dashboard.html' });
  } else if (role === 'admin') {
    navItems.push({ label: 'Dashboard Admin', path: 'admin/dashboard.html' });
  } else {
    navItems.push({ label: 'Pesan Jasa', path: 'pesan.html' });
  }

  const linksHtml = navItems
    .map((item) => {
      const activeClass = isCurrentPage(item.path) ? 'active' : '';
      const currentPage = activeClass ? 'aria-current="page"' : '';
      return `
        <li class="nav-item">
          <a class="nav-link br-nav-link ${activeClass}" ${currentPage} href="${resolveAppPath(item.path)}">
            ${escapeHtml(item.label)}
          </a>
        </li>
      `;
    })
    .join('');

  const roleLabels = {
    pelanggan: 'Pelanggan',
    mitra: 'Mitra',
    admin: 'Admin',
  };

  const rightSectionHtml = user
    ? `
      <div class="d-flex align-items-center gap-2 mt-3 mt-lg-0">
        <div class="br-user-pill d-inline-flex align-items-center gap-2">
          <i class="bi bi-person text-secondary" aria-hidden="true"></i>
          <span class="fw-semibold">${escapeHtml(user.nama_lengkap)}</span>
          <span class="br-badge br-badge-primary">${escapeHtml(roleLabels[role] || role)}</span>
        </div>
        <button id="br-logout-btn" class="btn btn-sm btn-br-outline px-3">
          <i class="bi bi-box-arrow-right me-1" aria-hidden="true"></i>Keluar
        </button>
      </div>
    `
    : `
      <div class="d-flex align-items-center gap-2 mt-3 mt-lg-0">
        <a href="${resolveAppPath('login.html')}" class="btn btn-sm btn-br-outline px-3">
          Masuk
        </a>
        <a href="${resolveAppPath('login.html')}?tab=register" class="btn btn-sm btn-br-primary px-3">
          Daftar
        </a>
      </div>
    `;

  container.innerHTML = `
    <header class="br-site-header">
      <nav class="navbar navbar-expand-lg navbar-light br-navbar">
        <div class="container">
          <div class="d-flex align-items-center gap-2">
            <a class="navbar-brand br-brand me-1" href="${resolveAppPath('index.html')}">
              Beresin<span class="br-brand-accent">.id</span>
            </a>
            <span class="br-badge br-badge-neutral d-none d-sm-inline-flex">
              <i class="bi bi-geo-alt" aria-hidden="true"></i>Semarang
            </span>
          </div>

          <button class="navbar-toggler border" type="button" data-bs-toggle="collapse" data-bs-target="#brMainNavbar" aria-controls="brMainNavbar" aria-expanded="false" aria-label="Toggle navigation">
            <span class="navbar-toggler-icon"></span>
          </button>

          <div class="collapse navbar-collapse" id="brMainNavbar">
            <ul class="navbar-nav mx-auto mb-2 mb-lg-0 gap-lg-2">
              ${linksHtml}
            </ul>
            ${rightSectionHtml}
          </div>
        </div>
      </nav>
      <div class="br-demo-notice" role="note">
        Mode simulasi: pembayaran dan pencairan Escrow tidak memindahkan dana nyata.
      </div>
    </header>
  `;

  const logoutBtn = document.getElementById('br-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearCurrentUser();
      window.location.href = resolveAppPath('login.html');
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => renderNavbar());
} else {
  renderNavbar();
}
