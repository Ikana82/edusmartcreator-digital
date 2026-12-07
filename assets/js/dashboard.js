import { supabase, configured } from './supabase.js';
import { bindDriveImageFallbacks } from './drive-url.js';

const $ = (selector) => document.querySelector(selector);
const state = { workspaces: [], workspaceId: null };

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function setMessage(message = '', type = '') {
  const el = $('#dashboard-message');
  el.textContent = message;
  el.dataset.type = type;
}

function initials(name = 'IL') {
  return name.trim().split(/\\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase() || 'IL';
}

async function requireSession() {
  if (!configured || !supabase) {
    setMessage('Konfigurasi Supabase belum terbaca. Periksa file .env lalu jalankan ulang Vite.', 'error');
    return null;
  }
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session) {
    window.location.href = '../index.html';
    return null;
  }
  return session;
}

async function loadWorkspaces() {
  const { data, error } = await supabase
    .from('workspaces')
    .select('id, name, slug, description, status, visibility, created_at')
    .order('created_at', { ascending: false });

  if (error) throw error;
  state.workspaces = data || [];

  if (!state.workspaces.length) {
    $('#workspace-status').textContent = 'Buat workspace pertamamu untuk mulai mengelola toko.';
    $('#welcome-title').textContent = 'Workspace belum tersedia';
    $('#welcome-description').textContent = 'Buat workspace terlebih dahulu sebelum menambahkan kategori dan produk.';
    $('#recent-products').innerHTML = '<div class="empty-state"><strong>Belum ada workspace</strong><p>Mulai dengan membuat toko digital pertamamu.</p><a class="button" href="websites.html">Buat workspace</a></div>';
    ['#stat-products', '#stat-categories', '#stat-active'].forEach(id => $(id).textContent = '0');
    return null;
  }

  const savedId = localStorage.getItem('ikanuraisma_active_workspace');
  const selected = state.workspaces.find(item => item.id === savedId) || state.workspaces[0];
  state.workspaceId = selected.id;
  return selected;
}

async function loadWorkspaceSummary(workspace) {
  if (!workspace) return;

  $('#welcome-title').textContent = `Selamat datang di ${workspace.name}.`;
  $('#welcome-description').textContent = workspace.description || 'Kelola produk digital, kategori, dan tampilan tokomu dari satu tempat.';
  $('#workspace-status').textContent = workspace.status === 'inactive' ? 'Workspace tidak aktif' : 'Workspace aktif dan siap dikelola';

  const [productsResult, categoriesResult, activeResult, recentResult] = await Promise.all([
    supabase.from('products').select('id', { count: 'exact', head: true }).eq('workspace_id', workspace.id),
    supabase.from('categories').select('id', { count: 'exact', head: true }).eq('workspace_id', workspace.id).eq('is_active', true),
    supabase.from('products').select('id', { count: 'exact', head: true }).eq('workspace_id', workspace.id).eq('is_active', true),
    supabase.from('products').select('id,title,description,cover_url,product_type,created_at').eq('workspace_id', workspace.id).order('created_at', { ascending: false }).limit(5)
  ]);

  const firstError = productsResult.error || categoriesResult.error || activeResult.error || recentResult.error;
  if (firstError) throw firstError;

  $('#stat-products').textContent = productsResult.count ?? 0;
  $('#stat-categories').textContent = categoriesResult.count ?? 0;
  $('#stat-active').textContent = activeResult.count ?? 0;

  const recent = recentResult.data || [];
  const recentEl = $('#recent-products');
  recentEl.innerHTML = recent.length ? recent.map(product => `
    <article class="recent-product">
      <div class="product-thumb">${product.cover_url ? `<img data-drive-src="${escapeHTML(product.cover_url)}" alt="" loading="lazy" referrerpolicy="no-referrer"><i data-lucide="package" aria-hidden="true" hidden></i>` : '<i data-lucide="package" aria-hidden="true"></i>'}</div>
      <div class="recent-product-copy"><strong>${escapeHTML(product.title)}</strong><small>${escapeHTML(product.product_type || 'Produk digital')}</small></div>
      <span class="recent-date">${product.created_at ? new Date(product.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : ''}</span>
    </article>
  `).join('') : '<div class="empty-state"><div class="empty-illustration"><i data-lucide="package-open" aria-hidden="true"></i></div><strong>Belum ada produk</strong><p>Produk yang kamu tambahkan akan muncul di sini.</p><a class="button" href="products.html"><i data-lucide="plus" aria-hidden="true"></i>Tambah produk</a></div>';

  bindDriveImageFallbacks(recentEl, (img) => {
    img.parentElement?.classList.add('thumb-fallback');
    img.hidden = true;
    const fallbackIcon = img.nextElementSibling;
    if (fallbackIcon) fallbackIcon.hidden = false;
  });

  window.lucide?.createIcons();
}

async function init() {
  $('#current-year').textContent = new Date().getFullYear();
  const session = await requireSession();
  if (!session) return;

  $('#workspace-picker')?.addEventListener('change', async (event) => {
    const selected = state.workspaces.find(item => item.id === event.target.value);
    if (!selected) return;
    state.workspaceId = selected.id;
    localStorage.setItem('ikanuraisma_active_workspace', selected.id);
    try {
      await loadWorkspaceSummary(selected);
      setMessage('');
    } catch (error) {
      setMessage(`Gagal memuat ringkasan: ${error.message}`, 'error');
    }
  });

  try {
    const workspace = await loadWorkspaces();
    if (workspace) {
      localStorage.setItem('ikanuraisma_active_workspace', workspace.id);
      await loadWorkspaceSummary(workspace);
    }
  } catch (error) {
    setMessage(`Tidak dapat memuat dashboard: ${error.message}`, 'error');
    $('#recent-products').innerHTML = '<div class="empty-state">Data dashboard belum dapat dimuat. Periksa hak akses tabel dan kebijakan RLS Supabase.</div>';
  }
}

init();
