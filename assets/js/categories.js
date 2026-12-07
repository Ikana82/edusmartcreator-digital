import { supabase } from "./supabase.js";
import {
  initWorkspacePage,
  getWorkspace,
  setPageMessage,
  escapeHTML,
} from "./workspace-pages.js";
import {
  normalizeDriveUrl,
  isDriveFolderUrl,
  attachDriveImageFallback,
  bindDriveImageFallbacks,
} from "./drive-url.js";

const DEFAULT_FORM_SUBTITLE =
  "Kategori bisa kamu buat sesuai kebutuhan toko, lengkap dengan banner khusus untuk halaman kategori di Store.";

let workspace = null;
let loadedCategories = [];
let editingCategoryId = null;

const $ = (selector) => document.querySelector(selector);
const form = $("#category-form");
const list = $("#category-list");
const count = $("#category-count");

function refreshBannerPreview() {
  const rawUrl = $("#category-banner")?.value.trim() || "";
  const previewImg = $("#category-banner-preview");
  const previewEmpty = $("#category-banner-preview-empty");

  if (!previewImg || !previewEmpty) return;

  previewImg.hidden = true;
  previewEmpty.hidden = false;
  previewEmpty.classList.remove("is-error");

  if (!rawUrl) {
    previewImg.removeAttribute("src");
    previewEmpty.textContent = "Preview banner kategori akan tampil di sini";
    return;
  }

  if (isDriveFolderUrl(rawUrl)) {
    previewImg.removeAttribute("src");
    previewEmpty.classList.add("is-error");
    previewEmpty.textContent =
      "Link folder Google Drive tidak bisa ditampilkan. Salin link langsung dari file gambarnya.";
    return;
  }

  previewEmpty.textContent = "Memuat preview banner…";

  attachDriveImageFallback(previewImg, rawUrl, {
    onLoad: () => {
      previewImg.hidden = false;
      previewEmpty.hidden = true;
    },
    onError: () => {
      previewImg.hidden = true;
      previewEmpty.hidden = false;
      previewEmpty.classList.add("is-error");
      previewEmpty.textContent =
        "Banner belum dapat dimuat. Pastikan link file benar dan akses Drive disetel ke “Siapa saja yang memiliki link”.";
    },
  });
}

function updateEditingHighlight() {
  document.querySelectorAll(".simple-list-item[data-category-id]").forEach((card) => {
    card.classList.toggle(
      "is-editing",
      Boolean(editingCategoryId) &&
        card.dataset.categoryId === String(editingCategoryId),
    );
  });
}

function resetFormMode({ clearMessage = false } = {}) {
  editingCategoryId = null;
  form?.reset();

  $("#category-form-panel")?.classList.remove("is-editing");
  const formTitle = $("#category-form-title");
  if (formTitle) formTitle.textContent = "Tambah kategori";
  const formSubtitle = $("#category-form-subtitle");
  if (formSubtitle) formSubtitle.textContent = DEFAULT_FORM_SUBTITLE;

  const submitButton = $("#category-submit-btn");
  if (submitButton) {
    submitButton.disabled = false;
    submitButton.innerHTML =
      '<i data-lucide="plus" aria-hidden="true"></i> Tambah kategori';
  }

  const cancelButton = $("#category-cancel-edit");
  if (cancelButton) cancelButton.hidden = true;

  refreshBannerPreview();
  updateEditingHighlight();
  if (clearMessage) setPageMessage("", "");
  window.lucide?.createIcons();
}

