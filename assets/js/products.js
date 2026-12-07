import { supabase } from './supabase.js';
import { initWorkspacePage, getWorkspace, setPageMessage, escapeHTML } from './workspace-pages.js';
import {
  normalizeDriveUrl,
  isDriveFolderUrl,
  attachDriveImageFallback,
  bindDriveImageFallbacks,
} from './drive-url.js';

const DEFAULT_FORM_SUBTITLE =
  'Unggah gambar ke Drive, izinkan akses melalui link, lalu tempel URL-nya. Website hanya menyimpan link gambar.';

let workspace;
let loadedProducts = [];
let editingProductId = null;

const $ = (selector) => document.querySelector(selector);

function refreshCoverPreview() {
  const rawUrl = $('#product-cover')?.value.trim() || '';
  const previewImg = $('#product-cover-preview');
  const previewEmpty = $('#product-cover-preview-empty');

  if (!previewImg || !previewEmpty) return;

  previewImg.hidden = true;
  previewEmpty.hidden = false;
  previewEmpty.classList.remove('is-error');

  if (!rawUrl) {
    previewImg.removeAttribute('src');
    previewEmpty.textContent = 'Preview cover akan tampil di sini';
    return;
  }

  if (isDriveFolderUrl(rawUrl)) {
    previewImg.removeAttribute('src');
    previewEmpty.classList.add('is-error');
    previewEmpty.textContent =
      'Link folder Google Drive tidak bisa ditampilkan. Salin link dari file gambarnya.';
    return;
  }

  previewEmpty.textContent = 'Memuat preview gambar…';

  attachDriveImageFallback(previewImg, rawUrl, {
    onLoad: () => {
      previewImg.hidden = false;
      previewEmpty.hidden = true;
    },
    onError: () => {
      previewImg.hidden = true;
      previewEmpty.hidden = false;
      previewEmpty.classList.add('is-error');
      previewEmpty.textContent =
        'Gambar belum dapat dimuat. Pastikan link file benar dan akses Google Drive disetel ke “Siapa saja yang memiliki link”.';
    },
  });
}

function updateEditingCardHighlight() {
  document.querySelectorAll('.product-admin-card[data-product-id]').forEach((card) => {
    card.classList.toggle(
      'is-editing',
      Boolean(editingProductId) && card.dataset.productId === String(editingProductId),
    );
  });
}

function resetFormMode({ clearMessage = false } = {}) {
  editingProductId = null;
  const form = $('#product-form');
  form?.reset();

  const activeInput = $('#product-active');
  if (activeInput) activeInput.checked = true;

  const selectedCategory = new URLSearchParams(location.search).get('category');
  const categorySelect = $('#product-category');
  if (selectedCategory && categorySelect) {
    categorySelect.value = selectedCategory;
  }

  $('#product-form-panel')?.classList.remove('is-editing');
  const formTitle = $('#product-form-title');
  if (formTitle) formTitle.textContent = 'Tambah produk';
  const formSubtitle = $('#product-form-subtitle');
  if (formSubtitle) formSubtitle.textContent = DEFAULT_FORM_SUBTITLE;

  const submitBtn = $('#product-submit-btn');
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<i data-lucide="save" aria-hidden="true"></i> Simpan produk';
  }

  const cancelBtn = $('#product-cancel-edit');
  if (cancelBtn) cancelBtn.hidden = true;

  refreshCoverPreview();
  updateEditingCardHighlight();
  if (clearMessage) setPageMessage('', '');
  window.lucide?.createIcons();
}

