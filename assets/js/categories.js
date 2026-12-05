import { supabase } from "./supabase.js";
import {
  initWorkspacePage,
  getWorkspace,
  setPageMessage,
  escapeHTML,
} from "./workspace-pages.js";

let workspace = null;

const form = document.querySelector("#category-form");
const list = document.querySelector("#category-list");
const count = document.querySelector("#category-count");

async function loadCategories() {
  list.innerHTML = '<div class="loading-state">Memuat kategori...</div>';

  const { data, error } = await supabase
    .from("categories")
    .select("id, name, description")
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

  const categories = data || [];
  count.textContent = `${categories.length} kategori`;

  if (categories.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <strong>Belum ada kategori</strong>
        <p>Tambahkan kategori pertama untuk mengelompokkan produkmu.</p>
      </div>
    `;
    return;
  }

  list.innerHTML = categories
    .map(
      (category) => `
    <article class="simple-list-item">
      <div>
        <strong>${escapeHTML(category.name)}</strong>
        <small>${escapeHTML(category.description || "Belum ada deskripsi")}</small>
      </div>

      <button
        class="delete-button"
        data-delete="${escapeHTML(category.id)}"
        type="button">
        <i data-lucide="trash-2" aria-hidden="true"></i>
        Hapus
      </button>
    </article>
  `,
    )
    .join("");

  window.lucide?.createIcons();
}

async function addCategory(event) {
  event.preventDefault();

  const name = document.querySelector("#category-name").value.trim();
  const description = document
    .querySelector("#category-description")
    .value.trim();
  const submitButton = form.querySelector('button[type="submit"]');

  if (!name) {
    setPageMessage("Nama kategori wajib diisi.", "error");
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Menyimpan...";

  const { error } = await supabase.from("categories").insert({
    workspace_id: workspace.id,
    name,
    description: description || null,
  });

  submitButton.disabled = false;
  submitButton.innerHTML =
    '<i data-lucide="plus" aria-hidden="true"></i> Tambah kategori';
  window.lucide?.createIcons();

  if (error) {
    setPageMessage(`Gagal menyimpan kategori: ${error.message}`, "error");
    return;
  }

  form.reset();
  setPageMessage("Kategori berhasil ditambahkan.", "success");

  try {
    await loadCategories();
  } catch (error) {
    setPageMessage(
      `Kategori tersimpan, tetapi daftar gagal dimuat: ${error.message}`,
      "error",
    );
  }
}

async function deleteCategory(event) {
  const button = event.target.closest("[data-delete]");
  if (!button) return;

  const categoryId = button.dataset.delete;

  if (!confirm("Apakah kamu yakin ingin menghapus kategori ini?")) {
    return;
  }

  button.disabled = true;

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("workspace_id", workspace.id);

  if (error) {
    button.disabled = false;
    setPageMessage(`Gagal menghapus kategori: ${error.message}`, "error");
    return;
  }

  setPageMessage("Kategori berhasil dihapus.", "success");

  try {
    await loadCategories();
  } catch (error) {
    setPageMessage(error.message, "error");
  }
}

async function init() {
  await initWorkspacePage();

  workspace = getWorkspace();

  if (!workspace) return;

  form.addEventListener("submit", addCategory);
  list.addEventListener("click", deleteCategory);

  try {
    await loadCategories();
  } catch (error) {
    setPageMessage(`Gagal memuat kategori: ${error.message}`, "error");
  }
}

init();