function startEditCategory(categoryId) {
  const category = loadedCategories.find(
    (item) => String(item.id) === String(categoryId),
  );
  if (!category) return;

  editingCategoryId = category.id;

  $("#category-name").value = category.name || "";
  $("#category-description").value = category.description || "";
  $("#category-banner").value = category.banner_url || "";

  $("#category-form-panel")?.classList.add("is-editing");
  const formTitle = $("#category-form-title");
  if (formTitle) formTitle.textContent = "Edit kategori";
  const formSubtitle = $("#category-form-subtitle");
  if (formSubtitle) {
    formSubtitle.textContent = `Sedang mengedit kategori "${category.name}". Ubah nama, deskripsi, atau banner lalu klik Simpan perubahan.`;
  }

  const submitButton = $("#category-submit-btn");
  if (submitButton) {
    submitButton.innerHTML =
      '<i data-lucide="save" aria-hidden="true"></i> Simpan perubahan';
  }

  const cancelButton = $("#category-cancel-edit");
  if (cancelButton) cancelButton.hidden = false;

  refreshBannerPreview();
  updateEditingHighlight();
  setPageMessage("", "");
  window.lucide?.createIcons();

  $("#category-form-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
  $("#category-name")?.focus({ preventScroll: true });
}

function notifySidebarCategoriesChanged() {
  window.dispatchEvent(
    new CustomEvent("workspace-settings-updated", {
      detail: { workspaceId: workspace?.id, reload: true },
    }),
  );
}

async function loadCategories() {
  list.innerHTML = '<div class="loading-state">Memuat kategori...</div>';

  const { data, error } = await supabase
    .from("categories")
    .select("id, name, description, banner_url")
    .eq("workspace_id", workspace.id)
    .order("name", { ascending: true });

  if (error) {
    list.innerHTML = `
      <div class="empty-state">
        <strong>Gagal memuat kategori</strong>
        <p>${escapeHTML(error.message)}</p>
      </div>
    `;
    count.textContent = "Gagal memuat kategori";
    throw error;
  }

  loadedCategories = data || [];
  count.textContent = `${loadedCategories.length} kategori`;

  if (loadedCategories.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <strong>Belum ada kategori</strong>
        <p>Tambahkan kategori pertama untuk mengelompokkan produkmu.</p>
      </div>
    `;
    return;
  }

  list.innerHTML = loadedCategories
    .map(
      (category) => `
    <article class="simple-list-item category-list-item${editingCategoryId && String(editingCategoryId) === String(category.id) ? " is-editing" : ""}" data-category-id="${escapeHTML(category.id)}">
      <div class="category-item-main">
        <div class="category-banner-thumb">
          ${
            category.banner_url
              ? `<img data-drive-src="${escapeHTML(category.banner_url)}" alt="${escapeHTML(category.name)}" loading="lazy" referrerpolicy="no-referrer"><i data-lucide="image-off" aria-hidden="true" hidden></i>`
              : '<i data-lucide="image" aria-hidden="true"></i>'
          }
        </div>
        <div class="category-item-copy">
          <strong>${escapeHTML(category.name)}</strong>
          <small>${escapeHTML(category.description || "Belum ada deskripsi")}</small>
          <small class="category-banner-status">${category.banner_url ? "Banner kategori terpasang" : "Menggunakan banner default toko"}</small>
        </div>
      </div>

      <div class="admin-product-buttons">
        <button
          class="edit-button"
          data-edit="${escapeHTML(category.id)}"
          type="button">
          <i data-lucide="pencil" aria-hidden="true"></i>
          Edit
        </button>
        <button
          class="delete-button"
          data-delete="${escapeHTML(category.id)}"
          type="button">
          <i data-lucide="trash-2" aria-hidden="true"></i>
          Hapus
        </button>
      </div>
    </article>
  `,
    )
    .join("");

  bindDriveImageFallbacks(list, (img) => {
    img.hidden = true;
    const fallbackIcon = img.nextElementSibling;
    if (fallbackIcon) fallbackIcon.hidden = false;
  });

  window.lucide?.createIcons();
}

async function saveCategory(event) {
  event.preventDefault();

  const name = $("#category-name").value.trim();
  const description = $("#category-description").value.trim();
  const rawBannerUrl = $("#category-banner").value.trim();
  const submitButton = $("#category-submit-btn");

  if (!name) {
    setPageMessage("Nama kategori wajib diisi.", "error");
    return;
  }

  if (rawBannerUrl && isDriveFolderUrl(rawBannerUrl)) {
    setPageMessage(
      "Link banner adalah folder Google Drive, bukan file gambar. Salin link langsung dari file gambarnya.",
      "error",
    );
    return;
  }

  const isEditing = Boolean(editingCategoryId);
  submitButton.disabled = true;
  submitButton.textContent = isEditing ? "Menyimpan perubahan..." : "Menyimpan...";

  const payload = {
    name,
    description: description || null,
    banner_url: normalizeDriveUrl(rawBannerUrl) || null,
  };

  const { error } = isEditing
    ? await supabase
        .from("categories")
        .update(payload)
        .eq("id", editingCategoryId)
        .eq("workspace_id", workspace.id)
    : await supabase.from("categories").insert({
        workspace_id: workspace.id,
        ...payload,
      });

  if (error) {
    submitButton.disabled = false;
    submitButton.innerHTML = isEditing
      ? '<i data-lucide="save" aria-hidden="true"></i> Simpan perubahan'
      : '<i data-lucide="plus" aria-hidden="true"></i> Tambah kategori';
    window.lucide?.createIcons();
    setPageMessage(`Gagal menyimpan kategori: ${error.message}`, "error");
    return;
  }

  resetFormMode();
  setPageMessage(
    isEditing ? "Kategori berhasil diperbarui." : "Kategori berhasil ditambahkan.",
    "success",
  );
  notifySidebarCategoriesChanged();

  try {
    await loadCategories();
  } catch (loadError) {
    setPageMessage(
      `Kategori tersimpan, tetapi daftar gagal dimuat: ${loadError.message}`,
      "error",
    );
  }
}

async function handleCategoryListClick(event) {
  const editButton = event.target.closest("[data-edit]");
  if (editButton) {
    startEditCategory(editButton.dataset.edit);
    return;
  }

  const deleteButton = event.target.closest("[data-delete]");
  if (!deleteButton) return;

  const categoryId = deleteButton.dataset.delete;

  if (!confirm("Apakah kamu yakin ingin menghapus kategori ini?")) {
    return;
  }

  deleteButton.disabled = true;

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("workspace_id", workspace.id);

  if (error) {
    deleteButton.disabled = false;
    setPageMessage(`Gagal menghapus kategori: ${error.message}`, "error");
    return;
  }

  if (editingCategoryId && String(editingCategoryId) === String(categoryId)) {
    resetFormMode();
  }

  setPageMessage("Kategori berhasil dihapus.", "success");
  notifySidebarCategoriesChanged();

  try {
    await loadCategories();
  } catch (loadError) {
    setPageMessage(loadError.message, "error");
  }
}

async function init() {
  await initWorkspacePage();

  workspace = getWorkspace();

  if (!workspace) return;

  $("#category-banner")?.addEventListener("input", refreshBannerPreview);
  $("#category-cancel-edit")?.addEventListener("click", () =>
    resetFormMode({ clearMessage: true }),
  );
  form.addEventListener("submit", saveCategory);
  list.addEventListener("click", handleCategoryListClick);

  try {
    await loadCategories();
  } catch (error) {
    setPageMessage(`Gagal memuat kategori: ${error.message}`, "error");
  }
}

init();
