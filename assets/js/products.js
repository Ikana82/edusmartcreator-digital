import { supabase } from './supabase.js';
import { initWorkspacePage, getWorkspace, setPageMessage, escapeHTML } from './workspace-pages.js';
import { normalizeDriveUrl } from './drive-url.js';

let workspace;
async function loadCategories() {
  const { data, error } = await supabase.from('categories').select('id,name').eq('workspace_id', workspace.id).eq('is_active', true).order('name');
  if (error) throw error;
  document.querySelector('#product-category').innerHTML = '<option value="">Tanpa kategori</option>' + (data || []).map(item => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`).join('');
  const selectedCategory = new URLSearchParams(location.search).get('category');
  if (selectedCategory) document.querySelector('#product-category').value = selectedCategory;
}
async function loadProducts() {
  const { data, error } = await supabase.from('products').select('id,title,description,cover_url,product_url,product_type,access_type,is_active,created_at,category_id,categories(name)').eq('workspace_id', workspace.id).order('created_at', { ascending: false });
  if (error) throw error;
  const q = document.querySelector('#product-search').value.trim().toLowerCase();
  const searchParams = new URLSearchParams(location.search);
  const hasCategoryFilter = searchParams.has('category');
  const categoryFilter = searchParams.get('category')?.trim() || '';
  const categoryOption = [...document.querySelector('#product-category').options]
    .find(option => option.value === categoryFilter);
  const pageTitle = document.querySelector('#product-page-title');
  if (hasCategoryFilter && pageTitle) {
    const categoryName = categoryOption ? categoryOption.textContent : 'Kategori tidak ditemukan';
    pageTitle.textContent = categoryName;
    document.title = `${categoryName} | Produk`;
  }
  const rows = (data || []).filter(item =>
    item.title.toLowerCase().includes(q) &&
    (!hasCategoryFilter || (categoryFilter && String(item.category_id) === categoryFilter))
  );
  document.querySelector('#product-count').textContent = `${rows.length} produk${hasCategoryFilter ? ' pada kategori ini' : ''}`;
  document.querySelector('#product-list').innerHTML = rows.length ? rows.map(item => `
    <article class="product-admin-card">
      <div class="admin-cover">${item.cover_url ? `<img src="${escapeHTML(normalizeDriveUrl(item.cover_url))}" alt="" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><i data-lucide="image-off" aria-hidden="true" hidden></i>` : '<i data-lucide="package" aria-hidden="true"></i>'}</div>
      <div class="admin-product-body"><div class="admin-product-meta"><span class="badge">${escapeHTML(item.categories?.name || 'Tanpa kategori')}</span><span class="tiny-status ${item.is_active ? 'is-active' : 'is-inactive'}">${item.is_active ? 'Aktif' : 'Disembunyikan'}</span></div><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.description || 'Tidak ada deskripsi')}</p><div class="admin-product-actions">${item.product_url ? `<a class="small-link" href="${escapeHTML(item.product_url)}" target="_blank" rel="noopener">Buka tautan <i data-lucide="external-link" aria-hidden="true"></i></a>` : '<span class="helper">Belum ada tautan</span>'}<button class="delete-button" data-delete="${escapeHTML(item.id)}" type="button"><i data-lucide="trash-2" aria-hidden="true"></i> Hapus</button></div></div>
    </article>`).join('') : `<div class="empty-state"><strong>${hasCategoryFilter ? 'Tidak ada produk pada kategori ini' : 'Tidak ada produk ditemukan'}</strong><p>${hasCategoryFilter ? 'Kategori ini belum memiliki produk.' : 'Tambahkan produk baru atau ubah kata pencarian.'}</p></div>`;
  window.lucide?.createIcons();
}
await initWorkspacePage();
workspace = getWorkspace();
if (workspace) {
  try {
    await loadCategories();
    await loadProducts();
  } catch (error) {
    setPageMessage(error.message, 'error');
  }
  document.querySelector('#product-form').addEventListener('submit', async event => {
    event.preventDefault();
    const payload = {
      workspace_id: workspace.id,
      title: document.querySelector('#product-title').value.trim(),
      description: document.querySelector('#product-description').value.trim(),
      cover_url: normalizeDriveUrl(document.querySelector('#product-cover').value.trim()) || null,
      product_url: document.querySelector('#product-url').value.trim() || null,
      category_id: document.querySelector('#product-category').value || null,
      product_type: document.querySelector('#product-type').value,
      access_type: document.querySelector('#product-access').value
    };
    const { error } = await supabase.from('products').insert(payload);
    if (error) return setPageMessage(error.message, 'error');
    event.target.reset(); setPageMessage('Produk berhasil disimpan.', 'success'); await loadProducts();
  });
  document.querySelector('#product-search').addEventListener('input', () => loadProducts().catch(error => setPageMessage(error.message, 'error')));
  document.querySelector('#product-list').addEventListener('click', async event => {
    const id = event.target.closest('[data-delete]')?.dataset.delete;
    if (!id || !confirm('Hapus produk ini?')) return;
    const { error } = await supabase.from('products').delete().eq('id', id).eq('workspace_id', workspace.id);
    if (error) return setPageMessage(error.message, 'error');
    setPageMessage('Produk berhasil dihapus.', 'success'); await loadProducts();
  });
}