function startEditProduct(productId) {
  const product = loadedProducts.find((item) => String(item.id) === String(productId));
  if (!product) return;

  editingProductId = product.id;

  $('#product-title').value = product.title || '';
  $('#product-category').value = product.category_id || '';
  $('#product-description').value = product.description || '';
  $('#product-cover').value = product.cover_url || '';
  $('#product-url').value = product.product_url || '';
  $('#product-type').value = product.product_type || 'resource';
  $('#product-access').value = product.access_type || 'member';
  const activeInput = $('#product-active');
  if (activeInput) activeInput.checked = product.is_active !== false;

  $('#product-form-panel')?.classList.add('is-editing');
  const formTitle = $('#product-form-title');
  if (formTitle) formTitle.textContent = 'Edit produk';
  const formSubtitle = $('#product-form-subtitle');
  if (formSubtitle) {
    formSubtitle.textContent = `Sedang mengedit "${product.title}". Perbarui detail lalu klik Simpan perubahan.`;
  }

  const submitBtn = $('#product-submit-btn');
  if (submitBtn) {
    submitBtn.innerHTML = '<i data-lucide="save" aria-hidden="true"></i> Simpan perubahan';
  }

  const cancelBtn = $('#product-cancel-edit');
  if (cancelBtn) cancelBtn.hidden = false;

  refreshCoverPreview();
  updateEditingCardHighlight();
  setPageMessage('', '');
  window.lucide?.createIcons();

  $('#product-form-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('#product-title')?.focus({ preventScroll: true });
}

async function loadCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('id,name')
    .eq('workspace_id', workspace.id)
    .eq('is_active', true)
    .order('name');
  if (error) throw error;
  $('#product-category').innerHTML =
    '<option value="">Tanpa kategori</option>' +
    (data || [])
      .map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`)
      .join('');
  const selectedCategory = new URLSearchParams(location.search).get('category');
  if (selectedCategory) $('#product-category').value = selectedCategory;
}

function renderProducts() {
  const q = $('#product-search').value.trim().toLowerCase();
  const searchParams = new URLSearchParams(location.search);
  const hasCategoryFilter = searchParams.has('category');
  const categoryFilter = searchParams.get('category')?.trim() || '';
  const categoryOption = [...$('#product-category').options].find(
    (option) => option.value === categoryFilter,
  );
  const pageTitle = $('#product-page-title');
  if (hasCategoryFilter && pageTitle) {
    const categoryName = categoryOption ? categoryOption.textContent : 'Kategori tidak ditemukan';
    pageTitle.textContent = categoryName;
    document.title = `${categoryName} | Produk`;
  }

  const rows = loadedProducts.filter(
    (item) =>
      item.title.toLowerCase().includes(q) &&
      (!hasCategoryFilter || (categoryFilter && String(item.category_id) === categoryFilter)),
  );

  $('#product-count').textContent = `${rows.length} produk${hasCategoryFilter ? ' pada kategori ini' : ''}`;

  const listEl = $('#product-list');
  listEl.innerHTML = rows.length
    ? rows
        .map(
          (item) => `
    <article class="product-admin-card${editingProductId && String(editingProductId) === String(item.id) ? ' is-editing' : ''}" data-product-id="${escapeHTML(item.id)}">
      <div class="admin-cover">${
        item.cover_url
          ? `<img data-drive-src="${escapeHTML(item.cover_url)}" alt="${escapeHTML(item.title)}" loading="lazy" referrerpolicy="no-referrer"><i data-lucide="image-off" aria-hidden="true" hidden></i>`
          : '<i data-lucide="package" aria-hidden="true"></i>'
      }</div>
      <div class="admin-product-body">
        <div class="admin-product-meta">
          <span class="badge">${escapeHTML(item.categories?.name || 'Tanpa kategori')}</span>
          <span class="tiny-status ${item.is_active ? 'is-active' : 'is-inactive'}">${item.is_active ? 'Aktif' : 'Disembunyikan'}</span>
        </div>
        <h3>${escapeHTML(item.title)}</h3>
        <p>${escapeHTML(item.description || 'Tidak ada deskripsi')}</p>
        <div class="admin-product-actions">
          ${
            item.product_url
              ? `<a class="small-link" href="${escapeHTML(item.product_url)}" target="_blank" rel="noopener">Buka tautan <i data-lucide="external-link" aria-hidden="true"></i></a>`
              : '<span class="helper">Belum ada tautan</span>'
          }
          <div class="admin-product-buttons">
            <button class="edit-button" data-edit="${escapeHTML(item.id)}" type="button"><i data-lucide="pencil" aria-hidden="true"></i> Edit</button>
            <button class="delete-button" data-delete="${escapeHTML(item.id)}" type="button"><i data-lucide="trash-2" aria-hidden="true"></i> Hapus</button>
          </div>
        </div>
      </div>
    </article>`,
        )
        .join('')
    : `<div class="empty-state"><strong>${hasCategoryFilter ? 'Tidak ada produk pada kategori ini' : 'Tidak ada produk ditemukan'}</strong><p>${hasCategoryFilter ? 'Kategori ini belum memiliki produk.' : 'Tambahkan produk baru atau ubah kata pencarian.'}</p></div>`;

  bindDriveImageFallbacks(listEl, (img) => {
    img.hidden = true;
    const fallbackIcon = img.nextElementSibling;
    if (fallbackIcon) fallbackIcon.hidden = false;
  });

  window.lucide?.createIcons();
}

async function loadProducts() {
  const { data, error } = await supabase
    .from('products')
    .select(
      'id,title,description,cover_url,product_url,product_type,access_type,is_active,created_at,category_id,categories(name)',
    )
    .eq('workspace_id', workspace.id)
    .order('created_at', { ascending: false });
  if (error) throw error;
  loadedProducts = data || [];
  renderProducts();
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

  $('#product-cover')?.addEventListener('input', refreshCoverPreview);
  $('#product-cancel-edit')?.addEventListener('click', () => resetFormMode({ clearMessage: true }));

  $('#product-form').addEventListener('submit', async (event) => {
    event.preventDefault();

    const rawCover = $('#product-cover').value.trim();
    if (rawCover && isDriveFolderUrl(rawCover)) {
      setPageMessage(
        'Link cover adalah folder Google Drive, bukan file gambar. Salin link langsung dari file gambarnya.',
        'error',
      );
      return;
    }

    const submitBtn = $('#product-submit-btn');
    const isEditing = Boolean(editingProductId);
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = isEditing ? 'Menyimpan perubahan…' : 'Menyimpan…';
    }

    const payload = {
      title: $('#product-title').value.trim(),
      description: $('#product-description').value.trim(),
      cover_url: normalizeDriveUrl(rawCover) || null,
      product_url: $('#product-url').value.trim() || null,
      category_id: $('#product-category').value || null,
      product_type: $('#product-type').value,
      access_type: $('#product-access').value,
      is_active: $('#product-active')?.checked ?? true,
    };

    const { error } = isEditing
      ? await supabase
          .from('products')
          .update(payload)
          .eq('id', editingProductId)
          .eq('workspace_id', workspace.id)
      : await supabase.from('products').insert({
          workspace_id: workspace.id,
          ...payload,
        });

    if (error) {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<i data-lucide="save" aria-hidden="true"></i> ${isEditing ? 'Simpan perubahan' : 'Simpan produk'}`;
        window.lucide?.createIcons();
      }
      return setPageMessage(error.message, 'error');
    }

    resetFormMode();
    setPageMessage(
      isEditing ? 'Produk berhasil diperbarui.' : 'Produk berhasil disimpan.',
      'success',
    );
    await loadProducts();
  });

  $('#product-search').addEventListener('input', () => renderProducts());

  $('#product-list').addEventListener('click', async (event) => {
    const editId = event.target.closest('[data-edit]')?.dataset.edit;
    if (editId) {
      startEditProduct(editId);
      return;
    }

    const deleteId = event.target.closest('[data-delete]')?.dataset.delete;
    if (!deleteId || !confirm('Hapus produk ini?')) return;

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', deleteId)
      .eq('workspace_id', workspace.id);
    if (error) return setPageMessage(error.message, 'error');

    if (editingProductId && String(editingProductId) === String(deleteId)) {
      resetFormMode();
    }

    setPageMessage('Produk berhasil dihapus.', 'success');
    await loadProducts();
  });
}
